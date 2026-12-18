import { type Direction, Directionality } from '@angular/cdk/bidi';
import { Component, type Type, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';

import { Subject } from 'rxjs';

import { WrFormField } from 'ngwr/form';
import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { wrRu } from 'ngwr/i18n/ru';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrInputOtp } from './input-otp';
import type { WrInputOtpMode, WrInputOtpSize } from './types';

@Component({
  imports: [WrInputOtp],
  template: `<wr-input-otp [(value)]="code" [length]="length()" [disabled]="disabled()" />`,
})
class Host {
  readonly code = signal('');
  readonly length = signal(6);
  readonly disabled = signal(false);
}

/**
 * One logical value spread over N boxes, which is where the interesting
 * behaviour lives: typing has to walk forward, Backspace has to walk back, and
 * a pasted code has to fill everything at once rather than landing entirely in
 * the box that happened to have focus.
 */
describe('WrInputOtp', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const boxes = (): HTMLInputElement[] => [...root().querySelectorAll<HTMLInputElement>('input')];
  const code = (): string => fixture.componentInstance.code();

  const typeInto = (index: number, char: string): void => {
    const box = boxes()[index];
    box.focus();
    box.value = char;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  const press = (index: number, key: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    boxes()[index].focus();
    boxes()[index].dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders one box per digit, named for a screen reader', () => {
    expect(boxes()).toHaveLength(6);
    expect(boxes().map(b => b.getAttribute('aria-label'))).toEqual([
      'Digit 1',
      'Digit 2',
      'Digit 3',
      'Digit 4',
      'Digit 5',
      'Digit 6',
    ]);
  });

  it('groups the boxes so they announce as one control', () => {
    const host = root().querySelector('wr-input-otp')!;
    expect(host.getAttribute('role')).toBe('group');
    expect(host.getAttribute('aria-label')).toBeTruthy();
  });

  it('follows a custom length', () => {
    fixture.componentInstance.length.set(4);
    fixture.detectChanges();

    expect(boxes()).toHaveLength(4);
  });

  it('collects typed digits into one value and walks focus forward', () => {
    typeInto(0, '1');
    expect(document.activeElement).toBe(boxes()[1]);

    typeInto(1, '2');
    typeInto(2, '3');

    expect(code()).toBe('123');
    expect(document.activeElement).toBe(boxes()[3]);
  });

  it('selects a filled box that is clicked, so the next keystroke replaces it', () => {
    fixture.componentInstance.code.set('123456');
    fixture.detectChanges();
    const third = boxes()[2];
    third.focus();
    third.setSelectionRange(1, 1);

    // A click leaves the caret beside the character, and with `maxlength="1"` the
    // browser then refused the keystroke outright — the box kept its old digit.
    third.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect([third.selectionStart, third.selectionEnd]).toEqual([0, 1]);
  });

  it('takes the character just typed, wherever the caret put it in a filled box', () => {
    fixture.componentInstance.code.set('123456');
    fixture.detectChanges();
    const third = boxes()[2];
    third.focus();

    // WebKit put the new character IN FRONT of the old one, and `slice(-1)` kept
    // the old one — then walked focus on as if the edit had landed.
    third.value = '93';
    third.setSelectionRange(1, 1);
    third.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    expect(code()).toBe('129456');
    expect(document.activeElement).toBe(boxes()[3]);
  });

  it('does not walk past the last box', () => {
    for (let i = 0; i < 6; i++) typeInto(i, String(i + 1));

    expect(code()).toBe('123456');
    expect(document.activeElement).toBe(boxes()[5]);
  });

  it('spreads a pasted code across the boxes', () => {
    const box = boxes()[0];
    box.focus();
    // jsdom implements neither `ClipboardEvent` nor `DataTransfer`, so the
    // event is a plain one with the payload attached by hand. `getData('text')`
    // is what the handler asks for; a browser aliases it to `text/plain`.
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: (type: string) => (type === 'text' || type === 'text/plain' ? '482913' : '') },
    });
    box.dispatchEvent(event);
    fixture.detectChanges();

    // Pasting is how most people enter a code they were sent. Landing the whole
    // string in one box makes the control unusable for exactly that path.
    expect(code()).toBe('482913');
    expect(boxes().map(b => b.value)).toEqual(['4', '8', '2', '9', '1', '3']);
  });

  it('spreads a whole code an autofill wrote into one box', () => {
    // An SMS or password-manager autofill writes the code into the focused box,
    // which `maxlength="1"` used to cut to its first digit.
    const box = boxes()[0];
    box.focus();
    box.value = '482913';
    box.dispatchEvent(new InputEvent('input', { bubbles: true, data: '482913' }));
    fixture.detectChanges();

    expect(boxes()[0].hasAttribute('maxlength')).toBe(false);
    expect(code()).toBe('482913');
    expect(boxes().map(b => b.value)).toEqual(['4', '8', '2', '9', '1', '3']);
  });

  it('reads fullwidth digits as their ASCII forms', () => {
    typeInto(0, '\uff14');
    expect(code()).toBe('4');

    typeInto(1, '\uff18');
    expect(code()).toBe('48');
  });

  it('cuts an external value longer than the strip and writes it back', () => {
    fixture.componentInstance.code.set('1234567');
    fixture.detectChanges();

    expect(boxes().map(b => b.value)).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(code()).toBe('123456');
  });

  it('writes back an external value that fits but reads differently', () => {
    fixture.componentInstance.code.set('\uff11\uff12\uff13\uff14\uff15\uff16');
    fixture.detectChanges();

    expect(boxes().map(b => b.value)).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(code()).toBe('123456');
  });

  it('keeps a one-character replacement a single-cell edit', () => {
    fixture.componentInstance.code.set('123456');
    fixture.detectChanges();

    const box = boxes()[2];
    box.focus();
    box.value = '9';
    box.dispatchEvent(new InputEvent('input', { bubbles: true, data: '9', inputType: 'insertReplacementText' }));
    fixture.detectChanges();

    expect(code()).toBe('129456');
  });

  it('leaves the landing character SELECTED after a full paste', async () => {
    // `focusCell` ends in `select()`, and under zoneless CD the DOM still holds
    // the previous value when the paste handler runs — change detection is a
    // macrotask. The selection was therefore made over an empty box and the
    // caret landed AFTER the character (`1-1`) instead of over it. With
    // `maxlength="1"` and the box already full, the next keystroke was refused:
    // paste a code, type to correct its last digit, nothing happens.
    const box = boxes()[0];
    box.focus();
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: (type: string) => (type === 'text' || type === 'text/plain' ? '482913' : '') },
    });
    box.dispatchEvent(event);
    fixture.detectChanges();
    await fixture.whenStable();

    const landed = document.activeElement as HTMLInputElement;
    expect(landed.value).toBe('3');
    expect(landed.selectionStart).toBe(0);
    expect(landed.selectionEnd).toBe(1);
  });

  it('walks back on Backspace from an empty box', () => {
    typeInto(0, '1');
    typeInto(1, '2');

    // Focus is on box 2 and it is empty: Backspace steps back and clears the
    // digit behind it, which is what makes correcting a typo one keystroke.
    press(2, 'Backspace');

    expect(document.activeElement).toBe(boxes()[1]);
  });

  it('moves between boxes with the arrows', () => {
    press(0, 'ArrowRight');
    expect(document.activeElement).toBe(boxes()[1]);

    press(1, 'ArrowLeft');
    expect(document.activeElement).toBe(boxes()[0]);
  });

  it('renders an externally written value into the boxes', () => {
    fixture.componentInstance.code.set('9182');
    fixture.detectChanges();

    expect(boxes().map(b => b.value)).toEqual(['9', '1', '8', '2', '', '']);
  });

  it('disables every box at once', () => {
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();

    expect(boxes().every(b => b.disabled)).toBe(true);
  });
});

