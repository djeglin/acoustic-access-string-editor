import type { languages } from 'monaco-editor'

// JQL-like query language definition
export const JQL_LANGUAGE_ID = 'jql'

// Available fields for autocomplete (customize based on your content types)
export const JQL_FIELDS = [
  'id',
  'name',
  'title',
  'status',
  'type',
  'created',
  'createdBy',
  'lastModified',
  'lastModifiedBy',
  'tags',
  'categories',
  'locale',
  'classification',
  'description',
  'author',
  'publishDate',
]

// Operators
export const JQL_OPERATORS = [
  '=',
  '!=',
  '>',
  '>=',
  '<',
  '<=',
  '~',    // contains
  '!~',   // not contains
  'IN',
  'NOT IN',
  'IS',
  'IS NOT',
]

// Keywords
export const JQL_KEYWORDS = [
  'AND',
  'OR',
  'NOT',
  'ORDER BY',
  'ASC',
  'DESC',
  'NULL',
  'EMPTY',
]

// Functions
export const JQL_FUNCTIONS = [
  'now()',
  'startOfDay()',
  'endOfDay()',
  'startOfWeek()',
  'endOfWeek()',
  'startOfMonth()',
  'endOfMonth()',
  'currentUser()',
]

// Status values (customize based on your workflow)
export const JQL_STATUS_VALUES = [
  'draft',
  'review',
  'ready',
  'published',
  'archived',
]

export const jqlLanguageDefinition: languages.IMonarchLanguage = {
  defaultToken: '',
  ignoreCase: true,
  tokenPostfix: '.jql',

  keywords: JQL_KEYWORDS,
  operators: JQL_OPERATORS,
  fields: JQL_FIELDS,
  functions: JQL_FUNCTIONS.map(f => f.replace('()', '')),

  tokenizer: {
    root: [
      // Whitespace
      [/\s+/, 'white'],

      // Keywords (AND, OR, NOT, ORDER BY, etc.)
      [/\b(AND|OR|NOT|ORDER\s+BY|ASC|DESC|NULL|EMPTY|IN|NOT\s+IN|IS|IS\s+NOT)\b/i, 'keyword'],

      // Operators
      [/[!~]=?|[<>=]+/, 'operator'],

      // Functions
      [/\b(now|startOfDay|endOfDay|startOfWeek|endOfWeek|startOfMonth|endOfMonth|currentUser)\s*\(\s*\)/, 'function'],

      // Fields (before identifiers to give them priority)
      [new RegExp(`\\b(${JQL_FIELDS.join('|')})\\b`, 'i'), 'field'],

      // Quoted strings
      [/"([^"\\]|\\.)*"/, 'string'],
      [/'([^'\\]|\\.)*'/, 'string'],

      // Numbers
      [/-?\d+(\.\d+)?/, 'number'],

      // Parentheses
      [/[()]/, 'delimiter.parenthesis'],

      // Comma
      [/,/, 'delimiter'],

      // Identifiers
      [/[a-zA-Z_]\w*/, 'identifier'],
    ],
  },
}

export const jqlThemeRules: { token: string; foreground: string; fontStyle?: string }[] = [
  { token: 'keyword', foreground: '#0000FF', fontStyle: 'bold' },
  { token: 'operator', foreground: '#D73A49' },
  { token: 'field', foreground: '#6F42C1' },
  { token: 'function', foreground: '#005CC5' },
  { token: 'string', foreground: '#22863A' },
  { token: 'number', foreground: '#005CC5' },
  { token: 'delimiter', foreground: '#24292E' },
  { token: 'identifier', foreground: '#24292E' },
]
