// Community server for Renewed Strength, the fitness app at /fit.
// Accounts here are separate from the church portal. Runs on Vercel's server with the Supabase
// service key, so the fit_ tables stay locked away from the browser.
//
// Needs the same Vercel environment variables as api/admin.js:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from '@supabase/supabase-js'
import { createHash, randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from 'crypto'
import { promisify } from 'util'

const scrypt = promisify(scryptCb)
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

class Fail extends Error { constructor(msg, status = 400) { super(msg); this.status = status } }

function json(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  const chunks = []
  for await (const c of req) chunks.push(c)
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') } catch { return {} }
}

const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max)
const sha = (s) => createHash('sha256').update(s).digest('hex')
const clampGoal = (n) => Math.max(1, Math.min(7, parseInt(n, 10) || 3))
const unix = (iso) => Math.floor(new Date(iso).getTime() / 1000)

async function hashPassword(pw) {
  const salt = randomBytes(16)
  const key = await scrypt(pw, salt, 64)
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`
}
async function checkPassword(pw, stored) {
  const [kind, saltHex, keyHex] = String(stored).split('$')
  if (kind !== 'scrypt' || !saltHex || !keyHex) return false
  const key = await scrypt(String(pw), Buffer.from(saltHex, 'hex'), 64)
  const want = Buffer.from(keyHex, 'hex')
  return want.length === key.length && timingSafeEqual(want, key)
}

function weekStartISO() {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString()
}

export default async function handler(req, res) {
  const url = process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) return json(res, 503, { ok: false, error: 'The community is not set up yet.' })
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

  // Helpers that throw on database errors so every action can stay short.
  const run = async (p) => { const { data, error } = await p; if (error) throw error; return data }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown'

  if (req.method === 'GET') {
    // Health check the app uses to decide whether to show the Community tab.
    const { error } = await db.from('fit_users').select('id', { head: true, count: 'exact' }).limit(1)
    return json(res, error ? 503 : 200, { ok: !error, service: 'Renewed Strength API' })
  }
  if (req.method !== 'POST') return json(res, 405, { error: 'Use POST' })

  async function throttle(bucket, max, windowSec) {
    const key = `${bucket}:${ip}`
    const since = new Date(Date.now() - windowSec * 1000).toISOString()
    const { count } = await db.from('fit_attempts').select('key', { count: 'exact', head: true }).eq('key', key).gte('created_at', since)
    if ((count || 0) >= max) throw new Fail('Too many tries. Please wait a few minutes and try again.', 429)
    await db.from('fit_attempts').insert({ key })
    if (Math.random() < 0.02) await db.from('fit_attempts').delete().lt('created_at', new Date(Date.now() - 864e5).toISOString())
  }

  async function auth() {
    const t = String(req.headers['x-token'] || '')
    if (!/^[a-f0-9]{64}$/.test(t)) throw new Fail('Please sign in.', 401)
    const row = await run(db.from('fit_tokens').select('user_id, fit_users(id, username, pass, display, share_workouts, share_progress)').eq('token', sha(t)).maybeSingle())
    if (!row || !row.fit_users) throw new Fail('Your session expired. Please sign in again.', 401)
    await db.from('fit_users').update({ last_seen: new Date().toISOString() }).eq('id', row.user_id)
    return row.fit_users
  }

  async function newToken(uid) {
    const t = randomBytes(32).toString('hex')
    await run(db.from('fit_tokens').insert({ token: sha(t), user_id: uid }))
    return t
  }

  const publicUser = (u) => ({ id: u.id, username: u.username, display: u.display, share_workouts: u.share_workouts ? 1 : 0, share_progress: u.share_progress ? 1 : 0 })

  async function memberOf(gid, uid) {
    const m = await run(db.from('fit_members').select('weekly_goal, fit_groups(*)').eq('group_id', gid).eq('user_id', uid).maybeSingle())
    if (!m || !m.fit_groups) throw new Fail('You are not in that group.', 403)
    return { ...m.fit_groups, weekly_goal: m.weekly_goal }
  }

  async function groupCode() {
    for (let i = 0; i < 20; i++) {
      let c = ''
      for (let j = 0; j < 6; j++) c += CODE_CHARS[randomInt(CODE_CHARS.length)]
      const hit = await run(db.from('fit_groups').select('id').eq('code', c).maybeSingle())
      if (!hit) return c
    }
    throw new Fail('Could not make a group code. Please try again.', 500)
  }

  const a = String(req.query?.a || new URL(req.url, 'http://x').searchParams.get('a') || '')
  const b = await readBody(req)

  try {
    switch (a) {
      case 'register': {
        await throttle('reg', 5, 3600)
        const username = clean(b.username, 24).toLowerCase()
        const pass = String(b.password || '')
        let display = clean(b.display, 40)
        if (!/^[a-z0-9_]{3,24}$/.test(username)) throw new Fail('Usernames are 3 to 24 letters, numbers, or underscores.')
        if (pass.length < 8 || pass.length > 200) throw new Fail('Passwords need at least 8 characters.')
        if (!b.adult) throw new Fail('The community is for adults 18 and older.')
        if (!display) display = username
        const taken = await run(db.from('fit_users').select('id').eq('username', username).maybeSingle())
        if (taken) throw new Fail('That username is taken.')
        const u = await run(db.from('fit_users').insert({ username, pass: await hashPassword(pass), display }).select('id, username, pass, display, share_workouts, share_progress').single())
        return json(res, 200, { token: await newToken(u.id), user: publicUser(u) })
      }
      case 'login': {
        await throttle('login', 10, 900)
        const u = await run(db.from('fit_users').select('id, username, pass, display, share_workouts, share_progress').eq('username', clean(b.username, 24).toLowerCase()).maybeSingle())
        if (!u || !(await checkPassword(b.password || '', u.pass))) throw new Fail('That username and password do not match.', 401)
        return json(res, 200, { token: await newToken(u.id), user: publicUser(u) })
      }
      case 'logout': {
        await db.from('fit_tokens').delete().eq('token', sha(String(req.headers['x-token'] || '')))
        return json(res, 200, { ok: true })
      }
      case 'me': return json(res, 200, { user: publicUser(await auth()) })
      case 'update_me': {
        const u = await auth()
        const display = clean(b.display ?? u.display, 40) || u.username
        const nu = await run(db.from('fit_users').update({ display, share_workouts: !!b.share_workouts, share_progress: !!b.share_progress }).eq('id', u.id).select('id, username, pass, display, share_workouts, share_progress').single())
        return json(res, 200, { user: publicUser(nu) })
      }
      case 'delete_me': {
        const u = await auth()
        if (!(await checkPassword(b.password || '', u.pass))) throw new Fail('Password does not match.', 401)
        // Hand each group this person owns to its longest-standing other member, or remove it if they were alone.
        const owned = await run(db.from('fit_groups').select('id').eq('owner_id', u.id))
        for (const g of owned) {
          const next = await run(db.from('fit_members').select('user_id').eq('group_id', g.id).neq('user_id', u.id).order('joined_at', { ascending: true }).limit(1))
          if (next.length) await run(db.from('fit_groups').update({ owner_id: next[0].user_id }).eq('id', g.id))
          else await run(db.from('fit_groups').delete().eq('id', g.id))
        }
        await run(db.from('fit_users').delete().eq('id', u.id))
        return json(res, 200, { ok: true })
      }
      case 'sync_get': {
        // The person's own plan, history, and settings, so the website and the phone app match.
        const u = await auth()
        const row = await run(db.from('fit_users').select('app_data, app_data_at').eq('id', u.id).single())
        return json(res, 200, { data: row.app_data || null, at: row.app_data_at ? new Date(row.app_data_at).getTime() : 0 })
      }
      case 'sync_put': {
        const u = await auth()
        const data = b.data
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Fail('Nothing to save.')
        if (JSON.stringify(data).length > 1500000) throw new Fail('Your saved data is too large to sync. Back it up from Settings instead.', 413)
        // If another device saved since this one last looked, hand back the newer copy so the app can merge first.
        const row = await run(db.from('fit_users').select('app_data, app_data_at').eq('id', u.id).single())
        const serverAt = row.app_data_at ? new Date(row.app_data_at).getTime() : 0
        if (serverAt && Number(b.base || 0) < serverAt) return json(res, 200, { conflict: true, data: row.app_data, at: serverAt })
        const at = new Date()
        await run(db.from('fit_users').update({ app_data: data, app_data_at: at.toISOString() }).eq('id', u.id))
        return json(res, 200, { ok: true, at: at.getTime() })
      }
      case 'create_group': {
        const u = await auth(); await throttle('group', 10, 3600)
        const name = clean(b.name, 50)
        if (name.length < 2) throw new Fail('Give your group a name.')
        const g = await run(db.from('fit_groups').insert({ name, code: await groupCode(), owner_id: u.id }).select().single())
        await run(db.from('fit_members').insert({ group_id: g.id, user_id: u.id, weekly_goal: clampGoal(b.weekly_goal) }))
        return json(res, 200, { group: { id: g.id, name: g.name, code: g.code } })
      }
      case 'join_group': {
        const u = await auth(); await throttle('join', 20, 3600)
        const code = String(b.code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
        const g = await run(db.from('fit_groups').select('*').eq('code', code).maybeSingle())
        if (!g) throw new Fail('No group matches that code. Double check it with whoever invited you.')
        const { count } = await db.from('fit_members').select('user_id', { count: 'exact', head: true }).eq('group_id', g.id)
        const already = await run(db.from('fit_members').select('user_id').eq('group_id', g.id).eq('user_id', u.id).maybeSingle())
        if (!already) {
          if ((count || 0) >= 50) throw new Fail('That group is full.')
          await run(db.from('fit_members').insert({ group_id: g.id, user_id: u.id, weekly_goal: clampGoal(b.weekly_goal) }))
          await run(db.from('fit_posts').insert({ group_id: g.id, user_id: u.id, kind: 'joined' }))
        }
        return json(res, 200, { group: { id: g.id, name: g.name, code: g.code } })
      }
      case 'leave_group': {
        const u = await auth(); const gid = parseInt(b.group_id, 10); await memberOf(gid, u.id)
        await run(db.from('fit_members').delete().eq('group_id', gid).eq('user_id', u.id))
        const { count } = await db.from('fit_members').select('user_id', { count: 'exact', head: true }).eq('group_id', gid)
        if (!count) await db.from('fit_groups').delete().eq('id', gid)
        return json(res, 200, { ok: true })
      }
      case 'set_goal': {
        const u = await auth(); const gid = parseInt(b.group_id, 10); await memberOf(gid, u.id)
        await run(db.from('fit_members').update({ weekly_goal: clampGoal(b.weekly_goal) }).eq('group_id', gid).eq('user_id', u.id))
        return json(res, 200, { ok: true })
      }
      case 'my_groups': {
        const u = await auth()
        const rows = await run(db.from('fit_members').select('fit_groups(id, name, code, owner_id, fit_members(count))').eq('user_id', u.id))
        const groups = rows.map(r => r.fit_groups).filter(Boolean)
          .map(g => ({ id: g.id, name: g.name, code: g.code, owner_id: g.owner_id, members: g.fit_members?.[0]?.count ?? 1 }))
          .sort((x, y) => x.name.localeCompare(y.name))
        return json(res, 200, { groups })
      }
      case 'group': {
        const u = await auth(); const gid = parseInt(b.group_id, 10); const g = await memberOf(gid, u.id)
        const mem = await run(db.from('fit_members').select('user_id, weekly_goal, fit_users(id, display, username, last_seen)').eq('group_id', gid))
        const checks = await run(db.from('fit_posts').select('user_id, created_at').eq('group_id', gid).eq('kind', 'checkin').order('created_at', { ascending: false }).limit(2000))
        const ws = weekStartISO()
        const members = mem.filter(m => m.fit_users).map(m => {
          const mine = checks.filter(c => c.user_id === m.user_id)
          return { id: m.user_id, display: m.fit_users.display, username: m.fit_users.username, weekly_goal: m.weekly_goal,
            last_seen: unix(m.fit_users.last_seen), done: mine.filter(c => c.created_at >= ws).length, last_checkin: mine[0] ? unix(mine[0].created_at) : null }
        }).sort((x, y) => x.display.localeCompare(y.display))
        let q = db.from('fit_posts').select('id, user_id, kind, body, meta, created_at, fit_users!fit_posts_user_id_fkey(display), fit_cheers(user_id), fit_comments(id, user_id, body, created_at, fit_users!fit_comments_user_id_fkey(display))')
          .eq('group_id', gid).order('id', { ascending: false }).limit(30)
        if (b.before) q = q.lt('id', parseInt(b.before, 10))
        const posts = (await run(q)).map(p => ({
          id: p.id, user_id: p.user_id, display: p.fit_users?.display || 'Someone', kind: p.kind, body: p.body, meta: p.meta, created: unix(p.created_at),
          cheers: p.fit_cheers.length, cheered: p.fit_cheers.some(c => c.user_id === u.id) ? 1 : 0,
          comments: p.fit_comments.sort((x, y) => x.id - y.id).map(c => ({ id: c.id, post_id: p.id, user_id: c.user_id, display: c.fit_users?.display || 'Someone', body: c.body, created: unix(c.created_at) }))
        }))
        return json(res, 200, { group: { id: g.id, name: g.name, code: g.code, owner_id: g.owner_id }, me: u.id, members, posts })
      }
      case 'post': {
        const u = await auth(); await throttle('post', 60, 3600)
        const kind = ['checkin', 'note', 'milestone', 'prayer'].includes(b.kind) ? b.kind : 'note'
        const body = clean(b.body, 500)
        let meta = null
        if (b.meta && typeof b.meta === 'object') {
          const m = b.meta
          const lost = u.share_progress && m.lost != null && isFinite(m.lost) ? Math.max(-999, Math.min(999, Math.round(Number(m.lost) * 10) / 10)) : null
          meta = { title: clean(m.title, 60), minutes: Math.max(0, Math.min(600, parseInt(m.minutes, 10) || 0)), effort: Math.max(0, Math.min(10, parseInt(m.effort, 10) || 0)), lost }
        }
        if ((kind === 'note' || kind === 'prayer') && !body) throw new Fail('Write something first.')
        if (kind === 'checkin' && !u.share_workouts) return json(res, 200, { ok: true, skipped: true })
        const gids = b.group_id != null ? [parseInt(b.group_id, 10)] : (await run(db.from('fit_members').select('group_id').eq('user_id', u.id))).map(r => r.group_id)
        for (const gid of gids) await memberOf(gid, u.id)
        if (gids.length) await run(db.from('fit_posts').insert(gids.map(gid => ({ group_id: gid, user_id: u.id, kind, body, meta }))))
        return json(res, 200, { ok: true, groups: gids.length })
      }
      case 'cheer': {
        const u = await auth(); const pid = parseInt(b.post_id, 10)
        const p = await run(db.from('fit_posts').select('group_id').eq('id', pid).maybeSingle()); if (!p) throw new Fail('Post not found.', 404)
        await memberOf(p.group_id, u.id)
        const had = await run(db.from('fit_cheers').select('post_id').eq('post_id', pid).eq('user_id', u.id).maybeSingle())
        if (had) await run(db.from('fit_cheers').delete().eq('post_id', pid).eq('user_id', u.id))
        else await run(db.from('fit_cheers').insert({ post_id: pid, user_id: u.id }))
        return json(res, 200, { ok: true })
      }
      case 'comment': {
        const u = await auth(); await throttle('comment', 120, 3600); const pid = parseInt(b.post_id, 10)
        const p = await run(db.from('fit_posts').select('group_id').eq('id', pid).maybeSingle()); if (!p) throw new Fail('Post not found.', 404)
        await memberOf(p.group_id, u.id)
        const body = clean(b.body, 300); if (!body) throw new Fail('Write something first.')
        await run(db.from('fit_comments').insert({ post_id: pid, user_id: u.id, body }))
        return json(res, 200, { ok: true })
      }
      case 'delete_post': {
        const u = await auth(); const pid = parseInt(b.post_id, 10)
        const p = await run(db.from('fit_posts').select('user_id, fit_groups(owner_id)').eq('id', pid).maybeSingle()); if (!p) throw new Fail('Post not found.', 404)
        if (p.user_id !== u.id && p.fit_groups?.owner_id !== u.id) throw new Fail('Only the author or the group owner can remove that.', 403)
        await run(db.from('fit_posts').delete().eq('id', pid))
        return json(res, 200, { ok: true })
      }
      case 'delete_comment': {
        const u = await auth(); const cid = parseInt(b.comment_id, 10)
        const c = await run(db.from('fit_comments').select('user_id, fit_posts(fit_groups(owner_id))').eq('id', cid).maybeSingle()); if (!c) throw new Fail('Comment not found.', 404)
        if (c.user_id !== u.id && c.fit_posts?.fit_groups?.owner_id !== u.id) throw new Fail('Only the author or the group owner can remove that.', 403)
        await run(db.from('fit_comments').delete().eq('id', cid))
        return json(res, 200, { ok: true })
      }
      case 'report': {
        const u = await auth(); await throttle('report', 20, 3600)
        await run(db.from('fit_reports').insert({ post_id: parseInt(b.post_id, 10) || null, user_id: u.id, reason: clean(b.reason, 300) }))
        return json(res, 200, { ok: true })
      }
      case 'remove_member': {
        const u = await auth(); const gid = parseInt(b.group_id, 10); const g = await memberOf(gid, u.id)
        if (g.owner_id !== u.id) throw new Fail('Only the group owner can do that.', 403)
        const target = parseInt(b.user_id, 10); if (target === u.id) throw new Fail('Use Leave group instead.')
        await run(db.from('fit_members').delete().eq('group_id', gid).eq('user_id', target))
        return json(res, 200, { ok: true })
      }
      case 'nudge': {
        const u = await auth(); const gid = parseInt(b.group_id, 10); await memberOf(gid, u.id)
        const to = parseInt(b.user_id, 10); if (to === u.id) throw new Fail('You cannot nudge yourself.')
        const t = await run(db.from('fit_members').select('fit_users(display)').eq('group_id', gid).eq('user_id', to).maybeSingle())
        if (!t) throw new Fail('That person is not in this group.')
        const day = new Date().toISOString().slice(0, 10)
        const { error } = await db.from('fit_nudges').insert({ from_id: u.id, to_id: to, group_id: gid, day })
        if (error) throw new Fail('You already nudged them today. Give it a day.')
        await run(db.from('fit_posts').insert({ group_id: gid, user_id: u.id, kind: 'nudge', body: clean(b.body, 200), meta: { to: t.fit_users?.display || 'a friend', to_id: to } }))
        return json(res, 200, { ok: true })
      }
      default: throw new Fail('Unknown action.', 404)
    }
  } catch (e) {
    if (e instanceof Fail) return json(res, e.status, { error: e.message })
    console.error('fit api:', e?.message || e)
    return json(res, 500, { error: 'Something went wrong on the server. Please try again.' })
  }
}
