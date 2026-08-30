# Plan: Query Builder UX, Performance, And Editing Flow

## Covers

- Todo 9: investigate popovers for large rule sets
- Todo 10: support bi-directional editing
- Todo 11: replace the value select with a combo-box approach where needed

## Current State

The builder already supports import and copy of raw query strings, and it can parse incoming query text into its internal item structure on initial load. After that, editing is primarily builder-driven, and value entry is currently select-based.

That means we already have the beginnings of bidirectional behaviour, but not the full loop:

- parse text into structured rows
- edit rows visually
- rebuild text

What is missing is ongoing text-to-UI synchronization, better handling for long value lists, and a row-editing model that still performs well when the query grows large.

## Recommendation

Treat this as one UX workstream with three slices that build on each other:

1. improve value entry
2. make text and structured editing genuinely bi-directional
3. reduce rendering cost for very large rule sets

## Slice 1: Better Value Inputs

Not every field wants the same input control.

Recommended rule:

- use a small select for very short stable lists
- use a searchable combo box for medium and large lists
- allow freeform entry for fields where the allowed set is advisory rather than strict

This is especially important once tenant URLs and wording flags move away from short hard-coded lists.

## Slice 2: Bi-Directional Editing

We should support two synchronized views of the same query:

- structured builder view
- raw string editor view

Implementation approach:

- make the parser and serializer a first-class shared utility
- define what happens when the raw text contains constructs the builder cannot render yet
- surface parse errors clearly without destroying the existing structured state

Good first rule:

- if raw text parses cleanly, update the builder
- if it does not, keep the raw text editable and show why the builder view cannot reflect it yet

## Slice 3: Popover-Oriented Editing

If queries become large, rendering every field control inline will get noisy and may get slow.

The popover idea is promising if it is used to reduce the number of live controls on screen, not just restyle them.

Recommended direction:

- keep the list row compact by default
- open a popover or detail panel for editing one row or group at a time
- preserve enough inline summary text that scanning the overall logic stays easy

## Proposed Delivery Order

### Phase 1: Refactor the editing core

- extract parser and serializer utilities
- define query-editing state transitions
- add tests for parse and serialize round-tripping

### Phase 2: Upgrade value entry

- introduce field metadata that tells the UI which control family to use
- implement combo-box behaviour for longer lists
- support freeform entry where allowed

### Phase 3: Add a true text-editing surface

- add a raw editor mode or panel
- update builder state from parsed text
- handle non-representable cases safely

### Phase 4: Prototype compact rows plus popover editing

- measure whether control count and render cost are materially reduced
- validate that scanning and editing both feel faster

## Risks

- bidirectional editing can get fragile if the parser and serializer do not preserve meaning consistently
- combo boxes will be much more useful once the data-source work is underway
- popovers can hide too much context if summaries are weak

## Deliverables

- A documented editing model.
- A control-selection rule for field value inputs.
- A prototype direction for compact or popover-based row editing.
