// Phone reminders for the member portal. Everything here is opt in, set in My account.
//   POST ?a=key                          -> the public key a device needs to turn notifications on
//   POST ?a=subscribe   + sign-in        -> save this device  { endpoint, keys: { p256dh, auth } }
//   POST ?a=unsubscribe + sign-in        -> forget this device { endpoint }
//   POST ?a=test        + sign-in        -> send a test notification to my devices
//   POST ?a=reply       + sign-in        -> after I reply on Read together, tell the person I replied to { id }
//   POST ?a=message     + sign-in        -> after I send a portal message, tell the person on their phone { id }
//   POST ?a=tick                         -> called once an hour (migration 0042, with GitHub Actions as a backup)
//                                           and sends today's reading to people whose chosen hour has come
// Nobody gets the same reminder twice in a day, and nobody is reminded about a day they already checked off.
import webpush from 'web-push'
import { MEMBER_ROLES, db as getDb, json, readBody } from './_email.js'

const TZ = 'America/New_York'
class Fail extends Error { constructor(msg, status = 400) { super(msg); this.status = status } }
const run = async (q) => { const { data, error } = await q; if (error) throw new Error(error.message); return data }

// Eastern date, weekday, and hour right now.
export function easternNow(d = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'long', hour: 'numeric', hourCycle: 'h23' }).formatToParts(d).map((p) => [p.type, p.value]))
  const date = `${parts.year}-${parts.month}-${parts.day}`
  const dow = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].indexOf(parts.weekday)
  const monday = new Date(`${date}T12:00:00Z`); monday.setUTCDate(monday.getUTCDate() - ((dow + 6) % 7))
  return { date, weekday: parts.weekday, hour: parseInt(parts.hour, 10), monday: monday.toISOString().slice(0, 10) }
}

// Who gets today's reading reminder this hour. Pure, so it can be tested on its own.
// A reminder can go out up to two hours late if a scheduled run was missed, never early.
export function dueForReading({ hour, people, devices, checked, alreadySent }) {
  const hasDevice = new Set(devices.map((d) => d.user_id))
  return people.filter((p) => p.remind_hour != null && p.remind_hour <= hour && hour - p.remind_hour <= 2
    && hasDevice.has(p.id) && !checked.has(p.id) && !alreadySent.has(p.id)).map((p) => p.id)
}

let keyCache = null
async function vapid(db) {
  if (keyCache) return keyCache
  // The same keys the Renewed Strength app uses. Made once if they don't exist yet.
  let rows = await run(db.from('fit_config').select('key, value').in('key', ['vapid_public', 'vapid_private']))
  if (rows.length < 2) {
    const k = webpush.generateVAPIDKeys()
    await db.from('fit_config').upsert([{ key: 'vapid_public', value: k.publicKey }, { key: 'vapid_private', value: k.privateKey }], { onConflict: 'key', ignoreDuplicates: true })
    rows = await run(db.from('fit_config').select('key, value').in('key', ['vapid_public', 'vapid_private']))
  }
  const get = (k) => rows.find((r) => r.key === k)?.value
  webpush.setVapidDetails('https://www.hpcchurch.church/portal', get('vapid_public'), get('vapid_private'))
  keyCache = get('vapid_public')
  return keyCache
}

async function sendTo(db, userIds, payload) {
  if (!userIds.length) return 0
  const subs = await run(db.from('portal_push').select('id, endpoint, p256dh, auth').in('user_id', userIds))
  await vapid(db)
  const body = JSON.stringify(payload)
  let sent = 0
  await Promise.all(subs.map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 6 * 3600 }); sent++ }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await db.from('portal_push').delete().eq('id', s.id) }
  }))
  return sent
}

async function signedIn(db, req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) throw new Fail('Please sign in again.', 401)
  const { data, error } = await db.auth.getUser(token)
  if (error || !data?.user) throw new Fail('Please sign in again.', 401)
  const me = await run(db.from('profiles').select('id, full_name, role, active').eq('id', data.user.id).maybeSingle())
  if (!me || !me.active || !MEMBER_ROLES.includes(me.role)) throw new Fail('Reminders are for members of the portal.', 403)
  return me
}

async function tick(db) {
  const now = easternNow()
  const week = await run(db.from('reading_weeks').select('id, days').eq('week_of', now.monday).maybeSingle())
  const today = (week?.days || []).find((d) => d.day === now.weekday)
  if (!today) return { ok: true, skipped: 'no reading today' }
  const people = await run(db.from('profiles').select('id, remind_hour').eq('active', true).in('role', MEMBER_ROLES).not('remind_hour', 'is', null))
  if (!people.length) return { ok: true, sent: 0 }
  const ids = people.map((p) => p.id)
  const [devices, checked, logged] = await Promise.all([
    run(db.from('portal_push').select('user_id').in('user_id', ids)),
    run(db.from('reading_day_done').select('user_id').eq('week_id', week.id).eq('day', today.day).in('user_id', ids)),
    run(db.from('portal_push_log').select('user_id').eq('kind', 'reading').eq('day', now.date).in('user_id', ids)),
  ])
  const due = dueForReading({ hour: now.hour, people, devices, checked: new Set(checked.map((r) => r.user_id)), alreadySent: new Set(logged.map((r) => r.user_id)) })
  if (!due.length) return { ok: true, sent: 0 }
  // Claim them first, so two runs at once can't both send.
  const claimed = await run(db.from('portal_push_log').upsert(due.map((user_id) => ({ user_id, kind: 'reading', day: now.date })), { onConflict: 'user_id,kind,day', ignoreDuplicates: true }).select('user_id'))
  const sent = await sendTo(db, claimed.map((r) => r.user_id), {
    title: `Today's reading: ${today.passage}`,
    body: today.question ? `Today's question: ${today.question}` : 'Read along with your church family, then share what stood out to you.',
    url: '/portal/read',
    tag: `reading-${now.date}`,
  })
  return { ok: true, people: claimed.length, sent }
}

