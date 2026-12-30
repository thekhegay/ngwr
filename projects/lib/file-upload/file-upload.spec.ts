import { Component, LOCALE_ID, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, disabled, form, readonly } from '@angular/forms/signals';

import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { wrRu } from 'ngwr/i18n/ru';
import { wrFormatBytes } from 'ngwr/pipes';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrFileUpload } from './file-upload';
import type { WrFileUploadRejection } from './types';

@Component({
  imports: [WrFileUpload],
  template: `
    <wr-file-upload
      [(value)]="picked"
      [multiple]="multiple()"
      [accept]="accept()"
      [maxSize]="maxSize()"
      [maxFiles]="maxFiles()"
      [disabled]="disabled()"
      (rejected)="rejections.set($event)"
      (touch)="touched = touched + 1"
    />
  `,
})
class Host {
  touched = 0;
  readonly picked = signal<File | readonly File[] | null>(null);
  readonly multiple = signal(false);
  readonly accept = signal('');
  readonly maxSize = signal(0);
  readonly maxFiles = signal(0);
  readonly disabled = signal(false);
  readonly rejections = signal<readonly WrFileUploadRejection[]>([]);
}

/**
 * The value of this component is that it refuses things, so the tests are about
 * the refusals: the wrong type, the too-large file, one too many. Each rejection
 * has to reach the host with a REASON — a silently dropped file looks to the
 * user like the upload simply did not work.
 *
 * jsdom has no `DataTransfer` and `input.files` is read-only, so both entry
 * points are driven by attaching a `FileList`-shaped object to the event, which
 * is exactly what the component reads.
 */
