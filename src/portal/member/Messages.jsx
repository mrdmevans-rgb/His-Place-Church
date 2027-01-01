// Private messages between a church leader and one person.
// Leaders, pastors, and admins can start a conversation with anyone in the portal.
// Members can reply to a leader who has written to them.
// Only the two people in a conversation can read it (see migration 0045).
// Each person can archive or delete a conversation in their own inbox (0047); the other
// person keeps their copy.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Archive, ArchiveRestore, ArrowLeft, Mail, Send, Trash2 } from 'lucide-react'
import { supabase, friendlyError, notify } from '../supabase'
import { tellMessage } from '../push'
import { Badge, Empty, Notice, PageHead, fmtDate, useMe, usePeople } from '../ui'

const MEMBER_ROLES = ['admin', 'pastor', 'leader', 'member']
export const MESSAGES_READ = 'hp-messages-read'

const when = (d) => {
  const t = new Date(d)
  const sameDay = t.toDateString() === new Date().toDateString()
  return sameDay ? t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : `${fmtDate(d)}, ${t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
}
const snippet = (s) => (s.length > 90 ? `${s.slice(0, 87).trimEnd()}...` : s)

function PersonPicker({ onPick, onCancel }) {
  const me = useMe()
  const { people } = usePeople()
  const [q, setQ] = useState('')
  const list = useMemo(() => Object.values(people)
    .filter((p) => p.active && MEMBER_ROLES.includes(p.role) && p.id !== me.profile.id && p.full_name)
    .sort((a, b) => a.full_name.localeCompare(b.full_name)), [people, me.profile.id])
  const shown = list.filter((p) => !q.trim() || p.full_name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 12)
  return (
    <div className="p-card">
      <h2 className="p-card-title">Who would you like to write to?</h2>
      <input className="m-dm-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Start typing a name" aria-label="Search for a person" autoFocus />
      {shown.length === 0 ? <Empty>No one by that name.</Empty> : (
        <div className="m-dm-pick">
          {shown.map((p) => <button key={p.id} type="button" className="m-dm-person" onClick={() => onPick(p.id)}>{p.full_name}</button>)}
        </div>
      )}
      <div className="p-form-actions"><button type="button" className="button button-secondary" onClick={onCancel}>Cancel</button></div>
    </div>
  )
}

function Thread({ other, msgs, archived, reload }) {
  const me = useMe()
  const { name } = usePeople()
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ tone: '', text: '' })
  const endRef = useRef(null)
  const navigate = useNavigate()
  const setInbox = async (fields, note) => {
    setMsg({ tone: '', text: '' })
    const { error } = await supabase.from('dm_inbox').upsert({ other, ...fields }, { onConflict: 'owner,other' })
    if (error) return setMsg({ tone: 'error', text: friendlyError(error) })
    reload()
    navigate(`/portal/messages${note ? `?note=${note}` : ''}`)
  }
  const archive = () => setInbox({ archived_at: new Date().toISOString() }, 'archived')
  const unarchive = () => setInbox({ archived_at: null }, 'restored')
  const remove = async () => {
    if (!window.confirm(`Delete this conversation with ${theirName}? It will be gone from your messages for good. ${theirName} keeps their copy.`)) return
    // Mark anything unread as read first, so it doesn't linger in the unread count.
    await supabase.from('direct_messages').update({ read_at: new Date().toISOString() }).eq('recipient', me.profile.id).eq('sender', other).is('read_at', null)
    window.dispatchEvent(new Event(MESSAGES_READ))
    setInbox({ cleared_before: new Date().toISOString(), archived_at: null }, 'deleted')
  }
  const theirName = name(other) || 'this person'
  const canWrite = me.isStaff || msgs.some((m) => m.sender === other)
  const unread = msgs.filter((m) => m.recipient === me.profile.id && !m.read_at).length

  useEffect(() => {
    if (!unread) return
    supabase.from('direct_messages').update({ read_at: new Date().toISOString() })
      .eq('recipient', me.profile.id).eq('sender', other).is('read_at', null)
      .then(() => { window.dispatchEvent(new Event(MESSAGES_READ)); reload() })
  }, [unread, other, me.profile.id, reload])
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [msgs.length])

  const send = async (e) => {
    e.preventDefault()
    const text = body.trim()
    if (!text || busy) return
    setBusy(true); setMsg({ tone: '', text: '' })
    const { data, error } = await supabase.from('direct_messages').insert({ recipient: other, body: text }).select('id').single()
    setBusy(false)
    if (error) return setMsg({ tone: 'error', text: friendlyError(error) })
    notify('message', data.id) // a short email heads-up, if they chose it
    tellMessage(data.id) // and a phone notification, if they turned those on
    setBody('')
    reload()
  }

  return (
    <div className="p-card m-dm-thread">
      <div className="p-item-head">
        <Link to="/portal/messages" className="m-dm-back"><ArrowLeft size={16} aria-hidden="true" /> All messages</Link>
        {msgs.length > 0 && (
          <div className="m-dm-tools">
            {archived
              ? <button type="button" className="button button-secondary" onClick={unarchive}><ArchiveRestore size={15} aria-hidden="true" /> Move to inbox</button>
              : <button type="button" className="button button-secondary" onClick={archive}><Archive size={15} aria-hidden="true" /> Archive</button>}
            <button type="button" className="button button-secondary" onClick={remove}><Trash2 size={15} aria-hidden="true" /> Delete</button>
          </div>
        )}
      </div>
      <h2 className="p-card-title">{name(other) || 'Conversation'}</h2>
      <p className="p-small p-muted">Only you and {theirName} can see this conversation.</p>
      {msgs.length === 0 ? <Empty>No messages yet. Write the first one below.</Empty> : (
        <div className="m-dm-list" aria-live="polite">
          {msgs.map((m) => {
            const mine = m.sender === me.profile.id
            return (
              <div key={m.id} className={`m-dm-msg${mine ? ' mine' : ''}`}>
                <div className="m-dm-bubble p-pre">{m.body}</div>
                <div className="m-dm-meta">{mine ? 'You' : (name(m.sender) || 'They')}, {when(m.created_at)}{mine && m.read_at ? ', seen' : ''}</div>
              </div>
            )
          })}
          <div ref={endRef} />
        </div>
      )}
      {canWrite ? (
        <form className="p-form m-dm-compose" onSubmit={send}>
          <label htmlFor="dm-body" className="sr-only">Your message</label>
          <textarea id="dm-body" rows={4} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} placeholder={msgs.length ? 'Write a reply' : `Write to ${theirName}`} />
          <Notice tone={msg.tone || 'info'}>{msg.text}</Notice>
          <div className="p-form-actions">
            <button className="button button-primary" disabled={busy || !body.trim()}><Send size={16} aria-hidden="true" /> {busy ? 'Sending...' : 'Send'}</button>
          </div>
          <p className="p-small p-muted">They'll see it the next time they open the portal. If they chose email or phone notices, they'll get a short heads-up too, without the message itself.</p>
        </form>
      ) : (
        <Notice>Only church leaders can start a conversation. If a leader writes to you, you can reply here. You can also use Ask the Pastor.</Notice>
      )}
    </div>
  )
}

export default function Messages() {
  const me = useMe()
  const { name } = usePeople()
  const [params, setParams] = useSearchParams()
  const other = params.get('with')
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [picking, setPicking] = useState(false)
  const [inbox, setInbox] = useState({})
  const [showArchived, setShowArchived] = useState(false)
  const note = params.get('note')

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('direct_messages').select('id, sender, recipient, body, read_at, created_at').order('created_at', { ascending: false }).limit(3000)
    const { data: box } = await supabase.from('dm_inbox').select('other, archived_at')
    setInbox(Object.fromEntries((box || []).map((b) => [b.other, b])))
    setRows((data || []).reverse()) // newest 3000, shown oldest first
    setError(err ? friendlyError(err) : '')
  }, [])
  useEffect(() => { load() }, [load])
  // While a conversation is open, check for new replies every 20 seconds (only when the page is on screen).
  useEffect(() => {
    if (!other) return undefined
    const t = setInterval(() => { if (!document.hidden) load() }, 20000)
    return () => clearInterval(t)
  }, [other, load])
  useEffect(() => { setPicking(false) }, [other])
  useEffect(() => { if (note) setShowArchived(false) }, [note]) // after archive, restore, or delete, show the inbox

  const convos = useMemo(() => {
    const by = {}
    for (const m of rows || []) {
      const o = m.sender === me.profile.id ? m.recipient : m.sender
      const c = by[o] || (by[o] = { other: o, last: m, unread: 0 })
      c.last = m
      if (m.recipient === me.profile.id && !m.read_at) c.unread++
    }
    // Archived until a newer message comes in.
    for (const c of Object.values(by)) {
      const a = inbox[c.other]?.archived_at
      c.archived = !!a && new Date(a) >= new Date(c.last.created_at)
    }
    return Object.values(by).sort((a, b) => new Date(b.last.created_at) - new Date(a.last.created_at))
  }, [rows, inbox, me.profile.id])
  const archivedCount = convos.filter((c) => c.archived).length
  const shown = convos.filter((c) => c.archived === showArchived)
  const notes = { archived: 'Archived. A new message will bring it back to your inbox.', restored: 'Moved back to your inbox.', deleted: 'Deleted from your messages.' }

  const intro = me.isStaff
    ? 'Private messages between you and one person. Only the two of you can see a conversation, not other leaders or admins.'
    : 'Private messages from church leaders. Only you and the leader can see a conversation, and you can reply right here.'

  if (rows === null) return <><PageHead title="Messages" intro={intro} /><p className="p-muted">Loading...</p></>
  if (other) {
    const msgs = rows.filter((m) => m.sender === other || m.recipient === other)
    const archived = convos.some((c) => c.other === other && c.archived)
    return <><PageHead title="Messages" intro={intro} /><Notice tone="error">{error}</Notice><Thread key={other} other={other} msgs={msgs} archived={archived} reload={load} /></>
  }
  return (
    <>
      <PageHead title="Messages" intro={intro}>
        {me.isStaff && !picking && <button className="button button-primary" onClick={() => setPicking(true)}><Mail size={16} aria-hidden="true" /> New message</button>}
      </PageHead>
      <Notice tone="error">{error}</Notice>
      {notes[note] && <Notice tone="success">{notes[note]}</Notice>}
      {picking && <PersonPicker onPick={(id) => setParams({ with: id })} onCancel={() => setPicking(false)} />}
      <div className="p-card">
        <div className="p-item-head">
          <h2 className="p-card-title">{showArchived ? 'Archived' : 'Conversations'}</h2>
          {(archivedCount > 0 || showArchived) && (
            <button type="button" className="button button-secondary m-dm-switch" onClick={() => setShowArchived(!showArchived)}>
              {showArchived ? 'Back to inbox' : `Archived (${archivedCount})`}
            </button>
          )}
        </div>
        {shown.length === 0 ? (
          <Empty>{showArchived ? 'Nothing archived.' : convos.length ? 'Your inbox is empty. Archived conversations are tucked away above.' : me.isStaff ? 'No messages yet. Tap New message to write to someone.' : 'No messages yet. When a church leader writes to you, it will show up here.'}</Empty>
        ) : shown.map((c) => (
          <Link key={c.other} to={`/portal/messages?with=${c.other}`} className={`m-dm-convo${c.unread ? ' unread' : ''}`}>
            <div className="p-item-head">
              <strong>{name(c.other) || 'Someone'}</strong>
              <span className="p-meta">{when(c.last.created_at)}</span>
            </div>
            <div className="m-dm-snippet">
              <span>{c.last.sender === me.profile.id ? 'You: ' : ''}{snippet(c.last.body)}</span>
              {c.unread > 0 && <Badge tone="warn">{c.unread} new</Badge>}
            </div>
          </Link>
        ))}
      </div>
    </>
  )
}
