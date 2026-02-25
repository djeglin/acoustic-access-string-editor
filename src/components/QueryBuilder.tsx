import { useState, useEffect, useRef } from 'react';
import './QueryBuilder.css';
import { Plus, Trash2, GripVertical, X } from 'lucide-react';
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
  conjunction: 'AND' | 'OR';
}

// A group contains multiple items (conditions or nested groups)
interface Group {
  type: 'group';
  id: string;
  conjunction: 'AND' | 'OR';
  items: QueryItem[];
}

type QueryItem = Condition | Group;

// Load configuration from JSON file
const FIELDS = filterConfig.fields;
const OPERATORS = filterConfig.operators;
const KEYWORDS = filterConfig.keywords;

// Syntax highlighting for query preview
function highlightQuery(query: string): string {
  if (!query) return '';

  const escapeHtml = (str: string) =>
    str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // Patterns for different token types
  const patterns: { regex: RegExp; className: string }[] = [
    // Quoted strings (values)
    { regex: /(["'])(?:(?!\1)[^\\]|\\.)*\1/, className: 'qb-hl-value' },
    // Keywords (AND, OR, etc)
    { regex: new RegExp(`\\b(${KEYWORDS.join('|')})\\b`, 'i'), className: 'qb-hl-keyword' },
    // Fields (known field names)
    { regex: new RegExp(`\\b(${FIELDS.map(f => f.id).join('|')})\\b`), className: 'qb-hl-field' },
    // Operators
    { regex: /!=|>=|<=|=|>|<|CONTAINS|NOT IN|IN/i, className: 'qb-hl-operator' },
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

function createCondition(conjunction: 'AND' | 'OR' = 'AND'): Condition {
  return {
    type: 'condition',
    id: generateId(),
    field: FIELDS[0]?.id || 'tenants',
    operator: '=',
    value: '',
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
  const parseConditions = (input: string, defaultConjunction: 'AND' | 'OR' = 'AND'): QueryItem[] => {
    const result: QueryItem[] = [];
    let str = input.trim();
    let currentConjunction: 'AND' | 'OR' = defaultConjunction;

    while (str.length > 0) {
      str = str.trim();

      // Check for conjunction at start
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

      // Match operator
      const opMatch = str.match(/^(!=|NOT IN|IN|=|CONTAINS)\s*/i);
      if (!opMatch) break;

      const operator = opMatch[1].toUpperCase();
      str = str.substring(opMatch[0].length).trim();

      // Extract value
      const { value, rest } = extractValue(str);
      str = rest;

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

  // Build query string recursively
  const buildQueryFromItems = (itemList: QueryItem[]): string => {
    const parts: string[] = [];

    itemList.forEach((item, index) => {
      let part = '';

      if (item.type === 'condition') {
        if (!item.field || !item.value) return;
        const val = item.value.includes(' ') ? `"${item.value}"` : item.value;
        part = `${item.field} ${item.operator} ${val}`;
      } else if (item.type === 'group') {
        const groupContent = buildQueryFromItems(item.items);
        if (!groupContent) return;
        part = `(${groupContent})`;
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
    console.log('DRAG START:', id);
    setDraggedId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };

  const handleDragEnd = () => {
    console.log('DRAG END');
    setDraggedId(null);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetId: string) => {
    e.preventDefault();
    console.log('DROP:', draggedId, 'onto', targetId);

    if (!draggedId || draggedId === targetId) return;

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
  };

  const handleDropIntoGroup = (e: React.DragEvent<HTMLDivElement>, groupId: string) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('DROP INTO GROUP:', draggedId, 'into', groupId);

    if (!draggedId || draggedId === groupId) return;

    const draggedItem = findItemById(items, draggedId);
    if (!draggedItem) return;

    const clonedItem: QueryItem = JSON.parse(JSON.stringify(draggedItem));

    let newItems = removeItemFromTree(items, draggedId);
    newItems = addItemToGroup(newItems, groupId, clonedItem);
    newItems = cleanEmptyGroups(newItems);

    updateItems(newItems);
    setDraggedId(null);
  };

  // Render a condition
  const renderCondition = (condition: Condition, index: number) => (
    <div
      key={condition.id}
      className={`qb-row ${draggedId === condition.id ? 'dragging' : ''}`}
      onDragOver={handleDragOver}
      onDrop={(e) => handleDrop(e, condition.id)}
    >
      {index > 0 && (
        <select
          value={condition.conjunction}
          onChange={(e) => updateItem(condition.id, { conjunction: e.target.value as 'AND' | 'OR' })}
          disabled={disabled}
          className="qb-conjunction"
        >
          <option value="AND">AND</option>
          <option value="OR">OR</option>
        </select>
      )}

      <div
        className="qb-drag-handle"
        draggable
        onDragStart={(e) => handleDragStart(e, condition.id)}
        onDragEnd={handleDragEnd}
      >
        <GripVertical size={16} />
      </div>

      <select
        value={condition.field}
        onChange={(e) => updateItem(condition.id, { field: e.target.value, value: '' })}
        disabled={disabled}
        className="qb-field"
      >
        {FIELDS.map(f => (
          <option key={f.id} value={f.id}>{f.label}</option>
        ))}
      </select>

      <select
        value={condition.operator}
        onChange={(e) => updateItem(condition.id, { operator: e.target.value })}
        disabled={disabled}
        className="qb-operator"
      >
        {OPERATORS.map(op => (
          <option key={op.id} value={op.id}>{op.label}</option>
        ))}
      </select>

      {(() => {
        const field = FIELDS.find(f => f.id === condition.field);
        const values = field?.values || [];
        const selectedValues = condition.value ? condition.value.split(',').map(v => v.trim()).filter(Boolean) : [];

        return (
          <div className="qb-multiselect">
            {selectedValues.length > 0 && (
              <div className="qb-selected-tags">
                {selectedValues.map(v => (
                  <span key={v} className="qb-tag">
                    {v}
                    <button
                      type="button"
                      onClick={() => {
                        const updated = selectedValues.filter(sv => sv !== v).join(', ');
                        updateItem(condition.id, { value: updated });
                      }}
                      disabled={disabled}
                      className="qb-tag-remove"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <select
              value=""
              onChange={(e) => {
                const newVal = e.target.value;
                if (newVal && !selectedValues.includes(newVal)) {
                  const updated = [...selectedValues, newVal].join(', ');
                  updateItem(condition.id, { value: updated });
                }
              }}
              disabled={disabled}
              className="qb-value-select"
            >
              <option value="">
                {selectedValues.length > 0 ? '+ Add more...' : 'Select values...'}
              </option>
              {values.filter(v => !selectedValues.includes(v)).map(v => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
        );
      })()}

      <button
        onClick={() => removeItem(condition.id)}
        disabled={disabled}
        className="qb-remove"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );

  // Render a group
  const renderGroup = (group: Group, index: number) => (
    <div
      key={group.id}
      className={`qb-group ${draggedId === group.id ? 'dragging' : ''}`}
    >
      {index > 0 && (
        <select
          value={group.conjunction}
          onChange={(e) => updateItem(group.id, { conjunction: e.target.value as 'AND' | 'OR' })}
          disabled={disabled}
          className="qb-conjunction qb-group-conjunction"
        >
          <option value="AND">AND</option>
          <option value="OR">OR</option>
        </select>
      )}

      <div className="qb-group-box">
        <div className="qb-group-header">
          <div
            className="qb-drag-handle"
            draggable
            onDragStart={(e) => handleDragStart(e, group.id)}
            onDragEnd={handleDragEnd}
          >
            <GripVertical size={16} />
          </div>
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
          onDragOver={handleDragOver}
          onDrop={(e) => handleDropIntoGroup(e, group.id)}
        >
          {group.items.map((item, i) =>
            item.type === 'condition'
              ? renderCondition(item, i)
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

  return (
    <div className={`query-builder ${disabled ? 'disabled' : ''}`}>
      <div className="qb-header">
        <div className="qb-title">Query Builder</div>
      </div>

      <div className="qb-content">
        {items.map((item, index) =>
          item.type === 'condition'
            ? renderCondition(item, index)
            : renderGroup(item, index)
        )}

        <div className="qb-actions">
          <button onClick={addConditionToRoot} disabled={disabled} className="qb-add">
            <Plus size={16} /> Add Condition
          </button>
          <button onClick={addGroupToRoot} disabled={disabled} className="qb-add qb-add-group">
            <Plus size={16} /> Add Group
          </button>
        </div>
      </div>

      <div className="qb-preview">
        <span
          className="qb-preview-code"
          dangerouslySetInnerHTML={{
            __html: highlightQuery(buildQueryFromItems(items)) || '<span class="qb-hl-empty">(empty)</span>'
          }}
        />
      </div>
    </div>
  );
}
