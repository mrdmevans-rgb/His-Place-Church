import { useEffect, useState } from 'react'
import { supabase, roleLabel, teamLabel, friendlyError, callAdmin, isLoginId, loginIdOf, contactLabel } from '../supabase'
import { Badge, Form, Notice, PageHead, useMe, usePortal } from '../ui'
import { deviceKind, useInstall } from '../install'
import { currentDevice, pushSupport, sendTest, turnOff, turnOn } from '../push'

// Crop to a centered square and shrink to 800px so every team photo matches.
export async function squareJpeg(file, size = 800) {
  const img = await new Promise((resolve, reject) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = () => reject(new Error("That file couldn't be read as a photo. Try a JPG or PNG."))
    i.src = URL.createObjectURL(file)
  })
  const s = Math.min(img.naturalWidth, img.naturalHeight)
  // Bias toward the top third, where faces usually are.
  const sx = (img.naturalWidth - s) / 2
  const sy = Math.max(0, Math.min(img.naturalHeight - s, (img.naturalHeight - s) * 0.3))
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = Math.min(size, s)
  canvas.getContext('2d').drawImage(img, sx, sy, s, s, 0, 0, canvas.width, canvas.height)
  URL.revokeObjectURL(img.src)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
}

function BioEditor() {
  const me = useMe()
  const [bio, setBio] = useState(undefined)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [msg, setMsg] = useState({ tone: '', text: '' })
  const load = async () => {
    const { data } = await supabase.from('team_bios').select('*').eq('profile_id', me.profile.id).maybeSingle()
    setBio(data || null)
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const photoUrl = bio?.photo_path ? supabase.storage.from('team-photos').getPublicUrl(bio.photo_path).data.publicUrl : null

  const save = async (v) => {
    const payload = { display_name: v.display_name, title: v.title, bio: v.bio }
    const { error } = bio
      ? await supabase.from('team_bios').update(payload).eq('profile_id', me.profile.id)
      : await supabase.from('team_bios').insert({ ...payload, profile_id: me.profile.id })
    if (error) return error
    setMsg({ tone: 'success', text: 'Saved. An admin will review it before it shows on the website.' })
    load()
    return null
  }
  const upload = async (file) => {
    if (!file) return
    if (!bio) return setMsg({ tone: 'error', text: 'Save your name and bio first, then add a photo.' })
    setPhotoBusy(true)
    try {
      // 480px is sharp on phones at the 160px the Team page shows.
      const blob = await squareJpeg(file, 480)
      const path = `${me.profile.id}/${Date.now()}.jpg`
      const { error } = await supabase.storage.from('team-photos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
      if (error) throw error
      const old = bio.photo_path
      const { error: e2 } = await supabase.from('team_bios').update({ photo_path: path }).eq('profile_id', me.profile.id)
      if (e2) throw e2
      if (old) await supabase.storage.from('team-photos').remove([old])
      setMsg({ tone: 'success', text: 'Photo uploaded. An admin will review it before it shows on the website.' })
      load()
    } catch (e) {
      setMsg({ tone: 'error', text: friendlyError(e) })
    }
    setPhotoBusy(false)
  }

  if (bio === undefined) return null
  const status = !bio ? null : bio.status === 'approved' ? ['On the website', 'success'] : bio.status === 'pending' ? ['Waiting for admin approval', 'warn'] : ['Not on the website', 'neutral']
  return (
    <div className="p-card">
      <div className="p-item-head"><h2 className="p-card-title">My website bio</h2>{status && <Badge tone={status[1]}>{status[0]}</Badge>}</div>
      <p className="p-muted">This appears on the public Meet the Team page after an admin approves it. Write it for someone visiting His Place for the first time.</p>
      {bio?.review_note && bio.status !== 'approved' && <Notice tone="info"><strong>Note from admin: </strong>{bio.review_note}</Notice>}
      <div className="p-bio-edit">
        <div className="p-bio-photo">
          {photoUrl ? <img src={photoUrl} alt="Your team photo" /> : <div className="p-bio-nophoto">No photo yet</div>}
          <label className="button button-secondary">{photoBusy ? 'Uploading...' : photoUrl ? 'Change photo' : 'Add a photo'}
            <input type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files[0])} />
          </label>
          <small className="p-muted">A friendly, well lit photo from the shoulders up works best. We crop it square for you.</small>
        </div>
        <div>
          <Form
            key={bio?.updated_at || 'new'}
            fields={[
              { name: 'display_name', label: 'Name as it should appear', required: true, max: 120 },
              { name: 'title', label: 'Role or title', max: 120, placeholder: 'For example: Worship Leader' },
              { name: 'bio', label: 'Bio', type: 'textarea', rows: 7, max: 3000, help: 'A few sentences about you, your family, how you came to faith, and what you love about serving at His Place.' },
            ]}
            initial={bio || { display_name: me.profile.full_name }}
            onSubmit={save}
            submitLabel={bio ? 'Save changes' : 'Save bio'}
          />
        </div>
      </div>
      <Notice tone={msg.tone || 'info'}>{msg.text}</Notice>
    </div>
  )
}

