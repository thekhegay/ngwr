import { type Direction, Directionality } from '@angular/cdk/bidi';
import {
  Component,
  EnvironmentInjector,
  type EnvironmentProviders,
  createEnvironmentInjector,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { provideWr } from 'ngwr';
import { WrDialog, WrDialogContent, type WrDialogOptions, type WrDialogRef } from 'ngwr/dialog';
import { WrDrawer, WrDrawerManager } from 'ngwr/drawer';
import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { wrRu } from 'ngwr/i18n/ru';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrToast } from './services/toast';
import { withToast } from './with-toast';

/**
 * Toast has no template of its own — a consumer injects `WrToast` and calls
 * `show()`, and the stack is rendered by an internal host that the service
 * attaches to a CDK overlay. So every query goes through the document (the
 * host is not inside any fixture), and its container belongs to the TestBed's
 * root injector, so it does not leak into the next spec file.
 *
 * Timers are faked for the whole file: auto-dismiss is core to the component,
 * and a real `setTimeout` left behind by a still-open toast would fire against
 * a destroyed TestBed injector during a later test.
 */
describe('WrToast', () => {
  let toast: WrToast;

  const setup = (extra: EnvironmentProviders[] = []): WrToast => {
    TestBed.configureTestingModule({ providers: extra });
    return TestBed.inject(WrToast);
  };

  /** The service renders through the overlay, so CD has to be pumped by hand. */
  const tick = (): void => TestBed.tick();

  const host = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-toast-host');
  const items = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.wr-toast')];
  const messages = (): (string | undefined)[] =>
    items().map(t => t.querySelector('.wr-toast__message')?.textContent?.trim());
  const actions = (t: HTMLElement): HTMLButtonElement[] => [
    ...t.querySelectorAll<HTMLButtonElement>('.wr-toast__action'),
  ];
  const mouse = (el: Element, type: 'mouseenter' | 'mouseleave'): void => {
    el.dispatchEvent(new MouseEvent(type));
    tick();
  };
  /** `focusin` / `focusout` bubble, which is how the host hears about focus
   * landing on a button inside it. */
  const focusEvent = (el: Element, type: 'focusin' | 'focusout'): void => {
    el.dispatchEvent(new FocusEvent(type, { bubbles: true }));
    tick();
  };
  const closeAll = (): HTMLButtonElement | null =>
    document.querySelector<HTMLButtonElement>('.wr-toast-host__close-all');

  beforeEach(() => vi.useFakeTimers());

  afterEach(() => {
    toast.dismissAll();
    vi.useRealTimers();
  });

  describe('with the default config', () => {
    beforeEach(() => {
      toast = setup();
    });

    it('renders nothing until something is shown', () => {
      expect(host()).toBeNull();
    });

    it('opens a toast carrying its title and message', () => {
      toast.show({ type: 'success', title: 'Saved', message: 'Profile updated.' });
      tick();

      const item = items()[0];
      expect(item.querySelector('.wr-toast__title')?.textContent?.trim()).toBe('Saved');
      expect(item.querySelector('.wr-toast__message')?.textContent?.trim()).toBe('Profile updated.');
      expect(item.classList.contains('wr-toast--success')).toBe(true);
    });

    it.each(['info', 'success', 'warning', 'danger'] as const)('%s() shows a toast of that type', type => {
      toast[type]('Profile updated.');
      tick();

      expect(messages()).toEqual(['Profile updated.']);
      expect(items()[0].classList.contains(`wr-toast--${type}`)).toBe(true);
    });

    it.each(['info', 'success', 'warning', 'danger'] as const)('%s() passes the other options through', type => {
      const run = vi.fn();
      toast[type]('Report.pdf deleted', {
        title: 'Deleted',
        closable: false,
        class: 'audit',
        action: { label: 'Undo', run },
      });
      tick();

      const item = items()[0];
      expect(item.classList.contains(`wr-toast--${type}`)).toBe(true);
      expect(item.classList.contains('audit')).toBe(true);
      expect(item.querySelector('.wr-toast__title')?.textContent?.trim()).toBe('Deleted');
      expect(actions(item).map(b => b.textContent?.trim())).toEqual(['Undo']);
    });

    it('returns the ref of the toast a shorthand opened', () => {
      toast.info('Stays');
      const ref = toast.danger('Network error', { duration: 0 });
      tick();
      expect(messages()).toHaveLength(2);

      vi.advanceTimersByTime(60_000);
      tick();
      expect(messages()).toEqual(['Network error']);

      ref.dismiss();
      tick();
      expect(items()).toHaveLength(0);
    });

    it('omits the title element entirely when no title was given', () => {
      toast.show({ message: 'Permalink copied' });
      tick();
      expect(items()[0].querySelector('.wr-toast__title')).toBeNull();
    });

    it('omits the message element when the toast carries a title alone', () => {
      // An empty `<p>` kept the title's bottom margin under it, so a title-only
      // card was taller below its one line than above it.
      toast.show({ title: 'Saved', message: '' });
      tick();

      const item = items()[0];
      expect(item.querySelector('.wr-toast__title')?.textContent?.trim()).toBe('Saved');
      expect(item.querySelector('.wr-toast__message')).toBeNull();
      expect(item.querySelector('.wr-toast__body')?.children).toHaveLength(1);
    });

    it('renders exactly one part for a message-only toast', () => {
      toast.show({ message: 'Permalink copied' });
      tick();

      const body = items()[0].querySelector('.wr-toast__body');
      expect(body?.children).toHaveLength(1);
      expect(body?.firstElementChild?.classList.contains('wr-toast__message')).toBe(true);
    });

    it('marks a toast with no title --untitled, so its glyph and buttons centre on the message line', () => {
      toast.show({ message: 'Message only' });
      toast.show({ title: 'Titled', message: 'And a message' });
      toast.show({ title: 'Title only', message: '' });
      tick();

      expect(items().map(t => t.classList.contains('wr-toast--untitled'))).toEqual([true, false, false]);
    });

    it('keeps the consumer class beside the --untitled modifier', () => {
      toast.show({ message: 'Message only', class: 'app-toast' });
      tick();

      expect(items()[0].classList.contains('app-toast')).toBe(true);
      expect(items()[0].classList.contains('wr-toast--untitled')).toBe(true);
    });

    it('announces the stack as a labelled region', () => {
      // The accessibility contract: the container is a landmark, each toast is
      // its own live region inside it.
      toast.show({ message: 'Hello' });
      tick();

      expect(host()?.getAttribute('role')).toBe('region');
      expect(host()?.getAttribute('aria-label')).toBe('Notifications');
    });

    it('announces an ordinary toast politely through role=status', () => {
      toast.show({ message: 'Hello' });
      tick();

      expect(items()[0].getAttribute('role')).toBe('status');
      expect(items()[0].getAttribute('aria-live')).toBe('polite');
    });

    it('escalates a danger toast to role=alert and an assertive announcement', () => {
      toast.show({ type: 'danger', message: 'Network error' });
      tick();

      expect(items()[0].getAttribute('role')).toBe('alert');
      expect(items()[0].getAttribute('aria-live')).toBe('assertive');
    });

    it('interrupts for a warning but keeps it a status, not an alert', () => {
      // Deliberately asymmetric: warning is urgent enough to interrupt speech
      // but not urgent enough for the `alert` role. Worth pinning because it
      // reads like an oversight and is not.
      toast.show({ type: 'warning', message: 'Disk almost full' });
      tick();

      expect(items()[0].getAttribute('role')).toBe('status');
      expect(items()[0].getAttribute('aria-live')).toBe('assertive');
    });

    it('stacks several toasts oldest-first', () => {
      toast.show({ message: 'One' });
      toast.show({ message: 'Two' });
      toast.show({ message: 'Three' });
      tick();

      expect(messages()).toEqual(['One', 'Two', 'Three']);
    });

    it('opens in the configured corner and layout mode', () => {
      toast.show({ message: 'One' });
      tick();

      expect(host()?.classList.contains('wr-toast-host--top-end')).toBe(true);
      expect(host()?.classList.contains('wr-toast-host--stack')).toBe(true);
    });

    it('honours a per-toast position override', () => {
      toast.show({ message: 'Down here', position: 'bottom-start' });
      tick();

      expect(host()?.classList.contains('wr-toast-host--bottom-start')).toBe(true);
      expect(host()?.classList.contains('wr-toast-host--top-end')).toBe(false);
    });

    it('moves the whole existing stack when a later toast asks for another corner', () => {
      // There is one host, so `position` is not per-toast: the second call
      // relocates the first toast too. `WrToastOptions.position` used to claim
      // it applied "for this toast only"; its doc now says this outright.
      toast.show({ message: 'One' });
      tick();
      toast.show({ message: 'Two', position: 'bottom-end' });
      tick();

      expect(host()?.classList.contains('wr-toast-host--bottom-end')).toBe(true);
      expect(messages()).toEqual(['One', 'Two']);
    });

    it('auto-dismisses after the default duration, not before', () => {
      toast.show({ message: 'One' });
      tick();

      vi.advanceTimersByTime(3999);
      tick();
      expect(items()).toHaveLength(1);

      vi.advanceTimersByTime(1);
      tick();
      expect(items()).toHaveLength(0);
    });

    it('honours a per-toast duration', () => {
      toast.show({ message: 'Quick', duration: 1000 });
      tick();

      vi.advanceTimersByTime(1000);
      tick();
      expect(items()).toHaveLength(0);
    });

    it('tears the host down once the last toast is gone', () => {
      // Not cosmetic: the host is `position: fixed` and the pane sits over the
      // page, so leaving it attached would keep an empty overlay in the DOM.
      toast.show({ message: 'One', duration: 1000 });
      tick();

      vi.advanceTimersByTime(1000);
      tick();
      expect(host()).toBeNull();
    });

    it('keeps a duration of 0 on screen indefinitely', () => {
      toast.show({ message: 'Sticky', duration: 0 });
      tick();

      vi.advanceTimersByTime(60_000);
      tick();
      expect(items()).toHaveLength(1);
    });

    it('shows a progress bar only while a countdown is actually running', () => {
      toast.show({ message: 'Timed', duration: 1000 });
      toast.show({ message: 'Sticky', duration: 0 });
      tick();

      expect(items()[0].querySelector('.wr-toast__progress')).toBeTruthy();
      expect(items()[1].querySelector('.wr-toast__progress')).toBeNull();
    });

    describe('while the tab is hidden', () => {
      const setVisibility = (state: 'hidden' | 'visible'): void => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
        document.dispatchEvent(new Event('visibilitychange'));
      };

      afterEach(() => {
        Reflect.deleteProperty(document, 'visibilityState');
      });

      it('holds the countdown and the bar, and resumes with what was left', () => {
        toast.show({ message: 'One', duration: 1000 });
        tick();

        vi.advanceTimersByTime(500);
        setVisibility('hidden');
        tick();
        expect(host()?.classList.contains('wr-toast-host--page-hidden')).toBe(true);

        vi.advanceTimersByTime(60_000);
        tick();
        expect(items()).toHaveLength(1);

        setVisibility('visible');
        tick();
        expect(host()?.classList.contains('wr-toast-host--page-hidden')).toBe(false);
        vi.advanceTimersByTime(499);
        tick();
        expect(items()).toHaveLength(1);

        vi.advanceTimersByTime(1);
        tick();
        expect(items()).toHaveLength(0);
      });

      it('keeps a toast raised in the background until the user is back', () => {
        setVisibility('hidden');
        toast.show({ message: 'Saved', duration: 1000 });
        tick();

        vi.advanceTimersByTime(60_000);
        tick();
        expect(messages()).toEqual(['Saved']);

        setVisibility('visible');
        vi.advanceTimersByTime(1000);
        tick();
        expect(items()).toHaveLength(0);
      });
    });

    it('pauses the countdown while the pointer rests on a toast', () => {
      toast.show({ message: 'One', duration: 1000 });
      tick();

      vi.advanceTimersByTime(500);
      mouse(items()[0], 'mouseenter');

      vi.advanceTimersByTime(5000);
      tick();
      expect(items()).toHaveLength(1);

      // Resuming honours what was left, not a fresh full duration.
      mouse(items()[0], 'mouseleave');
      vi.advanceTimersByTime(499);
      tick();
      expect(items()).toHaveLength(1);

      vi.advanceTimersByTime(1);
      tick();
      expect(items()).toHaveLength(0);
    });

    it('pauses the countdown while focus is inside a toast, with no pointer anywhere', () => {
      // A keyboard user who focused the Close button had the toast removed from
      // under the focus once its time ran out, which dropped focus on `<body>`.
      toast.show({ message: 'One', duration: 1000 });
      tick();

      vi.advanceTimersByTime(500);
      const close = actions(items()[0])[0];
      focusEvent(close, 'focusin');

      vi.advanceTimersByTime(5000);
      tick();
      expect(items(), 'the toast expired under the focus').toHaveLength(1);

      focusEvent(close, 'focusout');
      vi.advanceTimersByTime(499);
      tick();
      expect(items()).toHaveLength(1);

      vi.advanceTimersByTime(1);
      tick();
      expect(items()).toHaveLength(0);
    });

    it('holds every toast while the pointer is anywhere in the region', () => {
      // Pausing only the toast under the pointer let the others expire around
      // it, and the stack collapsed out from under a pointer that never moved.
      toast.show({ message: 'One', duration: 1000 });
      toast.show({ message: 'Two', duration: 1000 });
      toast.show({ message: 'Three', duration: 1000 });
      tick();

      mouse(host()!, 'mouseenter');
      vi.advanceTimersByTime(5000);
      tick();
      expect(messages()).toEqual(['One', 'Two', 'Three']);

      mouse(host()!, 'mouseleave');
      vi.advanceTimersByTime(1000);
      tick();
      expect(items()).toHaveLength(0);
    });

    it('does not restart a toast the region is still holding when the pointer leaves that toast', () => {
      toast.show({ message: 'One', duration: 1000 });
      toast.show({ message: 'Two', duration: 1000 });
      tick();

      mouse(host()!, 'mouseenter');
      mouse(items()[0], 'mouseenter');
      mouse(items()[0], 'mouseleave');
      vi.advanceTimersByTime(5000);
      tick();

      expect(messages()).toEqual(['One', 'Two']);
    });

    it('starts the clock of a toast raised while the region is held only on release', () => {
      toast.show({ message: 'One', duration: 0 });
      tick();
      mouse(host()!, 'mouseenter');

      toast.show({ message: 'Two', duration: 1000 });
      tick();
      vi.advanceTimersByTime(5000);
      tick();
      expect(messages()).toEqual(['One', 'Two']);

      mouse(host()!, 'mouseleave');
      vi.advanceTimersByTime(1000);
      tick();
      expect(messages()).toEqual(['One']);
    });

    it('dismisses through the returned ref, leaving the rest of the stack alone', () => {
      const first = toast.show({ message: 'One' });
      toast.show({ message: 'Two' });
      tick();

      first.dismiss();
      tick();

      expect(messages()).toEqual(['Two']);
    });

    it('ignores a second dismiss on the same ref', () => {
      const ref = toast.show({ message: 'One' });
      toast.show({ message: 'Two' });
      tick();

      ref.dismiss();
      ref.dismiss();
      tick();

      expect(messages()).toEqual(['Two']);
    });

    it('exposes the requested options on the ref', () => {
      const ref = toast.show({ message: 'One', type: 'success' });
      expect(ref.options.message).toBe('One');
      expect(ref.options.type).toBe('success');
    });

    it('closes from the toast’s own close button', () => {
      toast.show({ message: 'One' });
      tick();

      const close = actions(items()[0])[0];
      expect(close.getAttribute('aria-label')).toBe('Close');

      close.click();
      tick();
      expect(items()).toHaveLength(0);
    });

    it('drops the close button when the toast is not closable', () => {
      toast.show({ message: 'One', closable: false });
      tick();
      expect(actions(items()[0])).toHaveLength(0);
    });

    it('binds the swipe touch listeners passive', () => {
      const spy = vi.spyOn(HTMLElement.prototype, 'addEventListener');
      try {
        toast.show({ message: 'Swipe me' });
        tick();
        const optionsOf = (type: string): unknown => spy.mock.calls.find(([name]) => name === type)?.[2];
        expect(optionsOf('touchstart')).toMatchObject({ passive: true });
        expect(optionsOf('touchmove')).toMatchObject({ passive: true });
      } finally {
        spy.mockRestore();
      }
    });

    it('adds a copy button only when asked for', () => {
      toast.show({ message: 'Plain' });
      toast.show({ message: 'Copyable', showCopy: true });
      tick();

      expect(actions(items()[0]).map(b => b.getAttribute('aria-label'))).toEqual(['Close']);
      expect(actions(items()[1]).map(b => b.getAttribute('aria-label'))).toEqual(['Copy', 'Close']);
    });

    describe('copying', () => {
      let writeText: ReturnType<typeof vi.fn>;
      let original: PropertyDescriptor | undefined;

      beforeEach(() => {
        writeText = vi.fn().mockResolvedValue(undefined);
        original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
      });

      afterEach(() => {
        if (original) Object.defineProperty(navigator, 'clipboard', original);
        else delete (navigator as { clipboard?: unknown }).clipboard;
      });

      const copy = async (): Promise<void> => {
        actions(items()[0])[0].click();
        await Promise.resolve();
        await Promise.resolve();
        tick();
      };

      it('copies the message', async () => {
        toast.show({ title: 'Saved', message: 'Profile updated.', showCopy: true });
        tick();
        await copy();

        expect(writeText).toHaveBeenCalledWith('Profile updated.');
      });

      it('clears the copy reset timer when the toast goes', async () => {
        toast.show({ message: 'Hello', showCopy: true, duration: 0 });
        tick();
        const before = vi.getTimerCount();
        await copy();
        expect(vi.getTimerCount()).toBe(before + 1);

        toast.dismissAll();
        tick();
        expect(vi.getTimerCount()).toBe(before);
      });

      it('copies through the fallback when navigator.clipboard is missing', async () => {
        Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
        const execCommand = vi.fn().mockReturnValue(true);
        Object.defineProperty(document, 'execCommand', { value: execCommand, configurable: true });
        toast.show({ message: 'Hello', showCopy: true, duration: 0 });
        tick();
        await copy();

        expect(execCommand).toHaveBeenCalledWith('copy');
        expect(actions(items()[0])[0].getAttribute('aria-label')).toBe('Copied');
      });

      it('shows no check when the copy is refused', async () => {
        Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
        Object.defineProperty(document, 'execCommand', { value: vi.fn().mockReturnValue(false), configurable: true });
        toast.show({ message: 'Hello', showCopy: true, duration: 0 });
        tick();
        await copy();

        expect(actions(items()[0])[0].getAttribute('aria-label')).toBe('Copy');
      });

      it('copies the title when the toast has nothing else', async () => {
        // It used to copy the empty message and still flip to "Copied".
        toast.show({ title: 'Saved', message: '', showCopy: true });
        tick();
        await copy();

        expect(writeText).toHaveBeenCalledWith('Saved');
        expect(actions(items()[0])[0].getAttribute('aria-label')).toBe('Copied');
      });
    });

    describe('an action', () => {
      const run = (t: HTMLElement): HTMLButtonElement | null =>
        t.querySelector<HTMLButtonElement>('.wr-toast__action--run');

      it('renders a real button carrying its label, ahead of copy and close', () => {
        toast.show({ message: 'Item deleted', showCopy: true, action: { label: 'Undo', run: vi.fn() } });
        tick();

        const button = run(items()[0])!;
        expect(button.tagName).toBe('BUTTON');
        expect(button.type).toBe('button');
        expect(button.textContent?.trim()).toBe('Undo');
        expect(button.hasAttribute('aria-label')).toBe(false);
        expect(actions(items()[0])[0]).toBe(button);
        expect(actions(items()[0])).toHaveLength(3);
      });

      it('renders no button without the option', () => {
        toast.show({ message: 'Saved' });
        tick();

        expect(run(items()[0])).toBeNull();
      });

      it('runs once and closes its toast, leaving the rest of the stack', () => {
        const undo = vi.fn();
        toast.show({ message: 'Other', duration: 0 });
        toast.show({ message: 'Item deleted', duration: 0, action: { label: 'Undo', run: undo } });
        tick();

        run(items()[1])!.click();
        tick();

        expect(undo).toHaveBeenCalledTimes(1);
        expect(messages()).toEqual(['Other']);
      });

      it('ignores a second press that lands before the toast has left the DOM', () => {
        const undo = vi.fn();
        toast.show({ message: 'Other', duration: 0 });
        toast.show({ message: 'Item deleted', duration: 0, action: { label: 'Undo', run: undo } });
        tick();

        const button = run(items()[1])!;
        button.click();
        button.click();
        tick();

        expect(undo).toHaveBeenCalledTimes(1);
      });

      it('has already closed the toast when the action runs', () => {
        let open = -1;
        const ref = toast.show({
          message: 'Item deleted',
          duration: 0,
          action: { label: 'Undo', run: () => (open = items().length) },
        });
        tick();

        run(items()[0])!.click();
        tick();
        expect(open).toBe(0);
        expect(host()).toBeNull();

        // And closing it again through the ref is the no-op it always was.
        expect(() => ref.dismiss()).not.toThrow();
      });

      it('does not run when the toast times out or is closed by hand', () => {
        const undo = vi.fn();
        toast.show({ message: 'Timed', duration: 1000, action: { label: 'Undo', run: undo } });
        toast.show({ message: 'Closed', duration: 0, action: { label: 'Undo', run: undo } });
        tick();

        vi.advanceTimersByTime(1000);
        tick();
        items()[0].querySelector<HTMLButtonElement>('.wr-toast__action--close')!.click();
        tick();

        expect(items()).toHaveLength(0);
        expect(undo).not.toHaveBeenCalled();
      });

      it('stays open past its duration while the pointer rests on it', () => {
        toast.show({ message: 'Item deleted', duration: 1000, action: { label: 'Undo', run: vi.fn() } });
        tick();

        mouse(items()[0], 'mouseenter');
        vi.advanceTimersByTime(5000);
        tick();
        expect(run(items()[0])).not.toBeNull();

        mouse(items()[0], 'mouseleave');
        vi.advanceTimersByTime(1000);
        tick();
        expect(items()).toHaveLength(0);
      });

      it('stays open past its duration while focus is on the action', () => {
        const undo = vi.fn();
        toast.show({ message: 'Item deleted', duration: 1000, action: { label: 'Undo', run: undo } });
        tick();

        focusEvent(run(items()[0])!, 'focusin');
        vi.advanceTimersByTime(5000);
        tick();
        expect(items(), 'the toast expired under the focus').toHaveLength(1);

        run(items()[0])!.click();
        tick();
        expect(undo).toHaveBeenCalledTimes(1);
        expect(items()).toHaveLength(0);
      });
    });

    it('hides "Close all" until the collapsed stack is hovered open', () => {
      // In stack mode the toasts cascade on top of each other, so a button that
      // appeared immediately would sit under the cursor and flicker.
      toast.show({ message: 'One', duration: 0 });
      toast.show({ message: 'Two', duration: 0 });
      tick();
      expect(document.querySelector('.wr-toast-host__close-all')).toBeNull();

      mouse(host()!, 'mouseenter');
      expect(closeAll()?.textContent?.trim()).toBe('Close all (2)');
    });

    it('expands the stack when focus enters it, so "Close all" is keyboard-reachable', () => {
      // The stack used to expand on `mouseenter` only, which made "Close all"
      // mouse-only: a keyboard or screen-reader user could never reach it.
      toast.show({ message: 'One', duration: 0 });
      toast.show({ message: 'Two', duration: 0 });
      tick();
      expect(closeAll()).toBeNull();

      focusEvent(actions(items()[0])[0], 'focusin');

      expect(closeAll()?.textContent?.trim()).toBe('Close all (2)');
    });

    it('collapses again once focus leaves, on the same anti-flicker delay as the pointer', () => {
      toast.show({ message: 'One', duration: 0 });
      toast.show({ message: 'Two', duration: 0 });
      tick();
      focusEvent(actions(items()[0])[0], 'focusin');

      focusEvent(actions(items()[0])[0], 'focusout');
      vi.advanceTimersByTime(119);
      tick();
      expect(closeAll()).not.toBeNull();

      vi.advanceTimersByTime(1);
      tick();
      expect(closeAll()).toBeNull();
    });

    it('stays expanded while focus moves between two toasts', () => {
      // `focusout` on the old element fires before `focusin` on the new one, so
      // a naive collapse would blink the stack shut mid-tab.
      toast.show({ message: 'One', duration: 0 });
      toast.show({ message: 'Two', duration: 0 });
      tick();
      focusEvent(actions(items()[0])[0], 'focusin');

      focusEvent(actions(items()[0])[0], 'focusout');
      focusEvent(actions(items()[1])[0], 'focusin');
      vi.advanceTimersByTime(500);
      tick();

      expect(closeAll()).not.toBeNull();
    });

    it('keeps the stack expanded while focus is inside even after the pointer leaves', () => {
      toast.show({ message: 'One', duration: 0 });
      toast.show({ message: 'Two', duration: 0 });
      tick();
      mouse(host()!, 'mouseenter');
      focusEvent(actions(items()[0])[0], 'focusin');

      mouse(host()!, 'mouseleave');
      vi.advanceTimersByTime(500);
      tick();

      expect(closeAll()).not.toBeNull();
    });

    it('clears everything through "Close all"', () => {
      toast.show({ message: 'One', duration: 0 });
      toast.show({ message: 'Two', duration: 0 });
      tick();
      mouse(host()!, 'mouseenter');

      closeAll()!.click();
      tick();

      expect(host()).toBeNull();
    });

    describe("the front toast's height", () => {
      // The cards behind the front one take its height while the stack is
      // collapsed (the stylesheet reads `--wr-toast-front-height`), so a short
      // front toast no longer leaves a taller card hanging below it. jsdom has
      // neither layout nor a ResizeObserver, so both are stubbed: what is
      // pinned is WHICH element is followed and what reaches the host.
      let observed: Element[];
      let report: (target: Element) => void;
      let original: typeof ResizeObserver | undefined;

      beforeEach(() => {
        observed = [];
        original = (globalThis as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
        class FakeResizeObserver {
          constructor(callback: ResizeObserverCallback) {
            report = target => callback([{ target } as unknown as ResizeObserverEntry], this);
          }
          observe(el: Element): void {
            observed.push(el);
          }
          unobserve(): void {
            // The host only ever disconnects.
          }
          disconnect(): void {
            observed = [];
          }
        }
        (globalThis as { ResizeObserver?: unknown }).ResizeObserver = FakeResizeObserver;
      });

      afterEach(() => {
        (globalThis as { ResizeObserver?: unknown }).ResizeObserver = original;
      });

      const sized = (el: HTMLElement, height: number): HTMLElement => {
        Object.defineProperty(el, 'offsetHeight', { value: height, configurable: true });
        return el;
      };

      it('follows the newest toast, the one in front', () => {
        toast.show({ title: 'One', message: 'Both parts', duration: 0 });
        tick();
        expect(observed).toEqual([items()[0]]);

        toast.show({ message: 'Two', duration: 0 });
        tick();
        expect(observed).toEqual([items()[1]]);
      });

      it('writes its height onto the host for the cards behind it', () => {
        toast.show({ title: 'One', message: 'Both parts', duration: 0 });
        toast.show({ title: 'Two', message: '', duration: 0 });
        tick();

        report(sized(items()[1], 46));
        tick();

        expect(host()?.style.getPropertyValue('--wr-toast-front-height')).toBe('46px');
      });
    });

    it('carries the public BEM classes', () => {
      // These are public API — consumers style against them.
      toast.show({ title: 'Saved', message: 'Profile updated.' });
      tick();

      expect(host()?.classList.contains('wr-toast-host')).toBe(true);
      expect(items()[0].classList.contains('wr-toast')).toBe(true);
      expect(items()[0].querySelector('.wr-toast__body')).toBeTruthy();
      expect(items()[0].querySelector('.wr-toast__actions')).toBeTruthy();
    });
  });

  it('counts the toasts queued behind the cap toward the "Close all" threshold', () => {
    toast = setup([provideWr(withToast({ mode: 'list', maxStack: 2, closeAllThreshold: 3 }))]);
    toast.show({ message: 'One', duration: 0 });
    toast.show({ message: 'Two', duration: 0 });
    tick();
    expect(closeAll()).toBeNull();

    toast.show({ message: 'Three', duration: 0 });
    tick();

    expect(messages()).toEqual(['One', 'Two']);
    expect(closeAll()?.textContent?.trim()).toBe('Close all (3)');
  });

  describe('configured through withToast', () => {
    beforeEach(() => {
      toast = setup([
        provideWr(
          withToast({
            position: 'bottom-end',
            mode: 'list',
            duration: 1000,
            showProgress: false,
            showCopy: true,
            maxStack: 2,
            closeAllThreshold: 2,
            // A partial `labels` — `copied` is deliberately left to the default.
            // The runtime merge always supported this, but the parameter was
            // `Partial<WrToastConfig>`, which is shallow, so overriding a single
            // string was a compile error. Passing a subset here is the guard.
            labels: { close: 'Закрыть', copy: 'Копировать', closeAll: 'Закрыть все' },
          })
        ),
      ]);
    });

    it('opens in the configured corner and mode', () => {
      toast.show({ message: 'One' });
      tick();

      expect(host()?.classList.contains('wr-toast-host--bottom-end')).toBe(true);
      expect(host()?.classList.contains('wr-toast-host--list')).toBe(true);
    });

    it('uses the configured duration as the default', () => {
      toast.show({ message: 'One' });
      tick();

      vi.advanceTimersByTime(1000);
      tick();
      expect(items()).toHaveLength(0);
    });

    it('applies the configured button defaults and labels', () => {
      toast.show({ message: 'One' });
      tick();

      expect(items()[0].querySelector('.wr-toast__progress')).toBeNull();
      expect(actions(items()[0]).map(b => b.getAttribute('aria-label'))).toEqual(['Копировать', 'Закрыть']);
    });

    it('shows "Close all" straight away in list mode', () => {
      // No cascade in list mode, so the button has a stable position and can
      // appear as soon as the threshold is met — no hover required.
      toast.show({ message: 'One', duration: 0 });
      toast.show({ message: 'Two', duration: 0 });
      tick();

      expect(document.querySelector('.wr-toast-host__close-all')?.textContent?.trim()).toBe('Закрыть все (2)');
    });

    it('caps the visible stack and queues the overflow instead of dropping it', () => {
      // `maxStack`'s doc comment used to say the oldest was dismissed when the
      // cap was exceeded; the opposite is true and is what consumers rely on —
      // the newest waits in a queue and nothing on screen is yanked away.
      toast.show({ message: 'One', duration: 0 });
      toast.show({ message: 'Two', duration: 0 });
      toast.show({ message: 'Three', duration: 0 });
      tick();

      expect(messages()).toEqual(['One', 'Two']);
      // The queued one is counted by "Close all", so nothing is silently lost.
      expect(document.querySelector('.wr-toast-host__close-all')?.textContent?.trim()).toBe('Закрыть все (3)');
    });

    it('promotes a queued toast when a slot frees up', () => {
      toast.show({ message: 'One', duration: 0 });
      const second = toast.show({ message: 'Two', duration: 0 });
      toast.show({ message: 'Three', duration: 0 });
      tick();

      second.dismiss();
      tick();

      expect(messages()).toEqual(['One', 'Three']);
    });

    it('starts a queued toast’s countdown only once it becomes visible', () => {
      // Otherwise a toast could expire while it was never on screen.
      toast.show({ message: 'One' });
      toast.show({ message: 'Two' });
      toast.show({ message: 'Three' });
      tick();

      // The two visible ones time out together; the third only starts now.
      vi.advanceTimersByTime(1000);
      tick();
      expect(messages()).toEqual(['Three']);

      vi.advanceTimersByTime(1000);
      tick();
      expect(items()).toHaveLength(0);
    });
  });
});

