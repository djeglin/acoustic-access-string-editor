import { useRef, useEffect } from 'react'
import Editor, { OnMount, BeforeMount } from '@monaco-editor/react'
import type { editor } from 'monaco-editor'
import {
  JQL_LANGUAGE_ID,
  jqlLanguageDefinition,
  jqlThemeRules,
} from '../editor/jqlLanguage'
import { createJqlCompletionProvider } from '../editor/jqlAutocomplete'

interface QueryEditorProps {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  placeholder?: string
  height?: string | number
}

export function QueryEditor({
  value,
  onChange,
  disabled = false,
  placeholder = 'Enter your query... (e.g., status = "published" AND type = "article")',
  height = 150,
}: QueryEditorProps) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
  const monacoRef = useRef<typeof import('monaco-editor') | null>(null)

  const handleBeforeMount: BeforeMount = (monaco) => {
    monacoRef.current = monaco

    // Register JQL language if not already registered
    if (!monaco.languages.getLanguages().some((lang: { id: string }) => lang.id === JQL_LANGUAGE_ID)) {
      monaco.languages.register({ id: JQL_LANGUAGE_ID })
      monaco.languages.setMonarchTokensProvider(JQL_LANGUAGE_ID, jqlLanguageDefinition)

      // Register completion provider
      monaco.languages.registerCompletionItemProvider(
        JQL_LANGUAGE_ID,
        createJqlCompletionProvider(monaco)
      )
    }

    // Define custom theme
    monaco.editor.defineTheme('jql-theme', {
      base: 'vs',
      inherit: true,
      rules: jqlThemeRules,
      colors: {
        'editor.background': '#FFFFFF',
        'editor.lineHighlightBackground': '#F7F8FA',
        'editorCursor.foreground': '#0066CC',
        'editor.selectionBackground': '#ADD6FF',
      },
    })
  }

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor
    monacoRef.current = monaco

    // Configure editor behaviors
    editor.updateOptions({
      fontSize: 14,
      fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace",
      minimap: { enabled: false },
      lineNumbers: 'off',
      glyphMargin: false,
      folding: false,
      lineDecorationsWidth: 8,
      lineNumbersMinChars: 0,
      renderLineHighlight: 'none',
      scrollBeyondLastLine: false,
      wordWrap: 'on',
      wrappingStrategy: 'advanced',
      padding: { top: 12, bottom: 12 },
      suggest: {
        showKeywords: true,
        showSnippets: true,
        showFields: true,
        showFunctions: true,
      },
      quickSuggestions: {
        other: true,
        comments: false,
        strings: true,
      },
      acceptSuggestionOnEnter: 'on',
      tabCompletion: 'on',
      readOnly: disabled,
    })

    // Show placeholder when empty
    updatePlaceholder(editor, value, placeholder)

    // Focus editor on click anywhere in container
    editor.onDidFocusEditorText(() => {
      const placeholderEl = document.querySelector('.query-editor-placeholder')
      if (placeholderEl) {
        placeholderEl.classList.add('hidden')
      }
    })

    editor.onDidBlurEditorText(() => {
      updatePlaceholder(editor, editor.getValue(), placeholder)
    })
  }

  const handleChange = (newValue: string | undefined) => {
    const val = newValue || ''
    onChange(val)
    if (editorRef.current) {
      updatePlaceholder(editorRef.current, val, placeholder)
    }
  }

  // Update disabled state when prop changes
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.updateOptions({ readOnly: disabled })
    }
  }, [disabled])

  return (
    <div className={`query-editor-container ${disabled ? 'disabled' : ''}`}>
      <div className="query-editor-wrapper">
        <Editor
          height={height}
          language={JQL_LANGUAGE_ID}
          theme="jql-theme"
          value={value}
          onChange={handleChange}
          beforeMount={handleBeforeMount}
          onMount={handleMount}
          options={{
            readOnly: disabled,
          }}
        />
        {!value && (
          <div className="query-editor-placeholder">{placeholder}</div>
        )}
      </div>
    </div>
  )
}

function updatePlaceholder(
  editor: editor.IStandaloneCodeEditor,
  value: string,
  _placeholder: string
) {
  const placeholderEl = document.querySelector('.query-editor-placeholder')
  if (placeholderEl) {
    if (value || editor.hasTextFocus()) {
      placeholderEl.classList.add('hidden')
    } else {
      placeholderEl.classList.remove('hidden')
    }
  }
}
