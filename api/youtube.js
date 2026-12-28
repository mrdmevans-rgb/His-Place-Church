// The church's newest YouTube uploads, for the Sermons section on the website.
// YouTube's public feed sometimes answers with an error for a minute, so this tries the
// uploads feed and the channel feed a couple of times, and Vercel's cache keeps the last
// good answer for a day if YouTube is down. Shorts are listed separately, for the clips row.
const CHANNEL = 'UC9eLR13Z-F0sDjLMYMKbgtA'
const FEEDS = [
  `https://www.youtube.com/feeds/videos.xml?playlist_id=UU${CHANNEL.slice(2)}`,
  `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL}`,
]

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")

export function parseFeed(xml) {
  const out = []
  for (const block of xml.split('<entry>').slice(1)) {
    const id = (block.match(/<yt:videoId>([\w-]{6,20})<\/yt:videoId>/) || [])[1]
    const title = decode((block.match(/<title>([^<]*)<\/title>/) || [])[1] || '').trim()
    const published = (block.match(/<published>([^<]+)<\/published>/) || [])[1] || ''
    const link = (block.match(/<link rel="alternate" href="([^"]+)"/) || [])[1] || ''
    if (!id || !title) continue
    out.push({ id, title, published, short: /\/shorts\//.test(link) })
  }
  return out.sort((a, b) => b.published.localeCompare(a.published))
}

async function fetchFeed() {
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const url of FEEDS) {
      try {
        const r = await fetch(url, { headers: { 'User-Agent': 'HisPlaceWebsite/1.0' } })
        if (!r.ok) continue
        const all = parseFeed(await r.text())
        if (all.length) return all
      } catch { /* try the next one */ }
    }
    await new Promise((res) => setTimeout(res, 600))
  }
  return null
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  const all = await fetchFeed()
  if (!all) {
    res.setHeader('Cache-Control', 'no-store')
    res.statusCode = 503
    return res.end(JSON.stringify({ videos: [], shorts: [], error: 'YouTube did not answer. Try again soon.' }))
  }
  // Fresh for 30 minutes; if YouTube is having a bad day, keep showing the last good list for a day.
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=86400')
  res.statusCode = 200
  const strip = ({ short, ...v }) => v
  return res.end(JSON.stringify({
    videos: all.filter((v) => !v.short).slice(0, 6).map(strip),
    shorts: all.filter((v) => v.short).slice(0, 8).map(strip),
  }))
}