/**
 * Closing a toast takes its Close button out of the page, and a focused element
 * that leaves the page drops focus on `<body>` — the top of the document, for a
 * keyboard or screen-reader user. So a toast closed from inside hands focus on:
 * to the Close button of the toast that takes its place, else to the previous
 * one, and back to where focus came from when nothing is left.
 *
 * Real `focus()` calls, not synthetic events: what is asserted is
 * `document.activeElement`, and the origin is read off the `relatedTarget` of
 * the `focusin` that enters the region.
 *
 * Only KEYBOARD focus is handed on — a pointer press focuses the button too, in
 * Chromium, and handing that on would hold the whole stack. jsdom has no
 * `:focus-visible` heuristic, so the spec decides which kind of focus it is.
 */
describe('WrToast moves focus on when a focused toast closes', () => {
  let toast: WrToast;
  let opener: HTMLButtonElement;
  /** Whether focus counts as keyboard focus (`:focus-visible`) in this test. */
  let keyboard: boolean;

  const tick = (): void => TestBed.tick();
  const items = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.wr-toast')];
  const messageOf = (el: Element | null): string | undefined =>
    el?.closest('.wr-toast')?.querySelector('.wr-toast__message')?.textContent?.trim();
  const closeOf = (i: number): HTMLButtonElement =>
    items()[i].querySelector<HTMLButtonElement>('.wr-toast__action--close')!;

  /** Focus a toast’s Close button coming from the page, then press it. */
  const pressClose = (i: number): void => {
    closeOf(i).focus();
    closeOf(i).click();
    tick();
  };

  const show = (...messages: string[]): void => {
    for (const message of messages) toast.show({ message, duration: 0 });
    tick();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    keyboard = true;
    const matches = Object.getOwnPropertyDescriptor(Element.prototype, 'matches')!.value as (
      this: Element,
      selector: string
    ) => boolean;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      if (selector === ':focus-visible') return keyboard && this === document.activeElement;
      return matches.call(this, selector);
    });
    TestBed.resetTestingModule();
    toast = TestBed.inject(WrToast);
    opener = document.body.appendChild(document.createElement('button'));
    opener.focus();
  });

  afterEach(() => {
    toast.dismissAll();
    opener.remove();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('hands focus to the toast that takes the closed one’s place', () => {
    show('One', 'Two', 'Three');

    pressClose(1);

    expect(items()).toHaveLength(2);
    expect(messageOf(document.activeElement)).toBe('Three');
    expect(document.activeElement?.classList).toContain('wr-toast__action--close');
  });

  it('falls back to the previous toast when the last one closes', () => {
    show('One', 'Two');

    pressClose(1);

    expect(messageOf(document.activeElement)).toBe('One');
  });

  it('hands focus to a queued toast promoted into the freed slot', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withToast({ maxStack: 2 }))] });
    toast = TestBed.inject(WrToast);
    show('One', 'Two', 'Three');

    pressClose(1);

    expect(messageOf(document.activeElement)).toBe('Three');
  });

  it('passes over a toast that has no Close button', () => {
    toast.show({ message: 'One', duration: 0 });
    toast.show({ message: 'Two', duration: 0 });
    toast.show({ message: 'Sticky', duration: 0, closable: false });
    tick();

    pressClose(1);

    expect(messageOf(document.activeElement)).toBe('One');
  });

  it('returns focus to where it came from when no toast is left', () => {
    show('Only');

    pressClose(0);

    expect(items()).toHaveLength(0);
    expect(document.activeElement).toBe(opener);
  });

  it('returns focus the same way when the action button closes the toast', () => {
    toast.show({ message: 'Item deleted', duration: 0, action: { label: 'Undo', run: vi.fn() } });
    tick();

    const action = items()[0].querySelector<HTMLButtonElement>('.wr-toast__action--run')!;
    action.focus();
    action.click();
    tick();

    expect(items()).toHaveLength(0);
    expect(document.activeElement).toBe(opener);
  });

  it('keeps the origin across the hand-offs between toasts', () => {
    show('One', 'Two');

    pressClose(1);
    closeOf(0).click();
    tick();

    expect(document.activeElement).toBe(opener);
  });

  it('returns focus from "Close all" too, since that leaves nothing either', () => {
    show('One', 'Two');
    closeOf(0).focus();
    tick();

    const closeAll = document.querySelector<HTMLButtonElement>('.wr-toast-host__close-all')!;
    closeAll.focus();
    closeAll.click();
    tick();

    expect(items()).toHaveLength(0);
    expect(document.activeElement).toBe(opener);
  });

  it('moves nothing for a pointer press, which leaves the countdown free to run', () => {
    toast.show({ message: 'One', duration: 1000 });
    toast.show({ message: 'Two', duration: 1000 });
    tick();
    keyboard = false;

    // Chromium focuses a button it is clicking; that focus is not handed on.
    pressClose(1);

    expect(document.activeElement?.closest('.wr-toast')).toBeNull();
  });

  it('moves nothing when the toast closed while focus was elsewhere', () => {
    show('One', 'Two');

    // A pointer press in a browser that does not focus buttons on click.
    closeOf(0).click();
    tick();

    expect(document.activeElement).toBe(opener);
  });

  it('keeps the countdown held while focus sits on the toast it was handed to', () => {
    // Chromium fires `focusout` (relatedTarget null) when a focused element
    // leaves the page, and that releases the region's hold; jsdom fires
    // nothing, so the hold would survive a broken hand-off and this spec would
    // pass without one. Fire it the way the browser does, from the removal.
    const remove = Object.getOwnPropertyDescriptor(Element.prototype, 'remove')!.value as (this: Element) => void;
    vi.spyOn(Element.prototype, 'remove').mockImplementation(function (this: Element) {
      const focused = document.activeElement;
      if (focused && this.contains(focused)) {
        focused.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
      }
      remove.call(this);
    });
    toast.show({ message: 'One', duration: 1000 });
    toast.show({ message: 'Two', duration: 1000 });
    toast.show({ message: 'Three', duration: 1000 });
    tick();

    pressClose(1);
    expect(messageOf(document.activeElement)).toBe('Three');
    vi.advanceTimersByTime(5000);
    tick();

    expect(items().map(messageOf)).toEqual(['One', 'Three']);
  });
});

