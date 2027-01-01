import {
  Heart,
  CalendarDays,
  Users,
  HandHeart,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Mail,
  MapPin,
  Clock,
  Cross,
  BookOpen,
  Send,
  Menu,
  X,
  PlayCircle,
  MessageSquare,
  Play,
  Phone,
  Radio,
  CalendarPlus,
  Smile,
  LogIn,
  Shield,
  Star,
  Youtube,
} from 'lucide-react'
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { SITE_URL, useDocumentHead } from './head'
import { CHURCH_ADDRESS, SUNDAY_SERVICE_TIME } from './churchInfo'
import { ChurchWordsPage, HonestQuestionsPage, HopePage, HopeSignup, NextStepsPage, PrayerRequestForm, insertRow, notify as notifyApi, useAfterDecision, useApproved } from './seekers'
import logoSrc from './assets/logo.jpg'
import logoHeaderSrc from './assets/Logo.jpg?w=160&format=webp'
import logoIntroSrc from './assets/Logo.jpg?w=720&quality=85&format=webp'
import hisKidsLogoSrc from './assets/his-kids-logo.jpg?w=360&format=webp'
import { knowJesus } from './knowJesusContent'
import { study } from './studyContent'
import { BIBLE_LABEL, BIBLE_NOTICE } from './scripture'
import { resources, resourceCategories, RESOURCES_CHECKED } from './resourcesContent'
import ResourceCard from './ResourceCard'
import HelperChat from './HelperChat'
import ErrorBoundary from './ErrorBoundary'

// Loaded only when someone opens these pages, so the public site stays fast.
const PortalApp = lazy(() => import('./portal/PortalApp'))
const TeamPage = lazy(() => import('./TeamPage'))
const JoinPage = lazy(() => import('./JoinPage'))
import mensLogoSrc from './assets/mens-ministry-logo.jpg'
import womensLogoSrc from './assets/womens-ministry-logo.jpg'

/* ------------------------------------------------------------------
   Site settings. Change these in one place and the whole site updates.
------------------------------------------------------------------- */
const GIVING_URL = 'https://his-place-community-church-533980.churchcenter.com/giving'
const FACEBOOK_URL = 'https://www.facebook.com/profile.php?id=61583261639613'
const YOUTUBE_URL = 'https://www.youtube.com/@HisPlaceCommunityChurch'
// The church's Google Business Profile.
const GOOGLE_PROFILE_URL = 'https://www.google.com/search?kgmid=/g/11zcs2m5nk&q=His+Place+Community+Church'
// Paste the review link from Google Business Profile (Get more reviews, then copy
// the link, it looks like https://g.page/r/...). A "Leave us a review" button
// then appears on Plan Your Visit and in the footer. Leave '' to hide it.
const GOOGLE_REVIEW_URL = ''
const CONTACT_EMAIL = 'info@hpcchurch.church'
// The church phone number. It appears in the footer, on Plan Your Visit,
// His Kids, and Serve. Clear it ('') to hide it everywhere.
const CHURCH_PHONE = '(513) 374-9799'

// Where people watch the Sunday livestream. Right now that's the church
// Facebook page. During Sunday service a "We're live" banner appears at the
// top of every page linking here.
const LIVESTREAM_URL = FACEBOOK_URL
const LIVE_WINDOW = { day: 0, startMinutes: 10 * 60 + 45, endMinutes: 12 * 60 + 45 } // Sunday 10:45 AM to 12:45 PM Eastern

// Pastor's welcome video for the home page. Paste a Facebook video or reel
// link, a YouTube link, or the path to a small .mp4 in the public folder
// (like '/welcome.mp4'). Leave '' to hide the section.
const WELCOME_VIDEO = 'https://www.facebook.com/reel/1788289135656515/'

const SHEET_BASE = 'https://opensheet.elk.sh/1tEU8YmbBWc3Xp6rw4KP8TuSdGZDbcNeRGCFUOMi3m74'
const EVENTS_SHEET_URL = `${SHEET_BASE}/Events`
const ANNOUNCEMENTS_URL = `${SHEET_BASE}/Announcements`
const SERMONS_URL = `${SHEET_BASE}/Sermons`

const mailto = (subject) => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`
const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(CHURCH_ADDRESS)}`

/* ------------------------------------------------------------------
   Photos. Every image in src/assets/gallery is loaded automatically and
   shown on the Photos page. To add pictures, upload them to that folder.
   Optional: add a caption below using the file name (without .jpg).
------------------------------------------------------------------- */
const photoCaptions = {
  'worship-hands-toward-heaven': 'Hands raised toward heaven',
  'christmas-party-plate-game': 'Drawing with plates on our heads at the Christmas party',
  'christmas-party-plate-on-head': 'Christmas party laughs',
  'worship-room-hands-raised': 'A whole room lifting their hands',
  'worship-arms-open': 'Worship on a Sunday morning',
  'worship-how-great-thou-art': 'Singing How Great Thou Art',
  'sermon-on-the-mount': 'Preaching through the Sermon on the Mount',
  'foster-care-shopping': 'Christmas shopping for kids in foster care',
  'his-kids-i-love-god': 'I love God, written at His Kids',
  'worship-open-arms': 'Worshiping with open arms',
  'preaching-with-conviction': 'Preaching the Word with conviction',
  'teaching-the-beatitudes': 'Teaching through the Beatitudes',
  'praying-for-one-another': 'Praying for one another',
  'worship-side-by-side': 'Side by side in worship',
  'his-kids-and-leaders': 'His Kids with their leaders',
  'his-kids-craft-time': 'Craft time at His Kids',
  'his-kids-big-grin': 'Big grins at His Kids',
  'around-the-table': 'Gathered around the table',
  'serving-behind-the-scenes': 'Serving behind the scenes',
  'worship-hand-lifted': 'Lifting a hand in praise',
  'word-study': 'Digging into the original Greek',
  'his-kids-hideout': 'Friends at His Kids',
  'his-kids-at-the-table': 'Learning together at His Kids',
  'christmas-party-long-table': 'One long table at the Christmas party',
  'christmas-party-laughs': 'Plates on heads, all in good fun',
  'christmas-party-concentrating': 'Concentrating hard on the plate game',
  'christmas-party-cookies': 'Christmas cookies',
  'christmas-party-little-one': 'The littlest guest at the Christmas party',
  'worship-arm-lifted-high': 'An arm lifted high in praise',
  'worship-open-hands': 'Open hands in worship',
  'worship-shoulder-to-shoulder': 'Shoulder to shoulder in worship',
  'lamp-in-the-room': 'The lamp\'s first assignment is the room you\'re in',
  'praying-hand-on-back': 'A hand on the back and a prayer',
  'his-kids-say-hi': 'Hello from under the table',
  'his-kids-buddies': 'Buddies at His Kids',
  'his-kids-building-blocks': 'Building blocks with the little ones',
  'his-kids-crew': 'The His Kids crew',
  'foster-care-checkout': 'Checking out with carts full of gifts',
  'foster-care-gifts': 'Gifts for kids in foster care',
  'foster-care-team': 'The foster care shopping crew',
  'foster-care-overflowing-cart': 'A cart overflowing with gifts',
  'foster-care-toy-aisle': 'Filling carts in the toy aisle',
  'foster-care-gifts-gathered': 'Every gift gathered together',
  'his-kids-manger-craft': 'A manger craft from His Kids at Christmas',
  'running-the-slides': 'Running the slides on Sunday',
  'sunday-full-room': 'A full room on a Sunday morning',
  'worship-hands-raised': 'Lifting our hands in worship',
  'worship-eyes-closed': 'Singing to Jesus with everything we have',
  'worship-with-the-band': 'Worship with the band',
  'it-is-well': 'It is well with my soul',
  'preaching-open-arms': 'Opening up the Word on a Sunday morning',
  'preaching-with-passion': 'Preaching with passion',
  'praying-over-one-another': 'Praying over one another',
  'listening-together': 'Leaning in to the message',
  'child-dedication-family': 'A child dedication Sunday',
  'welcome-hug': 'Hugs are part of the welcome here',
  'big-hugs': 'Big hugs from little ones',
  'embrace-after-service': 'Holding on to one another',
  'smiles-after-service': 'Smiles after service',
  'you-belong-here-friends': 'You belong here',
  'his-kids-you-belong-here': 'His Kids in their You Belong Here shirts',
  'nursery-smiles': 'Happy little ones in the nursery',
  'toddlers-dancing': 'Toddlers dancing in His Kids',
  'nursery-play-time': 'Play time in the nursery',
  'nursery-building-blocks': 'Building blocks and big imaginations',
  'kids-fruit-of-the-spirit-craft': 'Learning the fruit of the Spirit',
  'kids-table-grins': 'Grins around the His Kids table',
  'back-to-school-prayer-circle': 'Praying together at the Back to School outreach',
  'back-to-school-notebooks': 'Stacks of notebooks for the new school year',
  'fall-cookout': 'Sharing a meal together outside',
  'worship-together': 'Worshiping together on a Sunday morning',
  'worship-leader-singing': 'Leading the church in worship',
  'praying-together': 'Praying for one another',
  'newborn-blessing': 'Welcoming the newest member of the family',
  'moment-to-respond': 'A moment to respond to the message',
  'upside-down-kingdom': 'Upside Down Kingdom: a series in the Beatitudes',
  'pastor-dave-teaching': 'Pastor Dave teaching from the Word',
  'worship-singer': 'Singing praise to Jesus',
  'kids-snuggle': 'Little ones in the arms of our church family',
  'little-one-smiling': 'All smiles on Sunday',
  'welcoming-little-ones': 'Every generation is welcome here',
  'porch-welcome': 'Catching up on the porch after service',
  'sunday-gathering': 'Sunday worship gathering',
  'stone-wall-gathering': 'Gathered for worship',
  'pastor-preaching': 'Pastor Dave preaching on a Sunday morning',
  'pastor-family': 'Pastor Dave Evans and his wife',
  'fellowship-chat': 'Fellowship after service',
  'kids-ministry': 'His Kids ministry activities',
  'worship-music': 'Worship and music',
}

const galleryModules = import.meta.glob('./assets/gallery/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
  eager: true,
  import: 'default',
})

// Right-sized WebP copies made at build time (see vite.config.js), plus each photo's real size
// so the page can save room for it and doesn't jump while loading.
const gallerySrcsets = import.meta.glob('./assets/gallery/*.{jpg,jpeg,png,JPG,JPEG,PNG}', { eager: true, import: 'default', query: '?w=480;800;1200&format=webp&as=srcset' })
const galleryMeta = import.meta.glob('./assets/gallery/*.{jpg,jpeg,png,JPG,JPEG,PNG}', { eager: true, import: 'default', query: '?as=meta:width;height' })
// Banner photos sit behind a dark overlay, so a lighter WebP at their natural 1200px is plenty sharp.
const galleryWide = import.meta.glob('./assets/gallery/*.{jpg,jpeg,png,JPG,JPEG,PNG}', { eager: true, import: 'default', query: '?w=1200&quality=70&format=webp' })

const captionOrder = Object.keys(photoCaptions)
const photos = Object.entries(galleryModules)
  .map(([path, src]) => {
    const key = path.split('/').pop().replace(/\.[^.]+$/, '')
    const fallback = key.replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
    const meta = galleryMeta[path] || {}
    return { key, src, srcSet: gallerySrcsets[path] || undefined, wide: galleryWide[path] || src, width: meta.width, height: meta.height, alt: photoCaptions[key] || fallback }
  })
  .sort((a, b) => {
    const ia = captionOrder.indexOf(a.key)
    const ib = captionOrder.indexOf(b.key)
    // Photos without a caption entry (newly uploaded) show first.
    return (ia === -1 ? -1 : ia) - (ib === -1 ? -1 : ib) || a.key.localeCompare(b.key)
  })

const photo = (key) => photos.find((p) => p.key === key) || { src: '', wide: '', alt: '' }

function Photo({ name, className, style, sizes = '(max-width: 700px) 100vw, 600px' }) {
  const p = photo(name)
  if (!p.src) return null
  return <img src={p.src} srcSet={p.srcSet} sizes={p.srcSet ? sizes : undefined} width={p.width} height={p.height} alt={p.alt} className={className} style={style} loading="lazy" decoding="async" />
}

/* ------------------------------------------------------------------
   Navigation
------------------------------------------------------------------- */
// Six items across the top. Each heading opens a short list; tapping the heading itself
// goes to its main page. Phones show every page in one list.
const navItems = [
  { to: '/', label: 'Home' },
  { to: '/visit', label: 'Visit', menuLabel: 'Plan Your Visit', children: [{ to: '/kids', label: 'His Kids' }] },
  { to: '/know-jesus', label: 'Know Jesus', menuLabel: 'Know Jesus', children: [{ to: '/questions', label: 'Honest Questions' }, { to: '/next-steps', label: 'Next Steps' }, { to: '/words', label: 'Church Words' }] },
  { to: '/sermons', label: 'Watch', menuLabel: 'Sermons', children: [{ to: '/photos', label: 'Photos' }] },
  { to: '/study', label: 'Grow', menuLabel: 'Study the Bible', children: [{ to: '/groups', label: 'Groups' }, { to: '/prayer', label: 'Prayer' }] },
  { to: '/about', label: 'About', menuLabel: 'About Us', children: [{ to: '/team', label: 'Meet the Team' }, { to: '/faith', label: 'Statement of Faith' }, { to: '/serve', label: 'Serve With Us' }, { to: '/resources', label: 'Find Help' }] },
]

const footerItems = [
  { to: '/', label: 'Home' },
  { to: '/visit', label: 'Plan Your Visit' },
  { to: '/near', label: 'A Church Near You' },
  { to: '/know-jesus', label: 'Know Jesus' },
  { to: '/questions', label: 'Honest Questions' },
  { to: '/words', label: 'Church Words' },
  { to: '/next-steps', label: 'Next Steps' },
  { to: '/faith', label: 'Statement of Faith' },
  { to: '/about', label: 'About' },
  { to: '/sermons', label: 'Sermons' },
  { to: '/kids', label: 'His Kids' },
  { to: '/groups', label: 'Groups' },
  { to: '/study', label: 'Study the Bible' },
  { to: '/photos', label: 'Photos' },
  { to: '/prayer', label: 'Prayer' },
  { to: '/resources', label: 'Find Help' },
  { to: '/announcements', label: 'Announcements' },
  { to: '/serve', label: 'Serve With Us' },
  { to: '/team', label: 'Meet the Team' },
]

