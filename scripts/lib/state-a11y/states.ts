/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * The states `check:state-a11y` drives, and the only hand-maintained part
 * of that gate.
 *
 * Selectors are the library's own BEM classes wherever possible. Those are
 * public API — consumers style against them and they do not get renamed on a
 * whim — so a table written against `.wr-option--selected` is stabler than one
 * written against the showcase's demo markup, which is free to change.
 *
 * Adding one: give it an `id` that reads as "component / state", the docs route
 * it lives on, the steps that create it, and a `target` that EXISTS ONLY in
 * that state.
 *
 * **A `target` is NATIVE CSS; a step's selector is Playwright's.** Steps go
 * through `page.locator()`, which understands `:has-text()` and `:text-is()` —
 * and those are how you reach the second demo of something on a page where the
 * first one is the wrong variant. A `target` reaches `element.closest()` inside
 * the browser instead, where the same selector is a `SyntaxError` that aborts
 * the whole run. The target is asserted visible before anything is measured, and a
 * miss fails the run rather than passing quietly — so a wrong selector is loud,
 * which is the whole reason it is a separate field from `scope`.
 */

const REF = '/reference/components';

/**
 * Scope a selector to a live demo.
 *
 * Not cosmetic. The showcase's own chrome is built out of the library, so the
 * FIRST `.wr-dropdown-trigger` on every page is the header's version switcher
 * and the first `.wr-tabs__tab` may be a docs tab — a table written against
 * bare class names silently measures the docs site instead of the component it
 * names. Overlay panels still escape to the overlay container, so only the
 * trigger and the in-page states take this.
 */
const demo = (selector: string): string => `:is(ngwr-doc-snippet, ngwr-doc-playground) ${selector}`;

/**
 * `demo()` prefixes ONE selector, so a comma inside it would scope the first
 * branch and leave the rest matching the whole page. Alternatives go through
 * here instead, and each branch gets the prefix.
 */
const demoAny = (...selectors: readonly string[]): string => selectors.map(demo).join(', ');

/**
 * Scope a selector to the live overlay.
 *
 * A page that opens with its preview carries a static picture of the open panel,
 * drawn from the library's own classes and earlier in the document than any
 * overlay, so a bare `.wr-dialog-panel` matches the picture first: visible
 * before a single step has run.
 */
const overlay = (selector: string): string => `.wr-overlay-container ${selector}`;

