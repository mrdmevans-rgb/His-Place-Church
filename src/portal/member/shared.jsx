import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Flag, EyeOff, Eye, Heart, HandHeart, Reply, Smile, ThumbsUp, ChevronsDownUp, ChevronsUpDown, ChevronDown } from 'lucide-react'
import { supabase, friendlyError, notify } from '../supabase'
import { fmtDateTime, useMe, usePeople, usePortal, useRows } from '../ui'
import { tellReply } from '../push'

// Open a passage in the NASB 1995 on Bible Gateway, or study it on Blue Letter Bible.
export const gatewayUrl = (passage) => `https://www.biblegateway.com/passage/?search=${encodeURIComponent(passage)}&version=NASB1995`
export const blbUrl = (passage) => `https://www.blueletterbible.org/search/preSearch.cfm?Criteria=${encodeURIComponent(passage)}&t=NASB95`

export function PassageLinks({ passage }) {
  if (!passage) return null
  return (
    <span className="m-passage-links">
      <a href={gatewayUrl(passage)} target="_blank" rel="noopener noreferrer">Read {passage}</a>
      <a href={blbUrl(passage)} target="_blank" rel="noopener noreferrer">Study on Blue Letter Bible</a>
    </span>
  )
}

export function ReportButton({ table, id }) {
  const [done, setDone] = useState(false)
  const report = async () => {
    const reason = window.prompt('Let a pastor know what concerns you about this post (optional):', '')
    if (reason === null) return
    const { error } = await supabase.from('content_reports').insert({ item_table: table, item_id: id, reason })
    if (!error) { setDone(true); notify('report') } // email the pastors
  }
  return done
    ? <span className="p-small">Reported. A pastor will look at it.</span>
    : <button className="p-link subtle" onClick={report} title="Report this post to a pastor"><Flag size={13} /> Report</button>
}

export function HideButton({ table, row, onChange }) {
  const me = useMe()
  if (!me.isPastoral) return null
  const toggle = async () => {
    if (!row.hidden && !window.confirm('Hide this post from members? The author will still see it.')) return
    const { error } = await supabase.from(table).update({ hidden: !row.hidden }).eq('id', row.id)
    if (error) window.alert(friendlyError(error)); else onChange()
  }
  return <button className="p-link subtle" onClick={toggle}>{row.hidden ? <><Eye size={13} /> Show</> : <><EyeOff size={13} /> Hide</>}</button>
}

// Ways to acknowledge a comment.
export const REACTIONS = [
  ['amen', 'Amen', ThumbsUp],
  ['love', 'Love this', Heart],
  ['thanks', 'Thank you', Smile],
  ['praying', 'Praying', HandHeart],
]
export const REACTION_WORDS = { amen: 'said Amen to', love: 'loved', thanks: 'thanked you for', praying: 'is praying about' }

// "Mary", "Mary and Joe", "Mary, Joe, and Ann", "Mary, Joe, and 3 others"
export const nameList = (names) => names.length <= 1 ? (names[0] || '')
  : names.length === 2 ? `${names[0]} and ${names[1]}`
  : names.length === 3 ? `${names[0]}, ${names[1]}, and ${names[2]}`
  : `${names[0]}, ${names[1]}, and ${names.length - 2} others`

export function Reactions({ table, c, mine, list, onChange }) {
  const { name } = usePeople()
  const [busy, setBusy] = useState(false)
  const react = async (kind, on) => {
    setBusy(true)
    if (on) await supabase.from('comment_reactions').delete().eq('item_table', table).eq('item_id', c.id).eq('user_id', mine).eq('kind', kind)
    else await supabase.from('comment_reactions').insert({ item_table: table, item_id: c.id, kind })
    await onChange()
    setBusy(false)
  }
  const own = c.author === mine
  const people = [...new Set(list.map((r) => r.user_id))].map((id) => (id === mine ? 'You' : name(id) || 'A member'))
  return (
    <>
      <div className="m-react" role="group" aria-label="Acknowledge this comment">
        {REACTIONS.map(([kind, label, Icon]) => {
          const who = list.filter((r) => r.kind === kind)
          const on = who.some((r) => r.user_id === mine)
          if (own && !who.length) return null
          return (
            <button key={kind} type="button" className={`m-react-btn${on ? ' on' : ''}`} disabled={own || busy} aria-pressed={on}
              title={who.length ? who.map((r) => (r.user_id === mine ? 'You' : name(r.user_id))).join(', ') : label}
              onClick={() => react(kind, on)}>
              <Icon size={14} aria-hidden="true" /> <span>{label}</span>{who.length > 0 && <span className="m-react-n">{who.length}</span>}
            </button>
          )
        })}
      </div>
      {people.length > 0 && <div className="p-small m-react-who">Appreciated by {nameList(people)}</div>}
    </>
  )
}

