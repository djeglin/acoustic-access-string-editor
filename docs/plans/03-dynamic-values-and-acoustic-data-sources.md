# Plan: Dynamic Values And Acoustic Data Sources

## Covers

- Todo 1: replace hard-coded allowed values where appropriate
- Todo 7: retrieve features from Acoustic for the query-builder UI

## Current State

The query builder currently loads field definitions and allowed values from `src/data/filterConfig.json`, and features/templates are hard-coded directly in `src/components/QueryBuilder.tsx`.

That is fine for proving the UI, but it creates two long-term problems:

- fast-changing values such as tenant URLs become stale in code
- the reusable-definition model cannot become real while the picker options live only in the frontend

## Design Goal

Make the query builder read from a configuration layer that can combine:

- stable code-owned definitions
- Acoustic-owned reusable items
- optionally derived values generated from exported or API-fetched Acoustic metadata

## Recommended Source Split

Not every field should be dynamic. We should split fields by how likely they are to drift.

### Keep code-owned

- operators
- parser keywords
- a few very stable boolean-style fields

### Move to Acoustic-backed or generated sources

- tenants
- tenant URLs
- feature definitions
- categories for reusable definitions
- any field where the allowed values are already maintained in content types or CMS data

### Decide case by case

- lifestage
- retirement application status
- eligibility-style enumerations

These may be stable enough to generate from content-type schemas rather than editing by hand, but they might still be acceptable as checked-in build artifacts.

## Proposed Architecture

### Phase 1: Introduce a data-access layer

- Add a single frontend-facing adapter such as `queryBuilderConfig.ts`.
- Stop importing raw config directly into the component.
- Define types for:
  - fields
  - allowed values
  - templates
  - features
  - categories

### Phase 2: Separate static from generated data

- Keep the current JSON as a bootstrap source.
- Split it into:
  - stable static config
  - generated catalog data
- Document how generated data is refreshed.

### Phase 3: Define the Acoustic retrieval path

For features and reusable definitions:

- read from Acoustic content items or an exported artifact
- normalize into the query-builder config shape
- cache locally inside the extension session

For field allowed values:

- prefer schema-driven extraction where the values already exist in the content-type definitions
- fall back to curated generated files where direct runtime retrieval is impractical

### Phase 4: Add freshness and failure handling

- show when config data is stale
- fall back gracefully if Acoustic data is unavailable
- avoid blocking editing entirely if the live source cannot be reached

## Suggested First Targets

1. Move feature definitions out of `QueryBuilder.tsx`.
2. Move tenant and tenant URL values out of the hand-maintained JSON list.
3. Decide whether `lifestage` and `retirementApplicationStatus` come from schema extraction or remain as generated artifacts.

## Risks

- Tight coupling to runtime Acoustic availability if we rely on live fetches too early.
- Confusion if generated artifacts and live data disagree.
- Making all fields dynamic when only a subset really needs it.

## Deliverables

- A clear source-of-truth map for each field and reusable definition type.
- A config adapter layer in the frontend design.
- A documented refresh flow for generated or fetched data.
