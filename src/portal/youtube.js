// Pull the 11 character video id out of the usual kinds of YouTube links.
export function youTubeId(url) {
  if (!url) return ''
  const s = String(url).trim()
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s
  const m = s.match(/^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/)
  return m ? m[1] : ''
}

// The one form we save: https://www.youtube.com/watch?v=ID, or '' when the box is empty.
export function cleanYouTube(url) {
  const id = youTubeId(url)
  return id ? `https://www.youtube.com/watch?v=${id}` : ''
}
