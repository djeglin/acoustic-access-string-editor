import { useEffect, useState, useCallback, useRef } from 'react'

// Import the SDK - this sets up postMessage communication with parent frame
import wchUIExt from '@acoustic-content/ui-extensions'

// Type definitions for the Acoustic SDK
interface WchUIExtType {
  getElement: () => Promise<any>
  setElement: (element: any) => void
  getDefinition: () => Promise<any>
  requestResizeFrame: (height: number) => void
  setValid: (valid: boolean, showMessage?: boolean, message?: string) => void
  on: (event: string, callback: () => void) => void
}

// Cast the imported SDK
const sdk = wchUIExt as unknown as WchUIExtType

// Generate a unique instance ID for logging
let instanceCounter = 0

/**
 * Extract the query string value from any element structure
 */
function extractTextValue(obj: any, depth: number = 0): string {
  if (depth > 10 || obj === null || obj === undefined) return ''
  if (typeof obj === 'string') return obj

  if (typeof obj === 'object') {
    // Handle simple text element: { elementType: "text", value: "string" }
    if (obj.elementType === 'text' && typeof obj.value === 'string') {
      return obj.value
    }

    // Handle direct value property if it's a string
    if (typeof obj.value === 'string') {
      return obj.value
    }

    // Handle jsonobject format: { value: { query: "string" } }
    if (obj.value && typeof obj.value === 'object' && typeof obj.value.query === 'string') {
      return obj.value.query
    }

    // Handle direct query property
    if (typeof obj.query === 'string') {
      return obj.query
    }

    // If value is an array, search in the first item
    if (Array.isArray(obj.value) && obj.value.length > 0) {
      const result = extractTextValue(obj.value[0], depth + 1)
      if (result) return result
    }

    // If value is an object, search in it
    if (obj.value && typeof obj.value === 'object' && !Array.isArray(obj.value)) {
      const result = extractTextValue(obj.value, depth + 1)
      if (result) return result
    }

    // Search in all properties
    for (const key of Object.keys(obj)) {
      if (key === 'elements' || key === 'elementPath' || key === 'parentPath' ||
          key === 'contentElementPath' || key === 'isLoading' || key === 'isDisabled' ||
          key === 'isHidden' || key === 'categories' || key === 'maximumSize') {
        continue
      }
      const val = obj[key]
      if (val && typeof val === 'object') {
        const result = extractTextValue(val, depth + 1)
        if (result) return result
      }
    }
  }

  return ''
}

interface AcousticElementState {
  isConnected: boolean
  value: string
  disabled: boolean
  setValue: (value: string) => void
  setValid: (valid: boolean, message?: string) => void
  resizeFrame: (height: number) => void
}

export function useAcousticElement(): AcousticElementState {
  const [isConnected, setIsConnected] = useState(false)
  const [value, setValueState] = useState('')
  const [disabled, setDisabled] = useState(false)

  const initializedRef = useRef(false)
  const instanceIdRef = useRef<string>('')

  useEffect(() => {
    if (initializedRef.current) return
    initializedRef.current = true

    instanceIdRef.current = `ext-${++instanceCounter}-${Date.now()}`
    const instanceId = instanceIdRef.current

    console.log(`[${instanceId}] Initializing...`)

    const initExtension = async () => {
      if (sdk && typeof sdk.getElement === 'function') {
        try {
          const definition = await sdk.getDefinition()
          setDisabled(definition.disabled || false)
          console.log(`[${instanceId}] Definition loaded`)

          const element = await sdk.getElement()
          console.log(`[${instanceId}] Element loaded:`, JSON.stringify(element))

          const textValue = extractTextValue(element)
          console.log(`[${instanceId}] Extracted value:`, textValue)
          setValueState(textValue)

          setIsConnected(true)
        } catch (error) {
          console.error(`[${instanceId}] Error:`, error)
          setIsConnected(true)
        }
      } else {
        console.log(`[${instanceId}] Standalone mode`)
        setIsConnected(true)
      }
    }

    initExtension()
  }, [])

  const setValue = useCallback((newValue: string) => {
    const strValue = typeof newValue === 'string' ? newValue : String(newValue || '')
    const instanceId = instanceIdRef.current

    setValueState(strValue)

    if (sdk && typeof sdk.setElement === 'function') {
      // For text element type, send simple string value
      const elementData = {
        elementType: 'text',
        value: strValue
      }

      console.log(`[${instanceId}] Saving:`, JSON.stringify(elementData))

      try {
        sdk.setElement(elementData)
      } catch (err) {
        console.error(`[${instanceId}] Save error:`, err)
      }
    }
  }, [])

  const setValid = useCallback((valid: boolean, message?: string) => {
    if (sdk && typeof sdk.setValid === 'function') {
      sdk.setValid(valid, !valid, message || 'Invalid query')
    }
  }, [])

  const resizeFrame = useCallback((height: number) => {
    if (sdk && typeof sdk.requestResizeFrame === 'function') {
      sdk.requestResizeFrame(height)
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
