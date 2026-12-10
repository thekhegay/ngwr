import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrToast, WrToastOutlet } from 'ngwr/toast';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrToastHarness } from './wr-toast-harness';

@Component({ imports: [WrToastOutlet], template: '<wr-toast-outlet name="alarms" />' })
class Host {
  readonly toast = inject(WrToast);
}

/**
 * `WrToast` renders its stack into an overlay, so the harness is loaded from the
 * document root rather than from the fixture.
 *
 * Every toast here is shown with `duration: 0` — not for convenience, but because
 * a live auto-dismiss timer would race the harness: it resolves promises, and a
 * toast that dismissed itself mid-assertion fails in a way that says nothing about
 * the harness. Auto-dismiss itself is `toast.spec.ts`'s job, with fake timers.
 */
describe('WrToastHarness', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let rootLoader: ReturnType<typeof TestbedHarnessEnvironment.documentRootLoader>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    rootLoader = TestbedHarnessEnvironment.documentRootLoader(fixture);
  });

  afterEach(() => {
    fixture.componentInstance.toast.dismissAll();
    fixture.componentInstance.toast.dismissAll('alarms');
    fixture.destroy();
  });

  it("reads a toast's title and message", async () => {
    fixture.componentInstance.toast.show({ title: 'Saved', message: 'Profile updated.', duration: 0 });
    await fixture.whenStable();

    const toast = await rootLoader.getHarness(WrToastHarness);

    expect(await toast.getTitle()).toBe('Saved');
    expect(await toast.getMessage()).toBe('Profile updated.');
  });

  it('reads and filters by the loading type, and follows an update', async () => {
    const ref = fixture.componentInstance.toast.loading('Saving');
    await fixture.whenStable();

    const toast = await rootLoader.getHarness(WrToastHarness.with({ type: 'loading' }));
    expect(await toast.getType()).toBe('loading');

    ref.update({ type: 'success', message: 'Saved', duration: 0 });
    await fixture.whenStable();

    expect(await toast.getType()).toBe('success');
    expect(await toast.getMessage()).toBe('Saved');
  });

  it('reports no title when the toast was shown without one', async () => {
    fixture.componentInstance.toast.show({ message: 'Permalink copied', duration: 0 });
    await fixture.whenStable();

    const toast = await rootLoader.getHarness(WrToastHarness);

    expect(await toast.getTitle()).toBeNull();
  });

  it('reads an empty message off a toast shown with a title alone', async () => {
    fixture.componentInstance.toast.show({ title: 'Saved', message: '', duration: 0 });
    await fixture.whenStable();

    const toast = await rootLoader.getHarness(WrToastHarness);

    expect(await toast.getTitle()).toBe('Saved');
    expect(await toast.getMessage()).toBe('');
  });

  it('still narrows by message when a title-only toast shares the stack', async () => {
    // The filter asks EVERY toast for its message, so one that has none must
    // answer rather than throw and take the whole query down with it.
    fixture.componentInstance.toast.show({ title: 'Saved', message: '', duration: 0 });
    fixture.componentInstance.toast.show({ message: 'Could not save', type: 'danger', duration: 0 });
    await fixture.whenStable();

    const bad = await rootLoader.getHarness(WrToastHarness.with({ message: 'Could not save' }));

    expect(await bad.getType()).toBe('danger');
  });

  it('narrows a stack by message, title and intent', async () => {
    fixture.componentInstance.toast.show({ message: 'Saved', type: 'success', duration: 0 });
    fixture.componentInstance.toast.show({ title: 'Oops', message: 'Could not save', type: 'danger', duration: 0 });
    await fixture.whenStable();

    const bad = await rootLoader.getHarness(WrToastHarness.with({ type: 'danger' }));
    const byTitle = await rootLoader.getHarness(WrToastHarness.with({ title: 'Oops' }));
    const byMessage = await rootLoader.getHarness(WrToastHarness.with({ message: /^Sav/ }));

    expect(await bad.getMessage()).toBe('Could not save');
    expect(await byTitle.getMessage()).toBe('Could not save');
    expect(await byMessage.getType()).toBe('success');
  });

  it('reports how urgently each intent announces itself', async () => {
    fixture.componentInstance.toast.show({ message: 'FYI', type: 'info', duration: 0 });
    fixture.componentInstance.toast.show({ message: 'Careful', type: 'warning', duration: 0 });
    fixture.componentInstance.toast.show({ message: 'Broken', type: 'danger', duration: 0 });
    await fixture.whenStable();

    const info = await rootLoader.getHarness(WrToastHarness.with({ message: 'FYI' }));
    const warning = await rootLoader.getHarness(WrToastHarness.with({ message: 'Careful' }));
    const danger = await rootLoader.getHarness(WrToastHarness.with({ message: 'Broken' }));

    // The escalation is the accessible behaviour worth pinning: only danger
    // interrupts, and warning still jumps the queue.
    expect([await info.getRole(), await info.getLiveLevel()]).toEqual(['status', 'polite']);
    expect([await warning.getRole(), await warning.getLiveLevel()]).toEqual(['status', 'assertive']);
    expect([await danger.getRole(), await danger.getLiveLevel()]).toEqual(['alert', 'assertive']);
  });

  it('dismisses the toast it was given', async () => {
    fixture.componentInstance.toast.show({ message: 'Keep me', duration: 0 });
    fixture.componentInstance.toast.show({ message: 'Close me', duration: 0 });
    await fixture.whenStable();

    const doomed = await rootLoader.getHarness(WrToastHarness.with({ message: 'Close me' }));
    await doomed.dismiss();
    await fixture.whenStable();

    const left = await rootLoader.getAllHarnesses(WrToastHarness);
    expect(await Promise.all(left.map(t => t.getMessage()))).toEqual(['Keep me']);
  });

  it('dismisses a toast that also offers a copy button', async () => {
    // Both controls are `.wr-toast__action`; only the modifier tells them apart,
    // so a harness matching on the base class would hit copy and leave the toast
    // standing.
    fixture.componentInstance.toast.show({ message: 'Permalink', showCopy: true, duration: 0 });
    await fixture.whenStable();

    const toast = await rootLoader.getHarness(WrToastHarness);
    expect(await toast.hasCopyAction()).toBe(true);
    expect(await toast.isClosable()).toBe(true);

    await toast.dismiss();
    await fixture.whenStable();

    expect(await rootLoader.getHarnessOrNull(WrToastHarness)).toBeNull();
  });

  it('closes under the name the other harnesses use', async () => {
    fixture.componentInstance.toast.show({ message: 'Saved', duration: 0 });
    await fixture.whenStable();

    await (await rootLoader.getHarness(WrToastHarness)).close();
    await fixture.whenStable();

    expect(await rootLoader.getHarnessOrNull(WrToastHarness)).toBeNull();
  });

  it('reads the action label and presses it', async () => {
    let undone = 0;
    fixture.componentInstance.toast.show({
      message: 'Item deleted',
      showCopy: true,
      duration: 0,
      action: { label: 'Undo', run: () => undone++ },
    });
    await fixture.whenStable();

    const toast = await rootLoader.getHarness(WrToastHarness);
    expect(await toast.getActionLabel()).toBe('Undo');

    await toast.runAction();
    await fixture.whenStable();

    expect(undone).toBe(1);
    expect(await rootLoader.getHarnessOrNull(WrToastHarness)).toBeNull();
  });

  it('reports no action on a toast shown without one', async () => {
    fixture.componentInstance.toast.show({ message: 'Saved', duration: 0 });
    await fixture.whenStable();

    const toast = await rootLoader.getHarness(WrToastHarness);

    expect(await toast.getActionLabel()).toBeNull();
    await expect(toast.runAction()).rejects.toThrow();
  });

  it('reports a toast that cannot be dismissed by hand', async () => {
    fixture.componentInstance.toast.show({ message: 'Working…', closable: false, duration: 0 });
    await fixture.whenStable();

    const toast = await rootLoader.getHarness(WrToastHarness);

    expect(await toast.isClosable()).toBe(false);
    expect(await toast.hasCopyAction()).toBe(false);
    await expect(toast.dismiss()).rejects.toThrow();
  });

  it('says why a toast cannot be dismissed, copied or run', async () => {
    fixture.componentInstance.toast.show({ message: 'Plain', closable: false, duration: 0 });
    await fixture.whenStable();

    const toast = await rootLoader.getHarness(WrToastHarness);

    await expect(toast.dismiss()).rejects.toThrow(/`closable` off/);
    await expect(toast.copy()).rejects.toThrow(/showCopy: true/);
    await expect(toast.runAction()).rejects.toThrow(/with an `action`/);
  });

  it('sees the auto-dismiss progress bar only when there is a duration to show', async () => {
    fixture.componentInstance.toast.show({ message: 'Timed', showProgress: true, duration: 4000 });
    fixture.componentInstance.toast.show({ message: 'Sticky', showProgress: true, duration: 0 });
    await fixture.whenStable();

    const timed = await rootLoader.getHarness(WrToastHarness.with({ message: 'Timed' }));
    const sticky = await rootLoader.getHarness(WrToastHarness.with({ message: 'Sticky' }));

    expect(await timed.hasProgressBar()).toBe(true);
    expect(await sticky.hasProgressBar()).toBe(false);
  });

  it('tells the toasts of an outlet from the global stack', async () => {
    fixture.componentInstance.toast.show({ message: 'Saved', duration: 0 });
    fixture.componentInstance.toast.show({ message: 'Door forced', duration: 0, outlet: 'alarms' });
    await fixture.whenStable();

    expect(await rootLoader.getAllHarnesses(WrToastHarness)).toHaveLength(2);

    const alarms = await rootLoader.getAllHarnesses(WrToastHarness.with({ outlet: 'alarms' }));
    expect(await Promise.all(alarms.map(t => t.getMessage()))).toEqual(['Door forced']);

    const global = await rootLoader.getAllHarnesses(WrToastHarness.with({ outlet: null }));
    expect(await Promise.all(global.map(t => t.getMessage()))).toEqual(['Saved']);

    expect(await rootLoader.getAllHarnesses(WrToastHarness.with({ outlet: 'other' }))).toHaveLength(0);
    expect(await alarms[0].isInOutlet('alarms')).toBe(true);
    expect(await alarms[0].isInOutlet(null)).toBe(false);
  });
});
