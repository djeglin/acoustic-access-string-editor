import { useEffect, useState, useCallback, useRef } from 'react'

// Declare the global wchUIExt variable from the Acoustic SDK
declare global {
  interface Window {
    wchUIExt?: {
      getElement: () => Promise<{ value?: string; elementType?: string }>
      setElement: (element: { elementType: string; value: string }) => void
      getDefinition: () => Promise<{ disabled?: boolean; key?: string; label?: string }>
      requestResizeFrame: (height: number) => void
      setValid: (valid: boolean, showMessage?: boolean, message?: string) => void
      on: (event: string, callback: () => void) => void
    }
  }
}

interface AcousticElementState {
  isConnected: boolean
  value: string
  disabled: boolean
  setValue: (value: string) => void
  setValid: (valid: boolean, message?: string) => void
  resizeFrame: (height: number) => void
}

/**
 * Hook for Acoustic CMS Element Extensions using official SDK
 * Uses @acoustic-content/ui-extensions library
 */
export function useAcousticElement(): AcousticElementState {
  const [isConnected, setIsConnected] = useState(false)
  const [value, setValueState] = useState('')
  const [disabled, setDisabled] = useState(false)
  const initializedRef = useRef(false)

  useEffect(() => {
    if (initializedRef.current) return
    initializedRef.current = true

    const initExtension = async () => {
      // Check if running inside Acoustic (wchUIExt available)
      if (window.wchUIExt) {
        try {
          // Get element definition (includes disabled state)
          const definition = await window.wchUIExt.getDefinition()
          setDisabled(definition.disabled || false)

          // Get current element value
          const element = await window.wchUIExt.getElement()
          if (element && element.value) {
            setValueState(element.value)
          }

          // Subscribe to content updates
          window.wchUIExt.on('contentUpdate', async () => {
            const updatedElement = await window.wchUIExt!.getElement()
            if (updatedElement && updatedElement.value) {
              setValueState(updatedElement.value)
            }
          })

          // Aggressively request frame height multiple times
          const requestHeight = () => {
            if (window.wchUIExt) {
              console.log('Requesting frame resize to 400px')
              window.wchUIExt.requestResizeFrame(400)
            }
          }

          // Request immediately
          requestHeight()

          // Request again after delays
          setTimeout(requestHeight, 100)
          setTimeout(requestHeight, 500)
          setTimeout(requestHeight, 1000)
          setTimeout(requestHeight, 2000)

          setIsConnected(true)
        } catch (error) {
          console.error('Error initializing Acoustic extension:', error)
          // Fall back to standalone mode
          setIsConnected(true)
        }
      } else {
        // Development mode - standalone
        console.log('Running in standalone mode - wchUIExt not available')
        setIsConnected(true)
      }
    }

    // Wait for SDK to be ready (it loads asynchronously)
    if (window.wchUIExt) {
      initExtension()
    } else {
      // Poll for SDK availability (in case script loads after our code)
      const checkInterval = setInterval(() => {
        if (window.wchUIExt) {
          clearInterval(checkInterval)
          initExtension()
        }
      }, 100)

      // Timeout after 2 seconds - assume standalone mode
      setTimeout(() => {
        clearInterval(checkInterval)
        if (!isConnected) {
          console.log('Timeout waiting for wchUIExt - running standalone')
          setIsConnected(true)
        }
      }, 2000)
    }
  }, [isConnected])

  const setValue = useCallback((newValue: string) => {
    setValueState(newValue)

    // Update Acoustic element
    if (window.wchUIExt) {
      window.wchUIExt.setElement({
        elementType: 'text',
        value: newValue,
      })
    }
  }, [])

  const setValid = useCallback((valid: boolean, message?: string) => {
    if (window.wchUIExt) {
      if (valid) {
        window.wchUIExt.setValid(true)
      } else {
        window.wchUIExt.setValid(false, true, message || 'Invalid query')
      }
    }
  }, [])

  const resizeFrame = useCallback((height: number) => {
    console.log('Resizing frame to:', height)
    if (window.wchUIExt) {
      window.wchUIExt.requestResizeFrame(height)
    }
    // Also try direct postMessage as fallback
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'resize iFrame', height: height }, '*')
      window.parent.postMessage({ type: 'WCH_RESIZE_FRAME', height: height }, '*')
    }
  }, [])

  return {
    isConnected,
    value,
    disabled,
    setValue,
    setValid,
    resizeFrame,
  }
}
