import { useState, useEffect, useRef } from 'react';
import './QueryBuilder.css';
import { Plus, Trash2, GripVertical, X, Copy, Check, ClipboardPaste } from 'lucide-react';
import filterConfig from '../data/filterConfig.json';

interface QueryBuilderProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  onItemsChange?: () => void;
}

// A condition is a single field/operator/value
interface Condition {
  type: 'condition';
  id: string;
  field: string;
  operator: string;
  value: string;
  conjunction: Conjunction;
}

// A group contains multiple items (conditions or nested groups)
interface Group {
  type: 'group';
  id: string;
  conjunction: Conjunction;
  items: QueryItem[];
}

// A feature is a predefined query snippet shown as a badge
interface Feature {
  type: 'feature';
  id: string;
  featureName: string;
  featureLabel: string;
  conjunction: Conjunction;
}

type Conjunction = 'AND' | 'OR' | 'AND NOT';
type QueryItem = Condition | Group | Feature;
type ValueInputKind = 'select' | 'autocomplete' | 'freeText';
type FieldValue = string | { label: string; value: string };

interface FieldDefinition {
  id: string;
  label: string;
  multiSelect?: boolean;
  values?: FieldValue[];
  valueInputKind?: ValueInputKind;
}

// Predefined templates (pre-fill condition values)
const TEMPLATES = [
  {
    id: 'authenticated-users',
    label: 'Authenticated Users Only',
    field: 'isAuthenticated',
    operator: '=',
    value: 'Yes',
  },
  {
    id: 'successful-calculations',
    label: 'Successful Calculations',
    field: 'isCalculationSuccessful',
    operator: '=',
    value: 'Yes',
  },
];

// Predefined features (special query snippets)
const FEATURES = [
  {
    id: 'db-core-members',
    name: 'db-core-members',
    label: 'DB Core Members',
    description: 'DB core members',
  },
  {
    id: 'dc-phase-2-landing-page',
    name: 'dc-phase-2-landing-page',
    label: 'DC Phase 2 Landing Page',
    description: 'DC phase 2 landing page',
  },
  {
    id: 'bereavement',
    name: 'bereavement',
    label: 'Bereavement Journey',
    description: 'Bereavement journey',
  },
  {
    id: 'retirement-eligible',
    name: 'retirement-eligible',
    label: 'Retirement Eligible',
    description: 'Members eligible for retirement',
  },
  {
    id: 'transfer-in-progress',
    name: 'transfer-in-progress',
    label: 'Transfer In Progress',
    description: 'Members with active transfer applications',
  },
  {
    id: 'high-value-member',
    name: 'high-value-member',
    label: 'High Value Member',
    description: 'Members with high portfolio value',
  },
  {
    id: 'pending-documents',
    name: 'pending-documents',
    label: 'Pending Documents',
    description: 'Members with pending document uploads',
  },
];

// Load configuration from JSON file
const RETIRED_FIELD_IDS = new Set(['environment', 'tenantUrl']);
const MULTI_VALUE_OPERATORS = ['IN', 'NOT IN', 'HAS ONE OF', 'HAS ALL OF', 'HAS NONE OF'];
const FIELD_VALUE_INPUT_KIND_OVERRIDES: Record<string, ValueInputKind> = {
  tenants: 'autocomplete',
  wordingFlags: 'freeText',
};

const FIELDS = (filterConfig.fields as FieldDefinition[]).filter(field => !RETIRED_FIELD_IDS.has(field.id));
const OPERATORS = filterConfig.operators;
const KEYWORDS = filterConfig.keywords;

// Helper to get the actual value (for storage/query)
function getValueFromFieldValue(fv: FieldValue): string {
  return typeof fv === 'string' ? fv : fv.value;
}

// Helper to get the display label
function getLabelFromFieldValue(fv: FieldValue): string {
  return typeof fv === 'string' ? fv : fv.label;
}

// Helper to find label for a stored value
function findLabelForValue(values: FieldValue[], storedValue: string): string {
  const found = values.find(v => getValueFromFieldValue(v) === storedValue);
  return found ? getLabelFromFieldValue(found) : storedValue;
}

function parseStoredValues(value: string): string[] {
  return value.split(',').map(v => v.trim()).filter(Boolean);
}

function joinStoredValues(values: string[]): string {
  const seen = new Set<string>();
  const ordered: string[] = [];

  values.forEach(value => {
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    ordered.push(trimmed);
  });

  return ordered.join(', ');
}

function isMultiValueOperator(operator: string): boolean {
  return MULTI_VALUE_OPERATORS.includes(operator);
}

function createLegacyField(fieldId: string): FieldDefinition {
  return {
    id: fieldId,
    label: `${fieldId} (legacy)`,
    multiSelect: true,
    values: [],
    valueInputKind: 'freeText',
  };
}

