# Contracts that look like bugs

Part of [AGENTS.md](../../AGENTS.md). Read this before changing behaviour that looks like a bug, before fixing it.

## Contracts that look like bugs

Twenty behaviours that read as defects until you know why they are that way.
Each was questioned at least once, each has a spec pinning it, and each would
be "fixed" by someone reading only the symptom. This list used to live in
ROADMAP.md; it moved here when that file was cut back to remaining work,
because it is guidance rather than a plan.

- `wr-list`'s interactive row keeps `role="listitem"`: inside a
  `<ul role="list">` a `button` or `option` child role breaks the structure
  the container promises. Project a real button into `[wrListItemTrailing]`
  when the action itself must be announced. `selection` on `wr-list` keeps
  that rule by switching the whole container: a `role="listbox"` of
  `role="option"` rows, never an option inside a `list`.
- `wr-stepper`'s `linear` REFUSES rather than greys — the disabled header is
  the hint, `onHeaderClick` is the rule. (A real `.click()` on a
  `<button disabled>` is swallowed by the DOM, so dispatch the event
  directly or the gate "holds" for the wrong reason.)
- An edit to one end of a range is never reordered while the user is still on
  it; ordering settles when the interaction ends.
- `wr-input-number`: an emptied field is `null`, not `0`, and unparseable text
  LEAVES the committed number alone — the same rule `wr-date-picker` follows
  for a partial date.
- `wr-mention`'s host stays a `textbox`, deliberately not a combobox (the
  field holds prose, `role="combobox"` is disallowed on `<textarea>`, and it
  would drop `aria-multiline` for the whole session). `aria-autocomplete` and
  `aria-haspopup` are STATIC because they describe a permanent capability.
  `aria-controls` may dangle at a panel id that only exists while open;
  `aria-activedescendant` naming an absent element is an author ERROR and must
  vanish with the panel. Its filter matches a SUBSTRING, not a prefix.
- `wr-cascader`'s value is the whole PATH, and a branch is navigation rather
  than a choice — nothing commits on the way down unless `changeOnSelect`
  says so.
- `wr-tree`: `openOn` defaults to `inline`, so there is no combobox trigger
  unless you ask for one, and `[(selected)]` is the inline-native API — it
  always carries an ARRAY, where `value` follows `selectionMode`. `value`
  itself works in both modes as of v14.0.1: it used to be written only under
  `openOn="overlay"`, while the inbound half of the same bridge was never
  gated, so an inline `<wr-tree [formField]>` accepted a programmatic write,
  announced `aria-selected` on the row the user clicked, and left the control
  at its initial value for the life of the form. A binding that carries one
  direction is worse than one that is refused, because nothing looks wrong.
- `wr-tree` never writes to `nodes`. `loadChildren` answers live in the tree's
  own cache, keyed by node id, and a drop only emits `nodeMove`: the consumer
  applies it (`wrMoveTreeNode`), which is the opposite of the sortable list's
  two-way `items`. `to.index` counts the new siblings WITHOUT the moved node.
  So a row the cache supplied cannot be dragged or dropped into, and dragging
  is off under a `filter`, whose sibling groups are subsets. The drag is the
  browser's own (`draggable` rows, `drag*` events on the list) and not the
  CDK's: a drop list sorts one flat list and has no "onto a row", and it needs
  a `DragRef` per row of a tree that windows thousands. The keyboard move picks
  up on Alt+Enter, because Space and Enter select, and it moves an indicator
  while the row stays put. `filter` never writes `expanded` either: its opened
  ancestors and the user's toggles under it are view state, dropped with the
  text. `cascade` holds EVERY checked node in the value, parents and leaves,
  never a mixed one: leaves-only cannot say "this unloaded branch is checked".
  A cascade row announces `aria-checked` in place of `aria-selected`.
- `wr-alert` does not use one live region: danger interrupts
  (`role="alert"` / assertive), warning is assertive without interrupting,
  the rest wait their turn — and all of it goes away on dismiss.