function EmailCard() {
  const me = useMe()
  const { reloadProfile } = usePortal()
  const noEmail = isLoginId(me.profile.email)
  const [email, setEmail] = useState(noEmail ? '' : me.profile.email)
  const [again, setAgain] = useState('')
  const changing = email.trim().toLowerCase() !== (noEmail ? '' : me.profile.email)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ tone: '', text: '' })
  const save = async (e) => {
    e.preventDefault()
    if (email.trim().toLowerCase() === me.profile.email) return
    // A typo here would change how they sign in, so ask for it twice.
    if (again.trim().toLowerCase() !== email.trim().toLowerCase()) return setMsg({ tone: 'error', text: "The two emails don't match. Please type it the same way both times." })
    setBusy(true)
    try {
      await callAdmin({ action: 'set-email', email })
      setMsg({ tone: 'success', text: `Saved. From now on, sign in with ${email.trim().toLowerCase()}. Your password stays the same.` })
      setAgain('')
      reloadProfile()
    } catch (err) { setMsg({ tone: 'error', text: err.message }) }
    setBusy(false)
  }
  return (
    <form className="p-card p-form" onSubmit={save}>
      <h2 className="p-card-title">{noEmail ? 'Add your email' : 'Email'}</h2>
      {noEmail
        ? <p className="p-muted">You sign in with your login ID <strong>{loginIdOf(me.profile.email)}</strong>. Add an email anytime, and you'll sign in with your email instead. Your password stays the same.</p>
        : <p className="p-muted">You sign in with this email. Your password stays the same if you change it.</p>}
      <div className="p-inline-form">
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" aria-label="Email" autoComplete="email" />
        {changing && <input type="email" required value={again} onChange={(e) => setAgain(e.target.value)} placeholder="Type it again" aria-label="Type the email again" autoComplete="off" onPaste={(e) => e.preventDefault()} />}
        <button className="button button-secondary" disabled={busy}>{busy ? 'Saving...' : noEmail ? 'Add email' : 'Change email'}</button>
      </div>
      <Notice tone={msg.tone || 'info'}>{msg.text}</Notice>
    </form>
  )
}

