import { type Direction, Directionality } from '@angular/cdk/bidi';
import { Component, signal, type Type, viewChild } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, disabled, form, readonly, required } from '@angular/forms/signals';

import { EMPTY, type Observable } from 'rxjs';

import { WrFormField } from 'ngwr/form';
import { WrTPipe, provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { wrRu } from 'ngwr/i18n/ru';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrSelectLoadError } from './load-error';
import { WrOption } from './option';
import { WrOptionGroup } from './option-group';
import { WrSelect } from './select';
import type { WrSelectMode, WrSelectPosition, WrSelectSize } from './types';

/**
 * The panel is a CDK overlay, so its options land in the overlay container
 * rather than in the fixture's own DOM — every query for an option has to go
 * through the document. That container is ngwr's own and belongs to the
 * TestBed's root injector, so the next spec file never inherits what is left in it.
 */
@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select placeholder="Pick a size" ariaLabel="Size" [(value)]="size">
      <wr-option value="sm">Small</wr-option>
      <wr-option value="md">Medium</wr-option>
      <wr-option value="lg" [disabled]="true">Large</wr-option>
    </wr-select>
  `,
})
class Host {
  readonly size = signal<unknown>(null);
}

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select mode="multi" placeholder="Pick sizes" ariaLabel="Sizes" [maxItems]="maxItems()" [(value)]="sizes">
      <wr-option value="sm">Small</wr-option>
      <wr-option value="md">Medium</wr-option>
      <wr-option value="lg">Large</wr-option>
    </wr-select>
  `,
})
class MultiHost {
  readonly sizes = signal<unknown>([]);
  readonly maxItems = signal(0);
}

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select mode="search" placeholder="Find a size" ariaLabel="Size" [(value)]="size">
      <wr-option value="sm">Small</wr-option>
      <wr-option value="md">Medium</wr-option>
      <wr-option value="lg">Large</wr-option>
    </wr-select>
  `,
})
class SearchHost {
  readonly size = signal<unknown>(null);
}

/**
 * Two search selects with no `ariaLabel` of their own — one with a placeholder
 * to borrow, one with nothing at all. The second is the case axe reports as a
 * `critical` unnamed control, and it is what a consumer gets the moment they
 * stop passing a placeholder they never wanted.
 */
@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select mode="search" placeholder="Find a size">
      <wr-option value="sm">Small</wr-option>
    </wr-select>
    <wr-select mode="search">
      <wr-option value="sm">Small</wr-option>
    </wr-select>
  `,
})
class UnlabelledSearchHost {}

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select mode="search" placeholder="Find a size" ariaLabel="Size" [loading]="loading()" [(value)]="size">
      <wr-option value="sm">Small</wr-option>
      <wr-option value="md">Medium</wr-option>
    </wr-select>
  `,
})
class PanelStateHost {
  readonly loading = signal(false);
  readonly size = signal<unknown>(null);
}

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select mode="search" placeholder="Find a size" ariaLabel="Size" [minChars]="3" [(value)]="size">
      <wr-option value="sm">Small</wr-option>
      <wr-option value="md">Medium</wr-option>
    </wr-select>
  `,
})
class MinCharsHost {
  readonly size = signal<unknown>(null);
}

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select mode="search" placeholder="Find a size" ariaLabel="Size" [clearable]="false" [(value)]="size">
      <wr-option value="md">Medium</wr-option>
    </wr-select>
  `,
})
class UnclearableSearchHost {
  readonly size = signal<unknown>(null);
}

/**
 * `clearable` DEFAULTS to `false`, so the two hosts below spell it out: a select
 * that says nothing renders no × and answers no Backspace, and a spec written
 * against the old `true` default would go green for the wrong reason — the
 * "leaves the selection alone" one vacuously, since there is nothing to clear
 * with in the first place.
 */
@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select mode="search" clearable placeholder="Find a size" ariaLabel="Size" [(value)]="size">
      <wr-option value="sm">Small</wr-option>
      <wr-option value="md">Medium</wr-option>
      <wr-option value="lg">Large</wr-option>
    </wr-select>
  `,
})
class ClearableSearchHost {
  readonly size = signal<unknown>(null);
}

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select mode="search" clearable placeholder="Find a size" ariaLabel="Size" [minChars]="3" [(value)]="size">
      <wr-option value="sm">Small</wr-option>
      <wr-option value="md">Medium</wr-option>
    </wr-select>
  `,
})
class ClearableMinCharsHost {
  readonly size = signal<unknown>(null);
}

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select mode="search" placeholder="Find a size" ariaLabel="Size" [options]="dynamic" [(value)]="size">
      <wr-option value="a">Projected A</wr-option>
      <wr-option value="b">Projected B</wr-option>
    </wr-select>
  `,
})
class MixedHost {
  readonly dynamic = ['Dyn One', 'Dyn Two'];
  readonly size = signal<unknown>(null);
}

/** 500 dynamic options with no projected children — the shape that turns virtual scrolling on. */
@Component({
  imports: [WrSelect],
  template: `
    <wr-select
      mode="search"
      ariaLabel="City"
      virtualScroll
      [rowHeight]="rowHeight()"
      [viewportHeight]="viewportHeight()"
      [overscan]="overscan()"
      [options]="cities()"
      [(value)]="city"
    />
  `,
})
class VirtualHost {
  readonly cities = signal<readonly string[]>(Array.from({ length: 500 }, (_, i) => `City ${i}`));
  readonly rowHeight = signal(20);
  readonly viewportHeight = signal<number | string>(200);
  readonly overscan = signal(2);
  readonly city = signal<unknown>(null);
}

@Component({
  imports: [WrSelect],
  template: `
    <wr-select
      mode="search"
      ariaLabel="Size"
      [debounceMs]="0"
      [loader]="load"
      [retryable]="retryable()"
      [(value)]="size"
    />
  `,
})
class LoaderHost {
  readonly size = signal<unknown>(null);
  readonly retryable = signal(false);
  /** Every query the loader was actually asked for, in order. */
  readonly calls: string[] = [];
  /** The one query that fails, and whether it fails before or after returning. */
  readonly failFor = signal<string | null>(null);
  readonly failSynchronously = signal(false);

  readonly load = (query: string): Promise<readonly string[]> | readonly string[] => {
    this.calls.push(query);
    if (query === this.failFor()) {
      if (this.failSynchronously()) throw new Error('loader blew up');
      return Promise.reject(new Error('loader blew up'));
    }
    return [`item for ${query}`];
  };
}

/** Search with `freeText` — the autocomplete tier, where an unmatched query IS the value. */
@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select mode="search" freeText ariaLabel="City" [(value)]="city">
      <wr-option value="paris">Paris</wr-option>
      <wr-option value="berlin">Berlin</wr-option>
    </wr-select>
  `,
})
class FreeTextHost {
  readonly city = signal<unknown>(null);
}

interface Size {
  readonly id: string;
  readonly name: string;
}

const SIZES: readonly Size[] = [
  { id: 'sm', name: 'Small' },
  { id: 'md', name: 'Medium' },
  { id: 'lg', name: 'Large' },
];

/**
 * `[options]` outside search mode: object items, no projected children, the
 * label from `[displayWith]`, and the value bound by Signal Forms — the shape a
 * plain dropdown fed from a store takes.
 */
@Component({
  imports: [FormField, WrSelect],
  template: `
    <wr-select placeholder="Pick a size" ariaLabel="Size" [options]="sizes" [displayWith]="name" [formField]="f.size" />
  `,
})
class ArrayHost {
  readonly sizes = SIZES;
  readonly name = (size: Size): string => size.name;
  readonly model = signal<{ size: Size | null }>({ size: null });
  readonly f = form(this.model);
}

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select
      mode="multi"
      placeholder="Pick sizes"
      ariaLabel="Sizes"
      [options]="sizes"
      [displayWith]="name"
      [(value)]="picked"
    >
      <wr-option [value]="xl">Huge</wr-option>
    </wr-select>
  `,
})
class ArrayMultiHost {
  readonly sizes = SIZES;
  readonly xl: Size = { id: 'xl', name: 'Huge' };
  readonly name = (size: Size): string => size.name;
  readonly picked = signal<readonly Size[]>([]);
}

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select ariaLabel="Size" [position]="position()">
      <wr-option value="sm">Small</wr-option>
    </wr-select>
  `,
})
class PositionHost {
  readonly position = signal<WrSelectPosition>('bottom');
}

@Component({
  imports: [WrSelect],
  template: `<wr-select mode="tag" placeholder="Add tags" ariaLabel="Tags" [(value)]="tags" />`,
})
class TagHost {
  readonly tags = signal<unknown>([]);
}

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select mode="multi" ariaLabel="Sizes" [maxTagCount]="2" [(value)]="sizes">
      <wr-option value="sm">Small</wr-option>
      <wr-option value="md">Medium</wr-option>
      <wr-option value="lg">Large</wr-option>
      <wr-option value="xl">Huge</wr-option>
    </wr-select>
  `,
})
class OverflowMultiHost {
  readonly sizes = signal<unknown>(['sm', 'md', 'lg', 'xl']);
}

@Component({
  imports: [WrSelect],
  template: `<wr-select mode="tag" ariaLabel="Tags" [maxTagCount]="2" [(value)]="tags" />`,
})
class OverflowTagHost {
  readonly tags = signal<unknown>(['a', 'b', 'c', 'd']);
}

@Component({
  imports: [WrSelect],
  template: `<wr-select mode="tag" ariaLabel="Tags" [separators]="separators()" [(value)]="tags" />`,
})
class TagSeparatorsHost {
  readonly tags = signal<unknown>([]);
  readonly separators = signal<readonly string[]>(['Enter', ',']);
}

