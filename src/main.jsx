import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { recordClient } from './services/clientLog.mjs'

const recordRuntimeFailure = () =>
  recordClient({ event: 'app', code: 'runtime-error' })
window.addEventListener('error', recordRuntimeFailure)
window.addEventListener('unhandledrejection', recordRuntimeFailure)
createRoot(document.getElementById('root')).render(<App />)