describe('WrFileUpload', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const picker = (): HTMLInputElement => root().querySelector<HTMLInputElement>('input[type="file"]')!;
  const zone = (): HTMLElement => root().querySelector<HTMLElement>('.wr-file-upload__zone')!;
  const picked = (): File | readonly File[] | null => fixture.componentInstance.picked();
  const rejections = (): readonly WrFileUploadRejection[] => fixture.componentInstance.rejections();

  const file = (name: string, type = 'image/png', size = 10): File => {
    const f = new File(['x'], name, { type });
    // jsdom computes `size` from the parts; override it so a size limit is
    // testable without allocating megabytes.
    Object.defineProperty(f, 'size', { value: size });
    return f;
  };

  const asFileList = (files: File[]): FileList => {
    const list: Record<string | symbol, unknown> = { ...files };
    list['length'] = files.length;
    list['item'] = (i: number): File | null => files[i] ?? null;
    list[Symbol.iterator] = function* (): Generator<File> {
      yield* files;
    };
    return list as unknown as FileList;
  };

  /** Choose through the hidden picker, the way the visible zone does. */
  const choose = (...files: File[]): void => {
    const event = new Event('change', { bubbles: true });
    Object.defineProperty(event, 'target', { value: { files: asFileList(files), value: '' } });
    picker().dispatchEvent(event);
    fixture.detectChanges();
  };

  const drop = (...files: File[]): void => {
    const event = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: { files: asFileList(files) } });
    zone().dispatchEvent(event);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('names the zone by its visible copy, so speech input can say what it sees', () => {
    const hint = root().querySelector<HTMLElement>('.wr-file-upload__hint')!;

    expect(zone().hasAttribute('aria-label')).toBe(false);
    expect(zone().getAttribute('aria-labelledby')).toBe(hint.id);
    expect(hint.textContent).toContain('Click to browse');
  });

  it('is touched when focus leaves the zone, with nothing chosen', () => {
    zone().dispatchEvent(new FocusEvent('focusout', { bubbles: true }));

    expect(fixture.componentInstance.touched).toBe(1);
    expect(picked()).toBeNull();
  });

  it('hides the real picker behind its own drop zone', () => {
    // The `<input type="file">` is never operated directly — the styled zone is
    // the control, and the input is the mechanism behind it.
    expect(picker()).not.toBeNull();
    expect(zone()).not.toBeNull();
  });

  it('takes a chosen file and hands it over as a single value', () => {
    choose(file('photo.png'));

    expect(picked()).toBeInstanceOf(File);
    expect((picked() as File).name).toBe('photo.png');
  });

  it('replaces the selection in single mode rather than appending', () => {
    choose(file('first.png'));
    choose(file('second.png'));

    expect((picked() as File).name).toBe('second.png');
  });

  it('collects an array in multiple mode', () => {
    fixture.componentInstance.multiple.set(true);
    fixture.detectChanges();

    choose(file('a.png'), file('b.png'));
    choose(file('c.png'));

    expect((picked() as readonly File[]).map(f => f.name)).toEqual(['a.png', 'b.png', 'c.png']);
  });

  it('accepts a dropped file the same way as a chosen one', () => {
    drop(file('dragged.png'));

    expect((picked() as File).name).toBe('dragged.png');
  });

  describe('refusals', () => {
    it('rejects a type the accept list does not cover, with a reason', () => {
      fixture.componentInstance.accept.set('image/*');
      fixture.detectChanges();

      choose(file('notes.pdf', 'application/pdf'));

      expect(picked()).toBeNull();
      expect(rejections().map(r => [r.file.name, r.reason])).toEqual([['notes.pdf', 'type']]);
    });

    it('accepts a type the list does cover', () => {
      fixture.componentInstance.accept.set('image/*');
      fixture.detectChanges();

      choose(file('photo.png', 'image/png'));

      expect(picked()).not.toBeNull();
      expect(rejections()).toEqual([]);
    });

    it('rejects a file over maxSize, with a reason', () => {
      fixture.componentInstance.maxSize.set(100);
      fixture.detectChanges();

      choose(file('huge.png', 'image/png', 5000));

      expect(picked()).toBeNull();
      expect(rejections().map(r => r.reason)).toEqual(['size']);
    });

    it('keeps the good files and reports only the bad ones', () => {
      fixture.componentInstance.multiple.set(true);
      fixture.componentInstance.maxSize.set(100);
      fixture.detectChanges();

      choose(file('ok.png', 'image/png', 10), file('huge.png', 'image/png', 5000));

      // A batch that fails as a whole is the wrong shape: the user has to be
      // able to see WHICH file was refused.
      expect((picked() as readonly File[]).map(f => f.name)).toEqual(['ok.png']);
      expect(rejections().map(r => r.file.name)).toEqual(['huge.png']);
    });

    it('leaves the value alone when every file of a batch is refused', () => {
      fixture.componentInstance.multiple.set(true);
      fixture.componentInstance.maxSize.set(100);
      fixture.detectChanges();
      choose(file('a.png'), file('b.png'));
      const before = picked();

      drop(file('huge.png', 'image/png', 5000));

      expect(picked()).toBe(before);
      expect(rejections().map(r => r.reason)).toEqual(['size']);
    });

    it('rejects the overflow past maxFiles, with a count reason', () => {
      fixture.componentInstance.multiple.set(true);
      fixture.componentInstance.maxFiles.set(2);
      fixture.detectChanges();

      choose(file('a.png'), file('b.png'), file('c.png'));

      expect((picked() as readonly File[]).map(f => f.name)).toEqual(['a.png', 'b.png']);
      expect(rejections().map(r => [r.file.name, r.reason])).toEqual([['c.png', 'count']]);
    });

    it('fills the room left under maxFiles and rejects the rest of the batch', () => {
      fixture.componentInstance.multiple.set(true);
      fixture.componentInstance.maxFiles.set(3);
      fixture.detectChanges();
      choose(file('a.png'), file('b.png'));

      choose(file('c.png'), file('d.png'));

      expect((picked() as readonly File[]).map(f => f.name)).toEqual(['a.png', 'b.png', 'c.png']);
      expect(rejections().map(r => [r.file.name, r.reason])).toEqual([['d.png', 'count']]);
    });

    it('keeps a list already over maxFiles and rejects only the incoming file', () => {
      const prefilled = ['a', 'b', 'c', 'd', 'e'].map(name => file(`${name}.png`));
      fixture.componentInstance.multiple.set(true);
      fixture.componentInstance.maxFiles.set(3);
      fixture.componentInstance.picked.set(prefilled);
      fixture.detectChanges();

      choose(file('new.png'));

      expect(picked()).toEqual(prefilled);
      expect(root().querySelectorAll('.wr-file-upload__remove')).toHaveLength(5);
      expect(rejections().map(r => [r.file.name, r.reason])).toEqual([['new.png', 'count']]);
    });
  });

  describe('removing a file from the keyboard', () => {
    const removes = (): HTMLButtonElement[] => [
      ...root().querySelectorAll<HTMLButtonElement>('.wr-file-upload__remove'),
    ];
    const remove = async (index: number): Promise<void> => {
      const button = removes()[index];
      button.focus();
      button.click();
      fixture.detectChanges();
      await fixture.whenStable();
    };

    it('is touched by a removal, and when focus leaves from a remove button, not when it moves inside', async () => {
      fixture.componentInstance.multiple.set(true);
      fixture.detectChanges();
      choose(file('a.png'), file('b.png'));
      fixture.componentInstance.touched = 0;

      await remove(0);
      expect(fixture.componentInstance.touched).toBe(1);

      removes()[0].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: zone() }));
      expect(fixture.componentInstance.touched).toBe(1);

      removes()[0].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }));
      expect(fixture.componentInstance.touched).toBe(2);
    });

    it('moves focus to the zone when the only file goes, rather than dropping it on <body>', async () => {
      choose(file('only.png'));

      await remove(0);

      expect(picked()).toBeNull();
      expect(document.activeElement).toBe(zone());
    });

    it('moves focus to the row before when the last file goes', async () => {
      fixture.componentInstance.multiple.set(true);
      fixture.detectChanges();
      choose(file('a.png'), file('b.png'), file('c.png'));

      await remove(2);

      expect(removes()).toHaveLength(2);
      expect(document.activeElement).toBe(removes()[1]);
    });

    it('keeps focus on the row that takes a removed one’s place', async () => {
      fixture.componentInstance.multiple.set(true);
      fixture.detectChanges();
      choose(file('a.png'), file('b.png'), file('c.png'));

      await remove(0);

      expect((picked() as readonly File[]).map(f => f.name)).toEqual(['b.png', 'c.png']);
      expect(document.activeElement).toBe(removes()[0]);
    });
  });

  it('keeps the drag highlight while the pointer crosses the zone’s own text', () => {
    // The browser fires `dragleave` on the zone when the pointer moves onto one of its
    // children, right after `dragenter` on the child — and the highlight read that
    // as leaving, so it flickered off over the label and on again over the padding.
    const host = root().querySelector('wr-file-upload')!;
    const label = root().querySelector<HTMLElement>('.wr-file-upload__hint strong')!;
    const drag = (type: string, target: HTMLElement): void => {
      target.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
      fixture.detectChanges();
    };
    const lit = (): boolean => host.classList.contains('wr-file-upload--dragging');

    drag('dragenter', zone());
    expect(lit()).toBe(true);
    drag('dragenter', label);
    drag('dragleave', zone());
    expect(lit()).toBe(true);
    drag('dragenter', zone());
    drag('dragleave', label);
    expect(lit()).toBe(true);
    drag('dragleave', zone());
    expect(lit()).toBe(false);
  });

  it('cancels a drag over a disabled zone so the browser does not open the file', () => {
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();

    for (const type of ['dragenter', 'dragover']) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      zone().dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }
    expect(root().querySelector('wr-file-upload')!.classList.contains('wr-file-upload--dragging')).toBe(false);
  });

  it('takes nothing while disabled', () => {
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();

    expect(picker().disabled).toBe(true);
    drop(file('sneaky.png'));

    expect(picked()).toBeNull();
  });

  it('carries the public BEM classes', () => {
    expect(root().querySelector('wr-file-upload')!.className).toContain('wr-file-upload');
  });
});

