// Morning email to members who chose updates. Runs once a day from Vercel Cron (see vercel.json).
//   - Mondays: this week's Read together plan (for those who chose it)
//   - Saturdays: a few highlights from the week's Read together conversation
//   - Every day: titles and links for anything new in the areas each member picked, since the last run
//   - Every day: personal care reminders and prayer updates (see _reminders.js)
//   - Every day: new announcements, in full. Website announcements go to everyone. Leader
//     announcements go to leaders only, and team ones only to that team.
// Only titles go in the email. Details stay inside the portal. Prayer requests are never
// emailed at all: just how many are new, with a link to the Prayer wall. The exceptions are
// announcements (meant to be read) and the Saturday highlights (short excerpts of Read
// together reflections, never prayer requests).
// Vercel Cron sends "Authorization: Bearer CRON_SECRET". Anyone else is turned away.
import { personalEmails } from './_reminders.js'
import { hopeDue } from './_hope.js'
import { checkinEmails } from './_checkin.js'
import { MEMBER_ROLES, alertAdmins, button, db as getDb, esc, json, layout, realEmail, sendEmails, site, unsubscribeLinks } from './_email.js'

const TZ = 'America/New_York'
const STAFF_ROLES = ['admin', 'pastor', 'leader']
// Same names as TEAMS in src/portal/supabase.js.
const TEAM_LABEL = { worship: 'the worship team', sound: 'the sound team', media: 'the camera and media team', children: "children's ministry", safety: 'the safety team', outreach: 'the outreach team', womens: "women's ministry", mens: "men's ministry" }
const localDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
const weekday = (d = new Date()) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long' }).format(d)
const when = (iso) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))