@Component({
  imports: [WrSelect],
  template: `
    <wr-select
      mode="tag"
      ariaLabel="Tags"
      [maxItems]="maxItems()"
      [allowDuplicates]="allowDuplicates()"
      [(value)]="tags"
    />
  `,
})
class TagLimitsHost {
  readonly tags = signal<unknown>([]);
  readonly maxItems = signal(0);
  readonly allowDuplicates = signal(false);
}

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select ariaLabel="Size" [size]="size()" [rounded]="rounded()">
      <wr-option value="sm">Small</wr-option>
      <wr-option value="md">Medium</wr-option>
    </wr-select>
  `,
})
class ShapeHost {
  readonly size = signal<WrSelectSize>('md');
  readonly rounded = signal(false);
}

@Component({
  imports: [WrSelect],
  template: `<wr-select ariaLabel="Size" rounded />`,
})
class RoundedAttrHost {}

@Component({
  imports: [WrSelect, WrOption, WrOptionGroup],
  template: `
    <wr-select mode="search" virtualScroll placeholder="Find a size" ariaLabel="Size" [(value)]="size">
      <wr-option-group label="Sizes">
        <wr-option value="sm">Small</wr-option>
        <wr-option value="md">Medium</wr-option>
      </wr-option-group>
    </wr-select>
  `,
})
class GroupedVirtualHost {
  readonly size = signal<unknown>(null);
}

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select ariaLabel="Size" [(value)]="size">
      <wr-option value="sm">{{ text() }}</wr-option>
      <wr-option value="md">Medium</wr-option>
    </wr-select>
  `,
})
class RelabelHost {
  readonly size = signal<unknown>('sm');
  readonly text = signal('Small');
}

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select mode="multi" ariaLabel="Sizes" [(value)]="sizes">
      <wr-option value="sm">{{ text() }}</wr-option>
      <wr-option value="md">Medium</wr-option>
    </wr-select>
  `,
})
class RelabelMultiHost {
  readonly sizes = signal<unknown>(['sm']);
  readonly text = signal('Small');
}

@Component({
  imports: [WrSelect, WrOption, WrTPipe],
  template: `
    <wr-select ariaLabel="Size" [(value)]="size">
      <wr-option value="sm">{{ 'select.noResults' | wrT }}</wr-option>
    </wr-select>
  `,
})
class CatalogLabelHost {
  readonly size = signal<unknown>('sm');
}

describe('WrSelect', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const trigger = (): HTMLButtonElement => root().querySelector<HTMLButtonElement>('.wr-select__trigger')!;
  const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
  const label = (): string | undefined => root().querySelector('.wr-select__value')?.textContent?.trim();
  const placeholder = (): string | undefined => root().querySelector('.wr-select__placeholder')?.textContent?.trim();

  const openPanel = (): void => {
    trigger().click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('shows the placeholder until something is chosen', () => {
    expect(placeholder()).toBe('Pick a size');
    expect(label()).toBeUndefined();
  });

  it('exposes the combobox contract on the trigger', () => {
    expect(trigger().getAttribute('role')).toBe('combobox');
    expect(trigger().getAttribute('aria-haspopup')).toBe('listbox');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(trigger().getAttribute('aria-label')).toBe('Size');
    // `aria-controls` must name the listbox even while it is closed, so a
    // screen reader can describe what the button owns before opening it.
    expect(trigger().getAttribute('aria-controls')).toBeTruthy();
  });

  it('renders no panel until it is opened', () => {
    expect(options()).toHaveLength(0);
  });

  it('opens on click and flips aria-expanded', () => {
    openPanel();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(options().map(o => o.textContent?.trim())).toEqual(['Small', 'Medium', 'Large']);
  });

  it('puts the panel in a container of its own, not CDK’s shared root', () => {
    openPanel();
    // ngwr overlays are isolated by default so they cannot collide with
    // Material's or NG-ZORRO's — a shared container is how z-index wars start.
    expect(document.querySelector('.wr-overlay-container')).toBeTruthy();
  });

  it('selects on click, writes back, and closes', () => {
    openPanel();
    options()[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.size()).toBe('md');
    expect(label()).toBe('Medium');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(options()).toHaveLength(0);
  });

  it('marks the chosen option as selected when reopened', () => {
    openPanel();
    options()[0].click();
    fixture.detectChanges();

    openPanel();
    expect(options().map(o => o.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
  });

  it('follows a value written from outside', () => {
    fixture.componentInstance.size.set('lg');
    fixture.detectChanges();
    expect(label()).toBe('Large');
  });

  it('does not select a disabled option', () => {
    openPanel();
    const disabled = options()[2];
    expect(disabled.getAttribute('aria-disabled')).toBe('true');

    disabled.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.size()).toBeNull();
  });

  it('opens from the keyboard', () => {
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
  });

  it('tracks the active option with aria-activedescendant, not with focus', () => {
    // The trigger keeps focus the whole time — that is what lets a combobox
    // stay typable while the list is open.
    openPanel();
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const active = trigger().getAttribute('aria-activedescendant');
    expect(active).toBeTruthy();
    expect(document.getElementById(active!)?.getAttribute('role')).toBe('option');
  });

  it('closes on Escape without changing the value', () => {
    openPanel();
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(fixture.componentInstance.size()).toBeNull();
  });

  it('closes on Tab, and lets the focus leave', () => {
    // Nothing closed on Tab, so the listbox outlived the focus that opened it: it can
    // cover the control that just took focus (WCAG 2.4.11), it keeps tracking a trigger
    // nobody is on, and a click aimed at what is underneath lands on an option.
    openPanel();
    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    trigger().dispatchEvent(event);
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(options()).toHaveLength(0);
    // Never prevented — the browser's own Tab is what moves the caret onward.
    expect(event.defaultPrevented).toBe(false);
  });

  it('commits nothing on the way out', () => {
    // Opened from the KEYBOARD, which seeds the cursor onto the first enabled option —
    // the state where "Tab selects the active option", the other reading of this key,
    // would silently commit a row the user never looked at. A click-opened panel has
    // no cursor to commit, so it cannot tell the two behaviours apart.
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(trigger().getAttribute('aria-activedescendant')).toBeTruthy();

    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(fixture.componentInstance.size()).toBeNull();
  });

  it('carries the public BEM classes', () => {
    expect(root().querySelector('.wr-select')).toBeTruthy();
    expect(trigger().classList.contains('wr-select__trigger')).toBe(true);
  });
});

/**
 * `[mode]` picks one of four value shapes, and until now every spec above ran in
 * the default `single`. That gap is the reason this block exists: the sibling
 * `wr-date-picker` shipped a real bug for months in the one MODE its suite never
 * entered, while the covered modes stayed green.
 */
describe('WrSelect in multi mode', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<MultiHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const trigger = (): HTMLElement => root().querySelector<HTMLElement>('.wr-select__trigger')!;
  const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
  const chips = (): string[] =>
    [...root().querySelectorAll<HTMLElement>('.wr-select__chip-label')].map(c => c.textContent.trim());
  const picked = (): unknown => fixture.componentInstance.sizes();

  const open = (): void => {
    trigger().click();
    fixture.detectChanges();
  };
  const choose = (index: number): void => {
    options()[index].click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(MultiHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('says which options it can no longer add once it holds maxItems', () => {
    // They used to look and announce as choosable, then ignore the click or Enter
    // with nothing on screen or in the accessibility tree to say why.
    fixture.componentInstance.maxItems.set(2);
    fixture.detectChanges();
    open();
    choose(0);
    choose(1);

    const unavailable = (el: HTMLElement): boolean =>
      el.getAttribute('aria-disabled') === 'true' && el.classList.contains('wr-option--disabled');
    expect(options().map(unavailable)).toEqual([false, false, true]);
    choose(2);
    expect(picked()).toEqual(['sm', 'md']);

    // Removing one frees the rest again.
    choose(0);
    expect(options().map(unavailable)).toEqual([false, false, false]);
  });

  it('announces that several options may be chosen', () => {
    open();
    expect(document.querySelector('[role="listbox"]')!.getAttribute('aria-multiselectable')).toBe('true');
  });

  it('collects an ARRAY and stays open between picks', () => {
    open();
    choose(0);

    // Closing after the first pick is the single-mode behaviour and would make
    // choosing a second value take a second trip through the trigger.
    expect(options().length).toBeGreaterThan(0);
    choose(2);

    expect(picked()).toEqual(['sm', 'lg']);
  });

  it('deselects on a second click', () => {
    open();
    choose(1);
    choose(1);

    expect(picked()).toEqual([]);
  });

  it('shows a chip per selected value, in selection order', () => {
    open();
    choose(2);
    choose(0);

    expect(chips()).toEqual(['Large', 'Small']);
  });

  it('marks every selected option, not just the last', () => {
    open();
    choose(0);
    choose(1);

    expect(options().map(o => o.getAttribute('aria-selected'))).toEqual(['true', 'true', 'false']);
  });

  it('removes a value from its chip', () => {
    open();
    choose(0);
    choose(1);
    trigger().click(); // close, so the chips are the only surface
    fixture.detectChanges();

    root().querySelector<HTMLElement>('.wr-select__chip-remove')!.click();
    fixture.detectChanges();

    expect(picked()).toEqual(['md']);
  });

  it('renders chips for a value written from outside', () => {
    fixture.componentInstance.sizes.set(['md', 'lg']);
    fixture.detectChanges();

    expect(chips()).toEqual(['Medium', 'Large']);
  });

  it('carries the multi modifier class', () => {
    expect(root().querySelector('wr-select')!.className).toContain('wr-select--multi');
  });
});

describe('WrSelect in search mode', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<SearchHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const field = (): HTMLInputElement => root().querySelector<HTMLInputElement>('.wr-select__search-input')!;
  /**
   * An option that does not match hides itself with `wr-option--hidden` rather
   * than leaving the DOM, so the panel keeps its `aria-activedescendant`
   * targets. `offsetParent` is useless here — jsdom lays nothing out and
   * reports null for everything.
   */
  const visibleOptions = (): string[] =>
    [...document.querySelectorAll<HTMLElement>('[role="option"]')]
      .filter(o => !o.classList.contains('wr-option--hidden'))
      .map(o => o.textContent.trim());

  const type = (text: string): void => {
    field().value = text;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(SearchHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('puts a real text field on the trigger', () => {
    // Search mode replaces the button with an input — a `combobox` the user
    // types into, not one they only open.
    expect(field()).not.toBeNull();
    expect(field().getAttribute('role')).toBe('combobox');
  });

  it('names the combobox from `ariaLabel`, over the placeholder', () => {
    // The one trigger shape the documented `ariaLabel` never reached. The other
    // four all bind `resolvedAriaLabel()`; this input bound the id and the error
    // pair and not the name, so the component held the value and the DOM did
    // not — which reads as "the input does nothing" rather than as a missing
    // binding. With a placeholder set the field still had a name and the whole
    // thing looked like a precedence quirk; without one, axe reported a
    // `critical` unnamed control.
    expect(field().getAttribute('aria-label')).toBe('Size');
  });

  it('falls back to the placeholder, then to the catalog, so it is never nameless', () => {
    const bare = TestBed.createComponent(UnlabelledSearchHost);
    bare.detectChanges();
    const root = bare.nativeElement as HTMLElement;
    const inputs = [...root.querySelectorAll<HTMLInputElement>('.wr-select__search-input')];

    expect(inputs.map(i => i.getAttribute('aria-label'))).toEqual(['Find a size', 'Select']);
    bare.destroy();
  });

  it('opens the panel as soon as typing starts', () => {
    field().click();
    fixture.detectChanges();
    type('la');

    expect(document.querySelector('[role="listbox"]')).not.toBeNull();
  });

  it('narrows the options to what was typed', () => {
    field().click();
    fixture.detectChanges();
    type('la');

    expect(visibleOptions()).toEqual(['Large']);
  });

  it('shows everything again when the query is cleared', () => {
    field().click();
    fixture.detectChanges();
    type('la');
    type('');

    expect(visibleOptions()).toHaveLength(3);
  });

  it('matches without regard to case', () => {
    field().click();
    fixture.detectChanges();
    type('SMALL');

    expect(visibleOptions()).toEqual(['Small']);
  });

  it('closes on Tab out of the search field too', () => {
    // The typed field has its own handler; it routes what it does not claim into the
    // button trigger's, so this is the same branch reached by the other door.
    field().click();
    fixture.detectChanges();
    type('la');
    expect(document.querySelector('[role="listbox"]')).not.toBeNull();

    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(field().getAttribute('aria-expanded')).toBe('false');
  });

  it('leaves Home and End to the caret in the open search field', () => {
    field().click();
    fixture.detectChanges();
    type('l');
    const active = (): string | null => field().getAttribute('aria-activedescendant');
    const before = active();

    for (const key of ['Home', 'End']) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      field().dispatchEvent(event);
      fixture.detectChanges();
      expect(event.defaultPrevented, `${key} was prevented`).toBe(false);
      expect(active(), `${key} moved the active row`).toBe(before);
    }
  });

  it('carries the search modifier class', () => {
    expect(root().querySelector('wr-select')!.className).toContain('wr-select--search');
  });

  /**
   * jsdom runs no input method. The events below are hand-built with the flags a
   * real one sets, and the assertion is that the listbox did nothing. A faithful
   * test of the guard and no more — nothing here exercises kotoeri or Pinyin, and
   * it must not be read as saying the select has been driven by a real IME.
   *
   * Escape reaches the panel through CDK's overlay keyboard dispatcher, one
   * listener on `<body>`, so the guard has to STOP the event at the field rather
   * than merely decline to act on it. The last test is the other half: an
   * ordinary Escape must still close.
   */
  describe('IME composition', () => {
    const compose = (key: string, init: KeyboardEventInit = { isComposing: true }): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      field().dispatchEvent(event);
      fixture.detectChanges();
      return event;
    };

    const openWithQuery = (): void => {
      field().click();
      fixture.detectChanges();
      type('la');
      expect(document.querySelector('[role="listbox"]')).not.toBeNull();
    };

    it('keeps the panel and the query on the Escape that cancels a conversion', () => {
      openWithQuery();
      const event = compose('Escape');
      expect(event.defaultPrevented).toBe(false);
      expect(
        document.querySelector('[role="listbox"]'),
        'the reading was cancelled and the panel went too'
      ).not.toBeNull();
      expect(field().value).toBe('la');
    });

    it('leaves the arrows and Enter to the candidate window', () => {
      openWithQuery();
      const active = (): string | null => field().getAttribute('aria-activedescendant');
      const before = active();

      expect(compose('ArrowDown').defaultPrevented).toBe(false);
      expect(active(), 'ArrowDown walked the listbox instead of the candidates').toBe(before);

      expect(compose('Enter').defaultPrevented).toBe(false);
      expect(document.querySelector('[role="listbox"]'), 'Enter picked an option mid-conversion').not.toBeNull();
    });

    it("recognises Safari's committing keystroke, which carries only keyCode 229", () => {
      openWithQuery();
      compose('Escape', { keyCode: 229 });
      expect(document.querySelector('[role="listbox"]')).not.toBeNull();
    });

    it('still closes on a plain Escape', () => {
      openWithQuery();
      compose('Escape', {});
      expect(document.querySelector('[role="listbox"]'), 'the guard swallowed an ordinary Escape').toBeNull();
    });
  });
});

/**
 * What the panel is allowed to OWN. `.wr-select-panel` carries `role="listbox"`
 * itself, so everything inside it is an owned child — and a listbox may own only
 * `option` and `group` (axe `aria-required-children`, critical). Both status rows
 * used to break that: the progress row carried `aria-busy`, which is a global ARIA
 * attribute and so made a role-less `<div>` an owned element the listbox may not
 * own, and the "no results" row was the only thing in the tree in the one state it
 * shows in, leaving the listbox with no owned option at all.
 *
 * Neither a11y gate can see this — the panel lives in a CDK overlay, so
 * `check:a11y` never prerenders it and no `check:state-a11y` state types a query
 * that matches nothing.
 */
describe('WrSelect panel: what the listbox owns', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<PanelStateHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const field = (): HTMLInputElement => root().querySelector<HTMLInputElement>('.wr-select__search-input')!;
  const panel = (): HTMLElement => document.querySelector<HTMLElement>('.wr-select-panel')!;
  const loadingRow = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-select-panel__loading');
  const emptyRow = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-select-panel__empty');

  const type = (text: string): void => {
    field().value = text;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(PanelStateHost);
    fixture.detectChanges();
    field().click();
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('marks the listbox busy while the progress row is up, and not the row itself', () => {
    fixture.componentInstance.loading.set(true);
    fixture.detectChanges();

    // The container whose required `option` children are temporarily missing is
    // the one ARIA asks to be busy; on the row it was both wrong and the thing
    // that made the row an unallowed owned child.
    expect(loadingRow()).not.toBeNull();
    expect(loadingRow()!.hasAttribute('aria-busy')).toBe(false);
    expect(panel().getAttribute('aria-busy')).toBe('true');
  });

  it('drops `aria-busy` from the listbox once the load is over', () => {
    fixture.componentInstance.loading.set(true);
    fixture.detectChanges();
    fixture.componentInstance.loading.set(false);
    fixture.detectChanges();

    expect(panel().getAttribute('aria-busy')).toBeNull();
  });

  it('announces the "no results" row as an option the listbox may own', () => {
    type('zzzz');

    expect(emptyRow()).not.toBeNull();
    expect(emptyRow()!.textContent.trim()).toBe('No results');
    expect(emptyRow()!.getAttribute('role')).toBe('option');
    // Not selectable: it is a message, and arrow keys walk the registered
    // `wr-option`s, which this row is not one of.
    expect(emptyRow()!.getAttribute('aria-disabled')).toBe('true');
    expect(emptyRow()!.getAttribute('aria-selected')).toBe('false');
  });

  it('leaves the listbox with no unownable element children in either state', () => {
    // Mirrors axe's own ownership walk: a role-less child is transparent unless
    // it carries a global `aria-*` attribute (or focus), in which case the
    // listbox owns it and may not.
    const unownable = (): string[] =>
      [...panel().children]
        .filter(el => {
          const role = el.getAttribute('role');
          if (role) return !['option', 'group', 'none', 'presentation'].includes(role);
          return el.getAttributeNames().some(a => a === 'aria-busy' || a === 'aria-live' || a === 'aria-label');
        })
        .map(el => el.className || el.tagName.toLowerCase());

    fixture.componentInstance.loading.set(true);
    fixture.detectChanges();
    expect(unownable()).toEqual([]);

    fixture.componentInstance.loading.set(false);
    type('zzzz');
    expect(unownable()).toEqual([]);
  });
});

/**
 * The async `[loader]` path, and specifically what a FAILED load costs. The
 * pipeline is one long-lived subscription built in the constructor and never
 * rebuilt, so an error allowed out of the `switchMap` projection closes it — the
 * select then stops calling the loader for the rest of the component's life,
 * with no spinner, no message and no output to hint at it. Both tests here read
 * the panel after a LATER query, because that is the only place the difference
 * shows: the failing query itself looks the same either way.
 */
describe('WrSelect with an async loader that fails', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<LoaderHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const field = (): HTMLInputElement => root().querySelector<HTMLInputElement>('.wr-select__search-input')!;
  /**
   * `.wr-option`, not `[role="option"]`: the "no results" row is an option too
   * (a listbox may own nothing else — see the panel template), and it is the one
   * row that is NOT a loader result.
   */
  const options = (): string[] =>
    [...document.querySelectorAll<HTMLElement>('.wr-option')].map(o => o.textContent.trim());
  const loadingRow = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-select-panel__loading');

  /**
   * `[debounceMs]="0"` still debounces through `timer(0)`, which is a macrotask —
   * and the loader's promise settles in a microtask after it. One turn of the
   * event loop covers both.
   */
  const type = async (text: string): Promise<void> => {
    field().value = text;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(LoaderHost);
    fixture.detectChanges();
    field().click();
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('keeps searching after a load that rejects', async () => {
    fixture.componentInstance.failFor.set('abc');

    await type('ab');
    expect(options()).toEqual(['item for ab']);

    await type('abc');
    await type('abcd');

    expect(fixture.componentInstance.calls).toEqual(['ab', 'abc', 'abcd']);
    expect(options()).toEqual(['item for abcd']);
  });

  it('keeps searching after a loader that throws on the spot, and drops the spinner', async () => {
    // A synchronous throw is the harsher half: the in-flight flag is raised
    // before the loader is called, so an escape past `finalize` leaves the
    // progress row up for good as well as killing the pipeline.
    fixture.componentInstance.failFor.set('abc');
    fixture.componentInstance.failSynchronously.set(true);

    await type('ab');
    await type('abc');

    expect(loadingRow()).toBeNull();

    await type('abcd');

    expect(fixture.componentInstance.calls).toEqual(['ab', 'abc', 'abcd']);
    expect(options()).toEqual(['item for abcd']);
  });

  it('shows nothing rather than the previous query results when a load fails', async () => {
    // Stale rows would read as an answer to the query on screen.
    fixture.componentInstance.failFor.set('abc');

    await type('ab');
    await type('abc');

    expect(options()).toEqual([]);
  });

  const errorRow = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-select-panel__error');
  const emptyRow = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-select-panel__empty');

  // It used to say "No results", which reads as an answer to the query.
  it('says the load failed, in place of "no results"', async () => {
    fixture.componentInstance.failFor.set('abc');

    await type('abc');

    expect(errorRow()!.textContent.trim()).toBe('Could not load results');
    expect(emptyRow()).toBeNull();
    expect(errorRow()!.getAttribute('aria-disabled')).toBe('true');
    expect(field().getAttribute('aria-activedescendant')).toBeNull();

    await type('abcd');

    expect(errorRow()).toBeNull();
    expect(options()).toEqual(['item for abcd']);
  });

  it('offers a retry under retryable, by Enter in the field and by a click', async () => {
    fixture.componentInstance.retryable.set(true);
    fixture.componentInstance.failFor.set('abc');
    await type('abc');

    const row = errorRow()!;
    expect(row.textContent.replace(/\s+/g, ' ').trim()).toBe('Could not load results Try again');
    expect(row.querySelector('.wr-select-panel__retry')!.classList).toContain('wr-btn');
    expect(row.getAttribute('aria-disabled')).toBeNull();
    expect(field().getAttribute('aria-activedescendant')).toBe(row.id);

    // Still failing: Enter calls the loader again for the same query.
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    fixture.detectChanges();
    expect(fixture.componentInstance.calls).toEqual(['abc', 'abc']);
    expect(errorRow()).not.toBeNull();

    fixture.componentInstance.failFor.set(null);
    errorRow()!.querySelector<HTMLElement>('.wr-select-panel__retry')!.click();
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    fixture.detectChanges();

    expect(fixture.componentInstance.calls).toEqual(['abc', 'abc', 'abc']);
    expect(errorRow()).toBeNull();
    expect(options()).toEqual(['item for abc']);
  });

  it('takes the error down at the next keystroke, before its debounced load starts', async () => {
    fixture.componentInstance.failFor.set('abc');
    await type('abc');
    expect(errorRow()).not.toBeNull();

    field().value = 'abcd';
    field().dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    expect(errorRow()).toBeNull();
  });

  it('runs no retry from a click without retryable', async () => {
    fixture.componentInstance.failFor.set('abc');
    await type('abc');

    errorRow()!.click();
    await new Promise<void>(resolve => setTimeout(resolve, 0));

    expect(fixture.componentInstance.calls).toEqual(['abc']);
  });
});

/** A failed loader beside a pinned option, and beside `freeText`. */
@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select
      mode="search"
      ariaLabel="City"
      retryable
      [freeText]="freeText()"
      [debounceMs]="0"
      [loader]="load"
      [(value)]="city"
    >
      @if (pinned()) {
        <wr-option value="new">Create new</wr-option>
      }
    </wr-select>
  `,
})
class RetryCornerHost {
  readonly city = signal<unknown>(null);
  readonly freeText = signal(false);
  readonly pinned = signal(false);
  readonly calls: string[] = [];
  readonly load = (query: string): Promise<readonly string[]> => {
    this.calls.push(query);
    return Promise.reject(new Error('offline'));
  };
}

