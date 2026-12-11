import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { Empty, PageHead } from '../ui'
import { gatewayUrl } from './shared'
import { BIBLE_WORDS, WORD_GROUPS } from './bibleWords'
import { useApproved } from '../../seekers'

// Loaded only when someone opens the page, so the word list doesn't slow down opening the portal.
const ext = { target: '_blank', rel: 'noopener noreferrer' }

/* ---------------- Bible words ---------------- */

const blbLexicon = (strongs) => `https://www.blueletterbible.org/lexicon/${strongs.toLowerCase()}/nasb95/`
const wordText = (w) => [w.word, w.usual, w.why, ...w.meant, ...w.also, ...w.orig.map((o) => o.translit)].join(' ').toLowerCase()

export default function BibleWords() {
  const approved = useApproved()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('')
  const [open, setOpen] = useState(() => (typeof window !== 'undefined' ? window.location.hash.slice(1) : ''))
  useEffect(() => {
    if (open) document.getElementById(`w-${open}`)?.scrollIntoView({ block: 'start' })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const needle = q.trim().toLowerCase()
  const shown = BIBLE_WORDS.filter((w) => (!group || w.group === group) && (!needle || wordText(w).includes(needle)))
  const toggle = (id, isOpen) => {
    if (isOpen) { setOpen(id); window.history.replaceState(null, '', `#${id}`) } else if (open === id) setOpen('')
  }
  return (
    <>
      <PageHead title="Bible words" intro="Some Bible words don't mean today what they meant then, and some have no good match in English. Here's what the first readers heard, with the Hebrew or Greek behind the word." />
      <div className="p-toolbar">
        <input className="p-search" type="search" placeholder="Search words like love, grace, or soul" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search Bible words" />
        <select className="p-select-small" value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Kind of word">
          <option value="">All words</option>
          {WORD_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
        </select>
      </div>
      {shown.length === 0 && <Empty>No words match that yet. Try another word, or ask Pastor Dave through <Link to="/portal/ask">Ask the Pastor</Link>.</Empty>}
      {WORD_GROUPS.filter((g) => shown.some((w) => w.group === g.id)).map((g) => (
        <div key={g.id}>
          <h2 className="p-sub">{g.label}</h2>
          {shown.filter((w) => w.group === g.id).map((w) => (
            <details className="p-card m-word" id={`w-${w.id}`} key={w.id} open={open === w.id || (!!needle && shown.length <= 3)} onToggle={(e) => toggle(w.id, e.currentTarget.open)}>
              <summary>
                <strong>{w.word}</strong>
                <span className="p-meta">{w.orig.map((o) => o.translit).join(', ')}</span>
              </summary>
              <ul className="m-word-orig">
                {w.orig.map((o) => (
                  <li key={o.strongs}>
                    <span className="m-word-script" lang={o.lang === 'Greek' ? 'grc' : 'hbo'} dir={o.lang === 'Hebrew' ? 'rtl' : undefined}>{o.script}</span>
                    {' '}<strong>{o.translit}</strong> <span className="p-meta">{o.lang}, say it {o.say.toLowerCase()}</span>
                    {' '}<a href={blbLexicon(o.strongs)} {...ext}>More on Blue Letter Bible <ExternalLink size={12} /></a>
                  </li>
                ))}
              </ul>
              <h3 className="m-word-h">What people often think</h3>
              <p>{w.usual}</p>
              <h3 className="m-word-h">What it meant</h3>
              {w.meant.map((p, i) => <p key={i}>{p}</p>)}
              <h3 className="m-word-h">See it in the Bible</h3>
              <p className="m-word-refs">{w.verses.map((r) => <a key={r} href={gatewayUrl(r)} {...ext}>{r}</a>)}</p>
              <h3 className="m-word-h">Why it matters</h3>
              <p>{w.why}</p>
            </details>
          ))}
        </div>
      ))}
      <p className="p-small">
        The Hebrew and Greek words come from Strong's dictionary, and every verse link opens in the NASB 1995.
        {' '}The Blue Letter Bible links show every place the Bible uses that word.
        {approved?.words && <> New to church words? <a href="/words" {...ext}>Church Words Decoded</a> gives quick, plain definitions.</>}
      </p>
    </>
  )
}
