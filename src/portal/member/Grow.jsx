import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ExternalLink, Trash2 } from 'lucide-react'
import { supabase, friendlyError } from '../supabase'
import { Empty, Notice, PageHead, fmtDate, localISO, useMe } from '../ui'
import { GrowText, gatewayUrl, blbUrl } from './shared'
import { BOOK_GROUPS, CHECK, ERAS } from './bibleData'

// The Monday of this week, as YYYY-MM-DD.
export const thisMonday = (d = new Date()) => {
  const x = new Date(d)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return localISO(x)
}
const ext = { target: '_blank', rel: 'noopener noreferrer' }
// The Big Story of the Bible series in the study library (supabase/content/big_story.py).
export const BIG_STORY = '/portal/study/b16b0000-0000-4000-8000-000000000001'

/* ---------------- Study journal ---------------- */

const STEPS = [
  ['observe', 'Observe: what does it say?', 'Read the whole passage slowly. Who is speaking, and to whom? What words or ideas repeat? List any commands, promises, or warnings.'],
  ['meaning', 'Meaning: what did it mean to them?', 'What was happening when it was written? Look up a cross reference or two. What does this teach about God?'],
  ['apply', 'Apply: what does it mean for me?', 'Is there a truth to believe, a sin to confess, a promise to trust, or something to do this week?'],
  ['prayer', 'Pray it back to God', 'Turn what you learned into a short prayer.'],
]

// One journal entry. Saves on its own as you type.
function Entry({ entry, onDeleted }) {
  const [v, setV] = useState(entry)
  const [status, setStatus] = useState('')
  const timer = useRef(null)
  const latest = useRef(entry)
  const save = async (row) => {
    if (!row.passage.trim()) { setStatus('Add the passage first.'); return }
    setStatus('Saving...')
    const { error } = await supabase.from('study_journal').update({ passage: row.passage.trim(), observe: row.observe, meaning: row.meaning, apply: row.apply, prayer: row.prayer }).eq('id', row.id)
    setStatus(error ? "Couldn't save. Check your connection." : 'Saved')
  }
  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); save(latest.current) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const change = (k, val) => {
    const next = { ...latest.current, [k]: val }
    latest.current = next; setV(next); setStatus('')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { timer.current = null; save(next) }, 800)
  }
  const remove = async () => {
    if (!window.confirm('Delete this study? This cannot be undone.')) return
    clearTimeout(timer.current); timer.current = null
    const { error } = await supabase.from('study_journal').delete().eq('id', entry.id)
    if (error) setStatus(friendlyError(error)); else onDeleted()
  }
  return (
    <div className="p-card m-journal">
      <div className="p-field">
        <label htmlFor="j-passage">Passage</label>
        <input id="j-passage" value={v.passage} maxLength={120} onChange={(e) => change('passage', e.target.value)} placeholder="For example, Psalm 23 or John 3:1-21" />
      </div>
      {v.passage.trim() && (
        <p className="p-small">Read it in the NASB: <a href={gatewayUrl(v.passage)} {...ext}>Bible Gateway <ExternalLink size={12} /></a> · Look up the words: <a href={blbUrl(v.passage)} {...ext}>Blue Letter Bible <ExternalLink size={12} /></a></p>
      )}
      {STEPS.map(([k, label, help]) => (
        <div className="m-notes" key={k}>
          <label htmlFor={`j-${k}`}>{label} <small>{help}</small></label>
          <GrowText id={`j-${k}`} minRows={4} maxLength={20000} value={v[k]} onChange={(e) => change(k, e.target.value)} />
        </div>
      ))}
      <div className="m-journal-foot">
        <span className="p-small m-notes-status" aria-live="polite">{status}</span>
        <button type="button" className="button button-secondary" onClick={remove}><Trash2 size={14} /> Delete</button>
      </div>
    </div>
  )
}

