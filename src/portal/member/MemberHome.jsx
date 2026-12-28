import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Heart, CalendarHeart, BookMarked, X } from 'lucide-react'
import { supabase, friendlyError, isLoginId } from '../supabase'
import { Badge, Empty, Notice, PageHead, fmtDate, fmtDateTime, today, useMe, usePeople, usePortal } from '../ui'
import { Celebrations } from './Community'
import { PassageLinks, gatewayUrl } from './shared'
import DailyQuestion from './Trivia'
import ForYou from './ForYou'
import FitChallenge from './FitChallenge'
import { MemoryVerseCard, SermonFollowup } from './Grow'
import { InviteNudge, NewMembers, PrayForOne, PrayerListAsk } from './Together'

export const CONDUCT = [
  'Speak the truth in love (Ephesians 4:15). Be kind, even when you disagree.',
  "Keep what's shared here within our church family. Don't copy or share others' prayer requests, posts, or contact information outside the portal.",
  "Protect our children. Don't post children's photos, schools, or schedules.",
  'No selling, fundraising, or political campaigning.',
  'If something concerns you, use Report, or talk with a pastor.',
  'Pastors and admins may hide posts or remove access to keep the community safe.',
]

export function ConductGate({ children }) {
  const me = useMe()
  const { reloadProfile } = usePortal()
  const [agree, setAgree] = useState(false)
  const [err, setErr] = useState('')
  if (!me.isMember || me.profile.conduct_accepted_at) return children
  const accept = async () => {
    const { error } = await supabase.from('profiles').update({ conduct_accepted_at: new Date().toISOString() }).eq('id', me.profile.id)
    if (error) return setErr(friendlyError(error))
    reloadProfile()
  }
  return (
    <div className="p-card m-conduct">
      <h1>Welcome to the His Place member portal</h1>
      <p>This is a private space for our church family to study God's Word, pray for one another, and care for each other between Sundays. Before you begin, please read our community guidelines.</p>
      <ol>{CONDUCT.map((c) => <li key={c}>{c}</li>)}</ol>
      <label className="p-check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>I agree to these guidelines.</span></label>
      <Notice tone="error">{err}</Notice>
      <button className="button button-primary" disabled={!agree} onClick={accept}>Enter the member portal</button>
    </div>
  )
}

// Just the four places people go most. Everything else is one tap away in the menu.
const TILES = [
  ['/portal/read', 'Read together', BookMarked],
  ['/portal/pray', 'Prayer wall', Heart],
  ['/portal/study', 'Bible study', BookOpen],
  ['/portal/gatherings', 'Gatherings', CalendarHeart],
]

// Remembers a small "not now" on this device only. Never blocks the page if storage is off.
const seen = (key) => { try { return localStorage.getItem(key) === '1' } catch { return false } }
const remember = (key) => { try { localStorage.setItem(key, '1') } catch { /* storage is off */ } }
const mondayKey = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10) }

// Once a week, for anyone who hasn't shared a prayer need in the last seven days.
function WeeklyPrayAsk() {
  const key = `hp-pray-ask-${mondayKey()}`
  const [hide, setHide] = useState(() => seen(key))
  if (hide) return null
  return (
    <div className="p-card m-home-ask">
      <Heart size={22} aria-hidden="true" />
      <div>
        <h2 className="p-card-title">How can we pray for you this week?</h2>
        <p>Big or small, your church family wants to pray with you. You choose who sees it, and you can keep it to the pastors only.</p>
        <Link className="button button-primary" to="/portal/pray?share=1">Share a prayer need</Link>
      </div>
      <button type="button" className="m-home-ask-x" aria-label="Not this week" title="Not this week" onClick={() => { remember(key); setHide(true) }}><X size={18} /></button>
    </div>
  )
}

// Points people to the 52-week devotionals until they start one (or say not now).
function DevotionalsCard() {
  const key = 'hp-devo-card-hidden'
  const [hide, setHide] = useState(() => seen(key))
  if (hide || new Date() > new Date('2027-02-01T00:00:00')) return null
  return (
    <div className="p-card m-home-ask">
      <BookOpen size={22} aria-hidden="true" />
      <div>
        <h2 className="p-card-title">New: a year of devotionals</h2>
        <p>52 weeks, a few minutes a day, with a verse and a question for every day. The new year is a great time to start.</p>
        <p className="m-home-ask-links"><Link to="/portal/couples">For couples</Link><Link to="/portal/men">For men</Link><Link to="/portal/ladies">For ladies</Link></p>
      </div>
      <button type="button" className="m-home-ask-x" aria-label="Hide this" title="Hide this" onClick={() => { remember(key); setHide(true) }}><X size={18} /></button>
    </div>
  )
}