function Password() {
  const me = useMe()
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState({ tone: '', text: '' })
  const save = async (e) => {
    e.preventDefault()
    if (pw.length < 10) return setMsg({ tone: 'error', text: 'Please use at least 10 characters.' })
    const { error } = await supabase.auth.updateUser({ password: pw })
    setPw('')
    setMsg(error ? { tone: 'error', text: friendlyError(error) } : { tone: 'success', text: isLoginId(me.profile.email) ? `Password saved. Sign in with your login ID ${loginIdOf(me.profile.email)} and this password.` : 'Password saved. You can now sign in with your email and password, or keep using email links.' })
  }
  return (
    <form className="p-card p-form" onSubmit={save}>
      <h2 className="p-card-title">Password</h2>
      <p className="p-muted">{isLoginId(me.profile.email) ? 'Set a password so you can sign in anytime with your login ID.' : 'Optional. You can always sign in with an emailed link instead.'}</p>
      <div className="p-inline-form">
        <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password (10+ characters)" aria-label="New password" />
        <button className="button button-secondary">Set password</button>
      </div>
      <Notice tone={msg.tone || 'info'}>{msg.text}</Notice>
    </form>
  )
}


// Members choose which automatic emails they get. Stored in email_prefs (only they can see it).
export const EMAIL_CHOICES = [
  ['pastor_answers', 'When the pastor answers my question', 'Sent right away. Only you see your question and the answer.'],
  ['care_reminders', 'A reminder when I signed up to help a family', 'The morning before your day on the Care calendar: what you signed up for and where to drop it off.'],
  ['prayer_updates', 'When people pray for my requests', 'A short morning note when someone starts praying for your request or leaves an encouragement.'],
  ['direct_messages', 'When a church leader sends me a message', 'Sent right away: a short note that a message is waiting in the portal. The message itself is never emailed.'],
  ['checkin_notes', 'A note from Pastor Dave if I\'ve been away a while', 'If you haven\'t been in the portal for two weeks, Pastor Dave may send a short personal note. Two at most.'],
  ['weekly_highlights', 'Saturday highlights from Read together', 'A few of the reflections people shared about the week\'s reading, on Saturday morning.'],
  ['post_replies', 'When people reply to me, welcome me, or pray for me', 'A short morning note when someone replies to something you shared, says Amen, Love this, Thank you, or Praying, welcomes you, or prays for you by name.'],
  ['weekly_reading', "This week's Read together plan", 'Monday morning: the week’s five readings and the question to think about.'],
  ['memory_verse', 'Verse of the week', 'Monday morning: one verse to memorize this week.'],
  ['discussions', 'New Bible study and reading discussions', 'In the morning email: which lessons and readings have new comments.'],
  ['help_board', 'New needs and offers on the Help board', 'In the morning email: titles of new posts.'],
  ['announcements', 'Church announcements', 'In the morning email: the full announcement. Leaders also get announcements for leaders and their teams.'],
  ['prayer_wall', 'New prayer requests', 'In the morning email: how many new requests there are, with a link to the Prayer wall. Prayer details are never emailed.'],
  ['gatherings', 'New gatherings', 'In the morning email: what, when, and a link to RSVP.'],
  ['care', 'New care calendars', 'In the morning email: when a family could use meals or help.'],
]
// Pastors and admins also get these, sent right away. On unless turned off.
export const PASTOR_CHOICES = [
  ['new_questions', 'New Ask the Pastor questions', 'Sent right away, with the question and who asked.'],
  ['private_prayers', 'Private prayer requests', 'Sent right away when someone sends a request to the pastors only.'],
  ['reported_posts', 'Reported posts', 'Sent right away when someone reports a post for a pastor to look at.'],
  ['new_visitors', 'New visitors', 'Sent right away when someone fills out Plan Your Visit on the website.'],
  ['new_decisions', 'Someone said yes to Jesus', 'Sent right away when someone shares on the Know Jesus page that they trusted Jesus, are coming back, or have questions.'],
  ['web_prayers', 'Prayer requests from the website', 'Sent right away when someone asks for prayer on the website. Leaders get these too.'],
  ['serve_interest', 'Someone wants to serve', 'Sent right away when someone fills out the Serve form on the website. Leaders get these too.'],
]