@Component({
  imports: [WrFileUpload],
  template: `<wr-file-upload multiple [value]="files()" />`,
})
class SizeHost {
  readonly files = signal<readonly File[]>([]);
}

/**
 * The size is the text `wrBytes` prints: `Intl` in `LOCALE_ID`, with no catalog
 * key, so a list of files and a pipe on the same page agree.
 */
describe('WrFileUpload size text', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<SizeHost>>;

  const sized = (bytes: number): File => {
    const f = new File(['x'], 'report.pdf', { type: 'application/pdf' });
    Object.defineProperty(f, 'size', { value: bytes });
    return f;
  };

  const sizeText = (): string =>
    (fixture.nativeElement as HTMLElement).querySelector('.wr-file-upload__size')!.textContent.trim();

  const mount = async (providers: unknown[], bytes: number): Promise<void> => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: providers as never });
    fixture = TestBed.createComponent(SizeHost);
    fixture.componentInstance.files.set([sized(bytes)]);
    fixture.detectChanges();
    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  it('prints the CLDR unit and the en-US separator by default', async () => {
    await mount([], 3500);

    expect(sizeText()).toBe('3.4 kB');
  });

  it('follows LOCALE_ID for the number and the unit', async () => {
    await mount([{ provide: LOCALE_ID, useValue: 'ru-RU' }], 3500);

    expect(sizeText()).toBe(wrFormatBytes(3500, 'ru-RU'));
    expect(sizeText()).toContain('3,4');
  });

  it('ignores a catalog, which no longer owns the size', async () => {
    await mount(
      [provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }), provideWrI18nStaticLoader({ ru: wrRu })],
      3500
    );

    expect(sizeText()).toBe('3.4 kB');
  });

  it('matches wrFormatBytes across the magnitudes', async () => {
    await mount([], 0);
    expect(sizeText()).toBe('0 B');

    for (const [bytes, expected] of [
      [900, '900 B'],
      [1024 ** 2 * 2.5, '2.5 MB'],
      [1024 ** 3 * 150, '150.0 GB'],
      [1024 ** 5, '1.0 PB'],
    ] as const) {
      fixture.componentInstance.files.set([sized(bytes)]);
      fixture.detectChanges();
      expect(sizeText(), `${bytes} bytes`).toBe(expected);
      expect(sizeText(), `${bytes} bytes`).toBe(wrFormatBytes(bytes, 'en-US'));
    }
  });
});