/**
 * Under `dir="rtl"` the boxes run right-to-left, so the arrow keys have to follow
 * the visual strip rather than the index: pressing toward the visual right must
 * reach the PREVIOUS box. Each case has an LTR twin above it in the main
 * describe, which is what makes the pair meaningful — a spec that only checked
 * RTL could not tell "mirrors" from "always walks left".
 */
describe('WrInputOtp under dir="rtl"', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const boxes = (): HTMLInputElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input'),
  ];

  const press = (index: number, key: string): void => {
    boxes()[index].focus();
    boxes()[index].dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: Directionality, useValue: { value: 'rtl', change: new Subject<Direction>() } }],
    });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('walks toward the visual right by going back a box', () => {
    press(2, 'ArrowRight');
    expect(document.activeElement).toBe(boxes()[1]);
  });

  it('walks toward the visual left by going forward a box', () => {
    press(2, 'ArrowLeft');
    expect(document.activeElement).toBe(boxes()[3]);
  });

  it('keeps Home and End on the first and last box, which are semantic', () => {
    press(2, 'Home');
    expect(document.activeElement).toBe(boxes()[0]);

    press(2, 'End');
    expect(document.activeElement).toBe(boxes()[5]);
  });
});

/**
 * A shorter `length` is in here too: the strip is sized ONCE, on the host, and
 * every box reads that through the cascade — a per-box size would be the thing
 * that silently sizes only some of them.
 */
