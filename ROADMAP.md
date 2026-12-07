# Roadmap

Effects ship as `ngwr/animations/*` entry points, written from scratch in library idiom. Each one keeps its text readable to screen readers, renders under SSR and holds still under `prefers-reduced-motion`.

## Very high

## High

## Medium

- **`wr-file-upload` zone-level error**: a refusal for the whole control ("the file does not open") outside `wr-form-field`; per-file `status` covers rows only.
- **`wr-sidebar` unread mark on a collapsed group**: a dot for unread items inside it, beside the `holdsActive` dot; a child's count or badge is hidden while collapsed.
- **`wr-pagination` compact mode**: "1-25 of 336" with previous and next arrows only, no page buttons.

## Low

## Very low

- **`ngwr/kit` standalone utilities**: publish the internal signal utils,
  positioning, density, hotkey and storage helpers as a zero-dep package usable
  without the components.