export const STATES: readonly State[] = [
  // ── Overlays. Prerendered HTML does not contain them at all, so every pixel
  // below this comment is unmeasured by both other gates.
  {
    id: 'select/panel',
    route: `${REF}/select`,
    steps: [{ click: demo('.wr-select__trigger') }],
    target: '.wr-option',
    scope: '.wr-select-panel',
    note: 'wr-option--selected measured 4.17:1 in light before the -ink move.',
  },
  {
    id: 'select/option-active',
    route: `${REF}/select`,
    steps: [{ click: demo('.wr-select__trigger') }, { press: 'ArrowDown' }],
    target: '.wr-option--active, .wr-option[aria-selected="true"]',
    scope: '.wr-select-panel',
  },
  {
    id: 'dropdown/menu',
    route: `${REF}/dropdown`,
    // Opening leaves focus on the trigger: ArrowDown walks in, so the sweep
    // still sees a focused row.
    steps: [{ click: demo('.wr-dropdown-trigger') }, { press: 'ArrowDown' }],
    target: overlay('.wr-dropdown-menu'),
    scope: overlay('.wr-dropdown-menu'),
  },
  {
    id: 'dropdown/item-hover',
    route: `${REF}/dropdown`,
    steps: [{ click: demo('.wr-dropdown-trigger') }, { hover: overlay('.wr-dropdown-item') }],
    target: overlay('.wr-dropdown-item'),
    scope: overlay('.wr-dropdown-menu'),
  },
  {
    id: 'context-menu/open',
    route: `${REF}/context-menu`,
    steps: [{ rightClick: demo('.wr-context-menu-host') }, { press: 'ArrowDown' }],
    target: overlay('.wr-context-menu-item'),
    scope: overlay('.wr-context-menu'),
    note: 'Opening moves no focus; ArrowDown anywhere on the page walks in at the first row.',
  },
  {
    id: 'context-menu/item-hover',
    route: `${REF}/context-menu`,
    steps: [{ rightClick: demo('.wr-context-menu-host') }, { hover: overlay('.wr-context-menu-item') }],
    target: overlay('.wr-context-menu-item'),
    scope: overlay('.wr-context-menu'),
  },
  {
    id: 'command-palette/active-option',
    route: `${REF}/command-palette`,
    steps: [{ click: demo('button:has-text("Open palette")') }],
    // Under the root, which the page's static picture of the panel does not have.
    target: '.wr-command-palette .wr-command-palette__option--active',
    scope: '.wr-command-palette',
    note: 'The shortcut <kbd> here measured 4.17:1 in light — a translucent chip over the active row tint.',
  },
  {
    id: 'cascader/panel',
    route: `${REF}/cascader`,
    steps: [{ click: demo('.wr-cascader__trigger') }, { press: 'ArrowDown' }],
    target: '.wr-cascader__opt',
    scope: '.wr-cascader-panel',
  },
  {
    id: 'cascader/option-active',
    route: `${REF}/cascader`,
    steps: [{ click: demo('.wr-cascader__trigger') }, { hover: '.wr-cascader__opt' }],
    target: '.wr-cascader__opt',
    scope: '.wr-cascader-panel',
  },
  {
    id: 'date-picker/calendar',
    route: `${REF}/date-picker`,
    steps: [{ click: demo('.wr-date-picker__trigger') }],
    target: '.wr-calendar__day',
    scope: '.wr-calendar',
    note: 'wr-calendar__day--today paints --wr-calendar-accent, which no token grep finds.',
  },
  {
    id: 'dialog/open',
    route: `${REF}/dialog`,
    steps: [{ click: demo('.wr-btn:has-text("Open confirm dialog")') }],
    target: overlay('.wr-dialog-panel'),
    scope: overlay('.wr-dialog-panel'),
  },
  {
    id: 'drawer/open',
    route: `${REF}/drawer`,
    steps: [{ click: demo('.wr-btn:has-text("Open drawer")') }],
    target: overlay('.wr-drawer__panel'),
    scope: overlay('.wr-drawer__panel'),
  },
  {
    id: 'popconfirm/open',
    route: `${REF}/popconfirm`,
    steps: [{ click: demo('.wr-popconfirm-trigger') }],
    target: overlay('.wr-popconfirm'),
    scope: overlay('.wr-popconfirm'),
  },
  {
    id: 'toast/danger',
    route: `${REF}/toast`,
    steps: [{ click: demo('.wr-btn:has-text("Danger")') }, { wait: 200 }],
    target: overlay('.wr-toast'),
    scope: overlay('.wr-toast'),
  },
  {
    id: 'lightbox/open',
    route: `${REF}/lightbox`,
    steps: [{ click: demo('.wr-lightbox__trigger') }, { wait: 200 }],
    target: demo('.wr-lightbox'),
    scope: '.wr-lightbox',
  },

  // ── Hover and selection states on the page itself. Painted, but only after
  // an interaction, so a page at rest never shows them either.
  {
    id: 'segmented/option-hover',
    route: `${REF}/segmented`,
    steps: [{ hover: demo('.wr-segmented__option:not(.wr-segmented__option--selected)') }],
    target: demo('.wr-segmented__option'),
    scope: demo('.wr-segmented'),
    note: 'Was 4.19:1 in light for as long as the rule existed.',
  },
  {
    id: 'tree/row-selected',
    route: `${REF}/tree`,
    steps: [{ click: demo('.wr-tree__label') }],
    target: demoAny('.wr-tree__row--selected', '.wr-tree__row[aria-selected="true"]'),
    scope: demo('.wr-tree'),
  },
  {
    id: 'tree/row-hover',
    route: `${REF}/tree`,
    steps: [{ hover: demo('.wr-tree__row') }],
    target: demo('.wr-tree__row'),
    scope: demo('.wr-tree'),
  },
  {
    id: 'table/row-hover',
    route: `${REF}/table`,
    steps: [{ hover: demo('.wr-table__tr--link') }],
    target: demo('.wr-table__tr--link'),
    scope: demo('.wr-table'),
  },
  {
    id: 'button/focus-ring',
    route: `${REF}/button`,
    steps: [{ focus: demo('.wr-btn--primary') }],
    target: demo('.wr-btn--primary'),
    scope: demo('.wr-btn--primary'),
  },
  {
    id: 'input/focus',
    route: `${REF}/input`,
    steps: [{ focus: demo('input.wr-input') }],
    target: demo('input.wr-input'),
    scope: demo('.wr-input-group'),
  },
  {
    id: 'tabs/tab-hover',
    route: `${REF}/tabs`,
    steps: [{ hover: demo('.wr-tabs__tab:not(.wr-tabs__tab--active)') }],
    target: demo('.wr-tabs__tab'),
    scope: demo('.wr-tabs'),
  },
  {
    id: 'pagination/page-hover',
    route: `${REF}/pagination`,
    steps: [{ hover: demo('.wr-pagination__page') }],
    target: demo('.wr-pagination__page'),
    scope: demo('.wr-pagination'),
  },
  {
    id: 'mention/panel',
    route: `${REF}/mention`,
    steps: [{ fill: [demo('textarea'), 'hey @'] }, { wait: 200 }],
    target: '.wr-mention-panel__option',
    scope: '.wr-mention-panel',
  },
  {
    id: 'color-picker/panel',
    route: `${REF}/color-picker`,
    steps: [{ click: demo('.wr-color-picker') }, { wait: 300 }],
    target: demo('.wr-color-picker__field'),
    scope: '.wr-color-picker__inputs',
  },
  {
    id: 'speed-dial/open',
    route: `${REF}/speed-dial`,
    steps: [{ click: demo('.wr-speed-dial__trigger') }],
    target: demo('.wr-speed-dial__action'),
    scope: demo('.wr-speed-dial'),
  },
  {
    id: 'tour/step',
    // A service, so its page is under /reference/services rather than /components.
    route: '/reference/services/tour',
    // By TEXT, not by intent. It used to be `.wr-btn--secondary`, which was
    // unique only because `secondary` was the one intent this page used twice —
    // v15 removed that intent and the demo's two buttons are both `primary` now,
    // so a class selector picks "Save changes" and the tour never opens. A state
    // that did not paint fails the run, which is how this was caught, but the
    // label is the honest anchor either way.
    steps: [{ click: demo('.wr-btn:has-text("Show me around")') }, { wait: 400 }],
    target: '.wr-tour-popup',
    scope: '.wr-tour-popup',
  },
  {
    id: 'window/open',
    route: `${REF}/window`,
    // The macOS demo, NOT the first button on the page — `wr-window`'s chrome is
    // per-OS and the default `os: 'auto'` resolves from the user agent, so the
    // first button paints traffic lights on a Mac and a close-only title bar on
    // a Linux runner. That is not a flake: the Linux chrome is close-only by
    // DEFAULT (a convention, overridable with `showMinimize`), and a state whose
    // DOM depends on where the sweep runs cannot have a baseline.
    steps: [{ click: demo('.wr-btn:has-text("macOS")') }, { wait: 300 }],
    target: overlay('.wr-window'),
    scope: overlay('.wr-window'),
    note: 'macOS chrome: 28px buttons painting 16px traffic lights, so target-size passes since 15.1.0.',
  },
  {
    id: 'window/inactive',
    route: `${REF}/window`,
    // Two windows: the second takes the keyboard, and the first dims its title
    // bar and greys its traffic lights. A colour pair no page at rest paints,
    // and the one 15.1.0 added.
    steps: [
      { click: demo('.wr-btn:has-text("Open first")') },
      { wait: 300 },
      { click: demo('.wr-btn:has-text("Open second")') },
      { wait: 300 },
    ],
    target: '.wr-window--inactive .wr-window__title',
    scope: '.wr-window--inactive',
  },
  {
    id: 'window/keyboard-move',
    route: `${REF}/window`,
    // Alt+F7's mode: the dashed ring and the live region that says how to use
    // it. Reached through the demo's own button, since a forced key press would
    // need focus inside a window that has just opened.
    steps: [
      { click: '#keyboard-move-and-resize ngwr-doc-snippet .wr-btn:has-text("Open window")' },
      { wait: 300 },
      { click: demo('.wr-btn:has-text("Move with the keyboard")') },
      { wait: 200 },
    ],
    target: '.wr-window--keyboard-moving',
    scope: '.wr-window--keyboard-moving',
  },
  {
    id: 'window/slots',
    route: `${REF}/window`,
    // Consumer content in the title bar (a tag) and a status bar under the body,
    // both new in 15.1.0 and both inside the dialog's own name and structure.
    // The section's id, since its one button reads "Open window" like three others.
    steps: [{ click: '#title-bar-and-status-bar ngwr-doc-snippet .wr-btn' }, { wait: 300 }],
    target: '.wr-window__status-bar',
    scope: '.wr-window:has(.wr-window__status-bar)',
  },
  {
    id: 'window/chrome-windows',
    route: `${REF}/window`,
    // The other arm of the same template — different markup, different button
    // sizes — and nothing had ever measured it.
    steps: [{ click: demo('.wr-btn:has-text("Windows")') }, { wait: 300 }],
    target: overlay('.wr-window--os-windows .wr-window__chrome-action--minimize'),
    scope: overlay('.wr-window--os-windows'),
  },
  {
    id: 'popover/open',
    route: `${REF}/popover`,
    steps: [{ click: demo('.wr-popover-trigger') }],
    target: overlay('.wr-popover-overlay'),
    scope: overlay('.wr-popover-overlay'),
  },

  // ── Selected / active states that a page at rest never shows, and the hover
  // twins of the ones it does.
  {
    id: 'tabs/tab-active',
    route: `${REF}/tabs`,
    steps: [{ hover: demo('.wr-tabs__tab--active') }],
    target: demo('.wr-tabs__tab--active'),
    scope: demo('.wr-tabs'),
  },
  {
    id: 'segmented/option-selected',
    route: `${REF}/segmented`,
    steps: [{ hover: demo('.wr-segmented__option--selected') }],
    target: demo('.wr-segmented__option--selected'),
    scope: demo('.wr-segmented'),
  },
  {
    id: 'pagination/page-active',
    route: `${REF}/pagination`,
    steps: [{ hover: demo('.wr-pagination__page[aria-current="page"]') }],
    target: demo('.wr-pagination__page[aria-current="page"]'),
    scope: demo('.wr-pagination'),
  },
  {
    id: 'tree/chip',
    route: `${REF}/tree`,
    steps: [{ click: demo('.wr-tree__trigger') }, { click: demo('.wr-tree__label') }],
    target: demoAny('.wr-tree__chip', '.wr-tree__row--selected'),
    scope: demo('.wr-tree'),
  },
  {
    id: 'anchor/link-hover',
    route: `${REF}/anchor`,
    // Its `--active` twin needs a scroll position, which is a state this table
    // cannot create from a selector — the hover rule is the one that paints an
    // intent as text, and it is reachable.
    steps: [{ hover: demo('.wr-anchor__link') }],
    target: demo('.wr-anchor__link'),
    scope: demo('.wr-anchor'),
  },
  {
    id: 'list/item-hover',
    route: `${REF}/list`,
    steps: [{ hover: demo('.wr-list__item') }],
    target: demo('.wr-list__item'),
    scope: demo('.wr-list'),
  },
  {
    id: 'collapse/header-hover',
    route: `${REF}/collapse`,
    steps: [{ hover: demo('.wr-collapse__header') }],
    target: demo('.wr-collapse__header'),
    scope: demo('.wr-collapse'),
  },
  {
    id: 'breadcrumbs/link-hover',
    route: `${REF}/breadcrumbs`,
    steps: [{ hover: demo('.wr-breadcrumbs__link') }],
    target: demo('.wr-breadcrumbs__link'),
    scope: demo('.wr-breadcrumbs'),
  },
  {
    id: 'stepper/header-hover',
    route: `${REF}/stepper`,
    steps: [{ hover: demo('.wr-stepper__header') }],
    target: demo('.wr-stepper__header'),
    scope: demo('.wr-stepper'),
  },
  {
    id: 'transfer/item-hover',
    route: `${REF}/transfer`,
    steps: [{ hover: demo('.wr-transfer__item') }],
    target: demo('.wr-transfer__item'),
    scope: demo('.wr-transfer'),
  },
  {
    id: 'table/sort-active',
    route: `${REF}/table`,
    steps: [{ click: demo('.wr-table th button') }],
    target: demo('.wr-table th[aria-sort="ascending"]'),
    scope: demo('.wr-table'),
  },
  {
    id: 'calendar/today-and-selected',
    route: `${REF}/calendar`,
    steps: [{ hover: demo('.wr-calendar__day--today') }],
    target: demo('.wr-calendar__day--today'),
    scope: demo('.wr-calendar'),
    note: 'Paints --wr-calendar-accent, a component-local alias no token grep reaches.',
  },

  // ── Focus rings. A focus ring is a state by definition and the one both other
  // gates are structurally blind to.
  {
    id: 'switch/focus',
    route: `${REF}/switch`,
    steps: [{ focus: demo('.wr-switch input') }],
    target: demo('.wr-switch__track'),
    scope: demo('.wr-switch'),
  },
  {
    id: 'checkbox/focus',
    route: `${REF}/checkbox`,
    steps: [{ focus: demo('.wr-checkbox__input') }],
    target: demo('.wr-checkbox__box'),
    scope: demo('.wr-checkbox'),
  },
  {
    id: 'slider/thumb-focus',
    route: `${REF}/slider`,
    steps: [{ focus: demo('.wr-slider__thumb') }],
    target: demo('.wr-slider__thumb'),
    scope: demo('.wr-slider'),
  },
  {
    id: 'input-otp/cell-focus',
    route: `${REF}/input-otp`,
    steps: [{ focus: demo('.wr-input-otp__cell') }],
    target: demo('.wr-input-otp__cell'),
    scope: demo('.wr-input-otp'),
  },
  {
    id: 'select/trigger-hover',
    route: `${REF}/select`,
    steps: [{ hover: demo('.wr-select__trigger') }],
    target: demo('.wr-select__trigger'),
    scope: demo('.wr-select'),
  },
  {
    id: 'select/option-selected',
    route: `${REF}/select`,
    steps: [{ click: demo('.wr-select__trigger') }, { click: '.wr-option' }, { click: demo('.wr-select__trigger') }],
    target: '.wr-option--selected',
    scope: '.wr-select-panel',
    note: 'Measured 4.17:1 in light before the -ink move, and invisible to both other gates the whole time.',
  },
  {
    id: 'table/row-selected',
    route: `${REF}/table`,
    steps: [{ click: demo('.wr-table tbody .wr-checkbox__input') }],
    target: demo('.wr-table__tr--selected'),
    scope: demo('.wr-table'),
  },
  {
    id: 'table/filter-panel',
    route: `${REF}/table`,
    steps: [{ click: demo('.wr-table-filter') }, { wait: 200 }],
    target: '.wr-table-filter__item',
    scope: '.wr-table-filter__panel',
    note: 'wr-table-filter__reset is a real text button painting the intent — one of the six the hand audit caught.',
  },
  {
    id: 'carousel/dot-active',
    route: `${REF}/carousel`,
    steps: [{ hover: demo('.wr-carousel__dot--active') }],
    target: demo('.wr-carousel__dot--active'),
    scope: demo('.wr-carousel'),
  },
  {
    id: 'file-upload/zone-hover',
    route: `${REF}/file-upload`,
    steps: [{ hover: demo('.wr-file-upload__zone') }],
    target: demo('.wr-file-upload__zone'),
    scope: demo('.wr-file-upload'),
  },
  {
    id: 'splitter/divider-hover',
    route: `${REF}/splitter`,
    steps: [{ hover: demo('.wr-splitter__divider') }],
    target: demo('.wr-splitter__divider'),
    scope: demo('.wr-splitter'),
  },
  {
    id: 'lightbox/viewer-chrome',
    route: `${REF}/lightbox`,
    steps: [{ click: demo('.wr-lightbox__trigger') }, { wait: 300 }],
    target: '.wr-lightbox-viewer__close',
    scope: '.wr-lightbox-viewer',
  },
  {
    id: 'sidebar/item-active',
    route: `${REF}/sidebar`,
    steps: [{ hover: demo('.wr-sidebar__row--active') }],
    target: demo('.wr-sidebar__row--active'),
    scope: demo('.wr-sidebar'),
  },
  {
    id: 'tree/overlay-trigger',
    route: `${REF}/tree`,
    steps: [{ click: demo('.wr-tree__trigger') }, { wait: 200 }, { press: 'ArrowDown' }],
    target: '.wr-tree-panel .wr-tree__row',
    scope: '.wr-tree-panel',
  },
  {
    id: 'window/taskbar',
    route: `${REF}/window`,
    // A tab exists only for a MINIMIZED window, so the window has to be opened
    // and then minimized — the taskbar is empty otherwise, and an empty taskbar
    // is exactly the "measured nothing, reported green" case.
    // Opened through the macOS demo for the same reason `window/open` is: the
    // Linux chrome shows no minimize button unless one is asked for, so on a
    // Linux runner this entry's second click waited five seconds for an element
    // that was never going to appear. That is how the first nightly run went red.
    steps: [
      { click: demo('.wr-btn:has-text("macOS")') },
      { wait: 400 },
      { click: overlay('.wr-window__chrome-action--minimize') },
      { wait: 400 },
    ],
    target: '.wr-window-taskbar__tab',
    scope: '.wr-window-taskbar',
  },
  {
    id: 'window/taskbar-all',
    route: `${REF}/window`,
    // `show="all"`: a tab per open window, the active one pressed. Its own
    // modifier and `aria-pressed`, neither of which the minimized-only rail has.
    steps: [
      { click: demo('.wr-segmented__option:has-text("All")') },
      { click: demo('.wr-btn:has-text("Open inbox")') },
      { wait: 300 },
      { click: demo('.wr-btn:has-text("Open editor")') },
      { wait: 400 },
    ],
    target: '.wr-window-taskbar__tab--active',
    scope: '.wr-window-taskbar',
  },
  {
    id: 'window/taskbar-folded',
    route: `${REF}/window`,
    // Six windows on a rail capped at three, all minimized, and the "+3" menu
    // open: the folded rows render in the overlay, which no sweep at rest
    // reaches, and they carry the minimized modifier of their own.
    steps: [
      { click: demo('.wr-segmented__option:has-text("All")') },
      { click: demo('.wr-segmented__option:has-text("At most 3")') },
      { click: demo('.wr-btn:has-text("Open six")') },
      { wait: 400 },
      { click: demo('.wr-btn:has-text("Minimize all")') },
      { wait: 300 },
      { click: '.wr-window-taskbar__more' },
      { wait: 300 },
    ],
    target: '.wr-window-taskbar__fold-item--minimized',
    scope: '.wr-dropdown-overlay',
  },
  {
    id: 'date-picker/time',
    route: `${REF}/date-picker`,
    steps: [{ click: demo('.wr-date-picker--time .wr-date-picker__trigger') }, { wait: 200 }],
    target: '.wr-time-picker',
    scope: '.wr-time-picker',
  },
  {
    id: 'select/tag-mode',
    route: `${REF}/select`,
    steps: [{ hover: demo('.wr-select__trigger--tag') }],
    target: demo('.wr-select__chip-remove'),
    scope: demo('.wr-select'),
  },
  {
    id: 'select/search-mode',
    route: `${REF}/select`,
    steps: [{ click: demo('.wr-select__trigger--search') }, { wait: 200 }],
    target: '.wr-option',
    scope: '.wr-select-panel',
  },
  {
    id: 'tree/overlay-panel',
    route: `${REF}/tree`,
    steps: [{ click: demo('.wr-tree__trigger') }, { wait: 200 }, { press: 'ArrowDown' }],
    target: '.wr-tree-panel .wr-tree__row',
    scope: '.wr-tree-panel',
  },
  {
    id: 'table/filter-reset',
    route: `${REF}/table`,
    steps: [{ click: demo('.wr-table-filter') }, { wait: 200 }, { click: '.wr-table-filter__item' }],
    target: '.wr-table-filter__reset',
    scope: '.wr-table-filter__panel',
    note: 'A real text button painting the intent — one of the six the hand audit caught.',
  },
  {
    id: 'toast/close-all',
    route: `${REF}/toast`,
    // A real pointer, not a forced `:hover`: the stack fans out on a
    // `mouseenter` HANDLER, and "Close all" is not rendered until it has.
    steps: [{ click: demo('.wr-btn:has-text("Open 3 toasts")') }, { wait: 400 }, { pointer: '.wr-toast-host' }],
    target: '.wr-toast-host__close-all',
    scope: '.wr-toast-host',
  },
  {
    id: 'alert/dismissible',
    route: `${REF}/alert`,
    steps: [{ hover: demo('.wr-alert__close') }],
    target: demo('.wr-alert__close'),
    scope: demo('.wr-alert'),
  },
  {
    id: 'input/password-toggle',
    route: `${REF}/input`,
    steps: [{ hover: demo('.wr-input-group__toggle') }],
    target: demo('.wr-input-group__toggle'),
    scope: demo('.wr-input-group'),
  },
  {
    id: 'input-number/stepper-hover',
    route: `${REF}/input-number`,
    steps: [{ hover: demo('.wr-input-number__step') }],
    target: demo('.wr-input-number__step'),
    scope: demo('.wr-input-number'),
  },
  {
    id: 'event-calendar/month',
    route: `${REF}/event-calendar`,
    steps: [{ hover: demo('.wr-event-calendar__daynum') }],
    target: demo('.wr-event-calendar__daynum'),
    scope: demo('.wr-event-calendar'),
  },
  {
    id: 'burger/button',
    route: `${REF}/burger`,
    steps: [{ hover: demo('.wr-burger__btn') }],
    target: demo('.wr-burger__btn'),
    scope: demo('.wr-burger'),
  },
  {
    id: 'textarea/resize-handle',
    route: `${REF}/textarea`,
    steps: [{ hover: demo('.wr-textarea__resize') }],
    target: demo('.wr-textarea__resize'),
    scope: demo('.wr-textarea-wrap, .wr-textarea'),
  },
  // ── A phone. Every other gate loads each page at 1280 wide, so nothing
  // measures what a 390px screen with a touch pointer gets.
  {
    id: 'drawer/mobile',
    route: `${REF}/drawer`,
    viewport: 'mobile',
    steps: [{ click: demo('.wr-btn:has-text("Open drawer")') }, { wait: 300 }],
    target: overlay('.wr-drawer__panel'),
    scope: overlay('.wr-drawer__panel'),
  },
  {
    id: 'calendar-heatmap/mobile-scroller',
    route: '/charts/calendar-heatmap',
    viewport: 'mobile',
    steps: [{ focus: demo('wr-calendar-heatmap[tabindex="0"]') }],
    target: demo('wr-calendar-heatmap[tabindex="0"]'),
    note: 'Narrower than its year, the host scrolls sideways; the tab stop is what `scrollable-region-focusable` asks of it.',
  },

  // ── At-rest variants the other gates DO see, but only through two rules.
  // `check:contrast` runs `color-contrast` and `target-size` and nothing else;
  // these bring them under the full set, in both themes, which is where
  // `nested-interactive`, `aria-required-children` and the name rules live.
  {
    id: 'select/trigger-search',
    route: `${REF}/select`,
    steps: [],
    target: demo('.wr-select__trigger--search'),
  },
  {
    id: 'select/trigger-tag',
    route: `${REF}/select`,
    steps: [],
    target: demo('.wr-select__trigger--tag'),
  },
  {
    id: 'cascader/trigger',
    route: `${REF}/cascader`,
    steps: [],
    target: demo('.wr-cascader__trigger'),
  },
  {
    id: 'date-picker/trigger',
    route: `${REF}/date-picker`,
    steps: [],
    target: demo('.wr-date-picker__trigger'),
  },
  {
    id: 'tree/trigger',
    route: `${REF}/tree`,
    steps: [],
    target: demo('.wr-tree__trigger'),
  },
  {
    id: 'tabs/tab-disabled',
    route: `${REF}/tabs`,
    steps: [],
    target: demo('.wr-tabs__tab--disabled'),
  },
  {
    id: 'table/expand-btn',
    route: `${REF}/table`,
    steps: [],
    target: demo('.wr-table__expand-btn'),
  },
  {
    id: 'table/tree-toggle',
    route: `${REF}/table`,
    steps: [],
    target: demo('.wr-table__tree-toggle'),
  },
  {
    id: 'sortable-list/handle',
    route: `${REF}/sortable-list`,
    steps: [],
    target: demo('.wr-drag-handle'),
  },
  {
    id: 'event-calendar/colhead-today',
    route: `${REF}/event-calendar`,
    steps: [],
    target: demo('.wr-event-calendar__colhead--today'),
  },
  {
    id: 'tree/row-active',
    route: `${REF}/tree`,
    steps: [{ click: demo('.wr-tree__row') }],
    target: demo('.wr-tree__row--active'),
  },

  // ── States that need the interaction first.
  {
    id: 'select/option-disabled',
    route: `${REF}/select`,
    steps: [{ click: demo('.wr-select__trigger') }],
    target: '.wr-option--disabled',
    scope: '.wr-select-panel',
  },
  {
    id: 'dropdown/item-disabled',
    route: `${REF}/dropdown`,
    // The page has several dropdowns and they all say "Open", so the trigger is
    // reached through its own section rather than by position.
    steps: [
      { click: 'ngwr-doc-section:has(h2:text-is("Disabled item")) .wr-dropdown-trigger' },
      { press: 'ArrowDown' },
    ],
    target: '.wr-dropdown-item--disabled',
    scope: '.wr-dropdown-menu',
  },
  {
    id: 'context-menu/submenu-chevron',
    route: `${REF}/context-menu`,
    // The Basic demo's menu has no nested item, and it comes first on the page —
    // so the host is reached through its own section, the way the dropdown is.
    steps: [{ rightClick: '.ngwr-cm-demo:has-text("Right-click for nested options")' }, { press: 'ArrowDown' }],
    target: '.wr-context-menu-item__chevron',
    scope: '.wr-context-menu',
  },
  {
    id: 'cascader/option-disabled',
    route: `${REF}/cascader`,
    // The disabled leaf sits two columns in: United States -> California.
    steps: [
      { click: demo('.wr-cascader__trigger') },
      { click: '.wr-cascader-panel .wr-cascader__opt:has-text("United States")' },
      { click: '.wr-cascader-panel .wr-cascader__opt:has-text("California")' },
    ],
    target: '.wr-cascader__opt--disabled',
    scope: '.wr-cascader-panel',
  },

  // ── States that exist only as a consequence of scroll position or a file
  // choice. No selector reaches these; they were the last of the table's blind
  // spots and are the reason `scrollY` and `attach` exist.
  {
    id: 'back-top/visible',
    route: `${REF}/back-top`,
    steps: [{ scrollY: 1200 }],
    // The page's own floating button: the overview above the sections holds one at rest.
    target: 'ngwr-doc-section .wr-back-top__button',
  },
  {
    id: 'anchor/link-active',
    route: `${REF}/anchor`,
    steps: [{ scrollY: 900 }],
    target: demo('.wr-anchor__link--active'),
  },
  {
    id: 'file-upload/chosen',
    route: `${REF}/file-upload`,
    steps: [{ attach: [demo('input[type="file"]'), 'report.pdf', 'application/pdf'] }],
    target: '.wr-file-upload__remove',
  },
  {
    id: 'calendar/month-chip-selected',
    route: `${REF}/calendar`,
    steps: [{ click: demo('.wr-calendar__label') }],
    target: '.wr-calendar__chip--selected',
    scope: demo('.wr-calendar'),
    note: 'Found the month listbox had no accessible name — `aria-input-field-name`, both themes.',
  },
  {
    id: 'calendar/year-view',
    route: `${REF}/calendar`,
    // The year list is the same shape as the month one and had the same missing
    // name; only the month view was reachable, so only that half was caught.
    steps: [{ click: demo('.wr-calendar__label') }, { click: demo('.wr-calendar__label') }],
    target: '.wr-calendar__years',
    scope: demo('.wr-calendar'),
  },
  {
    id: 'table/filter-active',
    route: `${REF}/table`,
    steps: [
      { click: demo('.wr-table-filter__trigger') },
      { click: '.wr-table-filter__panel .wr-table-filter__item' },
      { press: 'Escape' },
    ],
    target: demo('.wr-table-filter--active'),
  },
  {
    id: 'tree/overlay-clear',
    route: `${REF}/tree`,
    steps: [{ click: demo('.wr-tree__trigger') }, { click: '.wr-tree-panel .wr-tree__row' }, { press: 'Escape' }],
    target: demo('.wr-tree__clear'),
  },
  {
    id: 'tree/chip-remove',
    route: `${REF}/tree`,
    // Chips exist only in overlay + multi, and the single-selection combobox
    // comes first on the page — so the trigger is reached through its section.
    steps: [
      { click: 'ngwr-doc-section:has(h2:text-is("Combobox mode — multi + chips")) .wr-tree__trigger' },
      { click: '.wr-tree-panel .wr-tree__row' },
      { press: 'Escape' },
    ],
    target: demo('.wr-tree__chip-remove'),
  },
  // The editor's live surface exists only in the browser: the prerendered page
  // holds the static preview and a HIDDEN mount point, so `check:a11y` has never
  // seen the contenteditable, the pressed tools or the link panel.
  {
    id: 'editor/focused',
    route: `${REF}/editor`,
    // A real click, not a forced `focus`: the frame's focus cue follows the
    // surface's `focus` EVENT, which a forced pseudo-class never fires.
    steps: [{ click: demo('.wr-editor__surface') }],
    target: demo('.wr-editor--focused'),
  },
  {
    id: 'editor/tool-active',
    route: `${REF}/editor`,
    // No step: the first demo opens on a heading, and ProseMirror puts the caret
    // at the start of the document, so Heading 3 is pressed from the first frame.
    steps: [],
    target: demo('.wr-editor__tool--active'),
    scope: demo('.wr-editor__toolbar'),
  },
  {
    id: 'editor/task-checked',
    route: `${REF}/editor`,
    steps: [],
    target: demo('.wr-editor__task--checked'),
    scope: demo('.wr-editor__surface'),
  },
  {
    id: 'editor/link-panel',
    route: `${REF}/editor`,
    steps: [{ click: demo('.wr-editor__tool[aria-haspopup="dialog"]') }],
    target: '.wr-editor-link',
    scope: '.wr-popover-overlay',
  },
  {
    id: 'editor/link-refused',
    route: `${REF}/editor`,
    steps: [
      { click: demo('.wr-editor__tool[aria-haspopup="dialog"]') },
      { fill: ['.wr-editor-link input', 'javascript:alert(1)'] },
      { press: 'Enter' },
    ],
    target: '.wr-editor-link__error',
    scope: '.wr-popover-overlay',
  },
];