function getFieldDefinition(fieldId: string): FieldDefinition {
  return FIELDS.find(field => field.id === fieldId) || createLegacyField(fieldId);
}

function getValueInputKind(field: FieldDefinition): ValueInputKind {
  return field.valueInputKind || FIELD_VALUE_INPUT_KIND_OVERRIDES[field.id] || 'select';
}

interface ConditionValueInputProps {
  conditionId: string;
  field: FieldDefinition;
  operator: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}

function ConditionValueInput({
  conditionId,
  field,
  operator,
  value,
  disabled,
  onChange,
}: ConditionValueInputProps) {
  const [inputValue, setInputValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const selectedValues = parseStoredValues(value);
  const inputKind = getValueInputKind(field);
  const fieldValues = field.values || [];
  const fieldLabel = field.label;
  const isWordingFlagsField = field.id === 'wordingFlags';
  const multiValueMode = inputKind !== 'select' || isMultiValueOperator(operator);
  const suggestionOptions = fieldValues
    .map(option => ({
      label: getLabelFromFieldValue(option),
      value: getValueFromFieldValue(option),
    }))
    .filter(option => !selectedValues.includes(option.value));
  const filteredSuggestions = suggestionOptions.filter(option => {
    const needle = inputValue.trim().toLowerCase();
    if (!needle) return true;
    return option.label.toLowerCase().includes(needle) || option.value.toLowerCase().includes(needle);
  });

  useEffect(() => {
    setInputValue('');
    setIsOpen(false);
    setHighlightedIndex(0);
  }, [conditionId, field.id, operator]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [inputValue]);

  const updateValues = (nextValues: string[]) => {
    onChange(joinStoredValues(nextValues));
  };

  const addToken = (token: string) => {
    const trimmed = token.trim();
    if (!trimmed) return;
    updateValues([...selectedValues, trimmed]);
    setInputValue('');
    setIsOpen(false);
  };

  const removeToken = (token: string) => {
    updateValues(selectedValues.filter(valueToKeep => valueToKeep !== token));
  };

  const commitInputValue = () => {
    if (!inputValue.trim()) return;

    const exactMatch = filteredSuggestions.find(option =>
      option.label.toLowerCase() === inputValue.trim().toLowerCase() ||
      option.value.toLowerCase() === inputValue.trim().toLowerCase()
    );

    addToken(exactMatch?.value || inputValue);
  };

  if (inputKind === 'select' && !multiValueMode) {
    return (
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="qb-value-select"
        aria-label={`${fieldLabel} value`}
      >
        <option value="">Select value...</option>
        {fieldValues.map(option => {
          const optionValue = getValueFromFieldValue(option);
          return (
            <option key={optionValue} value={optionValue}>
              {getLabelFromFieldValue(option)}
            </option>
          );
        })}
      </select>
    );
  }

  if (inputKind === 'select') {
    return (
      <div className="qb-multiselect">
        <select
          value=""
          onChange={(e) => {
            if (e.target.value) {
              addToken(e.target.value);
            }
          }}
          disabled={disabled}
          className="qb-value-select"
          aria-label={`${fieldLabel} values`}
        >
          <option value="">
            {selectedValues.length > 0 ? '+ Add more...' : 'Select values...'}
          </option>
          {fieldValues
            .filter(option => !selectedValues.includes(getValueFromFieldValue(option)))
            .map(option => {
              const optionValue = getValueFromFieldValue(option);
              return (
                <option key={optionValue} value={optionValue}>
                  {getLabelFromFieldValue(option)}
                </option>
              );
            })}
        </select>
        {selectedValues.length > 0 && (
          <div className="qb-selected-tags" aria-label={`Selected ${fieldLabel} values`}>
            {selectedValues.map(selectedValue => (
              <span key={selectedValue} className="qb-tag">
                {findLabelForValue(fieldValues, selectedValue)}
                <button
                  type="button"
                  onClick={() => removeToken(selectedValue)}
                  disabled={disabled}
                  className="qb-tag-remove"
                  aria-label={`Remove ${findLabelForValue(fieldValues, selectedValue)}`}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="qb-token-field">
      <div className="qb-token-input-shell">
        <input
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            if (inputKind === 'autocomplete') {
              setIsOpen(true);
            }
          }}
          onFocus={() => {
            if (inputKind === 'autocomplete') {
              setIsOpen(true);
            }
          }}
          onBlur={() => {
            window.setTimeout(() => setIsOpen(false), 100);
            if (inputKind === 'freeText' && inputValue.trim()) {
              commitInputValue();
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !inputValue && selectedValues.length > 0) {
              e.preventDefault();
              removeToken(selectedValues[selectedValues.length - 1]);
              return;
            }

            if (e.key === 'Escape') {
              setIsOpen(false);
              return;
            }

            if (inputKind === 'autocomplete' && e.key === 'ArrowDown' && filteredSuggestions.length > 0) {
              e.preventDefault();
              setIsOpen(true);
              setHighlightedIndex(current => (current + 1) % filteredSuggestions.length);
              return;
            }

            if (inputKind === 'autocomplete' && e.key === 'ArrowUp' && filteredSuggestions.length > 0) {
              e.preventDefault();
              setIsOpen(true);
              setHighlightedIndex(current => (current - 1 + filteredSuggestions.length) % filteredSuggestions.length);
              return;
            }

            const shouldCreateToken =
              e.key === 'Enter' ||
              (inputKind === 'freeText' && isWordingFlagsField && e.key === ';') ||
              (inputKind !== 'freeText' && e.key === ',');

            if (shouldCreateToken) {
              if (!inputValue.trim()) return;
              e.preventDefault();

              if (inputKind === 'autocomplete' && isOpen && filteredSuggestions[highlightedIndex]) {
                addToken(filteredSuggestions[highlightedIndex].value);
                return;
              }

              commitInputValue();
            }
          }}
          disabled={disabled}
          className="qb-token-input"
          placeholder={inputKind === 'autocomplete' ? 'Search or add value...' : 'Type a value and press Enter'}
          aria-label={`${fieldLabel} value`}
          aria-autocomplete={inputKind === 'autocomplete' ? 'list' : undefined}
          aria-expanded={inputKind === 'autocomplete' ? isOpen : undefined}
          aria-controls={inputKind === 'autocomplete' ? `${conditionId}-suggestions` : undefined}
          role={inputKind === 'autocomplete' ? 'combobox' : undefined}
        />
        {inputKind === 'autocomplete' && isOpen && filteredSuggestions.length > 0 && (
          <div
            id={`${conditionId}-suggestions`}
            className="qb-suggestions"
            role="listbox"
            aria-label={`${fieldLabel} suggestions`}
          >
            {filteredSuggestions.slice(0, 8).map((option, index) => (
              <button
                key={option.value}
                type="button"
                className={`qb-suggestion ${index === highlightedIndex ? 'active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  addToken(option.value);
                }}
                role="option"
                aria-selected={index === highlightedIndex}
              >
                <span className="qb-suggestion-label">{option.label}</span>
                {option.label !== option.value && (
                  <span className="qb-suggestion-meta">{option.value}</span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {selectedValues.length > 0 && (
        <div className="qb-selected-tags" aria-label={`Selected ${fieldLabel} values`}>
          {selectedValues.map(selectedValue => (
            <span key={selectedValue} className="qb-tag">
              {findLabelForValue(fieldValues, selectedValue)}
              <button
                type="button"
                onClick={() => removeToken(selectedValue)}
                disabled={disabled}
                className="qb-tag-remove"
                aria-label={`Remove ${findLabelForValue(fieldValues, selectedValue)}`}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      <span className="qb-sr-only" aria-live="polite">
        {selectedValues.length} {fieldLabel} value{selectedValues.length === 1 ? '' : 's'} selected
      </span>
    </div>
  );
}

// Syntax highlighting for query preview
function highlightQuery(query: string): string {
  if (!query) return '';

  const escapeHtml = (str: string) =>
    str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // Patterns for different token types
  const patterns: { regex: RegExp; className: string }[] = [
    // Template syntax [[template:name]]
    { regex: /\[\[template:[^\]]+\]\]/, className: 'qb-hl-template' },
    // Feature syntax [[feature:name]]
    { regex: /\[\[feature:[^\]]+\]\]/, className: 'qb-hl-feature' },
    // Quoted strings (values)
    { regex: /(["'])(?:(?!\1)[^\\]|\\.)*\1/, className: 'qb-hl-value' },
    // Keywords (AND, OR, etc)
    { regex: new RegExp(`\\b(${KEYWORDS.join('|')})\\b`, 'i'), className: 'qb-hl-keyword' },
    // Fields (known field names)
    { regex: new RegExp(`\\b(${FIELDS.map(f => f.id).join('|')})\\b`), className: 'qb-hl-field' },
    // Operators (order matters - longer first)
    { regex: /HAS NONE OF|HAS ALL OF|HAS ONE OF|NOT IN|HAS|!=|IN|=/i, className: 'qb-hl-operator' },
    // Parentheses
    { regex: /[()]/, className: 'qb-hl-paren' },
  ];

  let result = '';
  let remaining = query;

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
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 9);
}

function createCondition(conjunction: Conjunction = 'AND'): Condition {
  return {
    type: 'condition',
    id: generateId(),
    field: FIELDS[0]?.id || 'tenants',
    operator: '=',
    value: '',
    conjunction,
  };
}

function createFeature(featureName: string, featureLabel: string, conjunction: Conjunction = 'AND'): Feature {
  return {
    type: 'feature',
    id: generateId(),
    featureName,
    featureLabel,
    conjunction,
  };
}

function createConditionFromTemplate(template: typeof TEMPLATES[0], conjunction: Conjunction = 'AND'): Condition {
  return {
    type: 'condition',
    id: generateId(),
    field: template.field,
    operator: template.operator,
    value: template.value,
    conjunction,
  };
}

// Parse a query string back into items structure
function parseQueryToItems(query: string): QueryItem[] {
  if (!query || !query.trim()) {
    return [createCondition('AND')];
  }

  const remaining = query.trim();

  // Helper to extract quoted or unquoted value
  const extractValue = (str: string): { value: string; rest: string } => {
    str = str.trim();
    if (str.startsWith('"')) {
      const endQuote = str.indexOf('"', 1);
      if (endQuote > 0) {
        return { value: str.substring(1, endQuote), rest: str.substring(endQuote + 1).trim() };
      }
    }
    if (str.startsWith("'")) {
      const endQuote = str.indexOf("'", 1);
      if (endQuote > 0) {
        return { value: str.substring(1, endQuote), rest: str.substring(endQuote + 1).trim() };
      }
    }
    // Unquoted - read until space or end
    const match = str.match(/^(\S+)/);
    if (match) {
      return { value: match[1], rest: str.substring(match[1].length).trim() };
    }
    return { value: str, rest: '' };
  };

  // Simple tokenizer - split by AND/OR while preserving groups
  const parseConditions = (input: string, defaultConjunction: Conjunction = 'AND'): QueryItem[] => {
    const result: QueryItem[] = [];
    let str = input.trim();
    let currentConjunction: Conjunction = defaultConjunction;

    while (str.length > 0) {
      str = str.trim();

      // Check for conjunction at start
      if (str.toUpperCase().startsWith('AND NOT ')) {
        currentConjunction = 'AND NOT';
        str = str.substring(8).trim();
        continue;
      }
      if (str.toUpperCase().startsWith('AND ')) {
        currentConjunction = 'AND';
        str = str.substring(4).trim();
        continue;
      }
      if (str.toUpperCase().startsWith('OR ')) {
        currentConjunction = 'OR';
        str = str.substring(3).trim();
        continue;
      }

      // Check for feature syntax [[feature:name]]
      const featureMatch = str.match(/^\[\[feature:([^\]]+)\]\]/);
      if (featureMatch) {
        const featureName = featureMatch[1];
        const featureDef = FEATURES.find(f => f.name === featureName);
        result.push({
          type: 'feature',
          id: generateId(),
          featureName,
          featureLabel: featureDef?.label || featureName,
          conjunction: result.length === 0 ? 'AND' : currentConjunction,
        });
        str = str.substring(featureMatch[0].length).trim();
        currentConjunction = 'AND';
        continue;
      }

      // Check for group (parentheses)
      if (str.startsWith('(')) {
        let depth = 1;
        let i = 1;
        while (i < str.length && depth > 0) {
          if (str[i] === '(') depth++;
          if (str[i] === ')') depth--;
          i++;
        }
        const groupContent = str.substring(1, i - 1);
        const groupItems = parseConditions(groupContent, 'AND');
        if (groupItems.length > 0) {
          result.push({
            type: 'group',
            id: generateId(),
            conjunction: result.length === 0 ? 'AND' : currentConjunction,
            items: groupItems,
          });
        }
        str = str.substring(i).trim();
        currentConjunction = 'AND';
        continue;
      }

      // Parse a condition: field operator value
      const fieldMatch = str.match(/^(\w+)\s*/);
      if (!fieldMatch) break;

      const field = fieldMatch[1];
      str = str.substring(fieldMatch[0].length).trim();

      // Match operator - order matters (longer operators first)
      const opMatch = str.match(/^(HAS NONE OF|HAS ALL OF|HAS ONE OF|NOT IN|HAS|!=|IN|=)\s*/i);
      if (!opMatch) break;

      const operator = opMatch[1].toUpperCase();
      str = str.substring(opMatch[0].length).trim();

      // Extract value - handle multi-value format ("val1", "val2")
      let value = '';
      if (str.startsWith('(')) {
        // Multi-value format: ("value1", "value2")
        const closeParenIndex = str.indexOf(')');
        if (closeParenIndex > 0) {
          const multiValueStr = str.substring(1, closeParenIndex);
          // Extract all quoted values
          const valueMatches = multiValueStr.match(/"([^"]+)"/g);
          if (valueMatches) {
            value = valueMatches.map(v => v.slice(1, -1)).join(', ');
          }
          str = str.substring(closeParenIndex + 1).trim();
        }
      } else {
        // Single value
        const { value: extractedValue, rest } = extractValue(str);
        // Remove surrounding quotes if present
        value = extractedValue.replace(/^["']|["']$/g, '');
        str = rest;
      }

      result.push({
        type: 'condition',
        id: generateId(),
        field,
        operator,
        value,
        conjunction: result.length === 0 ? 'AND' : currentConjunction,
      });

      currentConjunction = 'AND';
    }

    return result.length > 0 ? result : [createCondition('AND')];
  };

  return parseConditions(remaining);
}

export function QueryBuilder({ value = '', onChange, disabled = false, onItemsChange }: QueryBuilderProps) {
  const [items, setItems] = useState<QueryItem[]>([createCondition('AND')]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [justDroppedId, setJustDroppedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importQuery, setImportQuery] = useState('');
  const [importError, setImportError] = useState('');
  const initializedRef = useRef(false);

  // Update items when value prop changes (e.g., from Acoustic)
  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      if (value && value.trim()) {
        const parsed = parseQueryToItems(value);
        setItems(parsed);
      }
    }
  }, [value]);

  // Notify parent when items change (for height adjustment)
  useEffect(() => {
    if (onItemsChange) {
      // Small delay to let DOM update first
      const timer = setTimeout(onItemsChange, 50);
      return () => clearTimeout(timer);
    }
  }, [items, onItemsChange]);

  // Format value(s) according to language rules - always wrap in double quotes
  const formatValue = (value: string, operator: string): string => {
    const values = parseStoredValues(value);

    if (isMultiValueOperator(operator) && values.length > 0) {
      // Format as: ("value1", "value2", "value3")
      const quotedValues = values.map(v => `"${v}"`).join(', ');
      return `(${quotedValues})`;
    }

    // Single value - always wrap in double quotes
    return `"${value}"`;
  };

  // Build query string recursively
  const buildQueryFromItems = (itemList: QueryItem[]): string => {
    const parts: string[] = [];

    itemList.forEach((item, index) => {
      let part = '';

      if (item.type === 'condition') {
        if (!item.field || !item.value) return;
        const formattedValue = formatValue(item.value, item.operator);
        part = `${item.field} ${item.operator} ${formattedValue}`;
      } else if (item.type === 'group') {
        const groupContent = buildQueryFromItems(item.items);
        if (!groupContent) return;
        part = `(${groupContent})`;
      } else if (item.type === 'feature') {
        part = `[[feature:${item.featureName}]]`;
      }

      if (part) {
        if (index === 0 || parts.length === 0) {
          parts.push(part);
        } else {
          parts.push(`${item.conjunction} ${part}`);
        }
      }
    });

    return parts.join(' ');
  };

  // Update items and notify parent
  const updateItems = (newItems: QueryItem[]) => {
    setItems(newItems);
    onChange(buildQueryFromItems(newItems));
  };

  // Find item by id recursively
  const findItemById = (itemList: QueryItem[], id: string): QueryItem | null => {
    for (const item of itemList) {
      if (item.id === id) return item;
      if (item.type === 'group') {
        const found = findItemById(item.items, id);
        if (found) return found;
      }
    }
    return null;
  };

  // Update item anywhere in tree
  const updateItemInTree = (itemList: QueryItem[], id: string, updates: Partial<Condition | Group>): QueryItem[] => {
    return itemList.map(item => {
      if (item.id === id) {
        return { ...item, ...updates } as QueryItem;
      }
      if (item.type === 'group') {
        return { ...item, items: updateItemInTree(item.items, id, updates) };
      }
      return item;
    });
  };

  // Remove item from tree
  const removeItemFromTree = (itemList: QueryItem[], id: string): QueryItem[] => {
    return itemList
      .filter(item => item.id !== id)
      .map(item => {
        if (item.type === 'group') {
          return { ...item, items: removeItemFromTree(item.items, id) };
        }
        return item;
      });
  };

  // Add item to group
  const addItemToGroup = (itemList: QueryItem[], groupId: string, newItem: QueryItem): QueryItem[] => {
    return itemList.map(item => {
      if (item.type === 'group' && item.id === groupId) {
        return { ...item, items: [...item.items, newItem] };
      }
      if (item.type === 'group') {
        return { ...item, items: addItemToGroup(item.items, groupId, newItem) };
      }
      return item;
    });
  };

  // Remove empty groups
  const cleanEmptyGroups = (itemList: QueryItem[]): QueryItem[] => {
    return itemList
      .map(item => {
        if (item.type === 'group') {
          const cleanedItems = cleanEmptyGroups(item.items);
          return { ...item, items: cleanedItems };
        }
        return item;
      })
      .filter(item => {
        if (item.type === 'group' && item.items.length === 0) return false;
        return true;
      });
  };

  // Actions
  const copyQueryToClipboard = () => {
    const query = buildQueryFromItems(items);

    // Fallback for iframes where navigator.clipboard is restricted
    const fallbackCopy = (text: string) => {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      textarea.style.top = '-9999px';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.error('Copy failed:', err);
      }
      document.body.removeChild(textarea);
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(query).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }).catch(() => {
        fallbackCopy(query);
      });
    } else {
      fallbackCopy(query);
    }
  };

  const openImportModal = () => {
    setImportQuery('');
    setImportError('');
    setShowImportModal(true);
  };

  const handleImportQuery = () => {
    if (!importQuery.trim()) {
      setImportError('Please enter a query');
      return;
    }

    try {
      const parsed = parseQueryToItems(importQuery.trim());
      // Check if parsing resulted in valid items (not just a default empty condition)
      const hasValidContent = parsed.some(item => {
        if (item.type === 'condition') {
          return item.field && item.value;
        }
        if (item.type === 'feature') {
          return item.featureName;
        }
        if (item.type === 'group') {
          return item.items.length > 0;
        }
        return false;
      });

      if (!hasValidContent) {
        setImportError('Could not parse query. Please check the syntax.');
        return;
      }

      setItems(parsed);
      onChange(buildQueryFromItems(parsed));
      setShowImportModal(false);
      setImportQuery('');
      setImportError('');
    } catch {
      setImportError('Invalid query syntax. Please check and try again.');
    }
  };

  const addConditionToRoot = () => {
    updateItems([...items, createCondition('AND')]);
  };

  const addGroupToRoot = () => {
    const newGroup: Group = {
      type: 'group',
      id: generateId(),
      conjunction: 'AND',
      items: [createCondition('AND')],
    };
    updateItems([...items, newGroup]);
  };

  const addTemplateToRoot = (templateId: string) => {
    const template = TEMPLATES.find(t => t.id === templateId);
    if (template) {
      const conjunction = items.length > 0 ? 'AND' : 'AND';
      updateItems([...items, createConditionFromTemplate(template, conjunction)]);
    }
  };

  const addFeatureToRoot = (featureId: string) => {
    const feature = FEATURES.find(f => f.id === featureId);
    if (feature) {
      const conjunction = items.length > 0 ? 'AND' : 'AND';
      updateItems([...items, createFeature(feature.name, feature.label, conjunction)]);
    }
  };

  const addConditionToGroup = (groupId: string) => {
    updateItems(addItemToGroup(items, groupId, createCondition('AND')));
  };

  const addGroupToGroup = (parentGroupId: string) => {
    const newGroup: Group = {
      type: 'group',
      id: generateId(),
      conjunction: 'AND',
      items: [createCondition('AND')],
    };
    updateItems(addItemToGroup(items, parentGroupId, newGroup));
  };

  const removeItem = (id: string) => {
    if (items.length === 1 && items[0].id === id) return;

    let newItems = removeItemFromTree(items, id);
    newItems = cleanEmptyGroups(newItems);

    if (newItems.length === 0) {
      newItems = [createCondition('AND')];
    }

    updateItems(newItems);
  };

  const updateItem = (id: string, updates: Partial<Condition | Group>) => {
    updateItems(updateItemInTree(items, id, updates));
  };

  // ========== DRAG AND DROP ==========

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, id: string) => {
    setDraggedId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, targetId?: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (targetId && targetId !== draggedId) {
      setDragOverId(targetId);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    // Only clear if leaving the element entirely (not entering a child)
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setDragOverId(null);
    }
  };

  const triggerDropAnimation = (id: string) => {
    setJustDroppedId(id);
    setTimeout(() => setJustDroppedId(null), 500);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetId: string) => {
    e.preventDefault();

    if (!draggedId || draggedId === targetId) {
      setDragOverId(null);
      return;
    }

    const draggedItem = findItemById(items, draggedId);
    if (!draggedItem) return;

    // Deep clone
    const clonedItem: QueryItem = JSON.parse(JSON.stringify(draggedItem));

    // Remove from old position
    let newItems = removeItemFromTree(items, draggedId);

    // Find target and insert before it
    const insertBefore = (itemList: QueryItem[]): QueryItem[] => {
      const result: QueryItem[] = [];
      for (const item of itemList) {
        if (item.id === targetId) {
          result.push(clonedItem);
        }
        if (item.type === 'group') {
          result.push({ ...item, items: insertBefore(item.items) });
        } else {
          result.push(item);
        }
      }
      return result;
    };

    newItems = insertBefore(newItems);
    newItems = cleanEmptyGroups(newItems);

    if (newItems.length === 0) {
      newItems = [createCondition('AND')];
    }

    updateItems(newItems);
    setDraggedId(null);
    setDragOverId(null);
    triggerDropAnimation(draggedId);
  };

  const handleDropIntoGroup = (e: React.DragEvent<HTMLDivElement>, groupId: string) => {
    e.preventDefault();
    e.stopPropagation();

    if (!draggedId || draggedId === groupId) {
      setDragOverId(null);
      return;
    }

    const draggedItem = findItemById(items, draggedId);
    if (!draggedItem) return;

    const clonedItem: QueryItem = JSON.parse(JSON.stringify(draggedItem));

    let newItems = removeItemFromTree(items, draggedId);
    newItems = addItemToGroup(newItems, groupId, clonedItem);
    newItems = cleanEmptyGroups(newItems);

    updateItems(newItems);
    setDraggedId(null);
    setDragOverId(null);
    triggerDropAnimation(draggedId);
  };

  // Render a condition
  const renderCondition = (condition: Condition, index: number) => {
    const isDragging = draggedId === condition.id;
    const isDragOver = dragOverId === condition.id && !isDragging;
    const isJustDropped = justDroppedId === condition.id;
    const field = getFieldDefinition(condition.field);
    const isLegacyField = !FIELDS.some(availableField => availableField.id === condition.field);

    return (
      <div
        key={condition.id}
        className={`qb-row ${isDragging ? 'dragging' : ''} ${isDragOver ? 'drag-over' : ''} ${isJustDropped ? 'just-dropped' : ''}`}
        onDragOver={(e) => handleDragOver(e, condition.id)}
        onDragLeave={handleDragLeave}
        onDrop={(e) => handleDrop(e, condition.id)}
      >
        <div
          className="qb-drag-handle"
          draggable
          onDragStart={(e) => handleDragStart(e, condition.id)}
          onDragEnd={handleDragEnd}
        >
          <GripVertical size={16} />
        </div>

      {index > 0 && (
        <select
          value={condition.conjunction}
          onChange={(e) => updateItem(condition.id, { conjunction: e.target.value as Conjunction })}
          disabled={disabled}
          className="qb-conjunction"
          aria-label="Condition conjunction"
        >
          <option value="AND">AND</option>
          <option value="OR">OR</option>
          <option value="AND NOT">AND NOT</option>
        </select>
      )}

      <select
        value={condition.field}
        onChange={(e) => updateItem(condition.id, { field: e.target.value, value: '' })}
        disabled={disabled}
        className="qb-field"
        aria-label="Condition field"
      >
        {isLegacyField && (
          <option value={field.id}>{field.label}</option>
        )}
        {FIELDS.map(f => (
          <option key={f.id} value={f.id}>{f.label}</option>
        ))}
      </select>

      <select
        value={condition.operator}
        onChange={(e) => updateItem(condition.id, { operator: e.target.value })}
        disabled={disabled}
        className="qb-operator"
        aria-label="Condition operator"
      >
        {OPERATORS.map(op => (
          <option key={op.id} value={op.id}>{op.label}</option>
        ))}
      </select>

      <ConditionValueInput
        conditionId={condition.id}
        field={field}
        operator={condition.operator}
        value={condition.value}
        disabled={disabled}
        onChange={(nextValue) => updateItem(condition.id, { value: nextValue })}
      />

      <button
        onClick={() => removeItem(condition.id)}
        disabled={disabled}
        className="qb-remove"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
  };

  // Render a feature
  const renderFeature = (feature: Feature, index: number) => {
    const isDragging = draggedId === feature.id;
    const isDragOver = dragOverId === feature.id && !isDragging;
    const isJustDropped = justDroppedId === feature.id;

    return (
      <div
        key={feature.id}
        className={`qb-row qb-feature-row ${isDragging ? 'dragging' : ''} ${isDragOver ? 'drag-over' : ''} ${isJustDropped ? 'just-dropped' : ''}`}
        onDragOver={(e) => handleDragOver(e, feature.id)}
        onDragLeave={handleDragLeave}
        onDrop={(e) => handleDrop(e, feature.id)}
      >
        <div
          className="qb-drag-handle"
          draggable
          onDragStart={(e) => handleDragStart(e, feature.id)}
          onDragEnd={handleDragEnd}
        >
          <GripVertical size={16} />
        </div>

        {index > 0 && (
          <select
            value={feature.conjunction}
            onChange={(e) => updateItem(feature.id, { conjunction: e.target.value as Conjunction })}
            disabled={disabled}
            className="qb-conjunction"
            aria-label="Feature conjunction"
          >
            <option value="AND">AND</option>
            <option value="OR">OR</option>
            <option value="AND NOT">AND NOT</option>
          </select>
        )}

        <div className="qb-feature-badge">
          <span className="qb-feature-icon">⚡</span>
          <span className="qb-feature-label">{feature.featureLabel}</span>
          <span className="qb-feature-name">[[feature:{feature.featureName}]]</span>
        </div>

        <button
          onClick={() => removeItem(feature.id)}
          disabled={disabled}
          className="qb-remove"
        >
          <Trash2 size={16} />
        </button>
      </div>
    );
  };

  // Render a group
  const renderGroup = (group: Group, index: number) => {
    const isDragging = draggedId === group.id;
    const isDragOver = dragOverId === group.id && !isDragging;
    const isJustDropped = justDroppedId === group.id;

    return (
      <div
        key={group.id}
        className={`qb-group ${isDragging ? 'dragging' : ''} ${isDragOver ? 'drag-over' : ''} ${isJustDropped ? 'just-dropped' : ''}`}
    >
      <div className="qb-group-header-row">
        <div
          className="qb-drag-handle"
          draggable
          onDragStart={(e) => handleDragStart(e, group.id)}
          onDragEnd={handleDragEnd}
        >
          <GripVertical size={16} />
        </div>

        {index > 0 && (
          <select
            value={group.conjunction}
            onChange={(e) => updateItem(group.id, { conjunction: e.target.value as Conjunction })}
            disabled={disabled}
            className="qb-conjunction qb-group-conjunction"
            aria-label="Group conjunction"
          >
            <option value="AND">AND</option>
            <option value="OR">OR</option>
            <option value="AND NOT">AND NOT</option>
          </select>
        )}
      </div>

      <div className="qb-group-box">
        <div className="qb-group-header">
          <span className="qb-group-label">Group</span>
          <button
            onClick={() => removeItem(group.id)}
            disabled={disabled}
            className="qb-remove"
          >
            <X size={16} />
          </button>
        </div>

        <div
          className="qb-group-content"
          onDragOver={(e) => handleDragOver(e)}
          onDrop={(e) => handleDropIntoGroup(e, group.id)}
        >
          {group.items.map((item, i) =>
            item.type === 'condition'
              ? renderCondition(item, i)
              : item.type === 'feature'
              ? renderFeature(item, i)
              : renderGroup(item, i)
          )}

          <div className="qb-group-actions">
            <button
              onClick={() => addConditionToGroup(group.id)}
              disabled={disabled}
              className="qb-add-small"
            >
              <Plus size={14} /> Condition
            </button>
            <button
              onClick={() => addGroupToGroup(group.id)}
              disabled={disabled}
              className="qb-add-small qb-add-nested-group"
            >
              <Plus size={14} /> Group
            </button>
          </div>
        </div>
      </div>
    </div>
  );
  };

  return (
    <div className={`query-builder ${disabled ? 'disabled' : ''}`}>
      <div className="qb-header">
        <div className="qb-title">Query Builder</div>
      </div>

      <div className="qb-content">
        {items.map((item, index) =>
          item.type === 'condition'
            ? renderCondition(item, index)
            : item.type === 'feature'
            ? renderFeature(item, index)
            : renderGroup(item, index)
        )}

        <div className="qb-actions">
          <button onClick={addConditionToRoot} disabled={disabled} className="qb-add">
            <Plus size={16} /> Add Condition
          </button>
          <button onClick={addGroupToRoot} disabled={disabled} className="qb-add qb-add-group">
            <Plus size={16} /> Add Group
          </button>
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) {
                addTemplateToRoot(e.target.value);
                e.target.value = '';
              }
            }}
            disabled={disabled}
            className="qb-preset-select qb-template-select"
          >
            <option value="">+ Add Template</option>
            {TEMPLATES.map(t => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) {
                addFeatureToRoot(e.target.value);
                e.target.value = '';
              }
            }}
            disabled={disabled}
            className="qb-preset-select qb-feature-select"
          >
            <option value="">+ Add Feature</option>
            {FEATURES.map(f => (
              <option key={f.id} value={f.id}>{f.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="qb-preview">
        <div className="qb-preview-actions">
          <button
            onClick={openImportModal}
            className="qb-preview-btn"
            title="Import query"
            disabled={disabled}
          >
            <ClipboardPaste size={14} />
          </button>
          <button
            onClick={copyQueryToClipboard}
            className={`qb-preview-btn ${copied ? 'copied' : ''}`}
            title={copied ? 'Copied!' : 'Copy query'}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
        </div>
        <span
          className="qb-preview-code"
          dangerouslySetInnerHTML={{
            __html: highlightQuery(buildQueryFromItems(items)) || '<span class="qb-hl-empty">(empty)</span>'
          }}
        />
      </div>

      {showImportModal && (
        <div className="qb-modal-overlay" onClick={() => setShowImportModal(false)}>
          <div className="qb-modal" onClick={(e) => e.stopPropagation()}>
            <div className="qb-modal-header">
              <h3>Import Query</h3>
              <button onClick={() => setShowImportModal(false)} className="qb-modal-close">
                <X size={18} />
              </button>
            </div>
            <div className="qb-modal-body">
              <p className="qb-modal-hint">Paste your query below. Example format:</p>
              <code className="qb-modal-example">environment = "PROD" AND tenants = "example.com"</code>
              <textarea
                value={importQuery}
                onChange={(e) => {
                  setImportQuery(e.target.value);
                  setImportError('');
                }}
                placeholder='e.g., environment = "PROD" AND isAuthenticated = "Yes"'
                className="qb-modal-textarea"
                rows={5}
                autoFocus
              />
              {importError && <div className="qb-modal-error">{importError}</div>}
            </div>
            <div className="qb-modal-footer">
              <button onClick={() => setShowImportModal(false)} className="qb-modal-btn qb-modal-btn-cancel">
                Cancel
              </button>
              <button onClick={handleImportQuery} className="qb-modal-btn qb-modal-btn-import">
                Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