/**
 * Toast's four labels lived as English literals in `DEFAULT_WR_TOAST_CONFIG`, which
 * meant `toast.close`, `toast.copy`, `toast.copied` and `toast.closeAll` shipped
 * in both catalogs and were read by nothing — an app on the Russian catalog got
 * an English close button and no gate said a word, because the region's own name
 * was the literal `'Notifications'` in a host binding and the rest matched the
 * fallback exactly.
 *
 * The order that has to hold: a configured string WINS (it is the consumer's
 * explicit choice), then the catalog, then English.
 */
describe('WrToast labels', () => {
  let toast: WrToast;

  const tick = (): void => TestBed.tick();
  const host = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-toast-host');
  const items = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.wr-toast')];
  const actions = (t: HTMLElement): HTMLButtonElement[] => [
    ...t.querySelectorAll<HTMLButtonElement>('.wr-toast__action'),
  ];
  const cyrillic = (value: string | null | undefined): boolean => /\p{Script=Cyrillic}/u.test(value ?? '');

  beforeEach(() => vi.useFakeTimers());

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('takes every one of them from the catalog', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
        provideWrI18nStaticLoader({ ru: wrRu }),
      ],
    });
    toast = TestBed.inject(WrToast);

    toast.show({ message: 'Раз', showCopy: true });
    toast.show({ message: 'Два' });
    tick();
    // The static loader resolves a promise before the catalog is live, and
    // there is no fixture here to `whenStable()` on — the host renders through
    // the overlay, not into one.
    await Promise.resolve();
    tick();

    expect(cyrillic(host()?.getAttribute('aria-label')), 'the live region is still named in English').toBe(true);
    for (const label of actions(items()[0]).map(b => b.getAttribute('aria-label'))) {
      expect(cyrillic(label), `"${label ?? ''}" is still English`).toBe(true);
    }
  });

  it('still lets withToast win over the catalog', () => {
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
        provideWrI18nStaticLoader({ ru: wrRu }),
        provideWr(withToast({ labels: { close: 'Dismiss', copy: 'Copy', copied: 'Copied', closeAll: 'Clear' } })),
      ],
    });
    toast = TestBed.inject(WrToast);

    toast.show({ message: 'One' });
    tick();

    expect(actions(items()[0]).map(b => b.getAttribute('aria-label'))).toEqual(['Dismiss']);
  });

  it('falls back to English when no catalog is registered', () => {
    toast = TestBed.inject(WrToast);

    toast.show({ message: 'One' });
    tick();

    expect(host()?.getAttribute('aria-label')).toBe('Notifications');
    expect(actions(items()[0]).map(b => b.getAttribute('aria-label'))).toEqual(['Close']);
  });
});

