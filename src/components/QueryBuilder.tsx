import { useState, useRef, useEffect, useCallback } from 'react';
import './QueryBuilder.css';
import {
  Plus,
  Trash2,
  ChevronDown,
  Code,
  Eye,
  GripVertical,
  CheckCircle,
  XCircle,
  HelpCircle,
  Lightbulb,
  X,
  ChevronRight,
  AlertTriangle,
  Info,
  Filter,
} from 'lucide-react';

// Reserved keywords for the query language
const KEYWORDS = ['SHOW', 'HIDE', 'AND', 'OR', 'NOT', 'IN', 'FROM', 'WHERE', 'IF', 'THEN', 'ELSE', 'ORDER', 'BY', 'ASC', 'DESC'];
const OPERATORS = ['=', '!=', '>', '<', '>=', '<=', 'CONTAINS', 'STARTS_WITH', 'ENDS_WITH'];

// Template condition queries with names
const PREDEFINED_CONDITIONS = [
  {
    name: 'MinAge30',
    description: 'Members under 30 years old',
    condition: "AgeGroup < '30'",
  },
  {
    name: 'RetireeSoon',
    description: 'Members retiring within 5 years',
    condition: "RetirementAge <= '60'",
  },
  {
    name: 'HighContributor',
    description: 'High contribution level members',
    condition: "ContributionLevel = 'High'",
  },
  {
    name: 'ActiveDBMember',
    description: 'Active members with DB pension',
    condition: "MemberStatus = 'Active' AND PensionType = 'DB'",
  },
  {
    name: 'LongService',
    description: 'Members with 20+ years of service',
    condition: "ServiceYears > '20'",
  },
];

// Get all predefined condition names
const PREDEFINED_CONDITION_NAMES = PREDEFINED_CONDITIONS.map(c => c.name);

// Sample persona fields
const PERSONA_FIELDS = [
  'DBCalculationSuccessful',
  'TenantName',
  'MemberStatus',
  'PensionType',
  'EmploymentStatus',
  'AgeGroup',
  'ContributionLevel',
  'SchemeType',
  'RetirementAge',
  'HasAVC',
  'TransferIn',
  'BeneficiaryCount',
  'ServiceYears',
  'SalaryBand',
  'Region',
  'DepartmentCode',
  'status',
  'type',
  'name',
  'title',
  'author',
  'tags',
  'categories',
  'created',
  'lastModified',
  'locale',
];

interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

interface QueryNode {
  type: 'condition' | 'operator' | 'group' | 'predefined';
  action?: 'SHOW' | 'HIDE';
  field?: string;
  operator?: string;
  value?: string;
  logic?: 'AND' | 'OR' | 'NOT';
  children?: QueryNode[];
  conditionName?: string;
  conditionExpansion?: string;
  conditionDescription?: string;
}

interface QueryBuilderProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

// All autocomplete items with their types
const AUTOCOMPLETE_ITEMS = [
  ...KEYWORDS.map(k => ({ text: k, type: 'keyword' as const, description: 'Keyword' })),
  ...PERSONA_FIELDS.map(f => ({ text: f, type: 'field' as const, description: 'Field' })),
  ...PREDEFINED_CONDITION_NAMES.map(c => ({ text: c, type: 'condition' as const, description: 'Template' })),
  ...OPERATORS.filter(o => o.length > 2).map(o => ({ text: o, type: 'operator' as const, description: 'Operator' })),
];

// Helper to ensure value is always a string (recursively extracts from objects)
const ensureString = (val: any): string => {
  if (typeof val === 'string') return val;
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    // Recursively search for a string value in the object
    for (const key of Object.keys(val)) {
      const item = val[key];
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        const result = ensureString(item);
        if (result) return result;
      }
    }
    return '';
  }
  return String(val);
};

