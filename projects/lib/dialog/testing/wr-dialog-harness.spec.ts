import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrButton } from 'ngwr/button';
import { WrButtonHarness } from 'ngwr/button/testing';
import { WrDialog, WrDialogClose, WrDialogContent, WrDialogFooter, WrDialogTitle } from 'ngwr/dialog';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrDialogHarness } from './wr-dialog-harness';

@Component({
  imports: [WrButton, WrDialogTitle, WrDialogContent, WrDialogFooter],
  template: `
    <h2 wrDialogTitle>Delete item</h2>
    <div wrDialogContent>This cannot be undone.</div>
    <div wrDialogFooter>
      <button type="button" wr-btn>Cancel</button>
      <button type="button" wr-btn color="danger">Delete</button>
    </div>
  `,
})
class Confirm {}

/** A save form: no dismiss button to read, a Cancel of its own. */
@Component({
  imports: [WrDialogTitle, WrDialogFooter, WrDialogClose],
  template: `
    <h2 wrDialogTitle>Edit item</h2>
    <div wrDialogFooter>
      <button type="button" wrDialogClose>Cancel</button>
    </div>
  `,
})
class SaveForm {}

@Component({ template: '' })
class Host {
  readonly dialog = inject(WrDialog);
}

/**
 * A dialog is a service call, not an element in a template, and the panel it
 * creates is a sibling of the whole app — so this spec loads its harness from the
 * DOCUMENT ROOT. The container belongs to the TestBed's root injector, so it never
 * outlives this file.
 */
