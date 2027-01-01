import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  Dumbbell, LayoutDashboard, Megaphone, ClipboardList, Heart, FolderOpen, CalendarDays, ListOrdered, Users, Music,
  Wrench, Baby, FileWarning, ShieldCheck, UserCog, LogOut, Menu, X, KeyRound,
  Home, BookOpen, BookMarked, HeartHandshake, MessageCircleQuestion, CalendarHeart, Soup, HandHelping, Contact, Library as LibraryIcon, Flag, NotebookPen, Sprout, Sparkles, UserPlus, Footprints, FileCheck, Send, UsersRound, ChevronDown, PenLine, Map as MapIcon, Mountain, Flower2, Quote, Compass, ListChecks, Languages, Mail, Sunrise,
  Image as ImageIcon,
} from 'lucide-react'
import { supabase, portalConfigured, friendlyError, roleLabel, toAccountEmail, pendingJoinCount } from './supabase'
import { PortalContext, Notice, useMe, usePeople } from './ui'
import { usePortalAppTags } from './install'
import './portal.css'
import Dashboard from './pages/Dashboard'
import Requests from './pages/Requests'
import Prayer from './pages/Prayer'
import Documents from './pages/Documents'
import SitePhotos from './pages/SitePhotos'
import Carry from './pages/Carry'
import Admin from './pages/Admin'
import Services from './pages/Services'
import Schedule from './pages/Schedule'
import Account from './pages/Account'
import { Announcements, Calendar, Songs, Equipment, KidsClearances, Incidents } from './pages/Simple'
import ErrorBoundary from '../ErrorBoundary'
import MemberHome, { ConductGate, Moderation } from './member/MemberHome'
import Library, { SeriesPage, LessonPage } from './member/Library'
import LibraryManage from './member/LibraryManage'
import AskPastor from './member/AskPastor'
import Messages, { MESSAGES_READ } from './member/Messages'
import { MemberPrayer, Directory, Care, HelpBoard, Gatherings, Reading } from './member/Community'
import { SermonNotes } from './member/Sermon'
import Praise from './member/Praise'
import WorshipSongs from './member/Songs'
import Invite from './member/Invite'
import Fitness, { rememberFit, wantsFit } from './member/Fitness'
import Visitors from './pages/Visitors'
import ContentReview from './pages/ContentReview'
import WalkWithMe from './member/WalkWithMe'
import { MyDiscipleship, DiscipleshipLeaders, CoursePreview } from './member/Discipleship'
import { StudyJournal, Verses, BibleOverview, Toolkit, BibleCheck } from './member/Grow'
const BibleWords = lazy(() => import('./member/BibleWords'))
const Couples = lazy(() => import('./member/Couples'))
const MenDevotional = lazy(() => import('./member/MenDevotional'))
const LadiesDevotional = lazy(() => import('./member/LadiesDevotional'))

