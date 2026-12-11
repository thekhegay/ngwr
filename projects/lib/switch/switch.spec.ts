import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, disabled, form } from '@angular/forms/signals';

import { WrFormField } from 'ngwr/form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrSwitch, type WrSwitchSize } from './switch';

@Component({
  imports: [WrSwitch],
  template: `
    <wr-switch [(checked)]="on" [disabled]="disabled()" [ariaLabel]="ariaLabel()" (touch)="touched.set(touched() + 1)">
      Notifications
    </wr-switch>
  `,
})
class Host {
  readonly on = signal(false);
  readonly disabled = signal(false);
  readonly ariaLabel = signal<string | null>(null);
  readonly touched = signal(0);
}

@Component({
  imports: [WrSwitch],
  template: `<wr-switch [size]="size()">Notifications</wr-switch>`,
})
class SizeHost {
  readonly size = signal<WrSwitchSize>('md');
}

@Component({
  imports: [WrSwitch],
  template: `<wr-switch id="sw">Notifications</wr-switch>`,
})
class IdHost {}

/**
 * A switch is a checkbox that announces differently: `role="switch"` makes a
 * screen reader say "on/off" instead of "checked/unchecked". That role sits on
 * the NATIVE input, which is the only place it reaches assistive tech — a role
 * on the host element would be read past.
 */
describe('WrSwitch', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const input = (): HTMLInputElement => root().querySelector<HTMLInputElement>('input.wr-switch__input')!;
  const host = (): HTMLElement => root().querySelector<HTMLElement>('wr-switch')!;

  const toggle = (): void => {
    input().click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('announces as a switch, not as a checkbox', () => {
    expect(input().getAttribute('role')).toBe('switch');
    expect(input().type).toBe('checkbox');
  });

  it('reflects the bound state and writes back through the two-way model', () => {
    expect(input().checked).toBe(false);

    toggle();
    expect([input().checked, fixture.componentInstance.on()]).toEqual([true, true]);

    fixture.componentInstance.on.set(false);
    fixture.detectChanges();
    expect(input().checked).toBe(false);
  });

  it('names itself from the projected text, and takes an override', () => {
    expect(root().querySelector('.wr-switch__text')!.textContent.trim()).toBe('Notifications');

    fixture.componentInstance.ariaLabel.set('Enable notifications');
    fixture.detectChanges();
    // An `aria-label` on the host would not reach the native control inside it.
    expect(input().getAttribute('aria-label')).toBe('Enable notifications');
  });

  it('does not toggle while disabled', () => {
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();

    expect(input().disabled).toBe(true);
    input().dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.on()).toBe(false);
  });

  it('emits touch on blur so a bound field can mark itself touched', () => {
    input().dispatchEvent(new FocusEvent('blur'));
    fixture.detectChanges();

    expect(fixture.componentInstance.touched()).toBe(1);
  });

  it('carries the public BEM classes, including the checked modifier', () => {
    expect(host().className).toContain('wr-switch');
    expect(host().className).not.toContain('wr-switch--checked');

    toggle();
    expect(host().className).toContain('wr-switch--checked');
  });
});

/**
 * The size lands as a BEM modifier, and `md` is the one value that renders as
 * the ABSENCE of a class.
 */
describe('WrSwitch size', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<SizeHost>>;

  const mount = (): HTMLElement => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(SizeHost);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-switch')!;
  };

  afterEach(() => fixture.destroy());

  it('renders the md default with no modifier class', () => {
    expect(mount().className).toBe('wr-switch');
  });

  it('turns a bound size into its modifier, and drops it again for md', () => {
    const host = mount();
    fixture.componentInstance.size.set('sm');
    fixture.detectChanges();
    expect(host.className).toBe('wr-switch wr-switch--sm');

    fixture.componentInstance.size.set('md');
    fixture.detectChanges();
    expect(host.className).toBe('wr-switch');
  });
});