function NavDropdown({ item }) {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  useEffect(() => { setOpen(false) }, [location.pathname])
  const here = [item.to, ...item.children.map((c) => c.to)].some((t) => location.pathname === t)
  return (
    <div className={`nav-dd${open ? ' open' : ''}`} onMouseLeave={() => setOpen(false)} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      <NavLink to={item.to} className={`nav-link ${here ? 'active' : ''}`.trim()} onMouseEnter={() => setOpen(true)}>{item.label}</NavLink>
      <button type="button" className="nav-dd-toggle" aria-expanded={open} aria-label={`More under ${item.label}`} onClick={() => setOpen(!open)} onMouseEnter={() => setOpen(true)}>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      <div className="nav-dd-menu">
        {[...(item.menuLabel ? [{ to: item.to, label: item.menuLabel }] : []), ...item.children].map((c) => <NavLink key={c.to} to={c.to} className={({ isActive }) => `nav-dd-link ${isActive ? 'active' : ''}`.trim()}>{c.label}</NavLink>)}
      </div>
    </div>
  )
}

const telHref = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`
// Opens a new text message to the church on phones.
const smsHref = (phone) => `sms:+1${phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')}`

/* ------------------------------------------------------------------
   Fallback content (shown if the Google Sheet cannot be reached)
------------------------------------------------------------------- */
const fallbackEvents = [
  {
    title: 'Sunday Worship Gathering',
    time: SUNDAY_SERVICE_TIME,
    location: CHURCH_ADDRESS,
    description:
      'Join us for worship, biblical preaching, prayer, and authentic community every Sunday morning.',
  },
]

const fallbackAnnouncements = [
  {
    title: 'Welcome to His Place',
    date: 'Join Us This Sunday',
    text: `We would love to welcome you this Sunday at 11:00 AM at ${CHURCH_ADDRESS}.`,
  },
]

const fallbackSermons = [
  {
    title: 'Latest Sermon Coming Soon',
    speaker: 'Pastor Dave Evans',
    date: '',
    youtube: '',
  },
]

const faithItems = [
  {
    title: 'The Bible',
    text:
      'We believe the Bible is the inspired, trustworthy, and authoritative Word of God. It reveals who God is, the truth about humanity, and the good news of salvation through Jesus Christ.',
  },
  {
    title: 'God',
    text:
      'We believe there is one true God who eternally exists as Father, Son, and Holy Spirit. He is holy, loving, sovereign, and worthy of all worship.',
  },
  {
    title: 'Jesus Christ',
    text:
      'We believe Jesus Christ is fully God and fully man. He was born of a virgin, lived a sinless life, died on the cross for our sins, rose bodily from the grave, and will return in power and glory.',
  },
  {
    title: 'Salvation',
    text:
      'We believe salvation is by grace alone through faith in Jesus Christ alone. No one can earn forgiveness. We are redeemed by the finished work of Christ.',
  },
  {
    title: 'The Holy Spirit',
    text:
      'We believe the Holy Spirit convicts, regenerates, indwells, empowers, and leads believers into a life of holiness, witness, and spiritual growth.',
  },
  {
    title: 'The Church',
    text:
      'We believe the church is the body of Christ, called to worship God, make disciples, love one another, serve the world, and proclaim the gospel.',
  },
  {
    title: 'Baptism and Communion',
    text:
      'We believe baptism and communion are ordinances given by Christ to the church as visible testimonies of the gospel and reminders of His saving work.',
  },
  {
    title: 'Eternity',
    text:
      'We believe every person will spend eternity either in the presence of God through faith in Christ or separated from Him by rejecting the gospel.',
  },
]

const visitFaqs = [
  { title: 'How long is the service?', text: 'About 75 minutes, including worship, teaching, and prayer.' },
  { title: 'What should I wear?', text: 'Come as you are. You will see everything from jeans to Sunday best.' },
  { title: 'What about my kids?', text: 'Children are always welcome in the main service, and our His Kids team would love to help you get settled. See the His Kids page for more.' },
  { title: 'Can I watch online first?', text: 'Absolutely. We stream every Sunday at 11:00 AM on our Facebook page, so you can get a feel for us before you come.' },
  { title: 'Where do I park?', text: `Parking is available on-site at ${CHURCH_ADDRESS}. Look for a greeter near the entrance.` },
  { title: 'Is the building accessible?', text: 'Yes. There are no steps at our current location, so it is easy to get in with a wheelchair, walker, or stroller. We also set up our worship and sermon slides with low vision in mind.' },
  { title: 'Will I be singled out?', text: 'No. We are glad you came, and you are free to simply sit, listen, and take it all in.' },
]

/* ------------------------------------------------------------------
   Helpers
------------------------------------------------------------------- */

// Accepts M/D/YYYY, M/D/YY, or anything Date can read. Returns a friendly date.
function formatDate(value) {
  if (!value) return ''
  const m = String(value).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/)
  let d
  if (m) {
    const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
    d = new Date(year, Number(m[1]) - 1, Number(m[2]))
  } else {
    d = new Date(value)
  }
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

function getYouTubeId(url) {
  if (!url) return ''
  const m = String(url).match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|live\/|shorts\/|v\/))([A-Za-z0-9_-]{11})/
  )
  return m ? m[1] : ''
}

/* ---------- Livestream ---------- */
function easternNow() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  }).formatToParts(new Date())
  const get = (t) => parts.find((p) => p.type === t)?.value
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'))
  return { day, minutes: Number(get('hour')) * 60 + Number(get('minute')) }
}

function useIsLive() {
  const check = () => {
    const { day, minutes } = easternNow()
    return day === LIVE_WINDOW.day && minutes >= LIVE_WINDOW.startMinutes && minutes < LIVE_WINDOW.endMinutes
  }
  const [live, setLive] = useState(check)
  useEffect(() => {
    const id = setInterval(() => setLive(check()), 60 * 1000)
    return () => clearInterval(id)
  }, [])
  return live
}

// A short notice across the top of every page for a special Sunday. It hides
// itself after "until" (Eastern time), and steps aside while we're live.
// To use it again, change the text, link, and date. Set it to null to turn it off.
const SPECIAL_BANNER = {
  text: 'This Sunday, December 20, our kids are performing during the 11:00 AM service. Come see them!',
  link: '/visit',
  linkLabel: 'Plan your visit',
  until: '2026-12-20T13:00:00-05:00',
}

function SpecialBanner() {
  const live = useIsLive()
  if (!SPECIAL_BANNER || (live && LIVESTREAM_URL) || Date.now() > new Date(SPECIAL_BANNER.until).getTime()) return null
  return (
    <div className="special-banner">
      <Star size={16} aria-hidden="true" /> <span>{SPECIAL_BANNER.text}</span>{' '}
      {SPECIAL_BANNER.link && <Link to={SPECIAL_BANNER.link}>{SPECIAL_BANNER.linkLabel}</Link>}
    </div>
  )
}

function LiveBanner() {
  const live = useIsLive()
  if (!live || !LIVESTREAM_URL) return null
  return (
    <a className="live-banner" href={LIVESTREAM_URL} target="_blank" rel="noopener noreferrer">
      <span className="live-dot" aria-hidden="true" /> We're live right now. Tap to worship with us on Facebook.
    </a>
  )
}

/* ---------- Calendar ---------- */
const pad = (n) => String(n).padStart(2, '0')
const icsStamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`
const utcStamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const icsText = (s) => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n')

// Reads dates like "11/22/2026 6:00 PM", "11/22/26 6pm", or "11/22/2026".
function parseEventStart(value) {
  if (!value) return null
  // Four-digit years are checked first so 2026 isn't read as 20.
  const m = String(value).match(/(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?:[^\d]+(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m?\.?)?/i)
  if (!m) return null
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
  let hour = m[4] ? Number(m[4]) % 12 : 0
  if (m[6] && m[6].toLowerCase() === 'p') hour += 12
  const d = new Date(year, Number(m[1]) - 1, Number(m[2]), hour, Number(m[5] || 0))
  if (Number.isNaN(d.getTime())) return null
  return { date: d, allDay: !m[4] }
}

function downloadIcs(filename, lines) {
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//His Place Community Church//Website//EN', ...lines, 'END:VCALENDAR'].join('\r\n')
  const url = URL.createObjectURL(new Blob([body], { type: 'text/calendar;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Men's breakfast: last Saturday of each month, 9:30 AM, skipping December.
function nextMensBreakfast(from = new Date()) {
  for (let i = 0; i < 14; i++) {
    const y = from.getFullYear()
    const m = from.getMonth() + i
    const last = new Date(y, m + 1, 0)
    last.setDate(last.getDate() - ((last.getDay() + 1) % 7))
    last.setHours(9, 30, 0, 0)
    if (last.getMonth() === 11) continue
    if (last.getTime() + 2 * 3600e3 > from.getTime()) return last
  }
  return null
}

// Women's study: every other Wednesday at 6:30 PM. To fix the schedule,
// change WOMENS_STUDY_ANCHOR to any Wednesday the women actually met.
const WOMENS_STUDY_ANCHOR = new Date(2026, 10, 11, 18, 30) // Wednesday, November 11, 2026

function nextWomensStudy(from = new Date()) {
  const d = new Date(WOMENS_STUDY_ANCHOR)
  // Step in two-week jumps by calendar date so daylight saving can't shift it.
  while (d.getTime() + 2 * 3600e3 <= from.getTime()) d.setDate(d.getDate() + 14)
  return d
}

// The next service we can still make. Once Sunday's service is over (12:15 PM Eastern), that's next week's.
function nextSunday() {
  const d = new Date()
  const { day, minutes } = easternNow()
  const over = day === 0 && minutes >= 12 * 60 + 15
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7) + (over && d.getDay() === 0 ? 7 : 0))
  d.setHours(11, 0, 0, 0)
  return d
}

function addSundayToCalendar() {
  const start = nextSunday()
  downloadIcs('his-place-sunday-worship.ics', [
    'BEGIN:VEVENT',
    `UID:sunday-worship@hpcchurch.church`,
    `DTSTAMP:${utcStamp(new Date())}`,
    `DTSTART;TZID=America/New_York:${icsStamp(start)}`,
    'DURATION:PT1H15M',
    'RRULE:FREQ=WEEKLY;BYDAY=SU',
    'SUMMARY:Sunday Worship at His Place',
    `LOCATION:${icsText(CHURCH_ADDRESS)}`,
    `DESCRIPTION:${icsText(`Come as you are. ${SITE_URL}/visit`)}`,
    'END:VEVENT',
  ])
}

function AddToCalendar({ event }) {
  const parsed = event.startsAt ? { date: new Date(event.startsAt), allDay: false } : parseEventStart(event.start || event.time)
  if (!parsed) return null
  const { date, allDay } = parsed
  const end = allDay ? new Date(date.getTime() + 24 * 3600e3) : new Date(date.getTime() + 90 * 60e3)
  const dayStamp = (d) => icsStamp(d).slice(0, 8)
  const location = event.location || CHURCH_ADDRESS
  const google = new URL('https://calendar.google.com/calendar/render')
  google.searchParams.set('action', 'TEMPLATE')
  google.searchParams.set('text', event.title)
  google.searchParams.set('dates', allDay ? `${dayStamp(date)}/${dayStamp(end)}` : `${utcStamp(date)}/${utcStamp(end)}`)
  google.searchParams.set('details', event.description || '')
  google.searchParams.set('location', location)

  const ics = () =>
    downloadIcs(`${event.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.ics`, [
      'BEGIN:VEVENT',
      `UID:${event.id || event.title}-${dayStamp(date)}@hpcchurch.church`,
      `DTSTAMP:${utcStamp(new Date())}`,
      allDay ? `DTSTART;VALUE=DATE:${dayStamp(date)}` : `DTSTART:${utcStamp(date)}`,
      allDay ? `DTEND;VALUE=DATE:${dayStamp(end)}` : `DTEND:${utcStamp(end)}`,
      `SUMMARY:${icsText(event.title)}`,
      `LOCATION:${icsText(location)}`,
      `DESCRIPTION:${icsText(event.description)}`,
      'END:VEVENT',
    ])

  return (
    <div className="calendar-links">
      <CalendarPlus size={14} aria-hidden="true" />
      <a href={google.toString()} target="_blank" rel="noopener noreferrer">Google Calendar</a>
      <button type="button" className="link-button" onClick={ics}>Apple or Outlook</button>
    </div>
  )
}

/* ---------- Simple email forms ---------- */
function openEmail(subject, lines) {
  window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`
}

