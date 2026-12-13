import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react'
import { supabase, friendlyError } from '../supabase'
import { Notice, PageHead, fmtDate, localISO, useMe } from '../ui'
import { gatewayUrl } from './shared'
import { COUPLES } from './couplesData'

// Couples devotional: 52 weeks for husbands and wives, one short reading and question a day.
// Each member keeps their own place (couples_devo, own row only). Loaded only when someone opens the page.
const ext = { target: '_blank', rel: 'noopener noreferrer' }
const TOTAL = 364
const weekOf = (day) => COUPLES.weeks[Math.ceil(day / 7) - 1]
const dayIn = (day) => ((day - 1) % 7) + 1
const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000)
const todayFor = (started) => {
  if (!started) return 1
  const d = daysBetween(started, localISO())
  return d < 0 ? 1 : (d % TOTAL) + 1
}

function Verse({ refText }) {
  return <a href={gatewayUrl(refText)} {...ext}>{refText} <ExternalLink size={12} /></a>
}

function Day({ day, done, onToggle, canTrack }) {
  const w = weekOf(day)
  const d = dayIn(day)
  const part = COUPLES.parts[w.part]
  const today = w.days[d - 1]
  const devo = (
    <>
      <p className="m-cd-passage">Read together: <Verse refText={w.passage} /></p>
      <blockquote className="m-cd-key">“{w.key.text}” <cite>{w.key.ref}</cite></blockquote>
      {w.devo.map((p, i) => <p key={i}>{p}</p>)}
      {w.note && <Notice>{w.note}</Notice>}
    </>
  )
  return (
    <article className="p-card m-cd-day" aria-live="polite">
      <p className="p-meta">{part.title}, week {w.n} of 52, day {d} of 7</p>
      <h2 className="m-cd-title">{w.title}</h2>
      {d === 1 ? devo : (
        <details className="m-cd-reread">
          <summary>Read this week's devotional again</summary>
          {devo}
        </details>
      )}
      <div className="m-cd-today">
        <h3>{d === 1 ? "Today's verse" : 'Read'}</h3>
        <p><Verse refText={today.ref} /></p>
        <h3>Ask each other</h3>
        <p className="m-cd-ask">{today.ask}</p>
        <p className="p-small">Both of you answer. Take turns going first, and just listen while the other talks.</p>
        <h3>Pray together</h3>
        <p>{w.pray}</p>
        <h3>Try this together this week</h3>
        <p>{w.try}</p>
      </div>
      {canTrack && (
        <label className="p-check m-cd-done"><input type="checkbox" checked={done} onChange={onToggle} /><span>We did today's devotional</span></label>
      )}
    </article>
  )
}