/**
 * `[id]` is documented as "the id used to associate the native input with its
 * label", and using it used to be exactly what broke that association: Angular
 * feeds a static `id="x"` to the input AND leaves it on the host, so the
 * document held two elements with the id, `<label for>` resolved through
 * `getElementById` to the `<wr-switch>` host — not a labelable element — and
 * `input.labels` went from 1 to 0. The host binding that strips it is the fix,
 * and these are the three observable consequences of it.
 */
describe('WrSwitch with an author-supplied id', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<IdHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const host = (): HTMLElement => root().querySelector<HTMLElement>('wr-switch')!;
  const input = (): HTMLInputElement => root().querySelector<HTMLInputElement>('input.wr-switch__input')!;
  const label = (): HTMLLabelElement => root().querySelector<HTMLLabelElement>('label')!;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(IdHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('keeps the id on the native input and off the host', () => {
    expect(input().id).toBe('sw');
    expect(host().hasAttribute('id')).toBe(false);
  });

  it('leaves exactly one element in the document carrying it', () => {
    expect(root().querySelectorAll('#sw')).toHaveLength(1);
    expect(document.getElementById('sw')).toBe(input());
  });

  it('still labels the control', () => {
    expect(label().htmlFor).toBe('sw');
    expect(input().labels).toHaveLength(1);
  });
});

/**
 * `focusBoundControl()` is how a form puts the user on a field — the first
 * invalid one after a failed submit, typically. Signal Forms asks the bound
 * component for `focus()` and otherwise focuses the HOST, which here is an
 * element with no tab stop: the call did nothing and focus stayed where it was.
 */
@Component({
  imports: [FormField, WrSwitch],
  template: `<wr-switch [formField]="prefs.alerts">Alerts</wr-switch>`,
})
class FocusHost {
  readonly locked = signal(false);
  readonly model = signal({ alerts: false });
  readonly prefs = form(this.model, path => {
    disabled(path.alerts, () => this.locked());
  });
}

describe('WrSwitch under focusBoundControl()', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<FocusHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(FocusHost);
    // Attached, or `focus()` moves nothing: an element outside the document
    // cannot be the active one, and every assertion here would read `<body>`.
    document.body.appendChild(root());
    await fixture.whenStable();
  });

  afterEach(() => {
    root().remove();
    fixture.destroy();
  });

  it('focuses the native input', () => {
    fixture.componentInstance.prefs.alerts().focusBoundControl();

    expect(document.activeElement).toBe(root().querySelector('input.wr-switch__input'));
  });

  it('leaves focus alone while disabled', async () => {
    fixture.componentInstance.locked.set(true);
    await fixture.whenStable();

    fixture.componentInstance.prefs.alerts().focusBoundControl();

    expect(root().contains(document.activeElement)).toBe(false);
  });
});

@Component({
  imports: [WrFormField, WrSwitch],
  template: `
    <wr-form-field label="Field label">
      <wr-switch [ariaLabel]="ariaLabel()">
        @if (text()) {
          {{ text() }}
        }
      </wr-switch>
    </wr-form-field>
  `,
})
class FieldNameHost {
  readonly text = signal('');
  readonly ariaLabel = signal<string | null>(null);
}

/**
 * The field's `<label for>` points at an id the native input does not carry, so
 * a switch with no text of its own was nameless inside a field. It takes the
 * field's label then, and only then: own text is its name and the field's
 * label never joins it.
 */