/**
 * One action. `hover` / `focus` are forced through CDP rather than a pointer, so
 * they reach a state a single mouse position cannot — but a component that
 * listens for `mouseenter` rather than styling `:hover` needs the real thing,
 * and that is what `pointer` is for. The toast stack is the case: it fans out on
 * a `mouseenter` handler, and its "Close all" button does not exist until it
 * does.
 */
export type Step =
  | { readonly click: string }
  | { readonly rightClick: string }
  | { readonly hover: string }
  /** A REAL pointer move. `hover` forces the pseudo-class; this fires the events. */
  | { readonly pointer: string }
  | { readonly focus: string }
  | { readonly fill: readonly [selector: string, text: string] }
  | { readonly press: string }
  /**
   * Scroll the window down by N pixels. Some states exist only as a
   * consequence of scroll position — a back-to-top button appears past a
   * threshold, an anchor link marks itself active when its section is in view —
   * and no selector reaches them.
   */
  | { readonly scrollY: number }
  /**
   * Hand a file to a file input, by name and MIME type. The bytes are made up
   * on the spot rather than read from a fixture: nothing under test reads
   * them, and a binary in the repo for one gate is a fixture to keep alive.
   */
  | { readonly attach: readonly [selector: string, filename: string, mime: string] }
  | { readonly wait: number };

export interface State {
  /** `component/state`, and what `--filter` matches against. */
  readonly id: string;
  readonly route: string;
  readonly steps: readonly Step[];
  /** Must exist only once the state is real. Asserted visible, with a box. */
  readonly target: string;
  /** What axe runs over. Defaults to `target`; widen it to cover a whole panel. */
  readonly scope?: string;
  /**
   * `'mobile'` runs the state at 390×844 with touch on, which is what a phone
   * gets. Defaults to `'desktop'`.
   */
  readonly viewport?: 'desktop' | 'mobile';
  readonly note?: string;
}