export function QueryBuilder({ value, onChange, disabled = false }: QueryBuilderProps) {
  // Ensure value is always a string
  const safeValue = ensureString(value);
  const [query, setQueryRaw] = useState(safeValue);

  // Wrapper to ensure query is always a string
  const setQuery = (val: any) => setQueryRaw(ensureString(val));
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [showExplainer, setShowExplainer] = useState(false);
  const [showFieldHelper, setShowFieldHelper] = useState(false);
  const [showPredefinedConditions, setShowPredefinedConditions] = useState(false);
  const [cursorPosition, setCursorPosition] = useState(0);
  const [viewMode, setViewMode] = useState<'visual' | 'code'>('code');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);

  // Autocomplete state
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [autocompleteItems, setAutocompleteItems] = useState<typeof AUTOCOMPLETE_ITEMS>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [currentWord, setCurrentWord] = useState({ text: '', start: 0, end: 0 });
  const [autocompletePosition, setAutocompletePosition] = useState({ top: 0, left: 0 });
  const autocompleteRef = useRef<HTMLDivElement>(null);

  // Visual builder state
  const [conditions, setConditions] = useState<Array<{ id: string; field: string; operator: string; value: string }>>([]);
  const [conjunction, setConjunction] = useState<string>('AND');
  const [orderBy, setOrderBy] = useState<string>('');
  const [orderDir, setOrderDir] = useState<'ASC' | 'DESC'>('DESC');

  // Sync with external value
  useEffect(() => {
    const safeVal = ensureString(value);
    if (safeVal !== query) {
      setQuery(safeVal);
      parseQueryToVisual(safeVal);
    }
  }, [value]);

  // Parse query string to visual conditions
  const parseQueryToVisual = useCallback((queryStr: string) => {
    // Ensure queryStr is a string
    const str = ensureString(queryStr);
    if (!str.trim()) {
      setConditions([{ id: generateId(), field: 'status', operator: '=', value: '' }]);
      setConjunction('AND');
      setOrderBy('');
      setOrderDir('DESC');
      return;
    }

    // Extract ORDER BY
    let mainQuery = str;
    const orderMatch = str.match(/\s+ORDER\s+BY\s+(\w+)(?:\s+(ASC|DESC))?/i);
    if (orderMatch) {
      setOrderBy(orderMatch[1]);
      setOrderDir((orderMatch[2]?.toUpperCase() as 'ASC' | 'DESC') || 'DESC');
      mainQuery = str.replace(/\s+ORDER\s+BY\s+\w+(?:\s+(?:ASC|DESC))?/i, '');
    } else {
      setOrderBy('');
      setOrderDir('DESC');
    }

    // Detect conjunction
    const hasOr = /\s+OR\s+/i.test(mainQuery);
    setConjunction(hasOr ? 'OR' : 'AND');

    // Parse conditions
    const newConditions: Array<{ id: string; field: string; operator: string; value: string }> = [];
    const parts = mainQuery.split(/\s+(?:AND|OR)\s+/i);

    parts.forEach((part) => {
      const trimmed = part.trim();
      if (!trimmed) return;

      // Remove SHOW IF / HIDE FROM etc.
      const cleanPart = trimmed.replace(/^(SHOW|HIDE)\s+(IF|FROM|WHERE)?\s*/i, '');
      if (!cleanPart) return;

      const match = cleanPart.match(/(\w+)\s*([=!<>~]+|CONTAINS|STARTS_WITH|ENDS_WITH)\s*["']?([^"']+)["']?/i);
      if (match) {
        newConditions.push({
          id: generateId(),
          field: match[1],
          operator: match[2],
          value: match[3].trim(),
        });
      }
    });

    if (newConditions.length > 0) {
      setConditions(newConditions);
    } else {
      setConditions([{ id: generateId(), field: 'status', operator: '=', value: '' }]);
    }
  }, []);

  function generateId(): string {
    return Math.random().toString(36).substring(2, 9);
  }

  // Sync scroll between textarea and highlight overlay
  useEffect(() => {
    const textarea = textareaRef.current;
    const highlight = highlightRef.current;
    if (textarea && highlight) {
      const syncScroll = () => {
        highlight.scrollTop = textarea.scrollTop;
        highlight.scrollLeft = textarea.scrollLeft;
      };
      textarea.addEventListener('scroll', syncScroll);
      return () => textarea.removeEventListener('scroll', syncScroll);
    }
  }, []);

  // Extract current word at cursor position
  const getCurrentWord = (text: string, position: number): { text: string; start: number; end: number } => {
    let start = position;
    let end = position;

    while (start > 0 && /[a-zA-Z0-9_]/.test(text[start - 1])) {
      start--;
    }

    while (end < text.length && /[a-zA-Z0-9_]/.test(text[end])) {
      end++;
    }

    return { text: text.substring(start, end), start, end };
  };

  // Calculate cursor position in pixels
  const getCursorPixelPosition = (textarea: HTMLTextAreaElement, position: number): { top: number; left: number } => {
    const mirror = document.createElement('div');
    const style = window.getComputedStyle(textarea);
    const textareaRect = textarea.getBoundingClientRect();

    mirror.style.cssText = `
      position: absolute;
      visibility: hidden;
      white-space: pre-wrap;
      word-wrap: break-word;
      font-family: ${style.fontFamily};
      font-size: ${style.fontSize};
      line-height: ${style.lineHeight};
      padding: ${style.padding};
      width: ${textarea.clientWidth}px;
      border: ${style.border};
      top: 0;
      left: 0;
    `;

    const textBeforeCursor = textarea.value.substring(0, position);
    mirror.innerHTML = textBeforeCursor.replace(/\n/g, '<br>') + '<span id="cursor-marker">|</span>';

    document.body.appendChild(mirror);
    const marker = mirror.querySelector('#cursor-marker');
    const markerRect = marker?.getBoundingClientRect();
    const mirrorRect = mirror.getBoundingClientRect();
    document.body.removeChild(mirror);

    if (markerRect && mirrorRect) {
      const relativeTop = markerRect.top - mirrorRect.top;
      const relativeLeft = markerRect.left - mirrorRect.left;

      return {
        top: textareaRect.top + relativeTop + 24 - textarea.scrollTop,
        left: textareaRect.left + relativeLeft,
      };
    }
    return { top: textareaRect.top + 40, left: textareaRect.left + 16 };
  };

  // Update autocomplete when query or cursor changes
  useEffect(() => {
    if (viewMode !== 'code') return;

    const word = getCurrentWord(query, cursorPosition);
    setCurrentWord(word);

    if (word.text.length >= 1) {
      const searchText = word.text.toLowerCase();
      const matches = AUTOCOMPLETE_ITEMS.filter(item =>
        item.text.toLowerCase().startsWith(searchText) ||
        item.text.toLowerCase().includes(searchText)
      ).sort((a, b) => {
        const aStarts = a.text.toLowerCase().startsWith(searchText);
        const bStarts = b.text.toLowerCase().startsWith(searchText);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return a.text.localeCompare(b.text);
      }).slice(0, 8);

      setAutocompleteItems(matches);
      const shouldShow = matches.length > 0 && word.text.toLowerCase() !== matches[0]?.text.toLowerCase();
      setShowAutocomplete(shouldShow);
      setSelectedIndex(0);

      if (shouldShow && textareaRef.current) {
        const pos = getCursorPixelPosition(textareaRef.current, word.start);
        setAutocompletePosition(pos);
      }
    } else {
      setShowAutocomplete(false);
      setAutocompleteItems([]);
    }
  }, [query, cursorPosition, viewMode]);

  // Insert autocomplete selection
  const insertAutocomplete = (item: typeof AUTOCOMPLETE_ITEMS[0]) => {
    const before = query.substring(0, currentWord.start);
    const after = query.substring(currentWord.end);
    const newQuery = before + item.text + ' ' + after;
    handleQueryChange(newQuery);
    setShowAutocomplete(false);

    setTimeout(() => {
      const textarea = textareaRef.current;
      if (textarea) {
        const newPosition = currentWord.start + item.text.length + 1;
        textarea.focus();
        textarea.setSelectionRange(newPosition, newPosition);
        setCursorPosition(newPosition);
      }
    }, 0);
  };

  // Handle keyboard navigation for autocomplete
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!showAutocomplete) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1) % autocompleteItems.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + autocompleteItems.length) % autocompleteItems.length);
        break;
      case 'Enter':
      case 'Tab':
        if (autocompleteItems.length > 0) {
          e.preventDefault();
          insertAutocomplete(autocompleteItems[selectedIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setShowAutocomplete(false);
        break;
    }
  };

  // Scroll selected item into view
  useEffect(() => {
    if (showAutocomplete && autocompleteRef.current) {
      const selectedEl = autocompleteRef.current.querySelector(`[data-index="${selectedIndex}"]`);
      selectedEl?.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, showAutocomplete]);

  // Tokenize and highlight the query
  const highlightQuery = (text: string): string => {
    if (!text) return '';

    const escapeHtml = (str: string) =>
      str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const patterns: { regex: RegExp; className: string }[] = [
      { regex: /(['"])(?:(?!\1)[^\\]|\\.)*\1/, className: 'qb-highlight-value' },
      { regex: new RegExp(`\\b(${KEYWORDS.join('|')})\\b`, 'i'), className: 'qb-highlight-keyword' },
      { regex: new RegExp(`\\b(${PREDEFINED_CONDITION_NAMES.join('|')})\\b`), className: 'qb-highlight-template' },
      { regex: /\b(CONTAINS|STARTS_WITH|ENDS_WITH)\b/i, className: 'qb-highlight-operator' },
      { regex: new RegExp(`\\b(${PERSONA_FIELDS.join('|')})\\b`), className: 'qb-highlight-field' },
      { regex: /!=|>=|<=|=|>|</, className: 'qb-highlight-operator' },
      { regex: /[()]/, className: 'qb-highlight-paren' },
    ];

    let result = '';
    let remaining = text;

    while (remaining.length > 0) {
      let earliestMatch: { index: number; length: number; className: string; text: string } | null = null;

      for (const pattern of patterns) {
        const match = remaining.match(pattern.regex);
        if (match && match.index !== undefined) {
          if (!earliestMatch || match.index < earliestMatch.index) {
            earliestMatch = {
              index: match.index,
              length: match[0].length,
              className: pattern.className,
              text: match[0],
            };
          }
        }
      }

      if (earliestMatch) {
        if (earliestMatch.index > 0) {
          result += escapeHtml(remaining.substring(0, earliestMatch.index));
        }
        result += `<span class="${earliestMatch.className}">${escapeHtml(earliestMatch.text)}</span>`;
        remaining = remaining.substring(earliestMatch.index + earliestMatch.length);
      } else {
        result += escapeHtml(remaining);
        break;
      }
    }

    return result;
  };

  // Validate the query
  const validateQuery = (): ValidationResult => {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!query.trim()) {
      return { valid: true, errors: [], warnings: ['Query is empty'] };
    }

    // Check for balanced parentheses
    let parenCount = 0;
    for (const char of query) {
      if (char === '(') parenCount++;
      if (char === ')') parenCount--;
      if (parenCount < 0) {
        errors.push('Unmatched closing parenthesis');
        break;
      }
    }
    if (parenCount > 0) {
      errors.push('Unmatched opening parenthesis');
    }

    // Check for SHOW or HIDE at the start (optional for this use case)
    const trimmed = query.trim().toUpperCase();
    if (!trimmed.startsWith('SHOW') && !trimmed.startsWith('HIDE')) {
      warnings.push('Query should start with SHOW or HIDE for access control');
    }

    // Check for valid field names
    const words = query.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) || [];
    const unknownFields = words.filter(
      (word) =>
        !KEYWORDS.includes(word.toUpperCase()) &&
        !OPERATORS.includes(word.toUpperCase()) &&
        !PERSONA_FIELDS.includes(word) &&
        !PREDEFINED_CONDITION_NAMES.includes(word) &&
        word.toUpperCase() !== word.toLowerCase()
    );

    if (unknownFields.length > 0) {
      const unique = [...new Set(unknownFields)];
      unique.forEach((field) => {
        if (!PERSONA_FIELDS.some((pf) => pf.toLowerCase() === field.toLowerCase()) &&
            !PREDEFINED_CONDITION_NAMES.some((pc) => pc.toLowerCase() === field.toLowerCase())) {
          warnings.push(`Unknown field: "${field}"`);
        }
      });
    }

    // Check for missing values after operators
    const operatorPattern = /(=|!=|>|<|>=|<=)\s*$/;
    if (operatorPattern.test(query.trim())) {
      errors.push('Missing value after operator');
    }

    // Check for logical operator at end
    const logicEndPattern = /\b(AND|OR|NOT)\s*$/i;
    if (logicEndPattern.test(query.trim())) {
      errors.push('Query cannot end with a logical operator');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  };

  // Parse query into a tree structure for visualization
  const parseQueryToTree = (text: string): QueryNode | null => {
    if (!text.trim()) return null;

    const trimmed = text.trim();
    let action: 'SHOW' | 'HIDE' = 'SHOW';

    if (trimmed.toUpperCase().startsWith('SHOW')) {
      action = 'SHOW';
    } else if (trimmed.toUpperCase().startsWith('HIDE')) {
      action = 'HIDE';
    }

    const conditions: QueryNode[] = [];

    // Find predefined conditions
    for (const predefined of PREDEFINED_CONDITIONS) {
      if (text.includes(predefined.name)) {
        conditions.push({
          type: 'predefined',
          conditionName: predefined.name,
          conditionExpansion: predefined.condition,
          conditionDescription: predefined.description,
        });
      }
    }

    // Extract regular conditions
    const conditionPattern = /(\w+)\s*(=|!=|>|<|>=|<=|CONTAINS)\s*['"]?([^'"AND OR]+)['"]?/gi;
    let match;

    while ((match = conditionPattern.exec(text)) !== null) {
      if (!PREDEFINED_CONDITION_NAMES.includes(match[1])) {
        conditions.push({
          type: 'condition',
          field: match[1],
          operator: match[2],
          value: match[3].trim(),
        });
      }
    }

    const hasAnd = /\bAND\b/i.test(text);
    const hasOr = /\bOR\b/i.test(text);

    return {
      type: 'group',
      action,
      logic: hasOr ? 'OR' : hasAnd ? 'AND' : undefined,
      children: conditions,
    };
  };

  const handleValidate = () => {
    const result = validateQuery();
    setValidation(result);
  };

  const handleQueryChange = (newQuery: string) => {
    setQuery(newQuery);
    setValidation(null);
    onChange(newQuery);
  };

  const insertField = (field: string) => {
    const textarea = textareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newQuery = query.substring(0, start) + field + query.substring(end);
      handleQueryChange(newQuery);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + field.length, start + field.length);
        setCursorPosition(start + field.length);
      }, 0);
    }
    setShowFieldHelper(false);
  };

  const insertAtCursor = (text: string) => {
    const textarea = textareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const before = query.substring(0, start);
      const after = query.substring(end);
      const needsSpaceBefore = before.length > 0 && !before.endsWith(' ') && !before.endsWith('(');
      const needsSpaceAfter = after.length > 0 && !after.startsWith(' ') && !after.startsWith(')');

      const insertText = (needsSpaceBefore ? ' ' : '') + text + (needsSpaceAfter ? ' ' : '');
      const newQuery = before + insertText + after;
      handleQueryChange(newQuery);

      const newPosition = start + insertText.length;
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(newPosition, newPosition);
        setCursorPosition(newPosition);
      }, 0);
    }
  };

  const insertTemplate = (template: string) => {
    if (!query.trim()) {
      handleQueryChange(template);
      const textarea = textareaRef.current;
      if (textarea) {
        setTimeout(() => {
          textarea.focus();
          textarea.setSelectionRange(template.length, template.length);
          setCursorPosition(template.length);
        }, 0);
      }
    } else {
      insertAtCursor(template);
    }
    setShowFieldHelper(false);
  };

  // Visual builder functions
  const updateCondition = (id: string, updates: Partial<{ field: string; operator: string; value: string }>) => {
    const newConditions = conditions.map((c) => (c.id === id ? { ...c, ...updates } : c));
    setConditions(newConditions);
    buildQueryFromVisual(newConditions, conjunction, orderBy, orderDir);
  };

  const addCondition = () => {
    const newConditions = [...conditions, { id: generateId(), field: 'status', operator: '=', value: '' }];
    setConditions(newConditions);
  };

  const removeCondition = (id: string) => {
    if (conditions.length <= 1) return;
    const newConditions = conditions.filter((c) => c.id !== id);
    setConditions(newConditions);
    buildQueryFromVisual(newConditions, conjunction, orderBy, orderDir);
  };

  const buildQueryFromVisual = (
    conds: typeof conditions,
    conj: string,
    order: string,
    dir: 'ASC' | 'DESC'
  ) => {
    const validConditions = conds.filter((c) => c.field && c.value);
    if (validConditions.length === 0) {
      handleQueryChange('');
      return;
    }

    let queryStr = validConditions
      .map((c) => {
        const needsQuotes = c.value.includes(' ') || isNaN(Number(c.value));
        const val = needsQuotes ? `"${c.value}"` : c.value;
        return `${c.field} ${c.operator} ${val}`;
      })
      .join(` ${conj} `);

    if (order) {
      queryStr += ` ORDER BY ${order} ${dir}`;
    }

    handleQueryChange(queryStr);
  };

  const handleConjunctionChange = (newConj: string) => {
    setConjunction(newConj);
    buildQueryFromVisual(conditions, newConj, orderBy, orderDir);
  };

  const handleOrderChange = (field: string, dir: 'ASC' | 'DESC') => {
    setOrderBy(field);
    setOrderDir(dir);
    buildQueryFromVisual(conditions, conjunction, field, dir);
  };

  const queryTree = parseQueryToTree(query);

  const SIMPLE_FIELDS = [
    { id: 'status', label: 'Status', type: 'select', options: ['draft', 'review', 'ready', 'published', 'archived'] },
    { id: 'type', label: 'Type', type: 'select', options: ['article', 'page', 'asset', 'component'] },
    { id: 'name', label: 'Name', type: 'text' },
    { id: 'title', label: 'Title', type: 'text' },
    { id: 'author', label: 'Author', type: 'text' },
    { id: 'locale', label: 'Locale', type: 'select', options: ['en', 'de', 'fr', 'es', 'it'] },
  ];

  const SIMPLE_OPERATORS = [
    { id: '=', label: 'equals' },
    { id: '!=', label: 'not equals' },
    { id: '>', label: 'greater than' },
    { id: '<', label: 'less than' },
    { id: 'CONTAINS', label: 'contains' },
  ];

  return (
    <div className={`query-builder ${disabled ? 'disabled' : ''}`}>
      {/* Header */}
      <div className="qb-header">
        <div className="qb-title">Query Builder</div>
        <div className="qb-header-actions">
          {/* Field Helper */}
          <div className="qb-dropdown-container">
            <button
              onClick={() => {
                setShowFieldHelper(!showFieldHelper);
                setShowPredefinedConditions(false);
              }}
              className="qb-header-btn"
              title="Insert field"
            >
              <Lightbulb className="w-4 h-4" />
            </button>
            {showFieldHelper && (
              <div className="qb-dropdown">
                <div className="qb-dropdown-header">
                  <p className="qb-dropdown-title">Persona Fields</p>
                </div>
                <div className="qb-dropdown-content">
                  <div className="qb-field-grid">
                    {PERSONA_FIELDS.slice(0, 16).map((field) => (
                      <button
                        key={field}
                        onClick={() => insertField(field)}
                        className="qb-field-btn"
                      >
                        {field}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="qb-dropdown-footer">
                  <p className="qb-dropdown-title">Quick Templates</p>
                  <div className="qb-template-list">
                    <button
                      onClick={() => insertTemplate("SHOW IF DBCalculationSuccessful = 'true'")}
                      className="qb-template-btn"
                    >
                      Show if calculation successful
                    </button>
                    <button
                      onClick={() => insertTemplate("HIDE FROM TenantName = 'Lloyds'")}
                      className="qb-template-btn"
                    >
                      Hide from specific tenant
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Templates */}
          <div className="qb-dropdown-container">
            <button
              onClick={() => {
                setShowPredefinedConditions(!showPredefinedConditions);
                setShowFieldHelper(false);
              }}
              className="qb-header-btn"
              title="Templates"
            >
              <Filter className="w-4 h-4" />
            </button>
            {showPredefinedConditions && (
              <div className="qb-dropdown qb-dropdown-wide">
                <div className="qb-dropdown-header">
                  <p className="qb-dropdown-title">Predefined Conditions</p>
                </div>
                <div className="qb-dropdown-content">
                  {PREDEFINED_CONDITIONS.map((condition) => (
                    <button
                      key={condition.name}
                      onClick={() => {
                        if (!query.trim()) {
                          insertTemplate(`SHOW IF ${condition.name}`);
                        } else {
                          insertAtCursor(condition.name);
                        }
                        setShowPredefinedConditions(false);
                      }}
                      className="qb-condition-card"
                    >
                      <div className="qb-condition-card-header">
                        <span className="qb-condition-name">{condition.name}</span>
                        <span className="qb-condition-badge">Condition</span>
                      </div>
                      <p className="qb-condition-desc">{condition.description}</p>
                      <code className="qb-condition-code">{condition.condition}</code>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Validate Button */}
          <button onClick={handleValidate} className="qb-header-btn" title="Validate">
            <CheckCircle className="w-4 h-4" />
            <span>Validate</span>
          </button>

          {/* Explain Button */}
          <button onClick={() => setShowExplainer(true)} className="qb-header-btn" title="Explain">
            <HelpCircle className="w-4 h-4" />
            <span>Explain</span>
          </button>

          {/* View Toggle */}
          <div className="qb-view-toggle">
            <button
              className={`qb-view-btn ${viewMode === 'visual' ? 'active' : ''}`}
              onClick={() => {
                setViewMode('visual');
                parseQueryToVisual(query);
              }}
            >
              <Eye className="w-4 h-4" />
              Visual
            </button>
            <button
              className={`qb-view-btn ${viewMode === 'code' ? 'active' : ''}`}
              onClick={() => setViewMode('code')}
            >
              <Code className="w-4 h-4" />
              Code
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'code' ? (
        /* Code Editor */
        <div className="qb-code-editor">
          <div
            ref={highlightRef}
            className="qb-highlight-overlay"
            dangerouslySetInnerHTML={{ __html: highlightQuery(query) + '&nbsp;' }}
          />
          <textarea
            ref={textareaRef}
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            onSelect={(e) => setCursorPosition(e.currentTarget.selectionStart)}
            onKeyDown={handleKeyDown}
            placeholder="SHOW IF DBCalculationSuccessful = 'true' AND TenantName != 'Lloyds'"
            className="qb-textarea-overlay"
            disabled={disabled}
            spellCheck={false}
          />
        </div>
      ) : (
        /* Visual Builder */
        <div className="qb-visual">
          {conditions.length > 1 && (
            <div className="qb-conjunction">
              <span className="qb-conjunction-label">Match</span>
              <div className="qb-conjunction-options">
                <button
                  className={`qb-conj-btn ${conjunction === 'AND' ? 'active' : ''}`}
                  onClick={() => handleConjunctionChange('AND')}
                  disabled={disabled}
                >
                  All conditions
                </button>
                <button
                  className={`qb-conj-btn ${conjunction === 'OR' ? 'active' : ''}`}
                  onClick={() => handleConjunctionChange('OR')}
                  disabled={disabled}
                >
                  Any condition
                </button>
              </div>
            </div>
          )}

          <div className="qb-conditions">
            {conditions.map((condition, index) => (
              <div key={condition.id} className="qb-condition">
                <div className="qb-condition-drag">
                  <GripVertical className="w-4 h-4" />
                </div>

                {index > 0 && <div className="qb-condition-conj">{conjunction}</div>}

                <div className="qb-select-wrapper">
                  <select
                    value={condition.field}
                    onChange={(e) => updateCondition(condition.id, { field: e.target.value, value: '' })}
                    disabled={disabled}
                    className="qb-select"
                  >
                    {SIMPLE_FIELDS.map((field) => (
                      <option key={field.id} value={field.id}>{field.label}</option>
                    ))}
                    {PERSONA_FIELDS.filter(f => !SIMPLE_FIELDS.find(sf => sf.id === f)).map((field) => (
                      <option key={field} value={field}>{field}</option>
                    ))}
                  </select>
                  <ChevronDown className="qb-select-icon" />
                </div>

                <div className="qb-select-wrapper">
                  <select
                    value={condition.operator}
                    onChange={(e) => updateCondition(condition.id, { operator: e.target.value })}
                    disabled={disabled}
                    className="qb-select"
                  >
                    {SIMPLE_OPERATORS.map((op) => (
                      <option key={op.id} value={op.id}>{op.label}</option>
                    ))}
                  </select>
                  <ChevronDown className="qb-select-icon" />
                </div>

                <input
                  type="text"
                  value={condition.value}
                  onChange={(e) => updateCondition(condition.id, { value: e.target.value })}
                  disabled={disabled}
                  placeholder="Enter value..."
                  className="qb-input"
                />

                <button
                  onClick={() => removeCondition(condition.id)}
                  disabled={disabled || conditions.length <= 1}
                  className="qb-remove-btn"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <button onClick={addCondition} disabled={disabled} className="qb-add-btn">
            <Plus className="w-4 h-4" />
            Add condition
          </button>

          <div className="qb-orderby">
            <span className="qb-orderby-label">Order by</span>
            <div className="qb-select-wrapper">
              <select
                value={orderBy}
                onChange={(e) => handleOrderChange(e.target.value, orderDir)}
                disabled={disabled}
                className="qb-select"
              >
                <option value="">None</option>
                {SIMPLE_FIELDS.map((field) => (
                  <option key={field.id} value={field.id}>{field.label}</option>
                ))}
              </select>
              <ChevronDown className="qb-select-icon" />
            </div>
            {orderBy && (
              <div className="qb-select-wrapper">
                <select
                  value={orderDir}
                  onChange={(e) => handleOrderChange(orderBy, e.target.value as 'ASC' | 'DESC')}
                  disabled={disabled}
                  className="qb-select"
                >
                  <option value="ASC">Ascending</option>
                  <option value="DESC">Descending</option>
                </select>
                <ChevronDown className="qb-select-icon" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Autocomplete Dropdown */}
      {showAutocomplete && autocompleteItems.length > 0 && (
        <div
          ref={autocompleteRef}
          className="qb-autocomplete"
          style={{
            top: `${autocompletePosition.top}px`,
            left: `${autocompletePosition.left}px`,
          }}
        >
          <div className="qb-autocomplete-header">
            <span>Press <kbd>↑</kbd> <kbd>↓</kbd> to navigate, <kbd>Tab</kbd> to select</span>
          </div>
          {autocompleteItems.map((item, index) => (
            <button
              key={item.text}
              data-index={index}
              onClick={() => insertAutocomplete(item)}
              onMouseEnter={() => setSelectedIndex(index)}
              className={`qb-autocomplete-item ${index === selectedIndex ? 'selected' : ''}`}
            >
              <span className="qb-autocomplete-text">{item.text}</span>
              <span className={`qb-autocomplete-badge ${item.type}`}>{item.description}</span>
            </button>
          ))}
        </div>
      )}

      {/* Validation Results */}
      {validation && (
        <div className={`qb-validation ${validation.valid ? 'valid' : 'invalid'}`}>
          <div className="qb-validation-content">
            {validation.valid ? (
              <CheckCircle className="w-4 h-4 qb-validation-icon" />
            ) : (
              <XCircle className="w-4 h-4 qb-validation-icon" />
            )}
            <div className="qb-validation-messages">
              <p className="qb-validation-title">
                {validation.valid ? 'Query is valid' : 'Query has errors'}
              </p>
              {validation.errors.map((error, i) => (
                <p key={i} className="qb-validation-error">
                  <ChevronRight className="w-3 h-3" /> {error}
                </p>
              ))}
              {validation.warnings.map((warning, i) => (
                <p key={i} className="qb-validation-warning">
                  <AlertTriangle className="w-3 h-3" /> {warning}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="qb-legend">
        <span className="qb-legend-title">Syntax:</span>
        <span className="qb-legend-item"><span className="qb-legend-color keyword"></span> Keywords</span>
        <span className="qb-legend-item"><span className="qb-legend-color template"></span> Templates</span>
        <span className="qb-legend-item"><span className="qb-legend-color field"></span> Fields</span>
        <span className="qb-legend-item"><span className="qb-legend-color operator"></span> Operators</span>
        <span className="qb-legend-item"><span className="qb-legend-color value"></span> Values</span>
      </div>

      {/* Preview */}
      <div className="qb-preview">
        <div className="qb-preview-label">Generated Query</div>
        <code className="qb-preview-code">{query || 'No query defined'}</code>
      </div>

      {/* Explain Query Modal */}
      {showExplainer && (
        <div className="qb-modal-overlay">
          <div className="qb-modal">
            <div className="qb-modal-header">
              <h3>Query Explanation</h3>
              <button onClick={() => setShowExplainer(false)} className="qb-modal-close">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="qb-modal-content">
              {!query.trim() ? (
                <p className="qb-modal-empty">No query to explain. Enter a query first.</p>
              ) : (
                <div className="qb-explain-sections">
                  <div className="qb-explain-section">
                    <p className="qb-explain-label">Original Query</p>
                    <div className="qb-explain-query">{query}</div>
                  </div>

                  <div className="qb-explain-section">
                    <p className="qb-explain-label">Logic Diagram</p>
                    <div className="qb-explain-diagram">
                      {queryTree ? (
                        <div className="qb-diagram-content">
                          <div className="qb-diagram-action">
                            <div className={`qb-action-badge ${queryTree.action?.toLowerCase()}`}>
                              {queryTree.action}
                            </div>
                            <span>this content</span>
                          </div>

                          {queryTree.children && queryTree.children.length > 0 && (
                            <div className="qb-diagram-conditions">
                              <p className="qb-diagram-when">
                                {queryTree.logic ? `When ${queryTree.logic} of these conditions are true:` : 'When:'}
                              </p>
                              <div className="qb-diagram-list">
                                {queryTree.children.map((condition, i) => (
                                  <div key={i} className="qb-diagram-item">
                                    {i > 0 && queryTree.logic && (
                                      <span className="qb-diagram-logic">{queryTree.logic}</span>
                                    )}
                                    {condition.type === 'predefined' ? (
                                      <div className="qb-diagram-predefined">
                                        <div className="qb-diagram-predefined-header">
                                          <span className="qb-diagram-predefined-name">{condition.conditionName}</span>
                                          <span className="qb-diagram-predefined-badge">Template</span>
                                        </div>
                                        <p className="qb-diagram-predefined-desc">{condition.conditionDescription}</p>
                                        <div className="qb-diagram-predefined-expansion">
                                          <span>Expands to:</span>
                                          <code>{condition.conditionExpansion}</code>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="qb-diagram-regular">
                                        <span className="qb-diagram-field">{condition.field}</span>
                                        <span className="qb-diagram-op">{condition.operator}</span>
                                        <span className="qb-diagram-val">"{condition.value}"</span>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="qb-diagram-error">Unable to parse query structure</p>
                      )}
                    </div>
                  </div>

                  <div className="qb-explain-section">
                    <p className="qb-explain-label">In Plain English</p>
                    <div className="qb-explain-plain">
                      <Info className="w-5 h-5" />
                      <p>
                        {queryTree?.action === 'SHOW' ? 'Display' : 'Hide'} this content
                        {queryTree?.children && queryTree.children.length > 0 && (
                          <>
                            {' '}when{' '}
                            {queryTree.children.map((c, i) => (
                              <span key={i}>
                                {i > 0 && ` ${queryTree.logic?.toLowerCase() || 'and'} `}
                                {c.type === 'predefined' ? (
                                  <>
                                    <strong>{c.conditionName}</strong>
                                    {' '}({c.conditionDescription?.toLowerCase()})
                                  </>
                                ) : (
                                  <>
                                    <strong>{c.field}</strong> {c.operator === '=' ? 'equals' : c.operator === '!=' ? 'does not equal' : c.operator}{' '}
                                    <em>"{c.value}"</em>
                                  </>
                                )}
                              </span>
                            ))}
                          </>
                        )}
                        .
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="qb-modal-footer">
              <button onClick={() => setShowExplainer(false)} className="qb-modal-close-btn">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