// A writing box that grows as you type, so you can see what you've written.
// Ctrl+Enter (or Cmd+Enter on a Mac) posts it.
// Long comments open with their first few lines and a "Read more" button. Nothing is cut: one tap shows every word.
// It only folds when the text really runs past the limit, so short comments look exactly as before.
export function LongText({ text, lines = 5 }) {
  const ref = useRef(null)
  const [open, setOpen] = useState(false)
  const [long, setLong] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || open) return undefined
    const measure = () => setLong(el.scrollHeight > el.clientHeight + 2)
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [text, open])
  return (
    <>
      <p ref={ref} className={`p-pre${open ? '' : ' m-fold'}`} style={open ? undefined : { WebkitLineClamp: lines }}>{text}</p>
      {(long || open) && (
        <button type="button" className="p-link subtle m-fold-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Show less' : 'Read more'}
        </button>
      )}
    </>
  )
}

export function GrowText({ minRows = 3, onSubmitKey, ...props }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight + 2, Math.round(window.innerHeight * 0.6))}px`
  }, [props.value])
  return (
    <textarea ref={ref} rows={minRows} {...props}
      onKeyDown={(e) => { if (onSubmitKey && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onSubmitKey() } }} />
  )
}

// Which threads this person has condensed, saved on their profile. A thread stays
// condensed until someone adds to it after it was condensed.
// One shared copy for the whole page, so two discussions on screen don't overwrite each other.
let condensedStore = null
function useCondensed(table) {
  const me = useMe()
  const { reloadProfile } = usePortal()
  if (!condensedStore || condensedStore.owner !== me.profile.id) {
    condensedStore = { owner: me.profile.id, map: Object.fromEntries((me.profile.collapsed_threads || []).map((k) => { const at = k.lastIndexOf('@'); return [k.slice(0, at), k.slice(at + 1)] })) }
  }
  const [map, setMap] = useState(condensedStore.map)
  const save = (change) => {
    const next = change({ ...condensedStore.map })
    condensedStore.map = next
    setMap(next)
    const keys = Object.entries(next).map(([k, at]) => `${k}@${at}`).slice(-500)
    supabase.from('profiles').update({ collapsed_threads: keys }).eq('id', me.profile.id).then(() => reloadProfile())
  }
  const isCondensed = (id, latest) => { const at = map[`${table}:${id}`]; return !!at && new Date(at) >= new Date(latest) }
  const condense = (ids) => { const now = new Date().toISOString(); save((m) => ({ ...m, ...Object.fromEntries(ids.map((id) => [`${table}:${id}`, now])) })) }
  const expand = (ids) => save((m) => { for (const id of ids) delete m[`${table}:${id}`]; return m })
  return { isCondensed, condense, expand }
}

// A discussion under any item: comments, replies, and reactions.
// With days (Read together), each day's reading has its own discussion, in
// reading order, with today's open. Replies stay with their day.
export function Thread({ table, fk, parentId, placeholder = 'Add a comment', max = 3000, days = null, defaultDay = null }) {
  const me = useMe()
  const { name } = usePeople()
  const { rows, reload } = useRows(table, { order: 'created_at', ascending: true, filter: (q) => q.eq(fk, parentId), deps: [parentId] })
  const [reactions, setReactions] = useState([])
  const [body, setBody] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [moved, setMoved] = useState('')
  const [reply, setReply] = useState('')
  const [err, setErr] = useState('')
  const { isCondensed, condense, expand } = useCondensed(table)
  const dayNames = days ? days.map((d) => d.day) : []
  const [openDays, setOpenDays] = useState(() => new Set(dayNames.includes(defaultDay) ? [defaultDay] : []))
  const [dayBody, setDayBody] = useState({})
  const toggleDay = (d) => setOpenDays((o) => { const n = new Set(o); if (n.has(d)) n.delete(d); else n.add(d); return n })
  const dayOf = (c) => (dayNames.includes(c.day) ? c.day : '')
  const ids = rows.map((c) => c.id).join(',')
  const loadReactions = async () => {
    if (!ids) return setReactions([])
    const { data } = await supabase.from('comment_reactions').select('item_id, user_id, kind').eq('item_table', table).in('item_id', ids.split(','))
    setReactions(data || [])
  }
  useEffect(() => { loadReactions() }, [ids]) // eslint-disable-line react-hooks/exhaustive-deps
  const send = async (text, parent, day) => {
    const tag = days && !parent ? { day: day || null } : {}
    const ins = supabase.from(table).insert({ [fk]: parentId, body: text.trim(), ...(parent ? { parent_id: parent } : {}), ...tag })
    // Read together replies can notify the person replied to, so ask for the new id there only.
    const { data: added, error } = await (parent && table === 'reading_comments' ? ins.select('id').single() : ins)
    if (error) { setErr(friendlyError(error)); return false }
    if (parent && table === 'reading_comments' && added?.id) tellReply(added.id)
    setErr(''); reload(); return true
  }
  const post = async (e) => {
    e?.preventDefault()
    if (body.trim() && await send(body)) setBody('')
  }
  const postToDay = async (e, d) => {
    e?.preventDefault()
    const text = dayBody[d] || ''
    if (text.trim() && await send(text, null, d)) setDayBody((b) => ({ ...b, [d]: '' }))
  }
  // Pastors (and the person who wrote it) can move a comment to the right day's reading.
  // Its replies go with it; the database takes care of that.
  const moveTo = async (c, d) => {
    if (!d || d === c.day) return
    const { error } = await supabase.from(table).update({ day: d }).eq('id', c.id)
    if (error) { setErr(friendlyError(error)); return }
    const passage = days.find((x) => x.day === d)?.passage || ''
    setErr(''); setMoved(`Moved to ${d}: ${passage}.`)
    setOpenDays((o) => new Set([...o, d]))
    reload()
  }
  const postReply = async (e, parent) => {
    e?.preventDefault()
    if (reply.trim() && await send(reply, parent)) { setReply(''); setReplyTo(null) }
  }
  const remove = async (c) => {
    if (!window.confirm(rows.some((r) => r.parent_id === c.id) ? 'Delete this comment and its replies?' : 'Delete this comment?')) return
    const { error } = await supabase.from(table).delete().eq('id', c.id)
    setErr(error ? friendlyError(error) : '')
    reload()
  }
  const top = rows.filter((c) => !c.parent_id || !rows.some((r) => r.id === c.parent_id))
  const repliesTo = (id) => rows.filter((r) => r.parent_id === id)
  const latest = (c) => repliesTo(c.id).reduce((m, r) => (r.created_at > m ? r.created_at : m), c.created_at)
  const shut = (c) => isCondensed(c.id, latest(c))
  const openOnes = top.filter((c) => !shut(c)), shutOnes = top.filter(shut)
  const countFor = (d) => top.filter((c) => dayOf(c) === d).reduce((n, c) => n + 1 + repliesTo(c.id).length, 0)
  // A plain function, not a component made inside Thread. A component made here would be rebuilt on every keystroke
  // and every refresh, which closed "Read more" and reset reactions while someone typed.
  const comment = ({ c, isReply, threadId }) => (
    <div key={c.id} className={`p-comment${isReply ? ' m-reply' : ''}${c.hidden ? ' m-hidden' : ''}`} id={`c-${c.id}`}>
      <strong>{c.author === me.profile.id ? 'You' : name(c.author) || 'A member'}</strong> <span className="p-meta">{fmtDateTime(c.created_at)}</span>
      {c.hidden && <span className="p-small"> (hidden from members)</span>}
      <LongText text={c.body} />
      <Reactions table={table} c={c} mine={me.profile.id} list={reactions.filter((r) => r.item_id === c.id)} onChange={loadReactions} />
      <div className="m-actions">
        <button type="button" className="p-link subtle" onClick={() => { setReplyTo(replyTo === threadId ? null : threadId); setReply(isReply && c.author !== me.profile.id ? `${(name(c.author) || '').split(' ')[0]}, ` : '') }}><Reply size={13} aria-hidden="true" /> Reply</button>
        {c.author !== me.profile.id && <ReportButton table={table} id={c.id} />}
        <HideButton table={table} row={c} onChange={reload} />
        {(c.author === me.profile.id || me.isPastoral) && <button className="p-link subtle" onClick={() => remove(c)}>Delete</button>}
        {!isReply && <button type="button" className="p-link subtle" onClick={() => condense([c.id])} title="Fold this conversation into one line. It opens again if someone replies."><ChevronsDownUp size={13} aria-hidden="true" /> Condense</button>}
        {!isReply && days && (c.author === me.profile.id || me.isPastoral) && (
          <label className="m-move">
            <span>Move to</span>
            <select value={dayOf(c)} onChange={(e) => moveTo(c, e.target.value)} aria-label={`Move this comment${repliesTo(c.id).length ? ' and its replies' : ''} to another day's reading`}>
              {!dayOf(c) && <option value="">Choose a day</option>}
              {days.map((d) => <option key={d.day} value={d.day}>{d.day}: {d.passage}</option>)}
            </select>
          </label>
        )}
      </div>
    </div>
  )
  const renderList = (list) => list.map((c) => shut(c) ? (
        <button key={c.id} type="button" className="m-thread-shut" onClick={() => expand([c.id])} aria-label={`Show the conversation from ${c.author === me.profile.id ? 'you' : name(c.author) || 'a member'}`}>
          <strong>{c.author === me.profile.id ? 'You' : name(c.author) || 'A member'}</strong>
          <span className="m-thread-shut-text">{c.body}</span>
          {repliesTo(c.id).length > 0 && <span className="p-meta">{repliesTo(c.id).length} {repliesTo(c.id).length === 1 ? 'reply' : 'replies'}</span>}
          <span className="m-thread-shut-show"><ChevronsUpDown size={13} aria-hidden="true" /> Show</span>
        </button>
      ) : (
        <div key={c.id} className="m-thread">
          {comment({ c, threadId: c.id })}
          {repliesTo(c.id).map((r) => comment({ c: r, isReply: true, threadId: c.id }))}
          {replyTo === c.id && (
            <form className="p-comment-form m-reply-form" onSubmit={(e) => postReply(e, c.id)}>
              <label className="sr-only" htmlFor={`r-${c.id}`}>Reply to {name(c.author) || 'this comment'}</label>
              <GrowText id={`r-${c.id}`} autoFocus minRows={2} value={reply} maxLength={max} placeholder={`Reply to ${c.author === me.profile.id ? 'this' : (name(c.author) || 'them').split(' ')[0]}`} onChange={(e) => setReply(e.target.value)} onSubmitKey={() => postReply(null, c.id)} />
              <div className="m-form-actions">
                <button type="button" className="p-link subtle" onClick={() => setReplyTo(null)}>Cancel</button>
                <button className="button button-secondary">Reply</button>
              </div>
            </form>
          )}
        </div>
      ))
  if (days) {
    const other = top.filter((c) => !dayOf(c))
    return (
      <div className="m-day-talks">
        {moved && <p className="m-moved" role="status">{moved} <button type="button" className="p-link subtle" onClick={() => setMoved('')}>OK</button></p>}
        {days.map((d) => {
          const list = top.filter((c) => dayOf(c) === d.day)
          const n = countFor(d.day)
          const open = openDays.has(d.day)
          const id = `t-${table}-${parentId}-${d.day}`
          return (
            <section key={d.day} className={`m-day-talk${open ? ' open' : ''}${d.day === defaultDay ? ' today' : ''}`}>
              <button type="button" className="m-day-talk-head" aria-expanded={open} onClick={() => toggleDay(d.day)}>
                <span className="m-day-talk-day">{d.day === defaultDay ? 'Today' : d.day}</span>
                <span className="m-day-talk-passage">{d.passage}</span>
                <span className="m-day-talk-count">{n ? `${n} ${n === 1 ? 'comment' : 'comments'}` : 'No comments yet'}</span>
                <ChevronDown size={18} className="m-day-talk-chev" aria-hidden="true" />
              </button>
              {open && (
                <div className="m-day-talk-body p-comments">
                  {d.question && <p className="m-day-q"><strong>Question for {d.day === defaultDay ? 'today' : d.day}: </strong>{d.question}</p>}
                  {list.length ? renderList(list) : <p className="p-small m-day-empty">No one has shared about {d.passage} yet. Be the first.</p>}
                  <form className="p-comment-form" onSubmit={(e) => postToDay(e, d.day)}>
                    <label className="sr-only" htmlFor={id}>Share what stood out to you in {d.passage}</label>
                    <p className="p-small m-short-ok">A sentence is plenty. A single verse that spoke to you counts too.</p>
                    <GrowText id={id} minRows={3} value={dayBody[d.day] || ''} maxLength={max} placeholder={d.question ? `Share your answer, or anything that stood out to you in ${d.passage}` : `Share what stood out to you in ${d.passage}`} onChange={(e) => setDayBody((b) => ({ ...b, [d.day]: e.target.value }))} onSubmitKey={() => postToDay(null, d.day)} />
                    <div className="m-form-actions"><button className="button button-secondary">Post</button></div>
                  </form>
                </div>
              )}
            </section>
          )
        })}
        {other.length > 0 && (
          <section className="m-day-talk open">
            <h5 className="m-day-talk-other">About the whole week</h5>
            <div className="m-day-talk-body p-comments">{renderList(other)}</div>
          </section>
        )}
        {err && <span className="p-error-inline">{err}</span>}
      </div>
    )
  }
  return (
    <div className="p-comments">
      {top.length > 1 && (
        <div className="m-condense-bar">
          {openOnes.length > 0 && <button type="button" className="p-link subtle" onClick={() => condense(openOnes.map((c) => c.id))}><ChevronsDownUp size={13} aria-hidden="true" /> Condense all</button>}
          {shutOnes.length > 0 && <button type="button" className="p-link subtle" onClick={() => expand(shutOnes.map((c) => c.id))}><ChevronsUpDown size={13} aria-hidden="true" /> Show all</button>}
        </div>
      )}
      {renderList(top)}
      <form className="p-comment-form" onSubmit={post}>
        <label className="sr-only" htmlFor={`t-${table}-${parentId}`}>{placeholder}</label>
        <GrowText id={`t-${table}-${parentId}`} minRows={4} value={body} maxLength={max} placeholder={placeholder} onChange={(e) => setBody(e.target.value)} onSubmitKey={() => post()} />
        <div className="m-form-actions"><button className="button button-secondary">Post</button></div>
      </form>
      {err && <span className="p-error-inline">{err}</span>}
    </div>
  )
}

// Lines of text <-> list. Resources use "Label | https://link" per line.
export const toLines = (arr) => (Array.isArray(arr) ? arr.join('\n') : '')
export const fromLines = (text) => (text || '').split('\n').map((s) => s.trim()).filter(Boolean)
export const resourcesToText = (arr) => (Array.isArray(arr) ? arr.map((r) => `${r.label} | ${r.url}`).join('\n') : '')
export const textToResources = (text) => fromLines(text).map((line) => {
  const [label, url] = line.split('|').map((x) => x.trim())
  return url ? { label, url } : { label: label.replace(/^https?:\/\//, ''), url: label }
}).filter((r) => /^https?:\/\//.test(r.url))
