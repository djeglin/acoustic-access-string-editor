declare module '@acoustic-content/ui-extensions' {
  interface WchUIExt {
    getElement: () => Promise<{ value?: string; elementType?: string }>
    setElement: (element: { elementType: string; value: string }) => void
    getDefinition: () => Promise<{ disabled?: boolean; key?: string; label?: string }>
    requestResizeFrame: (height: number) => void
    setValid: (valid: boolean, showMessage?: boolean, message?: string) => void
    on: (event: string, callback: () => void) => void
  }

  const wchUIExt: WchUIExt
  export default wchUIExt
}