export async function buildDigest(db, { now = new Date(), since } = {}) {
  const sinceIso = since.toISOString(), nowIso = now.toISOString()
  const isMonday = weekday(now) === 'Monday'
  const isSaturday = weekday(now) === 'Saturday'
  const range = (q) => q.gt('created_at', sinceIso).lte('created_at', nowIso)

  const [week, verse, lessonC, readingC, help, prayers, gatherings, care, praise, announcements] = await Promise.all([
    isMonday ? db.from('reading_weeks').select('passage, days, note, question').eq('week_of', localDate(now)).maybeSingle().then((r) => r.data) : null,
    isMonday ? db.from('memory_verses').select('reference, verse_text').eq('week_of', localDate(now)).maybeSingle().then((r) => r.data) : null,
    range(db.from('lesson_comments').select('author, lesson_id, study_lessons(title, series_id, study_series(status))').eq('hidden', false)).then((r) => r.data || []),
    range(db.from('reading_comments').select('author, reading_weeks(passage)').eq('hidden', false)).then((r) => r.data || []),
    range(db.from('help_posts').select('author, kind, title').eq('hidden', false).eq('status', 'open')).then((r) => r.data || []),
    range(db.from('member_prayers').select('author, share').eq('hidden', false).neq('share', 'pastors')).then((r) => r.data || []),
    range(db.from('gatherings').select('host, title, starts_at').eq('hidden', false).gte('starts_at', nowIso)).then((r) => r.data || []),
    range(db.from('care_pages').select('created_by, title').eq('status', 'open')).then((r) => r.data || []),
    range(db.from('praise_reports').select('author, title').eq('hidden', false)).then((r) => r.data || []),
    range(db.from('announcements').select('author, title, body, team, show_public, created_at').order('created_at')).then((r) => r.data || []),
  ])
  const highlights = isSaturday ? await weekHighlights(db, now) : []

  const [{ data: people }, { data: prefs }] = await Promise.all([
    db.from('profiles').select('id, full_name, email, role, teams').eq('active', true).in('role', MEMBER_ROLES),
    db.from('email_prefs').select('*'),
  ])
  const prefOf = Object.fromEntries((prefs || []).map((p) => [p.profile_id, p]))
  const url = (path) => `${site()}${path}`
  const messages = []

  for (const person of people || []) {
    const pr = prefOf[person.id]
    if (!pr || !realEmail(person.email)) continue
    const mine = (id) => id === person.id
    const isLeader = STAFF_ROLES.includes(person.role)
    const sections = [] // { title, html, text }

    if (pr.weekly_reading && week) {
      const days = (week.days || []).map((d) => `<tr><td style="padding:3px 12px 3px 0;color:#5B5147;font-size:13px;text-transform:uppercase">${esc(d.day)}</td><td style="padding:3px 0"><a style="color:#7A2E2E" href="https://www.biblegateway.com/passage/?search=${encodeURIComponent(d.passage)}&version=NASB1995">${esc(d.passage)}</a></td></tr>`).join('')
      sections.push({
        title: `This week's reading: ${week.passage}`,
        html: `${week.note ? `<p>${esc(week.note)}</p>` : ''}<table style="border-collapse:collapse;margin:6px 0 10px">${days}</table>${week.question ? `<p><strong>Think about:</strong> ${esc(week.question)}</p>` : ''}${button(url('/portal/read'), 'Open Read together')}`,
        text: `This week's reading: ${week.passage}\n${(week.days || []).map((d) => `${d.day}: ${d.passage}`).join('\n')}${week.question ? `\nThink about: ${week.question}` : ''}\n${url('/portal/read')}`,
      })
    }
    if (pr.memory_verse !== false && verse) {
      sections.push({
        title: `Verse of the week: ${verse.reference}`,
        html: `<blockquote style="margin:4px 0 10px;padding:10px 14px;border-left:3px solid #7A2E2E;background:#F7F2EA;font-size:16px;line-height:1.5">${esc(verse.verse_text)}</blockquote><p style="color:#5B5147;font-size:13px">${esc(verse.reference)} (NASB). Say it out loud a few times today, and practice it on your home page.</p>${button(url('/portal/home'), 'Practice the verse')}`,
        text: `Verse of the week: ${verse.reference}\n${verse.verse_text}\nPractice it: ${url('/portal/home')}`,
      })
    }
    if (pr.announcements !== false) {
      // Website announcements are for everyone. Leader ones stay with leaders (and their team).
      const mineToSee = announcements.filter((a) => !mine(a.author) && (a.show_public || (isLeader && (!a.team || (person.teams || []).includes(a.team)))))
      if (mineToSee.length) {
        sections.push({
          title: mineToSee.length === 1 ? `Announcement: ${mineToSee[0].title}` : 'New announcements',
          html: mineToSee.map((a) => `<div style="margin:0 0 14px;padding:10px 14px;border-left:3px solid #B8862F;background:#F7F2EA"><strong>${esc(a.title)}</strong>${a.show_public ? '' : `<div style="color:#8C8171;font-size:12px">For ${a.team ? esc(TEAM_LABEL[a.team] || a.team) : 'all leaders'}</div>`}${a.body ? `<div style="white-space:pre-wrap;margin-top:6px">${esc(a.body)}</div>` : ''}</div>`).join(''),
          text: (mineToSee.length === 1 ? 'Announcement' : 'New announcements') + '\n\n' + mineToSee.map((a) => `${a.title}${a.show_public ? '' : ` (for ${a.team ? TEAM_LABEL[a.team] || a.team : 'all leaders'})`}${a.body ? `\n${a.body}` : ''}`).join('\n\n'),
        })
      }
    }

    if (pr.discussions) {
      const byLesson = {}
      for (const c of lessonC) {
        const l = c.study_lessons
        if (mine(c.author) || !l || l.study_series?.status !== 'published') continue
        const k = c.lesson_id
        byLesson[k] = byLesson[k] || { title: l.title, link: url(`/portal/study/${l.series_id}/${k}`), n: 0 }
        byLesson[k].n++
      }
      const readingN = readingC.filter((c) => !mine(c.author)).length
      const items = Object.values(byLesson).map((x) => ({ text: `${x.n} new comment${x.n > 1 ? 's' : ''} on "${x.title}"`, link: x.link }))
      if (readingN) items.push({ text: `${readingN} new comment${readingN > 1 ? 's' : ''} on this week's reading`, link: url('/portal/read') })
      if (items.length) sections.push(list('New in the discussions', items))
    }
    if (pr.weekly_highlights !== false && highlights.length) {
      const picks = highlights.filter((h) => !mine(h.author)).slice(0, 3)
      if (picks.length) {
        const nameOf = (id) => (people.find((x) => x.id === id)?.full_name || 'A member').split(' ')[0]
        sections.push({
          title: 'This week in Read together',
          html: `<p>Here's some of what your church family shared about ${esc(picks[0].passage)} this week.</p>${picks.map((h) => `<blockquote style="margin:10px 0;padding:8px 12px;border-left:3px solid #7A2E2E;background:#F7F2EA;color:#2B2420"><strong>${esc(nameOf(h.author))}:</strong> ${esc(h.excerpt)}</blockquote>`).join('')}${button(url('/portal/read'), 'Read the whole conversation')}`,
          text: `This week in Read together\n${picks.map((h) => `${nameOf(h.author)}: "${h.excerpt}"`).join('\n\n')}\n${url('/portal/read')}`,
        })
      }
    }
    if (pr.help_board) {
      const items = help.filter((h) => !mine(h.author)).map((h) => ({ text: `${h.kind === 'need' ? 'Need' : 'Offer'}: ${h.title}`, link: url('/portal/help') }))
      if (items.length) sections.push(list('New on the Help board', items))
    }
    if (pr.prayer_wall) {
      // Only a count and a link. Prayer details stay inside the portal.
      const n = prayers.filter((p) => !mine(p.author) && (p.share === 'everyone' || (p.share === 'leaders' && isLeader))).length
      const praiseN = praise.filter((p) => !mine(p.author)).length
      const parts = [n && `${n} new prayer request${n > 1 ? 's' : ''}`, praiseN && `${praiseN} new praise report${praiseN > 1 ? 's' : ''}`].filter(Boolean)
      if (parts.length) {
        const what = parts.join(' and ')
        const there = (n || praiseN) > 1 ? 'There are' : "There's"
        const link = url(n ? '/portal/pray' : '/portal/praise')
        sections.push({
          title: n ? 'New prayer requests' : 'New praise reports',
          html: `<p>${there} ${what} from your church family. Take a minute to pray with them.</p>${button(link, n ? 'Open the Prayer wall' : 'Read the praise reports')}`,
          text: `${n ? 'New prayer requests' : 'New praise reports'}\n${there} ${what} from your church family.\n${link}`,
        })
      }
    }
    if (pr.gatherings) {
      const items = gatherings.filter((g) => !mine(g.host)).map((g) => ({ text: `${g.title}, ${when(g.starts_at)}`, link: url('/portal/gatherings') }))
      if (items.length) sections.push(list('New gatherings', items))
    }
    if (pr.care) {
      const items = care.filter((c) => !mine(c.created_by)).map((c) => ({ text: c.title, link: url('/portal/care') }))
      if (items.length) sections.push(list('New ways to help a family', items))
    }
    if (!sections.length) continue

    const links = unsubscribeLinks(pr.token)
    const first = (person.full_name || '').split(' ')[0]
    const subject = sections.length === 1 ? sections[0].title : (sections[0].title.startsWith("This week's reading") ? `${sections[0].title}, plus what's new` : "What's new at His Place")
    const body = `<p>Good morning${first ? `, ${esc(first)}` : ''}!</p>` + sections.map((s) => `<h2 style="font-family:Georgia,serif;font-size:17px;color:#7A2E2E;margin:20px 0 8px">${esc(s.title)}</h2>${s.html}`).join('')
    messages.push({
      to: [person.email], subject, headers: links.headers,
      html: layout(subject, body, links.footer),
      text: `Good morning${first ? `, ${first}` : ''}!\n\n${sections.map((s) => s.text).join('\n\n')}\n\nChange your emails: ${site()}/portal/account#email-updates\nUnsubscribe: ${links.unsub}`,
    })
  }
  return messages
}

