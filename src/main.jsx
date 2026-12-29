import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { recordClient } from './services/clientLog.mjs'
import './styles/ios.css'

const recordRuntimeFailure = () =>
  recordClient({ event: 'app', code: 'runtime-error' })
window.addEventListener('error', recordRuntimeFailure)
window.addEventListener('unhandledrejection', recordRuntimeFailure)
createRoot(document.getElementById('root')).render(<App />)

// Share one registration with workout reminders. Registration does not request permission.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/push-worker.js').catch(() => {
    // Private browsing or disabled storage can prevent offline installation.
  })
}