export default function MemberHome() {
  const me = useMe()
  const { name } = usePeople()
  const [d, setD] = useState(null)
  useEffect(() => {
    const rows = (q) => q.then((r) => r.data || [])
    Promise.all([
      rows(supabase.from('reading_weeks').select('*').lte('week_of', today()).order('week_of', { ascending: false }).limit(1)),
      rows(supabase.from('reading_weeks').select('*').gt('week_of', today()).order('week_of', { ascending: true }).limit(1)),
      rows(supabase.from('gatherings').select('*').gte('starts_at', new Date().toISOString()).order('starts_at').limit(3)),
      rows(supabase.from('member_prayers').select('id, title, author, created_at').eq('answered', false).eq('pastors_only', false).order('created_at', { ascending: false }).limit(4)),
      rows(supabase.from('care_pages').select('id, title').eq('status', 'open')),
      rows(supabase.from('help_posts').select('id, title, kind').eq('status', 'open').order('created_at', { ascending: false }).limit(3)),
      rows(supabase.from('lesson_progress').select('lesson_id, completed_at, study_lessons(series_id, position, study_series(title))').order('completed_at', { ascending: false }).limit(1)),
      rows(supabase.from('pastor_questions').select('id').eq('author', me.profile.id).not('answered_at', 'is', null)),
      rows(supabase.from('email_prefs').select('profile_id').eq('profile_id', me.profile.id)),
      rows(supabase.from('member_prayers').select('id').eq('author', me.profile.id).gte('created_at', new Date(Date.now() - 7 * 86400000).toISOString()).limit(1)),
      rows(supabase.from('couples_devo').select('started_on').eq('user_id', me.profile.id).limit(1)),
      rows(supabase.from('personal_devo').select('kind').eq('user_id', me.profile.id).limit(1)),
    ]).then(([reading, nextReading, gatherings, prayers, care, help, progress, answered, emailPrefs, myPrayers, couples, personal]) => setD({ emailChosen: emailPrefs.length > 0, reading: reading[0], nextReading: nextReading[0], gatherings, prayers, care, help, progress: progress[0], answered, prayedThisWeek: myPrayers.length > 0, startedDevo: couples.length + personal.length > 0 }))
  }, [me.profile.id])
  const first = (me.profile.full_name || '').split(' ')[0]
  // The greeting, tiles, and cards that fetch their own data show right away.
  // Only the summary cards below wait for these queries.
  const s = d?.progress?.study_lessons
  return (
    <>
      <PageHead title={`Welcome${first ? `, ${first}` : ''}`} intro="Your His Place family, all week long." />
      <div className="m-tiles m-tiles-4">{TILES.map(([to, label, Icon]) => <Link key={to} to={to} className="m-tile"><Icon size={22} aria-hidden="true" /><span>{label}</span></Link>)}</div>
      {d?.answered.length > 0 && <Notice tone="success">The pastor has answered your question. <Link to="/portal/ask">Read the answer</Link></Notice>}
      {/* Invitations and suggestions take turns: only the first one that applies shows (see .m-one-at-a-time).
          Saying yes, no, or closing one brings up the next another day. */}
      <div className="m-one-at-a-time">
        {d && !d.emailChosen && !isLoginId(me.profile.email) && <div className="p-card m-email-nudge"><strong>Get email updates?</strong> Choose emails for the weekly reading, new discussions, prayer needs, and more. <Link to="/portal/account#email-updates">Choose your emails</Link></div>}
        <PrayerListAsk />
        {d && !d.prayedThisWeek && (me.profile.pray_listed || me.profile.pray_asked_at) && <WeeklyPrayAsk />}
        <FitChallenge />
        {d && !d.startedDevo && <DevotionalsCard />}
        <InviteNudge />
      </div>
      <ForYou />
      {!d ? <p className="p-muted">Loading...</p> : <>
      <div className="p-dash-grid">
        <div className="p-card">
          <h2 className="p-card-title">This week's reading</h2>
          {d.reading ? (() => {
            const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()]
            const todays = (d.reading.days || []).find((x) => x.day === dayName)
            return <>
              <p><strong>{d.reading.passage}</strong></p>
              {todays ? <><p>Today: <a href={gatewayUrl(todays.passage)} target="_blank" rel="noopener noreferrer">{todays.passage}</a></p>{todays.question && <p className="p-small">{todays.question}</p>}</> : <PassageLinks passage={d.reading.passage} />}
              <p><Link to="/portal/read">Read together and share</Link></p>
            </>
          })() : d.nextReading ? <><p>Starts {fmtDate(d.nextReading.week_of)}: <strong>{d.nextReading.passage}</strong></p><p><Link to="/portal/read">See the plan</Link></p></> : <p className="p-muted">Coming soon.</p>}
        </div>
        <div className="p-card">
          <h2 className="p-card-title">Keep studying</h2>
          {s ? <p>You last finished lesson {s.position} of <strong>{s.study_series?.title}</strong>. <Link to={`/portal/study/${s.series_id}`}>Pick up where you left off</Link></p>
            : <p>Find a study by book, teacher, or style. <Link to="/portal/study">Browse the library</Link></p>}
        </div>
        <div className="p-card">
          <h2 className="p-card-title">Coming up</h2>
          {d.gatherings.length ? <ul className="p-team-list">{d.gatherings.map((g) => <li key={g.id}><strong>{g.title}</strong><br /><span className="p-meta">{fmtDateTime(g.starts_at)}</span></li>)}</ul> : <p className="p-muted">Nothing planned. <Link to="/portal/gatherings">Host something</Link></p>}
        </div>
        <div className="p-card">
          <h2 className="p-card-title">Prayer needs</h2>
          {d.prayers.length ? <ul className="p-team-list">{d.prayers.map((p) => <li key={p.id}>{p.title} <span className="p-meta">· {name(p.author) || 'a member'}, {fmtDate(p.created_at)}</span></li>)}</ul> : <p className="p-muted">No needs shared right now.</p>}
          <Link to="/portal/pray">Prayer wall</Link>
        </div>
      </div>
      {(d.care.length > 0 || d.help.length > 0) && (
        <div className="p-card">
          <h2 className="p-card-title">Ways to help this week</h2>
          <ul className="p-team-list">
            {d.care.map((c) => <li key={c.id}><Badge tone="warn">Meals</Badge> <Link to="/portal/care">{c.title}</Link></li>)}
            {d.help.map((h) => <li key={h.id}><Badge tone={h.kind === 'need' ? 'warn' : 'success'}>{h.kind === 'need' ? 'Need' : 'Offer'}</Badge> <Link to="/portal/help">{h.title}</Link></li>)}
          </ul>
        </div>
      )}
      </>}
      <h2 className="m-home-sub">A few minutes for today</h2>
      <PrayForOne />
      <MemoryVerseCard />
      <DailyQuestion />
      <SermonFollowup />
      <NewMembers />
      <Celebrations compact />
    </>
  )
}

