import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { callFit } from '../supabase'
import { Notice, PageHead } from '../ui'

// Remembers that someone came here from the fitness app, so an emailed sign-in link can bring them back.
const KEY = 'hp-go-fit'
export const rememberFit = () => { try { localStorage.setItem(KEY, String(Date.now())) } catch { /* storage is off */ } }
const forgetFit = () => { try { localStorage.removeItem(KEY) } catch { /* storage is off */ } }
export const wantsFit = () => { try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < 30 * 60000 } catch { return false } }

export default function Fitness() {
  const [params, setParams] = useSearchParams()
  const [linked, setLinked] = useState(null)
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState(null)
  const [err, setErr] = useState('')
  const started = useRef(false)

  // Where to land in the fitness app: the challenge page, or the screen that switches accounts.
  const open = async (to) => {
    setBusy(true); setErr('')
    try {
      const { pass } = await callFit('portal_pass', {})
      window.location.assign(`/fit/#/portal/${pass}${to ? `/${to}` : ''}`)
      // If they come back to this page with the back button, the button should work again.
      setTimeout(() => setBusy(false), 4000)
    } catch (e) { setErr(e.message); setBusy(false) }
  }
  const getCode = async () => {
    setErr('')
    try { setCode(await callFit('portal_pass', { want: 'code' })) } catch (e) { setErr(e.message) }
  }
  useEffect(() => {
    if (started.current) return
    started.current = true
    forgetFit()
    const to = params.get('go')
    if (to) { setParams({}, { replace: true }); open(to === 'challenges' ? to : '') }
    callFit('portal_pass', { want: 'status' }).then((r) => setLinked(r.linked || false)).catch(() => setLinked(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <PageHead title="Fitness app" intro="Renewed Strength is our church's free fitness app, with workouts, walks, food, and encouragement." />
      <div className="p-card">
        <h2 className="p-card-title">{linked ? `You're connected as @${linked.username}` : 'You already have a way in'}</h2>
        <p>{linked ? 'Tap below and you\'re signed in.' : 'Your portal sign in works there too, so there\'s no new password to remember. If you\'ve already got a fitness account, you can connect it and keep all your history.'}</p>
        <Notice tone="error">{err}</Notice>
        <button className="button button-primary" disabled={busy} onClick={() => open()}>{busy ? 'Opening...' : 'Open the fitness app'}</button>
        {linked && <p style={{ marginTop: 14 }}><button type="button" className="p-link" disabled={busy} onClick={() => open('switch')}>Not the right account?</button></p>}
        <p className="p-meta" style={{ marginTop: 14 }}>Your workouts, weight, and food stay in the fitness app. They don't show up here in the portal.</p>
      </div>
      {linked && (
        <div className="p-card">
          <h2 className="p-card-title">Using it from your home screen?</h2>
          {code ? (
            <>
              <p>In the fitness app, tap <strong>Use my church portal sign in</strong>, then type these in.</p>
              <p>Username: <strong>{code.username}</strong><br />Code: <strong style={{ fontSize: '1.5em', letterSpacing: '.08em' }}>{code.code}</strong></p>
              <p className="p-meta">The code works for an hour. Don't share it with anyone.</p>
            </>
          ) : (
            <>
              <p>The app on your home screen keeps its own sign in. Get a code here and you'll only have to do it once.</p>
              <button className="button button-secondary" onClick={getCode}>Get a sign-in code</button>
            </>
          )}
        </div>
      )}
    </>
  )
}
