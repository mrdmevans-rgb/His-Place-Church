import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles.css'
import { reloadForUpdate } from './ErrorBoundary'

// After a new version goes live, a page file from the old version may be gone. Reload once to get the new one.
window.addEventListener('vite:preloadError', (e) => { if (reloadForUpdate()) e.preventDefault() })

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
