import { useEffect, useState, useCallback, useRef } from 'react'

// Import the SDK - this sets up postMessage communication with parent frame
import wchUIExt from '@acoustic-content/ui-extensions'

// Type definitions for the Acoustic SDK
interface WchUIExtType {
  getElement: () => Promise<{ value?: any; elementType?: string }>
  setElement: (element: { elementType: string; value: any; typeRef?: { id: string; name?: string } }) => void
  getDefinition: () => Promise<{ disabled?: boolean; key?: string; label?: string; typeRef?: { id: string; name?: string } }>
  requestResizeFrame: (height: number) => void
  setValid: (valid: boolean, showMessage?: boolean, message?: string) => void
  on: (event: string, callback: () => void) => void
}

// Cast the imported SDK
const sdk = wchUIExt as unknown as WchUIExtType

// Log SDK info
console.log('[SDK] Imported SDK:', sdk)
console.log('[SDK] SDK type:', typeof sdk)
console.log('[SDK] SDK keys:', sdk ? Object.keys(sdk) : 'null')

// Helper to extract string value from nested structure (works with any depth)
function extractStringValue(val: any): string {
  if (val === null || val === undefined) return ''
  if (typeof val === 'string') return val
  if (typeof val !== 'object') return String(val)

  // Recursively search for text element value
  for (const key of Object.keys(val)) {
    const item = val[key]
    if (item && typeof item === 'object') {
      // If this is a text element, return its value
      if (item.elementType === 'text' && item.value !== undefined) {
        return typeof item.value === 'string' ? item.value : String(item.value)
      }
      // If this is a group, recurse into its value
      if (item.elementType === 'group' && item.value) {
        const result = extractStringValue(item.value)
        if (result) return result
      }
      // Try recursing into this object
      const result = extractStringValue(item)
      if (result) return result
    }
  }

  return ''
}

// Helper to update the text value in a nested structure (works with any depth)
function updateNestedTextValue(obj: any, newValue: string): boolean {
  if (!obj || typeof obj !== 'object') return false

  for (const key of Object.keys(obj)) {
    const item = obj[key]
    if (item && typeof item === 'object') {
      // If this is a text element, update its value
      if (item.elementType === 'text') {
        item.value = newValue
        return true
      }
      // If this is a group, recurse into its value
      if (item.elementType === 'group' && item.value) {
        if (updateNestedTextValue(item.value, newValue)) return true
      }
      // Try recursing into this object
      if (updateNestedTextValue(item, newValue)) return true
    }
  }

  return false
}

// Helper to build element structure from stored structure or definition
function buildElementStructure(definition: any, storedStructure: any, value: string): any {
  // If we have a stored structure from initial load, use it as template
  if (storedStructure?.value) {
    const structure = JSON.parse(JSON.stringify(storedStructure))
    // Recursively ensure text elements exist and set the value
    ensureTextElementValue(structure.value, value, definition?.key)
    return structure
  }

  // Fallback: basic structure with typeRef from definition
  // Use the key from definition if available, otherwise use 'value' as generic fallback
  const elementKey = definition?.key || 'value'
  const structure: any = {
    elementType: 'group',
    typeRef: definition.typeRef,
    value: {
      [elementKey]: {
        elementType: 'text',
        value: value
      }
    }
  }

  return structure
}