function EmailUpdates() {
  const me = useMe()
  const [prefs, setPrefs] = useState(null)
  const [saved, setSaved] = useState(false)
  const [msg, setMsg] = useState({ tone: '', text: '' })
  const noEmail = isLoginId(me.profile.email)
  useEffect(() => {
    supabase.from('email_prefs').select('*').eq('profile_id', me.profile.id).maybeSingle().then(({ data }) => {
      setSaved(!!data)
      setPrefs(data || { pastor_answers: true, care_reminders: true, prayer_updates: true, post_replies: true, weekly_highlights: true, checkin_notes: true, direct_messages: true, weekly_reading: false, memory_verse: true, discussions: false, help_board: false, announcements: true, prayer_wall: true, gatherings: false, care: false, new_questions: true, private_prayers: true, reported_posts: true, new_visitors: true, new_decisions: true, web_prayers: true, serve_interest: true })
    })
    if (window.location.hash === '#email-updates') setTimeout(() => document.getElementById('email-updates')?.scrollIntoView({ behavior: 'smooth' }), 300)
  }, [me.profile.id])
  if (!me.isMember || !prefs) return null
  // Pastors see every staff alert; leaders only get website prayer requests.
  const myStaffChoices = PASTOR_CHOICES.filter(([k]) => me.isPastoral || (me.isStaff && ['web_prayers', 'serve_interest'].includes(k)))
  const toggle = (k) => setPrefs({ ...prefs, [k]: !prefs[k] })
  const save = async (e) => {
    e.preventDefault()
    const row = Object.fromEntries([...EMAIL_CHOICES, ...myStaffChoices].map(([k]) => [k, !!prefs[k]]))
    const { error } = saved
      ? await supabase.from('email_prefs').update(row).eq('profile_id', me.profile.id)
      : await supabase.from('email_prefs').insert(row)
    if (error) return setMsg({ tone: 'error', text: friendlyError(error) })
    setSaved(true)
    setMsg({ tone: 'success', text: 'Saved. You can change these anytime.' })
  }
  const all = (on) => setPrefs({ ...prefs, ...Object.fromEntries([...EMAIL_CHOICES, ...myStaffChoices].map(([k]) => [k, on])) })
  return (
    <form className="p-card p-form" id="email-updates" onSubmit={save}>
      <h2 className="p-card-title">Email updates</h2>
      {noEmail
        ? <Notice tone="warn">Add an email address above to get email updates.</Notice>
        : <p className="p-muted">Choose what you'd like emailed to {me.profile.email}. Pastor answers come right away. Everything else comes in the morning, and only on days there's something new.</p>}
      <div className="m-email-choices">
        {EMAIL_CHOICES.map(([k, label, help]) => (
          <label className="p-check" key={k}>
            <input type="checkbox" checked={!!prefs[k]} onChange={() => toggle(k)} disabled={noEmail} />
            <span>{label}<small>{help}</small></span>
          </label>
        ))}
      </div>
      {myStaffChoices.length > 0 && (
        <>
          <h3 className="p-sub">{me.isPastoral ? 'For pastors' : 'For leaders'}</h3>
          <div className="m-email-choices">
            {myStaffChoices.map(([k, label, help]) => (
              <label className="p-check" key={k}>
                <input type="checkbox" checked={prefs[k] !== false} onChange={() => setPrefs({ ...prefs, [k]: prefs[k] === false })} disabled={noEmail} />
                <span>{label}<small>{help}</small></span>
              </label>
            ))}
          </div>
        </>
      )}
      <Notice tone={msg.tone || 'info'}>{msg.text}</Notice>
      <div className="p-form-actions">
        <button className="button button-primary" disabled={noEmail}>Save email choices</button>
        <button type="button" className="p-link" onClick={() => all(true)} disabled={noEmail}>Select all</button>
        <button type="button" className="p-link" onClick={() => all(false)} disabled={noEmail}>Turn all off</button>
      </div>
    </form>
  )
}

