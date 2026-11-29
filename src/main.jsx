import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

// iPhone "Add to Home Screen" remembers whichever page you were on (for example the login screen)
// and ignores the manifest's start page. So on the first load of each launch of the installed app
// (a new browsing session), start on the landing page. Refreshing inside the app keeps your page,
// because the session lasts until the app is closed.
try {
  const installed = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
  if (installed && !sessionStorage.getItem('ll-launched')) {
    sessionStorage.setItem('ll-launched', '1')
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }
} catch { /* storage blocked: keep the saved page */ }

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