export function StudyJournal() {
  const me = useMe()
  const { entryId } = useParams()
  const nav = useNavigate()
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [passage, setPassage] = useState('')
  const load = () => supabase.from('study_journal').select('*').eq('user_id', me.profile.id).order('updated_at', { ascending: false })
    .then(({ data, error }) => { setRows(data || []); setErr(error ? friendlyError(error) : '') })
  useEffect(() => { load() }, [me.profile.id, entryId]) // eslint-disable-line react-hooks/exhaustive-deps
  const start = async (e) => {
    e.preventDefault()
    if (!passage.trim()) return
    const { data, error } = await supabase.from('study_journal').insert({ passage: passage.trim() }).select().single()
    if (error) return setErr(friendlyError(error))
    setPassage('')
    nav(`/portal/journal/${data.id}`)
  }
  if (rows === null) return <p className="p-muted">Loading...</p>
  if (entryId) {
    const entry = rows.find((r) => r.id === entryId)
    return (
      <>
        <Link to="/portal/journal" className="m-back"><ChevronLeft size={16} /> My study journal</Link>
        <PageHead title={entry ? entry.passage : 'Study'} intro="Work through each step at your own pace. It saves as you type, and only you can see it." />
        {entry ? <Entry key={entry.id} entry={entry} onDeleted={() => nav('/portal/journal')} /> : <Empty>That study isn't here. <Link to="/portal/journal">Back to your journal</Link></Empty>}
      </>
    )
  }
  return (
    <>
      <PageHead title="My study journal" intro="Study any passage in four simple steps: observe, meaning, apply, and pray. Only you can see your journal." />
      <form className="p-card m-journal-start" onSubmit={start}>
        <h2 className="p-card-title">Study a passage</h2>
        <p className="p-small">Start small. One paragraph or one short chapter is plenty. Not sure where to start? Try this week's <Link to="/portal/read">Read together</Link> passage.</p>
        <div className="p-inline-form">
          <input value={passage} onChange={(e) => setPassage(e.target.value)} maxLength={120} placeholder="Psalm 23, or John 3:1-21" aria-label="Passage to study" />
          <button className="button button-primary" type="submit" disabled={!passage.trim()}>Start</button>
        </div>
      </form>
      <Notice tone="error">{err}</Notice>
      <h2 className="p-sub">Earlier studies</h2>
      {rows.length === 0 ? <Empty>Your studies will show up here.</Empty> : (
        <div className="p-list">
          {rows.map((r) => (
            <Link key={r.id} to={`/portal/journal/${r.id}`} className="p-card m-journal-row">
              <strong>{r.passage}</strong>
              <span className="p-meta">{fmtDate(r.updated_at)} · {STEPS.filter(([k]) => r[k]?.trim()).length} of 4 steps</span>
            </Link>
          ))}
        </div>
      )}
      <p className="p-small">Want more help? See the <Link to="/portal/toolkit">Bible study toolkit</Link>.</p>
    </>
  )
}

/* ---------------- Verse of the week ---------------- */

// Practice by hiding more of the verse each step.
const hideWords = (text, mode) => {
  if (mode === 'read') return text
  return text.split(/(\s+)/).map((w, i) => {
    if (/^\s+$/.test(w) || !w) return w
    const m = w.match(/^([^A-Za-z0-9]*)([A-Za-z0-9’']+)(.*)$/)
    if (!m) return w
    const [, pre, word, post] = m
    if (mode === 'letters') return `${pre}${word[0]}${'_'.repeat(Math.max(word.length - 1, 1))}${post}`
    // every other word hidden
    return (i / 2) % 2 === 1 ? `${pre}${'_'.repeat(word.length)}${post}` : w
  }).join('')
}

export function MemoryVerseCard() {
  const me = useMe()
  const week = thisMonday()
  const [v, setV] = useState(undefined)
  const [got, setGot] = useState(false)
  const [mode, setMode] = useState('read')
  const [err, setErr] = useState('')
  useEffect(() => {
    Promise.all([
      supabase.from('memory_verses').select('*').eq('week_of', week).maybeSingle(),
      supabase.from('memory_progress').select('week_of').eq('user_id', me.profile.id).eq('week_of', week),
    ]).then(([{ data }, { data: p }]) => { setV(data || null); setGot((p || []).length > 0) })
  }, [week, me.profile.id])
  if (v === undefined) return null
  if (!v) {
    return me.isStaff ? (
      <div className="p-card m-verse">
        <h2 className="p-card-title">Verse of the week</h2>
        <p className="p-muted">No verse picked for this week yet. <Link to="/portal/verses">Add one</Link> and members will see it here and in Monday's email.</p>
      </div>
    ) : null
  }
  const toggle = async () => {
    // Tick the box right away, and undo it if saving fails.
    const was = got
    setErr(''); setGot(!was)
    const { error } = was
      ? await supabase.from('memory_progress').delete().eq('user_id', me.profile.id).eq('week_of', week)
      : await supabase.from('memory_progress').insert({ week_of: week })
    if (error) { setErr(friendlyError(error)); setGot(was) }
  }
  return (
    <div className="p-card m-verse">
      <h2 className="p-card-title">Verse of the week</h2>
      <blockquote className="m-verse-text" aria-live="polite">{hideWords(v.verse_text, mode)}</blockquote>
      <p className="m-verse-ref"><a href={gatewayUrl(v.reference)} {...ext}>{v.reference}</a> <span className="p-meta">NASB</span></p>
      <div className="m-verse-modes" role="group" aria-label="Practice">
        {[['read', 'Read it'], ['letters', 'First letters'], ['blanks', 'Fill in blanks']].map(([k, l]) => (
          <button key={k} type="button" className={`button ${mode === k ? 'button-primary' : 'button-secondary'}`} aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>
        ))}
      </div>
      <p className="p-small">Say it out loud a few times a day. Each step hides a little more until you know it by heart.</p>
      <label className="p-check"><input type="checkbox" checked={got} onChange={toggle} /><span>I've got this one memorized</span></label>
      {err && <span className="p-error-inline">{err}</span>}
      <p className="p-small"><Link to="/portal/verses">Earlier verses</Link></p>
    </div>
  )
}

// All the verses so far, so people can review. Leaders add next week's here.
export function Verses() {
  const me = useMe()
  const [rows, setRows] = useState(null)
  const [mine, setMine] = useState(new Set())
  const [form, setForm] = useState(null)
  const [msg, setMsg] = useState({ tone: '', text: '' })
  const load = () => Promise.all([
    supabase.from('memory_verses').select('*').order('week_of', { ascending: false }),
    supabase.from('memory_progress').select('week_of').eq('user_id', me.profile.id),
  ]).then(([{ data }, { data: p }]) => { setRows(data || []); setMine(new Set((p || []).map((x) => x.week_of))) })
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const nextFree = () => {
    const taken = new Set((rows || []).map((r) => r.week_of))
    const d = new Date(`${thisMonday()}T12:00:00`)
    while (taken.has(localISO(d))) d.setDate(d.getDate() + 7)
    return localISO(d)
  }
  const save = async (e) => {
    e.preventDefault()
    setMsg({ tone: '', text: '' })
    const monday = thisMonday(new Date(`${form.week_of}T12:00:00`))
    const row = { week_of: monday, reference: form.reference.trim(), verse_text: form.verse_text.trim() }
    const { error } = form.editing
      ? await supabase.from('memory_verses').update(row).eq('week_of', form.editing)
      : await supabase.from('memory_verses').insert(row)
    if (error) return setMsg({ tone: 'error', text: error.code === '23505' ? 'That week already has a verse. Edit it instead.' : friendlyError(error) })
    setForm(null); setMsg({ tone: 'success', text: 'Saved.' }); load()
  }
  const remove = async (r) => {
    if (!window.confirm(`Delete the verse for the week of ${fmtDate(r.week_of)}?`)) return
    const { error } = await supabase.from('memory_verses').delete().eq('week_of', r.week_of)
    setMsg(error ? { tone: 'error', text: friendlyError(error) } : { tone: 'success', text: 'Deleted.' }); load()
  }
  if (rows === null) return <p className="p-muted">Loading...</p>
  const now = thisMonday()
  const shown = me.isStaff ? rows : rows.filter((r) => r.week_of <= now)
  return (
    <>
      <PageHead title="Verse of the week" intro="One verse each week to hide in your heart (Psalm 119:11). Review earlier ones here.">
        {me.isStaff && !form && <button className="button button-primary" onClick={() => setForm({ week_of: nextFree(), reference: '', verse_text: '' })}>Add a verse</button>}
      </PageHead>
      <Notice tone={msg.tone}>{msg.text}</Notice>
      {form && (
        <form className="p-card p-form" onSubmit={save}>
          <h2 className="p-card-title">{form.editing ? 'Edit verse' : 'Add a verse'}</h2>
          <div className="p-form-grid">
            <div className="p-field half"><label htmlFor="v-week">Week of</label><input id="v-week" type="date" required value={form.week_of} onChange={(e) => setForm({ ...form, week_of: e.target.value })} disabled={!!form.editing} /><small>Any day that week works. It's saved as that Monday.</small></div>
            <div className="p-field half"><label htmlFor="v-ref">Reference</label><input id="v-ref" required maxLength={80} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Psalm 119:11" /></div>
            <div className="p-field"><label htmlFor="v-text">Verse text (NASB 1995)</label><textarea id="v-text" required rows={4} maxLength={1500} value={form.verse_text} onChange={(e) => setForm({ ...form, verse_text: e.target.value })} />
              <small>{form.reference.trim() ? <>Copy it from <a href={gatewayUrl(form.reference)} {...ext}>Bible Gateway</a> so the wording is exact.</> : 'Copy it from Bible Gateway so the wording is exact.'}</small></div>
          </div>
          <div className="p-form-actions"><button className="button button-primary" type="submit">Save</button><button className="button button-secondary" type="button" onClick={() => setForm(null)}>Cancel</button></div>
        </form>
      )}
      {shown.length === 0 ? <Empty>No verses yet.</Empty> : (
        <div className="p-list">
          {shown.map((r) => (
            <div className="p-card" key={r.week_of}>
              <div className="p-meta">Week of {fmtDate(r.week_of)}{r.week_of > now && ' · coming up'}{mine.has(r.week_of) && ' · memorized'}</div>
              <blockquote className="m-verse-text">{r.verse_text}</blockquote>
              <p className="m-verse-ref"><a href={gatewayUrl(r.reference)} {...ext}>{r.reference}</a></p>
              {me.isStaff && (
                <div className="p-row-actions">
                  <button className="button button-secondary" onClick={() => setForm({ ...r, editing: r.week_of })}>Edit</button>
                  <button className="button button-secondary" onClick={() => remove(r)}>Delete</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

/* ---------------- Talk about Sunday's message ---------------- */

export function SermonFollowup() {
  const [s, setS] = useState(undefined)
  useEffect(() => { supabase.rpc('sermon_followup').then(({ data }) => setS(data?.[0] || null)) }, [])
  if (!s) return null
  const qs = s.discussion.split('\n').map((x) => x.trim()).filter(Boolean)
  return (
    <div className="p-card m-followup">
      <h2 className="p-card-title">Talk about Sunday's message</h2>
      <p>{s.sermon_title && <strong>{s.sermon_title}</strong>}{s.sermon_title && s.scripture && ' · '}{s.scripture && <a href={gatewayUrl(s.scripture)} {...ext}>{s.scripture}</a>}</p>
      <ol className="m-followup-qs">{qs.map((q) => <li key={q}>{q}</li>)}</ol>
      <p className="p-small">Talk them over with your family or a friend this week. Your <Link to="/portal/notes">sermon notes</Link> are there if you took any.</p>
    </div>
  )
}

/* ---------------- The Bible at a glance ---------------- */

export function BibleOverview() {
  const [open, setOpen] = useState('')
  return (
    <>
      <PageHead title="The Bible at a glance" intro="The Bible is one story, told across 66 books. Start with the big picture, then see where each book fits." />
      <div className="p-card">
        <h2 className="p-card-title">The big story in eight parts</h2>
        <ol className="m-eras">
          {ERAS.map((e, i) => (
            <li key={e.title}>
              <span className="m-era-num" aria-hidden="true">{i + 1}</span>
              <div>
                <strong>{e.title}</strong> <span className="p-meta">{e.books}</span>
                <p>{e.text}</p>
                <p className="p-small">Read: <a href={gatewayUrl(e.read)} {...ext}>{e.read}</a></p>
              </div>
            </li>
          ))}
        </ol>
        <p className="p-small">Want to go deeper? <Link to={BIG_STORY}>The Big Story of the Bible</Link> in the study library walks through each part, one lesson at a time.</p>
      </div>
      <h2 className="p-sub">Every book of the Bible</h2>
      {['Old Testament', 'New Testament'].map((t) => (
        <div key={t}>
          <h3 className="m-testament">{t} <span className="p-meta">{t === 'Old Testament' ? '39 books' : '27 books'}</span></h3>
          {BOOK_GROUPS.filter((g) => g.testament === t).map((g) => {
            const key = `${t}-${g.group}`
            return (
              <details className="p-card m-books" key={key} open={open === key} onToggle={(e) => e.currentTarget.open && setOpen(key)}>
                <summary><strong>{g.group}</strong> <span className="p-meta">{g.books.map(([b]) => b).join(', ')}</span></summary>
                <dl>
                  {g.books.map(([b, text]) => (
                    <div key={b}><dt><a href={gatewayUrl(`${b} 1`)} {...ext}>{b}</a></dt><dd>{text}</dd></div>
                  ))}
                </dl>
              </details>
            )
          })}
        </div>
      ))}
    </>
  )
}

/* ---------------- Bible study toolkit ---------------- */

export function Toolkit() {
  return (
    <>
      <PageHead title="Bible study toolkit" intro="Simple tools and habits to help you read and understand the Bible on your own." />
      <div className="p-card">
        <h2 className="p-card-title">Start here</h2>
        <ol className="m-steps">
          <li><strong>Pick a time and a place.</strong> Fifteen minutes most days does more than two hours once a month.</li>
          <li><strong>Use a readable translation you can trust.</strong> Our church uses the New American Standard Bible (NASB 1995). Every passage link in the portal opens in the NASB.</li>
          <li><strong>Follow a plan.</strong> <Link to="/portal/read">Read together</Link> gives you five short readings a week, and you'll be reading alongside your church family.</li>
          <li><strong>Write down what you see.</strong> Use <Link to="/portal/journal">My study journal</Link> to observe, find the meaning, apply it, and pray.</li>
          <li><strong>Ask when you're stuck.</strong> Bring your questions to <Link to="/portal/ask">Ask the Pastor</Link>. There are no dumb questions.</li>
        </ol>
      </div>
      <div className="p-card">
        <h2 className="p-card-title">Questions to ask any passage</h2>
        <ul className="m-steps">
          <li><strong>Who</strong> wrote it, and who was it written to?</li>
          <li><strong>What</strong> is happening? What words or ideas repeat?</li>
          <li><strong>Where</strong> does it fit in the Bible's big story? (See <Link to="/portal/bible">The Bible at a glance</Link>.)</li>
          <li><strong>Why</strong> was it written? Look at the verses just before and after.</li>
          <li><strong>What does it show</strong> about God, about people, and about Jesus?</li>
          <li><strong>How</strong> should I respond this week?</li>
        </ul>
      </div>
      <div className="p-card">
        <h2 className="p-card-title">Free tools we trust</h2>
        <dl className="m-tools">
          <div><dt><a href="https://www.biblegateway.com/" {...ext}>Bible Gateway <ExternalLink size={12} /></a></dt><dd>Read any passage in the NASB 1995 and compare it with other translations. Also has a keyword search to find a verse when you only remember part of it.</dd></div>
          <div><dt><a href="https://www.blueletterbible.org/" {...ext}>Blue Letter Bible <ExternalLink size={12} /></a></dt><dd>Tap a verse, then Interlinear, to see the original Hebrew or Greek word behind the English and where else the Bible uses it. It also has cross references and a concordance.</dd></div>
          <div><dt><a href="https://enduringword.com/bible-commentary/" {...ext}>Enduring Word commentary <ExternalLink size={12} /></a></dt><dd>A clear, verse-by-verse commentary on every book of the Bible. Read the passage first, then check the commentary.</dd></div>
        </dl>
      </div>
      <div className="p-card">
        <h2 className="p-card-title">Habits that help</h2>
        <ul className="m-steps">
          <li><strong>Check what a word really means.</strong> Some Bible words don't mean today what they meant then. <Link to="/portal/words">Bible words</Link> explains the ones people misunderstand most.</li>
          <li><strong>Read whole chapters.</strong> A verse makes the most sense inside its paragraph and chapter.</li>
          <li><strong>Let Scripture explain Scripture.</strong> Clear passages help explain harder ones. Cross references point you to them.</li>
          <li><strong>Learn one verse a week.</strong> The <Link to="/portal/verses">verse of the week</Link> is on your home page.</li>
          <li><strong>Test what you hear.</strong> Like the Bereans, check teaching against the Bible (Acts 17:11).</li>
          <li><strong>Talk about it.</strong> Share what you're learning in the Read together discussion, or with a friend.</li>
        </ul>
      </div>
      <p className="p-small">See how you're growing with the <Link to="/portal/bible-check">Bible check</Link>.</p>
    </>
  )
}

/* ---------------- Bible check ---------------- */

export function BibleCheck() {
  const me = useMe()
  const [past, setPast] = useState(null)
  const [answers, setAnswers] = useState({})
  const [result, setResult] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => supabase.from('bible_checks').select('id, score, total, taken_at').eq('user_id', me.profile.id).order('taken_at', { ascending: false })
    .then(({ data }) => setPast(data || []))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const count = Object.keys(answers).length
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErr('')
    const score = CHECK.filter((q, i) => answers[i] === q.a).length
    const { error } = await supabase.from('bible_checks').insert({ score, total: CHECK.length, answers: Object.fromEntries(Object.entries(answers).map(([k, v]) => [`q${k}`, v])) })
    setBusy(false)
    if (error) return setErr(friendlyError(error))
    setResult(score); load()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const again = () => { setAnswers({}); setResult(null); window.scrollTo({ top: 0 }) }
  if (past === null) return <p className="p-muted">Loading...</p>
  const first = past[past.length - 1]
  return (
    <>
      <PageHead title="Bible check" intro={`${CHECK.length} quick questions about the Bible's big story and how to study it. Only you see your results, so take it now and again in a few months to see how you've grown.`} />
      {result !== null && (
        <div className="p-card m-check-result" aria-live="polite">
          <h2 className="p-card-title">You got {result} of {CHECK.length}</h2>
          {first && past.length > 1 && <p>Your first check was {first.score} of {first.total} on {fmtDate(first.taken_at)}.</p>}
          <p>{result >= CHECK.length - 2 ? 'Great work. Keep reading, and help someone else grow too.' : result >= CHECK.length / 2 ? "Good start. The Bible at a glance and The Big Story of the Bible will help fill in the gaps." : "Everyone starts somewhere. The Bible at a glance is a great next step, and you'll be surprised how fast it comes together."}</p>
          <p><Link to="/portal/bible">The Bible at a glance</Link> · <Link to={BIG_STORY}>The Big Story of the Bible</Link></p>
          <button className="button button-secondary" onClick={again}>Take it again</button>
        </div>
      )}
      {past.length > 0 && result === null && (
        <div className="p-card">
          <h2 className="p-card-title">Your earlier checks</h2>
          <ul className="p-team-list">{past.slice(0, 6).map((p) => <li key={p.id}>{fmtDate(p.taken_at)}: {p.score} of {p.total}</li>)}</ul>
        </div>
      )}
      <form onSubmit={submit}>
        {CHECK.map((q, i) => {
          const done = result !== null
          return (
            <fieldset className="p-card m-check-q" key={q.q} disabled={done}>
              <legend><span className="p-meta">{i + 1}.</span> {q.q}</legend>
              {q.c.map((c, j) => (
                <label key={c} className={`p-check${done && j === q.a ? ' m-check-right' : ''}${done && answers[i] === j && j !== q.a ? ' m-check-wrong' : ''}`}>
                  <input type="radio" name={`q${i}`} checked={answers[i] === j} onChange={() => setAnswers({ ...answers, [i]: j })} />
                  <span>{c}{done && j === q.a && ' (right answer)'}</span>
                </label>
              ))}
              {done && <p className="p-small">{q.why}{q.ref && <> <a href={gatewayUrl(q.ref)} {...ext}>{q.ref}</a></>}</p>}
            </fieldset>
          )
        })}
        <Notice tone="error">{err}</Notice>
        {result === null && (
          <div className="p-form-actions">
            <button className="button button-primary" type="submit" disabled={busy || count < CHECK.length}>{busy ? 'Saving...' : count < CHECK.length ? `Answer all ${CHECK.length} to see your score (${count} done)` : 'See my score'}</button>
          </div>
        )}
      </form>
    </>
  )
}

