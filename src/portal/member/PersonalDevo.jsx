import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react'
import { supabase, friendlyError } from '../supabase'
import { Notice, PageHead, fmtDate, localISO, useMe } from '../ui'
import { gatewayUrl } from './shared'

// One page for the men's and the ladies' devotionals: 52 weeks, one short reading and question a day.
// Each member keeps their own place in each one (personal_devo, own rows only, keyed by kind).
// MenDevotional.jsx and LadiesDevotional.jsx pass in their own data, so each loads only when opened.
const ext = { target: '_blank', rel: 'noopener noreferrer' }
const TOTAL = 364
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

function Day({ data, day, done, onToggle, canTrack }) {
  const w = data.weeks[Math.ceil(day / 7) - 1]
  const d = dayIn(day)
  const part = data.parts[w.part]
  const today = w.days[d - 1]
  const devo = (
    <>
      <p className="m-cd-passage">Read: <Verse refText={w.passage} /></p>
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
        <h3>Think it through</h3>
        <p className="m-cd-ask">{today.ask}</p>
        <p className="p-small">Take your time. Write your answer down if you can, and be honest. God already knows.</p>
        <h3>Pray</h3>
        <p>{w.pray}</p>
        <h3>Try this this week</h3>
        <p>{w.try}</p>
      </div>
      {canTrack && (
        <label className="p-check m-cd-done"><input type="checkbox" checked={done} onChange={onToggle} /><span>I did today's devotional</span></label>
      )}
    </article>
  )
}

export default function PersonalDevo({ data, kind, title }) {
  const me = useMe()
  const [row, setRow] = useState(undefined)
  const [day, setDay] = useState(1)
  const [err, setErr] = useState('')
  const [startOn, setStartOn] = useState(localISO())
  const mine = () => supabase.from('personal_devo')

  useEffect(() => {
    mine().select('started_on, done').eq('user_id', me.profile.id).eq('kind', kind).maybeSingle()
      .then(({ data: r, error }) => {
        if (error) setErr(friendlyError(error))
        setRow(r || null)
        setDay(todayFor(r?.started_on))
      })
  }, [me.profile.id, kind])

  const start = async (when) => {
    setErr('')
    const { data: r, error } = await mine()
      .upsert({ user_id: me.profile.id, kind, started_on: when, done: [], updated_at: new Date().toISOString() })
      .select('started_on, done').single()
    if (error) return setErr(friendlyError(error))
    setRow(r); setDay(todayFor(r.started_on))
  }
  const restart = async () => {
    if (!window.confirm('Start over from week 1? Your check marks will be cleared.')) return
    await start(localISO())
  }
  const toggle = async () => {
    const was = row.done || []
    const done = was.includes(day) ? was.filter((x) => x !== day) : [...was, day].sort((a, b) => a - b)
    setRow({ ...row, done })
    const { error } = await mine().update({ done, updated_at: new Date().toISOString() }).eq('user_id', me.profile.id).eq('kind', kind)
    if (error) { setRow({ ...row, done: was }); setErr(friendlyError(error)) }
  }

  if (row === undefined) return <p className="p-muted">Loading...</p>
  const today = todayFor(row?.started_on)
  const doneCount = row?.done?.length || 0
  const go = (n) => setDay(((n - 1 + TOTAL) % TOTAL) + 1)

  return (
    <>
      <PageHead title={title} intro={data.intro} />
      <Notice tone="error">{err}</Notice>

      {!row && (
        <div className="p-card m-cd-start">
          <h2 className="p-card-title">Start your year</h2>
          <p>Pick a time you can keep, then start on day 1. The page will keep your place, and it'll open to today's devotional each time.</p>
          <button className="button button-primary" onClick={() => start(localISO())}>Start today</button>
          <details className="m-cd-pick">
            <summary>Already started? Pick the day you began</summary>
            <label className="p-field">Day I started
              <input type="date" value={startOn} max={localISO()} onChange={(e) => setStartOn(e.target.value)} />
            </label>
            <button className="button" onClick={() => startOn && start(startOn)}>Save</button>
          </details>
          <p className="p-small">Going through it with a friend or a group? Start on the same day and you'll stay together.</p>
        </div>
      )}

      <div className="m-cd-nav">
        <button className="button" onClick={() => go(day - 1)} aria-label="Previous day"><ChevronLeft size={16} /> Back</button>
        {row && day !== today && <button className="button" onClick={() => setDay(today)}>Today</button>}
        <button className="button" onClick={() => go(day + 1)} aria-label="Next day">Next <ChevronRight size={16} /></button>
      </div>

      <Day data={data} day={day} done={!!row?.done?.includes(day)} onToggle={toggle} canTrack={!!row} />

      <div className="p-toolbar m-cd-jump">
        <label className="p-field">Go to a week
          <select className="p-select-small" value={Math.ceil(day / 7)} onChange={(e) => setDay((Number(e.target.value) - 1) * 7 + 1)}>
            {data.parts.map((p, i) => (
              <optgroup key={p.title} label={p.title}>
                {data.weeks.filter((w) => w.part === i).map((w) => <option key={w.n} value={w.n}>Week {w.n}: {w.title}</option>)}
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
        <summary><strong>For your season of life</strong> <span className="p-meta">Weeks that speak to where you are</span></summary>
        <dl className="m-tools">
          {data.seasons.map((s) => (
            <div key={s.title}>
              <dt>{s.title}</dt>
              <dd>
                {s.text}
                <span className="m-pd-weeks">
                  {s.weeks.map((n) => (
                    <button key={n} className="p-link" onClick={() => { setDay((n - 1) * 7 + 1); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
                      Week {n}: {data.weeks[n - 1].title}
                    </button>
                  ))}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </details>

      <details className="p-card m-cd-more">
        <summary><strong>How to use this</strong></summary>
        <ol className="m-steps">{data.how.map((h) => <li key={h}>{h}</li>)}</ol>
      </details>

      <details className="p-card m-cd-more">
        <summary><strong>Habits that help you grow</strong> <span className="p-meta">Small things that add up</span></summary>
        <dl className="m-tools">{data.habits.map((c) => <div key={c.title}><dt>{c.title}</dt><dd>{c.text}</dd></div>)}</dl>
      </details>

      <p className="p-small m-cd-care">{data.care}</p>
    </>
  )
}