export default function Couples() {
  const me = useMe()
  const [row, setRow] = useState(undefined)
  const [day, setDay] = useState(1)
  const [err, setErr] = useState('')
  const [startOn, setStartOn] = useState(localISO())

  useEffect(() => {
    supabase.from('couples_devo').select('started_on, done').eq('user_id', me.profile.id).maybeSingle()
      .then(({ data, error }) => {
        if (error) setErr(friendlyError(error))
        setRow(data || null)
        setDay(todayFor(data?.started_on))
      })
  }, [me.profile.id])

  const start = async (when) => {
    setErr('')
    const { data, error } = await supabase.from('couples_devo').upsert({ user_id: me.profile.id, started_on: when, done: [], updated_at: new Date().toISOString() }).select('started_on, done').single()
    if (error) return setErr(friendlyError(error))
    setRow(data); setDay(todayFor(data.started_on))
  }
  const restart = async () => {
    if (!window.confirm('Start over from week 1? Your check marks will be cleared.')) return
    await start(localISO())
  }
  const toggle = async () => {
    const was = row.done || []
    const done = was.includes(day) ? was.filter((x) => x !== day) : [...was, day].sort((a, b) => a - b)
    setRow({ ...row, done })
    const { error } = await supabase.from('couples_devo').update({ done, updated_at: new Date().toISOString() }).eq('user_id', me.profile.id)
    if (error) { setRow({ ...row, done: was }); setErr(friendlyError(error)) }
  }

  if (row === undefined) return <p className="p-muted">Loading...</p>
  const today = todayFor(row?.started_on)
  const doneCount = row?.done?.length || 0
  const go = (n) => setDay(((n - 1 + TOTAL) % TOTAL) + 1)

  return (
    <>
      <PageHead title="Couples devotional" intro={COUPLES.intro} />
      <Notice tone="error">{err}</Notice>

      {!row && (
        <div className="p-card m-cd-start">
          <h2 className="p-card-title">Start your year together</h2>
          <p>Pick a time you can both keep, then start on day 1. The page will keep your place, and it'll open to today's devotional each time.</p>
          <button className="button button-primary" onClick={() => start(localISO())}>Start today</button>
          <details className="m-cd-pick">
            <summary>Already started? Pick the day you began</summary>
            <label className="p-field">Day we started
              <input type="date" value={startOn} max={localISO()} onChange={(e) => setStartOn(e.target.value)} />
            </label>
            <button className="button" onClick={() => startOn && start(startOn)}>Save</button>
          </details>
          <p className="p-small">Husband and wife each keep their own place. If you each use your own phone, start on the same day and you'll stay together.</p>
        </div>
      )}

      <div className="m-cd-nav">
        <button className="button" onClick={() => go(day - 1)} aria-label="Previous day"><ChevronLeft size={16} /> Back</button>
        {row && day !== today && <button className="button" onClick={() => setDay(today)}>Today</button>}
        <button className="button" onClick={() => go(day + 1)} aria-label="Next day">Next <ChevronRight size={16} /></button>
      </div>

      <Day day={day} done={!!row?.done?.includes(day)} onToggle={toggle} canTrack={!!row} />

      <div className="p-toolbar m-cd-jump">
        <label className="p-field">Go to a week
          <select className="p-select-small" value={Math.ceil(day / 7)} onChange={(e) => setDay((Number(e.target.value) - 1) * 7 + 1)}>
            {COUPLES.parts.map((p, i) => (
              <optgroup key={p.title} label={p.title}>
                {COUPLES.weeks.filter((w) => w.part === i).map((w) => <option key={w.n} value={w.n}>Week {w.n}: {w.title}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
      </div>

      {row && (
        <p className="p-small">
          You started on {fmtDate(row.started_on)}. You've marked {doneCount} of {TOTAL} days.
          {' '}<button className="p-link" onClick={restart}>Start over</button>
        </p>
      )}

      <details className="p-card m-cd-more">
        <summary><strong>How to use this together</strong></summary>
        <ol className="m-steps">{COUPLES.how.map((h) => <li key={h}>{h}</li>)}</ol>
      </details>

      <details className="p-card m-cd-more">
        <summary><strong>Ways to really connect</strong> <span className="p-meta">Small daily habits that keep you close</span></summary>
        <dl className="m-tools">{COUPLES.connect.map((c) => <div key={c.title}><dt>{c.title}</dt><dd>{c.text}</dd></div>)}</dl>
      </details>

      <details className="p-card m-cd-more">
        <summary><strong>Keeping your love alive</strong> <span className="p-meta">For the long haul</span></summary>
        <dl className="m-tools">{COUPLES.alive.map((c) => <div key={c.title}><dt>{c.title}</dt><dd>{c.text}</dd></div>)}</dl>
      </details>

      <details className="p-card m-cd-more">
        <summary><strong>Date nights that don't cost much</strong> <span className="p-meta">Free and cheap ideas</span></summary>
        {COUPLES.dates.map((g) => (
          <div key={g.title}>
            <h3 className="m-cd-h">{g.title}</h3>
            <ul className="m-steps">{g.ideas.map((i) => <li key={i}>{i}</li>)}</ul>
          </div>
        ))}
      </details>

      <p className="p-small m-cd-care">{COUPLES.care}</p>
    </>
  )
}