/**
 * The stacking contract: while a toast is on screen, its host is the topmost
 * thing on the page.
 *
 * This is the one behaviour of the service that no amount of CSS can express,
 * and the reason is worth stating before the assertions. CDK 22 promotes every
 * overlay by calling `showPopover()` on its host element, and the browser's top
 * layer is ordered by the MOMENT of promotion — later beats earlier, and neither
 * z-index nor DOM order nor a containing block can reach across it. The toast
 * host is created once and kept until the last toast leaves, so its position in
 * that order is frozen at whenever the first toast of a run appeared, and every
 * dialog opened afterwards sits above it. A toast under a modal's backdrop is
 * not merely dim: the backdrop hit-tests over it, so its close button is
 * unreachable and a click aimed at it closes the dialog instead — a
 * `duration: 0` toast in that state can never be dismissed at all.
 *
 * jsdom has no top layer, so it is modelled: `showPopover` / `hidePopover` are
 * stubbed on `HTMLElement.prototype` into an array that IS the ordering the
 * browser keeps. Stubbing the prototype is also what makes CDK take the popover
 * path at all — it decides once, per overlay, on `'showPopover' in document.body`.
 * The array's LAST entry is what the user sees on top, and that is the only
 * thing asserted; which internal path put it there is not this spec's business.
 */
