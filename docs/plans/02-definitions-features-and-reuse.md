# Plan: Definitions, Features, And Reuse

## Covers

- Todo 2: definition modelling
- Todo 3: reducing regression effort
- Todo 5: feature categories
- Todo 12: avoiding an unwieldy feature list

## Problem Statement

The repo already has a `[[feature:name]]` concept in the query builder, but the current feature and template lists are hard-coded in the UI. That makes the abstraction useful for exploration, but not yet trustworthy as a shared source of truth.

The bigger design question is what belongs in a reusable definition at all:

- raw condition fragments such as tenant sets
- business concepts such as a journey or experience
- shared templates that pre-fill common starting conditions

If we do not draw those lines cleanly, the "features" bucket becomes a junk drawer and every future change gets more expensive.

## Recommendation

Split reusable concepts into three separate layers:

1. `Access Segment`
   Small reusable condition fragments such as tenant sets, member slices, or wording-flag groups.
2. `Access Feature`
   Business concepts composed from segments and conditions.
3. `Template`
   Authoring shortcuts that pre-fill the builder but are not themselves the canonical runtime definition.

This keeps "what the rule means" separate from "how authors start editing."

## Proposed Category Model

Start with a deliberately small category set for features:

- `tenant`
- `segment`
- `journey`
- `eligibility`
- `calculation`
- `content-behaviour`
- `migration`

We can collapse or extend later, but beginning with a small taxonomy keeps the picker usable and makes it easier to audit what each reusable item is for.

## Regression Strategy

The central idea is to make shared definitions the only place where volatile logic lives.

Examples:

- "HBOS" should not require tenant domains to be repeated across many consumer strings.
- "calculation success" should not require every consuming author to know the exact current condition set.

That means:

- consumer content should reference reusable tokens wherever the meaning is shared
- shared definitions should be versioned and validated centrally
- the editor should show authors what a token expands to before save

## Suggested Implementation Phases

### Phase 1: Lock the abstraction boundary

- Confirm the exact roles of `Access Segment`, `Access Feature`, and `Template`.
- Define the minimum schema for each.
- Decide whether features may reference other features, or whether only segments may be composed.

My recommendation:

- segments may be the main composable primitive
- features may reference segments
- features should not reference features at first, to avoid recursion and hidden complexity

### Phase 2: Add metadata and category support

- Add category, status, description, and stable key fields to the feature content type.
- Add category filtering and grouping to the query-builder picker.
- Keep the category list owned in code initially, even if definitions themselves move into Acoustic.

### Phase 3: Centralize volatile logic

- Move repeated tenant, wording-flag, and environment combinations into segments.
- Convert obvious business concepts into features composed from those segments.
- Reserve templates for convenience-only cases.

### Phase 4: Add impact and validation support

- Validate that referenced segments or features exist.
- Prevent circular references.
- Show expanded previews so authors can see the real saved meaning.
- Add a basic "where used" report before changing a central definition.

## Open Questions

- Do we want one content type for both segments and features with a `kind` field, or separate content types?
- Should category drive UX grouping only, or also governance and ownership?
- Do we need a `deprecated` state so old features remain readable but are hidden from new authoring?

## Deliverables

- Agreed definition model.
- Feature-category taxonomy.
- Migration shortlist of the first shared definitions to centralize.
- Validation rules for future implementation.

## Reference

- [Access group reuse options](../reference/access-group-reuse-options.md)
