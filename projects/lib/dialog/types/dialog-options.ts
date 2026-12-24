/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { WrClassInput } from 'ngwr/utils';

/** The ARIA role a dialog panel announces. */
export type WrDialogRole = 'dialog' | 'alertdialog';

/**
 * What a dialog does with focus when it opens: `'first-tabbable'` focuses the
 * first tabbable element, `'dialog'` focuses the panel itself (no ring, so the
 * first Tab reaches the first control), `false` moves nothing. An element with
 * `cdkFocusInitial` wins in every mode.
 */
export type WrDialogAutoFocus = 'first-tabbable' | 'dialog' | false;

/** A dialog size: a width step, read from `--wr-dialog-width-<size>`, and the scale of the dialog's parts. */
export type WrDialogSize = 'sm' | 'md' | 'lg';

/**
 * Options accepted by `WrDialog.open()`.
 */
export interface WrDialogOptions<D = unknown> {
  /** Data payload exposed to the dialog content via `WR_DIALOG_DATA`. */
  readonly data?: D;
  /**
   * `alertdialog` for a dialog that interrupts with a question and expects an
   * answer. It is also described by its `[wrDialogContent]`, which `dialog` is
   * not: a form body read out as a description is noise, a one-line message is
   * the point.
   * @default 'dialog'
   */
  readonly role?: WrDialogRole;
  /**
   * Accessible name for a dialog that shows no title, written as `aria-label` on the
   * panel. A `[wrDialogTitle]` in the content wins: the panel is then named by it
   * through `aria-labelledby` and carries no `aria-label`.
   */
  readonly ariaLabel?: string;
  /** When `true`, clicks on the backdrop close the dialog. @default true */
  readonly closeOnBackdropClick?: boolean;
  /** When `true`, the Escape key closes the dialog. @default true */
  readonly closeOnEscape?: boolean;
  /**
   * When `true`, the dialog closes as soon as the URL changes — the Back button
   * and any `router.navigate()` alike. Nothing else ties a dialog to the route
   * it was opened on, so turning this off leaves the pane, its backdrop and its
   * focus trap over whatever page the app navigates to. Turn it off only for a
   * dialog that OWNS the navigation (a wizard that keeps its step in the URL).
   * `'path'` closes only when the path changes, so a dialog that writes its state
   * to the query string or the fragment stays open and still closes on a real
   * page change.
   * @default true
   */
  readonly closeOnNavigation?: boolean | 'path';
  /**
   * Render a dismiss (×) button in the panel's top-right corner. Set `false`
   * when the content supplies its own close affordance, or when the dialog must
   * be resolved through its own actions. @default true
   */
  readonly closable?: boolean;
  /** Accessible name for the dismiss button. Falls back to the `dialog.close` catalog key. */
  readonly closeLabel?: string;
  /**
   * `sm`, `md` or `lg`. A width step, 28rem, 40rem and 56rem unless the
   * `--wr-dialog-width-<size>` hooks say otherwise, and the scale of the
   * dialog: its padding, title, text, dismiss button and footer gap, through
   * the `--wr-dialog-*` hooks. `md` scales nothing. A `wr-btn` inside with no
   * `size` of its own takes this one, the buttons of `confirm()` and `alert()`
   * included. The panel gets the `wr-dialog-panel--<size>` class and still
   * narrows to the viewport gutter. An explicit `width` wins over the width
   * step only. With neither, the panel is as wide as its content.
   * @default undefined, or what `withDialog()` sets for `open()`
   */
  readonly size?: WrDialogSize;
  /**
   * A media query. While it matches, the dialog is a sheet at the bottom edge
   * of the viewport: full width, top corners rounded, sliding up, no taller
   * than `--wr-dialog-sheet-max-block-size`. While it does not, it is the usual
   * centred box. Crossing the breakpoint moves an open dialog between the two
   * without closing it. A sheet ignores `width`, `minWidth` and `maxWidth`;
   * `height` and `maxHeight` still apply. `null` turns off the app-wide
   * default for one dialog. Nothing is a sheet on the server.
   * @default undefined, or what `withDialog()` sets
   */
  readonly sheetAt?: string | null;
  /**
   * A media query. While it matches, the dialog takes the whole viewport: full
   * width and height (`100dvh`), no radius and no gutter. `[wrDialogContent]`
   * scrolls and the footer stays at the bottom. Crossing the breakpoint moves an
   * open dialog without closing it, and it wins over `sheetAt` while both
   * match. A full screen dialog ignores `width`, `minWidth`, `maxWidth`,
   * `height` and `maxHeight`. `null` turns off the app-wide default for one
   * dialog. Nothing is full screen on the server.
   * @default undefined, or what `withDialog()` sets
   */
  readonly fullscreenAt?: string | null;
  /** Width applied to the panel — any valid CSS length. Wins over the width of a `size`. */
  readonly width?: string;
  /**
   * Minimum width applied to the panel, in place of `--wr-dialog-min-width`.
   * A minimum wins over the viewport gutter, so a long one overflows a phone.
   */
  readonly minWidth?: string;
  /** Maximum width applied to the panel. */
  readonly maxWidth?: string;
  /**
   * Height applied to the panel — any valid CSS length. The viewport gutter
   * still caps it, and `[wrDialogContent]` takes the room left and scrolls.
   */
  readonly height?: string;
  /** Maximum height applied to the panel, in place of the viewport gutter. */
  readonly maxHeight?: string;
  /**
   * Extra CSS classes for the panel. A space-separated string works as well as
   * an array — the CDK would throw `InvalidCharacterError` on the first, so the
   * splitting happens here.
   */
  readonly panelClass?: WrClassInput;
  /**
   * When `true`, the browser tab reads the dialog's title in front of the page
   * title while the dialog is open, and the page title comes back when it
   * closes. The text is read from the `[wrDialogTitle]` element, so it is
   * already translated; a dialog without one leaves the tab alone. With dialogs
   * stacked, the top one names the tab. It is written through `WrMeta` from
   * `ngwr/meta`, as a `titlePrefix` layer, so `titleTemplate` and
   * `titleSeparator` from `withMeta()` apply.
   * @default false, or what `withDialog()` sets
   */
  readonly tabTitle?: boolean;
  /**
   * Where the global toast stack paints while this dialog is open. `'below'`
   * keeps it under the dialog and its backdrop, so a toast neither covers the
   * dialog nor can be reached until the dialog closes. Toasts in a
   * `<wr-toast-outlet>` are page content and are under every dialog anyway.
   * With dialogs stacked, the top one decides.
   * @default 'above'
   */
  readonly toasts?: 'above' | 'below';
  /**
   * Where focus goes when the dialog opens. `'dialog'` focuses the panel itself,
   * with no ring, so the first Tab goes to the first control. `'first-tabbable'`
   * focuses the first tabbable element, which lights the focus ring on a button
   * when the user pressed nothing. `false` leaves focus where it was. The default is `'dialog'`: a modal that moves no focus strands keyboard
   * users, and `'first-tabbable'` is the explicit opt-in. An
   * element marked `cdkFocusInitial` wins in every mode. The focus trap and the
   * return of focus to the opener on close do not change.
   * @default 'dialog', or what `withDialog()` sets
   */
  readonly autoFocus?: WrDialogAutoFocus;
}
