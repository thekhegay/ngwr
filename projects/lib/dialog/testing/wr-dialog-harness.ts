/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ContentContainerComponentHarness, HarnessPredicate, type TestElement, TestKey } from '@angular/cdk/testing';

import type { WrDialogHarnessFilters } from './types';

/**
 * Test harness for a dialog opened with `WrDialog.open()`.
 *
 * A dialog is never inside the fixture — `WrDialog` attaches it to the overlay
 * container — so load this from `TestbedHarnessEnvironment.documentRootLoader()`
 * rather than from `loader()`. The harness is a CONTENT CONTAINER, which is what
 * makes the interesting assertions possible: the buttons and fields it holds are
 * the consumer's own components, so `dialog.getHarness(WrButtonHarness…)` reads
 * them without the spec ever touching the overlay.
 *
 * @example
 * ```ts
 * const rootLoader = TestbedHarnessEnvironment.documentRootLoader(fixture);
 * const dialog = await rootLoader.getHarness(WrDialogHarness);
 *
 * expect(await dialog.getTitleText()).toBe('Delete this item?');
 * await (await dialog.getHarness(WrButtonHarness.with({ text: 'Delete' }))).click();
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrDialogHarness extends ContentContainerComponentHarness {
  /** The overlay panel `WrDialog` creates. */
  static hostSelector = '.wr-dialog-panel';

  /** Build a predicate that narrows the query — useful when two dialogs are stacked. */
  static with(options: WrDialogHarnessFilters = {}): HarnessPredicate<WrDialogHarness> {
    return new HarnessPredicate(WrDialogHarness, options)
      .addOption('title', options.title, (harness, title) =>
        HarnessPredicate.stringMatches(harness.getTitleText(), title)
      )
      .addOption('content', options.content, (harness, content) =>
        HarnessPredicate.stringMatches(harness.getContentText(), content)
      );
  }

  /**
   * Whether this dialog is still open.
   *
   * A harness can only be obtained while a dialog is open — closing disposes the
   * overlay, panel and all — so this is the answer for a harness you are already
   * HOLDING: it flips to `false` after a dismissal, where a fresh
   * `getHarnessOrNull()` comes back `null`.
   *
   * Attachment is the test, not a class: disposal takes the pane out of the
   * document along with its wrapper, so the `body` ancestor in the selector is what
   * distinguishes a live panel from the detached element a stale harness holds.
   */
  async isOpen(): Promise<boolean> {
    return (await this.host()).matchesSelector('body .wr-dialog-panel');
  }

  /** The `[wrDialogTitle]` text, or `null` when the dialog has no title. */
  async getTitleText(): Promise<string | null> {
    const title = await this.locatorForOptional('.wr-dialog__title')();
    return title ? title.text() : null;
  }

  /** The same as {@link getTitleText}, which this calls, under the name the other harnesses use. */
  async getTitle(): Promise<string | null> {
    return this.getTitleText();
  }

  /** The `[wrDialogContent]` text, or `null` when the dialog projects no content region. */
  async getContentText(): Promise<string | null> {
    const content = await this.locatorForOptional('.wr-dialog__content')();
    return content ? content.text() : null;
  }

  /**
   * The role and modality the dialog announces.
   *
   * Worth asserting rather than assuming: `WrDialog` sets these on the OVERLAY
   * element, not on the component it renders, so a consumer looking for them on
   * their own host would not find them.
   */
  async getRole(): Promise<string | null> {
    return (await this.host()).getAttribute('role');
  }

  /** Whether the dialog is marked `aria-modal`. */
  async isModal(): Promise<boolean> {
    return (await (await this.host()).getAttribute('aria-modal')) === 'true';
  }

  /** Whether the built-in dismiss button is present (`closable`, the default). */
  async isClosable(): Promise<boolean> {
    return (await this.locatorForOptional('.wr-dialog__close')()) !== null;
  }

  /**
   * Whether the dialog is held open by `WrDialogRef.keepOpenWhile()`, read off
   * the dismiss button, which is disabled meanwhile. `false` on a dialog opened
   * with `closable` off, which has no button to read.
   */
  async isCloseDisabled(): Promise<boolean> {
    const close = await this.locatorForOptional('.wr-dialog__close')();
    return close !== null && (await close.getProperty<boolean>('disabled'));
  }

  /**
   * Whether the dialog is held open, by `WrDialogRef.keepOpenWhile()`, read off what is
   * marked meanwhile: the dismiss button, which is disabled, and every
   * `[wrDialogClose]` host, which carries `aria-disabled`. So it answers for a
   * dialog with `closable` off too, the usual shape of a save form, as long as it
   * has a `[wrDialogClose]` of its own. `false` when it has neither: nothing in
   * the DOM says such a dialog is held.
   */
  async isHeld(): Promise<boolean> {
    if (await this.isCloseDisabled()) return true;
    return (await this.locatorForOptional('.wr-dialog-close--disabled')()) !== null;
  }

  /** The dismiss button's accessible name — the string a screen reader reads out. */
  async getCloseLabel(): Promise<string | null> {
    const close = await this.locatorForOptional('.wr-dialog__close')();
    return close ? close.getAttribute('aria-label') : null;
  }

  /**
   * Whether the dialog's panel takes its accessible name from the dialog's own title.
   *
   * `WrDialog` points `aria-labelledby` at `[wrDialogTitle]`'s generated id, but
   * only once the content is in the DOM — deferred — so a spec has to let the
   * fixture settle (`await fixture.whenStable()`) before asking.
   */
  async isLabelledByTitle(): Promise<boolean> {
    const labelledBy = await (await this.host()).getAttribute('aria-labelledby');
    if (!labelledBy) return false;

    const title = await this.locatorForOptional('.wr-dialog__title')();
    return title !== null && (await title.getAttribute('id')) === labelledBy;
  }

  /**
   * Click the built-in dismiss button.
   *
   * Throws on a dialog opened `closable: false`. That is a deliberate shape — the
   * projected content owns the close affordance — and a quiet no-op here would
   * read as "closed" three assertions later.
   */
  async close(): Promise<void> {
    const button = await this.locatorForOptional('.wr-dialog__close')();
    if (!button) {
      throw new Error(
        'WrDialogHarness.close(): this dialog has no dismiss button — it was opened with `closable` off, ' +
          'so its own content owns the close affordance. Click that instead, e.g. through a nested harness.'
      );
    }
    await button.click();
  }

  /** Press Escape. A dialog opened `closeOnEscape: false` ignores it — assert, do not assume. */
  async sendEscape(): Promise<void> {
    await (await this.host()).sendKeys(TestKey.ESCAPE);
  }

  /** Whether this is a `WrDialog.confirm()` dialog, the one `confirm()` and `cancel()` answer. */
  async isConfirm(): Promise<boolean> {
    return (await this.locatorForOptional('.wr-dialog-confirm__action--confirm')()) !== null;
  }

  /** Whether this is a `WrDialog.alert()` dialog, the one `ok()` dismisses. */
  async isAlert(): Promise<boolean> {
    return (await this.locatorForOptional('.wr-dialog-confirm__action--ok')()) !== null;
  }

  /**
   * The `intent` a `confirm()` or an `alert()` dialog shows as an icon, or
   * `null` when it has none. Read off the icon's modifier class, which is all
   * the intent leaves in the DOM: the icon is decorative.
   */
  async getIntent(): Promise<'info' | 'success' | 'warning' | 'danger' | null> {
    const icon = await this.locatorForOptional('.wr-dialog-confirm__icon')();
    if (!icon) return null;
    for (const intent of ['info', 'success', 'warning', 'danger'] as const) {
      if (await icon.hasClass(`wr-dialog-confirm__icon--${intent}`)) return intent;
    }
    return null;
  }

  /** Press the button of a `WrDialog.alert()` dialog. Throws on any other dialog. */
  async ok(): Promise<void> {
    await (await this.answer('ok')).click();
  }

  /** Press the confirm button of a `WrDialog.confirm()` dialog. Throws on any other dialog. */
  async confirm(): Promise<void> {
    await (await this.answer('confirm')).click();
  }

  /** Press the cancel button of a `WrDialog.confirm()` dialog. Throws on any other dialog. */
  async cancel(): Promise<void> {
    await (await this.answer('cancel')).click();
  }

  private async answer(which: 'confirm' | 'cancel' | 'ok'): Promise<TestElement> {
    const button = await this.locatorForOptional(`.wr-dialog-confirm__action--${which}`)();
    if (!button) {
      const method = which === 'ok' ? 'alert' : 'confirm';
      const opener = (await this.isAlert()) ? 'alert' : (await this.isConfirm()) ? 'confirm' : 'open';
      throw new Error(
        `WrDialogHarness: ${which}() answers a WrDialog.${method}() dialog; this one was opened with ${opener}()`
      );
    }
    return button;
  }

  /** Whether the dialog dims the page behind it. Every `WrDialog` does, so `false` means a stale or foreign panel. */
  async hasBackdrop(): Promise<boolean> {
    return (await this.backdrop()) !== null;
  }

  /**
   * Click the backdrop — the third way a dialog is dismissed, next to the dismiss
   * button and Escape, and the one a `closeOnBackdropClick: false` dialog is meant
   * to survive.
   */
  async clickBackdrop(): Promise<void> {
    const backdrop = await this.backdrop();
    if (!backdrop) {
      throw new Error(
        'WrDialogHarness.clickBackdrop(): this dialog has no backdrop of its own — it is already closed, ' +
          'or the element matched is not a WrDialog panel, so there is nothing to click.'
      );
    }
    await backdrop.click();
  }

  /** Whether focus is currently somewhere inside the dialog, where the trap should keep it. */
  async isFocusTrapped(): Promise<boolean> {
    return (await this.host()).matchesSelector(':focus-within');
  }

  /**
   * THIS dialog's backdrop, or `null` when it has none.
   *
   * Scoped by the overlay pane's own id, not by a bare `.wr-dialog-backdrop` query:
   * the container is shared, so a class query answers with whichever dialog opened
   * first. Two queries, because the CDK puts the backdrop inside the host when the
   * popover API exists (every real browser) and immediately before the host wrapper
   * without it (jsdom, `usePopover: false`).
   */
  private async backdrop(): Promise<TestElement | null> {
    const id = await (await this.host()).getAttribute('id');
    if (!id) return null;

    const own = `[id="${id}"]`;
    return this.documentRootLocatorFactory().locatorForOptional(
      `.wr-dialog-backdrop:has(+ ${own})`,
      `.wr-dialog-backdrop:has(+ * > ${own})`
    )();
  }
}
