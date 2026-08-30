# Plan: Templates And Per-User Storage

## Covers

- Todo 4: define useful templates
- Todo 6: move templates toward local storage so users can own their own set

## Recommendation In One Line

Treat templates as authoring convenience, not shared business logic, and store user-defined templates locally by default.

## Why

Templates and reusable features solve different problems:

- a feature or segment is meant to stay centrally correct
- a template is meant to help someone start quickly

If templates become centralized and canonical, they start competing with the definition model and become another place where shared logic drifts.

## Suggested Template Types

Start with a small set of useful starter templates:

- common environment slices
- authentication-based slices
- common tenant or scheme starting points
- common journey starting points
- troubleshooting or QA templates

These should be intentionally shallow. If a template starts needing frequent central correction, it probably wants to become a segment or feature instead.

## Storage Model

### Default model

- Ship a small read-only starter template set with the app.
- Let each user create personal templates in `localStorage`.
- Support import/export so useful personal templates can still be shared informally.

### Why not centralize first

- Different authors will want different shortcuts.
- Personal templates do not need the same governance as shared definitions.
- Local storage avoids creating CMS clutter for convenience-only presets.

## Proposed Implementation Phases

### Phase 1: Define template schema and boundaries

- Give templates a stable `id`, `label`, `query`, and optional `description`.
- Decide whether templates can include reusable tokens such as `[[feature:key]]`.

My recommendation:

- yes, allow tokens in templates
- but treat the template as just a saved insertion string

### Phase 2: Add local persistence

- Store user templates under a versioned local-storage key.
- Add create, rename, delete, and duplicate actions.
- Add simple import/export as JSON.

### Phase 3: Seed useful defaults

- Convert the current hard-coded templates into starter templates.
- Add a short note in the UI showing which templates are built-in and which are personal.

### Phase 4: Review whether shared templates are still needed

- If there is a real demand for organization-wide starter sets, add a separate read-only shared source later.
- Do not mix those with the canonical feature or segment model.

## Risks

- Users may create many inconsistent personal templates unless naming is guided.
- Local storage needs versioning so schema changes do not silently break saved templates.
- If templates can embed tokens, unresolved tokens must still be validated.

## Deliverables

- A clear boundary between templates and definitions.
- A local template storage plan.
- A shortlist of starter templates worth shipping initially.