@Component({
  imports: [WrInputOtp],
  template: `<wr-input-otp [size]="size()" [length]="length()" />`,
})
class SizeHost {
  readonly size = signal<WrInputOtpSize>('md');
  readonly length = signal(6);
}

describe('WrInputOtp size', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<SizeHost>>;

  const mount = (): SizeHost => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(SizeHost);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  const host = (): HTMLElement => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-input-otp')!;
  const boxes = (): HTMLInputElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input'),
  ];

  afterEach(() => fixture.destroy());

  it('renders the md default with no modifier class', () => {
    mount();

    expect(host().className).toBe('wr-input-otp');
  });

  it('turns a bound size into its modifier, and drops it again for md', () => {
    const instance = mount();
    instance.size.set('sm');
    fixture.detectChanges();
    expect(host().className).toBe('wr-input-otp wr-input-otp--sm');

    instance.size.set('md');
    fixture.detectChanges();
    expect(host().className).toBe('wr-input-otp');
  });

  it('sizes the whole strip from the host, whatever the length', () => {
    const instance = mount();
    instance.size.set('lg');
    instance.length.set(4);
    fixture.detectChanges();

    // The size lives on the host as `--wr-input-otp-size` and friends; a box
    // carries no size class of its own, so all four follow by cascade.
    expect(host().classList.contains('wr-input-otp--lg')).toBe(true);
    expect(boxes()).toHaveLength(4);
    expect(boxes().every(box => box.className === 'wr-input-otp__cell')).toBe(true);
  });
});

@Component({
  imports: [WrInputOtp],
  template: `<wr-input-otp [mode]="mode()" length="3" />`,
})
class ModeHost {
  readonly mode = signal<WrInputOtpMode>('numeric');
}

@Component({
  imports: [WrInputOtp],
  template: `<wr-input-otp ariaLabel="Код подтверждения" length="3" />`,
})
class LabelledHost {}

/**
 * A box holds no text of its own, so its `aria-label` IS its name — and the
 * literal it used to carry was wrong as well as untranslated: `sanitiseChar`
 * lets any letter through in `alphanumeric` and `text`, so a box holding `A`
 * announced "Digit 3". `check:a11y` cannot see either half; a name is present,
 * which is all the structural rules ask.
 */
describe('WrInputOtp names', () => {
  afterEach(() => TestBed.resetTestingModule());

  const mount = (component: Type<unknown>): ComponentFixture<unknown> => {
    const fixture = TestBed.createComponent(component);
    fixture.detectChanges();
    return fixture;
  };

  const groupName = (fixture: ComponentFixture<unknown>): string | null =>
    (fixture.nativeElement as HTMLElement).querySelector('wr-input-otp')!.getAttribute('aria-label');

  const cellNames = (fixture: ComponentFixture<unknown>): (string | null)[] =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('input')].map(b => b.getAttribute('aria-label'));

  it('calls a box a digit only where a digit is all it accepts', () => {
    TestBed.configureTestingModule({});
    const numeric = mount(ModeHost);
    expect(cellNames(numeric)).toEqual(['Digit 1', 'Digit 2', 'Digit 3']);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const letters = TestBed.createComponent(ModeHost);
    letters.componentInstance.mode.set('alphanumeric');
    letters.detectChanges();

    expect(cellNames(letters)).toEqual(['Character 1', 'Character 2', 'Character 3']);

    letters.componentInstance.mode.set('text');
    letters.detectChanges();
    expect(cellNames(letters)).toEqual(['Character 1', 'Character 2', 'Character 3']);
  });

  it('comes from the catalog, not from the template', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
        provideWrI18nStaticLoader({ ru: wrRu }),
      ],
    });
    const fixture = TestBed.createComponent(ModeHost);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const cyrillic = /\p{Script=Cyrillic}/u;
    const group = groupName(fixture) ?? '';
    expect(cyrillic.test(group), `"${group}" is still English`).toBe(true);
    for (const name of cellNames(fixture)) {
      expect(cyrillic.test(name ?? ''), `"${name ?? ''}" is still English`).toBe(true);
      // The index still has to land in the translated template.
      expect(/\d/.test(name ?? '')).toBe(true);
    }
  });

  it('falls back to English when nothing is registered', () => {
    TestBed.configureTestingModule({});

    expect(groupName(mount(ModeHost))).toBe('Verification code');
  });

  it('lets a binding win over both', () => {
    TestBed.configureTestingModule({});

    expect(groupName(mount(LabelledHost))).toBe('Код подтверждения');
  });
});