describe('WrSelect retrying a failed loader, at the edges', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<RetryCornerHost>>;

  const field = (): HTMLInputElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-select__search-input')!;
  const errorRow = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-select-panel__error');

  const mount = (setup: (host: RetryCornerHost) => void): void => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(RetryCornerHost);
    setup(fixture.componentInstance);
    fixture.detectChanges();
    field().click();
    fixture.detectChanges();
  };

  const type = async (text: string): Promise<void> => {
    field().value = text;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    fixture.detectChanges();
  };

  const enter = async (): Promise<void> => {
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  // Free text is what a user falls back on when the suggestions are failing.
  it('lets Enter commit free text while the loader fails', async () => {
    mount(host => host.freeText.set(true));
    await type('Springfield');

    expect(errorRow()).not.toBeNull();
    expect(field().getAttribute('aria-activedescendant')).toBeNull();

    await enter();

    expect(fixture.componentInstance.city()).toBe('Springfield');
    expect(fixture.componentInstance.calls).toEqual(['Springfield']);
  });

  // The arrows walk the options and never reach the error row, so beside one it
  // offers no retry at all rather than one only a pointer can reach.
  it('offers no retry while another option is on offer', async () => {
    mount(host => host.pinned.set(true));
    await type('ber');

    const row = errorRow()!;
    expect(row.getAttribute('aria-disabled')).toBe('true');
    expect(row.classList).not.toContain('wr-select-panel__error--retryable');
    expect(row.querySelector('.wr-select-panel__retry')).toBeNull();

    row.click();
    await new Promise<void>(resolve => setTimeout(resolve, 0));

    expect(fixture.componentInstance.calls).toEqual(['ber']);
  });
});

/** A loader the test settles by hand, and a custom error row. */
@Component({
  imports: [WrSelect, WrSelectLoadError],
  template: `
    <wr-select mode="search" ariaLabel="City" [retryable]="retryable()" [debounceMs]="0" [loader]="load">
      @if (custom()) {
        <ng-template
          wrSelectLoadError
          let-error
          let-query="query"
          let-canRetry="canRetry"
          let-retry="retry"
          let-retrying="retrying"
        >
          <span class="custom-message">{{ query }}: {{ error.message }}</span>
          @if (canRetry) {
            <!-- eslint-disable-next-line @angular-eslint/template/click-events-have-key-events,@angular-eslint/template/interactive-supports-focus -->
            <span class="custom-retry" (click)="retry()">{{ retrying ? 'Retrying' : 'Retry' }}</span>
          }
        </ng-template>
      }
    </wr-select>
  `,
})
class DeferredLoaderHost {
  readonly custom = signal(false);
  readonly retryable = signal(true);
  /** The next load completes without a value, the way a filtered request can. */
  completeEmpty = false;
  readonly calls: string[] = [];
  settle: { resolve: (items: readonly string[]) => void; reject: (error: Error) => void } | null = null;
  readonly load = (query: string): Promise<readonly string[]> | Observable<readonly string[]> => {
    this.calls.push(query);
    if (this.completeEmpty) return EMPTY;
    return new Promise((resolve, reject) => (this.settle = { resolve, reject }));
  };
}

describe('WrSelect while a failed load is retried', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<DeferredLoaderHost>>;

  const field = (): HTMLInputElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-select__search-input')!;
  const panel = (selector: string): HTMLElement | null => document.querySelector<HTMLElement>(selector);
  const turn = async (): Promise<void> => {
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    fixture.detectChanges();
  };

  const failFirstLoad = async (custom: boolean, retryable = true): Promise<void> => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(DeferredLoaderHost);
    fixture.componentInstance.custom.set(custom);
    fixture.componentInstance.retryable.set(retryable);
    fixture.detectChanges();
    field().click();
    fixture.detectChanges();
    field().value = 'ber';
    field().dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    await turn();
    fixture.componentInstance.settle!.reject(new Error('offline'));
    await turn();
  };

  afterEach(() => fixture.destroy());

  it('keeps the error row up with a loader on the button, in place of the loading row', async () => {
    await failFirstLoad(false);
    panel('.wr-select-panel__retry')!.click();
    await turn();

    const button = panel('.wr-select-panel__retry')!;
    expect(button.classList).toContain('wr-btn--loading');
    expect(button.querySelector('wr-spinner')).not.toBeNull();
    expect(panel('.wr-select-panel__loading')).toBeNull();

    // One retry at a time.
    button.click();
    await turn();
    expect(fixture.componentInstance.calls).toEqual(['ber', 'ber']);

    fixture.componentInstance.settle!.resolve(['Berlin']);
    await turn();
    expect(panel('.wr-select-panel__error')).toBeNull();
  });

  it('draws a wrSelectLoadError template with the error, the query, retry and retrying', async () => {
    await failFirstLoad(true);

    expect(panel('.custom-message')!.textContent.trim()).toBe('ber: offline');
    expect(panel('.wr-select-panel__retry')).toBeNull();
    // Enter still reaches the row, whatever it draws.
    expect(field().getAttribute('aria-activedescendant')).toBe(panel('.wr-select-panel__error')!.id);

    panel('.custom-retry')!.click();
    await turn();
    expect(panel('.custom-retry')!.textContent.trim()).toBe('Retrying');
    expect(fixture.componentInstance.calls).toEqual(['ber', 'ber']);

    fixture.componentInstance.settle!.reject(new Error('still offline'));
    await turn();
    expect(panel('.custom-message')!.textContent.trim()).toBe('ber: still offline');
    expect(panel('.custom-retry')!.textContent.trim()).toBe('Retry');
  });

  it('tells a custom template that no retry is on offer without retryable', async () => {
    await failFirstLoad(true, false);

    expect(panel('.custom-message')!.textContent.trim()).toBe('ber: offline');
    expect(panel('.custom-retry')).toBeNull();
  });

  // Typing during a retry takes the error row down, so the loading row carries on.
  it('shows the loading row when the query moves on during a retry', async () => {
    await failFirstLoad(false);
    panel('.wr-select-panel__retry')!.click();
    await turn();

    field().value = 'berl';
    field().dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    expect(panel('.wr-select-panel__error')).toBeNull();
    expect(panel('.wr-select-panel__loading')).not.toBeNull();
  });

  it('shows "no results" when a retry completes with nothing', async () => {
    await failFirstLoad(false);
    fixture.componentInstance.completeEmpty = true;
    panel('.wr-select-panel__retry')!.click();
    await turn();

    expect(panel('.wr-select-panel__error')).toBeNull();
    expect(panel('.wr-select-panel__empty')).not.toBeNull();
  });
});

/**
 * The × is a `tabindex="-1"` span with no roving owner, so the
 * `keydown.enter` / `keydown.space` handlers it used to carry could never fire:
 * no key event originates on an element nothing can focus. Dropping them left
 * the searchable single with its clear reachable by pointer alone — every other
 * mode already had Backspace — and a function offered by mouse only is a
 * keyboard failure, not a missing convenience. So Backspace on the empty field
 * IS the clear control here, gated the same way the × is.
 */
describe('WrSelect clearing a search selection from the keyboard', () => {
  const build = <T>(host: Type<T>): ReturnType<typeof TestBed.createComponent<T>> => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(host);
    fixture.detectChanges();
    return fixture;
  };

  const fieldOf = (fixture: ReturnType<typeof TestBed.createComponent<unknown>>): HTMLInputElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-select__search-input')!;

  /**
   * Focus first, always: a keydown reaches this field only when it has one, and
   * focus is what empties a `minChars: 0` field — the panel opens and the
   * display swaps from the selected label to the live (empty) query. Skipping it
   * would test Backspace against text that is not on screen.
   */
  const backspace = (fixture: ReturnType<typeof TestBed.createComponent<unknown>>): KeyboardEvent => {
    fieldOf(fixture).focus();
    fixture.detectChanges();
    const event = new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true });
    fieldOf(fixture).dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };

  afterEach(() => TestBed.resetTestingModule());

  it('drops the selection on Backspace in the empty field', () => {
    const fixture = build(ClearableSearchHost);
    fixture.componentInstance.size.set('md');
    fixture.detectChanges();
    // The × is on screen, which is the state whose keyboard twin this is.
    expect((fixture.nativeElement as HTMLElement).querySelector('.wr-select__clear')).not.toBeNull();

    backspace(fixture);

    expect(fixture.componentInstance.size()).toBeNull();
  });

  it('leaves it alone when the field still shows text to delete', () => {
    // Under `[minChars]` a collapsed field paints the selected label while the
    // query is still `''`, and backspacing over that text starts a query. Asking
    // `searchQuery() === ''` instead of asking the FIELD would throw the
    // selection away mid-edit.
    const fixture = build(ClearableMinCharsHost);
    fixture.componentInstance.size.set('md');
    fixture.detectChanges();

    backspace(fixture);
    expect(fieldOf(fixture).value).toBe('Medium');

    expect(fixture.componentInstance.size()).toBe('md');
  });

  it('does nothing when the consumer turned the clear control off', () => {
    // `clearable` IS the clear control; a keyboard twin of a button the author
    // refused would be a second way to do what they said should not be offered.
    const fixture = build(UnclearableSearchHost);
    fixture.componentInstance.size.set('md');
    fixture.detectChanges();

    const event = backspace(fixture);

    expect(fixture.componentInstance.size()).toBe('md');
    expect(event.defaultPrevented).toBe(false);
  });
});