// Bigger text for easier reading, saved for each person.
const TEXT_SIZES = [['normal', 'Normal'], ['large', 'Large'], ['larger', 'Larger']]
function TextSize() {
  const me = useMe()
  const { reloadProfile } = usePortal()
  const [err, setErr] = useState('')
  const pick = async (size) => {
    setErr('')
    const { error } = await supabase.from('profiles').update({ text_size: size }).eq('id', me.profile.id)
    if (error) setErr(friendlyError(error)); else reloadProfile()
  }
  const current = me.profile.text_size || 'normal'
  return (
    <div className="p-card" id="text-size">
      <h2 className="p-card-title">Text size</h2>
      <p className="p-muted">Make the words in the portal bigger and easier to read. It follows you to any phone or computer you sign in on.</p>
      <div className="p-toolbar" role="radiogroup" aria-label="Text size">
        {TEXT_SIZES.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={current === v} className={`chip${current === v ? ' active' : ''} m-size-${v}`} onClick={() => pick(v)}>{l}</button>)}
      </div>
      {err && <span className="p-error-inline">{err}</span>}
    </div>
  )
}

// Optional. Each person decides whether to add the portal to their phone or computer.
const hourLabel = (h) => `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`

// Opt-in phone notifications: the Read together reminder at a time each person picks,
// and a note when someone replies to them. Devices are turned on one at a time.
function Reminders() {
  const me = useMe()
  const { reloadProfile } = usePortal()
  const support = pushSupport()
  const [device, setDevice] = useState(undefined) // undefined while checking
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(['', 'success'])
  useEffect(() => { currentDevice().then(setDevice).catch(() => setDevice(null)) }, [])
  const act = async (fn, ok) => {
    setBusy(true); setMsg(['', 'success'])
    try { await fn(); if (ok) setMsg([ok, 'success']) } catch (e) { setMsg([e.message || 'Something went wrong.', 'error']) }
    setBusy(false)
  }
  const saveProfile = (fields, ok) => act(async () => {
    const { error } = await supabase.from('profiles').update(fields).eq('id', me.profile.id)
    if (error) throw new Error(friendlyError(error))
    reloadProfile()
  }, ok)
  const hour = me.profile.remind_hour
  return (
    <div className="p-card" id="reminders">
      <h2 className="p-card-title">Phone reminders (optional)</h2>
      <p>Get a gentle reminder for each day's Read together reading, Monday through Saturday, at a time you pick. You can also hear when someone replies to you. Reminders skip any day you've already checked off.</p>
      {msg[0] && <Notice tone={msg[1]}>{msg[0]}</Notice>}
      <div className="m-remind-row">
        <label htmlFor="remind-hour"><strong>Daily reading reminder</strong></label>
        <select id="remind-hour" value={hour ?? ''} disabled={busy} onChange={(e) => saveProfile({ remind_hour: e.target.value === '' ? null : Number(e.target.value) }, e.target.value === '' ? 'Daily reminders are off.' : `Saved. Reminders come at ${hourLabel(Number(e.target.value))} Eastern, Monday through Saturday.`)}>
          <option value="">Off</option>
          {Array.from({ length: 17 }, (_, i) => i + 5).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
        </select>
      </div>
      <label className="p-check"><input type="checkbox" checked={me.profile.notify_replies !== false} disabled={busy} onChange={(e) => saveProfile({ notify_replies: e.target.checked })} /><span>Tell me when someone replies to my Read together comment</span></label>
      <h3 className="p-sub">This device</h3>
      {support === 'ios-needs-app' ? (
        <p className="p-muted">On an iPhone or iPad, notifications only work from the His Place app on your home screen. Add it using the steps in the next section, open it from your home screen, and come back here to turn notifications on.</p>
      ) : support === 'no' ? (
        <p className="p-muted">This browser can't show notifications. Try the His Place app on your phone, or Chrome, Edge, or Safari.</p>
      ) : device === undefined ? (
        <p className="p-muted">Checking...</p>
      ) : device ? (
        <>
          <p>Notifications are on for this device.</p>
          <div className="m-form-actions" style={{ justifyContent: 'flex-start' }}>
            <button type="button" className="button button-secondary" disabled={busy} onClick={() => act(sendTest, 'Sent. It should show up in a few seconds.')}>Send a test</button>
            <button type="button" className="p-link" disabled={busy} onClick={() => act(async () => { await turnOff(); setDevice(null) }, 'Notifications are off for this device.')}>Turn off on this device</button>
          </div>
        </>
      ) : (
        <>
          <p className="p-muted">Notifications are off for this device. Nothing is sent until you turn them on.</p>
          <button type="button" className="button button-primary" disabled={busy} onClick={() => act(async () => setDevice(await turnOn()), hour == null ? 'Notifications are on. Pick a time above if you want the daily reading reminder.' : 'Notifications are on for this device.')}>Turn on notifications</button>
        </>
      )}
    </div>
  )
}

function AppCard() {
  const app = useInstall()
  const [done, setDone] = useState('')
  const kind = deviceKind()
  const signInTip = <p className="p-muted">Tip: inside the app, sign in with your password. Sign-in links from email open in your web browser, not the app. If you haven't set a password yet, you can do it below.</p>
  return (
    <div className="p-card" id="app">
      <h2 className="p-card-title">Use the portal like an app (optional)</h2>
      {app.installed ? (
        <p>You're using the portal as an app on this device. To remove it, delete the His Place icon like any other app.</p>
      ) : (
        <>
          <p>If you'd like, you can put a His Place icon on your home screen. It opens the portal full screen, like an app. Nothing to download from an app store, and it's completely up to you. The portal works exactly the same in your web browser.</p>
          {done && <Notice tone="success">{done}</Notice>}
          {app.canInstall ? (
            <button className="button button-primary" onClick={async () => { if (await app.install()) setDone('Added. Look for the His Place icon on your home screen.') }}>Add the His Place app</button>
          ) : kind === 'ios' ? (
            <ol className="p-steps">
              <li>Open this page in <strong>Safari</strong>.</li>
              <li>Tap the <strong>Share</strong> button (the square with an arrow pointing up).</li>
              <li>Scroll down and tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li>
            </ol>
          ) : kind === 'android' ? (
            <ol className="p-steps">
              <li>Open this page in <strong>Chrome</strong>.</li>
              <li>Tap the <strong>menu</strong> (three dots, top right).</li>
              <li>Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.</li>
            </ol>
          ) : (
            <p className="p-muted">On a computer, Chrome and Edge show an install button at the right side of the address bar. On a phone, open this page there and you'll see the steps.</p>
          )}
          {kind === 'ios' && signInTip}
        </>
      )}
    </div>
  )
}

export default function Account() {
  const me = useMe()
  const { reloadProfile } = usePortal()
  const [msg, setMsg] = useState('')
  const save = async (v) => {
    const { error } = await supabase.from('profiles').update({ full_name: v.full_name, phone: v.phone }).eq('id', me.profile.id)
    if (error) return error
    setMsg('Saved.')
    reloadProfile()
    return null
  }
  return (
    <>
      <PageHead title="My account" intro={`${contactLabel(me.profile.email)} · ${roleLabel(me.role)}${(me.profile.teams || []).length ? ` · ${me.profile.teams.map(teamLabel).join(', ')}` : ''}`} />
      <div className="p-card">
        <h2 className="p-card-title">Contact information</h2>
        <Notice tone="success">{msg}</Notice>
        <Form fields={[{ name: 'full_name', label: 'Full name', required: true, half: true }, { name: 'phone', label: 'Mobile phone', type: 'tel', half: true }]} initial={me.profile} onSubmit={save} />
        <p className="p-muted">To change your role or teams, ask a church admin.</p>
      </div>
      <EmailCard />
      <TextSize />
      <EmailUpdates />
      <Reminders />
      <AppCard />
      {me.isStaff && <BioEditor />}
      <Password />
    </>
  )
}