async function reply(db, me, id) {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) throw new Fail('Missing comment.')
  const c = await run(db.from('reading_comments').select('id, author, parent_id, body, day, created_at, hidden, week_id').eq('id', id).maybeSingle())
  if (!c || c.author !== me.id || !c.parent_id || c.hidden) return { sent: 0 }
  if (Date.now() - new Date(c.created_at).getTime() > 15 * 60 * 1000) return { sent: 0 }
  const parent = await run(db.from('reading_comments').select('author').eq('id', c.parent_id).maybeSingle())
  if (!parent || parent.author === me.id) return { sent: 0 }
  const them = await run(db.from('profiles').select('id, active, notify_replies').eq('id', parent.author).maybeSingle())
  if (!them?.active || !them.notify_replies) return { sent: 0 }
  const claimed = await run(db.from('portal_push_log').upsert({ user_id: them.id, kind: `reply:${c.id}`, day: easternNow().date }, { onConflict: 'user_id,kind,day', ignoreDuplicates: true }).select('user_id'))
  if (!claimed.length) return { sent: 0 }
  const first = (me.full_name || 'Someone').split(' ')[0]
  const text = c.body.length > 120 ? `${c.body.slice(0, 117).trimEnd()}...` : c.body
  return { sent: await sendTo(db, [them.id], { title: `${first} replied to you on Read together`, body: text, url: '/portal/read', tag: `reply-${c.parent_id}` }) }
}

// A phone heads-up for a new portal message. Only the sender's name, never the message,
// since phones show notifications on the lock screen.
async function message(db, me, id) {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) throw new Fail('Missing message.')
  const m = await run(db.from('direct_messages').select('id, sender, recipient, read_at, created_at').eq('id', id).maybeSingle())
  if (!m || m.sender !== me.id || m.read_at) return { sent: 0 }
  if (Date.now() - new Date(m.created_at).getTime() > 15 * 60 * 1000) return { sent: 0 }
  const them = await run(db.from('profiles').select('id, active').eq('id', m.recipient).maybeSingle())
  if (!them?.active) return { sent: 0 }
  // One notification per sender per half hour is plenty while two people are chatting.
  const slot = Math.floor(Date.now() / (30 * 60 * 1000))
  const claimed = await run(db.from('portal_push_log').upsert({ user_id: them.id, kind: `dm:${me.id}:${slot}`, day: easternNow().date }, { onConflict: 'user_id,kind,day', ignoreDuplicates: true }).select('user_id'))
  if (!claimed.length) return { sent: 0 }
  const from = me.full_name || 'A church leader'
  return { sent: await sendTo(db, [them.id], { title: `${from} sent you a message`, body: 'Open the portal to read it and reply.', url: `/portal/messages?with=${me.id}`, tag: `dm-${me.id}` }) }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Use POST.' })
  const a = new URL(req.url, 'http://x').searchParams.get('a')
  try {
    const db = getDb()
    if (a === 'key') return json(res, 200, { key: await vapid(db) })
    if (a === 'tick') return json(res, 200, await tick(db))
    const me = await signedIn(db, req)
    const b = await readBody(req)
    if (a === 'subscribe') {
      const endpoint = String(b.endpoint || ''), p256dh = String(b.keys?.p256dh || ''), key = String(b.keys?.auth || '')
      if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || p256dh.length < 20 || p256dh.length > 200 || key.length < 8 || key.length > 100) throw new Fail('This device could not be set up for notifications.')
      const mine = await run(db.from('portal_push').select('id', { count: 'exact' }).eq('user_id', me.id).neq('endpoint', endpoint))
      if (mine.length >= 10) throw new Fail('Notifications are on for 10 devices already. Turn them off on one you no longer use.')
      // A shared device moves to whoever turned it on last.
      await run(db.from('portal_push').upsert({ user_id: me.id, endpoint, p256dh, auth: key }, { onConflict: 'endpoint' }))
      return json(res, 200, { ok: true })
    }
    if (a === 'unsubscribe') {
      await run(db.from('portal_push').delete().eq('user_id', me.id).eq('endpoint', String(b.endpoint || '')))
      return json(res, 200, { ok: true })
    }
    if (a === 'message') return json(res, 200, await message(db, me, b.id))
    if (a === 'test') {
      const sent = await sendTo(db, [me.id], { title: 'Notifications are on', body: "This is what a reminder from His Place looks like. You can change or turn them off anytime in My account.", url: '/portal/account#reminders', tag: 'test' })
      return json(res, 200, { sent })
    }
    if (a === 'reply') return json(res, 200, await reply(db, me, b.id))
    throw new Fail('Unknown request.', 404)
  } catch (e) {
    return json(res, e.status || 500, { error: e.status ? e.message : 'Something went wrong. Please try again.' })
  }
}