describe('WrSwitch inside a form field', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<FieldNameHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const input = (): HTMLInputElement => root().querySelector<HTMLInputElement>('input.wr-switch__input')!;

  /** `aria-labelledby` resolved to text, else `aria-label`, else the wrapping label's text. */
  const name = (): string => {
    const by = input().getAttribute('aria-labelledby');
    if (by) {
      return by
        .split(/\s+/)
        .map(
          id =>
            root()
              .querySelector(`#${CSS.escape(id)}`)
              ?.textContent?.trim() ?? ''
        )
        .join(' ')
        .trim();
    }
    return input().getAttribute('aria-label') ?? input().closest('label')!.textContent.trim();
  };

  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(FieldNameHost);
    await settle();
  });

  afterEach(() => fixture.destroy());

  it('is named by the field label when it has no text', () => {
    expect(name()).toBe('Field label');
  });

  it('keeps its own text as the name, without the field label', async () => {
    fixture.componentInstance.text.set('Own text');
    await settle();

    expect(input().hasAttribute('aria-labelledby')).toBe(false);
    expect(name()).toBe('Own text');
  });

  it('moves the name back when the text goes away', async () => {
    fixture.componentInstance.text.set('Own text');
    await settle();
    fixture.componentInstance.text.set('');
    await settle();

    expect(name()).toBe('Field label');
  });

  it('lets an explicit ariaLabel win over the field label', async () => {
    fixture.componentInstance.ariaLabel.set('Explicit');
    await settle();

    expect(input().hasAttribute('aria-labelledby')).toBe(false);
    expect(name()).toBe('Explicit');
  });
});

@Component({
  imports: [WrFormField, WrSwitch],
  template: `
    @if (inField()) {
      <wr-form-field label="Field label"><wr-switch>Text</wr-switch></wr-form-field>
    } @else {
      <wr-switch>Text</wr-switch>
    }
  `,
})
class ObserverHost {
  readonly inField = signal(false);
}