- `WrWindowRef.moved` fires ONCE when a drag or a keyboard move ends, with the
  final position, and when a drag snaps the window; a press that moved nothing
  emits nothing, and `moveTo()` / `center()` / the opening cascade stay silent:
  the caller already knows where it put the window. `resized` is the same shape.
  The pair lived on the internal `<wr-window>` until 15.1.0 moved them to the
  ref. This entry used to say "while the header is dragged, once per pointer
  move", and so did the output's own JSDoc — both wrong since the emit has
  always sat in the drag's cleanup. A consumer persisting the position wants
  the landing rather than the path, which is what it does.
- Dialogs and drawers focus their PANEL on open (`autoFocus: 'dialog'`, since
  16.5), not the first control: a ring on a button nobody pressed is noise, and
  `false` is not the default because a modal that moves no focus strands
  keyboard and screen-reader users behind the backdrop. The panel is
  `tabindex="-1"` with `outline: none` on `:focus`. The library's own
  `cdkFocusInitial` (confirm, alert) follows the option and is only emitted
  under `'first-tabbable'`; the consumer's own always wins.
- While a modal is open every other child of `<body>` is `inert`: the dialog,
  a drawer with its backdrop and the lightbox viewer, all through
  `WrScrollBlock`, which counts holders and releases with the last one.
  It is what `aria-modal="true"` promises. Left alone: the overlay containers
  (global toasts and other overlays live there), an element holding one, live
  regions, and anything that was inert already, which stays inert after. A
  `<wr-toast-outlet>` in the page is behind the modal and goes inert with it. A
  drawer without a backdrop and the tour card make nothing inert: the page
  beside them is the point. Neither does `wr-command-palette`, which renders
  inside the page (`strategy(false)`): an inert page would take it along.
  Opened over a modal, it moves its root into the overlay container for as
  long as it is open, because the top layer does not lift inherited inertness.
  A child appended to `<body>` while a modal is open goes inert too, under the
  same exclusions.
- Components do not move focus on open unless asked; keyboard navigation
  inside composites does (since 16.5). An overlay that is a dialog (a
  popconfirm, a tour card, the lightbox viewer, a window) focuses its PANEL,
  through the same `wrFocusOverlay` and `autoFocus` modes as the dialog. A
  non-modal panel (`[wrPopover]`, `[wrColorPickerTrigger]`) moves nothing by
  default and Tab on the trigger walks into it, which is what keeps WCAG F85
  answered with the pane at the end of `<body>`; the date pickers move in for
  the keyboard (Enter on the calendar button, `Alt+ArrowDown`) and not for a
  pointer press. Menus follow the same rule: `[wrDropdown]`, `wr-cascader` and
  an overlay `wr-tree` leave focus on the trigger, and `[wrContextMenu]` on
  whatever had it. ArrowDown / ArrowUp on the trigger walk in (anywhere on the
  page for a context menu, through the CDK keyboard dispatcher, which listens
  only while an overlay is open), a letter typed there goes to the panel's
  typeahead, and Tab walks into the cascader and the tree, whose panels hold a
  tab stop; a menu of items has none, so Tab closes it, while one that holds
  controls instead (the column filter of `wr-table`) is walked like a popover. `autoFocus` restores the focus on
  open. On a DIRECTIVE the input is prefixed (`wrDropdownAutoFocus`,
  `wrContextMenuAutoFocus`, `wrPopoverAutoFocus`, `wrPopconfirmAutoFocus`,
  `wrColorPickerTriggerAutoFocus`): it sits on the consumer's own element,
  where a static `autoFocus` also lands as the native `autofocus` and the
  browser focuses the trigger at page load. A component with its own,
  unfocusable host keeps the bare name. Roving arrows, Home / End, typeahead, a submenu opened by
  its arrow, the editor of an inline edit and the hand-back of focus on close
  are the user's own moves and stay.