describe('WrSelect in tag mode', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<TagHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const field = (): HTMLInputElement => root().querySelector<HTMLInputElement>('input')!;
  const chips = (): string[] =>
    [...root().querySelectorAll<HTMLElement>('.wr-select__chip-label')].map(c => c.textContent.trim());
  const tags = (): unknown => fixture.componentInstance.tags();

  const enter = (text: string): void => {
    field().value = text;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(TagHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('commits free text as a tag on Enter', () => {
    enter('angular');

    expect(tags()).toEqual(['angular']);
    expect(chips()).toEqual(['angular']);
  });

  it('clears the field after committing, ready for the next one', () => {
    enter('angular');

    // Left behind, the text is committed again on the next Enter.
    expect(field().value).toBe('');
  });

  it('collects several tags in order', () => {
    enter('angular');
    enter('signals');

    expect(tags()).toEqual(['angular', 'signals']);
  });

  it('ignores an empty commit', () => {
    enter('   ');

    expect(tags()).toEqual([]);
  });

  it('removes a tag from its chip', () => {
    enter('angular');
    enter('signals');

    root().querySelector<HTMLElement>('.wr-select__chip-remove')!.click();
    fixture.detectChanges();

    expect(tags()).toEqual(['signals']);
  });

  it('renders chips for tags written from outside', () => {
    fixture.componentInstance.tags.set(['a', 'b']);
    fixture.detectChanges();

    expect(chips()).toEqual(['a', 'b']);
  });

  it('carries the tag modifier class', () => {
    expect(root().querySelector('wr-select')!.className).toContain('wr-select--tag');
  });
});

/**
 * Pasting into a tag field splits on the `separators`, and the splitter is a
 * regex CHARACTER CLASS built from them — so every separator has to survive
 * being dropped into one. `-` is the character that does not: unescaped it
 * opens a range, which either throws (and the paste is lost, because
 * `preventDefault()` has already run) or silently matches everything between
 * two neighbours. The keydown half has always handled `-` correctly, so the
 * two halves of the same input disagreed.
 */
describe('WrSelect tag paste splitting', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<TagSeparatorsHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const field = (): HTMLInputElement => root().querySelector<HTMLInputElement>('input')!;
  const tags = (): unknown => fixture.componentInstance.tags();

  /** A paste carrying `text`. jsdom has no clipboard, so the payload is stubbed on. */
  const paste = (text: string): Event => {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.assign(event, { clipboardData: { getData: (): string => text } });
    field().dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(TagSeparatorsHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('splits on the default comma', () => {
    paste('angular,signals,zoneless');

    expect(tags()).toEqual(['angular', 'signals', 'zoneless']);
  });

  it('splits on a newline regardless of the separators', () => {
    paste('one\ntwo');

    expect(tags()).toEqual(['one', 'two']);
  });

  it('splits on a hyphen listed after another separator', () => {
    // `[',', '-']` used to compile to `/[,-\n]+/` — "Range out of order",
    // a SyntaxError thrown past `preventDefault()`, so nothing was added at all.
    fixture.componentInstance.separators.set(['Enter', ',', '-']);
    fixture.detectChanges();

    paste('alpha,beta-gamma');

    expect(tags()).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('does not let a hyphen between two separators become a range', () => {
    // `[',', '-', ';']` compiled without complaint to a `,`–`;` range, which
    // covers every digit: `2024-01-02` came out as nothing at all.
    fixture.componentInstance.separators.set(['Enter', ',', '-', ';']);
    fixture.detectChanges();

    paste('2024-01-02;next');

    expect(tags()).toEqual(['2024', '01', '02', 'next']);
  });

  it('treats a regex metacharacter as the literal it is documented to be', () => {
    fixture.componentInstance.separators.set(['Enter', '.', '|']);
    fixture.detectChanges();

    paste('a.b|c');

    expect(tags()).toEqual(['a', 'b', 'c']);
  });

  /** What an Android keyboard sends: text in the field, and no key it can be told by. */
  const insert = (text: string): void => {
    field().value = text;
    field().dispatchEvent(new InputEvent('input', { bubbles: true }));
    fixture.detectChanges();
  };

  it('splits on a separator that arrives only in the text, keeping the rest as the draft', () => {
    insert('red');
    insert('red,');
    expect(tags()).toEqual(['red']);
    expect(field().value).toBe('');

    insert('blue, green');
    expect(tags()).toEqual(['red', 'blue']);
    expect(field().value.trim()).toBe('green');
  });

  it('leaves one pasted piece to the browser while there is a draft', () => {
    insert('john.');

    expect(paste('smith').defaultPrevented).toBe(false);
    expect(tags()).toEqual([]);
  });

  it('still takes a pasted list while there is a draft', () => {
    insert('john.');

    expect(paste('a,b').defaultPrevented).toBe(true);
    expect(tags()).toEqual(['a', 'b']);
  });
});

/**
 * `maxItems` and `allowDuplicates` are the two inputs that change what a chip
 * MEANS, and both used to break the way out of a selection rather than the way
 * in: a full field could not be emptied, and one of two identical chips could
 * not be removed on its own.
 */
describe('WrSelect in tag mode with a cap and duplicates', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<TagLimitsHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const field = (): HTMLInputElement => root().querySelector<HTMLInputElement>('input')!;
  const removes = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('.wr-select__chip-remove')];
  const tags = (): unknown => fixture.componentInstance.tags();

  const enter = (text: string): void => {
    field().value = text;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  const backspace = (): void => {
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(TagLimitsHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  describe('at capacity', () => {
    beforeEach(() => {
      fixture.componentInstance.maxItems.set(2);
      fixture.detectChanges();
      enter('one');
      enter('two');
    });

    /**
     * Asserted through focus rather than by dispatching Backspace: jsdom runs an
     * Angular keydown listener on a DISABLED input too, so a "Backspace still
     * removes a chip" assertion passes on the broken component and proves
     * nothing.
     */
    it('keeps its only tab stop reachable, so the keyboard can get back under the cap', () => {
      field().focus();

      // Chip × and clear-all are `tabindex="-1"` spans, so disabling this input
      // left the whole control with nothing focusable in it at all.
      expect(field().disabled).toBe(false);
      expect(document.activeElement).toBe(field());
      // Read-only instead: still focusable, still refuses typed text.
      expect(field().readOnly).toBe(true);
    });

    it('removes the last chip on Backspace, dropping back under the cap', () => {
      backspace();

      expect(tags()).toEqual(['one']);
      expect(field().readOnly).toBe(false);
    });

    // The cap was never enforced by `disabled` — `tryAddTag` refuses on its own,
    // which is why dropping the disable costs nothing.
    it('still refuses one more tag while full', () => {
      enter('three');

      expect(tags()).toEqual(['one', 'two']);
    });
  });

  describe('with duplicates allowed', () => {
    beforeEach(() => {
      fixture.componentInstance.allowDuplicates.set(true);
      fixture.detectChanges();
    });

    it('removes only the chip whose × was clicked', () => {
      enter('red');
      enter('red');
      enter('blue');
      expect(tags()).toEqual(['red', 'red', 'blue']);

      removes()[0].click();
      fixture.detectChanges();

      // Removal by value deleted every copy at once, so one click emptied the
      // pair the input had just been told to allow.
      expect(tags()).toEqual(['red', 'blue']);
    });

    it('drops one duplicate per Backspace, not the pair', () => {
      enter('red');
      enter('red');

      backspace();

      expect(tags()).toEqual(['red']);
    });
  });
});

describe('WrSelect with a minimum query length', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<MinCharsHost>>;

  const field = (): HTMLInputElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-select__search-input')!;
  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="listbox"]');
  const type = (text: string): void => {
    field().value = text;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(MinCharsHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('keeps the panel shut on focus alone', () => {
    // The input is documented as the "minimum query length before the panel
    // opens", and nothing gated the open — so focusing popped an empty bordered
    // box, with the "no results" row gated on the same threshold and therefore
    // absent to explain it.
    field().dispatchEvent(new Event('focus'));
    fixture.detectChanges();

    expect(panel()).toBeNull();
  });

  it('keeps it shut until the query is long enough', () => {
    type('sm');
    expect(panel()).toBeNull();

    type('sma');
    expect(panel()).not.toBeNull();
  });

  it('closes again when the query drops back under the threshold', () => {
    type('sma');
    expect(panel()).not.toBeNull();

    type('sm');
    expect(panel()).toBeNull();
  });

  /**
   * Closing is not forgetting.
   *
   * The panel-close effect reset the query for any searchable select, and
   * `searchDisplay` falls back to the selected label the moment `open()` is
   * false — so backspacing from "sma" to "sm" closed the panel and wiped the
   * field in the same tick. The user was mid-word.
   */
  it('keeps what the user typed when the panel closes under the threshold', async () => {
    field().dispatchEvent(new Event('focus'));
    type('sma');
    type('sm');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(panel()).toBeNull();
    expect(field().value, 'the query was erased while the user was still typing').toBe('sm');

    // And typing on re-opens with the whole query, not a fragment.
    type('sma');
    expect(panel()).not.toBeNull();
  });

  it('does forget it once the field is left', async () => {
    field().dispatchEvent(new Event('focus'));
    type('sm');
    field().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(field().value).toBe('');
  });
});

describe('WrSelect with both dynamic and projected options', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<MixedHost>>;

  const field = (): HTMLInputElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-select__search-input')!;
  const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
  const activeLabel = (): string | null => {
    const id = field().getAttribute('aria-activedescendant');
    return id ? (document.getElementById(id)?.textContent?.trim() ?? null) : null;
  };
  const press = (key: string): void => {
    field().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(MixedHost);
    fixture.detectChanges();
    field().dispatchEvent(new Event('focus'));
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders the dynamic options above the projected ones', () => {
    expect(rows().map(r => r.textContent.trim())).toEqual(['Dyn One', 'Dyn Two', 'Projected A', 'Projected B']);
  });

  it('starts the cursor on the first row on screen', () => {
    // The cursor walks the registry, and registration is CREATION order —
    // projected children are created before the panel's own rows, so opening
    // used to highlight the THIRD row and ArrowDown went to the last.
    expect(activeLabel()).toBe('Dyn One');
  });

  it('moves the cursor in the order the rows appear', () => {
    press('ArrowDown');
    expect(activeLabel()).toBe('Dyn Two');

    press('ArrowDown');
    expect(activeLabel()).toBe('Projected A');

    press('ArrowUp');
    expect(activeLabel()).toBe('Dyn Two');
  });

  /**
   * `firstEnabled()` RETURNS an index, and every reader resolves it against DOM
   * order — so scanning creation order handed back a position in the other
   * list. After a query that leaves the projected rows the only matches, the
   * cursor landed on a row that had been filtered out of view, and Enter
   * committed nothing.
   */
  it('re-seeds the cursor onto a row that is still on screen after a query', () => {
    field().value = 'Projected';
    field().dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    const visible = rows()
      .filter(r => !r.classList.contains('wr-option--hidden'))
      .map(r => r.textContent.trim());
    expect(visible).toEqual(['Projected A', 'Projected B']);
    expect(activeLabel(), 'the cursor sat on a filtered-out row').toBe('Projected A');

    press('Enter');
    expect(fixture.componentInstance.size()).toBe('a');
  });
});

/**
 * The panel lives in the overlay and builds its size modifier SEPARATELY from the
 * trigger's host class, so both are asserted — a size read in only one of the two
 * places is exactly the half-sized state this pins down.
 */
describe('WrSelect size and shape', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<ShapeHost>>;

  const mount = (): HTMLElement => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ShapeHost);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-select')!;
  };

  /** Open the panel and hand back its root — it renders into the overlay container. */
  const panel = (): HTMLElement => {
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.wr-select__trigger')!.click();
    fixture.detectChanges();
    return document.querySelector<HTMLElement>('.wr-select-panel')!;
  };

  afterEach(() => fixture.destroy());

  it('renders the md default on trigger and panel with no modifier class', () => {
    const host = mount();

    expect(host.className).toBe('wr-select');
    expect([...panel().classList]).toEqual(['wr-select-panel']);
  });

  it('carries a bound size on both the trigger and the overlay panel', () => {
    const host = mount();
    fixture.componentInstance.size.set('lg');
    fixture.detectChanges();

    expect(host.classList.contains('wr-select--lg')).toBe(true);
    expect(panel().classList.contains('wr-select-panel--lg')).toBe(true);
  });

  it('rounds the trigger when bound, and squares it again for `false`', () => {
    const host = mount();
    fixture.componentInstance.rounded.set(true);
    fixture.detectChanges();
    expect(host.classList.contains('wr-select--rounded')).toBe(true);

    fixture.componentInstance.rounded.set(false);
    fixture.detectChanges();
    expect(host.classList.contains('wr-select--rounded')).toBe(false);
  });
});

describe('WrSelect rounded attribute', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<RoundedAttrHost>>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(RoundedAttrHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('still reads a bare `rounded` as true', () => {
    const host = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-select')!;

    expect(host.classList.contains('wr-select--rounded')).toBe(true);
  });
});

/**
 * A `<wr-form-field>` renders its `<label for>` before it can see what was
 * projected into it, so the id has to be adopted from the other side. The select
 * never did, and the failure is the quiet kind: the field looks exactly as it
 * always did, `for` names an element that is nowhere in the document, clicking
 * the label does nothing, and the error copy the field renders is announced to
 * nobody.
 *
 * Every case here resolves the id through the DOCUMENT rather than reading the
 * attribute — an id that merely exists on some element is what the bug already
 * looked like. And the select has three trigger shapes, only one of which
 * renders at a time, so all three are checked: a `for` is only useful if it
 * lands on a labelable element, and all three tab stops are one.
 */
@Component({
  imports: [FormField, WrFormField, WrSelect, WrOption],
  template: `
    <wr-form-field label="Country">
      <wr-select [formField]="profile.country">
        <wr-option value="kz">Kazakhstan</wr-option>
      </wr-select>
    </wr-form-field>
  `,
})
class FieldHost {
  private readonly model = signal({ country: '' });
  readonly profile = form(this.model, path => {
    required(path.country, { message: 'Choose a country.' });
  });
}

@Component({
  imports: [WrFormField, WrSelect, WrOption],
  template: `
    <wr-form-field label="Country">
      <wr-select mode="search">
        <wr-option value="kz">Kazakhstan</wr-option>
      </wr-select>
    </wr-form-field>
  `,
})
class SearchFieldHost {}

@Component({
  imports: [WrFormField, WrSelect],
  template: `<wr-form-field label="Tags"><wr-select mode="tag" /></wr-form-field>`,
})
class TagFieldHost {}

@Component({
  imports: [WrFormField, WrSelect, WrOption],
  template: `
    <wr-form-field label="Country" hint="Where the invoice is issued">
      <wr-select><wr-option value="kz">Kazakhstan</wr-option></wr-select>
    </wr-form-field>
  `,
})
class HintedFieldHost {}

