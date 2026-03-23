# Claude Context

## Overview

This is a custom UI extension for Acoustic CMS that provides a visual query builder interface. It allows CMS users to build complex filtering queries through a drag-and-drop interface instead of writing raw query syntax.

**Business Domain:** Pension/financial services with multi-tenant support (50+ client environments).

## Tech Stack

| Category | Technology | Version |
|----------|------------|---------|
| Framework | React | 18.2 |
| Language | TypeScript | 5.3 |
| Build Tool | Vite | 5.0 |
| Code Editor | Monaco Editor | 0.55 |
| Icons | Lucide React | 0.575 |
| CMS SDK | @acoustic-content/ui-extensions | 1.3.8 |

## Deployment

To deploy to Acoustic CMS, run:
```bash
npm run deploy
```

This script:
1. Builds the project with `npm run build`
2. Moves index.html to dist/assets/ and fixes paths
3. Pushes to Acoustic using wchtools with API key from `.env`

## Environment Variables

The `.env` file contains:
- `ACOUSTIC_API_URL` - The Acoustic Content API URL
- `ACOUSTIC_API_KEY` - API key for wchtools authentication

## Project Structure

- `src/hooks/useAcousticExtension.ts` - Core SDK integration hook for Acoustic UI Extensions
- `src/components/QueryBuilder.tsx` - Main query builder UI component
- `wch-assets/` - Acoustic CMS assets and type definitions
- `dist/` - Build output directory

## Key Implementation Notes

- The extension is fully dynamic with no hardcoded values
- Uses `@acoustic-content/ui-extensions` SDK for communication with Acoustic CMS
- Recursive helpers handle any nested element structure depth
- Works when added to different content types with different element keys

## Extended Project Structure

```
src/
├── main.tsx                    # Entry point (routes to App or EditorPopup)
├── App.tsx                     # Main app with height management
├── EditorPopup.tsx             # Standalone popup mode for expanded editing
├── components/
│   ├── QueryBuilder.tsx        # Core query builder UI (conditions, groups, drag-drop)
│   ├── QueryBuilder.css
│   ├── QueryEditor.tsx         # Monaco editor wrapper
│   └── CompactPreview.tsx      # Query preview panel
├── hooks/
│   └── useAcousticExtension.ts # Acoustic SDK integration hook
├── editor/
│   ├── jqlLanguage.ts          # Custom JQL syntax highlighting
│   └── jqlAutocomplete.ts      # Monaco autocomplete provider
└── data/
    └── filterConfig.json       # Field definitions, operators, values
```

## Architecture

### Data Flow

```
Acoustic CMS (parent iframe)
       ↓ sdk.getElement() / sdk.setElement()
useAcousticExtension hook
       ↓ extractStringValue() / buildElementStructure()
App.tsx (height management via ResizeObserver)
       ↓ value, onChange, disabled
QueryBuilder.tsx
       ↓ parseQueryToItems() / buildQuery()
Visual UI (conditions + groups)
```

### Query Structure

```typescript
interface Condition {
  id: string;
  type: 'condition';
  field: string;
  operator: '=' | '!=' | 'IN' | 'NOT IN' | 'CONTAINS';
  value: string | string[];
  conjunction: 'AND' | 'OR';
}

interface Group {
  id: string;
  type: 'group';
  items: (Condition | Group)[];
  conjunction: 'AND' | 'OR';
}
```

### Query Format Examples

```
field = "value"
field = "value1" AND field2 = "value2"
(field = "value1" OR field = "value2") AND field3 = "value3"
field IN ("value1", "value2", "value3")
```

## Coding Conventions

### TypeScript

- Use interfaces for data structures (Condition, Group, FilterField)
- Prefer `const` over `let`
- Use explicit return types on exported functions
- No `any` types; use proper typing or generics

### React

- Functional components only
- Custom hooks for reusable logic (prefix with `use`)
- State colocation: keep state close to where it's used
- Use `useCallback` for callbacks passed to children
- Use `useMemo` for expensive computations

### Naming

- Components: PascalCase (`QueryBuilder.tsx`)
- Hooks: camelCase with `use` prefix (`useAcousticExtension.ts`)
- Utilities: camelCase (`extractStringValue`, `buildQuery`)
- CSS files: match component name (`QueryBuilder.css`)
- Interfaces: PascalCase, no `I` prefix

### CSS

- Component-scoped CSS files
- BEM-like naming: `.query-builder`, `.query-builder__condition`
- CSS custom properties for theming consistency

## Acoustic SDK Integration

### Key Methods

```typescript
sdk.getElement()                           // Get current element value
sdk.setElement(element)                    // Save element to CMS
sdk.getDefinition()                        // Get element definition (key, typeRef)
sdk.requestResizeFrame(height)             // Adjust iframe height
sdk.setValid(valid, showMessage, message)  // Validation feedback
sdk.on('contentUpdate', callback)          // Listen for external updates
```

### Element Structure Helpers

- `extractStringValue(element)` - Recursively extracts text value from nested groups
- `buildElementStructure(value, definition)` - Builds proper element format for SDK
- `updateNestedTextValue(element, value)` - Updates text inside group structures

## Filter Configuration

Edit `src/data/filterConfig.json` to add/modify filter fields:

```json
{
  "fields": [
    {
      "name": "fieldName",
      "label": "Display Label",
      "type": "select",
      "values": [
        { "label": "Display", "value": "actual_value" }
      ]
    }
  ]
}
```

**Field Types:**
- `select` - Single value dropdown
- `multiselect` - Multiple value selection (generates IN operator)
- `text` - Free text input

## Common Tasks

### Adding a New Filter Field

1. Add field definition to `src/data/filterConfig.json`
2. Include `name`, `label`, `type`, and `values` array
3. Redeploy with `npm run deploy`

### Modifying Query Operators

1. Edit operator definitions in `QueryBuilder.tsx`
2. Update `buildQuery()` and `parseQueryToItems()` functions
3. Update Monaco autocomplete in `src/editor/jqlAutocomplete.ts`

### Adjusting Iframe Height

Height is managed automatically via ResizeObserver in `App.tsx`:
- 20px threshold before triggering resize
- Minimum 500px height fallback
- Uses `sdk.requestResizeFrame(height)`

## Troubleshooting

### Extension not loading in Acoustic

- Check browser console for SDK connection errors
- Verify the element is configured as a UI Extension in Acoustic
- Ensure `isConnected` state is true before rendering main UI

### Query not saving

- Check that `sdk.setElement()` is being called
- Verify element structure matches expected format
- Check `buildElementStructure()` output in console

### Height not adjusting

- ResizeObserver may not trigger on hidden elements
- Check visibility change handler in `App.tsx`
- Minimum height is 500px