@Component({
  imports: [WrDialogContent],
  template: `<div wrDialogContent>Modal content</div>`,
})
class StackProbe {}

@Component({
  imports: [WrDrawer],
  template: `<wr-drawer [(open)]="open" toasts="below">Drawer content</wr-drawer>`,
})
class DrawerProbe {
  readonly open = signal(false);
}

describe('WrToast stacking', () => {
  let toast: WrToast;
  let dialog: WrDialog;
  let openDialogs: WrDialogRef<StackProbe>[] = [];

  /** The modelled top layer: last entry paints over every earlier one. */
  let topLayer: HTMLElement[] = [];
  /** Every host taken out of the top layer to be promoted again. */
  let moved: HTMLElement[] = [];

  const descriptors = {
    show: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'showPopover'),
    hide: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidePopover'),
  };

  const tick = (): void => TestBed.tick();

  /** MutationObserver records are delivered on a microtask, not a timer, so
   * fake timers do not reach them — yield the queue instead. */
  const settle = async (): Promise<void> => {
    tick();
    await Promise.resolve();
    await Promise.resolve();
    // A raise that lands in the frame of an earlier one waits for the next.
    vi.advanceTimersToNextFrame();
    tick();
  };

  /** What the browser fires, synchronously, from both calls. */
  const beforeToggle = (el: HTMLElement, newState: 'open' | 'closed'): void => {
    el.dispatchEvent(Object.assign(new Event('beforetoggle'), { newState }));
  };

  const toastHost = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('.wr-toast-host')?.closest<HTMLElement>('[popover]') ?? null;

  const top = (): HTMLElement | undefined => topLayer.at(-1);

  beforeEach(() => {
    vi.useFakeTimers();
    topLayer = [];
    moved = [];
    Object.defineProperty(HTMLElement.prototype, 'showPopover', {
      configurable: true,
      writable: true,
      value(this: HTMLElement) {
        // The real one throws when already showing; nothing here calls it twice.
        beforeToggle(this, 'open');
        topLayer = [...topLayer.filter(el => el !== this), this];
      },
    });
    Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
      configurable: true,
      writable: true,
      value(this: HTMLElement) {
        if (!topLayer.includes(this)) throw new DOMException('Not showing', 'InvalidStateError');
        beforeToggle(this, 'closed');
        topLayer = topLayer.filter(el => el !== this);
        moved.push(this);
      },
    });

    toast = TestBed.inject(WrToast);
    dialog = TestBed.inject(WrDialog);
    openDialogs = [];
  });

  const openDialog = (options?: WrDialogOptions): WrDialogRef<StackProbe> => {
    const ref = dialog.open<StackProbe>(StackProbe, options);
    openDialogs = [...openDialogs, ref];
    return ref;
  };

  /** Overlay hosts in the top layer, as the panel class inside each. A host
   * removed from the page leaves the browser's top layer with no call. */
  const layers = (): string[] =>
    topLayer
      .filter(el => el.isConnected)
      .map(
        el =>
          ['wr-toast-overlay', 'wr-dialog-panel', 'wr-drawer-overlay'].find(name => el.querySelector(`.${name}`)) ?? '?'
      );

  afterEach(() => {
    toast.dismissAll();
    for (const ref of openDialogs) ref.close();
    vi.useRealTimers();
    for (const [key, descriptor] of [
      ['showPopover', descriptors.show],
      ['hidePopover', descriptors.hide],
    ] as const) {
      if (descriptor) Object.defineProperty(HTMLElement.prototype, key, descriptor);
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key];
    }
  });

  it('takes the popover path at all, which every assertion below rests on', () => {
    toast.show({ message: 'Saved' });
    tick();

    expect(toastHost()).not.toBeNull();
    expect(toastHost()?.getAttribute('popover')).toBe('manual');
    expect(top()).toBe(toastHost());
  });

  it('puts a toast raised from inside an open dialog above the dialog', async () => {
    // The host has to already exist — that is the whole defect. A run that opens
    // its first toast from inside the dialog was always fine, because the host
    // was promoted after it.
    toast.show({ message: 'Saved', duration: 0 });
    await settle();
    const host = toastHost();

    openDialog();
    await settle();

    toast.show({ type: 'danger', message: 'Network error', duration: 0 });
    await settle();

    expect(top()).toBe(host);
  });

  it('lifts a toast that was already on screen when the dialog opened', async () => {
    // The mirror image, and the same defect from the other side: nothing else is
    // coming to raise this one, so it would stay under the backdrop — visible,
    // dimmed and unclickable — for the whole of its duration.
    toast.show({ message: 'Saved', duration: 0 });
    await settle();
    const host = toastHost();

    openDialog();
    await settle();

    expect(top()).toBe(host);
  });

  it('clears a popover the container never sees, which only `show()` can do', async () => {
    // A native `<dialog>`, or another library's popover, promoted from outside
    // the overlay container. Nothing observes it, so the host is raised only
    // because a toast was raised — this is the `show()` half on its own.
    toast.show({ message: 'Saved', duration: 0 });
    await settle();
    const host = toastHost();

    const foreign = document.createElement('div');
    document.body.appendChild(foreign);
    foreign.showPopover();
    await settle();
    expect(top()).toBe(foreign);

    toast.show({ message: 'Copied', duration: 0 });
    await settle();

    expect(top()).toBe(host);
    foreign.remove();
  });

  describe("with `toasts: 'below'`", () => {
    it('keeps a toast that was on screen under the dialog, and the next one too', async () => {
      toast.show({ message: 'Saved', duration: 0 });
      await settle();

      openDialog({ toasts: 'below' });
      await settle();
      expect(layers()).toEqual(['wr-toast-overlay', 'wr-dialog-panel']);

      moved = [];
      toast.show({ message: 'Copied', duration: 0 });
      await settle();

      expect(layers()).toEqual(['wr-toast-overlay', 'wr-dialog-panel']);
      // Nothing was taken out of the top layer to get there.
      expect(moved).toEqual([]);
    });

    it('puts the first toast of a run under a dialog that is already open', async () => {
      openDialog({ toasts: 'below' });
      await settle();

      toast.show({ message: 'Saved', duration: 0 });
      await settle();

      expect(layers()).toEqual(['wr-toast-overlay', 'wr-dialog-panel']);
    });

    it('keeps the stack under a dialog opened from a toast action', async () => {
      toast.show({ message: 'Saved', duration: 0 });
      toast.show({
        message: 'Deleted',
        duration: 0,
        action: { label: 'Review', run: () => openDialog({ toasts: 'below' }) },
      });
      await settle();

      document.querySelector<HTMLButtonElement>('.wr-toast__action:not(.wr-toast__action--close)')!.click();
      await settle();

      expect(layers()).toEqual(['wr-toast-overlay', 'wr-dialog-panel']);
    });

    it('lets a dialog over it decide, and covers the toasts again when that one closes', async () => {
      toast.show({ message: 'Saved', duration: 0 });
      await settle();
      openDialog({ toasts: 'below' });
      await settle();

      const inner = openDialog();
      await settle();
      expect(layers()).toEqual(['wr-dialog-panel', 'wr-dialog-panel', 'wr-toast-overlay']);

      inner.close();
      await settle();
      expect(layers()).toEqual(['wr-toast-overlay', 'wr-dialog-panel']);
    });

    it('puts the toasts between a dialog and a covering dialog opened from it', async () => {
      toast.show({ message: 'Saved', duration: 0 });
      await settle();
      openDialog();
      await settle();
      const outer = topLayer[0];

      openDialog({ toasts: 'below' });
      await settle();
      toast.show({ message: 'Copied', duration: 0 });
      await settle();

      expect(layers()).toEqual(['wr-dialog-panel', 'wr-toast-overlay', 'wr-dialog-panel']);
      expect(topLayer[0]).toBe(outer);
    });

    it('leaves the toasts on top, untouched, once the dialog closes', async () => {
      toast.show({ message: 'Saved', duration: 0 });
      await settle();
      const ref = openDialog({ toasts: 'below' });
      await settle();

      moved = [];
      ref.close();
      // Before the observer has run: the order is right with nothing moved.
      expect(layers()).toEqual(['wr-toast-overlay']);
      expect(moved).toEqual([]);

      openDialog();
      await settle();
      expect(top()).toBe(toastHost());
    });

    it('takes the rule from `confirm()` as well', async () => {
      toast.show({ message: 'Saved', duration: 0 });
      await settle();

      void dialog.confirm({ title: 'Delete?', toasts: 'below' });
      await settle();

      expect(layers()).toEqual(['wr-toast-overlay', 'wr-dialog-panel']);
      document.querySelector<HTMLButtonElement>('.wr-dialog-panel button')!.click();
      await settle();
    });

    it('covers the toasts with a drawer opened by the manager', async () => {
      toast.show({ message: 'Saved', duration: 0 });
      await settle();

      const ref = TestBed.inject(WrDrawerManager).open(StackProbe, { toasts: 'below' });
      await settle();
      toast.show({ message: 'Copied', duration: 0 });
      await settle();

      expect(layers()).toEqual(['wr-toast-overlay', 'wr-drawer-overlay']);
      ref.close();
    });

    it('covers the toasts with a `<wr-drawer toasts="below">`', async () => {
      const fixture = TestBed.createComponent(DrawerProbe);
      fixture.detectChanges();
      toast.show({ message: 'Saved', duration: 0 });
      await settle();

      fixture.componentInstance.open.set(true);
      fixture.detectChanges();
      await settle();
      toast.show({ message: 'Copied', duration: 0 });
      await settle();

      expect(layers()).toEqual(['wr-toast-overlay', 'wr-drawer-overlay']);
      fixture.destroy();
    });
  });

  describe('through a storm of toasts', () => {
    const storm = (count: number): void => {
      for (let i = 0; i < count; i++) toast.show({ message: `Alarm ${i}`, duration: 0 });
    };
    const foreignPopover = (): HTMLElement => {
      const foreign = document.createElement('div');
      document.body.appendChild(foreign);
      foreign.showPopover();
      return foreign;
    };

    it('moves the host once at most while nothing opens over it', async () => {
      storm(100);
      await settle();
      for (let frame = 0; frame < 5; frame++) {
        storm(20);
        await settle();
      }

      expect(moved.length).toBeLessThanOrEqual(1);
      expect(top()).toBe(toastHost());
    });

    it('still clears a dialog opened in the middle of it', async () => {
      storm(50);
      await settle();
      openDialog();
      await settle();
      moved = [];

      storm(50);
      await settle();

      expect(top()).toBe(toastHost());
      expect(moved).toEqual([]);
    });

    it("stays under a dialog opened with `toasts: 'below'` in the middle of it", async () => {
      storm(50);
      await settle();
      openDialog({ toasts: 'below' });
      await settle();
      moved = [];

      storm(50);
      await settle();

      expect(layers()).toEqual(['wr-toast-overlay', 'wr-dialog-panel']);
      expect(moved).toEqual([]);
    });

    it('moves the host once a frame, however many popovers join in it', async () => {
      toast.show({ message: 'Saved', duration: 0 });
      await settle();
      const host = toastHost();
      moved = [];

      const foreign: HTMLElement[] = [];
      for (let i = 0; i < 10; i++) {
        foreign.push(foreignPopover());
        toast.show({ message: `Alarm ${i}`, duration: 0 });
      }
      expect(moved.length).toBeLessThanOrEqual(1);

      await settle();
      expect(moved.length).toBeLessThanOrEqual(2);
      expect(top()).toBe(host);
      for (const el of foreign) el.remove();
    });

    it('leaves a host that holds focus where it is, and raises it once focus is out', async () => {
      toast.show({ message: 'Saved', duration: 0 });
      await settle();
      const host = toastHost();
      const foreign = foreignPopover();
      moved = [];

      document.querySelector<HTMLButtonElement>('.wr-toast__action--close')!.focus();
      toast.show({ message: 'Copied', duration: 0 });
      await settle();
      expect(moved).toEqual([]);
      expect(top()).toBe(foreign);

      (document.activeElement as HTMLElement).blur();
      toast.show({ message: 'Sent', duration: 0 });
      await settle();
      expect(top()).toBe(host);
      foreign.remove();
    });
  });

  it('stops watching once the last toast is gone', async () => {
    toast.show({ message: 'Saved', duration: 0 });
    await settle();
    toast.dismissAll();
    await settle();

    // Host disposed, so nothing of ours is in the top layer and no observer is
    // left holding the container after the run.
    expect(toastHost()).toBeNull();

    openDialog();
    await settle();
    expect(top()).not.toBeUndefined();
    expect(document.querySelector('.wr-toast-host')).toBeNull();
  });
});

