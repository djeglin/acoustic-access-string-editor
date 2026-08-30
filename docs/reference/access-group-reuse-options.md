# Access Group Reuse Options

## Question

How do we preserve a quick, copy-and-pasteable access-string editing experience while also enabling proper reuse and one-time editing across multiple consumers?

## Repo Evidence

- The current UI extension is built around editing a single query string in an `Access Query Editor` field, and that field is only a text element with a UI extension on top.
- The current builder already supports copy/import of raw query strings and also supports named reusable `[[feature:name]]` tokens in the UI layer.
- The design note already identifies reuse as a core requirement and also identifies two key Acoustic constraints:
  - the 50 repeatable-field limit for definitions stored directly on a content item
  - the circularity risk if reusable definitions are only available through access-controlled globals
- Acoustic `Access Group` items are structurally simple: they only reference Personas in `showTo` and `hideFrom`.
- The repo already includes experimental content types that show a second direction:
  - `⚗️Snippet` proves you already use "one key, many access-scoped variants"
  - `⚗️Access rules` / `⚗️Conditions` proves you have already explored storing rules as content rather than only as Persona trees

## Constraints That Matter

1. Anything content managers author in Acoustic must fit normal Acoustic content-type capabilities: text fields, groups, references, standalone items, embedded items, and UI extensions.
2. We should not require authors to duplicate a long tenant list or complex logic fragment into every consumer item.
3. We should keep the thing authors copy and paste small and readable.
4. We can rely on webapp-side parsing and expansion.
5. We should avoid solutions that depend on evaluating access-controlled content before we know the user's access key.

## What We Actually Need To Reuse

There are two different reuse problems hiding inside one question:

1. Reuse of raw condition fragments.
   Example: "all Natwest tenants" or "authenticated DB core member".

2. Reuse of business concepts.
   Example: "Bereavement feature" or "Protected Quotes".

Those should not necessarily use the same storage model.

## Options

### Option A: Named reusable definitions stored as standalone Acoustic items and referenced from the query string

Example authoring syntax:

```txt
isAuthenticated = "No" AND [[segment:natwest]] OR [[segment:gsk]] OR [[feature:bereavement]]
```

How it works:

- Authors still edit a copyable string.
- The string may contain named handles such as `[[segment:natwest]]` or `[[feature:bereavement]]`.
- The webapp resolves those handles against a preloaded dictionary of standalone Acoustic items, then expands them to full conditions before evaluation.

How the content model could look:

- `Access Segment`
  - `key`
  - `label`
  - `query`
  - `notes`
  - optional `tags` or `category`
- `Access Feature`
  - `key`
  - `label`
  - `query`
  - optional `killswitch`
  - optional `description`

Why this is strong:

- Keeps consumer-side content very short.
- One definition can be changed once and affect every consumer.
- Fits Acoustic cleanly using normal standalone items and text fields.
- Does not depend on mutating native `Access Group` semantics.
- Matches the direction the current repo is already hinting at with `[[feature:name]]`.

Main risk:

- Resolution has to happen in the consuming webapp or service layer.
- You need a bootstrap path that loads these reusable definitions without already needing access evaluation.

Mitigation:

- Treat these definition items as configuration, not as normal access-controlled page content.
- Pull them into a bootstrap config payload or static map available before per-user access checks.

### Option B: Store reusable definitions as Acoustic items that are selected by the editor, but compile to plain strings on save

How it works:

- The editor lets an author pick reusable definitions from a dropdown.
- On save, the extension expands them and stores only the final plain string in the consumer field.

Why this is attractive:

- Minimal webapp runtime complexity.
- Copy/paste still works because the final output is plain text.

Why I would not recommend it as the primary model:

- It is not true reuse after save.
- If the source definition changes, all consumer items are now stale until republished.
- You have reintroduced duplication, just with a fancier authoring step.

This is only worth doing if runtime expansion is unacceptable.

### Option C: Model access logic structurally as content and compile/evaluate it

How it works:

- Instead of a text string, authors build reusable rule objects from content items or embedded groups.
- Consumer items reference those rule objects directly.
- The webapp compiles or evaluates that structure.

Why this is attractive:

- Best data integrity.
- Easy validation.
- Easier to detect cycles, overlaps, invalid fields, and dead definitions.

Why this is dangerous in practice:

- It moves away from the quick, pasteable experience you explicitly want.
- It can become verbose and awkward in Acoustic very quickly.
- The 50-repeatable-field concern becomes real again if you try to keep too much of the structure inside one item.
- Nested references and authoring complexity can make the CMS experience worse rather than better.

This is a good backing model for a definition library, but not a good replacement for the lightweight author-facing string.

### Option D: Reuse native Access Groups directly as the reusable units

How it works:

