// A personal note from Pastor Dave to members who haven't been in the portal for two weeks.
// Sent by the daily run in api/digest.js. Written and sent to look like a normal email from
// a person: plain text, no logo or buttons, from Pastor Dave, and replies go to a real inbox.
//   - Members only (leaders are on the leaders' "Check on" list instead).
//   - At most two notes, a month apart. If they come back and later go quiet again, it starts over.
//   - Never to anyone who turned these notes off or unsubscribed.
import { esc, realEmail, sendEmails, site } from './_email.js'
import { REPLY_TO } from './_hope.js'

export const CHECKIN_FROM = process.env.CHECKIN_FROM || `Pastor Dave Evans <${REPLY_TO}>`
const TZ = 'America/New_York'
const localDate = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
const DAY = 86400000

// The two notes. {reading} is this week's Read together passage, when there is one.
export function checkinNote(n, { first, reading }) {
  const link = `${site()}/portal`
  const readingLine1 = reading
    ? `Right now we're reading ${reading} together, and it's been so good to see people encouraging each other along the way. You don't have to write anything long or have it all figured out. Even just reading along with us is a great place to start.`
    : `We read a little of the Bible together six days a week, and it's been so good to see people encouraging each other along the way. You don't have to write anything long or have it all figured out. Even just reading along with us is a great place to start.`
  const readingLine2 = reading
    ? `This week we're reading ${reading}, and you'd be welcome to jump right in, even if you just read along.`
    : `You'd be welcome to jump right back in anytime, even if you just read along.`
  const paras = n === 1 ? [
    `Hi ${first},`,
    `I hope you're doing well. I noticed it's been a little while since we've seen you in the member portal, and I wanted to reach out and let you know you're on our hearts.`,
    readingLine1,
    `We'd really love to get into the Word with you and share life together. You're part of this family, and we're glad you're here.`,
    `Here's the link whenever you're ready: ${link}`,
    `And if there's anything going on that we can be praying about, or you just want to talk, reply to this email and let me know.`,
    `Blessings,\nPastor Dave`,
  ] : [
    `Hi ${first},`,
    `Just a quick note to say we still miss you. No pressure at all. Life gets full, and I understand that.`,
    `Whenever you're ready, the door's open. ${readingLine2}`,
    `Here's the link: ${link}`,
    `If there's anything I can be praying about for you, just hit reply and let me know. I'd count it a privilege.`,
    `Blessings,\nPastor Dave`,
  ]
  const subject = n === 1 ? `Thinking of you, ${first}` : `Saving you a seat, ${first}`
  const text = paras.join('\n\n')
  // Plain, like an email typed by hand: no logo, no colors, no buttons.
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222">${paras.map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, '<br>').replace(esc(link), `<a href="${esc(link)}">${esc(link)}</a>`)}</p>`).join('')}</div>`
  return { subject, text, html }
}

export async function checkinEmails(db, now = new Date()) {
  const { data: quiet, error } = await db.rpc('quiet_people', { p_days: 14 })
  if (error) throw new Error(error.message)
  const due = (quiet || []).filter((p) => {
    if (p.role !== 'member' || !realEmail(p.email)) return false
    const sent = p.checkin_sent_at ? new Date(p.checkin_sent_at) : null
    const cameBack = sent && p.last_active && new Date(p.last_active) > sent
    if (!sent || cameBack) return true // first note, or a fresh start after coming back
    return p.checkin_count < 2 && now - sent >= 30 * DAY
  })
  if (!due.length) return { sent: 0 }
  // Their email settings (and a token for the unsubscribe header).
  const ids = due.map((p) => p.id)
  await db.from('email_prefs').upsert(ids.map((id) => ({ profile_id: id })), { onConflict: 'profile_id', ignoreDuplicates: true })
  const { data: prefs } = await db.from('email_prefs').select('profile_id, token, checkin_notes').in('profile_id', ids)
  const prefOf = Object.fromEntries((prefs || []).map((p) => [p.profile_id, p]))
  const { data: week } = await db.from('reading_weeks').select('passage, week_of').lte('week_of', localDate(now)).order('week_of', { ascending: false }).limit(1).maybeSingle()
  // Only mention the reading if this week's is planned (not one from weeks ago).
  const reading = week?.passage && now - new Date(`${week.week_of}T12:00:00Z`) < 7 * DAY ? week.passage : ''

  const messages = [], marks = []
  for (const p of due) {
    const pr = prefOf[p.id]
    if (!pr || pr.checkin_notes === false) continue
    const sent = p.checkin_sent_at ? new Date(p.checkin_sent_at) : null
    const cameBack = sent && p.last_active && new Date(p.last_active) > sent
    const n = !sent || cameBack ? 1 : p.checkin_count + 1
    const first = (p.full_name || '').trim().split(/\s+/)[0] || 'friend'
    const note = checkinNote(n, { first, reading })
    const unsub = `${site()}/api/unsubscribe?t=${encodeURIComponent(pr.token)}`
    messages.push({ from: CHECKIN_FROM, reply_to: REPLY_TO, to: [p.email], subject: note.subject, text: note.text, html: note.html,
      headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } })
    marks.push({ id: p.id, n })
  }
  if (!messages.length) return { sent: 0 }
  const out = await sendEmails(messages)
  if (out.skipped) return out
  for (const m of marks) await db.from('profiles').update({ checkin_sent_at: now.toISOString(), checkin_count: m.n }).eq('id', m.id)
  return { sent: messages.length }
}
