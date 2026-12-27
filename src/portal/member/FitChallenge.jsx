import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Footprints, X } from 'lucide-react'
import { callFit } from '../supabase'
import { fmtDate } from '../ui'

// Same roads and the same 20 minutes a mile as the fitness app.
const ROADS = { emmaus: 7, jericho: 15, bethlehem: 90, damascus: 135 }
const UNITS = { workouts: 'workouts', minutes: 'active minutes', days: 'active days', wins: 'wins', pounds: 'pounds lost' }

// The church fitness challenge, for everybody in the portal. Church total only.
export default function FitChallenge() {
  const [r, setR] = useState(null)
  const [hide, setHide] = useState(false)
  useEffect(() => { callFit('portal_challenge', {}).then(setR).catch(() => {}) }, [])
  const c = r?.challenge
  if (!c || hide) return null
  // Hiding it while people are still signing on doesn't hide it once it starts.
  const key = `hp-fit-challenge-${c.id}${c.waiting ? '-w' : ''}`
  try { if (localStorage.getItem(key) === '1') return null } catch { /* storage is off */ }
  const miles = c.metric === 'minutes' && ROADS[c.journey]
  const goal = miles || c.goal
  const done = c.total === null ? null : miles ? Math.floor(c.total / 20) : Math.round(c.total)
  const early = c.start > r.today
  const pct = goal && done !== null ? Math.min(100, Math.round((done / goal) * 100)) : 0
  const unit = miles ? 'miles' : UNITS[c.metric] || ''
  return (
    <div className="p-card m-home-ask">
      <Footprints size={22} aria-hidden="true" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 className="p-card-title">{c.title}</h2>
        <p>{c.waiting ? "We're getting people together for a church fitness challenge. It starts once enough of us are in." : early ? `Our church fitness challenge starts ${fmtDate(c.start)}.` : `Our church fitness challenge runs through ${fmtDate(c.end)}.`}{miles ? ' Every 20 active minutes moves us one mile.' : ''}</p>
        {!!c.waiting && c.people !== null && <p><strong>{c.people} of us</strong> are in so far.</p>}
        {!early && done !== null && <>
          <p><strong>{done.toLocaleString()}{goal ? ` of ${goal.toLocaleString()}` : ''} {unit}</strong> so far, from {c.people} of us.</p>
          {goal > 0 && <div className="m-progress" role="progressbar" aria-label="Church progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} style={{ marginBottom: 14 }}><span style={{ width: `${pct}%` }} /></div>}
        </>}
        <Link className="button button-primary" to="/portal/fitness?go=challenges">{c.waiting ? (c.joined ? "You're in. Take a look" : 'Count me in') : c.joined ? 'See how we\'re doing' : 'Join us'}</Link>
      </div>
      <button type="button" className="m-home-ask-x" aria-label="Hide this" title="Hide this" onClick={() => { try { localStorage.setItem(key, '1') } catch { /* storage is off */ } setHide(true) }}><X size={18} /></button>
    </div>
  )
}