describe('WrSwitch content observer', () => {
  const observers: unknown[] = [];

  beforeEach(() => {
    observers.length = 0;
    vi.stubGlobal(
      'MutationObserver',
      class {
        constructor() {
          observers.push(this);
        }
        observe = vi.fn();
        disconnect = vi.fn();
        takeRecords = vi.fn(() => []);
      }
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it('watches its text only where a form field label could name it', () => {
    const fixture = TestBed.createComponent(ObserverHost);
    fixture.detectChanges();
    TestBed.tick();
    expect(observers).toHaveLength(0);

    fixture.componentInstance.inField.set(true);
    fixture.detectChanges();
    TestBed.tick();
    expect(observers).toHaveLength(1);
  });
});

/**
 * A controlled switch asks and never writes: the app binds a server value one
 * way, and a failed request must leave the switch where the server is. Angular
 * does not push an unchanged binding again, so the component has to put the
 * native box back itself.
 */
describe('WrSwitch controlled', () => {
  @Component({
    imports: [WrSwitch],
    template: `
      <wr-switch
        [controlled]="controlled()"
        [checked]="on()"
        (checkedChange)="changes.push($event)"
        (checkedRequest)="requests.push($event)"
        (touch)="touched.set(touched() + 1)"
      >
        Enabled
      </wr-switch>
    `,
  })
  class ControlledHost {
    readonly controlled = signal(true);
    readonly on = signal(false);
    readonly touched = signal(0);
    readonly changes: boolean[] = [];
    readonly requests: boolean[] = [];
  }

  let fixture: ReturnType<typeof TestBed.createComponent<ControlledHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const input = (): HTMLInputElement => root().querySelector<HTMLInputElement>('input.wr-switch__input')!;
  const host = (): HTMLElement => root().querySelector<HTMLElement>('wr-switch')!;
  const click = (): void => {
    input().click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ControlledHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('emits the requested state and stays where the model is', () => {
    click();

    expect(fixture.componentInstance.requests).toEqual([true]);
    expect(fixture.componentInstance.changes).toEqual([]);
    expect(input().checked).toBe(false);
    expect(host().className).not.toContain('wr-switch--checked');
  });

  it('asks for the same state again while the app has not answered', () => {
    click();
    click();

    expect(fixture.componentInstance.requests).toEqual([true, true]);
    expect(input().checked).toBe(false);
  });

  it('follows the app once it writes the model, and then asks for the opposite', () => {
    click();
    fixture.componentInstance.on.set(true);
    fixture.detectChanges();

    expect(input().checked).toBe(true);
    expect(host().className).toContain('wr-switch--checked');

    click();
    expect(fixture.componentInstance.requests).toEqual([true, false]);
    expect(input().checked).toBe(true);
  });

  it('still emits touch on blur', () => {
    input().dispatchEvent(new FocusEvent('blur'));

    expect(fixture.componentInstance.touched()).toBe(1);
  });

  it('writes the model and emits no request when not controlled', () => {
    fixture.componentInstance.controlled.set(false);
    fixture.detectChanges();

    click();

    expect(fixture.componentInstance.changes).toEqual([true]);
    expect(fixture.componentInstance.requests).toEqual([]);
    expect(input().checked).toBe(true);
  });
});

/**
 * Busy is not disabled. A disabled input drops focus to `<body>` in the middle
 * of the request the user just started, so a loading switch keeps its tab stop
 * and refuses the toggle instead.
 */
describe('WrSwitch loading', () => {
  @Component({
    imports: [WrSwitch],
    template: `
      <wr-switch
        [loading]="loading()"
        [controlled]="controlled()"
        [(checked)]="on"
        (checkedRequest)="requests.push($event)"
      >
        Enabled
      </wr-switch>
    `,
  })
  class LoadingHost {
    readonly loading = signal(true);
    readonly controlled = signal(false);
    readonly on = signal(false);
    readonly requests: boolean[] = [];
  }

  let fixture: ReturnType<typeof TestBed.createComponent<LoadingHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const input = (): HTMLInputElement => root().querySelector<HTMLInputElement>('input.wr-switch__input')!;
  const host = (): HTMLElement => root().querySelector<HTMLElement>('wr-switch')!;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(LoadingHost);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('says it is busy and draws a spinner in the thumb', () => {
    expect(input().getAttribute('aria-busy')).toBe('true');
    expect(host().className).toContain('wr-switch--loading');
    expect(root().querySelector('.wr-switch__thumb > wr-spinner.wr-switch__spinner')).not.toBeNull();
    // The track is `aria-hidden`, so the spinner's own status region is never announced.
    expect(root().querySelector('.wr-switch__track')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('ignores a click', () => {
    input().click();
    fixture.detectChanges();

    expect([input().checked, fixture.componentInstance.on()]).toEqual([false, false]);
  });

  it('ignores Space, which reaches a checkbox as a click whose default is cancelled', () => {
    // jsdom does not turn a key into an activation, so this drives the click the
    // browser synthesises for Space and reads that it was cancelled.
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    input().dispatchEvent(event);
    fixture.detectChanges();

    expect(event.defaultPrevented).toBe(true);
    expect([input().checked, fixture.componentInstance.on()]).toEqual([false, false]);
  });

  it('puts the box back after a change event nothing could cancel', () => {
    input().checked = true;
    input().dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    expect([input().checked, fixture.componentInstance.on()]).toEqual([false, false]);
  });

  it('asks for nothing while controlled', () => {
    fixture.componentInstance.controlled.set(true);
    fixture.detectChanges();

    input().click();

    expect(fixture.componentInstance.requests).toEqual([]);
  });

  it('stays focusable and is not disabled', () => {
    expect(input().disabled).toBe(false);
    expect(input().getAttribute('aria-disabled')).toBeNull();

    input().focus();
    expect(document.activeElement).toBe(input());
  });

  it('toggles again once loading ends, with no spinner and no busy state', () => {
    fixture.componentInstance.loading.set(false);
    fixture.detectChanges();

    expect(input().hasAttribute('aria-busy')).toBe(false);
    expect(root().querySelector('wr-spinner')).toBeNull();
    expect(host().className).not.toContain('wr-switch--loading');

    input().click();
    fixture.detectChanges();
    expect(fixture.componentInstance.on()).toBe(true);
  });
});