describe('withToast outside the root injector', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('warns when it lands somewhere WrToast will never read it', () => {
    // The silent misconfiguration this exists to name: `WrToast` is
    // root-provided, so it resolves WR_TOAST_CONFIG once from the root. A
    // route-level `withToast({ position: 'bottom' })` therefore does
    // nothing at all, and used to do it without a word — an adoption audit spent
    // an hour finding out. `provideWrIcons()` chains per route, so the
    // asymmetry is real and worth a warning rather than a paragraph nobody
    // reaches.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const root = TestBed.inject(EnvironmentInjector);
    // A child environment injector is what a lazy route creates.
    // `createEnvironmentInjector` runs ENVIRONMENT_INITIALIZER itself.
    const child = createEnvironmentInjector([provideWr(withToast({ position: 'bottom' }))], root);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('withToast()');
    child.destroy();
  });

  it('says nothing when it is where it belongs', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    TestBed.configureTestingModule({
      providers: [provideWr(withToast({ position: 'bottom' }))],
    });
    TestBed.inject(WrToast);

    expect(warn).not.toHaveBeenCalled();
  });
});

/**
 * The toast host is the longest-lived overlay in the library: it is created
 * with the first toast of a run and torn down only when the last one leaves, so
 * the direction the CDK captured at create can be many toasts out of date by
 * the time anyone looks. And the corner the stack sits in is
 * `inset-inline-start` / `-end` on the host component, so a stale `dir` does
 * not misalign an icon — it parks the whole stack on the side the reader is no
 * longer looking at, for the rest of the run.
 */
