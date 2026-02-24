import { useEffect, useCallback, useRef } from 'react'
import { useAcousticElement } from './hooks/useAcousticExtension'
import { CompactPreview } from './components/CompactPreview'
import './App.css'

const STORAGE_KEY = 'acoustic-query-editor-value'

function App() {
  const { isConnected, value, disabled, setValue } = useAcousticElement()
  const popupRef = useRef<Window | null>(null)

  // Check localStorage for saved value (called on focus and interval)
  const checkForSavedValue = useCallback(() => {
    const savedValue = localStorage.getItem(STORAGE_KEY)
    if (savedValue !== null) {
      setValue(savedValue)
      localStorage.removeItem(STORAGE_KEY)
    }
  }, [setValue])

  // Listen for focus events and check localStorage
  useEffect(() => {
    const handleFocus = () => {
      checkForSavedValue()
    }

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'QUERY_SAVED') {
        setValue(event.data.value || '')
      }
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue !== null) {
        setValue(event.newValue)
        localStorage.removeItem(STORAGE_KEY)
      }
    }

    window.addEventListener('focus', handleFocus)
    window.addEventListener('message', handleMessage)
    window.addEventListener('storage', handleStorage)

    // Also poll periodically as fallback
    const interval = setInterval(checkForSavedValue, 500)

    return () => {
      window.removeEventListener('focus', handleFocus)
      window.removeEventListener('message', handleMessage)
      window.removeEventListener('storage', handleStorage)
      clearInterval(interval)
    }
  }, [setValue, checkForSavedValue])

  const openEditor = useCallback(() => {
    // Get the base URL for the popup
    const baseUrl = window.location.href.split('?')[0].split('#')[0]
    const popupUrl = `${baseUrl}#popup=true&value=${encodeURIComponent(value)}`

    // Open popup window
    const popup = window.open(
      popupUrl,
      'QueryEditor',
      'width=800,height=600,menubar=no,toolbar=no,location=no,status=no'
    )

    if (popup) {
      popupRef.current = popup
      popup.focus()
    }
  }, [value])

  if (!isConnected) {
    return (
      <div className="element-container loading">
        <div className="loading-spinner" />
        <span>Connecting...</span>
      </div>
    )
  }

  return (
    <div className="element-container">
      <CompactPreview
        value={value}
        disabled={disabled}
        onEdit={openEditor}
      />
    </div>
  )
}

export default App
