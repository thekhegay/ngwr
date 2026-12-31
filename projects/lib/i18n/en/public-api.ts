import { type WrI18nCatalog } from 'ngwr/i18n';

/**
 * Base English catalog for ngwr built-in component strings. Register it with
 * `provideWrI18nBaseCatalogs` and keep only your own keys in the loader.
 *
 * Do not spread it into your own catalog. A spread is shallow, so any namespace
 * you share with ngwr, e.g. `common`, `form`, `table`, keeps only the keys
 * of the side spread last, and the other side's keys stop resolving with nothing
 * logged: ngwr's components fall back to their English defaults, and a `wrT`
 * read of a lost key renders the raw key under the default missing handler. A
 * base catalog is looked up key by key underneath yours, so both halves of a
 * shared namespace resolve.
 *
 * @example
 * ```ts
 * import { provideWrI18n, provideWrI18nBaseCatalogs, provideWrI18nStaticLoader } from 'ngwr/i18n';
 * import { wrEn } from 'ngwr/i18n/en';
 *
 * providers: [
 *   provideWrI18n(),
 *   provideWrI18nBaseCatalogs({ en: wrEn }),
 *   provideWrI18nStaticLoader({ en: { app: { title: 'My app' } } }),
 * ]
 * ```
 */
export const wrEn: WrI18nCatalog = {
  common: {
    ok: 'OK',
    cancel: 'Cancel',
    close: 'Close',
    confirm: 'Confirm',
    delete: 'Delete',
    save: 'Save',
    edit: 'Edit',
    add: 'Add',
    remove: 'Remove',
    clear: 'Clear',
    search: 'Search',
    loading: 'Loading…',
    select: 'Select',
    next: 'Next',
    previous: 'Previous',
    back: 'Back',
    today: 'Today',
    yesterday: 'Yesterday',
    tomorrow: 'Tomorrow',
    of: 'of',
  },
  pagination: {
    prev: 'Previous page',
    next: 'Next page',
    itemsPerPage: 'Items per page',
    perPage: '{{size}} / page',
    goToPage: 'Go to page {{page}}',
    jump: 'Go to page',
    label: 'Pagination',
    pageOf: 'Page {{current}} of {{total}}',
    // The whole "1–10 of 235" line, as ONE template. It used to be assembled in
    // TypeScript around `of` above, which localised the word in the middle and
    // froze everything else: an ASCII hyphen between the bounds, and an operand
    // order many languages do not use. `of` stays because removing a shipped key
    // breaks catalogs that override it; nothing in the library reads it now.
    range: '{{from}}–{{to}} of {{total}}',
    // The compact pager's own text, for the same reason: it was
    // `{{ page() }} / {{ totalPages() }}` in the template.
    compact: '{{current}} / {{total}}',
  },
  table: {
    empty: 'No data',
    loading: 'Loading…',
    sort: 'Sort {{column}}',
    filter: 'Filter {{column}}',
    selectAll: 'Select all rows',
    selectRow: 'Select row',
    expandRow: 'Toggle row details',
    toggleRow: 'Toggle child rows',
    selectGroup: 'Select group',
    toggleGroup: 'Toggle group',
    noMatches: 'No matches',
    // The filter panel's search box has no visible label, so `search` is both its
    // placeholder AND its accessible name.
    search: 'Search',
    reset: 'Reset',
    columns: 'Columns',
    showAllColumns: 'Show all',
    selected: '{{count}} selected',
    clearSelection: 'Clear selection',
  },
  eventCalendar: {
    today: 'Today',
    previous: 'Previous',
    next: 'Next',
    month: 'Month',
    week: 'Week',
    day: 'Day',
    time: 'Time',
    allDay: 'All day',
    label: 'Calendar',
    more: '+{{count}} more',
    // The five composed strings below are the same defect `wr-calendar` fixed
    // one component over: each was a TypeScript template literal, so the month
    // name and the date came from `Intl` and the ORDER and the punctuation
    // between them did not. A locale could translate every word in them and
    // still be stuck with English word order — ja-JP writes 2026年3月.
    header: '{{month}} {{year}}',
    range: '{{from}} – {{to}}',
    // Accessible names, which is why they matter more than they look: these
    // three are what a screen reader announces for every chip and every cell in
    // the grid, so a frozen separator is heard on every one of them.
    chipLabel: '{{title}}, {{time}}',
    slotLabel: '{{time}} — {{date}}',
    allDayCellLabel: '{{label}} — {{date}}',
  },
  tour: {
    next: 'Next',
    back: 'Back',
    done: 'Done',
    skip: 'Skip tour',
    progress: 'Step {{current}} of {{total}}',
  },
  resizable: {
    handle: 'Resize',
  },
  splitter: {
    divider: 'Resize panes',
  },
  stepper: {
    // Rendered as a badge beside the step's own label, so it reads as part of the
    // header rather than as a sentence — lowercase on purpose.
    optional: 'optional',
    // Visually hidden after a completed step's label, so the state the check mark
    // draws is announced too. Lowercase for the same reason.
    completed: 'completed',
    // Visually hidden after the label of a step with a `status`, for the same
    // reason: the glyph that replaces the number is `aria-hidden`.
    error: 'error',
    warning: 'warning',
  },
  transfer: {
    source: 'Available',
    target: 'Selected',
    search: 'Search',
    empty: 'Nothing here',
    selectAll: 'Select all',
    toTarget: 'Move to selected',
    toSource: 'Move to available',
    count: '{{checked}} / {{total}}',
    selectAllAria: '{{pane}} — {{action}}',
    searchAria: '{{title}} - {{search}}',
  },
  form: {
    // Rendered inside the label's parentheses — `(optional)` — so it is a bare
    // lowercase word and no locale has to repeat the punctuation. Same shape as
    // `stepper.optional`, and unlike the `*` marker this one is NOT `aria-hidden`.
    optional: 'optional',
  },
  select: {
    label: 'Select',
    placeholder: 'Select…',
    empty: 'No options',
    clearSelection: 'Clear selection',
    removeItem: 'Remove {{label}}',
    added: '{{label}} added',
    removed: '{{label}} removed',
    noResults: 'No results',
    results: 'Results available: {{count}}',
    loading: 'Loading…',
    loadError: 'Could not load results',
    retry: 'Try again',
    more: '+{{count}} more',
    // The first row of a multi select's panel under `selectAll`.
    selectAll: 'Select all',
  },
  // `tree` covers both inline display and combobox-mode pickers
  // (replaces the dropped `treeSelect` namespace).
  tree: {
    expand: 'Expand',
    collapse: 'Collapse',
    placeholder: 'Select…',
    clearSelection: 'Clear selection',
    removeItem: 'Remove {{label}}',
    // Same string and same shape as `select.more` — the two components render
    // the identical overflow chip, and only one of them could be translated.
    more: '+{{count}} more',
    // A `draggable` tree's keyboard move. Space and Enter select in a tree, so
    // the pick-up is a chord of its own.
    moveKeyHelp:
      'Press Alt+Enter to pick this item up, then use the arrow keys to move it. ' +
      'Press Enter to drop it, or Escape to put it back.',
  },
  commandPalette: {
    label: 'Command palette',
    placeholder: 'Type a command or search…',
    noResults: 'No results',
    // Shown INSTEAD of `noResults` while a host-driven search is in flight.
    // Without it an async palette reads "No results" between every keystroke
    // and its answer, which states something false about the query.
    loading: 'Searching…',
    // The key-cap chip in the search row. A key NAME rather than prose, so most
    // locales will leave it alone — but a keyboard whose key is not labelled
    // "esc" had no way to say so.
    escHint: 'esc',
  },
  empty: {
    noData: 'No data',
  },
  fileUpload: {
    browse: 'Click to browse',
    dropZone: 'or drop files here',
    removeFile: 'Remove {{name}}',
    // Per-file upload state. The three words name a row's state, and `status` joins
    // one to a file name for the progress bar's name and the live announcement.
    uploading: 'Uploading',
    uploaded: 'Uploaded',
    failed: 'Upload failed',
    status: '{{name}}: {{status}}',
    retry: 'Try again',
    openFile: '{{name}} (opens in a new tab)',
  },
  popconfirm: {
    label: 'Confirm action',
    confirm: 'Confirm',
    cancel: 'Cancel',
  },
  toast: {
    region: 'Notifications',
    close: 'Close',
    copy: 'Copy',
    copied: 'Copied',
    closeAll: 'Close all',
  },
  copyValue: {
    copy: 'Copy',
    copied: 'Copied',
    empty: '-',
  },
  copyToClipboard: {
    copied: 'Copied',
  },
  input: {
    showPassword: 'Show password',
    hidePassword: 'Hide password',
  },
  inputNumber: {
    increment: 'Increment',
    decrement: 'Decrement',
  },
  // Two names for one box, chosen by `mode`: only the numeric strip holds digits.
  // One key saying "Digit" would be a lie on the alphanumeric and text modes, which
  // accept letters — a wrong name is worse than an untranslated one.
  inputOtp: {
    label: 'Verification code',
    digit: 'Digit {{index}}',
    character: 'Character {{index}}',
  },
  anchor: {
    label: 'Table of contents',
  },
  avatar: {
    alt: 'Avatar',
    more: '{{count}} more',
  },
  backTop: {
    label: 'Back to top',
  },
  breadcrumbs: {
    label: 'Breadcrumbs',
  },
  burger: {
    label: 'Toggle menu',
  },
  calendar: {
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    prevYear: 'Previous year',
    nextYear: 'Next year',
    // The month / year pickers are `role="listbox"`, and a listbox owes a
    // name — without one a screen reader announces the control as nothing at
    // all. Caught by `check:state-a11y` once a state finally opened the view.
    monthList: 'Months',
    yearList: 'Years',
    quarterList: 'Quarters',
    // A quarter chip under `granularity="quarter"`. A template for the reason the
    // header is one: `T1` and `第1四半期` are arrangements, not translations of `Q`.
    quarter: 'Q{{quarter}}',
    prevYears: 'Previous 12 years',
    nextYears: 'Next 12 years',
    today: 'Today',
    // The header above the grid, as ONE template. It was `${month} ${year}` in
    // TypeScript, which is English word order with an English separator: ja-JP
    // writes 2026年3月 and cannot get there by translating a word.
    header: '{{month}} {{year}}',
    // The year view's header, same reason — the en dash was hardcoded too.
    yearRange: '{{from}} – {{to}}',
    // A day cell's accessible name. `{{date}}` is the adapter's `longDate`, so
    // the date itself is `Intl`-ordered and `Intl`-punctuated; the catalog owns
    // only where the weekday goes relative to it.
    dayLabel: '{{weekday}}, {{date}}',
  },
  imageCropper: {
    empty: 'No image',
    window: 'Crop region',
    keyHelp:
      'Arrow keys move the crop. Hold Alt with an arrow key to resize it, and Shift for larger steps. ' +
      'The crop is announced as left, top, width and height in image pixels.',
    transformHelp: 'Plus and minus zoom the image. R turns it clockwise, and Shift with R the other way.',
    zoomed: 'Zoom {{percent}}%',
    rotated: 'Rotated {{degrees}}°',
  },
  sortableList: {
    keyHelp:
      'Press Space to pick this item up, then use the arrow keys to move it. ' +
      'Press Space again to drop it, or Escape to put it back.',
    grabbed: 'Grabbed. {{index}} of {{total}}.',
    moved: '{{index}} of {{total}}.',
    dropped: 'Dropped. {{index}} of {{total}}.',
    cancelled: 'Move cancelled.',
    groupKeyHelp:
      'Press Space to pick this item up, then use the arrow keys to move it, within its list or into the next one. ' +
      'Press Space again to drop it, or Escape to put it back.',
    movedTo: 'Moved to {{list}}. {{index}} of {{total}}.',
    listPosition: 'list {{index}} of {{total}}',
  },
  cascader: {
    // Accessible name of the button above a level on a narrow screen.
    back: 'Back to {{label}}',
  },
  colorPicker: {
    // The saturation / brightness canvas is a `role="group"`, which has no
    // `aria-valuenow` — so its two values ride in its name.
    area: 'Saturation and brightness, {{saturation}}% and {{brightness}}%',
    hue: 'Hue',
    alpha: 'Opacity',
    // The format strip. Three initialisms most locales keep as they are — which
    // is the reason they were left as literals, and not a reason a locale should
    // be unable to change them.
    formatHex: 'HEX',
    formatRgb: 'RGB',
    formatHsl: 'HSL',
    // Channel field labels. Each `<span>` is inside the `<label>` that names its
    // number input, so these are accessible names, not decoration. The `%` is
    // part of the string on purpose: a locale that spaces it differently, or
    // spells the channel with a different letter, needs to move both together.
    channelHex: 'HEX',
    channelRed: 'R',
    channelGreen: 'G',
    channelBlue: 'B',
    channelHue: 'H',
    channelSaturation: 'S%',
    channelLightness: 'L%',
    channelAlpha: 'A%',
  },
  // What a chart shows in place of its marks: no data, a request in flight, a failed
  // load. One set for every chart; each has a `*Label` input over it.
  chart: {
    empty: 'No data',
    loading: 'Loading…',
    error: 'Could not load',
  },
  barChart: {
    label: 'Bar chart',
    total: 'Total',
    value: 'Value',
    datum: '{{label}}: {{value}}',
  },
  calendarHeatmap: {
    label: 'Calendar heatmap',
    cell: '{{date}}: {{count}}',
  },
  lineChart: {
    label: 'Line chart',
    areaLabel: 'Area chart',
  },
  donutChart: {
    label: 'Donut chart',
    pieLabel: 'Pie chart',
    value: 'Value',
    share: 'Share',
  },
  // The legend every chart draws, and the one apps place themselves. `toggleLabel`
  // names the list when its rows are buttons; `hidden` is a lowercase status word,
  // the way `stepper.completed` is one, read after a hidden row's name.
  chartLegend: {
    toggleLabel: 'Toggle series visibility',
    hidden: 'hidden',
  },
  // `x` and `y` are the axes' names, the letters every locale writes them with.
  scatterChart: {
    label: 'Scatter chart',
    x: 'X',
    y: 'Y',
    size: 'Size',
  },
  radarChart: {
    label: 'Radar chart',
    polarAreaLabel: 'Polar area chart',
  },
  heatmapChart: {
    label: 'Heatmap chart',
    noData: 'No data',
  },
  // `fromPrevious` and `fromFirst` head the data table's conversion columns;
  // `ofPrevious` / `ofFirst` write the same ratio into a stage's accessible name.
  funnelChart: {
    label: 'Funnel chart',
    stage: 'Stage',
    value: 'Value',
    fromPrevious: 'From previous',
    fromFirst: 'From first',
    ofPrevious: '{{percent}} of previous',
    ofFirst: '{{percent}} of first',
    stageName: '{{label}}: {{value}}',
    stageNameOne: '{{label}}: {{value}}, {{conversion}}',
    stageNameBoth: '{{label}}: {{value}}, {{previous}}, {{first}}',
  },
  // `changeStep` and `totalStep` are each step's accessible name; `{{change}}`
  // arrives signed and formatted, so the sentence carries no sign of its own.
  waterfallChart: {
    label: 'Waterfall chart',
    step: 'Step',
    change: 'Change',
    runningTotal: 'Running total',
    changeStep: '{{label}}: {{change}}, running total {{total}}',
    totalStep: '{{label}}: total {{total}}',
  },
  treemapChart: {
    label: 'Treemap chart',
    value: 'Value',
    share: 'Share',
  },
  // The four `summary*` / `noValue` sentences are the drawing's accessible name,
  // one per combination of a missing value and a missing target.
  bulletChart: {
    label: 'Bullet chart',
    target: 'Target',
    value: 'Value',
    range: 'Range {{index}}',
    rangeValue: '{{from}} – {{to}}',
    summary: '{{label}}: {{value}} of target {{target}}',
    summaryNoTarget: '{{label}}: {{value}}',
    summaryNoValue: '{{label}}: no value, target {{target}}',
    noValue: '{{label}}: no value',
  },
  // `q1` and `q3` are the quartiles' notation, written the same in every locale,
  // the way `scatterChart.x` is. `moreOutliers` keeps the count count-neutral.
  boxplotChart: {
    label: 'Box plot',
    group: 'Group',
    upperWhisker: 'Upper whisker',
    q3: 'Q3',
    median: 'Median',
    q1: 'Q1',
    lowerWhisker: 'Lower whisker',
    outliers: 'Outliers',
    moreOutliers: '+{{count}} more',
  },
  // A period's four prices, in the order a trader reads them.
  candlestickChart: {
    label: 'Candlestick chart',
    open: 'Open',
    high: 'High',
    low: 'Low',
    close: 'Close',
  },
  compare: {
    label: 'Comparison divider',
  },
  // The two `roledescription` values are spoken INSTEAD of the role name, so they
  // are lowercase nouns ("carousel", "slide") the way a role name would be — not
  // sentence-case labels like the ones above them.
  carousel: {
    label: 'Carousel',
    goToSlide: 'Go to slide {{index}}',
    position: 'Slide {{current}} of {{total}}',
    slidePosition: '{{current}} of {{total}}',
    prev: 'Previous slide',
    next: 'Next slide',
    pagination: 'Carousel pagination',
    roledescription: 'carousel',
    slideRoledescription: 'slide',
  },
  alert: {
    close: 'Close alert',
  },
  tag: {
    remove: 'Remove {{label}}',
  },
  qr: {
    label: 'QR code',
  },
  image: {
    viewer: 'Image preview',
    open: 'Open preview',
    close: 'Close preview',
    counter: '{{current}} / {{total}}',
    position: 'Image {{current}} of {{total}}',
  },
  window: {
    close: 'Close',
    minimize: 'Minimize',
    maximize: 'Maximize',
    restore: 'Restore',
    restoreDown: 'Restore down',
    restoreWindow: 'Restore {{title}}',
    closeWindow: 'Close window',
    closeNamed: 'Close {{title}}',
    untitled: 'Untitled',
    taskbar: 'Minimized windows',
    taskbarAll: 'Open windows',
    taskbarMore: 'More windows: {{count}}',
    moveMode: 'Moving the window. Use the arrow keys, Enter to finish, Escape to cancel.',
    resizeMode: 'Resizing the window. Use the arrow keys, Enter to finish, Escape to cancel.',
    moved: 'Window moved to {{x}}, {{y}}',
    resized: 'Window resized to {{width}} by {{height}}',
  },
  dialog: {
    close: 'Close dialog',
  },
  // Deliberately generic: a popover panel has no universal name, and an unnamed
  // `role="dialog"` announces as nothing at all. Override per instance with
  // `[ariaLabel]`.
  popover: {
    label: 'Popover',
  },
  // `<wr-editor>`. `heading` is one template for the three levels, and
  // `shortcut` joins a label to its key chord in a tooltip, so a locale owns
  // the punctuation (ja and zh use full-width brackets). The three `key*`
  // values are the modifier names printed on the keys — German keyboards say
  // Strg — while Apple keyboards get the ⌘ ⌥ ⇧ glyphs, which are not words.
  editor: {
    label: 'Rich text',
    toolbar: 'Formatting',
    bold: 'Bold',
    italic: 'Italic',
    underline: 'Underline',
    strike: 'Strikethrough',
    code: 'Inline code',
    paragraph: 'Paragraph',
    heading: 'Heading {{level}}',
    bulletList: 'Bulleted list',
    orderedList: 'Numbered list',
    blockquote: 'Quote',
    codeBlock: 'Code block',
    link: 'Insert link',
    horizontalRule: 'Horizontal line',
    undo: 'Undo',
    redo: 'Redo',
    linkUrl: 'Link address',
    linkApply: 'Apply',
    linkRemove: 'Remove link',
    linkInvalid: 'This address cannot be used as a link.',
    shortcut: '{{label}} ({{keys}})',
    keyCtrl: 'Ctrl',
    keyShift: 'Shift',
    keyAlt: 'Alt',
    // Read before a task item's text, so a screen reader gets the state that the
    // checkbox glyph carries visually.
    taskDone: 'Done:',
    taskTodo: 'To do:',
  },
  // `<wr-kbd chord>`: what the keys are called on this locale's keycaps, so a
  // German sheet says Strg where an English one says Ctrl. macOS gets the ⌘ ⌥
  // ⇧ glyphs instead, which are not words.
  kbd: {
    ctrl: 'Ctrl',
    shift: 'Shift',
    alt: 'Alt',
    enter: 'Enter',
    esc: 'Esc',
    tab: 'Tab',
    space: 'Space',
    backspace: 'Backspace',
    delete: 'Delete',
    home: 'Home',
    end: 'End',
    pageUp: 'Page Up',
    pageDown: 'Page Down',
  },
  // Count-neutral on purpose: `wrInterpolate` does `{{name}}` substitution only,
  // with no plural support, so "Matches available: 1" has to read correctly too.
  mention: {
    listbox: 'Mentions',
    available: 'Matches available: {{count}}',
    inserted: 'Inserted: {{label}}',
  },
  comment: {
    send: 'Send',
    replies: 'Replies',
  },
  drawer: {
    close: 'Close drawer',
  },
  datePicker: {
    open: 'Open calendar',
    openTime: 'Open time picker',
    openDateTime: 'Open date and time picker',
    openRange: 'Open range calendar',
    panel: 'Choose date',
    panelTime: 'Choose time',
    panelDateTime: 'Choose date and time',
    panelRange: 'Choose date range',
    panelRangeDateTime: 'Choose date and time range',
    // What the field shows, and reads back, in `mode="quarter"` and `mode="week"`.
    quarterValue: 'Q{{quarter}} {{year}}',
    weekValue: 'Week {{week}}, {{year}}',
    rangeStart: 'Range start',
    rangeEnd: 'Range end',
    startTime: 'Start time',
    endTime: 'End time',
    hours: 'Hours',
    minutes: 'Minutes',
    seconds: 'Seconds',
    incrementHours: 'Increment hours',
    decrementHours: 'Decrement hours',
    incrementMinutes: 'Increment minutes',
    decrementMinutes: 'Decrement minutes',
    incrementSeconds: 'Increment seconds',
    decrementSeconds: 'Decrement seconds',
    toggleAmPm: 'Toggle AM / PM',
    // Rendered in the meridiem column and re-announced by its `aria-live` span on
    // every toggle, so it is a translated word rather than a fixed glyph — `wrRu`
    // spells these ДП / ПП.
    am: 'AM',
    pm: 'PM',
  },
  bottomNav: {
    label: 'Main navigation',
    more: 'More',
    containsCurrent: 'contains the current page',
  },
  sidebar: {
    label: 'Sidebar',
    containsCurrent: 'contains the current page',
    containsUnread: 'contains unread items',
    subpages: 'Sub-pages of {{title}}',
    // Heard, never seen: it joins a row's title, badge and count into one name
    // ("Charts, New, 18 pages"), so a frozen comma is heard on every row.
    separator: ',',
  },
  spinner: {
    label: 'Loading',
  },
  rating: {
    label: 'Rating',
  },
  gauge: {
    label: 'Gauge',
  },
  graph: {
    label: 'Graph',
    // Read out inside each node of <wr-graph>. `{{names}}` is a list the component
    // has already joined with Intl.ListFormat, so the sentence never carries a count.
    // Each value is a whole sentence with its own terminator: a node with both reads
    // the two joined by a single space, and adds no punctuation of its own.
    parents: 'Parents: {{names}}.',
    children: 'Children: {{names}}.',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    fit: 'Fit to view',
  },
  progress: {
    label: 'Progress',
  },
  meterGroup: {
    label: 'Meter',
    value: 'Value',
    share: 'Share',
  },
  sparkline: {
    value: 'Value',
    state: '{{label}}: {{state}}',
  },
  knob: {
    label: 'Value',
  },
  slider: {
    label: 'Value',
    // Range mode gives each end its own thumb, and each thumb its own name — a
    // screen reader otherwise reads the same word twice for two different values.
    lower: 'Lower value',
    upper: 'Upper value',
  },
  speedDial: {
    label: 'Actions',
  },
  statistic: {
    // The delta chip, e.g. `+12.4%`. The number is formatted through
    // `Intl.NumberFormat` (so its sign, digits and decimal separator follow
    // `LOCALE_ID`, matching the value above it), and this template owns whether
    // a space sits between it and the unit.
    delta: '{{value}}{{suffix}}',
    // The unit the component appends when the consumer binds no `deltaSuffix`.
    deltaSuffix: '%',
  },
  result: {
    notFound: 'Sorry, the page you visited does not exist.',
    forbidden: 'Sorry, you are not authorized to access this page.',
    serverError: 'Sorry, something went wrong.',
  },
  loadState: {
    // `wr-load-state`: the failure's title and its retry. The library ships no
    // error copy beyond this generic title; the message is the app's to show.
    failed: 'Could not load',
    retry: 'Try again',
  },
  date: {
    months: {
      jan: 'January',
      feb: 'February',
      mar: 'March',
      apr: 'April',
      may: 'May',
      jun: 'June',
      jul: 'July',
      aug: 'August',
      sep: 'September',
      oct: 'October',
      nov: 'November',
      dec: 'December',
    },
  },
  rotateReveal: {
    // The word before the last item of the phrase a screen reader hears while
    // the words swap: "A, B and C". The separator stays a comma in every
    // locale; only the word is localised.
    conjunction: 'and',
  },
  marquee: {
    // The pause button at the end of the row, named for what pressing it does
    // next: the row moves, so "Pause"; the row stands, so "Play".
    pause: 'Pause',
    play: 'Play',
  },
  httpError: {
    network: 'No connection to the server. Check your network and try again.',
    400: 'The server did not accept the data. Check the fields.',
    401: 'Your session has ended. Sign in again.',
    403: 'You do not have permission for this action.',
    404: 'Not found. It may have been deleted.',
    409: 'This conflicts with existing data. Refresh the page and try again.',
    413: 'The data is too large to send.',
    422: 'Some of the data is not valid. Check the fields.',
    429: 'Too many requests. Try again in a moment.',
    503: 'The server is unavailable. Try again in a minute.',
    '4xx': 'The request was refused. Error code: {{status}}.',
    '5xx': 'The server failed. Try again later. Error code: {{status}}.',
    unknown: 'Something went wrong. Try again later.',
  },
  themeSwitch: {
    label: 'Theme',
    light: 'Light',
    dark: 'Dark',
    auto: 'System',
    toggle: 'Dark theme',
  },
  localeSwitch: {
    label: 'Language',
  },
};