describe('WrDialogHarness', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let rootLoader: ReturnType<typeof TestbedHarnessEnvironment.documentRootLoader>;

  beforeEach(() => {
    // Test-environment shim, not a claim about the dialog: jsdom lays nothing out,
    // so every element measures 0x0 and the CDK's `InteractivityChecker` reads
    // them all as invisible — the focus trap then finds nothing tabbable and never
    // moves focus. Handing elements a box is what lets the focus assertion test
    // the harness rather than the DOM stub.
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
      new DOMRect(0, 0, 120, 32),
    ] as unknown as DOMRectList);

    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    rootLoader = TestbedHarnessEnvironment.documentRootLoader(fixture);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fixture.destroy();
  });

  it('finds an open dialog and reads its title and content', async () => {
    fixture.componentInstance.dialog.open(Confirm);
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);

    expect(await dialog.getTitleText()).toBe('Delete item');
    expect(await dialog.getTitle()).toBe('Delete item');
    expect(await dialog.getContentText()).toBe('This cannot be undone.');
  });

  it('narrows by title when two dialogs are stacked', async () => {
    fixture.componentInstance.dialog.open(Confirm);
    fixture.componentInstance.dialog.open(Other);
    await fixture.whenStable();

    const other = await rootLoader.getHarness(WrDialogHarness.with({ title: 'Rename' }));

    expect(await other.getContentText()).toBe('Pick a new name.');
  });

  it('reports the role and modality set on the overlay, not on the content', async () => {
    fixture.componentInstance.dialog.open(Confirm);
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);

    expect(await dialog.getRole()).toBe('dialog');
    expect(await dialog.isModal()).toBe(true);
  });

  it("reaches the consumer's own components inside the dialog", async () => {
    fixture.componentInstance.dialog.open(Confirm);
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);
    // The point of a content container: a button harness resolves INSIDE this
    // dialog, so a second dialog's "Delete" cannot be picked up by mistake.
    const remove = await dialog.getHarness(WrButtonHarness.with({ text: 'Delete' }));

    expect(await remove.getColor()).toBe('danger');
  });

  it('closes through the built-in dismiss button', async () => {
    fixture.componentInstance.dialog.open(Confirm);
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);
    expect(await dialog.isClosable()).toBe(true);
    expect(await dialog.getCloseLabel()).toBeTruthy();

    await dialog.close();
    await fixture.whenStable();

    expect(await rootLoader.getHarnessOrNull(WrDialogHarness)).toBeNull();
  });

  it('reports a dialog opened without a dismiss button', async () => {
    fixture.componentInstance.dialog.open(Confirm, { closable: false });
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);

    expect(await dialog.isClosable()).toBe(false);
    expect(await dialog.getCloseLabel()).toBeNull();
  });

  it('closes on Escape, and leaves an opt-out dialog open', async () => {
    const ref = fixture.componentInstance.dialog.open(Confirm, { closeOnEscape: false });
    await fixture.whenStable();

    const stubborn = await rootLoader.getHarness(WrDialogHarness);
    await stubborn.sendEscape();
    await fixture.whenStable();

    expect(await rootLoader.getHarnessOrNull(WrDialogHarness)).not.toBeNull();
    ref.close();
    await fixture.whenStable();

    fixture.componentInstance.dialog.open(Confirm);
    await fixture.whenStable();

    const normal = await rootLoader.getHarness(WrDialogHarness);
    await normal.sendEscape();
    await fixture.whenStable();

    expect(await rootLoader.getHarnessOrNull(WrDialogHarness)).toBeNull();
  });

  it('narrows by content', async () => {
    fixture.componentInstance.dialog.open(Confirm);
    fixture.componentInstance.dialog.open(Other);
    await fixture.whenStable();

    const other = await rootLoader.getHarness(WrDialogHarness.with({ content: /new name/ }));

    expect(await other.getTitleText()).toBe('Rename');
    expect(await rootLoader.getHarnessOrNull(WrDialogHarness.with({ content: 'nope' }))).toBeNull();
  });

  it('reports a held harness open, then closed', async () => {
    const ref = fixture.componentInstance.dialog.open(Confirm);
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);
    expect(await dialog.isOpen()).toBe(true);

    ref.close();
    await fixture.whenStable();

    expect(await dialog.isOpen()).toBe(false);
  });

  it('takes its accessible name from its own title', async () => {
    fixture.componentInstance.dialog.open(Confirm);
    await fixture.whenStable();

    expect(await (await rootLoader.getHarness(WrDialogHarness)).isLabelledByTitle()).toBe(true);
  });

  it('dismisses itself when its own backdrop is clicked', async () => {
    fixture.componentInstance.dialog.open(Confirm);
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);
    expect(await dialog.hasBackdrop()).toBe(true);

    await dialog.clickBackdrop();
    await fixture.whenStable();

    expect(await dialog.isOpen()).toBe(false);
  });

  it('survives a backdrop click when opened closeOnBackdropClick: false', async () => {
    fixture.componentInstance.dialog.open(Confirm, { closeOnBackdropClick: false });
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);
    await dialog.clickBackdrop();
    await fixture.whenStable();

    expect(await dialog.isOpen()).toBe(true);
  });

  it('clicks the backdrop of its own dialog when two are stacked', async () => {
    fixture.componentInstance.dialog.open(Confirm, { closeOnBackdropClick: false });
    fixture.componentInstance.dialog.open(Other);
    await fixture.whenStable();

    const first = await rootLoader.getHarness(WrDialogHarness.with({ title: 'Delete item' }));
    const second = await rootLoader.getHarness(WrDialogHarness.with({ title: 'Rename' }));
    await second.clickBackdrop();
    await fixture.whenStable();

    expect(await second.isOpen()).toBe(false);
    expect(await first.isOpen()).toBe(true);
  });

  it('refuses to close a dialog opened closable: false', async () => {
    fixture.componentInstance.dialog.open(Confirm, { closable: false });
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);

    await expect(dialog.close()).rejects.toThrow(/`closable` off/);
  });

  it('sees focus land inside the dialog', async () => {
    fixture.componentInstance.dialog.open(Confirm);
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);

    expect(await dialog.isFocusTrapped()).toBe(true);
  });

  it('answers a WrDialog.confirm() dialog', async () => {
    const yes = fixture.componentInstance.dialog.confirm({ title: 'Delete item?', message: 'Gone for good.' });
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness.with({ title: 'Delete item?' }));
    expect(await dialog.isConfirm()).toBe(true);
    expect(await dialog.getRole()).toBe('alertdialog');
    expect(await dialog.getContentText()).toBe('Gone for good.');
    await dialog.confirm();
    await fixture.whenStable();
    await expect(yes).resolves.toBe(true);

    const no = fixture.componentInstance.dialog.confirm({ title: 'Delete item?' });
    await fixture.whenStable();
    await (await rootLoader.getHarness(WrDialogHarness)).cancel();
    await fixture.whenStable();
    await expect(no).resolves.toBe(false);
  });

  it('dismisses a WrDialog.alert() dialog and reads its intent', async () => {
    const done = fixture.componentInstance.dialog.alert({ title: 'Range too large', intent: 'danger' });
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness.with({ title: 'Range too large' }));
    expect(await dialog.isAlert()).toBe(true);
    expect(await dialog.isConfirm()).toBe(false);
    expect(await dialog.getIntent()).toBe('danger');
    await expect(dialog.confirm()).rejects.toThrow(/opened with alert\(\)/);
    await dialog.ok();
    await fixture.whenStable();
    await expect(done).resolves.toBeUndefined();
  });

  it('reads the intent of a confirm, and none where there is none', async () => {
    void fixture.componentInstance.dialog.confirm({ title: 'Delete item?', intent: 'warning' });
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);
    expect(await dialog.isAlert()).toBe(false);
    expect(await dialog.getIntent()).toBe('warning');
    await expect(dialog.ok()).rejects.toThrow(/opened with confirm\(\)/);
    await dialog.cancel();
    await fixture.whenStable();

    fixture.componentInstance.dialog.open(Confirm);
    await fixture.whenStable();
    expect(await (await rootLoader.getHarness(WrDialogHarness)).getIntent()).toBeNull();
  });

  it('reports a dialog held by keepOpenWhile() and survives every dismissal meanwhile', async () => {
    const saving = signal(true);
    fixture.componentInstance.dialog.open(Confirm).keepOpenWhile(saving);
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);

    expect(await dialog.isCloseDisabled()).toBe(true);
    await dialog.sendEscape();
    await dialog.clickBackdrop();
    await dialog.close();
    expect(await dialog.isOpen()).toBe(true);

    saving.set(false);
    await fixture.whenStable();

    expect(await dialog.isCloseDisabled()).toBe(false);
    await dialog.close();
    expect(await dialog.isOpen()).toBe(false);
  });

  it('reports no disabled dismiss button on a dialog without one', async () => {
    fixture.componentInstance.dialog.open(Confirm, { closable: false }).keepOpenWhile(signal(true));
    await fixture.whenStable();

    expect(await (await rootLoader.getHarness(WrDialogHarness)).isCloseDisabled()).toBe(false);
  });

  it('reports a held dialog without a dismiss button, off its own [wrDialogClose]', async () => {
    const saving = signal(true);
    fixture.componentInstance.dialog.open(SaveForm, { closable: false }).keepOpenWhile(saving);
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);

    expect(await dialog.isCloseDisabled()).toBe(false);
    expect(await dialog.isHeld()).toBe(true);

    saving.set(false);
    await fixture.whenStable();

    expect(await dialog.isHeld()).toBe(false);
  });

  it('reports a held dialog off the dismiss button too', async () => {
    const saving = signal(false);
    fixture.componentInstance.dialog.open(Confirm).keepOpenWhile(saving);
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);

    expect(await dialog.isHeld()).toBe(false);

    saving.set(true);
    await fixture.whenStable();

    expect(await dialog.isHeld()).toBe(true);
  });

  it('refuses to answer a dialog opened with open()', async () => {
    fixture.componentInstance.dialog.open(Confirm);
    await fixture.whenStable();

    const dialog = await rootLoader.getHarness(WrDialogHarness);

    expect(await dialog.isConfirm()).toBe(false);
    await expect(dialog.confirm()).rejects.toThrow(/opened with open\(\)/);
    await expect(dialog.cancel()).rejects.toThrow(/opened with open\(\)/);
    await expect(dialog.ok()).rejects.toThrow(/opened with open\(\)/);
  });
});

@Component({
  imports: [WrDialogTitle, WrDialogContent],
  template: `
    <h2 wrDialogTitle>Rename</h2>
    <div wrDialogContent>Pick a new name.</div>
  `,
})
class Other {}