// Helper to ensure text element exists and has value (creates if missing)
function ensureTextElementValue(obj: any, value: string, elementKey?: string): boolean {
  if (!obj || typeof obj !== 'object') return false

  for (const key of Object.keys(obj)) {
    const item = obj[key]
    if (item && typeof item === 'object') {
      if (item.elementType === 'text') {
        item.value = value
        return true
      }
      if (item.elementType === 'group') {
        if (!item.value) item.value = {}
        if (ensureTextElementValue(item.value, value, elementKey)) return true
      }
    }
  }

  // If no text element found in this group, create one with the provided key or 'value' as fallback
  const keyToUse = elementKey || 'value'
  obj[keyToUse] = {
    elementType: 'text',
    value: value
  }
  return true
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
  const elementTypeRef = useRef<string>('text')
  const typeRefRef = useRef<{ id: string; name?: string } | null>(null)
  const elementStructureRef = useRef<any>(null) // Store full element structure for dynamic save
  const initializedRef = useRef(false)

  useEffect(() => {
    if (initializedRef.current) return
    initializedRef.current = true

    console.log('[Extension] useEffect starting...')
    console.log('[Extension] SDK available:', !!sdk)
    console.log('[Extension] SDK.getElement:', typeof sdk?.getElement)
    console.log('[Extension] SDK.setElement:', typeof sdk?.setElement)
    console.log('[Extension] In iframe:', window.parent !== window)

    const initExtension = async () => {
      console.log('[Extension] initExtension called')

      if (sdk && typeof sdk.getElement === 'function') {
        try {
          console.log('[Extension] Initializing with Acoustic SDK...')

          // Get element definition
          const definition = await sdk.getDefinition()
          setDisabled(definition.disabled || false)
          console.log('[Extension] Definition:', JSON.stringify(definition))

          // Store typeRef for setElement calls
          if (definition.typeRef) {
            typeRefRef.current = definition.typeRef
            console.log('[Extension] TypeRef stored:', JSON.stringify(definition.typeRef))
          }

          // Get current element value
          const element = await sdk.getElement()
          console.log('[Extension] Element from SDK:', JSON.stringify(element))

          // Store the element type for later use
          if (element?.elementType) {
            elementTypeRef.current = element.elementType
            console.log('[Extension] Element type stored:', element.elementType)
          } else {
            console.log('[Extension] No elementType in element response')
          }

          console.log('[Extension] Full element object:', JSON.stringify(element))

          // Store the full element structure for dynamic save
          if (element) {
            elementStructureRef.current = JSON.parse(JSON.stringify(element))
            console.log('[Extension] Stored element structure for dynamic save')
          }

          if (element?.value !== undefined && element?.value !== null) {
            const rawValue = element.value
            console.log('[Extension] Raw value:', JSON.stringify(rawValue))

            const val = extractStringValue(rawValue)
            console.log('[Extension] Extracted value:', val)
            setValueState(val)
          } else {
            console.log('[Extension] No value in element, setting empty string')
            setValueState('')
          }

          // Subscribe to content updates
          sdk.on('contentUpdate', async () => {
            console.log('[Extension] contentUpdate event received')
            const updatedElement = await sdk.getElement()
            console.log('[Extension] Updated element:', JSON.stringify(updatedElement))
            if (updatedElement?.value !== undefined && updatedElement?.value !== null) {
              const val = extractStringValue(updatedElement.value)
              console.log('[Extension] Updated value extracted:', val)
              setValueState(val)
            }
          })

          setIsConnected(true)
          console.log('[Extension] Connected successfully')
        } catch (error) {
          console.error('[Extension] Error initializing:', error)
          setIsConnected(true) // Fall back to standalone mode
        }
      } else {
        console.log('[Extension] SDK not valid, running standalone')
        setIsConnected(true)
      }
    }

    // Initialize - SDK should be ready from import
    initExtension()
  }, [])

  const setValue = useCallback((newValue: string) => {
    // Ensure newValue is a string
    const strValue = typeof newValue === 'string' ? newValue : String(newValue || '')
    console.log('[Extension] setValue called with:', strValue)
    console.log('[Extension] Using element type:', elementTypeRef.current)
    setValueState(strValue)

    if (sdk && typeof sdk.setElement === 'function') {
      // Get both definition (for typeRef) and current element
      Promise.all([sdk.getDefinition(), sdk.getElement()]).then(([definition, currentElement]) => {
        console.log('[Extension] Definition for save:', JSON.stringify(definition))
        console.log('[Extension] Current element for save:', JSON.stringify(currentElement))

        const elemType = currentElement?.elementType || elementTypeRef.current
        let elementData: any

        if (elemType === 'group') {
          // Clone the current element structure if it exists and has value
          if (currentElement?.value && Object.keys(currentElement.value).length > 0) {
            elementData = JSON.parse(JSON.stringify(currentElement))

            // Try to find and update the text value in the nested structure
            const updated = updateNestedTextValue(elementData.value, strValue)

            if (!updated) {
              // If no text element found, we need to build the structure
              console.log('[Extension] No text element found, building structure')
              elementData = buildElementStructure(definition, elementStructureRef.current, strValue)
            }
          } else {
            // Empty element - build structure from stored structure or definition
            console.log('[Extension] Empty element, building structure from stored structure or definition')
            elementData = buildElementStructure(definition, elementStructureRef.current, strValue)
          }

          console.log('[Extension] Final element structure:', JSON.stringify(elementData))
        } else {
          // For simple text elements
          elementData = {
            elementType: 'text',
            value: strValue
          }
        }

        console.log('[Extension] Calling setElement with:', JSON.stringify(elementData))
        sdk.setElement(elementData)
        console.log('[Extension] setElement called successfully')
      }).catch(err => {
        console.error('[Extension] Error getting definition/element:', err)
      })
    } else {
      console.warn('[Extension] Cannot save - SDK not available or setElement not a function')
    }
  }, [])

  const setValid = useCallback((valid: boolean, message?: string) => {
    if (sdk && typeof sdk.setValid === 'function') {
      sdk.setValid(valid, !valid, message || 'Invalid query')
    }
  }, [])

  const resizeFrame = useCallback((height: number) => {
    console.log('[Extension] Requesting resize to:', height)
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