describe('WrToast follows a direction change while the stack is up', () => {
  let toast: WrToast;
  let dir: Directionality;

  /** What the CDK writes `dir` on: the wrapper around the pane, not the pane. */
  const wrapper = (): HTMLElement => document.querySelector<HTMLElement>('.wr-toast-overlay')!.parentElement!;

  /** A signal write is state, not an event: it lands on the next pass. */
  const flip = (next: Direction): void => {
    dir.valueSignal.set(next);
    TestBed.tick();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    toast = TestBed.inject(WrToast);
    dir = TestBed.inject(Directionality);
  });

  afterEach(() => {
    toast.dismissAll();
    TestBed.resetTestingModule();
  });

  it('rewrites the host’s dir, so the stack moves to the reader’s new corner', () => {
    toast.show({ message: 'Saved' });
    TestBed.tick();
    expect(wrapper().getAttribute('dir')).toBe('ltr');

    flip('rtl');

    expect(wrapper().getAttribute('dir')).toBe('rtl');
  });

  it('keeps following across the toasts that share the one host', () => {
    toast.show({ message: 'First' });
    TestBed.tick();
    flip('rtl');
    expect(wrapper().getAttribute('dir')).toBe('rtl');

    toast.show({ message: 'Second' });
    TestBed.tick();
    flip('ltr');

    // Asserted after BOTH flips, and the first one is not decoration: ending on
    // `ltr` is ending on the direction the host was created with, so a single
    // closing assertion would read the same on a host that never followed at
    // all. `ensureHost()` returns early once a host exists, so the follower the
    // first toast installed is the only one this run will get — it has to keep
    // working, not fire once.
    expect(wrapper().getAttribute('dir')).toBe('ltr');
  });

  it('follows again after the host has been torn down and rebuilt', () => {
    toast.show({ message: 'First' });
    TestBed.tick();
    toast.dismissAll();
    TestBed.tick();

    toast.show({ message: 'Second' });
    TestBed.tick();
    flip('rtl');

    // `disposeHost()` ends the old follower with the ref it was watching; the
    // next `ensureHost()` has to install a new one rather than inherit it.
    expect(wrapper().getAttribute('dir')).toBe('rtl');
  });
});

