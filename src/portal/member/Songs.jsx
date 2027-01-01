import { useEffect, useState } from 'react'
import { Play, ExternalLink } from 'lucide-react'
import { supabase, friendlyError } from '../supabase'
import { Empty, Notice, PageHead } from '../ui'
import { youTubeId } from '../youtube'

// The songs we sing on Sunday, so members can learn them and worship along during the week.
function SongCard({ song, playing, onPlay }) {
  const id = youTubeId(song.youtube_url)
  return (
    <li className="p-card m-song">
      {id && (playing ? (
        <div className="m-song-frame">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={`${song.title}${song.artist ? ` by ${song.artist}` : ''}`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>
      ) : (
        <button type="button" className="m-song-thumb" onClick={onPlay} aria-label={`Play ${song.title}`}>
          <img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" loading="lazy" decoding="async" />
          <span className="m-song-play"><Play size={22} aria-hidden="true" /></span>
        </button>
      ))}
      <div className="m-song-text">
        <h3>{song.title}</h3>
        {song.artist && <p className="p-meta">{song.artist}</p>}
        {id
          ? <a className="p-link" href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer">Watch on YouTube <ExternalLink size={13} aria-hidden="true" /></a>
          : <p className="p-meta">Video coming soon.</p>}
      </div>
    </li>
  )
}

export default function Songs() {
  const [songs, setSongs] = useState(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [playing, setPlaying] = useState(null)
  useEffect(() => {
    supabase.rpc('member_songs').then(({ data, error }) => {
      if (error) setErr(friendlyError(error))
      setSongs(data || [])
    })
  }, [])
  const term = q.trim().toLowerCase()
  const shown = (songs || []).filter((s) => !term || s.title.toLowerCase().includes(term) || (s.artist || '').toLowerCase().includes(term))
  return (
    <div>
      <PageHead title="Worship songs" intro="The songs we sing together on Sunday. Learn them, sing them in the car, and keep worshiping all week long." />
      <Notice tone="error">{err}</Notice>
      {songs && songs.length > 6 && (
        <div className="p-toolbar"><input className="p-search" type="search" placeholder="Search songs or artists" aria-label="Search songs or artists" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      )}
      {songs === null ? <p className="p-meta">Loading songs...</p>
        : shown.length === 0 ? <Empty>{term ? 'No songs match that search.' : 'No songs yet. Check back soon.'}</Empty>
        : (
          <ul className="m-songs">
            {shown.map((s) => <SongCard key={s.id} song={s} playing={playing === s.id} onPlay={() => setPlaying(s.id)} />)}
          </ul>
        )}
    </div>
  )
}