const NAV = [
  { group: 'Members', show: (m) => m.isMember },
  { to: '/portal/home', label: 'Member home', icon: Home, show: (m) => m.isMember },
  { to: '/portal/messages', label: 'Messages', icon: Mail, show: (m) => m.isMember },
  { to: '/portal/read', label: 'Read together', icon: BookMarked, show: (m) => m.isMember },
  { to: '/portal/worship-songs', label: 'Worship songs', icon: Music, show: (m) => m.isMember },
  { to: '/portal/fitness', label: 'Fitness app', icon: Dumbbell, show: (m) => m.isMember },
  // Everything else sits under short headings that open and close, so the menu starts out short.
  { to: '/portal/pray', label: 'Prayer wall', icon: HeartHandshake, show: (m) => m.isMember, under: 'Pray' },
  { to: '/portal/praise', label: 'Praise reports', icon: Sparkles, show: (m) => m.isMember, under: 'Pray' },
  { to: '/portal/ask', label: 'Ask the Pastor', icon: MessageCircleQuestion, show: (m) => m.isMember, under: 'Pray' },
  { to: '/portal/study', label: 'Bible study library', icon: BookOpen, show: (m) => m.isMember, under: 'Study' },
  { to: '/portal/journal', label: 'My study journal', icon: PenLine, show: (m) => m.isMember, under: 'Study' },
  { to: '/portal/notes', label: 'Sermon notes', icon: NotebookPen, show: (m) => m.isMember, under: 'Study' },
  { to: '/portal/discipleship', label: 'Discipleship', icon: Sprout, show: (m) => m.isMember && m.hasDiscipleship, under: 'Study' },
  { to: '/portal/walk-with-me', label: 'Walk With Me', icon: Footprints, show: (m) => m.isMember, under: 'Study' },
  { to: '/portal/toolkit', label: 'Bible study toolkit', icon: Compass, show: (m) => m.isMember, under: 'Study' },
  { to: '/portal/bible', label: 'The Bible at a glance', icon: MapIcon, show: (m) => m.isMember, under: 'Study' },
  { to: '/portal/words', label: 'Bible words', icon: Languages, show: (m) => m.isMember, under: 'Study' },
  { to: '/portal/bible-check', label: 'Bible check', icon: ListChecks, show: (m) => m.isMember, under: 'Study' },
  { to: '/portal/verses', label: 'Verse of the week', icon: Quote, show: (m) => m.isMember, under: 'Devotionals' },
  { to: '/portal/couples', label: 'For couples', icon: Heart, show: (m) => m.isMember, under: 'Devotionals' },
  { to: '/portal/men', label: 'For men', icon: Mountain, show: (m) => m.isMember, under: 'Devotionals' },
  { to: '/portal/ladies', label: 'For ladies', icon: Flower2, show: (m) => m.isMember, under: 'Devotionals' },
  { to: '/portal/gatherings', label: 'Gatherings', icon: CalendarHeart, show: (m) => m.isMember, under: 'Connect' },
  { to: '/portal/care', label: 'Care calendar', icon: Soup, show: (m) => m.isMember, under: 'Connect' },
  { to: '/portal/help', label: 'Help board', icon: HandHelping, show: (m) => m.isMember, under: 'Connect' },
  { to: '/portal/directory', label: 'Directory', icon: Contact, show: (m) => m.isMember, under: 'Connect' },
  { to: '/portal/invite', label: 'Invite someone', icon: Send, show: (m) => m.isMember, under: 'Connect' },
  { group: 'Leaders', show: (m) => m.isStaff },
  { to: '/portal', label: 'Leader dashboard', icon: LayoutDashboard, show: (m) => m.isStaff, end: true },
  { to: '/portal/visitors', label: 'Visitors', icon: UserPlus, show: (m) => m.isStaff, under: 'People' },
  { to: '/portal/requests', label: 'Requests', icon: ClipboardList, show: (m) => m.isStaff, under: 'People' },
  { to: '/portal/prayer', label: 'Leader prayer', icon: Heart, show: (m) => m.isStaff, under: 'People' },
  { to: '/portal/discipleship-leaders', label: 'Discipleship paths', icon: Sprout, show: (m) => m.isStaff, under: 'People' },
  { to: '/portal/services', label: 'Sunday run sheets', icon: ListOrdered, show: (m) => m.isStaff, under: 'Sundays' },
  { to: '/portal/schedule', label: 'Volunteer schedule', icon: Users, show: (m) => m.isStaff, under: 'Sundays' },
  { to: '/portal/songs', label: 'Song library', icon: Music, show: (m) => m.isStaff, under: 'Sundays' },
  { to: '/portal/equipment', label: 'Equipment issues', icon: Wrench, show: (m) => m.isStaff, under: 'Sundays' },
  { to: '/portal/announcements', label: 'Announcements', icon: Megaphone, show: (m) => m.isStaff, under: 'Plan and share' },
  { to: '/portal/calendar', label: 'Calendar', icon: CalendarDays, show: (m) => m.isStaff, under: 'Plan and share' },
  { to: '/portal/documents', label: 'Documents', icon: FolderOpen, show: (m) => m.isStaff, under: 'Plan and share' },
  { to: '/portal/site-photos', label: 'Website photos', icon: ImageIcon, show: (m) => m.isStaff, under: 'Plan and share' },
  { to: '/portal/content-review', label: 'Content to review', icon: FileCheck, show: (m) => m.isStaff, under: 'Plan and share' },
  { to: '/portal/library-manage', label: 'Manage library', icon: LibraryIcon, show: (m) => m.isPastoral, under: 'Plan and share' },
  { to: '/portal/kids', label: 'Kids clearances', icon: Baby, show: (m) => m.isPastoral || m.onTeam('children'), under: 'Safety' },
  { to: '/portal/incidents', label: 'Incident reports', icon: FileWarning, show: (m) => m.isStaff, under: 'Safety' },
  { to: '/portal/reports', label: 'Reported posts', icon: Flag, show: (m) => m.isPastoral, under: 'Safety' },
  { to: '/portal/admin', label: 'Admin', icon: UserCog, show: (m) => m.isAdmin },
  { group: 'Account', show: (m) => !!m.role },
  { to: '/portal/safety', label: 'Safety team', icon: ShieldCheck, show: (m) => !!m.role },
  { to: '/portal/account', label: 'My account', icon: KeyRound, show: (m) => !!m.role },
]