- Three overlays still take focus on open, each because the open IS a request
  to type or to walk. The command palette focuses its search field: it has no
  trigger to stay on and the query is the whole interface. The editor's link
  panel (Mod-K) focuses its URL field: the caret was in the document, and
  leaving it there would type the address into the text. A date picker opened
  from the keyboard focuses the grid date: Enter on the calendar button asked
  for the grid, and the field itself stays the place to type a date.
- `wr-sortable-list` in a group: `move` fires ONCE, on the list the item
  arrived in, and never on the one it left, which reports through
  `itemsChange` alone; a keyboard move writes `[(items)]` on both lists at
  every press and emits on drop, and a row carried out and back emits `reorder`
  (or nothing), not `move`. Only an EMPTY connected list reserves a height
  (`--wr-sortable-list-empty-min-height`): an ungrouped list cannot be dropped
  into from outside, so it stays as flat as it was.
- `wr-tour` skips a step whose target is missing (a tour has to survive a
  feature behind a flag) while the progress line still counts every step it
  was given.
- `wr-pagination` does NOT pull the page DOWN into range while `total` is at or
  below 0, and emits nothing for it — there is no `loading` input, so 0 is
  ambiguous with "still in flight", which is where a server-paged host sits
  between the click and the response. Clamping there pulled every page back to 1
  and emitted a `pageChange` the host could not tell from a click. The
  LOWER bound stays unconditional, and that one does write back.
- `wr-pagination` with `hideOnSinglePage` hides on a `total` of 0 too, so a
  server-paged host loses the pager for the length of a request unless it keeps
  the last good total. With `showSizeChanger` it stays while any size in
  `pageSizeOptions` gives a second page: hidden at one page of 50, it would
  leave no way back to 10.
- **`withDates({ timeZone })` does not move a date-only value.** `mode="date"`
  on either picker, `wr-calendar`, and a `'2026-11-12'` string through `wrDate`
  stay browser-local days: a day is the same day in every zone, and the local
  midnight is what `wrToLocalDate`, the validators and the calendar already
  agree on. Only a value with a time is an instant and is shown on the zone's
  wall clock. A string with a time and no zone (`2026-11-12 14:30`) is still
  read in the BROWSER's zone, as before, and then shown in the display zone,
  unless `withDates({ zonelessIn })` says `'display'` or `'utc'` (16.2). The
  default must stay `'browser'`, and `epochUnit` must stay `'ms'`.
- **`valueFormat="day"` is ignored in `time` and `datetime` modes**, with a
  dev-mode warning: a day string cannot hold a time, so those modes keep a
  `Date` whatever the type parameter says. It applies in `date` and the period
  modes. A model string that is not a valid `YYYY-MM-DD` reads as empty and is
  left in the model. In a Signal Form the bounds of a day field are limits of
  its own type (a `LimitKey<string>` selected by `MIN` / `MAX`): Angular's
  `minDate()` takes a `Date` path only and `[min]` beside `[formField]` is
  NG8022.
- **`epochUnit: 'auto'` is a guess with stated limits**: seconds under `1e10`,
  milliseconds under `1e13`, microseconds from there. A date before 26 April
  1970 in milliseconds or microseconds, or after 20 November 2286, reads in the
  wrong unit. That is the trade, not a bug: name the unit for such data.
- `'yyyy [year]'` prints `2025 [2025eamr]` since 16.2: the `y` token took the
  letter a pattern used to leave alone. Literal text is quoted.
- `wr-date-stamp`'s `todayTimeOnly` reads today when it renders, so a stamp
  left on screen past midnight keeps one line. Only `relative` runs a timer.
- `wrDuration`'s `'clock'` stays `1:02:03` and carries days into the hours.
  The fixed `01:02:03` is the separate `'timer'` style, so no output moved.
- `wrDate` is an impure pipe on purpose. A pure one is called again only when
  an argument changes, so it cannot follow the zone or the locale; this one
  keeps its last result and compares `adapter.displayKey()`.