/**
 * `focusBoundControl()` is how a Signal Forms app sends the user to a field —
 * the first invalid one after a failed submit, typically. It calls the bound
 * control's own `focus()`, and the host element's when there is none; this host
 * carries no tab stop, so without the method the call landed nowhere.
 */
describe('WrFileUpload focusBoundControl', () => {
  @Component({
    imports: [FormField, WrFileUpload],
    template: `<wr-file-upload [formField]="form.attachment" />`,
  })
  class FocusHost {
    readonly off = signal(false);
    readonly locked = signal(false);
    readonly form = form(signal<{ attachment: File | readonly File[] | null }>({ attachment: null }), path => {
      disabled(path.attachment, () => this.off());
      readonly(path.attachment, () => this.locked());
    });
  }

  let fixture: ComponentFixture<FocusHost>;

  const zone = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-file-upload__zone')!;

  beforeEach(async () => {
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(FocusHost);
    await fixture.whenStable();
  });

  afterEach(() => TestBed.resetTestingModule());

  it('focuses the drop zone, not the hidden file input, passing the options through', () => {
    const spy = vi.spyOn(zone(), 'focus');

    fixture.componentInstance.form.attachment().focusBoundControl({ preventScroll: true });

    expect(document.activeElement).toBe(zone());
    expect(spy).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('still focuses a read-only zone, which keeps its tab stop', async () => {
    fixture.componentInstance.locked.set(true);
    await fixture.whenStable();

    fixture.componentInstance.form.attachment().focusBoundControl();

    expect(document.activeElement).toBe(zone());
  });

  // The zone keeps `tabindex="0"` while disabled, so the DOM would take the
  // call — this holds only because the method checks.
  it('leaves a disabled zone alone', async () => {
    fixture.componentInstance.off.set(true);
    await fixture.whenStable();

    fixture.componentInstance.form.attachment().focusBoundControl();

    expect(document.activeElement).not.toBe(zone());
  });
});
