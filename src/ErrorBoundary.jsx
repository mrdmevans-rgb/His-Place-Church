import { Component } from 'react'

// When a new version of the site goes live, pages that load on demand can point at files that no longer
// exist. Instead of a blank white screen, reload once to pick up the new version. Any other error shows a
// friendly message with a Reload button, and the rest of the site keeps working.
const RELOADED = 'hp-reloaded-for-update'
export const isUpdateError = (err) => /dynamically imported module|Importing a module script failed|error loading dynamically imported|Loading chunk|ChunkLoadError|Unable to preload/i.test(String(err?.message || err))

export function reloadForUpdate() {
  try {
    const last = Number(sessionStorage.getItem(RELOADED) || 0)
    if (Date.now() - last < 30000) return false // already tried just now, don't loop
    sessionStorage.setItem(RELOADED, String(Date.now()))
  } catch { /* private mode: reload anyway */ }
  window.location.reload()
  return true
}

export default class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null } }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error) {
    if (isUpdateError(error)) reloadForUpdate()
    else console.error(error) // eslint-disable-line no-console
  }
  render() {
    if (!this.state.error) return this.props.children
    const update = isUpdateError(this.state.error)
    return (
      <div className={this.props.className || 'section container'} role="alert" style={{ padding: '32px 20px' }}>
        <h2 style={{ marginTop: 0 }}>{update ? 'There’s a new version of this page' : 'Something went wrong on this page'}</h2>
        <p>{update ? 'Tap below to load the latest version.' : 'Sorry about that. Reloading usually fixes it. If it keeps happening, please let us know.'}</p>
        <button type="button" className="button button-primary" onClick={() => window.location.reload()}>Reload the page</button>
      </div>
    )
  }
}