// The week's most appreciated Read together reflections: top-level posts from the last
// seven days, ranked by reactions and replies, one per person.
export async function weekHighlights(db, now = new Date()) {
  const since = new Date(now - 7 * 86400000).toISOString()
  const { data: posts } = await db.from('reading_comments').select('id, author, body, created_at, parent_id, reading_weeks(passage)')
    .eq('hidden', false).gt('created_at', since).lte('created_at', now.toISOString())
  const top = (posts || []).filter((p) => !p.parent_id)
  if (!top.length) return []
  const { data: reacts } = await db.from('comment_reactions').select('item_id').eq('item_table', 'reading_comments').in('item_id', top.map((p) => p.id))
  const score = (p) => (reacts || []).filter((r) => r.item_id === p.id).length + 2 * (posts || []).filter((r) => r.parent_id === p.id).length
  const ranked = top.map((p) => ({ ...p, score: score(p) })).sort((a, b) => b.score - a.score || (b.body.length - a.body.length))
  const seen = new Set(), out = []
  for (const p of ranked) {
    if (seen.has(p.author)) continue
    seen.add(p.author)
    const text = p.body.replace(/\s+/g, ' ').trim()
    const cut = text.length > 240 ? `${text.slice(0, 240).replace(/\s+\S*$/, '')}...` : text
    out.push({ author: p.author, excerpt: cut, passage: p.reading_weeks?.passage || "this week's reading" })
  }
  return out
}

