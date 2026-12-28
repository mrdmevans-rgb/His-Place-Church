import { useEffect, useState } from 'react'
import { supabase, friendlyError } from '../supabase'
import { Badge, Empty, Notice, PageHead, fmtDate, useMe, usePeople, useRows } from '../ui'

// Website photos. Leaders add photos; they wait in a private holding area until an admin
// approves them. Approving copies the photo into the public bucket, and it shows on the
// website's Photos page and photo strip. Photos are shrunk in the browser before upload,
// which also drops the phone's hidden location data.
const HOLD = 'site-photos-pending'
const LIVE = 'site-photos'
const MAX_SIDE = 2000

async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null)
  if (!bmp) throw new Error(`${file.name}: this kind of picture can't be read here. Please choose a JPG or PNG.`)
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  canvas.getContext('2d').drawImage(bmp, 0, 0, w, h)
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.82))
  if (!blob) throw new Error(`${file.name}: could not prepare this photo.`)
  return { blob, w, h }
}

function Upload({ onDone }) {
  const me = useMe()
  const [items, setItems] = useState([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => () => items.forEach((it) => URL.revokeObjectURL(it.preview)), [items])

  const pick = (e) => {
    const files = [...e.target.files].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name)).slice(0, 20)
    setItems(files.map((file) => ({ file, caption: '', preview: URL.createObjectURL(file) })))
    setErr('')
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!items.length) return setErr('Choose at least one photo.')
    setBusy(true); setErr('')
    let added = 0
    const problems = []
    for (const it of items) {
      try {
        const { blob, w, h } = await shrink(it.file)
        const path = `${me.profile.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
        const up = await supabase.storage.from(HOLD).upload(path, blob, { contentType: 'image/jpeg' })
        if (up.error) throw up.error
        const { error } = await supabase.from('site_photos').insert({ path, caption: it.caption.trim().slice(0, 120), width: w, height: h })
        if (error) { await supabase.storage.from(HOLD).remove([path]); throw error }
        added++
      } catch (x) { problems.push(x.message || friendlyError(x)) }
    }
    setBusy(false)
    if (problems.length) setErr(problems.join(' '))
    if (added) onDone(`${added} photo${added === 1 ? '' : 's'} added. ${me.isAdmin ? 'Approve them below to put them on the website.' : 'An admin will look them over before they go on the website.'}`)
  }

  return (
    <form className="p-form p-card" onSubmit={submit}>
      <h2 className="p-card-title">Add photos</h2>
      <div className="p-field"><label htmlFor="sp-files">Photos (up to 20 at a time)</label><input id="sp-files" type="file" accept="image/*" multiple onChange={pick} /></div>
      {items.length > 0 && (
        <div className="p-sp-grid">
          {items.map((it, i) => (
            <div className="p-sp-item" key={it.preview}>
              <img src={it.preview} alt="" />
              <input placeholder="Short caption (optional)" maxLength={120} value={it.caption} aria-label={`Caption for photo ${i + 1}`}
                onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))} />
            </div>
          ))}
        </div>
      )}
      <Notice tone="info">Pick clear, well lit photos that show people worshiping, serving, or enjoying each other. Please only add photos of people who are glad to be on the website, and ask a parent before adding close-ups of kids.</Notice>
      <Notice tone="error">{err}</Notice>
      <div className="p-form-actions">
        <button className="button button-primary" disabled={busy || !items.length}>{busy ? 'Uploading...' : 'Upload'}</button>
        <button type="button" className="button button-secondary" onClick={() => onDone('')}>Cancel</button>
      </div>
    </form>
  )
}

function useThumbs(rows) {
  const [urls, setUrls] = useState({})
  useEffect(() => {
    const held = rows.filter((r) => r.bucket === HOLD && !urls[r.id])
    const live = Object.fromEntries(rows.filter((r) => r.bucket === LIVE).map((r) => [r.id, supabase.storage.from(LIVE).getPublicUrl(r.path).data.publicUrl]))
    if (!held.length) { if (Object.keys(live).some((k) => !urls[k])) setUrls((u) => ({ ...u, ...live })); return }
    supabase.storage.from(HOLD).createSignedUrls(held.map((r) => r.path), 3600).then(({ data }) => {
      const signed = Object.fromEntries((data || []).map((d, i) => [held[i].id, d.signedUrl]).filter(([, u]) => u))
      setUrls((u) => ({ ...u, ...live, ...signed }))
    })
  }, [rows]) // eslint-disable-line react-hooks/exhaustive-deps
  return urls
}

export default function SitePhotos() {
  const me = useMe()
  const { name: personName } = usePeople()
  const [adding, setAdding] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [working, setWorking] = useState('')
  const [tick, setTick] = useState(0)
  const { rows, loading } = useRows('site_photos', { deps: [tick] })
  const thumbs = useThumbs(rows)
  const name = (id) => personName(id) || 'A leader'
  const reload = () => setTick((t) => t + 1)

  const approve = async (r) => {
    setWorking(r.id); setErr('')
    try {
      const dl = await supabase.storage.from(HOLD).download(r.path)
      if (dl.error) throw dl.error
      const up = await supabase.storage.from(LIVE).upload(r.path, dl.data, { contentType: 'image/jpeg', upsert: true })
      if (up.error) throw up.error
      const { error } = await supabase.from('site_photos').update({ status: 'approved', bucket: LIVE }).eq('id', r.id)
      if (error) { await supabase.storage.from(LIVE).remove([r.path]); throw error }
      await supabase.storage.from(HOLD).remove([r.path])
      setMsg('Approved. It is on the website now.')
    } catch (x) { setErr(friendlyError(x)) }
    setWorking(''); reload()
  }
  const setStatus = async (r, status, note) => {
    setWorking(r.id); setErr('')
    const { error } = await supabase.from('site_photos').update({ status }).eq('id', r.id)
    setWorking('')
    if (error) return setErr(friendlyError(error))
    setMsg(note); reload()
  }
  const remove = async (r) => {
    if (!window.confirm('Delete this photo for good?')) return
    setWorking(r.id); setErr('')
    const { error } = await supabase.from('site_photos').delete().eq('id', r.id)
    if (!error) await supabase.storage.from(r.bucket).remove([r.path])
    setWorking('')
    if (error) return setErr(friendlyError(error))
    setMsg('Deleted.'); reload()
  }
  const caption = async (r, text) => {
    if (text === r.caption) return
    const { error } = await supabase.from('site_photos').update({ caption: text.trim().slice(0, 120) }).eq('id', r.id)
    if (error) setErr(friendlyError(error)); else reload()
  }

  const pending = rows.filter((r) => r.status === 'pending')
  const live = rows.filter((r) => r.status === 'approved')
  const hidden = rows.filter((r) => r.status === 'hidden')

  const card = (r) => (
    <div className="p-card p-sp-card" key={r.id}>
      {thumbs[r.id] ? <img src={thumbs[r.id]} alt={r.caption || ''} /> : <div className="p-sp-ph" />}
      <div className="p-sp-body">
        {me.isAdmin
          ? <input defaultValue={r.caption} placeholder="Caption" maxLength={120} aria-label="Caption" onBlur={(e) => caption(r, e.target.value)} />
          : <div className="p-sp-cap">{r.caption || <span className="p-muted">No caption</span>}</div>}
        <div className="p-meta">{name(r.uploaded_by)} · {fmtDate(r.created_at)}</div>
        <div className="p-row-actions">
          {me.isAdmin && r.status === 'pending' && <button className="button button-primary" disabled={working === r.id} onClick={() => approve(r)}>{working === r.id ? 'Working...' : 'Approve for website'}</button>}
          {me.isAdmin && r.status === 'approved' && <button className="button button-secondary" disabled={working === r.id} onClick={() => setStatus(r, 'hidden', 'Taken off the website.')}>Remove from website</button>}
          {me.isAdmin && r.status === 'hidden' && r.bucket === LIVE && <button className="button button-secondary" disabled={working === r.id} onClick={() => setStatus(r, 'approved', 'Back on the website.')}>Put back on website</button>}
          {(me.isAdmin || (r.status === 'pending' && r.uploaded_by === me.profile?.id)) && <button className="button button-secondary" disabled={working === r.id} onClick={() => remove(r)}>Delete</button>}
        </div>
      </div>
    </div>
  )

  return (
    <>
      <PageHead title="Website photos" intro="Add photos from Sundays and events. An admin approves each one before it shows on the website's Photos page.">
        {!adding && <button className="button button-primary" onClick={() => { setAdding(true); setMsg('') }}>Add photos</button>}
      </PageHead>
      <Notice tone="success">{msg}</Notice>
      <Notice tone="error">{err}</Notice>
      {adding && <Upload onDone={(m) => { setAdding(false); if (m) { setMsg(m); reload() } }} />}
      {loading ? <p className="p-muted">Loading...</p> : (
        <>
          <h2 className="p-section-title">Waiting for approval <Badge tone={pending.length ? 'warn' : 'neutral'}>{pending.length}</Badge></h2>
          {pending.length ? <div className="p-sp-list">{pending.map(card)}</div> : <Empty>Nothing waiting.</Empty>}
          <h2 className="p-section-title">On the website <Badge tone="success">{live.length}</Badge></h2>
          {live.length ? <div className="p-sp-list">{live.map(card)}</div> : <Empty>No portal photos on the website yet. The church's original photos are always there.</Empty>}
          {me.isAdmin && hidden.length > 0 && (
            <>
              <h2 className="p-section-title">Taken off the website</h2>
              <div className="p-sp-list">{hidden.map(card)}</div>
            </>
          )}
        </>
      )}
    </>
  )
}