describe('WrSelect inside a form field', () => {
  afterEach(() => TestBed.resetTestingModule());

  const build = (component: Type<unknown>): ReturnType<typeof TestBed.createComponent> => {
    const fixture = TestBed.createComponent(component);
    fixture.detectChanges();
    return fixture;
  };

  const labelTarget = (root: HTMLElement): Element | null => {
    const label = root.querySelector<HTMLLabelElement>('label')!;
    expect(label.htmlFor).not.toBe('');
    return root.querySelector(`#${CSS.escape(label.htmlFor)}`);
  };

  it('answers to the id the label points at, on the trigger button', () => {
    const root = build(FieldHost).nativeElement as HTMLElement;
    const target = labelTarget(root);

    expect(target).toBe(root.querySelector('.wr-select__trigger'));
    // Labelable, so `for` actually names it — `<wr-select>` itself is not.
    expect((target as HTMLElement).tagName).toBe('BUTTON');
  });

  it('puts it on the search input in search mode', () => {
    const root = build(SearchFieldHost).nativeElement as HTMLElement;

    expect(labelTarget(root)).toBe(root.querySelector('.wr-select__search-input'));
  });

  it('puts it on the tag input in tag mode', () => {
    const root = build(TagFieldHost).nativeElement as HTMLElement;

    expect(labelTarget(root)).toBe(root.querySelector('.wr-select__tag-input'));
  });

  it('carries no describedby or invalid flag while the field has nothing to say', () => {
    // An `aria-describedby` pointing at nothing is invalid, and announcing
    // "invalid" with no message is worse than staying quiet.
    const trigger = (build(FieldHost).nativeElement as HTMLElement).querySelector('.wr-select__trigger')!;

    expect(trigger.hasAttribute('aria-describedby')).toBe(false);
    expect(trigger.hasAttribute('aria-invalid')).toBe(false);
  });

  it('points the trigger at the message once the field is showing one', () => {
    const fixture = build(FieldHost);
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector<HTMLElement>('.wr-select__trigger')!;

    // Blur is what marks the control touched, which is the gate the error block
    // sits behind — the same way a user opens it.
    trigger.dispatchEvent(new Event('blur', { bubbles: true }));
    fixture.detectChanges();

    const describedBy = trigger.getAttribute('aria-describedby');
    expect(describedBy).not.toBeNull();
    expect(trigger.getAttribute('aria-invalid')).toBe('true');

    const errors = root.querySelector(`#${CSS.escape(describedBy!)}`);
    expect(errors).not.toBeNull();
    expect(errors!.textContent?.trim()).not.toBe('');
  });

  it('lets the field’s label name the trigger, over its own generic default', () => {
    // This used to go the other way, on the reasoning that the field "cannot
    // promise a name". It can — `WrFormFieldContext.labelId` is `null` exactly
    // when no label is rendered — so the trade this feared never arises: with
    // no field label the generic `select.label` still answers. What it cost
    // was every labelled select announcing "Select", or its placeholder, while
    // the visible label reached nobody. WCAG 2.5.3, and invisible to axe: the
    // control HAS a name, and a plausible one.
    const host = build(FieldHost).nativeElement as HTMLElement;
    const trigger = host.querySelector('.wr-select__trigger')!;

    expect(trigger.hasAttribute('aria-label')).toBe(false);

    const by = trigger.getAttribute('aria-labelledby');
    expect(by).not.toBeNull();
    expect(host.querySelector(`#${CSS.escape(by!)}`)?.textContent?.trim()).toBe(
      host.querySelector('label')?.textContent?.trim()
    );
  });

  it('is described by the field’s hint, without reporting itself invalid', () => {
    // The hint used to carry no id at all, so `aria-describedby` could only ever
    // name the error block and the sentence explaining the field reached a
    // screen-reader user through no path whatsoever. It is a separate signal
    // from the invalid flag on purpose: keyed on "is anything describing me",
    // every hinted field would announce itself as being in error.
    const root = build(HintedFieldHost).nativeElement as HTMLElement;
    const trigger = root.querySelector<HTMLElement>('.wr-select__trigger')!;
    const describedBy = trigger.getAttribute('aria-describedby');

    expect(describedBy).not.toBeNull();
    expect(root.querySelector(`#${CSS.escape(describedBy!)}`)!.textContent?.trim()).toBe('Where the invoice is issued');
    expect(trigger.hasAttribute('aria-invalid')).toBe(false);
  });

  it('stamps no id at all on a select standing on its own', () => {
    // The field is what supplies the id; a bare select inventing one would put a
    // document-global name on a trigger nothing points at.
    const root = build(Host).nativeElement as HTMLElement;

    expect(root.querySelector('.wr-select__trigger')!.getAttribute('id')).toBeNull();
  });
});

/**
 * `virtualScroll` is documented to stand down whenever static `<wr-option>`
 * children are projected — the windowed path renders plain rows that carry none
 * of an option's DOM-derived label or selection. Signal `contentChildren()`
 * defaults to `descendants: false`, so options wrapped in a `<wr-option-group>`
 * — the shape the docs page itself demonstrates — were invisible to that guard:
 * the select saw no projected options, virtualized an empty data array, and the
 * group's rows rendered beside a window that owned the keyboard.
 */
describe('WrSelect with virtualScroll over grouped projected options', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<GroupedVirtualHost>>;

  const field = (): HTMLInputElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-select__search-input')!;
  const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
  const activeLabel = (): string | null => {
    const id = field().getAttribute('aria-activedescendant');
    return id ? (document.getElementById(id)?.textContent?.trim() ?? null) : null;
  };
  const press = (key: string): void => {
    field().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(GroupedVirtualHost);
    fixture.detectChanges();
    field().dispatchEvent(new Event('focus'));
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders the group full, with no virtual window beside it', () => {
    expect(rows().map(r => r.textContent.trim())).toEqual(['Small', 'Medium']);
    expect(document.querySelector('.wr-select-panel__vlist')).toBeNull();
  });

  it('keeps the keyboard on the grouped rows', () => {
    expect(activeLabel()).toBe('Small');

    press('ArrowDown');
    expect(activeLabel()).toBe('Medium');

    press('Enter');
    expect(fixture.componentInstance.size()).toBe('md');
  });
});

/**
 * The overflow chip is a STRING, and it was the only one in this component that
 * never reached the catalog: printed as a bare `+{{ extra }} more`, it stayed
 * English in a fully Russian app — next to a `wr-event-calendar` cell rendering
 * "ещё 3" from the same sentence, through `eventCalendar.more`. It is emitted
 * twice (the chip trigger and the multi button trigger), so both are checked.
 */
describe('WrSelect overflow chip', () => {
  afterEach(() => TestBed.resetTestingModule());

  const chip = (fixture: { nativeElement: unknown }): string =>
    (fixture.nativeElement as HTMLElement).querySelector('.wr-select__chip--more')!.textContent.trim();

  const mountRu = async <T>(host: Type<T>): Promise<ReturnType<typeof TestBed.createComponent<T>>> => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
        provideWrI18nStaticLoader({ ru: wrRu }),
      ],
    });
    const fixture = TestBed.createComponent(host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  };

  it('keeps its English wording when no catalog is configured', () => {
    const fixture = TestBed.createComponent(OverflowMultiHost);
    fixture.detectChanges();

    expect(chip(fixture)).toBe('+2 more');
  });

  it('translates on the multi trigger', async () => {
    const fixture = await mountRu(OverflowMultiHost);

    expect(/\p{Script=Cyrillic}/u.test(chip(fixture)), `"${chip(fixture)}" is still English`).toBe(true);
    expect(chip(fixture)).toContain('2');
  });

  it('translates on the chip trigger too', async () => {
    const fixture = await mountRu(OverflowTagHost);

    expect(/\p{Script=Cyrillic}/u.test(chip(fixture)), `"${chip(fixture)}" is still English`).toBe(true);
    expect(chip(fixture)).toContain('2');
  });
});

/**
 * The trigger label is PROJECTED CONTENT, so nothing about it is a signal: an
 * `<wr-option>` renders whatever its host template put inside it, and the parent
 * reads that back off the DOM. Read once and cached, that is wrong the moment
 * the text changes under it — which is the ordinary case, not an edge one,
 * because `WrI18n` writes every loader-backed catalog a microtask AFTER the
 * first change-detection pass. The options repaint; a cached trigger does not.
 */
describe('WrSelect trigger label vs. option text that changes', () => {
  afterEach(() => TestBed.resetTestingModule());

  const triggerLabel = (fixture: { nativeElement: unknown }): string =>
    (fixture.nativeElement as HTMLElement).querySelector('.wr-select__value')!.textContent.trim();

  it('re-reads the selected option label when the option re-renders', async () => {
    const fixture = TestBed.createComponent(RelabelHost);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(triggerLabel(fixture)).toBe('Small');

    fixture.componentInstance.text.set('Klein');
    fixture.detectChanges();
    // The option reads its own projected text back off the DOM through a
    // `MutationObserver`, so the label lands a microtask after the render that
    // moved it — one more pass, not a second render cycle in the app.
    await fixture.whenStable();
    fixture.detectChanges();

    expect(triggerLabel(fixture)).toBe('Klein');
  });

  it('re-reads it in multi mode too, where the label rides a chip', async () => {
    const fixture = TestBed.createComponent(RelabelMultiHost);
    fixture.detectChanges();
    await fixture.whenStable();

    const chip = (): string =>
      (fixture.nativeElement as HTMLElement).querySelector('.wr-select__chip')!.textContent.trim();
    expect(chip()).toContain('Small');

    fixture.componentInstance.text.set('Klein');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(chip()).toContain('Klein');
  });

  it('follows a catalog that lands after the first pass, the way pagination’s size changer does', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
        provideWrI18nStaticLoader({ ru: wrRu }),
      ],
    });
    const fixture = TestBed.createComponent(CatalogLabelHost);
    fixture.detectChanges();
    // Two rounds, and the second is the point rather than an accident of the
    // runner. The first settles the catalog — `WrI18n` resolves every loader
    // from a promise, so the option repaints one pass after mounting. The
    // observer that notices the option's text moved then delivers on the
    // microtask after THAT pass. Both are asynchronous in a real app too; what
    // is being asserted is that the trigger ends up on the same string as the
    // option, not how many frames it took.
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = triggerLabel(fixture);
    expect(/\p{Script=Cyrillic}/u.test(text), `trigger is still "${text}"`).toBe(true);
  });
});

/**
 * A long, NON-virtual panel scrolls its keyboard cursor into view.
 *
 * The virtual panel always did, through index maths against a measured row
 * height; the projected panel kept the ARIA and lost the scrolling, and the two
 * halves fail in a way that looks like success. `aria-activedescendant` moves
 * correctly, `wr-option--active` lands on the right row, the announcement is
 * right — and the panel stays at `scrollTop` 0 with the cursor hundreds of
 * pixels below the fold, so a sighted keyboard user drives an invisible cursor
 * and Enter commits a row they never saw. Nothing else can move this panel: the
 * rows never take DOM focus, which is the whole point of an
 * `aria-activedescendant` listbox, so the browser never scrolls on anyone's
 * behalf.
 *
 * ⚠️ Geometry is STUBBED, and it has to be. jsdom lays nothing out — every rect
 * is 0×0 and every `clientHeight` is 0 — so on the real DOM the maths resolves
 * to "already in view" for every row and would pass just as happily on the
 * broken component. The stub is a uniform 20px row inside a 100px viewport,
 * installed on `HTMLElement.prototype` so it survives the panel being disposed
 * and rebuilt on each open. Row tops track the panel's live `scrollTop`, which
 * is what makes a second key press compose with the first instead of measuring
 * against a stale frame.
 *
 * What this cannot answer is whether the rows are 20px: real row geometry is
 * read rather than assumed precisely because a projected `<wr-option>` with a
 * description or a wrapped label is not the height of its neighbour.
 */
