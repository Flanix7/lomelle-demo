import React from 'react'
import ReactDOM from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import '@fontsource-variable/inter'
import './index.css'
import App from './App'
import { StoreProvider } from './store'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><MotionConfig reducedMotion="user"><StoreProvider><App /></StoreProvider></MotionConfig></React.StrictMode>,
)

// PWA : service worker uniquement pour la version web (pas dans l'application Windows)
if ('serviceWorker' in navigator && !(window as any).flxStore && location.protocol.startsWith('http') && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
}