describe('WrInputOtp when `length` shrinks', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  it('drops the characters it stopped showing from the value too', () => {
    const boxes = (): HTMLInputElement[] => [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input'),
    ];

    fixture.componentInstance.code.set('123456');
    fixture.detectChanges();
    expect(boxes()).toHaveLength(6);

    fixture.componentInstance.length.set(4);
    fixture.detectChanges();

    // Four boxes showing `1234`, and the model agrees. It used to keep the
    // six-character string: a form submitted a code the user could neither
    // see nor correct, and nothing resynced until the next keystroke.
    expect(boxes()).toHaveLength(4);
    expect(
      boxes()
        .map(b => b.value)
        .join('')
    ).toBe('1234');
    expect(fixture.componentInstance.code()).toBe('1234');
  });

  it('leaves a value alone when the resize throws nothing away', () => {
    // Growing, and shrinking past empty cells, must not touch the model —
    // the guard that keeps the first render from writing `''` over an
    // incoming code before the value effect has split it.
    fixture.componentInstance.code.set('12');
    fixture.detectChanges();

    fixture.componentInstance.length.set(4);
    fixture.detectChanges();

    expect(fixture.componentInstance.code()).toBe('12');
  });
});

@Component({
  imports: [WrInputOtp],
  template: `<wr-input-otp [(value)]="code" [length]="4" mode="text" (completed)="done.push($event)" />`,
})
class ImeHost {
  readonly code = signal('');
  readonly done: string[] = [];
}

/**
 * jsdom runs no input method. Every event below is hand-built with the flags a
 * real one sets — `isComposing` on the `input` and `keydown` events an open
 * candidate window owns, and a `compositionend` to end it — and the assertion is
 * that the strip did nothing until the character was real.
 *
 * A faithful test of the guard and no more: it does not run kotoeri or Pinyin,
 * and it must not be read as saying the strip has been driven by a real IME.
 *
 * `mode="text"` throughout, so the character a conversion produces survives
 * `sanitiseChar` and the test can see where it landed. Whether a full-width digit
 * should survive `mode="numeric"` is a separate question this file does not ask.
 */