- `wrNumber`, `wrBytes`, `wrDuration`, `wrRelativeTime`, `wrList` and
  `wrPlural` are impure for the same reason: the locale is not one of their
  arguments. Each keeps its last text and compares the arguments and
  `wrLocale()`, `wrRelativeTime` the app's date settings too, so it does not
  tick with the clock.
- The date adapter emits single-quoted runs verbatim and treats unquoted
  letters as tokens, the way `DatePipe` and LDML do. `addDays` moves the
  CALENDAR day, not 86 400 000 ms — across a DST change the arithmetic
  version repeats a day and loses one. No test here can hold that: the runner
  inherits the machine's zone, which is `Asia/Almaty` and has no DST, so the
  reason lives in the method and the spec's docblock.
- **A named format REFUSES input it cannot read, and returning nothing is the
  fix rather than the defect** (v14). `shortDate` / `time` and friends used to
  parse through `new Date()`, which understands only Anglo-American forms — a
  German field printing `15.3.2026` read its own output back as 1 January 2001,
  because `new Date('1')` is that date and the first keystroke committed it.
  Parsing is now built from the same `Intl` formatter that PRINTED the string,
  so it round-trips; where it cannot read the input it returns `null` and leaves
  the committed value alone, which is the rule `wr-input-number` and
  `wr-date-picker` already followed for a partial entry. A host that relied on
  `new Date()`'s leniency passes an explicit token `[format]`. Pinned by
  `date/wr-native-date-adapter.spec.ts` ("refuses a string in another locale
  rather than guessing at it").
- `wr-calendar-heatmap` leaves four of its seven weekday rows blank on
  purpose — seven labels do not fit.
- A component that animates on its own honours `prefers-reduced-motion`
  itself when its motion is the feature (`wr-count-up`, the carousel's
  autoplay), and **that does not generalise to chrome**: eleven always-on chrome
  components, five of them animating infinitely, including the spinner and the
  skeleton that paint on every page, are covered by `theme/styles/_motion.scss`, one shared
  `@media (prefers-reduced-motion: reduce)` block, and NOT by per-component
  rules: the theme layer is loaded before every component stylesheet, so each
  declaration there is `!important` out of necessity rather than habit. What
  reduced motion means is decided per animation — an enter animation is
  removed (every one of them ends on the element's resting
  state, so nothing is left mid-flight), a decorative infinite shimmer is
  removed, a SPINNER is slowed rather than stopped (a frozen spinner reads as
  hung, not as calm), and the toast's progress bar is deliberately left running,
  because it is a countdown and a bar frozen full states something untrue.
- The `if (!i18n)` branch in `useI18nText` is dead code, not a defect: `WrI18n`
  is root-provided, and `no-provider.spec.ts` proves it resolves with nothing
  configured. That optional-inject-that-always-constructs is also what once
  made i18n mandatory in practice — `WR_I18N_LOADER` now defaults to a loader
  serving an empty catalog, so every lookup misses and components fall through
  to their English defaults.
- `WrI18n.t(key, params, { fallback })` on a missing key returns the fallback
  as is and skips `missingHandler`: no interpolation and no report, because the
  caller said a miss is expected (a key built from a server value). The
  background catalog load still fires, so a locale that has the key wins.
- `[wrCopyToClipboard]` confirms a copy by default: a class on the host, a
  tooltip and a polite announcement, or a toast under `wrCopyToClipboardToast`.
  The tooltip is `wrUseTextTooltip()`, an `@internal` export of `ngwr/popover`
  that opens the tooltip panel from code, because `WrPopover` cannot be a host
  directive here: the host may carry its own `[wrPopover]`. `ngwr/directives`
  has no stylesheet, so the tooltip needs `@use 'ngwr/popover'`. The duration is
  `WR_COPIED_DURATION` from `ngwr/clipboard`, shared with `<wr-copy-value>`.
- A `mode="tooltip"` `[wrPopover]` NAMES a button or link that has no
  accessible name (an icon-only `wr-btn`): it writes its string as `aria-label`
  and sets no `aria-describedby`, because the same text as name and description
  is read twice. The first write is in `ngAfterViewInit`, so the name is in the
  server's markup; there it also sets `data-wr-named`, which lets the browser
  take the name over instead of reading it as the consumer's. An `aria-label`, `aria-labelledby` or `title`
  of the consumer's wins; an `aria-label` equal to the string drops the
  description too. Any other host is described as before. `ngwr/button` has no
  `label` input for this on purpose: it would make every button import the
  overlay.
- A tooltip does not open while its anchor, or a trigger inside it, has an open
  popup (`aria-haspopup` with `aria-expanded="true"`): it would cover the menu
  and take its keys. `aria-expanded` alone, on a fold, does not stop it.
- Escape does NOT depend on focus being inside an overlay:
  `overlayRef.keydownEvents()` is fed by CDK's `OverlayKeyboardDispatcher`,
  which keeps one document listener and routes to the topmost overlay.
- Every shipped catalog is pinned to **the English key set** with no
  empty values (`expectCatalogContract`, above) — empty is the worse case, since it resolves as a real
  translation and reaches the DOM as a nameless control. Nothing had compared
  `wrEn` with `wrRu` before: `useI18nText` reads "translation === key" as
  missing and quietly serves the English default, so a Russian app rendered
  English and no gate said a word. **Parity is not enough**, and a third spec
  covers the rest: it walks `projects/lib`, collects every key passed to
  `useI18nText` / `wrReadI18nText` / `useI18nFormatter`, and requires each to
  exist in the catalog — because two files can agree perfectly about a key
  NEITHER of them has, which is how `imageCropper.window` and `.keyHelp` reached
  `main` read by the component and present in neither, under 3881 green specs.
  Its own first version then repeated the lesson: the optional-argument group
  was `[^,()]+`, which cannot cross a parenthesis, so every
  `useI18nText(signal(null), 'key', …)` matched nothing and `useI18nFormatter`
  was not in the alternation at all — twenty keys invisible to the gate written
  to see them, under a `> 50` floor that 150 clears. It now takes each call's
  argument list by matching parentheses and asserts EVERY call yielded a key, so
  a call shape it cannot read fails the suite instead of quietly shrinking the
  set it checks.
- A `<wr-toast-outlet>` DROPS the oldest toast past `maxStack`, where the
  global stack queues the newest and drops nothing. An outlet is for a stream
  (alarms at thousands a minute): a queue there only grows, and the toast it
  finally shows is minutes stale. Dropping keeps a channel at `maxStack`
  entries and timers whatever has passed through (`toast-channel.ts`). The one
  time it does not drop is while the stack is held, by the pointer or by focus:
  the toast under the pointer must not vanish, so arrivals wait in a queue
  capped at `maxStack` (its oldest dropped) and enter on release, in arrival
  order, the stack still capped. A toast
  sent to a name with no outlet in the page is kept, capped the same way, and
  its countdown starts when the outlet mounts; `dismissAll()` with no name is
  the global stack only, because the global "Close all" button calls it.
- Toast countdowns hold while the tab is hidden (`document.visibilityState`),
  the same hold as the pointer and focus and with no switch, like them: a toast
  nobody can see does not count down. `WrToastHost` feeds it, so an outlet's
  arrivals past the cap wait in the queue meanwhile, as under the pointer.
- A `show()` with a `key` already in its stack REPLACES that toast's options
  through `update()`, where `update()` itself merges: an option the repeat
  leaves out goes back to its default, so a title or `duration: 0` from the
  first call does not stick. The lookup reads the channel's entries, visible
  and queued (`WrToastChannel.keyed`), so there is no key map to free.
- A `loading` toast ignores `duration` and stays until `update()` gives it
  another type; the duration then applies to that type. Every `update()` starts
  the countdown again, a message-only one included, so the new text gets its
  full time. `WrToast.promise()` returns the promise it was given, not a chain,
  and a toast dismissed while pending shows no outcome: an update to a toast
  that is gone is a no-op, never a new toast. A `success` or `error` function
  that throws dismisses the loading toast and the error goes to `ErrorHandler`.
- `wr-graph` prerenders EMPTY, pending, with an asynchronous `WrGraphLayout`:
  the server never waits for the Promise (no `PendingTasks`), because a layout
  in a worker cannot run there and one that never settles would hang the
  prerender. Destroying the app aborts the run. While a newer run is pending
  the graph draws the OLD nodes and edges, not the new inputs: a result travels
  with the graph it was computed for, so the picture on screen is always whole.
- `wr-graph` with `zoomable` treats a plain wheel, which is also a trackpad's
  two-finger scroll, as a scroll container does: the drawing pans while it has
  more to show in that direction, up to the viewport's padding, and the event
  is taken; once it has none the event is not prevented and the page scrolls
  on. A drawing that fits never takes the wheel, so a page scrolling past a
  graph is not trapped. The larger of the two deltas decides, so the sideways
  drift of a vertical swipe over a wide graph does not hold the page. `Shift`
  with the wheel pans sideways. A wheel event that is not cancelable is left
  alone: the browser is already scrolling the page with that gesture. A drag
  reaches further than the wheel, until 48 pixels of the drawing are left in
  view, and the wheel only brings such a view back. Only `Ctrl` or `⌘` with
  the wheel zooms (a trackpad pinch arrives that way in Chromium and Firefox),
  unless `wheelZoom` is set, and then a plain wheel zooms and never pans.
  Safari sends a trackpad pinch as `gesturestart` / `gesturechange` /
  `gestureend` instead: the graph zooms by the gesture's `scale` from where it
  started, around its point, and prevents all three so the page does not zoom.
  While touch pointers are down those events are prevented and otherwise
  ignored, because the same pinch already zooms through the pointers.
  `zoomable` is off by default, because it replaces the
  viewport's scrolling and takes touch drags from the page. A fit never goes
  above 100%. Once the view was moved by hand, by a gesture, a key, a button or
  a write to `zoom`, a new layout result is no longer fitted, an asynchronous
  one included; `fit()` hands the view back to the layout and `resetView()`
  does not. The arrow keys move the view physically, as they scroll a page, so
  they do not flip under RTL. A press becomes a drag only after three pixels,
  and only then takes pointer capture, so a click inside a node still reaches
  it.
- `wr-graph` with `selectable` wraps each node's content in a
  `div[role=button]` INSIDE the list item, so the node's DOM differs from a
  plain graph's and the list keeps its items. The whole node is that one
  button: a link or a control in a node template is nested-interactive, which
  is the consumer's to avoid, though a click on one is left to it and selects
  nothing. Every node is a tab stop, with no roving focus and no arrow keys
  between nodes. `Escape` is stopped from propagating only when it cleared a
  selection, so a dialog around the graph closes on the next press. In a
  zoomable graph a drag that starts on a node pans, and the click that follows
  it selects nothing. A `selected` id no drawn node has is kept as written and
  highlights nothing. A dimmed node that holds the focus is drawn at full
  strength, so its ring is too.
- `wr-table` selection survives a `search`: rows the search hides stay selected, and the bar's count, its `$implicit` and `toCsv({ selectedOnly })` all use the whole selection, never only the visible part.
- `wr-table` with a `rowKey` keeps a row's DOM with its record: after a refetch or a sort the focus, an open popup and the state inside a cell or a detail row move with it. Without one they stay with the place.
- `wr-table` rows tint on hover only when they lead somewhere: a row with a `rowLink`, or every row while `rowClick` is bound. A plain table has no row hover, and `--wr-table-row-hover` only colours those two.
- `wr-select` closes on Tab from its open trigger, except when a `wrSelectHeader` or `wrSelectFooter` holds a control: then Tab moves into it, since nothing else reaches it from the keyboard. Shift+Tab off the first control returns to the trigger, Tab off the last closes the panel and returns there too. Under `freeText` Tab still closes, because leaving the field commits the query. The slots render in a `.wr-select-frame` beside the listbox, never in it, and only when one is projected.