@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select ariaLabel="Row" [(value)]="row">
      @for (n of rows; track n) {
        <wr-option [value]="n">Row {{ n }}</wr-option>
      }
    </wr-select>
  `,
})
class LongHost {
  readonly rows = Array.from({ length: 30 }, (_, i) => i);
  readonly row = signal<unknown>(null);
}

describe('WrSelect panel scrolling', () => {
  const ROW = 20;
  const VIEWPORT = 100;

  let fixture: ReturnType<typeof TestBed.createComponent<LongHost>>;

  const rect = (top: number, height: number): DOMRect => ({
    top,
    height,
    bottom: top + height,
    left: 0,
    right: 0,
    width: 0,
    x: 0,
    y: top,
    toJSON: () => ({}),
  });

  const saved = {
    rect: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'getBoundingClientRect'),
    clientHeight: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight'),
  };

  const panel = (): HTMLElement => document.querySelector<HTMLElement>('.wr-select-panel')!;
  const trigger = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-select__trigger')!;
  /** The keyboard path, which is the one that seeds a cursor at all — a click
   * deliberately leaves the list cursor-less until a key is pressed. */
  const openPanel = (): void => {
    key('ArrowDown');
  };
  const key = (name: string, times = 1): void => {
    for (let i = 0; i < times; i++) {
      trigger().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    }
    fixture.detectChanges();
  };
  /** Index the cursor is on, read the way a screen reader reads it. */
  const activeRow = (): number => {
    const id = trigger().getAttribute('aria-activedescendant');
    const rows = [...panel().querySelectorAll<HTMLElement>('[role="option"]')];
    return rows.findIndex(row => row.id === id);
  };

  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
      configurable: true,
      writable: true,
      value(this: HTMLElement): DOMRect {
        const open = document.querySelector<HTMLElement>('.wr-select-panel');
        if (!open) return rect(0, 0);
        if (this === open) return rect(0, VIEWPORT);
        const rows = [...open.querySelectorAll<HTMLElement>('[role="option"]')];
        const index = rows.indexOf(this);
        return index >= 0 ? rect(index * ROW - open.scrollTop, ROW) : rect(0, 0);
      },
    });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get(this: HTMLElement): number {
        return this.classList.contains('wr-select-panel') ? VIEWPORT : 0;
      },
    });

    fixture = TestBed.createComponent(LongHost);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    for (const [key, descriptor] of [
      ['getBoundingClientRect', saved.rect],
      ['clientHeight', saved.clientHeight],
    ] as const) {
      if (descriptor) Object.defineProperty(HTMLElement.prototype, key, descriptor);
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key];
    }
  });

  it('opens at the top when nothing is selected', () => {
    openPanel();
    expect(panel().scrollTop).toBe(0);
    expect(activeRow()).toBe(0);
  });

  it('opens cursor-less, and so unscrolled, for a pointer', () => {
    // The existing contract, pinned because the seed added here sits right
    // beside it: a mouse user gets no cursor until they press a key, so there is
    // nothing to scroll to and the panel must not jump on its own.
    fixture.componentInstance.row.set(25);
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-activedescendant')).toBeNull();
    expect(panel().scrollTop).toBe(0);
  });

  it('walks the rows in DOM order from the very first open', () => {
    // The cursor order is decided by a `compareDocumentPosition` sort that the
    // template reads on the first change detection — while the projected rows
    // are still inside an un-instantiated `<ng-template>` and therefore not in
    // the document. A UA may answer PRECEDING or FOLLOWING arbitrarily for
    // disconnected nodes, and the result is cached for the life of the select,
    // so trusting it put End on the FIRST row here. Both ends, because a
    // reversed order satisfies neither and passes half of any single check.
    openPanel();
    const rows = [...panel().querySelectorAll<HTMLElement>('[role="option"]')];

    key('End');
    expect(trigger().getAttribute('aria-activedescendant')).toBe(rows.at(-1)!.id);

    key('Home');
    expect(trigger().getAttribute('aria-activedescendant')).toBe(rows[0].id);
  });

  it('brings the last row into view on End', () => {
    openPanel();
    key('End');

    // Bottom-aligned: the last row's bottom edge sits on the viewport's.
    expect(activeRow()).toBe(29);
    expect(panel().scrollTop).toBe(29 * ROW + ROW - VIEWPORT);
  });

  it('comes back to the top on Home', () => {
    openPanel();
    key('End');
    key('Home');

    expect(activeRow()).toBe(0);
    expect(panel().scrollTop).toBe(0);
  });

  it('follows the cursor down one row at a time, and only once it reaches the fold', () => {
    openPanel();

    // Rows 1–4 are already on screen — a panel that jumped on every press would
    // make the list crawl under a still cursor.
    key('ArrowDown', 4);
    expect(activeRow()).toBe(4);
    expect(panel().scrollTop).toBe(0);

    // Row 5 is the first past the fold, and the panel moves exactly far enough.
    key('ArrowDown');
    expect(activeRow()).toBe(5);
    expect(panel().scrollTop).toBe(ROW);
  });

  it('scrolls back up when the cursor walks off the top edge', () => {
    openPanel();
    key('End');
    key('ArrowUp', 25);

    // Top-aligned on the way up, where bottom-aligning would overshoot.
    expect(activeRow()).toBe(4);
    expect(panel().scrollTop).toBe(4 * ROW);
  });

  it('wraps to the top with the cursor, not just with the ARIA', () => {
    openPanel();
    key('End');
    key('ArrowDown');

    expect(activeRow()).toBe(0);
    expect(panel().scrollTop).toBe(0);
  });

  it('opens onto the selected row rather than at the top', () => {
    // The seed half. A select whose value is the 25th row opened showing rows
    // 0–4 and a cursor nobody could see, before any key was pressed at all.
    fixture.componentInstance.row.set(25);
    fixture.detectChanges();
    openPanel();

    expect(activeRow()).toBe(25);
    expect(panel().scrollTop).toBe(25 * ROW + ROW - VIEWPORT);
  });
});

/**
 * `mode="search"` IS the WAI-ARIA combobox: a real `<input role="combobox">`
 * with a listbox popup, and with `freeText` it commits text that matched no
 * option. What it was missing is the attribute that says a suggestion list
 * exists at all — `aria-autocomplete`, which the palette and `wr-mention` both
 * carry and this, the one editable combobox of the three, did not.
 */
describe('WrSelect announces its autocomplete behaviour', () => {
  @Component({
    imports: [WrSelect, WrOption],
    template: `
      <wr-select [mode]="mode()" placeholder="Pick">
        <wr-option value="a">Alpha</wr-option>
      </wr-select>
    `,
  })
  class ModeHost {
    readonly mode = signal<WrSelectMode>('search');
  }

  let fixture: ReturnType<typeof TestBed.createComponent<ModeHost>>;
  const combobox = (): HTMLElement | null =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="combobox"]');

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ModeHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('says a suggestion LIST exists — not `both`, since nothing is written back', () => {
    const el = combobox()!;
    expect(el.tagName).toBe('INPUT');
    expect(el.getAttribute('aria-autocomplete')).toBe('list');
    expect(el.getAttribute('aria-haspopup')).toBe('listbox');
  });

  it('leaves the non-editable trigger alone — there is no field to complete', () => {
    fixture.componentInstance.mode.set('single');
    fixture.detectChanges();

    const el = combobox()!;
    expect(el.tagName).not.toBe('INPUT');
    expect(el.hasAttribute('aria-autocomplete')).toBe(false);
  });
});

/**
 * Virtual scrolling over a DYNAMIC option array, which is the tier the input
 * documents and the one nothing drove.
 *
 * The block above covers the FALLBACK — `virtualScroll` with grouped projected
 * children renders the group whole and no window at all — so what was untested
 * was every case where the window actually engages. That is a mode, not a
 * branch: rows stop being `<wr-option>` components and become plain
 * `role="option"` elements navigated by `aria-activedescendant`, which is a
 * different keyboard model and a different id scheme from the rest of the
 * component.
 *
 * `rowHeight` is bound rather than measured. jsdom reports every row as 0px
 * tall, so the component's own measurement would fall back to a constant and
 * every number below would be describing that constant instead of the input —
 * a test that passes identically whether or not `rowHeight` is read.
 */
describe('WrSelect virtual scrolling over a dynamic list', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<VirtualHost>>;

  const field = (): HTMLInputElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-select__search-input')!;
  const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
  const labels = (): string[] => rows().map(r => r.textContent.trim());
  const vlist = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-select-panel__vlist');
  const activeLabel = (): string | null => {
    const id = field().getAttribute('aria-activedescendant');
    return id ? (document.getElementById(id)?.textContent?.trim() ?? null) : null;
  };
  const press = (key: string): void => {
    field().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };
  const type = (value: string): void => {
    const input = field();
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };
  /**
   * Scroll the virtual list, the way a wheel or a scrollbar would.
   *
   * Async on purpose, and both waits are load-bearing: the component attaches
   * its `scroll` listener from a `queueMicrotask` once the overlay portal is
   * up, and the handler coalesces through `requestAnimationFrame`. Dispatching
   * synchronously hits an element nothing is listening to, and the window never
   * moves — which reads as "virtualisation is broken" rather than "the test
   * scrolled too early".
   */
  const scrollTo = async (top: number): Promise<void> => {
    await fixture.whenStable();
    const list = vlist()!;
    Object.defineProperty(list, 'scrollTop', { value: top, configurable: true, writable: true });
    list.dispatchEvent(new Event('scroll'));
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    fixture.detectChanges();
  };

  /**
   * jsdom implements no scrolling API on `Element`, and the virtual list calls
   * `scrollTo` on itself to keep the active row in view whenever the window
   * moves — so without this every re-filter throws asynchronously, which vitest
   * reports as an unhandled error rather than a failed assertion. Stubbed the
   * way `setPointerCapture` is in `window.spec.ts`, and restored afterwards so
   * the patch cannot outlive this block.
   */
  // Saved as a DESCRIPTOR rather than as the function: reading a method off a
  // prototype to hold onto is exactly the unbound-method footgun the lint rule
  // is about, and the descriptor restores an absent property correctly too.
  let realScrollTo: PropertyDescriptor | undefined;

  beforeEach(() => {
    realScrollTo = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTo');
    Object.defineProperty(Element.prototype, 'scrollTo', {
      value: (): void => undefined,
      configurable: true,
      writable: true,
    });

    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(VirtualHost);
    fixture.detectChanges();
    field().dispatchEvent(new Event('focus'));
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    if (realScrollTo) Object.defineProperty(Element.prototype, 'scrollTo', realScrollTo);
    else delete (Element.prototype as { scrollTo?: unknown }).scrollTo;
  });

  it('renders a window instead of all five hundred rows', () => {
    expect(vlist()).not.toBeNull();

    // 200px of viewport at 20px a row is ten, plus one for the partial row and
    // two of overscan on each side. The exact figure matters less than the fact
    // that it is a small constant while the list is 500 long.
    const rendered = rows().length;
    expect(rendered).toBeGreaterThan(0);
    expect(rendered).toBeLessThan(20);
    expect(labels()[0]).toBe('City 0');
  });

  it('pads the scroller so the bar reflects the whole list, not the window', () => {
    // Without the spacers the list would be a dozen rows tall and the scrollbar
    // would say the list is a dozen rows long.
    const pads = [...vlist()!.querySelectorAll<HTMLElement>('.wr-select-panel__vspacer')];
    expect(pads.length).toBeGreaterThan(0);

    const padding = pads.reduce((sum, pad) => sum + Number.parseInt(pad.style.height || '0', 10), 0);
    // 500 rows at 20px, spacers plus rendered rows — so the scroll extent is the
    // whole list however small the window is.
    expect(padding + rows().length * 20).toBe(500 * 20);
    // And they are hidden, because a spacer inside a listbox would otherwise be
    // an element the role may not own.
    expect(pads.every(pad => pad.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('moves the window when the list is scrolled', async () => {
    expect(labels()).toContain('City 0');

    await scrollTo(100 * 20);

    expect(labels()).not.toContain('City 0');
    expect(labels()).toContain('City 100');
  });

  it('names the active row through aria-activedescendant, not focus', () => {
    // Virtual rows are recycled elements, so they are never focused — the input
    // keeps focus and points at one by id.
    expect(activeLabel()).toBe('City 0');

    press('ArrowDown');
    expect(activeLabel()).toBe('City 1');

    press('ArrowUp');
    expect(activeLabel()).toBe('City 0');
    expect(document.activeElement).not.toBe(rows()[0]);
  });

  it('never points at a row that has been recycled out of the window', async () => {
    // The failure this prevents is an `aria-activedescendant` dangling at an id
    // no element carries any more, which a screen reader reads as nothing.
    await scrollTo(200 * 20);

    const id = field().getAttribute('aria-activedescendant');
    if (id !== null) expect(document.getElementById(id)).not.toBeNull();
  });

  it('commits the value of the row the keyboard is on', () => {
    press('ArrowDown');
    press('ArrowDown');
    press('Enter');

    expect(fixture.componentInstance.city()).toBe('City 2');
  });

  it('filters the dynamic list on the query, and re-windows on what is left', () => {
    type('City 49');

    // 'City 49' matches 'City 49' and 'City 490'…'City 499' — eleven, which is
    // fewer than a window, so everything left is rendered.
    expect(labels()).toEqual([
      'City 49',
      'City 490',
      'City 491',
      'City 492',
      'City 493',
      'City 494',
      'City 495',
      'City 496',
      'City 497',
      'City 498',
      'City 499',
    ]);
  });

  it('shows the no-results copy when the filter empties the list', () => {
    type('nothing matches this');

    // The virtual container stays mounted with nothing in it — the window is a
    // slice of an empty list, not a torn-down list.
    expect(vlist()!.querySelectorAll('[role="option"]')).toHaveLength(0);
    // The empty state IS a `role="option"` — disabled and unselectable — rather
    // than bare text, because a listbox may not own a role-less element.
    const empty = document.querySelector<HTMLElement>('.wr-select-panel__empty')!;
    expect(empty.textContent.trim()).toBe('No results');
    expect(empty.getAttribute('aria-disabled')).toBe('true');
    expect(rows()).toEqual([empty]);
  });

  it('takes a CSS length for the viewport, not only a number', () => {
    fixture.componentInstance.viewportHeight.set('20rem');
    fixture.detectChanges();

    // Written straight through as a length; a bare number would have gained px.
    expect(vlist()!.style.maxHeight).toBe('20rem');
  });

  it('turns a bare numeric string into px', () => {
    fixture.componentInstance.viewportHeight.set('320');
    fixture.detectChanges();

    expect(vlist()!.style.maxHeight).toBe('320px');
  });

  it('renders more rows when the overscan is widened', () => {
    const tight = rows().length;

    fixture.componentInstance.overscan.set(20);
    fixture.detectChanges();

    expect(rows().length).toBeGreaterThan(tight);
  });

  it('falls back to rendering everything when the list is short', () => {
    fixture.componentInstance.cities.set(['Alpha', 'Beta']);
    fixture.detectChanges();

    expect(labels()).toEqual(['Alpha', 'Beta']);
  });
});

/**
 * `freeText`, which is the input that makes this component an autocomplete
 * rather than a select with a filter box — and which nothing drove.
 *
 * It matters beyond its own behaviour: `/start/comparison` argues against
 * shipping a separate combobox on exactly this ground, that `wr-select`
 * "commits a query that matched no option as the value — which is
 * autocomplete". An untested claim on that page is the one place a wrong claim
 * costs the most.
 *
 * The interesting half is what it must NOT do. Enter with a row highlighted
 * still picks that row; free text is the fallback for a query that matched
 * nothing, not a replacement for selection.
 */
describe('WrSelect with freeText', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<FreeTextHost>>;

  const field = (): HTMLInputElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-select__search-input')!;
  /**
   * A filtered-out projected option is HIDDEN, not removed — the registry keeps
   * its identity — so a bare `[role="option"]` query answers with every option
   * the select was given, whatever the query says.
   */
  const visibleOptions = (): string[] =>
    [...document.querySelectorAll<HTMLElement>('[role="option"]')]
      .filter(o => !o.classList.contains('wr-option--hidden'))
      .map(o => o.textContent.trim());
  const press = (key: string): void => {
    field().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };
  const type = (value: string): void => {
    const input = field();
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(FreeTextHost);
    fixture.detectChanges();
    field().dispatchEvent(new Event('focus'));
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('commits a query that matched nothing', () => {
    type('Reykjavik');
    // Nothing left but the no-results row, which is not a choice.
    expect(visibleOptions()).toEqual(['No results']);

    press('Enter');

    expect(fixture.componentInstance.city()).toBe('Reykjavik');
    // And it closes, because the query became the answer.
    expect(document.querySelector('.wr-select-panel')).toBeNull();
  });

  it('trims the committed query', () => {
    type('  Oslo  ');
    press('Enter');

    expect(fixture.componentInstance.city()).toBe('Oslo');
  });

  it('still picks the highlighted option when there is one', () => {
    // The rule that keeps free text a fallback: a query that DOES match leaves
    // selection alone, so typing "par" and pressing Enter gives the option's
    // value, not the string "par".
    type('par');
    expect(visibleOptions()).toEqual(['Paris']);

    press('Enter');

    expect(fixture.componentInstance.city()).toBe('paris');
  });

  it('commits nothing on an empty query', () => {
    type('');
    // Every option is back, so Enter lands on the highlighted one rather than on
    // the empty string — the guard is `q` being non-empty, and this is the case
    // that would otherwise write '' into the model.
    expect(visibleOptions()).toEqual(['Paris', 'Berlin']);

    press('Escape');
    expect(fixture.componentInstance.city()).toBeNull();
  });

  it('commits nothing on Enter while the panel is shut', () => {
    // Enter writes only over an open panel: the closed field is the plain
    // combobox, where Enter opens rather than writes.
    type('Reykjavik');
    press('Escape');
    expect(document.querySelector('.wr-select-panel')).toBeNull();

    press('Enter');

    expect(fixture.componentInstance.city()).toBeNull();
  });

  const blur = (): void => {
    field().dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  };

  it('commits the query on blur', () => {
    // The field people leave without Enter: what they typed is the answer.
    type('Reykjavik');

    blur();

    expect(fixture.componentInstance.city()).toBe('Reykjavik');
    expect(document.querySelector('.wr-select-panel')).toBeNull();
  });

  it('commits nothing on blur with an empty query', () => {
    type('');

    blur();

    expect(fixture.componentInstance.city()).toBeNull();
  });

  it('lets a click on a row pick it, though the press took focus from the field', () => {
    type('par');
    const paris = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
      o => o.textContent.trim() === 'Paris'
    )!;

    paris.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    blur();
    window.dispatchEvent(new Event('pointerup'));
    paris.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.city()).toBe('paris');
  });
});

/**
 * Two tolerances and one keyboard path that the mode-by-mode specs above skip,
 * each reachable only through a combination none of them sets up.
 */
describe('WrSelect edge paths in multi and tag mode', () => {
  const mount = <T>(host: Type<T>): ReturnType<typeof TestBed.createComponent<T>> => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(host);
    fixture.detectChanges();
    return fixture;
  };

  afterEach(() => TestBed.resetTestingModule());

  it('tolerates a scalar written into a multi value', () => {
    // `[(value)]` on a multi select is documented as an array, and a classic
    // forms binding or a hand-written patch can still put a bare value there.
    // Coercing beats throwing: the alternative is a select that renders nothing
    // and reports no error.
    const fixture = mount(MultiHost);
    fixture.componentInstance.sizes.set('md');
    fixture.detectChanges();

    const trigger = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-select__trigger')!;
    expect(trigger.textContent).toContain('Medium');
  });

  it('reads null as an empty selection rather than one null chip', () => {
    const fixture = mount(MultiHost);
    fixture.componentInstance.sizes.set(null);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.wr-select__chip')).toHaveLength(0);
  });

  it('drops the last selection on Backspace at the button trigger', () => {
    // The chip-search input has its own Backspace path, already covered. This is
    // the BUTTON trigger, where the same gesture has to do the same thing.
    const fixture = mount(MultiHost);
    fixture.componentInstance.sizes.set(['sm', 'md']);
    fixture.detectChanges();

    const trigger = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-select__trigger')!;
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.sizes()).toEqual(['sm']);
  });

  it('commits a half-typed tag when the field loses focus', () => {
    // Blurring a tag field with text still in it is the everyday way to lose
    // one: the user typed it, looked away, and expected it to be there.
    const fixture = mount(TagHost);
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-select__tag-input')!;

    input.value = 'angular';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    input.dispatchEvent(new Event('blur', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.tags()).toEqual(['angular']);
  });
});

/**
 * A flip of the reading direction while the panel is OPEN.
 *
 * The CDK reads the direction once, as a string, when an overlay is created and
 * writes it as the host's `dir` on attach; `updatePosition()` never touches it
 * again. So an application that flips at runtime — this site's own LTR/RTL
 * switch lives inside a `wr-dropdown` menu, which means the switch itself is
 * inside an open overlay — mirrored the page and left every open panel behind,
 * still `ltr`, still resolving `start` to the left edge.
 *
 * Both halves are asserted, because only one of them is visible in the markup:
 * the `dir` attribute is what every logical CSS rule inside the pane reads, and
 * the anchored edge is what says the CDK re-resolved the position rather than
 * merely relabelling the box.
 */
describe('WrSelect follows a direction flip while its panel is open', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const trigger = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="combobox"]')!;
  const pane = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-select-overlay');
  /**
   * `panelClass` lands on the PANE; the `dir` attribute and the position styles
   * are written on the host wrapper around it, so that is what these read.
   */
  const overlayHost = (): HTMLElement => pane()!.parentElement!;
  /**
   * jsdom gives every element a 0×0 rect, so there are no coordinates to
   * compare — what survives is which viewport edge the CDK anchored the box to,
   * and that is decided by `start` resolving against the overlay's direction.
   */
  const anchoredEdge = (): [string, string] => [overlayHost().style.left, overlayHost().style.right];

  /** A signal write is state, not an event: it lands on the next change detection. */
  const flipTo = (direction: Direction): void => {
    TestBed.inject(Directionality).valueSignal.set(direction);
    TestBed.tick();
    fixture.detectChanges();
  };

  const open = (): void => {
    trigger().click();
    fixture.detectChanges();
  };

  const escape = (): void => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('rewrites the open panel’s `dir`', () => {
    open();
    expect(overlayHost().getAttribute('dir')).toBe('ltr');

    flipTo('rtl');

    expect(overlayHost().getAttribute('dir')).toBe('rtl');
  });

  it('re-anchors the panel against the direction just set', () => {
    open();
    expect(anchoredEdge()).toEqual(['0px', 'auto']);

    flipTo('rtl');

    // `setDirection()` rewrites the attribute and nothing else — without the
    // reposition that follows it, the panel keeps hanging off the edge the
    // direction it left resolved `start` to.
    expect(anchoredEdge()).toEqual(['auto', '0px']);
  });

  it('gives a panel reopened after a flip a follower of its own', () => {
    open();
    escape();
    expect(pane()).toBeNull();

    // The follower went down with the disposed ref; nothing here may write
    // through it. Reopening is always a NEW ref in this library, so the second
    // panel has to install its own.
    flipTo('rtl');
    open();
    expect(overlayHost().getAttribute('dir')).toBe('rtl');

    flipTo('ltr');

    expect(overlayHost().getAttribute('dir')).toBe('ltr');
  });
});

/**
 * The width floor gives way to the layout. `--wr-select-min-width` used to be a
 * `min-width` on the TRIGGER, which no width on the host could beat: a
 * `<wr-select size="sm" style="width: 9rem">` drew a 160px trigger inside a
 * 144px host and ran into the control beside it, and a select in a narrow grid
 * cell or flex row overhung it. The floor is now a zero-height spacer in a
 * one-column grid on the host.
 *
 * jsdom has no layout, so nothing here can measure a width. What a spec CAN
 * hold is the rendered DOM the geometry rests on: the trigger is the host's only
 * element, so the spacer is the column's only other item — a second top-level
 * element would become a row of its own. The widths were measured in Chromium,
 * Firefox and WebKit.
 */
describe('WrSelect width floor', () => {
  it.each([
    ['a button trigger', Host, 'BUTTON'],
    ['a search trigger', SearchHost, 'DIV'],
    ['a tag trigger', TagHost, 'DIV'],
    ['a multi trigger', MultiHost, 'BUTTON'],
  ] as const)('renders %s as the host’s only element', (_, type: Type<unknown>, tag) => {
    const fixture = TestBed.createComponent(type);
    fixture.detectChanges();

    const host = (fixture.nativeElement as HTMLElement).querySelector('wr-select')!;
    expect([...host.children].map(child => `${child.tagName}.${child.classList[0]}`)).toEqual([
      `${tag}.wr-select__trigger`,
    ]);
    fixture.destroy();
  });
});

/**
 * The panel opens into the overlay container, so nothing the consumer writes
 * around `<wr-select>` encloses it: a descendant rule keyed on the host cannot
 * reach the pane, and a bare `.wr-select-overlay` rule reaches every select on
 * the page at once. `panelClass` is the only per-instance handle on it.
 */
describe('WrSelect panelClass', () => {
  @Component({
    imports: [WrSelect, WrOption],
    template: `
      <wr-select ariaLabel="Size" [panelClass]="extra()">
        <wr-option value="sm">Small</wr-option>
      </wr-select>
    `,
  })
  class PanelClassHost {
    readonly extra = signal<string | readonly string[] | null>(null);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<PanelClassHost>>;

  const pane = (): HTMLElement => document.querySelector<HTMLElement>('.wr-select-overlay')!;

  const open = (): void => {
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.wr-select__trigger')!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    fixture = TestBed.createComponent(PanelClassHost);
    fixture.detectChanges();
  });

  it("leaves the pane with ngwr's own class when nothing is passed", () => {
    open();
    // `cdk-overlay-pane` is the CDK's and is on every pane; what matters is that
    // an unset input contributes no token of its own.
    expect([...pane().classList]).toEqual(['cdk-overlay-pane', 'wr-select-overlay']);
  });

  it('adds a space-separated string as separate tokens, rather than throwing', () => {
    fixture.componentInstance.extra.set('w-96 shadow-2xl');
    fixture.detectChanges();
    expect(() => open()).not.toThrow();

    expect(pane().classList.contains('wr-select-overlay')).toBe(true);
    expect(pane().classList.contains('w-96')).toBe(true);
    expect(pane().classList.contains('shadow-2xl')).toBe(true);
  });

  it('accepts an array as well', () => {
    fixture.componentInstance.extra.set(['w-96', 'shadow-2xl']);
    fixture.detectChanges();
    open();

    expect(pane().classList.contains('w-96')).toBe(true);
    expect(pane().classList.contains('shadow-2xl')).toBe(true);
  });

  /**
   * The value is read when the panel OPENS — the CDK writes the pane's classes
   * at create and this component builds a new ref per open — so a signal that
   * changes while the panel is up does not move them. Pinned rather than fixed:
   * re-applying on every change would mean tracking what was added last time to
   * remove it, and a class list that changes mid-open is not a real case.
   */
  it('reads panelClass at open, not continuously', () => {
    fixture.componentInstance.extra.set('first');
    fixture.detectChanges();
    open();

    fixture.componentInstance.extra.set('second');
    fixture.detectChanges();

    expect(pane().classList.contains('first')).toBe(true);
    expect(pane().classList.contains('second')).toBe(false);
  });
});

/**
 * `focusBoundControl()` is how a Signal Forms field takes the user to its
 * control — the first invalid one on submit, typically. Without a `focus()` of
 * its own the directive calls `focus()` on the HOST, and `<wr-select>` is not
 * focusable, so nothing moved and nothing said so. The tab stop differs by
 * shape, so every shape is checked, and none of them may open the panel: the
 * form is pointing at the field, not starting a query in it.
 */
describe('WrSelect focused by its bound field', () => {
  @Component({
    imports: [FormField, WrSelect, WrOption],
    template: `
      <wr-select ariaLabel="Size" [mode]="mode()" [searchable]="searchable()" [formField]="f.size">
        <wr-option value="sm">Small</wr-option>
        <wr-option value="md">Medium</wr-option>
      </wr-select>
    `,
  })
  class FocusHost {
    readonly mode = signal<WrSelectMode>('single');
    readonly searchable = signal(false);
    readonly locked = signal(false);
    readonly off = signal(false);
    // `null` in every shape: the multi shapes read a null write as no chips.
    private readonly model = signal<{ size: string | null }>({ size: null });
    readonly f = form(this.model, p => {
      readonly(p.size, () => this.locked());
      disabled(p.size, () => this.off());
    });
  }

  let fixture: ReturnType<typeof TestBed.createComponent<FocusHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const host = (): HTMLElement => root().querySelector<HTMLElement>('wr-select')!;

  const build = (mode: WrSelectMode, searchable = false, setUp?: (host: FocusHost) => void): void => {
    fixture = TestBed.createComponent(FocusHost);
    fixture.componentInstance.mode.set(mode);
    fixture.componentInstance.searchable.set(searchable);
    setUp?.(fixture.componentInstance);
    fixture.detectChanges();
  };

  const focusField = (): void => {
    fixture.componentInstance.f.size().focusBoundControl();
    fixture.detectChanges();
  };

  afterEach(() => {
    fixture.destroy();
    TestBed.resetTestingModule();
  });

  it('focuses the trigger button', () => {
    build('single');
    focusField();

    expect(document.activeElement).toBe(root().querySelector('button.wr-select__trigger'));
    expect(host().contains(document.activeElement)).toBe(true);
  });

  it('focuses the search field, without opening the panel', () => {
    build('search');
    focusField();

    const field = root().querySelector<HTMLInputElement>('.wr-select__search-input')!;
    expect(document.activeElement).toBe(field);
    expect(field.getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelector('.wr-select-panel')).toBeNull();
  });

  it('focuses the chip field of a searchable multi, without opening the panel', () => {
    build('multi', true);
    focusField();

    const field = root().querySelector<HTMLInputElement>('.wr-select__tag-input')!;
    expect(document.activeElement).toBe(field);
    expect(field.getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelector('.wr-select-panel')).toBeNull();
  });

  it('focuses the draft field in tag mode', () => {
    build('tag');
    focusField();

    expect(document.activeElement).toBe(root().querySelector('.wr-select__tag-input'));
  });

  it('still opens a search field the user tabs into', () => {
    // The quiet path is for the form's call alone; a focus that is not one keeps
    // opening the panel, which is what a user arriving at the field expects.
    build('search');
    const field = root().querySelector<HTMLInputElement>('.wr-select__search-input')!;
    field.focus();
    fixture.detectChanges();

    expect(field.getAttribute('aria-expanded')).toBe('true');
  });

  it('focuses a read-only search field, which keeps its tab stop', () => {
    build('search', false, h => h.locked.set(true));
    focusField();

    const field = root().querySelector<HTMLInputElement>('.wr-select__search-input')!;
    expect(field.readOnly).toBe(true);
    expect(document.activeElement).toBe(field);
    expect(document.querySelector('.wr-select-panel')).toBeNull();
  });

  it('leaves focus where it was while disabled', () => {
    build('single', false, h => h.off.set(true));
    focusField();

    expect(root().querySelector<HTMLButtonElement>('button.wr-select__trigger')!.disabled).toBe(true);
    expect(host().contains(document.activeElement)).toBe(false);
  });
});

/**
 * `[options]` used to be a search-mode input: the rows rendered in every mode,
 * but the trigger could not label a value no projected option carried, so a
 * plain select fed from an array showed the placeholder over a real value.
 */
describe('WrSelect with an options array in single mode', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<ArrayHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const trigger = (): HTMLButtonElement => root().querySelector<HTMLButtonElement>('.wr-select__trigger')!;
  const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
  const label = (): string | undefined => root().querySelector('.wr-select__value')?.textContent?.trim();
  const placeholder = (): string | undefined => root().querySelector('.wr-select__placeholder')?.textContent?.trim();
  const activeLabel = (): string | null => {
    const id = trigger().getAttribute('aria-activedescendant');
    return id ? (document.getElementById(id)?.textContent?.trim() ?? null) : null;
  };
  const press = (key: string): void => {
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ArrayHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders one option per item, labelled by displayWith', () => {
    trigger().click();
    fixture.detectChanges();

    expect(options().map(o => o.textContent.trim())).toEqual(['Small', 'Medium', 'Large']);
    expect(options().every(o => o.classList.contains('wr-option'))).toBe(true);
  });

  it('selects the item itself on click and labels the trigger with it', () => {
    trigger().click();
    fixture.detectChanges();
    options()[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.model().size).toBe(SIZES[1]);
    expect(label()).toBe('Medium');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('labels a value set from the form while the panel has never opened', () => {
    // The rows live in the panel and register only once it opens, so the trigger
    // has no registered option to read — `displayWith` labels the item instead.
    fixture.componentInstance.model.set({ size: SIZES[2] });
    fixture.detectChanges();

    expect(label()).toBe('Large');
    expect(placeholder()).toBeUndefined();
  });

  it('keeps the placeholder for a value that is not one of the items', () => {
    // The `===` contract stands: a re-fetched copy matches nothing and says so.
    fixture.componentInstance.model.set({ size: { id: 'md', name: 'Medium' } });
    fixture.detectChanges();

    expect(label()).toBeUndefined();
    expect(placeholder()).toBe('Pick a size');
  });

  it('opens from the keyboard with the cursor on the selected item', () => {
    fixture.componentInstance.model.set({ size: SIZES[1] });
    fixture.detectChanges();

    press('ArrowDown');

    // Seeded BEFORE the panel attached, over a registry with none of these rows
    // in it: the seed is taken again once they register, as a projected list
    // never had to.
    expect(activeLabel()).toBe('Medium');
  });

  it('walks the rows and picks one with Enter', () => {
    press('Enter');
    expect(activeLabel()).toBe('Small');

    press('ArrowDown');
    press('ArrowDown');
    expect(activeLabel()).toBe('Large');

    press('Enter');

    expect(fixture.componentInstance.model().size).toBe(SIZES[2]);
    expect(label()).toBe('Large');
  });
});

describe('WrSelect with an options array in multi mode', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<ArrayMultiHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const trigger = (): HTMLElement => root().querySelector<HTMLElement>('.wr-select__trigger')!;
  const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
  const chips = (): string[] =>
    [...root().querySelectorAll<HTMLElement>('.wr-select__chip-label')].map(c => c.textContent.trim());
  const press = (key: string): void => {
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ArrayMultiHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders the items before the projected option', () => {
    trigger().click();
    fixture.detectChanges();

    expect(options().map(o => o.textContent.trim())).toEqual(['Small', 'Medium', 'Large', 'Huge']);
  });

  it('toggles items into the array and draws their chips through displayWith', () => {
    trigger().click();
    fixture.detectChanges();
    options()[0].click();
    options()[2].click();
    options()[3].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.picked()).toEqual([SIZES[0], SIZES[2], fixture.componentInstance.xl]);
    expect(chips()).toEqual(['Small', 'Large', 'Huge']);
    expect(options()[0].getAttribute('aria-selected')).toBe('true');

    options()[0].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.picked()).toEqual([SIZES[2], fixture.componentInstance.xl]);
    expect(chips()).toEqual(['Large', 'Huge']);
  });

  it('labels chips for a value set from outside, before the panel ever opened', () => {
    fixture.componentInstance.picked.set([SIZES[1]]);
    fixture.detectChanges();

    expect(chips()).toEqual(['Medium']);
  });

  it('picks an item from the keyboard', () => {
    press('Enter');
    press('ArrowDown');
    press('Enter');

    expect(fixture.componentInstance.picked()).toEqual([SIZES[1]]);
    expect(chips()).toEqual(['Medium']);
  });
});

/**
 * jsdom has no layout, so the side the panel took is read off the CDK's own
 * bounding box: an overlay anchored by its top edge (`overlayY: 'top'`, below the
 * trigger) is laid out from `top`, one anchored by its bottom edge (above the
 * trigger) from `bottom`. Every rect is 0×0, so the first position always fits
 * and the fallback has to be forced with a trigger rect against the viewport
 * edge and a pane with a height.
 */
describe('WrSelect panel position', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<PositionHost>>;

  const PANE = 200;
  const VIEWPORT = 600;

  /** A 0-wide rect is "completely within" any viewport, so the width is real too. */
  const rect = (top: number, height: number, width = 0): DOMRect => ({
    top,
    height,
    bottom: top + height,
    left: 0,
    right: width,
    width,
    x: 0,
    y: top,
    toJSON: () => ({}),
  });

  const saved = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'getBoundingClientRect');

  const trigger = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-select__trigger')!;
  const pane = (): HTMLElement => document.querySelector<HTMLElement>('.wr-select-overlay')!;
  /** `'below'` or `'above'`: which edge the CDK laid the panel out from. */
  const side = (): string => {
    const box = pane().parentElement!;
    const vertical = box.style.justifyContent;
    expect(['flex-start', 'flex-end']).toContain(vertical);
    return vertical === 'flex-start' ? 'below' : 'above';
  };

  const open = (): void => {
    trigger().click();
    fixture.detectChanges();
  };

  /**
   * Pin the trigger `triggerTop` px down a viewport `VIEWPORT` px tall and give
   * the pane a height. The CDK reads the viewport off `documentElement`'s client
   * size, which jsdom reports as 0×0 — so that is stubbed with it.
   */
  const layOut = (triggerTop: number): void => {
    for (const axis of ['clientWidth', 'clientHeight'] as const) {
      Object.defineProperty(document.documentElement, axis, { configurable: true, get: () => VIEWPORT });
    }
    Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
      configurable: true,
      writable: true,
      value(this: HTMLElement): DOMRect {
        if (this.classList.contains('wr-select-overlay')) return rect(0, PANE, PANE);
        if (this.tagName === 'WR-SELECT') return rect(triggerTop, 32, PANE);
        return rect(0, 0);
      },
    });
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(PositionHost);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    // jsdom defines it on `Element.prototype`, so there is usually nothing to put back:
    // dropping the stub is what restores it.
    if (saved) Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', saved);
    else delete (HTMLElement.prototype as Partial<HTMLElement>).getBoundingClientRect;
    for (const axis of ['clientWidth', 'clientHeight'] as const) {
      // Own properties shadowing the prototype getters; dropping them restores jsdom's.
      delete (document.documentElement as unknown as Record<string, unknown>)[axis];
    }
  });

  it('opens below by default', () => {
    open();
    expect(side()).toBe('below');
  });

  it('opens above on position="top"', () => {
    fixture.componentInstance.position.set('top');
    fixture.detectChanges();
    open();

    expect(side()).toBe('above');
  });

  it('falls back above when there is no room below', () => {
    layOut(VIEWPORT - 40);
    open();

    expect(side()).toBe('above');
  });

  it('falls back below when position="top" has no room above', () => {
    fixture.componentInstance.position.set('top');
    fixture.detectChanges();
    layOut(8);
    open();

    expect(side()).toBe('below');
  });
});

/**
 * Multi-mode membership is SameValueZero, the way `Array.prototype.includes`
 * answers: `NaN` finds itself and `-0` finds `0`, while two objects of the same
 * shape stay two values.
 */
describe('WrSelect multi-mode membership', () => {
  const twin = { id: 1 };

  @Component({
    imports: [WrSelect],
    template: `<wr-select mode="multi" ariaLabel="Values" [options]="items" [(value)]="picked" />`,
  })
  class MembershipHost {
    readonly items: readonly unknown[] = [Number.NaN, 0, 'a', twin, null];
    readonly picked = signal<unknown>([Number.NaN, -0, { id: 1 }]);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<MembershipHost>>;

  const selected = (): string[] =>
    [...document.querySelectorAll<HTMLElement>('[role="option"]')].map(o => o.getAttribute('aria-selected')!);
  const open = (): void => {
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-select__trigger')!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(MembershipHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('selects NaN and a zero of either sign, and compares objects by identity', () => {
    open();

    expect(selected()).toEqual(['true', 'true', 'false', 'false', 'false']);
  });

  it('follows the value when it is replaced', () => {
    open();
    fixture.componentInstance.picked.set(['a', twin, null]);
    fixture.detectChanges();

    expect(selected()).toEqual(['false', 'false', 'true', 'true', 'true']);
  });

  it('reads a scalar written to a multi value as one selection', () => {
    fixture.componentInstance.picked.set('a');
    fixture.detectChanges();
    open();

    expect(selected()).toEqual(['false', 'false', 'true', 'false', 'false']);
  });
});

/**
 * `virtualScroll` on a select with no search: the button trigger owns the
 * keyboard, and the panel is the same window the search mode draws.
 */
describe('WrSelect virtual scrolling without search', () => {
  const COUNT = 2000;

  @Component({
    imports: [WrSelect],
    template: `
      <wr-select
        ariaLabel="City"
        virtualScroll
        [mode]="mode()"
        [rowHeight]="20"
        [viewportHeight]="200"
        [overscan]="2"
        [options]="cities"
        [(value)]="city"
      />
    `,
  })
  class PlainVirtualHost {
    readonly cities = Array.from({ length: COUNT }, (_, i) => `City ${i}`);
    readonly mode = signal<WrSelectMode>('single');
    readonly city = signal<unknown>(null);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<PlainVirtualHost>>;
  let realScrollTo: PropertyDescriptor | undefined;

  const trigger = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('button.wr-select__trigger')!;
  const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
  const labels = (): string[] => rows().map(r => r.textContent.trim());
  const active = (): HTMLElement | null => {
    const id = trigger().getAttribute('aria-activedescendant');
    return id ? document.getElementById(id) : null;
  };
  const press = (key: string): void => {
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  // jsdom has no `Element.scrollTo`, which the virtual list calls on itself.
  beforeEach(() => {
    realScrollTo = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTo');
    Object.defineProperty(Element.prototype, 'scrollTo', {
      value: (): void => undefined,
      configurable: true,
      writable: true,
    });

    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(PlainVirtualHost);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    if (realScrollTo) Object.defineProperty(Element.prototype, 'scrollTo', realScrollTo);
    else delete (Element.prototype as { scrollTo?: unknown }).scrollTo;
  });

  it('renders a window on open instead of every option', () => {
    trigger().click();
    fixture.detectChanges();

    expect(document.querySelector('.wr-select-panel__vlist')).not.toBeNull();
    expect(document.querySelector('wr-option')).toBeNull();
    expect(rows().length).toBeGreaterThan(0);
    expect(rows().length).toBeLessThan(20);
    expect(labels()[0]).toBe('City 0');
    expect(rows()[0].getAttribute('aria-setsize')).toBe(String(COUNT));
  });

  it('moves the active option past the window, and renders it', () => {
    press('ArrowDown');
    expect(active()?.textContent.trim()).toBe('City 0');

    for (let i = 0; i < 40; i++) press('ArrowDown');

    expect(labels()).not.toContain('City 0');
    expect(active()?.textContent.trim()).toBe('City 40');
    expect(active()?.classList.contains('wr-option--active')).toBe(true);
  });

  it('jumps to the last option on End', () => {
    press('ArrowDown');
    press('End');

    expect(active()?.textContent.trim()).toBe(`City ${COUNT - 1}`);
    expect(rows().length).toBeLessThan(20);
  });

  it('opens on the selected option, rendered and active', () => {
    fixture.componentInstance.city.set('City 1500');
    fixture.detectChanges();
    expect(trigger().textContent).toContain('City 1500');

    press('Enter');

    expect(labels()).not.toContain('City 0');
    expect(active()?.textContent.trim()).toBe('City 1500');
    expect(active()?.getAttribute('aria-selected')).toBe('true');
    expect(rows().length).toBeLessThan(20);
  });

  it('commits the row the keyboard is on, and closes', () => {
    press('ArrowDown');
    press('ArrowDown');
    press('ArrowDown');
    press('Enter');

    expect(fixture.componentInstance.city()).toBe('City 2');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(trigger().textContent).toContain('City 2');
  });

  it('commits a clicked row', () => {
    trigger().click();
    fixture.detectChanges();
    rows()[3].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.city()).toBe('City 3');
  });

  it('windows a multi select too, and toggles rows by value', () => {
    fixture.componentInstance.mode.set('multi');
    fixture.componentInstance.city.set(['City 1']);
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();

    expect(rows().length).toBeLessThan(20);
    expect(rows()[1].getAttribute('aria-selected')).toBe('true');

    rows()[2].click();
    rows()[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.city()).toEqual(['City 2']);
    expect(rows()[1].getAttribute('aria-selected')).toBe('false');
    expect(rows()[2].getAttribute('aria-selected')).toBe('true');
  });
});

describe('WrSelect open and close from code', () => {
  @Component({
    imports: [WrSelect, WrOption],
    template: `
      <wr-select
        ariaLabel="Size"
        [disabled]="disabled()"
        [readonly]="readonly()"
        (opened)="opened.update(n => n + 1)"
        (closed)="closed.update(n => n + 1)"
      >
        <wr-option value="sm">Small</wr-option>
        <wr-option value="md">Medium</wr-option>
      </wr-select>
    `,
  })
  class ApiHost {
    readonly control = viewChild.required(WrSelect);
    readonly disabled = signal(false);
    readonly readonly = signal(false);
    readonly opened = signal(0);
    readonly closed = signal(0);
  }

  let fixture: ComponentFixture<ApiHost>;

  const host = (): ApiHost => fixture.componentInstance;
  const trigger = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-select__trigger')!;
  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-select-panel');
  const counts = (): [number, number] => [host().opened(), host().closed()];
  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ApiHost);
    await settle();
  });

  afterEach(() => fixture.destroy());

  it('opens on open() and emits opened once', async () => {
    host().control().open();
    await settle();

    expect(panel()).not.toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(counts()).toEqual([1, 0]);
  });

  it('emits nothing for an open() while open or a close() while closed', async () => {
    host().control().close();
    await settle();
    expect(counts()).toEqual([0, 0]);

    host().control().open();
    await settle();
    host().control().open();
    await settle();
    expect(counts()).toEqual([1, 0]);
  });

  it('closes on close() and emits closed once', async () => {
    host().control().open();
    await settle();
    host().control().close();
    await settle();

    expect(panel()).toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(counts()).toEqual([1, 1]);
  });

  it('reports the open state through a read-only isOpen()', async () => {
    const control = host().control();
    const escape = (): boolean =>
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    const clickOutside = (): boolean =>
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));

    expect(control.isOpen()).toBe(false);

    control.open();
    await settle();
    expect(control.isOpen()).toBe(true);
    control.close();
    await settle();
    expect(control.isOpen()).toBe(false);

    trigger().click();
    await settle();
    expect(control.isOpen()).toBe(true);
    escape();
    await settle();
    expect(control.isOpen()).toBe(false);

    control.open();
    await settle();
    clickOutside();
    await settle();
    expect(control.isOpen()).toBe(false);

    // @ts-expect-error -- `isOpen` is a read-only signal: `open()` and `close()` change it
    const write: unknown = control.isOpen.set;
    expect(write).toBeUndefined();
  });

  it('emits for a click on the trigger and for Escape', async () => {
    trigger().click();
    await settle();
    expect(counts()).toEqual([1, 0]);

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle();
    expect(panel()).toBeNull();
    expect(counts()).toEqual([1, 1]);
  });

  it('refuses open() while disabled', async () => {
    host().disabled.set(true);
    await settle();
    host().control().open();
    await settle();

    expect(panel()).toBeNull();
    expect(counts()).toEqual([0, 0]);
  });

  it('refuses open() while readonly', async () => {
    host().readonly.set(true);
    await settle();
    host().control().open();
    await settle();

    expect(panel()).toBeNull();
    expect(counts()).toEqual([0, 0]);
  });

  it('emits closed when the control is disabled under an open panel', async () => {
    host().control().open();
    await settle();
    host().disabled.set(true);
    await settle();

    expect(panel()).toBeNull();
    expect(counts()).toEqual([1, 1]);
  });

  it('does not emit from a host destroyed while open', async () => {
    host().control().open();
    await settle();
    const before = host();
    fixture.destroy();

    expect(panel()).toBeNull();
    expect([before.opened(), before.closed()]).toEqual([1, 0]);
  });
});

@Component({
  imports: [WrSelect],
  template: `<wr-select ariaLabel="City" [options]="[]" [loading]="loading()" />`,
})
class NoOptionsHost {
  readonly loading = signal(false);
}

describe('WrSelect with no options', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<NoOptionsHost>>;

  const emptyRow = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-select-panel__empty');

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(NoOptionsHost);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="combobox"]')!.click();
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('says so instead of opening an empty box', () => {
    expect(emptyRow()!.textContent.trim()).toBe('No options');
    expect(emptyRow()!.getAttribute('role')).toBe('option');
  });

  it('shows the loading row, not the empty one, while loading', () => {
    fixture.componentInstance.loading.set(true);
    fixture.detectChanges();

    expect(emptyRow()).toBeNull();
    expect(document.querySelector('.wr-select-panel__loading')).not.toBeNull();
  });
});