describe('WrInputOtp under an IME', () => {
  let fixture: ComponentFixture<ImeHost>;

  const boxes = (): HTMLInputElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input'),
  ];

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(ImeHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('keeps a pasted emoji whole in text mode', () => {
    const box = boxes()[0];
    box.focus();
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: (type: string) => (type === 'text' || type === 'text/plain' ? 'a😀b' : '') },
    });
    box.dispatchEvent(event);
    fixture.detectChanges();

    expect(boxes().map(b => b.value)).toEqual(['a', '😀', 'b', '']);
    expect(fixture.componentInstance.code()).toBe('a😀b');
  });

  it('completes a code with an emoji once every cell is filled', () => {
    fixture.componentInstance.code.set('a😀bc');
    fixture.detectChanges();
    expect(boxes().map(b => b.value)).toEqual(['a', '😀', 'b', 'c']);

    const box = boxes()[3];
    box.value = 'd';
    box.dispatchEvent(new InputEvent('input', { data: 'd', inputType: 'insertText' }));
    fixture.detectChanges();

    expect(fixture.componentInstance.code()).toBe('a😀bd');
    expect(fixture.componentInstance.done).toEqual(['a😀bd']);
  });

  it('leaves the half-built reading in the box it is being composed in', () => {
    // The defect: the sanitiser ran on the intermediate text and wrote the result
    // straight back into the field, which aborts the conversion outright.
    const box = boxes()[0];
    box.focus();
    box.value = 'ｋ';
    box.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
    fixture.detectChanges();

    expect(box.value, 'the field the IME is composing in was rewritten').toBe('ｋ');
    expect(fixture.componentInstance.code()).toBe('');
    expect(document.activeElement, 'focus advanced mid-conversion').toBe(box);
  });

  it('takes the character the conversion finally produced', () => {
    const box = boxes()[0];
    box.focus();
    box.value = 'ｋ';
    box.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
    box.value = 'か';
    box.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'か' }));
    fixture.detectChanges();

    expect(fixture.componentInstance.code()).toBe('か');
    expect(document.activeElement, 'the strip should walk on once a character lands').toBe(boxes()[1]);
  });

  it('does not walk out of the composing box on an arrow or a Backspace', () => {
    // Both keys belong to the candidate window while a conversion is open, and
    // moving focus out of the box discards the composition.
    const box = boxes()[1];
    for (const key of ['ArrowLeft', 'ArrowRight', 'Backspace']) {
      box.focus();
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, isComposing: true });
      box.dispatchEvent(event);
      fixture.detectChanges();
      expect(event.defaultPrevented, `${key} was taken from the IME`).toBe(false);
      expect(document.activeElement, `${key} moved focus off the composing box`).toBe(box);
    }
  });

  it("recognises Safari's committing keystroke, which carries only keyCode 229", () => {
    const box = boxes()[1];
    box.focus();
    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true, keyCode: 229 });
    box.dispatchEvent(event);
    fixture.detectChanges();

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(box);
  });
});

/**
 * `focusBoundControl()` is how a Signal Forms app sends the user to a field —
 * the first invalid one after a failed submit, typically. It calls the bound
 * control's own `focus()`, and the host element's when there is none; this host
 * is a `role="group"` with no tab stop, so without the method the call landed
 * nowhere. The box it picks is the one the user would type into next.
 */
describe('WrInputOtp focusBoundControl', () => {
  @Component({
    imports: [FormField, WrInputOtp],
    template: `<wr-input-otp [formField]="form.code" length="4" />`,
  })
  class FocusHost {
    readonly model = signal({ code: '' });
    readonly form = form(this.model);
  }

  let fixture: ComponentFixture<FocusHost>;

  const boxes = (): HTMLInputElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('wr-input-otp input'),
  ];

  const focusWith = async (code: string): Promise<void> => {
    fixture.componentInstance.model.set({ code });
    await fixture.whenStable();
    fixture.componentInstance.form.code().focusBoundControl();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(FocusHost);
    await fixture.whenStable();
  });

  afterEach(() => TestBed.resetTestingModule());

  it('focuses the first box while the code is empty, passing the options through', () => {
    const spy = vi.spyOn(boxes()[0], 'focus');

    fixture.componentInstance.form.code().focusBoundControl({ preventScroll: true });

    expect(document.activeElement).toBe(boxes()[0]);
    expect(spy).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('focuses the first empty box of a partial code', async () => {
    await focusWith('12');

    expect(document.activeElement).toBe(boxes()[2]);
  });

  it('focuses the first box of a complete code, its character selected', async () => {
    await focusWith('1234');
    const first = boxes()[0];

    expect(document.activeElement).toBe(first);
    expect([first.selectionStart, first.selectionEnd]).toEqual([0, 1]);
  });
});

@Component({
  imports: [WrInputOtp, WrFormField],
  template: `<wr-form-field label="Code" [required]="required()"><wr-input-otp [length]="4" /></wr-form-field>`,
})
class RequiredHost {
  readonly required = signal(true);
}

describe('WrInputOtp aria-required', () => {
  it('marks every box, not the group, while the field is required', () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(RequiredHost);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const boxes = [...root.querySelectorAll('input')];
    expect(boxes.length).toBe(4);
    expect(boxes.map(b => b.getAttribute('aria-required'))).toEqual(['true', 'true', 'true', 'true']);
    expect(root.querySelector('[role="group"]')!.hasAttribute('aria-required')).toBe(false);

    fixture.componentInstance.required.set(false);
    fixture.detectChanges();
    expect(boxes.some(b => b.hasAttribute('aria-required'))).toBe(false);
    fixture.destroy();
  });
});