function useNoIndex() {
  useEffect(() => {
    const m = document.createElement('meta')
    m.name = 'robots'
    m.content = 'noindex, nofollow'
    document.head.appendChild(m)
    document.title = 'Portal | His Place Community Church'
    return () => m.remove()
  }, [])
}

export default function PortalApp() {
  useNoIndex()
  usePortalAppTags()
  const [session, setSession] = useState(undefined)
  const [recovering, setRecovering] = useState(false)
  const [profile, setProfile] = useState(null)
  const [people, setPeople] = useState({})
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    if (!portalConfigured) return undefined
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  // Load by user id, not by the session object. Supabase hands us a fresh session
  // object on startup and on every token refresh, which used to load everything
  // two or three times over when the app opened.
  const userId = session?.user?.id
  const loadProfile = useCallback(async () => {
    if (!userId) { setProfile(null); setPeople({}); return }
    // Ask for the profile and the discipleship path at the same time.
    const [{ data, error }, { data: paths }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).single(),
      // Does this person have a discipleship path? (Shows the Discipleship menu item.)
      supabase.from('disciple_assignments').select('course').eq('member_id', userId),
    ])
    if (error) { setLoadError(friendlyError(error)); return }
    setProfile({ ...data, hasDiscipleship: (paths || []).length > 0 })
    // Note when someone opens the portal (at most once an hour), so leaders can see who's been away.
    if (!data.last_seen_at || Date.now() - new Date(data.last_seen_at) > 3600000) {
      supabase.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', userId).then(() => {})
    }
    // Members can't read other profiles, but can see fellow members' names. Ask for both together.
    const isMember = data.active && ['admin', 'pastor', 'leader', 'member'].includes(data.role)
    const [{ data: all }, names] = await Promise.all([
      supabase.from('profiles').select('id, full_name, email, phone, role, teams, active'),
      isMember ? supabase.rpc('member_names').then((r) => r.data) : Promise.resolve(null),
    ])
    const map = Object.fromEntries((all || []).map((p) => [p.id, p]))
    for (const n of names || []) if (!map[n.id]) map[n.id] = { id: n.id, full_name: n.full_name, active: true, role: 'member' }
    setPeople(map)
  }, [userId])
  useEffect(() => { loadProfile() }, [loadProfile])
  // The same value object between renders, so pages only redraw when something in it really changed.
  const ctx = useMemo(() => ({ session, profile, people, reloadProfile: loadProfile }), [session, profile, people, loadProfile])

  if (!portalConfigured) {
    return (
      <PortalShellPlain>
        <h1>His Place Portal</h1>
        <p>The portal is being set up and will be available soon.</p>
        <Link to="/">Back to the website</Link>
      </PortalShellPlain>
    )
  }
  if (session === undefined) return <PortalShellPlain><p>Loading...</p></PortalShellPlain>
  if (!session) return <Login />
  if (recovering) return <SetPassword onDone={() => setRecovering(false)} />
  if (!profile) return <PortalShellPlain>{loadError ? <Notice tone="error">{loadError}</Notice> : <p>Loading...</p>}</PortalShellPlain>
  if (!profile.active) {
    return (
      <PortalShellPlain>
        <h1>Your account isn't active</h1>
        <p>Please contact a church admin to turn on your access.</p>
        <button className="button button-secondary" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </PortalShellPlain>
    )
  }
  return (
    <PortalContext.Provider value={ctx}>
      <Layout />
    </PortalContext.Provider>
  )
}

