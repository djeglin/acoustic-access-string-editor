import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { EditorPopup } from './EditorPopup'
import './index.css'

// Check if this is a popup window (use hash instead of query params to avoid CDN issues)
const isPopup = window.location.hash.includes('popup=true')

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isPopup ? <EditorPopup /> : <App />}
  </React.StrictMode>,
)