- A token such as `[[ag:some-group]]` maps to an existing Acoustic Access Group.
- The webapp resolves that Access Group through its referenced Personas and translates it into query logic.

Why it sounds appealing:

- Reuses objects that already exist.
- Avoids creating another definition type.

Why I think this should only be secondary:

- Native Access Groups are a legacy delivery mechanism, not a clean abstraction for reusable fragments.
- They express membership via Persona references, not via an author-friendly query definition.
- Translating complex `showTo` / `hideFrom` combinations back into a stable query fragment is possible, but messy.
- One Access Group may encode implementation details you do not want copied into every new use case.

This is useful as a migration bridge, not as the long-term core model.

## Recommendation

Use a hybrid of Option A and Option D:

1. Keep the consumer field as a text query with lightweight named tokens.
2. Make reusable definitions first-class standalone Acoustic items.
3. Support at least two token classes:
   - `[[segment:key]]` for reusable condition fragments
   - `[[feature:key]]` for business-level reusable concepts
4. Allow an `Access Segment` definition to be authored either:
   - directly as a query string, or
   - as a reference to an existing Access Group during migration
5. Resolve everything into one final normalized query string in the webapp before evaluation.

That gives you:

- the easy editor experience
- true one-time editing
- realistic Acoustic storage
- a migration path from existing Access Groups
- freedom to improve definitions later without changing consumer content

## Why This Is More Robust Than Reusing Access Groups Alone

If Access Groups remain the only reusable unit, then the reusable thing is still coupled to current Acoustic implementation detail:

- Persona splitting
- `showTo` vs `hideFrom`
- workarounds for negation
- environment and tenant duplication

A dedicated `Access Segment` type lets you define the abstraction you actually want to reuse. Native Access Groups can still sit behind it where helpful, but they are no longer the author-facing contract.

## Suggested Acoustic Content Model

### Access Segment

- `segmentKey` text, unique
- `label` text
- `query` text
- `sourceAccessGroups` reference to `Access Group`, optional, multi
- `migrationMode` option: `query`, `accessGroup`, `mixed`
- `description` text
- `status` option

Rule:

- In steady state, `query` is the canonical source.
- `sourceAccessGroups` exists to help migration and auditing, not as the long-term primary representation.

### Access Feature

- `featureKey` text, unique
- `label` text
- `query` text
- `killswitch` toggle
- `description` text

### Consumer fields

- Keep the current `Access Query Editor` text field.
- Allow tokens inside it.

## Runtime Resolution Model

1. Load all reusable definitions into a dictionary keyed by token.
2. Parse the consumer query.
3. Expand tokens into their query fragments.
4. Reject recursion or repeated expansion beyond one level.
5. Normalize to a final query string or AST.
6. Evaluate against the user's access key.

Important guardrails:

- No recursive definitions.
- No unresolved tokens at publish time.
- Prefer publish-time validation in the UI extension.
- Optionally keep runtime expansion, but make validation deterministic earlier.

## Authoring Experience

The editor should support three things at once:

1. Visual condition building for plain conditions.
2. Insertion of reusable segments/features from a picker.
3. Raw text import/export for copy/paste.

That aligns well with the current extension, because it already has:

- a text-backed field
- import/copy actions
- a concept of reusable `feature` tokens

So the main missing piece is not the editor metaphor. The missing piece is the definition library and resolver.

## What I Would Avoid

1. Expanding reusable definitions to plain text on save as the only persistence model.
   Reason: this destroys one-time editing.

2. Storing all reusable definitions as repeated substructures on one "globals" item.
   Reason: this collides with the 50-item limit and centralizes too much mutable logic into one fragile item.

3. Using native Access Groups as the sole canonical reuse layer forever.
   Reason: they are too close to current implementation constraints and not clean enough as a long-term abstraction.

## Best Practical Path

### Phase 1

- Keep the existing text query field.
- Add `[[segment:key]]` support alongside `[[feature:key]]`.
- Introduce standalone `Access Segment` items in Acoustic.
- Let the webapp resolve them.

### Phase 2

- Add validation in the UI extension:
  - token existence
  - no recursion
  - normalized preview
  - impact preview showing expanded query

### Phase 3

- Add migration helpers that wrap existing Access Groups as named segments.
- Gradually replace repeated raw tenant lists and repeated Persona logic in consumer content.

## Bottom Line

If the goal is "quick and pasteable" plus "proper reuse", the best realistic Acoustic answer is not to make native Access Groups themselves do all the abstraction work.

The best realistic answer is:

- keep a small text-based access language for consumers
- store reusable definitions as standalone Acoustic configuration items
- resolve named tokens in the webapp
- use existing Access Groups as migration inputs, not as the only long-term reusable primitive

That gives you a genuinely reusable contract without giving up the simplicity that made the string approach attractive in the first place.
