import { useEffect } from 'react'
import { useAcousticElement } from './hooks/useAcousticExtension'
import { QueryBuilder } from './components/QueryBuilder'
import './App.css'

function App() {
  const { isConnected, value, disabled, setValue, resizeFrame } = useAcousticElement()

  // Request 1000px height persistently
  useEffect(() => {
    const requestHeight = () => {
      console.log('[App] Requesting 1000px height')
      resizeFrame(1000)
    }

    // Request immediately
    requestHeight()

    // Request again after delays to ensure it sticks
    const timers = [100, 500, 1000, 2000, 5000].map(delay =>
      setTimeout(requestHeight, delay)
    )

    // Also request on any visibility change
    const handleVisibility = () => {
      if (!document.hidden) {
        requestHeight()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      timers.forEach(clearTimeout)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [resizeFrame])

  if (!isConnected) {
    return (
      <div className="app-container loading">
        <div className="loading-spinner" />
        <span>Connecting...</span>
      </div>
    )
  }

  return (
    <div className="app-container">
      <QueryBuilder
        value={value}
        onChange={setValue}
        disabled={disabled}
      />
    </div>
  )
}

export default App