/**
 * A toast is raised from a service call, so there is no element in anyone's
 * template to carry a class — and the overlay pane is no help either: it holds
 * the whole STACK and outlives every toast in it, so a class put there would
 * paint the ones already on screen and the ones raised after.
 */
describe('WrToast per-toast class', () => {
  let toast: WrToast;

  const tick = (): void => TestBed.tick();
  const items = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.wr-toast')];

  beforeEach(() => {
    toast = TestBed.inject(WrToast);
  });

  afterEach(() => {
    toast.dismissAll();
    TestBed.tick();
  });

  it('adds the classes to the toast box beside its own', () => {
    toast.show({ message: 'Saved', type: 'success', class: 'w-96 border-2' });
    tick();

    const [item] = items();
    expect(item.classList.contains('wr-toast')).toBe(true);
    expect(item.classList.contains('wr-toast--success')).toBe(true);
    expect(item.classList.contains('w-96')).toBe(true);
    expect(item.classList.contains('border-2')).toBe(true);
  });

  it('marks only the toast that asked for it, not the stack', () => {
    toast.show({ message: 'Plain' });
    toast.show({ message: 'Wide', class: 'w-96' });
    tick();

    const marked = items().map(t => t.classList.contains('w-96'));
    expect(marked).toEqual([false, true]);
  });

  it('leaves the shared pane untouched', () => {
    toast.show({ message: 'Wide', class: 'w-96' });
    tick();

    const pane = document.querySelector<HTMLElement>('.wr-toast-overlay')!;
    expect(pane.classList.contains('w-96')).toBe(false);
  });
});