function list(title, items) {
  return {
    title,
    html: `<ul style="padding-left:18px;margin:0">${items.map((i) => `<li style="margin-bottom:6px"><a style="color:#2B2420" href="${esc(i.link)}">${esc(i.text)}</a></li>`).join('')}</ul>`,
    text: `${title}\n${items.map((i) => `- ${i.text}`).join('\n')}`,
  }
}

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return json(res, 401, { error: 'Not allowed.' })
  let db
  try { db = getDb() } catch (e) { return json(res, 500, { error: e.message }) }
  const now = new Date()
  const { data: state } = await db.from('email_state').select('at').eq('key', 'digest').maybeSingle()
  // First run, or a long gap: look back one day at most.
  const since = state?.at && now - new Date(state.at) < 3 * 86400000 ? new Date(state.at) : new Date(now - 86400000)
  await checkBackups(db)
  // Personal emails (care reminders, prayer updates) run on their own, so a problem
  // with one never stops the other.
  let personal = null
  try {
    personal = await personalEmails(db, now)
  } catch (e) {
    personal = { error: e.message }
    await alertAdmins(db, 'personal', "This morning's reminders didn't go out", `The care reminders or prayer updates failed with this message: ${e.message}. They will try again tomorrow morning.`)
  }
  // Pastor Dave's check-in notes to members who've been away two weeks. On their own too.
  try {
    personal = { ...(personal || {}), checkin: await checkinEmails(db, now) }
  } catch (e) {
    await alertAdmins(db, 'checkin', "This morning's check-in notes didn't go out", `The personal check-in notes failed with this message: ${e.message}. They will try again tomorrow morning.`)
  }
  // Seven Days of Hope runs on its own too.
  try {
    personal = { ...(personal || {}), hope: await hopeDue(db, { now }) }
  } catch (e) {
    await alertAdmins(db, 'hope', "This morning's Seven Days of Hope emails didn't go out", `The Seven Days of Hope emails failed with this message: ${e.message}. They will try again tomorrow morning.`)
  }
  try {
    const messages = await buildDigest(db, { now, since })
    const out = messages.length ? await sendEmails(messages) : { sent: 0 }
    if (out.skipped) return json(res, 200, { sent: 0, reason: out.skipped, personal })
    await db.from('email_state').upsert({ key: 'digest', at: now.toISOString() })
    return json(res, 200, { sent: out.sent, personal })
  } catch (e) {
    await alertAdmins(db, 'digest', "This morning's email roundup didn't go out", `The daily email to members failed with this message: ${e.message}. It will try again tomorrow morning.`)
    return json(res, 502, { error: e.message, personal })
  }
}

// The weekly backup runs on Mondays. If the newest copy is more than 8 days old, it has stopped.
// (The digest checks this so a stopped backup can't go unnoticed, and the backup checks the digest.)
export async function checkBackups(db) {
  const { data } = await db.storage.from('backups').list('', { limit: 1, sortBy: { column: 'name', order: 'desc' } })
  const newest = (data || []).find((f) => f.name.startsWith('hisplace-backup-'))
  if (!newest) return null // no copies yet, so nothing has stopped
  const days = (Date.now() - new Date(newest.created_at)) / 86400000
  if (days > 8) await alertAdmins(db, 'backup-missing', 'The weekly backup has stopped', `The newest backup copy is ${Math.floor(days)} days old. A new one should be made every Monday morning. You can make one now from Admin, Backups.`)
  return days
}
