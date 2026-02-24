import type { languages, editor, Position, CancellationToken } from 'monaco-editor'
import {
  JQL_FIELDS,
  JQL_OPERATORS,
  JQL_FUNCTIONS,
  JQL_STATUS_VALUES,
} from './jqlLanguage'

type Monaco = typeof import('monaco-editor')

export function createJqlCompletionProvider(monaco: Monaco): languages.CompletionItemProvider {
  return {
    triggerCharacters: [' ', '=', '(', ','],

    provideCompletionItems(
      model: editor.ITextModel,
      position: Position,
      _context: languages.CompletionContext,
      _token: CancellationToken
    ): languages.ProviderResult<languages.CompletionList> {
      const textUntilPosition = model.getValueInRange({
        startLineNumber: 1,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      })

      const word = model.getWordUntilPosition(position)
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      }

      const suggestions: languages.CompletionItem[] = []

      // Determine context for smart completions
      const isAfterOperator = /[=!<>~]\s*$/.test(textUntilPosition) || /\bIN\s*\(\s*$/.test(textUntilPosition.toUpperCase())
      const isAfterField = JQL_FIELDS.some(f =>
        new RegExp(`\\b${f}\\s*$`, 'i').test(textUntilPosition)
      )
      const isStartOfQuery = textUntilPosition.trim() === '' || /\b(AND|OR|NOT|\()\s*$/i.test(textUntilPosition)
      const isAfterOrderBy = /ORDER\s+BY\s+\w*$/i.test(textUntilPosition)
      const isAfterFieldInOrderBy = /ORDER\s+BY\s+\w+\s*$/i.test(textUntilPosition)

      // Field suggestions - at start, after AND/OR, after (
      if (isStartOfQuery || isAfterOrderBy) {
        JQL_FIELDS.forEach((field, index) => {
          suggestions.push({
            label: field,
            kind: monaco.languages.CompletionItemKind.Field,
            insertText: field,
            detail: 'Field',
            sortText: `0${index.toString().padStart(3, '0')}`,
            range,
          })
        })
      }

      // Operator suggestions - after a field name
      if (isAfterField) {
        JQL_OPERATORS.forEach((op, index) => {
          suggestions.push({
            label: op,
            kind: monaco.languages.CompletionItemKind.Operator,
            insertText: op + ' ',
            detail: 'Operator',
            sortText: `1${index.toString().padStart(3, '0')}`,
            range,
          })
        })
      }

      // Value suggestions - after an operator
      if (isAfterOperator) {
        // Add status values if we're after status field
        if (/\bstatus\s*[=!~<>]+\s*$/i.test(textUntilPosition)) {
          JQL_STATUS_VALUES.forEach((status, index) => {
            suggestions.push({
              label: `"${status}"`,
              kind: monaco.languages.CompletionItemKind.EnumMember,
              insertText: `"${status}"`,
              detail: 'Status value',
              sortText: `2${index.toString().padStart(3, '0')}`,
              range,
            })
          })
        }

        // Add functions
        JQL_FUNCTIONS.forEach((func, index) => {
          suggestions.push({
            label: func,
            kind: monaco.languages.CompletionItemKind.Function,
            insertText: func,
            detail: 'Function',
            sortText: `3${index.toString().padStart(3, '0')}`,
            range,
          })
        })

        // Add NULL and EMPTY
        suggestions.push({
          label: 'NULL',
          kind: monaco.languages.CompletionItemKind.Constant,
          insertText: 'NULL',
          detail: 'Null value',
          sortText: '400',
          range,
        })
        suggestions.push({
          label: 'EMPTY',
          kind: monaco.languages.CompletionItemKind.Constant,
          insertText: 'EMPTY',
          detail: 'Empty value',
          sortText: '401',
          range,
        })
      }

      // Keyword suggestions - after a complete condition
      if (!isAfterField && !isAfterOperator && !isStartOfQuery) {
        // AND, OR for chaining
        ['AND', 'OR'].forEach((kw, index) => {
          suggestions.push({
            label: kw,
            kind: monaco.languages.CompletionItemKind.Keyword,
            insertText: kw + ' ',
            detail: 'Logical operator',
            sortText: `4${index.toString().padStart(3, '0')}`,
            range,
          })
        })

        // ORDER BY
        if (!/ORDER\s+BY/i.test(textUntilPosition)) {
          suggestions.push({
            label: 'ORDER BY',
            kind: monaco.languages.CompletionItemKind.Keyword,
            insertText: 'ORDER BY ',
            detail: 'Sort results',
            sortText: '500',
            range,
          })
        }
      }

      // ASC/DESC after ORDER BY field
      if (isAfterFieldInOrderBy) {
        suggestions.push({
          label: 'ASC',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: 'ASC',
          detail: 'Ascending order',
          sortText: '600',
          range,
        })
        suggestions.push({
          label: 'DESC',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: 'DESC',
          detail: 'Descending order',
          sortText: '601',
          range,
        })
      }

      return { suggestions }
    },
  }
}