// A small "Jump to" menu that stays under the header on long pages, once someone has scrolled past the top.
function JumpMenu({ items, showAfter = 500 }) {
  const [show, setShow] = useState(false)
  const [top, setTop] = useState(0)
  useEffect(() => {
    const check = () => {
      const header = document.querySelector('.site-header')
      setTop(header ? header.offsetHeight : 0)
      setShow(window.scrollY > showAfter)
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [showAfter])
  const go = (e) => {
    const id = e.target.value
    e.target.value = ''
    if (id === 'page-top') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    const el = id && document.getElementById(id)
    if (!el) return
    const header = document.querySelector('.site-header')
    const offset = (header ? header.offsetHeight : 0) + 56
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' })
  }
  return (
    <div className={show ? 'jump-menu show' : 'jump-menu'} style={{ top }} aria-hidden={!show}>
      <div className="container jump-menu-inner">
        <label htmlFor="jump-select">Jump to</label>
        <select id="jump-select" defaultValue="" onChange={go} tabIndex={show ? 0 : -1}>
          <option value="" disabled>Pick a section</option>
          {items.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          <option value="page-top">Back to the top</option>
        </select>
      </div>
    </div>
  )
}

function ShellCard({ children, className = '' }) {
  return <div className={`card ${className}`.trim()}>{children}</div>
}

function useSheetData(url, fallback, mapRow, { newestFirst = false } = {}) {
  const [data, setData] = useState(fallback)
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    let cancelled = false

    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`)
        return res.json()
      })
      .then((rows) => {
        if (cancelled || !Array.isArray(rows)) return
        let normalized = rows.map(mapRow).filter((row) => row.title)
        // New rows are added to the bottom of the sheet, so flip the list
        // to show the most recent first.
        if (newestFirst) normalized = normalized.reverse()
        if (normalized.length) setData(normalized)
        setStatus('loaded')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [url])

  return { data, status }
}

const mapAnnouncementRow = (row, index) => ({
  id: row.id || row.ID || `${row.title || row.Title || 'announcement'}-${index}`,
  title: row.title || row.Title || '',
  date: row.date || row.Date || '',
  text: row.text || row.Text || '',
})

const mapSermonRow = (row, index) => ({
  id: row.id || row.ID || `${row.title || row.Title || 'sermon'}-${index}`,
  title: row.title || row.Title || '',
  speaker: row.speaker || row.Speaker || '',
  date: row.date || row.Date || '',
  youtube: row.youtube || row.YouTube || row.Youtube || '',
})

const mapEventRow = (row, index) => ({
  id: row.id || row.ID || `${row.Title || row.title || 'event'}-${index}`,
  title: row.Title || row.title || '',
  time: row.Time || row.time || '',
  location: row.Location || row.location || '',
  description: row.Description || row.description || '',
  // Optional sheet column. Put a date like 11/22/2026 6:00 PM here (or in the
  // Time column) and the event gets "add to calendar" buttons.
  start: row.Start || row.start || row.Date || row.date || '',
})


/* ---------- Public news posted from the Leader Portal ----------
   Leaders check "Also show on the public website" on an announcement or event in the portal.
   The site reads only the public fields through two small lookups, with one lightweight request,
   and shows them ahead of anything in the Google Sheet. With no portal posts, nothing changes. */
const PUBLIC_API = import.meta.env.VITE_SUPABASE_URL
const PUBLIC_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

function usePortalPublic(fn, mapRow) {
  const [rows, setRows] = useState([])
  useEffect(() => {
    if (!PUBLIC_API || !PUBLIC_KEY) return undefined
    let cancelled = false
    fetch(`${PUBLIC_API}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: PUBLIC_KEY, Authorization: `Bearer ${PUBLIC_KEY}`, 'Content-Type': 'application/json' },
      body: '{}',
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => { if (!cancelled && Array.isArray(data)) setRows(data.map(mapRow)) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [fn])
  return rows
}

const eastern = (iso, opts) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', ...opts }).format(new Date(iso))
const mapPortalAnnouncement = (r) => ({
  id: r.id,
  title: r.title,
  date: new Date(`${r.posted}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
  text: r.body,
})
const mapPortalEvent = (r) => ({
  id: r.id,
  title: r.title,
  time: eastern(r.starts_at, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
  location: r.location,
  description: r.details,
  // Same "11/21/2026, 6:00 PM" style as the sheet, so Add to calendar works.
  start: eastern(r.starts_at, { month: 'numeric', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }),
  // The exact moment, so Add to calendar is right for visitors in any time zone.
  startsAt: r.starts_at,
})

function withPortal(sheet, portal) {
  if (!portal.length) return sheet
  return { data: [...portal, ...(sheet.status === 'loaded' ? sheet.data : [])], status: 'loaded' }
}
function useAnnouncements() {
  return withPortal(useSheetData(ANNOUNCEMENTS_URL, fallbackAnnouncements, mapAnnouncementRow), usePortalPublic('public_announcements', mapPortalAnnouncement))
}
function useEvents() {
  return withPortal(useSheetData(EVENTS_SHEET_URL, fallbackEvents, mapEventRow), usePortalPublic('public_events', mapPortalEvent))
}

// Sermons come from the Google Sheet. If it can't be reached, the newest uploads from the
// church's YouTube channel (see api/youtube.js) fill in so the section is never empty.
// One request to /api/youtube per page load, shared by the sermons list and the clips row.
let youtubeFeed = null
function useYouTubeFeed() {
  const [feed, setFeed] = useState(null)
  useEffect(() => {
    let cancelled = false
    youtubeFeed = youtubeFeed || fetch('/api/youtube').then((r) => (r.ok ? r.json() : null)).catch(() => null)
    youtubeFeed.then((d) => { if (!cancelled && d) setFeed(d) })
    return () => { cancelled = true }
  }, [])
  return feed
}

function useSermons() {
  const sheet = useSheetData(SERMONS_URL, fallbackSermons, mapSermonRow, { newestFirst: true })
  const feed = useYouTubeFeed()
  const yt = feed?.videos?.length ? feed.videos : null
  // The spreadsheet is the source of truth. YouTube only fills in when the sheet can't be
  // reached, or has no sermon videos in it at all.
  if (!yt || sheet.status === 'loading') return sheet
  if (sheet.status === 'loaded' && sheet.data.some((x) => getYouTubeId(x.youtube))) return sheet
  return {
    status: 'loaded',
    data: yt.map((v) => ({
      id: `yt-${v.id}`,
      title: v.title,
      youtube: `https://www.youtube.com/watch?v=${v.id}`,
      date: new Date(v.published).toLocaleDateString('en-US', { timeZone: 'America/New_York' }),
      speaker: 'Pastor Dave Evans',
    })),
  }
}

