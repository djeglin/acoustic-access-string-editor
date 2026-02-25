import { useEffect, useRef, useCallback } from 'react'
import { useAcousticElement } from './hooks/useAcousticExtension'
import { QueryBuilder } from './components/QueryBuilder'
import './App.css'

function App() {
  const { isConnected, value, disabled, setValue, resizeFrame } = useAcousticElement()
  const containerRef = useRef<HTMLDivElement>(null)
  const lastHeightRef = useRef<number>(500)

  // Calculate and request appropriate height
  const updateHeight = useCallback(() => {
    if (containerRef.current) {
      const contentHeight = containerRef.current.scrollHeight
      // Add padding and ensure minimum of 500px
      const newHeight = Math.max(500, contentHeight + 50)

      // Only update if height changed significantly (more than 20px)
      if (Math.abs(newHeight - lastHeightRef.current) > 20) {
        lastHeightRef.current = newHeight
        console.log('[App] Requesting height:', newHeight)
        resizeFrame(newHeight)
      }
    }
  }, [resizeFrame])

  // Initial height and observe content changes
  useEffect(() => {
    // Initial height request
    resizeFrame(500)

    // Set up ResizeObserver to watch for content changes
    const observer = new ResizeObserver(() => {
      updateHeight()
    })

    if (containerRef.current) {
      observer.observe(containerRef.current)
    }

    // Also update on visibility change
    const handleVisibility = () => {
      if (!document.hidden) {
        updateHeight()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [resizeFrame, updateHeight])

  if (!isConnected) {
    return (
      <div className="app-container loading">
        <div className="loading-spinner" />
        <span>Connecting...</span>
      </div>
    )
  }

  return (
    <div className="app-container" ref={containerRef}>
      <QueryBuilder
        value={value}
        onChange={setValue}
        disabled={disabled}
        onItemsChange={updateHeight}
      />
    </div>
  )
}

export default App