export function Moderation() {
  const [rows, setRows] = useState(null)
  const load = async () => {
    const { data } = await supabase.from('content_reports').select('*').eq('resolved', false).order('created_at', { ascending: false })
    const out = []
    for (const r of data || []) {
      const { data: item } = await supabase.from(r.item_table).select('*').eq('id', r.item_id).maybeSingle()
      out.push({ ...r, item })
    }
    setRows(out)
  }
  useEffect(() => { load() }, [])
  const { name } = usePeople()
  const resolve = async (r, hide) => {
    if (hide && r.item) await supabase.from(r.item_table).update({ hidden: true }).eq('id', r.item_id)
    await supabase.from('content_reports').update({ resolved: true }).eq('id', r.id)
    load()
  }
  const label = { lesson_comments: 'Study discussion', member_prayers: 'Prayer request', member_prayer_comments: 'Prayer encouragement', help_posts: 'Help board post', help_replies: 'Help board reply', gatherings: 'Gathering', reading_comments: 'Reading comment', praise_reports: 'Praise report', praise_comments: 'Praise report comment' }
  return (
    <>
      <PageHead title="Reported posts" intro="Posts members have flagged for a pastor to review. Hiding a post removes it for everyone except its author." />
      {rows === null ? <p className="p-muted">Loading...</p> : rows.length === 0 ? <Empty>Nothing reported. Praise God!</Empty> : rows.map((r) => (
        <div className="p-card" key={r.id}>
          <div className="p-item-head"><h3>{label[r.item_table]}</h3><span className="p-meta">Reported by {name(r.reporter) || 'a member'}, {fmtDate(r.created_at)}</span></div>
          {r.reason && <Notice tone="warn">Reason: {r.reason}</Notice>}
          {r.item ? <p className="p-pre m-quoted">{r.item.title || r.item.body}{r.item.title && r.item.body ? `\n\n${r.item.body}` : ''}</p> : <p className="p-muted">This post was already deleted.</p>}
          {r.item && <div className="p-meta">Posted by {name(r.item.author || r.item.host) || 'a member'}{r.item.hidden ? ' · already hidden' : ''}</div>}
          <div className="p-row-actions">
            {r.item && !r.item.hidden && <button className="button button-primary" onClick={() => resolve(r, true)}>Hide post</button>}
            <button className="button button-secondary" onClick={() => resolve(r, false)}>It's fine, dismiss</button>
          </div>
        </div>
      ))}
    </>
  )
}