function PortalShellPlain({ children }) {
  return (
    <div className="p-plain">
      <div className="p-plain-card">
        <Link to="/" className="p-plain-brand">His Place Community Church</Link>
        {children}
      </div>
    </div>
  )
}

function Login() {
  const [mode, setMode] = useState('link') // link | password | forgot
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ tone: '', text: '' })
  const redirect = `${window.location.origin}/portal`
  // Came from the fitness app. An emailed link lands on the main page, so leave a note to finish the trip.
  const toFit = useLocation().pathname === '/portal/fitness'
  useEffect(() => { if (toFit) rememberFit() }, [toFit])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setMsg({ tone: '', text: '' })
    let error
    const account = toAccountEmail(email)
    if (mode !== 'password' && !email.includes('@')) {
      setBusy(false)
      return setMsg({ tone: 'info', text: 'Login IDs can\'t receive email. Use "Use a password," or ask a church admin to text you a new sign-in link.' })
    }
    if (mode === 'link') {
      ({ error } = await supabase.auth.signInWithOtp({ email: account, options: { shouldCreateUser: false, emailRedirectTo: redirect } }))
      if (!error) setMsg({ tone: 'success', text: 'Check your email for a sign-in link. It may take a minute to arrive.' })
    } else if (mode === 'password') {
      ({ error } = await supabase.auth.signInWithPassword({ email: account, password }))
    } else {
      ({ error } = await supabase.auth.resetPasswordForEmail(account, { redirectTo: redirect }))
      if (!error) setMsg({ tone: 'success', text: 'If that email has an account, we sent a link to set a new password.' })
    }
    if (error) {
      const m = /Signups not allowed|not found|Invalid login/i.test(error.message)
        ? (mode === 'password' ? 'That email and password did not match.' : "We couldn't find an account for that email. Ask a church admin for an invitation.")
        : friendlyError(error)
      setMsg({ tone: 'error', text: m })
    }
    setBusy(false)
  }

  return (
    <PortalShellPlain>
      <h1>Member and leader sign in</h1>
      {toFit && <Notice tone="info">Sign in here and we'll take you right to the fitness app.</Notice>}
      <p className="p-muted">For His Place members, leaders, and safety team applicants. Not a member yet? <Link to="/join">Request member access</Link>.</p>
      <div className="p-tabs" role="tablist">
        <button role="tab" aria-selected={mode === 'link'} className={mode === 'link' ? 'active' : ''} onClick={() => setMode('link')}>Email me a link</button>
        <button role="tab" aria-selected={mode === 'password'} className={mode === 'password' ? 'active' : ''} onClick={() => setMode('password')}>Use a password</button>
      </div>
      <form className="p-form" onSubmit={submit}>
        <div className="p-field">
          <label htmlFor="login-email">{mode === 'password' ? 'Email or login ID' : 'Email'}</label>
          <input id="login-email" type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck="false" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {mode === 'password' && <small className="p-muted">No email? Use the login ID your admin gave you, like john.smith</small>}
        </div>
        {mode === 'password' && (
          <div className="p-field">
            <label htmlFor="login-pass">Password</label>
            <input id="login-pass" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        )}
        <Notice tone={msg.tone || 'info'}>{msg.text}</Notice>
        <button className="button button-primary full-width" disabled={busy}>
          {busy ? 'Please wait...' : mode === 'link' ? 'Send sign-in link' : mode === 'password' ? 'Sign in' : 'Send reset link'}
        </button>
      </form>
      <div className="p-login-foot">
        {mode !== 'forgot'
          ? <button className="p-link" onClick={() => setMode('forgot')}>Forgot or need to set a password?</button>
          : <button className="p-link" onClick={() => setMode('password')}>Back to sign in</button>}
        <Link to="/">Back to the website</Link>
      </div>
    </PortalShellPlain>
  )
}