// Short vertical clips posted as YouTube Shorts. Hidden until there are at least two.
function SermonClips() {
  const feed = useYouTubeFeed()
  const clips = feed?.shorts || []
  if (clips.length < 2) return null
  return (
    <div className="clips">
      <h3 className="clips-title">One-minute clips</h3>
      <div className="clips-row">
        {clips.map((c) => (
          <a key={c.id} className="clip" href={`https://www.youtube.com/shorts/${c.id}`} target="_blank" rel="noopener noreferrer">
            <img src={`https://i.ytimg.com/vi/${c.id}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" />
            <PlayCircle size={34} className="clip-play" aria-hidden="true" />
            <span className="clip-name">{c.title}</span>
          </a>
        ))}
      </div>
    </div>
  )
}

// "Next service in 2 days, 4 hours" in the home hero. During the live window it says
// we're live and links to the stream. Uses Eastern time no matter where the visitor is.
function minutesToNextService() {
  const { day, minutes } = easternNow()
  const start = 11 * 60
  let days = (7 - day) % 7
  if (days === 0 && minutes >= start) days = 7
  return days * 1440 + start - minutes
}
function ServiceCountdown() {
  const live = useIsLive()
  const [left, setLeft] = useState(minutesToNextService)
  useEffect(() => {
    const id = setInterval(() => setLeft(minutesToNextService()), 20 * 1000)
    return () => clearInterval(id)
  }, [])
  if (live && LIVESTREAM_URL) {
    return (
      <a className="countdown is-live" href={LIVESTREAM_URL} target="_blank" rel="noopener noreferrer">
        <span className="live-dot" aria-hidden="true" /> We're live now. Join us
      </a>
    )
  }
  const d = Math.floor(left / 1440), h = Math.floor((left % 1440) / 60), m = left % 60
  const part = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
  const text = d > 0 ? `${part(d, 'day')}, ${part(h, 'hour')}` : h > 0 ? `${part(h, 'hour')}, ${part(m, 'minute')}` : part(Math.max(m, 1), 'minute')
  return (
    <div className="countdown" role="timer" aria-live="off">
      <Clock size={15} aria-hidden="true" /> Next service in <strong>{text}</strong>
    </div>
  )
}

function SheetStatusNote({ status, emptyLabel }) {
  if (status === 'loading') return <p className="events-helper-text">Loading...</p>
  if (status === 'error') {
    return <p className="events-helper-text">We couldn't load the latest updates right now. {emptyLabel}</p>
  }
  return null
}

/* ------------------------------------------------------------------
   Shared pieces
------------------------------------------------------------------- */
function NavBar() {
  const [open, setOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  return (
    <header className="site-header">
      <div className="container nav-wrap">
        <Link to="/" className="brand" aria-label="His Place Community Church home">
          <div>
            <div className="brand-top">His Place</div>
            <div className="brand-bottom">Community Church</div>
          </div>
        </Link>

        <nav className="nav-desktop" aria-label="Main navigation">
          {navItems.map((item) => (item.children ? <NavDropdown key={item.to} item={item} /> : (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`.trim()}
            >
              {item.label}
            </NavLink>
          )))}
          <a className="button button-primary nav-give" href={GIVING_URL} target="_blank" rel="noreferrer">
            Give
          </a>
        </nav>

        <button
          className="menu-button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {open && (
        <div className="mobile-menu">
          <div className="container mobile-menu-inner">
            {navItems.flatMap((item) => [
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`.trim()}
              >
                {item.menuLabel || item.label}
              </NavLink>,
              ...(item.children || []).map((c) => (
                <NavLink key={c.to} to={c.to} className={({ isActive }) => `mobile-nav-link mobile-nav-sub ${isActive ? 'active' : ''}`.trim()}>
                  {c.label}
                </NavLink>
              )),
            ])}
            <a className="button button-primary mobile-give" href={GIVING_URL} target="_blank" rel="noreferrer">
              Give
            </a>
          </div>
        </div>
      )}
    </header>
  )
}

function SermonVideo({ sermon }) {
  const id = getYouTubeId(sermon.youtube)
  // The sermon's own thumbnail with a play button; the player loads when someone taps it.
  const [playing, setPlaying] = useState(false)
  useEffect(() => { setPlaying(false) }, [id])
  if (!id) return null
  if (!playing) {
    return (
      <div className="video-frame">
        <button type="button" className="video-cover" onClick={() => setPlaying(true)} aria-label={`Play the sermon: ${sermon.title}`}>
          <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" />
          <span className="video-cover-play"><Play size={30} aria-hidden="true" /></span>
        </button>
      </div>
    )
  }
  return (
    <div className="video-frame">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`}
        title={`Sermon: ${sermon.title}`}
        loading="lazy"
        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    </div>
  )
}

function SermonCard({ sermon }) {
  const id = getYouTubeId(sermon.youtube)
  return (
    <ShellCard className="event-card sermon-card">
      {id && (
        <a href={sermon.youtube} target="_blank" rel="noopener noreferrer" className="sermon-thumb" aria-label={`Watch ${sermon.title} on YouTube`}>
          <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" />
          <PlayCircle size={42} className="sermon-thumb-play" aria-hidden="true" />
        </a>
      )}
      <div className="event-meta-wrap">
        <div className="event-time-pill">{formatDate(sermon.date) || 'Recent message'}</div>
        <div className="event-location">{sermon.speaker || 'Pastor Dave Evans'}</div>
      </div>
      <h3>{sermon.title}</h3>
      {sermon.youtube ? (
        <p><a href={sermon.youtube} target="_blank" rel="noopener noreferrer">Watch on YouTube</a></p>
      ) : (
        <p>Video link coming soon.</p>
      )}
    </ShellCard>
  )
}

function FeaturedSermon({ sermon }) {
  return (
    <div className="featured-sermon">
      <SermonVideo sermon={sermon} />
      <div>
        <div className="section-label">Latest message</div>
        <h3 className="featured-sermon-title">{sermon.title}</h3>
        <p className="featured-sermon-meta">
          {[sermon.speaker || 'Pastor Dave Evans', formatDate(sermon.date)].filter(Boolean).join(' · ')}
        </p>
        {!getYouTubeId(sermon.youtube) && <p>Video link coming soon.</p>}
      </div>
    </div>
  )
}

// A short letter from Pastor Dave, built from his own bio and approved for the home page.
const WELCOME_LETTER = [
  "I'm really glad you found us.",
  "Maybe you've been away from church for a long time. Maybe you've never been. Maybe you're just tired and looking for something real. Whatever brought you here, you're welcome.",
  "We're a teaching church. Every Sunday we open the Bible and walk through it together, so you can understand what God is actually saying and how it fits your everyday life. Our hope is simple: that you'd grow in your understanding of the Word, and that it would draw you closer to Jesus Christ Himself. Knowing the Bible better should lead to knowing Him better.",
  "We also worship, pray for each other, and try our best to love people the way Jesus loves us. We're a family that walks through life together, the good weeks and the hard ones.",
  "You don't have to clean up your past, dress a certain way, or have all the answers first. Come as you are. We're all on a journey, and we all need God's grace.",
  "I'd love to shake your hand this Sunday at 11:00. Come find me and say hello.",
]
function WelcomeLetter() {
  return (
    <section className="section-tight">
      <div className="container">
        <article className="letter">
          <div className="section-label">A note from our pastor</div>
          <p className="letter-hello">Hey friend,</p>
          {WELCOME_LETTER.map((t) => <p key={t.slice(0, 24)}>{t}</p>)}
          <p className="letter-close">There's a place for you at His Place.</p>
          <p className="letter-sign" aria-label="Pastor Dave">Pastor Dave</p>
        </article>
      </div>
    </section>
  )
}

function WelcomeVideo() {
  // A photo with a play button until someone taps it, so the page doesn't wait on the video player.
  const [playing, setPlaying] = useState(false)
  if (!WELCOME_VIDEO) return null
  const id = getYouTubeId(WELCOME_VIDEO)
  const cover = photo('preaching-open-arms')
  return (
    <section className="section-tight home-band">
      <div className="container welcome-video-row">
        <div>
          <div className="section-label">A welcome from Pastor Dave</div>
          <h2>We'd love to meet you.</h2>
          <p>Take a minute to hear from our pastor before your first Sunday. We're saving you a seat.</p>
          <Link to="/visit" className="button button-secondary">
            Plan your visit <ChevronRight size={16} />
          </Link>
        </div>
        <div className="video-frame">
          {!playing ? (
            <button type="button" className="video-cover" onClick={() => setPlaying(true)} aria-label="Play the welcome video from Pastor Dave">
              <img src={cover.src} srcSet={cover.srcSet} sizes="(max-width: 800px) 100vw, 560px" alt="" loading="lazy" decoding="async" />
              <span className="video-cover-play"><Play size={30} aria-hidden="true" /></span>
              <span className="video-cover-label">Watch Pastor Dave's welcome</span>
            </button>
          ) : /facebook\.com/.test(WELCOME_VIDEO) ? (
            <iframe
              src={`https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(WELCOME_VIDEO)}&show_text=false&width=560&t=0&autoplay=true`}
              title="A welcome from Pastor Dave"
              loading="lazy"
              scrolling="no"
              allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : id ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`}
              title="A welcome from Pastor Dave"
              loading="lazy"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <video src={WELCOME_VIDEO} controls autoPlay playsInline preload="metadata" poster={cover.wide} />
          )}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------
   Pages
------------------------------------------------------------------- */
// A slow, endless strip of church photos. It stands still for people who prefer less motion.
const STRIP_PHOTOS = ['worship-with-the-band', 'smiles-after-service', 'kids-table-grins', 'praying-over-one-another', 'fall-cookout', 'welcome-hug', 'toddlers-dancing', 'fellowship-chat', 'stone-wall-gathering', 'child-dedication-family']
function PhotoStrip() {
  const fresh = usePortalPublic('public_site_photos', mapSitePhoto).slice(0, 6)
  const list = [...fresh, ...STRIP_PHOTOS.map(photo).filter((p) => p.src)]
  if (list.length < 4) return null
  return (
    <section className="photo-strip" aria-label="Photos from life at His Place">
      <div className="photo-strip-track">
        {[...list, ...list].map((p, i) => (
          <Link to="/photos" key={i} className="photo-strip-item" tabIndex={i < list.length ? 0 : -1} aria-hidden={i >= list.length ? 'true' : undefined}>
            <img src={p.src} srcSet={p.srcSet} sizes="300px" alt={i < list.length ? p.alt : ''} loading="lazy" decoding="async" />
          </Link>
        ))}
      </div>
    </section>
  )
}

// Sections fade up gently as they scroll into view. Skipped for anyone who prefers less motion.
function useReveal(key) {
  useEffect(() => {
    if (String(key).startsWith('/portal')) return undefined
    if (typeof IntersectionObserver === 'undefined') return undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    const els = [...document.querySelectorAll('main section:not(:first-child) > .container, main .verse-band blockquote')]
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target) } })
    }, { rootMargin: '0px 0px -8% 0px' })
    els.forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) return
      el.classList.add('reveal'); io.observe(el)
    })
    return () => { io.disconnect(); els.forEach((el) => el.classList.remove('reveal', 'is-in')) }
  }, [key])
}

// The church logo full screen for a moment on someone's first visit to the home page,
// then it fades away to the page. Once per browser session; tap or any key skips it.
// Skipped for people whose phones ask for less motion, and for search engines.
function LogoIntro() {
  const [phase, setPhase] = useState(() => {
    try {
      if (window.location.pathname !== '/') return 'done'
      if (sessionStorage.getItem('hp-intro-seen') === '1') return 'done'
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'done'
      if (/bot|crawl|spider|slurp|lighthouse|facebookexternalhit|preview/i.test(navigator.userAgent)) return 'done'
      return 'show'
    } catch { return 'done' }
  })
  useEffect(() => {
    if (phase !== 'show') return undefined
    try { sessionStorage.setItem('hp-intro-seen', '1') } catch { /* private mode */ }
    document.documentElement.style.overflow = 'hidden'
    const t1 = setTimeout(() => setPhase('leave'), 2000)
    const skip = () => setPhase('leave')
    window.addEventListener('keydown', skip)
    return () => { clearTimeout(t1); window.removeEventListener('keydown', skip) }
  }, [phase])
  useEffect(() => {
    if (phase !== 'leave') return undefined
    document.documentElement.style.overflow = ''
    const t = setTimeout(() => setPhase('done'), 700)
    return () => clearTimeout(t)
  }, [phase])
  if (phase === 'done') return null
  return (
    <div className={`logo-intro${phase === 'leave' ? ' is-leaving' : ''}`} onClick={() => setPhase('leave')} role="presentation">
      <img src={logoIntroSrc} alt="His Place Community Church" width="720" height="720" fetchpriority="high" />
    </div>
  )
}

// "New here?" pill that shows once someone scrolls past the top of a page.
function NewHereButton() {
  const { pathname } = useLocation()
  const [show, setShow] = useState(false)
  const [closed, setClosed] = useState(() => { try { return sessionStorage.getItem('hp-newhere-closed') === '1' } catch { return false } })
  useEffect(() => {
    const on = () => setShow(window.scrollY > 520)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  if (closed || ['/visit', '/join'].includes(pathname)) return null
  return (
    <div className={`new-here${show ? ' is-shown' : ''}`} aria-hidden={show ? undefined : 'true'}>
      <Link to="/visit" className="new-here-link" tabIndex={show ? 0 : -1}>
        <span className="new-here-q">New here?</span> Plan your visit <ChevronRight size={16} aria-hidden="true" />
      </Link>
      <button type="button" className="new-here-close" tabIndex={show ? 0 : -1} aria-label="Hide this" onClick={() => { setClosed(true); try { sessionStorage.setItem('hp-newhere-closed', '1') } catch { /* private mode */ } }}><X size={14} /></button>
    </div>
  )
}

function HomePage() {
  const navigate = useNavigate()
  useDocumentHead({
    description:
      'His Place Community Church is a Bible based, Jesus following church serving Amelia, Beechmont, Cherry Grove, Bethel, and the State Route 125 area. Join us Sundays at 11:00 AM.',
  })

  const { data: announcements, status: announcementsStatus } = useAnnouncements()
  const { data: sermons, status: sermonsStatus } = useSermons()
  const [latest, ...recent] = sermons

  return (
    <>
      <section className="hero-photo hero-home" style={{ backgroundImage: 'url(/hero-home.webp)' }}>
        <div className="hero-photo-inner container">
          <div className="hero-eyebrow">A Bible based, Jesus following church</div>
          <h1>A place to belong, believe, and grow in Christ.</h1>
          <p className="hero-sub">
            A welcoming church family rooted in Scripture, centered on Jesus, and passionate
            about prayer, discipleship, and authentic community.
            {/* The time and address sit right below in the info strip, so phones skip them here. */}
            <span className="hero-sub-extra"> Join us every Sunday at 11:00 AM at {CHURCH_ADDRESS}.</span>
          </p>
          <div className="hero-actions">
            <button className="button button-primary" onClick={() => navigate('/visit')}>
              Plan Your Visit <ChevronRight size={16} />
            </button>
            <button className="button button-ghost-light" onClick={() => navigate('/sermons')}>
              <span className="label-long">Watch the Latest Sermon</span><span className="label-short">Latest sermon</span>
            </button>
            <a className="button button-ghost-light" href={LIVESTREAM_URL} target="_blank" rel="noopener noreferrer">
              <Radio size={16} /> <span className="label-long">Watch Live Sundays</span><span className="label-short">Watch live</span>
            </a>
          </div>
          <ServiceCountdown />
        </div>
      </section>

      <section className="fact-strip">
        <div className="container fact-strip-inner">
          <div className="fact-item">
            <Clock className="fact-icon" size={20} aria-hidden="true" />
            <div>
              <div className="fact-label">Sunday service</div>
              <div className="fact-value">{SUNDAY_SERVICE_TIME}</div>
            </div>
          </div>
          <div className="fact-item">
            <MapPin className="fact-icon" size={20} aria-hidden="true" />
            <div>
              <div className="fact-label">Where to find us</div>
              <div className="fact-value">
                <a href={directionsUrl} target="_blank" rel="noreferrer" className="fact-link">{CHURCH_ADDRESS}</a>
              </div>
            </div>
          </div>
          <div className="fact-item">
            <Smile className="fact-icon" size={20} aria-hidden="true" />
            <div>
              <div className="fact-label">What to expect</div>
              <div className="fact-value">Come as you are</div>
            </div>
          </div>
        </div>
      </section>

      <HopeSignup />

      <section className="section">
        <div className="container">
          <div className="events-heading-row" style={{ marginBottom: 28 }}>
            <div>
              <div className="section-label">A morning at His Place</div>
              <h2 style={{ margin: 0 }}>Real people, real worship, real community.</h2>
            </div>
            <Link to="/photos" className="button button-secondary">See more photos</Link>
          </div>
          <div className="essay-grid">
            <div className="essay-item wide">
              <Photo name="sunday-full-room" sizes="(max-width: 600px) 100vw, 720px" />
              <div className="essay-caption">Sunday worship</div>
            </div>
            <div className="essay-item">
              <Photo name="worship-hands-raised" sizes="(max-width: 600px) 50vw, 360px" />
              <div className="essay-caption">Worship & music</div>
            </div>
            <div className="essay-item">
              <Photo name="praying-over-one-another" sizes="(max-width: 600px) 50vw, 360px" />
              <div className="essay-caption">Praying for one another</div>
            </div>
          </div>
        </div>
      </section>

      <WelcomeVideo />
      <WelcomeLetter />

      <section className="section-tight">
        <div className="container two-col">
          <Photo name="big-hugs" className="two-col-photo" />
          <div>
            <div className="section-label">What to expect</div>
            <h2>You do not have to have it all together to come to His Place.</h2>
            <p>
              Come as you are, bring your family, and expect biblical teaching, worship,
              prayer, and a church family that is glad you are here.
            </p>
            <Link to="/visit" className="button button-secondary">
              Plan your first visit <ChevronRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <section className="verse-band" aria-label="A verse to carry with you" style={{ backgroundImage: `url(${photo('worship-together').wide})` }}>
        <div className="container verse-band-inner">
          <blockquote>
            <p>&ldquo;Come to Me, all who are weary and heavy-laden, and I will give you rest.&rdquo;</p>
            <cite>Matthew 11:28</cite>
          </blockquote>
        </div>
      </section>

      <section className="section-tight home-band">
        <div className="container two-col reverse-on-mobile">
          <div>
            <img src={hisKidsLogoSrc} alt="His Kids" className="kids-logo-small" loading="lazy" />
            <div className="section-label">His Kids</div>
            <h2>A safe, happy place for your kids to meet Jesus.</h2>
            <p>
              From the nursery play mat to the craft table, our kids learn Bible stories, sing,
              play, and find out just how much God loves them.
            </p>
            <Link to="/kids" className="button button-secondary">
              Meet His Kids <ChevronRight size={16} />
            </Link>
          </div>
          <Photo name="his-kids-you-belong-here" className="two-col-photo" />
        </div>
      </section>

      <section className="section-tight">
        <div className="container stack-lg">
          <div>
            <div className="section-label">Loving our neighbors</div>
            <h2 style={{ margin: 0 }}>Church doesn't stop at the door.</h2>
            <p className="section-sub">
              Like this summer's Back to School outreach, where we prayed with families and
              helped send kids back with notebooks and supplies, and this Christmas, when we
              filled carts with gifts for kids in foster care.
            </p>
          </div>
          <div className="photo-strip">
            <Photo name="back-to-school-prayer-circle" sizes="(max-width: 600px) 50vw, 360px" />
            <Photo name="back-to-school-notebooks" sizes="(max-width: 600px) 50vw, 360px" />
            <Photo name="foster-care-checkout" sizes="(max-width: 600px) 50vw, 360px" />
          </div>
          <div className="hero-actions" style={{ marginTop: 0 }}>
            <Link to="/serve" className="button button-primary">
              Serve with us <ChevronRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <hr className="divider" />

      <PhotoStrip />

      <section className="section home-dark">
        <div className="container stack-lg">
          <div className="events-heading-row">
            <div>
              <div className="section-label">Sermons</div>
              <h2 style={{ margin: 0 }}>Watch this week's message</h2>
            </div>
            <div className="hero-actions" style={{ marginTop: 0 }}>
              <a className="button button-secondary" href={LIVESTREAM_URL} target="_blank" rel="noopener noreferrer">
                <Radio size={15} /> Watch live
              </a>
              <Link to="/sermons" className="button button-secondary">All sermons</Link>
            </div>
          </div>
          {latest && <FeaturedSermon sermon={latest} />}
          {recent.length > 0 && (
            <div className="events-grid">
              {recent.slice(0, 3).map((sermon) => (
                <SermonCard key={sermon.id || sermon.title} sermon={sermon} />
              ))}
            </div>
          )}
          <SermonClips />
          <SheetStatusNote status={sermonsStatus} emptyLabel="Check back soon for the latest message." />
        </div>
      </section>

      <section className="section-tight">
        <div className="container stack-lg">
          <div className="events-heading-row">
            <div>
              <div className="section-label">Announcements</div>
              <h2 style={{ margin: 0 }}>Latest announcements</h2>
            </div>
            <Link to="/announcements" className="button button-secondary">See all</Link>
          </div>

          <div className="events-grid">
            {announcements.slice(0, 3).map((item) => (
              <ShellCard key={item.id || item.title} className="event-card">
                <div className="event-time-pill">{item.date || 'Update'}</div>
                <h3>{item.title}</h3>
                <p>{item.text || 'More details coming soon.'}</p>
              </ShellCard>
            ))}
          </div>
          <SheetStatusNote status={announcementsStatus} emptyLabel="Check back soon for updates." />
        </div>
      </section>

      <section className="section-tight">
        <div className="container">
          <ShellCard className="cta-card know-cta">
            <div>
              <div className="section-label">Looking for hope?</div>
              <h3>Find out who Jesus is and what He's done for you.</h3>
              <p>No pressure and no strings. Just the good news, straight from the Bible.</p>
            </div>
            <Link to="/know-jesus" className="button button-primary">
              Know Jesus <ChevronRight size={16} />
            </Link>
          </ShellCard>
          <ShellCard className="cta-card know-cta" style={{ marginTop: 16 }}>
            <div>
              <div className="section-label">Grow in God's Word</div>
              <h3>Want to understand the Bible better?</h3>
              <p>A simple way to study, what the Greek and Hebrew really say, and common misconceptions to watch for.</p>
            </div>
            <Link to="/study" className="button button-secondary">
              Study the Bible <ChevronRight size={16} />
            </Link>
          </ShellCard>
        </div>
      </section>

      <section id="giving" className="section section-giving">
        <div className="container giving-grid">
          <div>
            <div className="section-label" style={{ color: '#E7C98A' }}>
              <HandHeart size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              Support the mission
            </div>
            <h2>Partner with what God is building through His Place.</h2>
            <p>
              Your generosity helps support ministry, outreach, discipleship, prayer, and
              the practical needs of building a healthy local church.
            </p>
          </div>
          <ShellCard className="giving-card">
            <h3>Online giving</h3>
            <p>Give securely through Church Center Giving to support the mission and ministry of His Place.</p>
            <a className="button button-primary full-width" href={GIVING_URL} target="_blank" rel="noreferrer">
              Give Now
            </a>
          </ShellCard>
        </div>
      </section>
    </>
  )
}

// One honest page for people searching "church near me" from the towns around us.
// Directions buttons open Google Maps from each town; no made-up drive times.
const NEARBY_TOWNS = ['Amelia', 'Beechmont', 'Cherry Grove', 'Bethel']
function ChurchNearPage() {
  useDocumentHead({
    title: 'A Church Near You in Amelia, Beechmont, Cherry Grove and Bethel',
    description: 'Looking for a church near Amelia, Beechmont, Cherry Grove, Bethel, or along State Route 125? His Place Community Church meets Sundays at 11:00 AM. Come as you are.',
  })
  const fromTown = (t) => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(`${t}, Ohio`)}&destination=${encodeURIComponent(CHURCH_ADDRESS)}`
  return (
    <section className="section page-section">
      <div className="container stack-lg">
        <div className="section-intro">
          <div className="section-label">A church near you</div>
          <h1>A church home for Amelia, Beechmont, Cherry Grove, Bethel, and the State Route 125 area.</h1>
          <p>
            His Place Community Church is a Bible based, Jesus following church on the east side of
            Cincinnati. We meet every Sunday at 11:00 AM at {CHURCH_ADDRESS}. Come as you are.
          </p>
        </div>
        <div className="near-grid">
          {NEARBY_TOWNS.map((t) => (
            <a key={t} className="near-town" href={fromTown(t)} target="_blank" rel="noopener noreferrer">
              <MapPin size={18} aria-hidden="true" />
              <span><strong>Coming from {t}?</strong><span className="near-sub">Get directions</span></span>
              <ChevronRight size={16} aria-hidden="true" />
            </a>
          ))}
        </div>
        <div className="two-col">
          <ShellCard>
            <h3>What a Sunday is like</h3>
            <p>Worship, prayer, and a message taught straight from the Bible. Parking is on-site, and a greeter will be near the entrance to help you find your way in.</p>
            <p><Link to="/visit">Plan your visit</Link></p>
          </ShellCard>
          <ShellCard>
            <h3>Bringing kids?</h3>
            <p>His Kids is a safe, happy place for your kids to meet Jesus while you worship.</p>
            <p><Link to="/kids">Learn about His Kids</Link></p>
          </ShellCard>
        </div>
        <p>Can't make it in person? We stream every Sunday at 11:00 AM on <a href={LIVESTREAM_URL} target="_blank" rel="noopener noreferrer">our Facebook page</a>, and every message goes up on <Link to="/sermons">our sermons page</Link>.</p>
      </div>
    </section>
  )
}

function VisitPage() {
  useDocumentHead({
    title: 'Plan Your Visit',
    description:
      'Planning your first visit to His Place Community Church? Here is what to expect, service times, parking, and answers to common questions.',
  })

  return (
    <>
      <section className="hero-photo" style={{ backgroundImage: `url(${photo('porch-welcome').wide})`, minHeight: 360 }}>
        <div className="hero-photo-inner container">
          <div className="hero-eyebrow">Plan your visit</div>
          <h1>We would love to meet you this Sunday.</h1>
          <div className="hero-actions">
            <a className="button button-primary" href="#coming">
              Let us know you're coming <ChevronRight size={16} />
            </a>
            <button type="button" className="button button-light" onClick={addSundayToCalendar}>
              <CalendarPlus size={16} /> Add Sundays to my calendar
            </button>
          </div>
        </div>
      </section>

      <section className="fact-strip">
        <div className="container fact-strip-inner">
          <div className="fact-item"><MapPin className="fact-icon" size={20} aria-hidden="true" /><div><div className="fact-label">Address</div><div className="fact-value">{CHURCH_ADDRESS}</div></div></div>
          <div className="fact-item"><Clock className="fact-icon" size={20} aria-hidden="true" /><div><div className="fact-label">Service time</div><div className="fact-value">{SUNDAY_SERVICE_TIME}</div></div></div>
          <div className="fact-item"><Smile className="fact-icon" size={20} aria-hidden="true" /><div><div className="fact-label">Dress code</div><div className="fact-value">Come as you are</div></div></div>
        </div>
      </section>

      <section className="section">
        <div className="container stack-lg">
          <div>
            <div className="section-label">Common questions</div>
            <h2>What to expect</h2>
          </div>
          <div className="faq-list">
            {visitFaqs.map((item) => (
              <div className="faq-row" key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            ))}
          </div>

          <div className="two-col visit-map-row">
            <div className="map-frame">
              <iframe
                title="Map to His Place Community Church"
                src={`https://maps.google.com/maps?q=${encodeURIComponent(CHURCH_ADDRESS)}&z=15&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
            <div>
              <div className="section-label">Finding us</div>
              <h2>{CHURCH_ADDRESS}</h2>
              <p>
                Parking is on-site, and a greeter will be near the entrance to help you find
                your way in.
              </p>
              <div className="hero-actions">
                <a className="button button-primary" href={directionsUrl} target="_blank" rel="noreferrer">
                  Get Directions <ChevronRight size={16} />
                </a>
                <a className="button button-secondary" href={mailto('Question about visiting His Place')}>
                  Have a question? Email us
                </a>
                {CHURCH_PHONE && (
                  <a className="button button-secondary" href={telHref(CHURCH_PHONE)}>
                    Call {CHURCH_PHONE}
                  </a>
                )}
                {CHURCH_PHONE && (
                  <a className="button button-secondary" href={smsHref(CHURCH_PHONE)}>
                    <MessageSquare size={15} /> Text us
                  </a>
                )}
                <a className="button button-secondary" href={GOOGLE_PROFILE_URL} target="_blank" rel="noopener noreferrer">
                  <Star size={15} /> See us on Google
                </a>
                {GOOGLE_REVIEW_URL && (
                  <a className="button button-secondary" href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer">
                    Leave us a review
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="coming" className="section section-alt">
        <div className="container prayer-grid">
          <div className="stack-lg">
            <div className="section-intro" style={{ marginBottom: 0 }}>
              <div className="section-label">Let us know you're coming</div>
              <h2>We'll be watching for you.</h2>
              <p>
                Walking into a new church can feel like a lot. Tell us when you're planning to
                come and we'll have someone ready to say hello, save you a seat, and help your
                kids get settled.
              </p>
            </div>
            <Photo name="welcome-hug" className="prayer-photo" />
          </div>
          <PlanVisitForm />
        </div>
      </section>
    </>
  )
}

function PlanVisitForm() {
  const [state, setState] = useState({ sending: false, done: false, error: '' })
  const sunday = nextSunday()
  const sundays = [0, 1, 2, 3].map((w) => {
    const d = new Date(sunday)
    d.setDate(d.getDate() + w * 7)
    return { iso: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, label: d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) }
  })

  const handleSubmit = async (event) => {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    const v = (k) => (f.get(k) || '').toString().trim()
    if (v('name').length < 2) return setState({ sending: false, done: false, error: 'Please tell us your name.' })
    if (!v('email') && !v('phone')) return setState({ sending: false, done: false, error: 'Please give us an email or a phone number so we can say hello.' })
    if (v('email') && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))) return setState({ sending: false, done: false, error: 'Please check your email address. It should look like name@example.com.' })
    if (v('website')) return setState({ sending: false, done: true, error: '' }) // a hidden field only automated spam fills in
    const visit = {
      full_name: v('name'), email: v('email'), phone: v('phone'), visit_date: v('when') || null,
      adults: Math.min(20, Math.max(1, Number(v('adults')) || 1)), kids: v('kids'), notes: v('notes'),
    }
    const url = PUBLIC_API, key = PUBLIC_KEY
    setState({ sending: true, done: false, error: '' })
    try {
      if (!url || !key) throw new Error('not set up')
      const r = await fetch(`${url}/rest/v1/visitors`, {
        method: 'POST',
        headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(visit),
      })
      if (!r.ok) throw new Error(String(r.status))
      fetch('/api/notify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'visitor' }) }).catch(() => {})
      setState({ sending: false, done: true, error: '' })
    } catch {
      // If saving didn't work, fall back to an email with the answers filled in.
      openEmail(`Planning a visit: ${visit.full_name}`, [
        `Name: ${visit.full_name}`, `Email: ${visit.email || 'Not given'}`, `Phone: ${visit.phone || 'Not given'}`,
        `Planning to come: ${sundays.find((x) => x.iso === visit.visit_date)?.label || 'Not sure yet'}`,
        `Adults: ${visit.adults}`, `Kids and ages: ${visit.kids || 'None'}`, '', 'Anything we should know:', visit.notes || 'Nothing else',
      ])
      setState({ sending: false, done: false, error: `We couldn't send that just now, so your email app should open with your answers filled in. If nothing happens, email ${CONTACT_EMAIL}${CHURCH_PHONE ? ` or call ${CHURCH_PHONE}` : ''}.` })
    }
  }

  if (state.done) {
    return (
      <ShellCard className="prayer-form-card">
        <div role="status">
          <h2>We can't wait to meet you!</h2>
          <p>Thanks for letting us know. Someone from His Place will reach out before Sunday to say hello and answer any questions.</p>
          <p>We meet {SUNDAY_SERVICE_TIME} at {CHURCH_ADDRESS}. Come as you are.</p>
          <div className="hero-actions">
            <button type="button" className="button button-secondary" onClick={addSundayToCalendar}><CalendarPlus size={16} /> Add Sundays to my calendar</button>
            <a className="button button-secondary" href={directionsUrl} target="_blank" rel="noreferrer">Get Directions</a>
          </div>
        </div>
      </ShellCard>
    )
  }

  return (
    <ShellCard className="prayer-form-card">
      <h2>Plan your visit</h2>
      <p>Tell us a little about you, and we'll be ready to welcome you.</p>
      <form className="prayer-form" onSubmit={handleSubmit} noValidate>
        <div className="form-row">
          <div className="form-field">
            <label htmlFor="visit-name">Your name</label>
            <input id="visit-name" name="name" type="text" autoComplete="name" maxLength={120} required />
          </div>
          <div className="form-field">
            <label htmlFor="visit-email">Email</label>
            <input id="visit-email" name="email" type="email" autoComplete="email" maxLength={200} />
          </div>
        </div>
        <div className="form-row">
          <div className="form-field">
            <label htmlFor="visit-phone">Phone</label>
            <input id="visit-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} />
            <small>Email or phone, whichever you prefer.</small>
          </div>
          <div className="form-field">
            <label htmlFor="visit-when">Which Sunday?</label>
            <select id="visit-when" name="when" defaultValue={sundays[0].iso}>
              {sundays.map((s) => <option key={s.iso} value={s.iso}>{s.label}</option>)}
              <option value="">Not sure yet</option>
            </select>
          </div>
        </div>
        <div className="form-row">
          <div className="form-field">
            <label htmlFor="visit-adults">How many adults?</label>
            <input id="visit-adults" name="adults" type="number" min="1" max="20" defaultValue="1" />
          </div>
          <div className="form-field">
            <label htmlFor="visit-kids">Kids and their ages</label>
            <input id="visit-kids" name="kids" type="text" maxLength={200} placeholder="For example: 2, ages 4 and 7" />
          </div>
        </div>
        <div className="form-field">
          <label htmlFor="visit-notes">Anything we should know? (optional)</label>
          <textarea id="visit-notes" name="notes" rows="3" maxLength={1000} placeholder="Accessibility needs, questions, anything at all" />
        </div>
        <div className="join-hp" aria-hidden="true">
          <label htmlFor="visit-website">Leave this empty</label>
          <input id="visit-website" name="website" tabIndex={-1} autoComplete="off" />
        </div>
        {state.error && <p className="join-error" role="alert">{state.error}</p>}
        <button type="submit" className="button button-primary full-width" disabled={state.sending}>
          <Send size={15} /> {state.sending ? 'Sending...' : "Let us know you're coming"}
        </button>
      </form>
    </ShellCard>
  )
}

// Our story in six short chapters, told with real photos from Sundays and outreach.
const STORY = [
  { title: 'We worship', text: "Sunday mornings start with worship. Hands raised or hands in pockets, everyone's welcome to sing.", photos: ['worship-hands-toward-heaven', 'worship-room-hands-raised', 'worship-how-great-thou-art', 'worship-arm-lifted-high'] },
  { title: 'We open the Bible', text: "Every message is taught straight from Scripture. Lately that's meant walking through the Sermon on the Mount, sometimes right down to the original Greek.", photos: ['sermon-on-the-mount', 'teaching-the-beatitudes', 'word-study'] },
  { title: 'We pray for one another', text: "Nobody here has to carry their burdens alone. You'll see people sit down beside someone, put a hand on a shoulder, and pray.", photos: ['praying-for-one-another', 'worship-shoulder-to-shoulder'] },
  { title: 'We make room for kids', text: 'His Kids is a safe, happy place where kids learn about Jesus, make crafts, and make friends.', photos: ['his-kids-i-love-god', 'his-kids-say-hi', 'his-kids-and-leaders'] },
  { title: 'We serve our neighbors', text: 'Faith shows up in what we do. This Christmas we filled carts with gifts for kids in foster care.', photos: ['foster-care-team', 'foster-care-checkout', 'foster-care-overflowing-cart', 'foster-care-gifts-gathered'] },
  { title: 'We do life together', text: "Church is more than an hour on Sunday. We gather around tables, laugh together at the Christmas party, serve behind the scenes, and walk through life as a family.", photos: ['christmas-party-plate-game', 'christmas-party-plate-on-head', 'christmas-party-long-table', 'around-the-table'] },
]
function OurStory() {
  return (
    <div className="story">
      <div className="section-intro">
        <div className="section-label">Our story in pictures</div>
        <h2>This is His Place.</h2>
      </div>
      {STORY.map((ch, i) => (
        <div className={`story-row${i % 2 ? ' flip' : ''}`} key={ch.title}>
          <div className="story-text">
            <span className="story-num">{String(i + 1).padStart(2, '0')}</span>
            <h3>{ch.title}</h3>
            <p>{ch.text}</p>
          </div>
          <div className={`story-photos n${ch.photos.length}`}>
            {ch.photos.map((name) => <Photo key={name} name={name} sizes="(max-width: 800px) 50vw, 360px" />)}
          </div>
        </div>
      ))}
    </div>
  )
}

function AboutPage() {
  useDocumentHead({
    title: 'About Us',
    description: 'Meet Pastor Dave Evans and learn about the mission, vision, and culture of His Place Community Church.',
  })

  return (
    <section className="section page-section">
      <div className="container stack-lg">
        <div className="section-intro">
          <div className="section-label">About His Place Community Church</div>
          <h1>A church family built on truth, grace, and the presence of Jesus.</h1>
          <p>
            His Place Community Church exists to help people know Jesus, understand the
            Bible, grow in their faith, and experience real Christian community.
          </p>
        </div>

        <div className="two-col">
          <Photo name="pastor-family" className="two-col-photo" />
          <div>
            <div className="section-label">Meet the Pastor</div>
            <h2>Pastor Dave Evans</h2>
            <div className="stack-md">
              <p>Pastor Dave Evans is passionate about helping people encounter Jesus in a real way and grow deeper in their understanding of God's Word.</p>
              <p>His vision for His Place Community Church is simple: to build a Christ centered church family where truth is taught clearly, grace is extended freely, and people are encouraged to follow Jesus wholeheartedly.</p>
              <p>Dave cares deeply about reaching people who may feel overlooked, worn down, or spiritually hungry. His heart is for people to find hope, healing, purpose, and a genuine sense of belonging.</p>
            </div>
          </div>
        </div>

        <div className="two-col">
          <div>
            <div className="section-label">Sunday mornings</div>
            <h2>Teaching that's clear, practical, and rooted in Scripture.</h2>
            <p>
              Every message opens the Bible and brings it home to everyday life, often through
              series like <em>Upside Down Kingdom</em>, a walk through the Beatitudes. Each
              Sunday ends with a moment to respond, so you can take the Word home with you.
            </p>
            <Link to="/sermons" className="button button-secondary">
              Watch recent sermons <ChevronRight size={16} />
            </Link>
          </div>
          <Photo name="moment-to-respond" className="two-col-photo" />
        </div>

        <div className="three-up-grid">
          {[
            ['Our Mission', 'To point people to Jesus, teach the Bible faithfully, and build a loving church family that reflects the heart of God.'],
            ['Our Vision', 'To be a healthy, growing community church where lives are transformed through the gospel and the power of the Holy Spirit.'],
            ['Our Culture', 'Warm, prayerful, biblical, welcoming, and centered on authentic relationships rather than performance.'],
          ].map(([title, text]) => (
            <ShellCard key={title}><h3>{title}</h3><p>{text}</p></ShellCard>
          ))}
        </div>
        <OurStory />

        <ShellCard className="cta-card">
          <div>
            <h3>What we believe</h3>
            <p>We are a non denominational, Bible based, Jesus following church. Read our full statement of faith.</p>
          </div>
          <Link to="/faith" className="button button-primary">
            Statement of Faith <ChevronRight size={16} />
          </Link>
        </ShellCard>
      </div>
    </section>
  )
}

function FaithPage() {
  useDocumentHead({
    title: 'Statement of Faith',
    description: 'What His Place Community Church believes about the Bible, God, Jesus Christ, salvation, the Holy Spirit, the church, and eternity.',
  })

  return (
    <section className="section page-section">
      <div className="container stack-lg">
        <div className="section-intro">
          <div className="section-label">Statement of Faith</div>
          <h1>What we believe</h1>
          <p>His Place Community Church is a non denominational, Bible based, Jesus following church.</p>
        </div>

        <h2 className="sr-only">Our beliefs</h2>
        <div className="faith-grid">
          {faithItems.map((item) => (
            <ShellCard key={item.title}>
              <div className="faith-title-row">
                <div className="icon-badge"><Cross size={16} className="icon-red" /></div>
                <h3>{item.title}</h3>
              </div>
              <p>{item.text}</p>
            </ShellCard>
          ))}
        </div>

        <ShellCard className="cta-card">
          <div>
            <h3>What does this mean for me?</h3>
            <p>See how you can be forgiven, made new, and know God personally through Jesus.</p>
          </div>
          <Link to="/know-jesus" className="button button-primary">
            Know Jesus <ChevronRight size={16} />
          </Link>
        </ShellCard>
      </div>
    </section>
  )
}

function GroupsPage() {
  useDocumentHead({
    title: 'Groups & Events',
    description: "Men's breakfast and Bible study, women's book and Bible study, Life Groups, the Prayer Team, and upcoming events at His Place Community Church.",
  })

  const { data: events, status } = useEvents()
  const mensNext = nextMensBreakfast()
  const mensNextLabel = mensNext.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  const mensEvent = {
    id: 'mens-breakfast',
    title: "Men's Breakfast and Bible Study",
    start: `${mensNext.getMonth() + 1}/${mensNext.getDate()}/${mensNext.getFullYear()} 9:30 AM`,
    location: CHURCH_ADDRESS,
    description: "Breakfast and Bible study for the men of His Place. Last Saturday of the month at 9:30 AM.",
  }
  const womensNext = nextWomensStudy()
  const womensNextLabel = womensNext.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  const womensEvent = {
    id: 'womens-study',
    title: "Women's Book and Bible Study",
    start: `${womensNext.getMonth() + 1}/${womensNext.getDate()}/${womensNext.getFullYear()} 6:30 PM`,
    location: CHURCH_ADDRESS,
    description: "Book and Bible study for the women of His Place. Every other Wednesday at 6:30 PM.",
  }

  const groups = [
    { icon: Users, title: 'Life Groups', text: "Small groups where people can grow in faith, build friendships, and walk through life together around God's Word." },
    { icon: BookOpen, title: 'Bible Study', text: 'A deeper look at Scripture with discussion, encouragement, and prayer that helps you apply it to everyday life.' },
    { icon: Heart, title: 'Prayer Team', text: 'A place for people who want to stand in the gap for others and believe God for breakthrough, comfort, and hope.' },
  ]

  return (
    <section className="section page-section">
      <div className="container stack-lg">
        <div className="section-intro">
          <div className="section-label">Groups and Events</div>
          <h1>Grow together in community</h1>
          <p>
            We believe life change happens not only in worship gatherings, but also in
            smaller spaces where people can learn, pray, share, and support one another.
          </p>
        </div>

        <div className="ministry-grid">
          <ShellCard className="ministry-card">
            <img src={mensLogoSrc} alt="His Place Community Church Men's Ministry logo" className="ministry-logo" loading="lazy" />
            <div className="section-label">Men's Ministry</div>
            <h2>Men's Breakfast and Bible Study</h2>
            <div className="ministry-when">
              <span><CalendarDays size={15} /> Last Saturday of every month</span>
              <span><Clock size={15} /> 9:30 AM</span>
            </div>
            <p>
              Good food, honest conversation, and time in God's Word with other men who want
              to grow in their faith. We meet every month except December, when we take a break for Christmas.
            </p>
            <p className="ministry-next">Next gathering: <strong>{mensNextLabel}</strong></p>
            <AddToCalendar event={mensEvent} />
            <a className="group-link" href={mailto("I'm interested in Men's Breakfast")}>
              Ask about men's breakfast <ChevronRight size={14} />
            </a>
          </ShellCard>

          <ShellCard className="ministry-card">
            <img src={womensLogoSrc} alt="His Place Community Church Women's Ministry logo" className="ministry-logo" loading="lazy" />
            <div className="section-label">Women's Ministry</div>
            <h2>Women's Book and Bible Study</h2>
            <p className="ministry-tagline">Real women. Real faith. Together.</p>
            <div className="ministry-when">
              <span><CalendarDays size={15} /> Every other Wednesday</span>
              <span><Clock size={15} /> 6:30 PM</span>
            </div>
            <p>
              Women gathering to read, study the Bible, and encourage one another. Whether
              you've been coming for years or you're brand new, there's a seat for you.
            </p>
            <p className="ministry-next">Next gathering: <strong>{womensNextLabel}</strong></p>
            <AddToCalendar event={womensEvent} />
            <a className="group-link" href={mailto("I'm interested in the Women's Study")}>
              Ask about the women's study <ChevronRight size={14} />
            </a>
          </ShellCard>
        </div>

        <ShellCard className="cta-card kids-link-card">
          <div className="kids-link-inner">
            <img src={hisKidsLogoSrc} alt="" className="kids-link-logo" loading="lazy" />
            <div>
              <h3>Looking for kids ministry?</h3>
              <p>His Kids has its own page now, with everything parents want to know.</p>
            </div>
          </div>
          <Link to="/kids" className="button button-secondary">
            Visit His Kids <ChevronRight size={16} />
          </Link>
        </ShellCard>

        <div className="three-up-grid">
          {groups.map(({ icon: Icon, title, text }) => (
            <ShellCard key={title} className="group-card">
              <Icon size={22} className="icon-red" />
              <h3>{title}</h3>
              <p>{text}</p>
              <a className="group-link" href={mailto(`I'm interested in ${title}`)}>
                Get connected <ChevronRight size={14} />
              </a>
            </ShellCard>
          ))}
        </div>

        <div className="stack-md">
          <h2 style={{ margin: 0 }}>Upcoming Events</h2>
          <div className="events-grid">
            {events.map((event) => (
              <ShellCard key={event.id || event.title} className="event-card">
                <div className="event-time-pill"><CalendarDays size={13} /> {event.time || 'See details'}</div>
                <div className="event-location">{event.location || CHURCH_ADDRESS}</div>
                <h3>{event.title}</h3>
                <p>{event.description || 'More details coming soon.'}</p>
                <AddToCalendar event={event} />
              </ShellCard>
            ))}
          </div>
          <SheetStatusNote status={status} emptyLabel="Check back soon for upcoming events." />
        </div>

        <ShellCard className="cta-card">
          <div>
            <h3>Studying on your own?</h3>
            <p>Learn a simple way to study any passage, plus how to dig into the Greek and Hebrew.</p>
          </div>
          <Link to="/study" className="button button-secondary">
            How to study the Bible <ChevronRight size={16} />
          </Link>
        </ShellCard>

        <ShellCard className="cta-card">
          <div>
            <h3>Want to serve?</h3>
            <p>Greeting, His Kids, worship, tech, hospitality, outreach. There's a place for you on the team.</p>
          </div>
          <Link to="/serve" className="button button-primary">
            Serve with us <ChevronRight size={16} />
          </Link>
        </ShellCard>
      </div>
    </section>
  )
}

function KidsPage() {
  useDocumentHead({
    title: 'His Kids',
    description:
      'His Kids is the children\'s ministry of His Place Community Church. A safe, fun place for kids to learn about Jesus every Sunday at 11:00 AM.',
  })

  const kidsFaqs = [
    { title: 'Can my kids stay with me in the service?', text: 'Of course. Kids are always welcome in the main service. Whatever helps your family feel at home is what we want.' },
    { title: 'What will my kids do in His Kids?', text: 'Bible stories, worship, crafts, and plenty of play, all geared for their age. The little ones have a nursery space with toys and play mats.' },
    { title: 'What should I do on our first Sunday?', text: 'Let us know you\'re coming and we\'ll have someone ready to meet you, show you the kids area, and answer your questions.' },
    { title: 'Who do I talk to with questions?', text: `Email us at ${CONTACT_EMAIL}${CHURCH_PHONE ? ` or call ${CHURCH_PHONE}` : ''}. No question is too small when it comes to your kids.` },
  ]

  return (
    <>
      <section className="section page-section">
        <div className="container stack-lg">
          <div className="two-col">
            <div>
              <img src={hisKidsLogoSrc} alt="His Kids ministry logo" className="kids-logo" />
              <div className="section-label">His Kids</div>
              <h1>Loved. Known. Made for more.</h1>
              <p>
                His Kids is where the youngest members of our church family learn who Jesus is
                and how much He loves them. Every Sunday at 11:00 AM, kids get a safe, joyful place
                to hear Bible stories, sing, create, and make friends.
              </p>
              <div className="hero-actions">
                <Link to="/visit#coming" className="button button-primary">
                  Let us know you're coming <ChevronRight size={16} />
                </Link>
                <a className="button button-secondary" href={mailto('His Kids question')}>
                  <Mail size={15} /> Ask a question
                </a>
              </div>
            </div>
            <Photo name="his-kids-you-belong-here" className="two-col-photo" />
          </div>

          <h2 className="sr-only">What kids experience</h2>
          <div className="three-up-grid">
            <ShellCard className="group-card">
              <Smile size={22} className="icon-red" />
              <h3>Little ones</h3>
              <p>Babies and toddlers get a cozy nursery space with toys, blocks, and play mats, cared for by people who love them.</p>
            </ShellCard>
            <ShellCard className="group-card">
              <BookOpen size={22} className="icon-red" />
              <h3>Bigger kids</h3>
              <p>Bible stories, crafts, and activities that bring God's Word to life, like learning the fruit of the Spirit from Galatians 5.</p>
            </ShellCard>
            <ShellCard className="group-card">
              <Shield size={22} className="icon-red" />
              <h3>Safe and cared for</h3>
              <p>Your kids matter to us. If you ever have a question about how we care for them, just ask. We're happy to walk you through it.</p>
            </ShellCard>
          </div>

          <div className="kids-gallery">
            <Photo name="toddlers-dancing" sizes="(max-width: 600px) 50vw, 360px" />
            <Photo name="kids-fruit-of-the-spirit-craft" sizes="(max-width: 600px) 50vw, 360px" />
            <Photo name="nursery-smiles" sizes="(max-width: 600px) 50vw, 360px" />
            <Photo name="kids-table-grins" sizes="(max-width: 600px) 50vw, 360px" />
            <Photo name="nursery-building-blocks" sizes="(max-width: 600px) 50vw, 360px" />
            <Photo name="nursery-play-time" sizes="(max-width: 600px) 50vw, 360px" />
          </div>

          <div className="stack-md">
            <div>
              <div className="section-label">For parents</div>
              <h2>Questions parents ask</h2>
            </div>
            <div className="faq-list">
              {kidsFaqs.map((item) => (
                <div className="faq-row" key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

const serveAreas = [
  { key: 'Greeting and welcome', text: 'Be the first smile people see on Sunday morning.' },
  { key: 'His Kids', text: 'Help kids and little ones learn about Jesus.' },
  { key: 'Worship and music', text: 'Sing or play as part of the worship team.' },
  { key: 'Tech and livestream', text: 'Run slides, sound, or the Sunday Facebook stream.' },
  { key: 'Hospitality and setup', text: 'Coffee, snacks, chairs, and getting the room ready.' },
  { key: 'Prayer team', text: 'Pray with people and for the needs shared with us.' },
  { key: 'Outreach events', text: 'Help with community events like Back to School.' },
]

function ServePage() {
  useDocumentHead({
    title: 'Serve With Us',
    description: 'Find your place on the team at His Place Community Church. Greeting, His Kids, worship, tech, hospitality, prayer, and outreach.',
  })
  const [state, setState] = useState({ sending: false, done: false, error: '' })

  // Saved to the portal so leaders see it and get an email, like prayer requests. If that fails,
  // fall back to opening an email with the answers filled in, so nothing is lost.
  const handleSubmit = async (event) => {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    const v = (k) => (f.get(k) || '').toString().trim()
    const picked = f.getAll('areas').map(String)
    if (v('name').length < 2) return setState({ sending: false, done: false, error: 'Please tell us your name.' })
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))) return setState({ sending: false, done: false, error: 'Please check your email address. It should look like name@example.com.' })
    if (v('website')) return setState({ sending: false, done: true, error: '' }) // a hidden field only automated spam fills in
    setState({ sending: true, done: false, error: '' })
    try {
      await insertRow('serve_interests', { full_name: v('name'), email: v('email'), phone: v('phone'), areas: picked, notes: v('notes') })
      notifyApi('serve')
      setState({ sending: false, done: true, error: '' })
    } catch {
      openEmail(`I'd like to serve: ${v('name')}`, [
        `Name: ${v('name')}`,
        `Email: ${v('email')}`,
        `Phone: ${v('phone') || 'Not given'}`,
        '',
        `Interested in: ${picked.length ? picked.join(', ') : 'Not sure yet, show me where I fit'}`,
        '',
        'A little about me:',
        v('notes') || 'Nothing else',
      ])
      setState({ sending: false, done: false, error: `We couldn't send that just now, so your email app should be opening with your answers filled in. If nothing happens, email ${CONTACT_EMAIL} directly.` })
    }
  }

  return (
    <section className="section page-section">
      <div className="container prayer-grid">
        <div className="stack-lg">
          <div className="section-intro" style={{ marginBottom: 0 }}>
            <div className="section-label">Serve with us</div>
            <h1>There's a place for you on the team.</h1>
            <p>
              Church is a family, and families pitch in. You don't need experience, just a
              willing heart. Pick anything that sounds like you and we'll reach out to help
              you get started.
            </p>
          </div>
          <div className="photo-strip two">
            <Photo name="running-the-slides" sizes="(max-width: 600px) 50vw, 360px" />
            <Photo name="worship-with-the-band" sizes="(max-width: 600px) 50vw, 360px" />
          </div>
        </div>

        <ShellCard className="prayer-form-card">
          <h2>I'd like to serve</h2>
          <p>Pick anything that sounds like you. A leader will reach out to help you get started.</p>
          {state.done ? (
            <div role="status"><h3>Thank you!</h3><p>We got it. Someone from the team will reach out soon to help you get started.</p></div>
          ) : (
          <form className="prayer-form" onSubmit={handleSubmit}>
            <fieldset className="serve-options">
              <legend>Where would you like to help?</legend>
              {serveAreas.map((a) => (
                <label key={a.key} className="serve-option">
                  <input type="checkbox" name="areas" value={a.key} />
                  <span><strong>{a.key}</strong><small>{a.text}</small></span>
                </label>
              ))}
            </fieldset>
            <div className="form-row">
              <div className="form-field">
                <label htmlFor="serve-name">Your name</label>
                <input id="serve-name" name="name" type="text" autoComplete="name" required />
              </div>
              <div className="form-field">
                <label htmlFor="serve-email">Email</label>
                <input id="serve-email" name="email" type="email" autoComplete="email" required />
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="serve-phone">Phone (optional)</label>
              <input id="serve-phone" name="phone" type="tel" autoComplete="tel" />
            </div>
            <div className="form-field">
              <label htmlFor="serve-notes">Tell us a little about yourself (optional)</label>
              <textarea id="serve-notes" name="notes" rows="3" />
            </div>
            <div className="join-hp" aria-hidden="true">
              <label htmlFor="serve-website">Leave this empty</label>
              <input id="serve-website" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <button type="submit" className="button button-primary full-width" disabled={state.sending}>
              <Send size={15} /> {state.sending ? 'Sending...' : 'Send'}
            </button>
            {state.error && <p className="join-error" role="alert">{state.error}</p>}
          </form>
          )}
        </ShellCard>
      </div>
    </section>
  )
}

function VerseBlock({ verse }) {
  return (
    <blockquote className="verse">
      <p>{verse.text}</p>
      <cite>{verse.ref} {BIBLE_LABEL}</cite>
    </blockquote>
  )
}

function KnowJesusPage() {
  useDocumentHead({
    title: 'Know Jesus',
    description:
      'The good news of Jesus Christ from the Bible. Learn how you can be forgiven, made new, and have eternal life through faith in Jesus.',
  })
  const k = knowJesus
  const [submitted, setSubmitted] = useState(false)
  const [kjError, setKjError] = useState('')
  const approved = useApproved()
  const afterDecision = useAfterDecision()
  const toc = [
    ['good-news', 'The good news'], ['pray', 'A prayer'], ['new-life', 'New life'],
    ['next-steps', 'Your next steps'], ['talk', "Not sure yet? Let's talk"],
  ]

  const handleSubmit = async (event) => {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    const v = (key) => (f.get(key) || '').toString().trim()
    const picked = f.getAll('about').map(String)
    // Once a pastor approves Next Steps, responses save straight to the portal and pastors are emailed.
    if (approved?.next_steps) {
      try {
        await insertRow('decisions', { full_name: v('name'), email: v('email'), phone: v('phone'), note: v('message'), about: picked })
        notifyApi('decision')
        if (picked.some((p) => /trust in Jesus|coming back/i.test(p))) return afterDecision()
        setSubmitted('saved')
        return
      } catch {
        setKjError("We couldn't send that just now, so your email app should open instead.")
      }
    }
    openEmail(`Know Jesus: ${v('name')}`, [
      `Name: ${v('name')}`,
      `Email: ${v('email')}`,
      `Phone: ${v('phone') || 'Not given'}`,
      '',
      `About: ${picked.length ? picked.join(', ') : 'Not selected'}`,
      '',
      'Message:',
      v('message') || 'No message',
    ])
    setSubmitted(true)
  }

  return (
    <>
      <JumpMenu items={toc} showAfter={450} />
      <section id="page-top" className="hero-photo know-hero" style={{ backgroundImage: `url(${photo('listening-together').wide})`, minHeight: 420 }}>
        <div className="hero-photo-inner container">
          <div className="hero-eyebrow">{k.title}</div>
          <h1>{k.headline}</h1>
          {k.intro.map((t) => <p className="hero-sub" key={t}>{t}</p>)}
        </div>
      </section>

      <section id="good-news" className="section">
        <div className="container know-steps">
          {k.steps.map((step, i) => (
            <article className="know-step" key={step.heading}>
              <div className="know-step-num" aria-hidden="true">{i + 1}</div>
              <div className="know-step-body">
                <h2>{step.heading}</h2>
                {step.body.map((t) => <p key={t}>{t}</p>)}
                <div className="verse-list">
                  {step.verses.map((verse) => <VerseBlock key={verse.ref} verse={verse} />)}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="pray" className="section section-alt">
        <div className="container know-narrow">
          <div className="section-label">Prayer</div>
          <h2>{k.prayer.heading}</h2>
          {k.prayer.body.map((t) => <p key={t}>{t}</p>)}
          <div className="prayer-text">{k.prayer.text}</div>
        </div>
      </section>

      <section id="new-life" className="section">
        <div className="container stack-lg">
          <div className="know-narrow">
            <div className="section-label">New life</div>
            <h2>{k.promises.heading}</h2>
            {k.promises.body.map((t) => <p key={t}>{t}</p>)}
          </div>
          <div className="promise-grid">
            {k.promises.items.map((item) => (
              <ShellCard key={item.title} className="promise-card">
                <h3>{item.title}</h3>
                <VerseBlock verse={item} />
              </ShellCard>
            ))}
          </div>

          <div className="know-narrow" id="next-steps">
            <div className="section-label">Growing in faith</div>
            <h2>{k.nextSteps.heading}</h2>
          </div>
          <div className="faq-list">
            {k.nextSteps.items.map((item) => (
              <div className="faq-row" key={item.title}>
                <h3>{item.title}</h3>
                <div>
                  <p>{item.text}</p>
                  {item.verse && <VerseBlock verse={item.verse} />}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="talk" className="section section-alt">
        <div className="container prayer-grid">
          <div className="stack-md">
            <div className="section-label">Let's talk</div>
            <h2>{k.notSure.heading}</h2>
            {k.notSure.body.map((t) => <p key={t}>{t}</p>)}
            <VerseBlock verse={k.notSure.verse} />
            {CHURCH_PHONE && (
              <p>
                Rather talk to a person? Call <a href={telHref(CHURCH_PHONE)}>{CHURCH_PHONE}</a>.
              </p>
            )}
          </div>

          <ShellCard className="prayer-form-card">
            <h2>We'd love to hear from you</h2>
            <p>{approved?.next_steps ? "It's private, and a pastor will reach out to you personally." : "This opens an email to us with your answers filled in. Just hit send. It's private, and we'll reach out personally."}</p>
            <form className="prayer-form" onSubmit={handleSubmit}>
              <fieldset className="serve-options">
                <legend>Check anything that fits</legend>
                {k.formOptions.map((opt) => (
                  <label key={opt} className="serve-option">
                    <input type="checkbox" name="about" value={opt} />
                    <span><strong>{opt}</strong></span>
                  </label>
                ))}
              </fieldset>
              <div className="form-row">
                <div className="form-field">
                  <label htmlFor="kj-name">Your name</label>
                  <input id="kj-name" name="name" type="text" autoComplete="name" required />
                </div>
                <div className="form-field">
                  <label htmlFor="kj-email">Email</label>
                  <input id="kj-email" name="email" type="email" autoComplete="email" required />
                </div>
              </div>
              <div className="form-field">
                <label htmlFor="kj-phone">Phone (optional)</label>
                <input id="kj-phone" name="phone" type="tel" autoComplete="tel" />
              </div>
              <div className="form-field">
                <label htmlFor="kj-message">Anything you'd like to share or ask? (optional)</label>
                <textarea id="kj-message" name="message" rows="4" />
              </div>
              <button type="submit" className="button button-primary full-width">
                <Send size={15} /> Send
              </button>
              {kjError && <p className="join-error" role="alert">{kjError}</p>}
              {submitted && (
                <p className="events-helper-text" role="status">
                  {submitted === 'saved' ? "Thank you! A pastor will reach out to you soon. We're so glad you wrote." : `Your email app should be opening now. If nothing happens, email ${CONTACT_EMAIL} directly.`}
                </p>
              )}
            </form>
          </ShellCard>
        </div>
        {(approved?.questions || approved?.words) && (
          <p className="container sk-also">
            {approved?.questions && <>Still have questions? <Link to="/questions">Read honest answers to hard questions</Link>. </>}
            {approved?.words && <>New to church words? <Link to="/words">See what they mean</Link>.</>}
          </p>
        )}
        <HopeSignup compact />
        <p className="container translation-note">{k.translationNote}</p>
      </section>
    </>
  )
}

function ResourcesPage() {
  useDocumentHead({
    title: 'Community Resources',
    description:
      'Food pantries, rent and utility help, clothing, health care, recovery, and crisis lines in and around Clermont County, Ohio.',
  })
  const location = useLocation()
  const initial = resourceCategories.some((c) => c.id === location.hash.slice(1)) ? location.hash.slice(1) : 'all'
  const [cat, setCat] = useState(initial)
  const [query, setQuery] = useState('')

  useEffect(() => {
    const h = location.hash.slice(1)
    if (resourceCategories.some((c) => c.id === h)) {
      setCat(h)
      setQuery('')
    }
  }, [location.hash])

  const q = query.trim().toLowerCase()
  const shown = resources.filter((r) => {
    if (cat !== 'all' && !r.cats.includes(cat)) return false
    if (!q) return true
    return [r.name, r.services, r.town, r.address].filter(Boolean).join(' ').toLowerCase().includes(q)
  })
  const crisis = resources.filter((r) => ['emergency', '988', 'crisis-hotline', '211'].includes(r.id))

  return (
    <section className="section page-section">
      <div className="container stack-lg">
        <div className="section-intro" style={{ marginBottom: 0 }}>
          <div className="section-label">Community resources</div>
          <h1>Help is closer than you think.</h1>
          <p>
            Whatever you're facing, you don't have to face it alone. Here are places in and
            around Clermont County that help with food, rent, utilities, clothing, health care,
            and more. And if you'd like someone to pray with you, <Link to="/prayer">we'd be honored to</Link>.
          </p>
        </div>

        <div className="crisis-box" role="note" aria-label="Crisis help">
          <h2>In crisis or in danger?</h2>
          <div className="crisis-lines">
            {crisis.map((r) => (
              <a key={r.id} className="crisis-line" href={`tel:${r.phones[0].number.replace(/[^\d]/g, '')}`}>
                <strong>{r.phones[0].number}</strong>
                <span>{r.name}</span>
              </a>
            ))}
          </div>
          <p>Being abused or unsafe at home? Call the YWCA hotline at <a href="tel:5138729259">513-872-9259</a> or call or text Women Helping Women at <a href="tel:5133815610">513-381-5610</a>, any time.</p>
        </div>

        <div className="resource-controls">
          <div className="resource-chips" role="group" aria-label="Filter by need">
            <button type="button" className={`chip${cat === 'all' ? ' active' : ''}`} aria-pressed={cat === 'all'} onClick={() => setCat('all')}>All</button>
            {resourceCategories.map((c) => (
              <button key={c.id} type="button" className={`chip${cat === c.id ? ' active' : ''}`} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
          <div className="form-field resource-search">
            <label htmlFor="resource-search">Search by name, town, or need</label>
            <input id="resource-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="For example: Amelia, diapers, rent" />
          </div>
        </div>

        <p className="resource-count" aria-live="polite">
          Showing {shown.length} {shown.length === 1 ? 'place' : 'places'}
          {cat !== 'all' ? ` for ${resourceCategories.find((c) => c.id === cat).label.toLowerCase()}` : ''}.
        </p>

        {shown.length > 0 ? (
          <div className="resource-grid">
            {shown.map((r) => <ResourceCard key={r.id} r={r} />)}
          </div>
        ) : (
          <ShellCard>
            <h3>Nothing matched that search.</h3>
            <p>Try a different word, or call <a href="tel:211">2-1-1</a> and a real person will help you find what you need.</p>
          </ShellCard>
        )}

        <div className="resource-note">
          <p>
            <strong>Please call before you go.</strong> Hours, rules, and programs change often.
            This list comes from Clermont County's official community resource list and was last
            checked {RESOURCES_CHECKED}. His Place isn't connected with these organizations, but we
            care about you and want you to get help.
          </p>
          <p>
            Know of a resource we should add, or found something out of date? <a href={mailto('Community resources update')}>Let us know</a>.
          </p>
        </div>
      </div>
    </section>
  )
}

function StudyVerse({ v }) {
  return (
    <blockquote className="verse">
      <p>{v.text}</p>
      <cite>{v.ref} {v.label || BIBLE_LABEL}</cite>
    </blockquote>
  )
}

function StudyPage() {
  useDocumentHead({
    title: 'How to Study the Bible',
    description:
      'A simple way to study the Bible: observe, interpret, apply. Why context matters, Greek and Hebrew word studies, how to use Blue Letter Bible, and common misconceptions.',
  })
  const s = study
  const toc = [
    ['method', 'A simple method'], ['context', 'Context'], ['words', 'Greek and Hebrew'], ['drift', 'Changing English'],
    ['blb', 'Blue Letter Bible'], ['misconceptions', 'Misconceptions'], ['faqs', 'FAQs'],
  ]
  return (
    <>
      <JumpMenu items={toc} showAfter={700} />
      <section id="page-top" className="section page-section">
        <div className="container stack-lg">
          <div className="section-intro" style={{ marginBottom: 0 }}>
            <div className="section-label">{s.title}</div>
            <h1>{s.headline}</h1>
            {s.intro.map((t) => <p key={t}>{t}</p>)}
            <p>New to the Bible? <Link to="/words">Church Words Decoded</Link> explains words like grace, gospel, and repent in plain language.</p>
          </div>
          <div className="verse-list study-intro-verses">
            {s.introVerses.map((v) => <StudyVerse key={v.ref} v={v} />)}
          </div>
          <nav className="study-toc" aria-label="On this page">
            {toc.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
          </nav>
        </div>
      </section>

      <section id="method" className="section section-alt">
        <div className="container stack-lg">
          <div className="know-narrow">
            <div className="section-label">Step by step</div>
            <h2>{s.method.heading}</h2>
            <p>{s.method.body}</p>
            <StudyVerse v={s.method.prayerVerse} />
          </div>
          <div className="study-steps">
            {s.method.steps.map((st, i) => (
              <ShellCard key={st.title} className="study-step">
                <div className="know-step-num" aria-hidden="true">{i + 1}</div>
                <h3>{st.title}</h3>
                <p>{st.text}</p>
              </ShellCard>
            ))}
          </div>
          <div className="know-narrow">
            <p>{s.method.closing}</p>
            <StudyVerse v={s.method.closingVerse} />
          </div>
        </div>
      </section>

      <section id="context" className="section">
        <div className="container stack-lg">
          <div className="know-narrow">
            <div className="section-label">Context</div>
            <h2>{s.context.heading}</h2>
            <p>{s.context.body}</p>
          </div>
          <div className="three-up-grid">
            {s.context.items.map((it) => <ShellCard key={it.title}><h3>{it.title}</h3><p>{it.text}</p></ShellCard>)}
          </div>
        </div>
      </section>

      <section id="words" className="section section-alt">
        <div className="container stack-lg">
          <div className="know-narrow">
            <div className="section-label">Original languages</div>
            <h2>{s.words.heading}</h2>
            <p>{s.words.body}</p>
          </div>
          <div className="word-grid">
            {s.words.items.map((w) => (
              <ShellCard key={w.word} className="word-card">
                <h3>{w.word}</h3>
                <div className="word-original">{w.original}</div>
                <p>{w.text}</p>
                {w.verses && w.verses.map((v) => <StudyVerse key={v.ref} v={v} />)}
              </ShellCard>
            ))}
          </div>
        </div>
      </section>

      <section id="drift" className="section">
        <div className="container stack-lg">
          <div className="know-narrow">
            <div className="section-label">Then and now</div>
            <h2>{s.drift.heading}</h2>
            <p>{s.drift.body}</p>
          </div>
          <div className="three-up-grid">
            {s.drift.items.map((it) => (
              <ShellCard key={it.word} className="word-card">
                <h3>"{it.word}"</h3>
                <p>{it.text}</p>
                <StudyVerse v={it.verse} />
              </ShellCard>
            ))}
          </div>
          <div className="know-narrow">
            <h3>{s.pitfalls.heading}</h3>
            <p>{s.pitfalls.body}</p>
          </div>
          <div className="three-up-grid">
            {s.pitfalls.items.map((it) => <ShellCard key={it.title}><h3>{it.title}</h3><p>{it.text}</p></ShellCard>)}
          </div>
        </div>
      </section>

      <section id="blb" className="section section-alt">
        <div className="container two-col study-blb">
          <div>
            <div className="section-label">A favorite free tool</div>
            <h2>{s.blb.heading}</h2>
            <p>{s.blb.body}</p>
            <a className="button button-primary" href={s.blb.url} target="_blank" rel="noopener noreferrer">
              Open Blue Letter Bible <ChevronRight size={16} />
            </a>
          </div>
          <ol className="blb-steps">
            {s.blb.steps.map((t) => <li key={t}>{t}</li>)}
          </ol>
        </div>
      </section>

      <section id="misconceptions" className="section">
        <div className="container stack-lg">
          <div className="know-narrow">
            <div className="section-label">Read it in context</div>
            <h2>{s.misconceptions.heading}</h2>
          </div>
          <div className="misconception-list">
            {s.misconceptions.items.map((m) => (
              <ShellCard key={m.claim} className="misconception">
                <div className="misconception-claim">You may have heard: <strong>{m.claim}</strong></div>
                <p>{m.truth}</p>
                {m.verses.map((v) => <StudyVerse key={v.ref} v={v} />)}
              </ShellCard>
            ))}
          </div>
        </div>
      </section>

      <section id="faqs" className="section section-alt">
        <div className="container stack-lg">
          <div className="know-narrow">
            <div className="section-label">FAQs</div>
            <h2>{s.faqs.heading}</h2>
          </div>
          <div className="faq-list">
            {s.faqs.items.map((f) => (
              <div className="faq-row" key={f.q}>
                <h3>{f.q}</h3>
                <div>
                  <p>{f.a}</p>
                  {f.verses && f.verses.map((v) => <StudyVerse key={v.ref} v={v} />)}
                </div>
              </div>
            ))}
          </div>
          <ShellCard className="cta-card">
            <div>
              <h3>{s.next.heading}</h3>
              <p>{s.next.body}</p>
            </div>
            <div className="hero-actions" style={{ marginTop: 0 }}>
              <Link to="/groups" className="button button-primary">See our groups <ChevronRight size={16} /></Link>
              <a className="button button-secondary" href={mailto('Bible study question')}>Ask a question</a>
            </div>
          </ShellCard>
          <p className="translation-note">{s.notice} King James Version quotations are public domain.</p>
        </div>
      </section>
    </>
  )
}

function AnnouncementsPage() {
  useDocumentHead({ title: 'Announcements', description: 'Stay up to date with the latest announcements from His Place Community Church.' })
  const { data: announcements, status } = useAnnouncements()

  return (
    <section className="section page-section">
      <div className="container stack-lg">
        <div className="section-intro">
          <div className="section-label">Announcements</div>
          <h1>Latest Announcements</h1>
        </div>
        <div className="events-grid">
          {announcements.map((item) => (
            <ShellCard key={item.id || item.title} className="event-card">
              <div className="event-time-pill">{item.date || 'Update'}</div>
              <h3>{item.title}</h3>
              <p>{item.text || 'More details coming soon.'}</p>
            </ShellCard>
          ))}
        </div>
        <SheetStatusNote status={status} emptyLabel="Check back soon for updates." />
      </div>
    </section>
  )
}

function SermonsPage() {
  useDocumentHead({ title: 'Sermons', description: 'Watch and revisit recent messages from Pastor Dave Evans and His Place Community Church.' })
  const { data: sermons, status } = useSermons()
  const [latest, ...rest] = sermons

  return (
    <section className="section page-section">
      <div className="container stack-lg">
        <div className="section-intro">
          <div className="section-label">Sermons</div>
          <h1>Messages from His Place</h1>
          <p>Missed a Sunday or want to hear it again? Watch the latest message below.</p>
        </div>
        <ShellCard className="cta-card live-card">
          <div>
            <h3><Radio size={18} className="icon-red" style={{ verticalAlign: '-3px', marginRight: 6 }} />Worship with us live</h3>
            <p>We stream every Sunday at 11:00 AM on our Facebook page. Join us from wherever you are.</p>
          </div>
          <a className="button button-primary" href={LIVESTREAM_URL} target="_blank" rel="noopener noreferrer">
            Watch live on Facebook
          </a>
        </ShellCard>
        <ShellCard className="cta-card">
          <div>
            <h3><Youtube size={18} className="icon-red" style={{ verticalAlign: '-3px', marginRight: 6 }} />Every message on YouTube</h3>
            <p>All of our sermons go up on YouTube. Subscribe and you'll know when a new one is posted.</p>
          </div>
          <a className="button button-secondary" href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer">
            Subscribe on YouTube
          </a>
        </ShellCard>
        {latest && <FeaturedSermon sermon={latest} />}
        <SermonClips />
        {rest.length > 0 && (
          <>
            <h2 style={{ margin: 0 }}>Recent messages</h2>
            <div className="events-grid">
              {rest.map((sermon) => (
                <SermonCard key={sermon.id || sermon.title} sermon={sermon} />
              ))}
            </div>
          </>
        )}
        <SheetStatusNote status={status} emptyLabel="Check back soon for the latest message." />
      </div>
    </section>
  )
}

// Photos leaders added in the portal and an admin approved (newest first).
const mapSitePhoto = (r) => {
  const url = `${PUBLIC_API}/storage/v1/object/public/site-photos/${r.path}`
  return { key: `site-${r.id}`, src: url, wide: url, width: r.width || undefined, height: r.height || undefined, alt: r.caption || 'Life at His Place' }
}
function useAllPhotos() {
  const extra = usePortalPublic('public_site_photos', mapSitePhoto)
  return useMemo(() => [...extra, ...photos], [extra])
}

function PhotosPage() {
  useDocumentHead({ title: 'Photos', description: 'Photos of worship, prayer, kids ministry, and life together at His Place Community Church.' })
  const [active, setActive] = useState(null)
  const photos = useAllPhotos()

  const close = useCallback(() => setActive(null), [])
  const step = useCallback(
    (dir) => setActive((i) => (i === null ? i : (i + dir + photos.length) % photos.length)),
    [photos.length]
  )

  useEffect(() => {
    if (active === null) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') close()
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [active, close, step])

  return (
    <section className="section page-section">
      <div className="container stack-lg">
        <div className="section-intro">
          <div className="section-label">Photos</div>
          <h1>Life at His Place</h1>
          <p>Worship, prayer, little ones, and a church family glad to be together.</p>
        </div>

        <div className="gallery-grid">
          {photos.map((p, i) => (
            <button key={p.key} className="gallery-item" onClick={() => setActive(i)} aria-label={`Open photo: ${p.alt}`}>
              <img src={p.src} srcSet={p.srcSet} sizes="(max-width: 700px) 50vw, 300px" width={p.width} height={p.height} alt={p.alt} loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      </div>

      {active !== null && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={photos[active].alt} onClick={close}>
          <button className="lightbox-btn lightbox-close" onClick={close} aria-label="Close photo"><X size={22} /></button>
          <button className="lightbox-btn lightbox-prev" onClick={(e) => { e.stopPropagation(); step(-1) }} aria-label="Previous photo"><ChevronLeft size={26} /></button>
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={photos[active].wide} alt={photos[active].alt} />
            <figcaption>{photos[active].alt}</figcaption>
          </figure>
          <button className="lightbox-btn lightbox-next" onClick={(e) => { e.stopPropagation(); step(1) }} aria-label="Next photo"><ChevronRight size={26} /></button>
        </div>
      )}
    </section>
  )
}

function PrayerPage() {
  useDocumentHead({
    title: 'Prayer Requests',
    description: 'Submit a prayer request to His Place Community Church. We believe prayer matters and would be honored to pray for you.',
  })

  return (
    <section className="section page-section">
      <div className="container prayer-grid">
        <div className="stack-lg">
          <div className="section-intro">
            <div className="section-label">Prayer</div>
            <h1>How can we pray for you?</h1>
            <p>
              We believe prayer matters. Whether you are walking through grief, uncertainty,
              illness, family struggles, or you simply need encouragement, we would be
              honored to pray for you.
            </p>
          </div>

          <div className="three-up-grid prayer-points-grid">
            {[
              'Prayer is welcomed for any need, big or small.',
              'Requests can be shared privately with the prayer team.',
              'We believe God hears, cares, and responds.',
              'You do not have to have it all together to ask for prayer.',
            ].map((item) => (
              <div className="card prayer-note-card" key={item}><p>{item}</p></div>
            ))}
          </div>

          <Photo name="praying-together" className="prayer-photo" />
        </div>

        <ShellCard className="prayer-form-card">
          <h2>Prayer Request Form</h2>
          <p>Real people from our church will pray for you by name. Share as much or as little as you like.</p>
          <PrayerRequestForm openEmail={openEmail} />
        </ShellCard>
      </div>
    </section>
  )
}

function NotFoundPage() {
  useDocumentHead({ title: 'Page Not Found' })
  // The server answers every address with the site, so tell search engines this one isn't a real page.
  useEffect(() => {
    const m = document.createElement('meta')
    m.name = 'robots'
    m.content = 'noindex'
    document.head.appendChild(m)
    return () => m.remove()
  }, [])
  return (
    <section className="section page-section">
      <div className="container section-intro">
        <div className="section-label">Page not found</div>
        <h1>We couldn't find that page.</h1>
        <p>It may have moved, but you are always welcome here.</p>
        <div className="hero-actions">
          <Link to="/" className="button button-primary">Go to the home page</Link>
          <Link to="/visit" className="button button-secondary">Plan your visit</Link>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <div className="footer-brand">
            <img src={logoHeaderSrc} alt="" className="footer-logo" width="56" height="56" loading="lazy" />
            <div>
              <div className="footer-title">His Place Community Church</div>
              <div className="footer-subtitle">A place to belong, believe, and grow.</div>
            </div>
          </div>
          <p className="footer-copy">
            Building a Christ centered community of worship, discipleship, prayer, and love
            in the Amelia and Beechmont area.
          </p>
        </div>
        <div>
          <div className="footer-heading">Explore</div>
          <div className="footer-links">
            {footerItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className="footer-link">{item.label}</NavLink>
            ))}
            <a href={GIVING_URL} className="footer-link" target="_blank" rel="noreferrer">Give</a>
          </div>
        </div>
        <div>
          <div className="footer-heading">Connect</div>
          <div className="footer-contact-list">
            <div className="footer-contact-item">
              <MapPin size={15} /> <a href={directionsUrl} target="_blank" rel="noreferrer">{CHURCH_ADDRESS}</a>
            </div>
            <div className="footer-contact-item"><Clock size={15} /> {SUNDAY_SERVICE_TIME}</div>
            <div className="footer-contact-item"><Mail size={15} /> <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></div>
            {CHURCH_PHONE && (
              <div className="footer-contact-item">
                <Phone size={15} /> <a href={telHref(CHURCH_PHONE)}>{CHURCH_PHONE}</a>
              </div>
            )}
            {CHURCH_PHONE && (
              <div className="footer-contact-item">
                <MessageSquare size={15} /> <a href={smsHref(CHURCH_PHONE)}>Text us at {CHURCH_PHONE}</a>
              </div>
            )}
            <div className="footer-contact-item">
              <Radio size={15} /> <a href={LIVESTREAM_URL} target="_blank" rel="noopener noreferrer">Watch live Sundays on Facebook</a>
            </div>
            <div className="footer-contact-item">
              <Youtube size={15} /> <a href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer">Every sermon on YouTube</a>
            </div>
            <div className="footer-contact-item">
              <Star size={15} /> <a href={GOOGLE_REVIEW_URL || GOOGLE_PROFILE_URL} target="_blank" rel="noopener noreferrer">{GOOGLE_REVIEW_URL ? 'Leave us a Google review' : 'Find us on Google'}</a>
            </div>
          </div>
        </div>
      </div>
      {/* One sign-in for everyone: members, leaders, and safety team applicants all use the portal. */}
      <div className="container footer-login">
        <Link to="/portal" className="footer-login-link"><LogIn size={15} aria-hidden="true" /> Member and leader sign in</Link>
        <Link to="/join" className="footer-login-link footer-login-quiet">New here? Request member access</Link>
      </div>
      <div className="container footer-bottom">
        © {new Date().getFullYear()} His Place Community Church
        <div className="footer-notice">{BIBLE_NOTICE}</div>
      </div>
    </footer>
  )
}

export default function App() {
  const location = useLocation()
  useReveal(location.pathname)

  useEffect(() => {
    if (location.hash) {
      const el = document.getElementById(location.hash.slice(1))
      if (el) {
        el.scrollIntoView()
        return
      }
    }
    window.scrollTo(0, 0)
  }, [location.pathname, location.hash])

  if (location.pathname === '/portal' || location.pathname.startsWith('/portal/')) {
    return (
      <ErrorBoundary className="p-plain">
        <Suspense fallback={<div className="p-loading">Loading...</div>}>
          <Routes><Route path="/portal/*" element={<PortalApp />} /></Routes>
        </Suspense>
      </ErrorBoundary>
    )
  }

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">Skip to content</a>
      <LiveBanner />
      <SpecialBanner />
      <NavBar />
      <main id="main">
        <ErrorBoundary key={location.pathname}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/visit" element={<VisitPage />} />
          <Route path="/near" element={<ChurchNearPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/faith" element={<FaithPage />} />
          <Route path="/kids" element={<KidsPage />} />
          <Route path="/serve" element={<ServePage />} />
          <Route path="/know-jesus" element={<KnowJesusPage />} />
          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/study" element={<StudyPage />} />
          <Route path="/groups" element={<GroupsPage />} />
          <Route path="/announcements" element={<AnnouncementsPage />} />
          <Route path="/sermons" element={<SermonsPage />} />
          <Route path="/photos" element={<PhotosPage />} />
          <Route path="/prayer" element={<PrayerPage />} />
          <Route path="/hope" element={<HopePage />} />
          <Route path="/questions" element={<HonestQuestionsPage />} />
          <Route path="/words" element={<ChurchWordsPage />} />
          <Route path="/next-steps" element={<NextStepsPage />} />
          <Route path="/team" element={<Suspense fallback={<div className="section container">Loading...</div>}><TeamPage /></Suspense>} />
          <Route path="/join" element={<Suspense fallback={<div className="section container">Loading...</div>}><JoinPage /></Suspense>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </ErrorBoundary>
      </main>
      <Footer />
      <NewHereButton />
      <LogoIntro />
      <HelperChat phone={CHURCH_PHONE} email={CONTACT_EMAIL} serviceTime={SUNDAY_SERVICE_TIME} address={CHURCH_ADDRESS} />
    </div>
  )
}
