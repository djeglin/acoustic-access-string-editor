# Prioritised Todo Backlog

This is a first pass at prioritising and grouping the current todo list into workstreams that can actually be planned and delivered.

## Priority 1

### Repo ownership and continuity

- Todo 8: Move the repo into a WTW-owned GitHub repo urgently.
- Why this is first: it reduces delivery risk immediately and makes every later change safer to collaborate on.
- Plan: [Move to a WTW-owned GitHub repo](./plans/01-repo-transfer-to-wtw-github.md)

## Priority 2

### Reusable definition model and feature taxonomy

- Todo 2: Decide what kinds of shared definitions belong in the reusable abstraction.
- Todo 3: Reduce regression effort by centralising volatile logic.
- Todo 5: Decide feature categories.
- Todo 12: Prevent the feature list from becoming unwieldy.
- Why this comes next: the data model needs to settle before we wire more of the UI and config around it.
- Plan: [Definitions, features, and reuse](./plans/02-definitions-features-and-reuse.md)
- Supporting reference: [Access group reuse options](./reference/access-group-reuse-options.md)

### Dynamic values and Acoustic-backed retrieval

- Todo 1: Replace hard-coded allowed values where that is no longer safe.
- Todo 7: Define how features are retrieved from Acoustic for the query-builder UI.
- Why this comes next: the current hard-coded data is fine for prototyping, but it blocks the reusable-definition direction from becoming real.
- Plan: [Dynamic values and Acoustic data sources](./plans/03-dynamic-values-and-acoustic-data-sources.md)

## Priority 3

### Templates and personal authoring shortcuts

- Todo 4: Decide which templates are actually useful.
- Todo 6: Move user-defined templates toward local storage rather than central governance.
- Why this sits after the definition work: templates should be convenience on top of the shared model, not a competing source of truth.
- Plan: [Templates and per-user storage](./plans/04-templates-and-personal-storage.md)

## Priority 4

### Query-builder UX and scale

- Todo 9: Explore popover-based editing for large rule sets.
- Todo 10: Make the UI genuinely bi-directional.
- Todo 11: Replace the value select with a combo-box approach when the list is large or partially freeform.
- Why this is later: these changes will be easier to design once the shared model and data-source strategy are clearer.
- Plan: [Query builder UX, performance, and editing flow](./plans/05-query-builder-ux-performance.md)

## Original Item Mapping

1. Dynamic values and Acoustic-backed retrieval
2. Reusable definition model and feature taxonomy
3. Reusable definition model and feature taxonomy
4. Templates and personal authoring shortcuts
5. Reusable definition model and feature taxonomy
6. Templates and personal authoring shortcuts
7. Dynamic values and Acoustic-backed retrieval
8. Repo ownership and continuity
9. Query-builder UX and scale
10. Query-builder UX and scale
11. Query-builder UX and scale
12. Reusable definition model and feature taxonomy