export function SetPassword({ onDone }) {
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [msg, setMsg] = useState({ tone: '', text: '' })
  const submit = async (e) => {
    e.preventDefault()
    if (pw.length < 10) return setMsg({ tone: 'error', text: 'Please use at least 10 characters.' })
    if (pw !== pw2) return setMsg({ tone: 'error', text: "Those passwords don't match." })
    const { error } = await supabase.auth.updateUser({ password: pw })
    if (error) return setMsg({ tone: 'error', text: friendlyError(error) })
    setMsg({ tone: 'success', text: 'Your password is set.' })
    setTimeout(onDone, 800)
  }
  return (
    <PortalShellPlain>
      <h1>Set your password</h1>
      <form className="p-form" onSubmit={submit}>
        <div className="p-field"><label htmlFor="np1">New password</label><input id="np1" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></div>
        <div className="p-field"><label htmlFor="np2">Type it again</label><input id="np2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required /></div>
        <Notice tone={msg.tone || 'info'}>{msg.text}</Notice>
        <button className="button button-primary full-width">Save password</button>
      </form>
    </PortalShellPlain>
  )
}

function Layout() {
  const me = useMe()
  const { people } = usePeople()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [location.pathname])
  useEffect(() => { if (me.isMember && location.pathname !== '/portal/fitness' && wantsFit()) navigate('/portal/fitness?go=1', { replace: true }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Count people waiting to join so admins see it right away.
  const [joinWaiting, setJoinWaiting] = useState(0)
  useEffect(() => { if (me.isAdmin) pendingJoinCount().then(setJoinWaiting) }, [me.isAdmin, location.pathname, location.search])
  // Unread messages: a count in the menu and a note at the top of every page until they're read.
  const [unread, setUnread] = useState([])
  useEffect(() => {
    if (!me.isMember) return undefined
    const check = () => supabase.from('direct_messages').select('sender').eq('recipient', me.profile.id).is('read_at', null).limit(200)
      .then(({ data }) => {
        // Only redraw when the unread list really changed, not every minute.
        const next = data || []
        setUnread((cur) => (cur.length === next.length && cur.every((u, i) => u.sender === next[i].sender) ? cur : next))
      })
    check()
    const t = setInterval(check, 60000)
    window.addEventListener(MESSAGES_READ, check)
    return () => { clearInterval(t); window.removeEventListener(MESSAGES_READ, check) }
  }, [me.isMember, me.profile.id, location.pathname])
  const unreadFrom = [...new Set(unread.map((u) => u.sender))]
  const items = NAV.filter((n) => n.show(me))
  // The headings open and close. The one holding the page you're on starts open.
  const UNDER_ICONS = { Pray: HeartHandshake, Study: BookOpen, Devotionals: Sunrise, Connect: UsersRound, People: UserPlus, Sundays: ListOrdered, 'Plan and share': Megaphone, Safety: ShieldCheck }
  const onPage = (to) => location.pathname === to || location.pathname.startsWith(`${to}/`)
  const hereUnder = items.find((n) => n.under && onPage(n.to))?.under
  const [openUnder, setOpenUnder] = useState({})
  const isOpen = (u) => openUnder[u] ?? u === hereUnder
  const navLink = ({ to, label, icon: Icon, end, under }) => (
    <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)} className={({ isActive }) => `p-nav${under ? ' p-nav-sub' : ''}${isActive ? ' active' : ''}`}>
      <Icon size={17} aria-hidden="true" /> {label}
      {to === '/portal/admin' && joinWaiting > 0 && <span className="p-nav-count" aria-label={`${joinWaiting} waiting to join`}>{joinWaiting}</span>}
      {to === '/portal/messages' && unread.length > 0 && <span className="p-nav-count" aria-label={`${unread.length} unread`}>{unread.length}</span>}
    </NavLink>
  )
  const navTree = []
  for (const n of items) {
    if (n.group) { navTree.push(<div key={n.group} className="p-nav-group">{n.group}</div>); continue }
    if (!n.under) { navTree.push(navLink(n)); continue }
    const last = navTree[navTree.length - 1]
    if (last?.props?.['data-under'] === n.under) continue
    const kids = items.filter((x) => x.under === n.under)
    const UIcon = UNDER_ICONS[n.under] || Sprout
    const opened = isOpen(n.under)
    navTree.push(
      <div key={`under-${n.under}`} data-under={n.under} className={`p-nav-fold${opened ? ' open' : ''}`}>
        <button type="button" className={`p-nav p-nav-head${!opened && n.under === hereUnder ? ' here' : ''}`} aria-expanded={opened} onClick={() => setOpenUnder({ ...openUnder, [n.under]: !opened })}>
          <UIcon size={17} aria-hidden="true" /> {n.under}
          <ChevronDown size={15} aria-hidden="true" className="p-nav-chev" />
        </button>
        {opened && <div className="p-nav-kids">{kids.map(navLink)}</div>}
      </div>,
    )
  }
  const portalName = me.isStaff ? 'Leader Portal' : me.isMember ? 'Member Portal' : 'Portal'
  const home = me.isStaff ? '/portal' : me.isMember ? '/portal/home' : '/portal/safety'

  return (
    <div className="p-shell">
      <aside className={`p-side${open ? ' open' : ''}`} aria-label="Portal menu">
        <div className="p-side-head">
          <Link to={home} className="p-brand">His Place<span>{portalName}</span></Link>
          <button className="p-side-close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        <nav>
          {navTree}
        </nav>
        <div className="p-side-foot">
          <div className="p-who">{me.profile.full_name || me.profile.email}<small>{roleLabel(me.role)}</small></div>
          <button className="p-nav" onClick={async () => { await supabase.auth.signOut(); navigate('/portal') }}><LogOut size={17} /> Sign out</button>
          <Link to="/" className="p-nav">Back to website</Link>
        </div>
      </aside>
      {open && <div className="p-scrim" onClick={() => setOpen(false)} />}
      <div className="p-main">
        <header className="p-top">
          <button className="p-menu-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} />{(joinWaiting > 0 || unread.length > 0) && <span className="p-menu-dot" aria-hidden="true" />}</button>
          <span className="p-top-title">{portalName}</span>
        </header>
        <main className={`p-content${me.profile.text_size && me.profile.text_size !== 'normal' ? ` p-text-${me.profile.text_size}` : ''}`} id="main">
          <ConductGate>
          {unread.length > 0 && location.pathname !== '/portal/messages' && (
            <div className="m-dm-banner" role="status">
              <Mail size={20} aria-hidden="true" />
              <p>{unreadFrom.length === 1
                ? `${people[unreadFrom[0]]?.full_name || 'A church leader'} sent you ${unread.length === 1 ? 'a message' : `${unread.length} messages`}.`
                : `You have ${unread.length} new messages.`}</p>
              <Link className="button button-primary" to={unreadFrom.length === 1 ? `/portal/messages?with=${unreadFrom[0]}` : '/portal/messages'}>{unread.length === 1 ? 'Read it' : 'Read them'}</Link>
            </div>
          )}
          <ErrorBoundary key={location.pathname} className="p-card">
          <Routes>
            <Route index element={me.isStaff ? <Dashboard /> : <Navigate to={home} replace />} />
            {me.isMember && (
              <>
                <Route path="home" element={<MemberHome />} />
                <Route path="study" element={<Library />} />
                <Route path="study/:seriesId" element={<SeriesPage />} />
                <Route path="study/:seriesId/:lessonId" element={<LessonPage />} />
                <Route path="read" element={<Reading />} />
                <Route path="notes" element={<SermonNotes />} />
                <Route path="journal" element={<StudyJournal />} />
                <Route path="journal/:entryId" element={<StudyJournal />} />
                <Route path="bible" element={<BibleOverview />} />
                <Route path="verses" element={<Verses />} />
                <Route path="words" element={<Suspense fallback={<p className="p-muted">Loading...</p>}><BibleWords /></Suspense>} />
                <Route path="couples" element={<Suspense fallback={<p className="p-muted">Loading...</p>}><Couples /></Suspense>} />
                <Route path="men" element={<Suspense fallback={<p className="p-muted">Loading...</p>}><MenDevotional /></Suspense>} />
                <Route path="ladies" element={<Suspense fallback={<p className="p-muted">Loading...</p>}><LadiesDevotional /></Suspense>} />
                <Route path="toolkit" element={<Toolkit />} />
                <Route path="bible-check" element={<BibleCheck />} />
                <Route path="praise" element={<Praise />} />
                <Route path="worship-songs" element={<WorshipSongs />} />
                <Route path="walk-with-me" element={<WalkWithMe />} />
                <Route path="walk-with-me/:memberId" element={<WalkWithMe />} />
                <Route path="discipleship" element={<MyDiscipleship />} />
                <Route path="discipleship/:n" element={<MyDiscipleship />} />
                <Route path="pray" element={<MemberPrayer />} />
                <Route path="ask" element={<AskPastor />} />
                <Route path="messages" element={<Messages />} />
                <Route path="gatherings" element={<Gatherings />} />
                <Route path="care" element={<Care />} />
                <Route path="help" element={<HelpBoard />} />
                <Route path="directory" element={<Directory />} />
                <Route path="invite" element={<Invite />} />
                <Route path="fitness" element={<Fitness />} />
              </>
            )}
            {me.isPastoral && (
              <>
                <Route path="library-manage" element={<LibraryManage />} />
                <Route path="reports" element={<Moderation />} />
              </>
            )}
            {me.isStaff && (
              <>
                <Route path="announcements" element={<Announcements />} />
                <Route path="visitors" element={<Visitors />} />
                <Route path="content-review" element={<ContentReview />} />
                <Route path="discipleship-leaders" element={<DiscipleshipLeaders />} />
                <Route path="discipleship-leaders/:memberId" element={<DiscipleshipLeaders />} />
                <Route path="discipleship-preview" element={<CoursePreview />} />
                <Route path="discipleship-preview/:n" element={<CoursePreview />} />
                <Route path="requests" element={<Requests />} />
                <Route path="prayer" element={<Prayer />} />
                <Route path="documents" element={<Documents />} />
                <Route path="site-photos" element={<SitePhotos />} />
                <Route path="calendar" element={<Calendar />} />
                <Route path="services" element={<Services />} />
                <Route path="schedule" element={<Schedule />} />
                <Route path="songs" element={<Songs />} />
                <Route path="equipment" element={<Equipment />} />
                <Route path="incidents" element={<Incidents />} />
              </>
            )}
            {(me.isPastoral || me.onTeam('children')) && <Route path="kids" element={<KidsClearances />} />}
            {me.isAdmin && <Route path="admin" element={<Admin />} />}
            <Route path="safety" element={<Carry />} />
            <Route path="account" element={<Account />} />
            <Route path="*" element={<Navigate to={home} replace />} />
          </Routes>
          </ErrorBoundary>
          </ConductGate>
        </main>
      </div>
    </div>
  )
}
