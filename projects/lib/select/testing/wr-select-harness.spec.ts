import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form, readonly, required } from '@angular/forms/signals';

import { WrFormField } from 'ngwr/form';
import { WrOption, WrOptionLeading, WrSelect } from 'ngwr/select';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrSelectHarness } from './wr-select-harness';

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
    <wr-select mode="multi" clearable placeholder="Pick sizes" ariaLabel="Sizes" [(value)]="sizes">
      <wr-option value="sm">Small</wr-option>
      <wr-option value="md">Medium</wr-option>
      <wr-option value="lg">Large</wr-option>
    </wr-select>
  `,
})
class MultiHost {
  readonly sizes = signal<unknown>([]);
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

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select ariaLabel="Fruit" placeholder="Fruit"><wr-option value="apple">Apple</wr-option></wr-select>
    <wr-select ariaLabel="Veg" placeholder="Veg"><wr-option value="carrot">Carrot</wr-option></wr-select>
  `,
})
class TwoHost {}

/** A plain select whose rows come from `[options]`: objects, labelled by `displayWith`. */
@Component({
  imports: [WrSelect],
  template: `<wr-select
    placeholder="Pick a size"
    ariaLabel="Size"
    [options]="sizes"
    [displayWith]="name"
    [(value)]="size"
  />`,
})
class ArrayHost {
  readonly sizes: readonly { id: string; name: string }[] = [
    { id: 'sm', name: 'Small' },
    { id: 'md', name: 'Medium' },
  ];
  readonly name = (size: { name: string }): string => size.name;
  readonly size = signal<{ id: string; name: string } | null>(null);
}

/** Initials drawn inside each row by a leading template — text the label must not pick up. */
@Component({
  imports: [WrSelect, WrOption, WrOptionLeading],
  template: `
    <wr-select mode="multi" ariaLabel="Assignees" [(value)]="ids">
      <wr-option [value]="1">
        <ng-template wrOptionLeading><span class="initials">AL</span></ng-template>
        Ada Lovelace
      </wr-option>
      <wr-option [value]="2">Grace Hopper</wr-option>
    </wr-select>
  `,
})
class LeadingHost {
  readonly ids = signal<unknown>([]);
}

@Component({
  imports: [FormField, WrFormField, WrSelect, WrOption],
  template: `
    <wr-form-field label="Country" required>
      <wr-select [formField]="profile.country">
        <wr-option value="kz">Kazakhstan</wr-option>
      </wr-select>
    </wr-form-field>
  `,
})
class FieldHost {
  readonly locked = signal(false);
  private readonly model = signal({ country: '' });
  readonly profile = form(this.model, path => {
    required(path.country, { message: 'Choose a country.' });
    readonly(path.country, () => this.locked());
  });
}

/**
 * The panel is a template portal in the overlay container, so nothing this spec
 * asserts about options is reachable from the fixture — which is the whole reason
 * the harness scopes its option queries by the trigger's `aria-controls` id. The
 * container belongs to the TestBed's root injector, so it never outlives this file.
 */
describe('WrSelectHarness', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => fixture.destroy());

  it('opens and closes the panel', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    expect(await select.isOpen()).toBe(false);

    await select.open();
    expect(await select.isOpen()).toBe(true);

    await select.close();
    expect(await select.isOpen()).toBe(false);
  });

  it('reads the options out of the overlay', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.open();

    expect(await select.getOptionLabels()).toEqual(['Small', 'Medium', 'Large']);
  });

  it('refuses to read options while the panel is closed', async () => {
    const select = await loader.getHarness(WrSelectHarness);

    // A silent empty array would turn into a confusing failure three lines later.
    await expect(select.getOptions()).rejects.toThrow(/panel is closed/);
  });

  it('selects an option and reports the new value', async () => {
    const select = await loader.getHarness(WrSelectHarness);

    expect(await select.getValueText()).toBe('');
    expect(await select.getPlaceholder()).toBe('Pick a size');

    await select.selectOption({ text: 'Medium' });

    expect(fixture.componentInstance.size()).toBe('md');
    expect(await select.getValueText()).toBe('Medium');
    expect(await select.isOpen()).toBe(false);
  });

  it('narrows options by state', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.selectOption({ text: 'Small' });
    await select.open();

    const selected = await select.getOptions({ selected: true });
    const disabled = await select.getOptions({ disabled: true });

    expect(await Promise.all(selected.map(o => o.getText()))).toEqual(['Small']);
    expect(await Promise.all(disabled.map(o => o.getText()))).toEqual(['Large']);
  });

  it('narrows the select itself by its trigger text', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.selectOption({ text: 'Small' });

    const found = await loader.getHarness(WrSelectHarness.with({ text: 'Small' }));
    expect(await found.getValueText()).toBe('Small');
  });

  it('reports a select that is not multiple as such', async () => {
    const select = await loader.getHarness(WrSelectHarness);

    expect(await select.isMultiple()).toBe(false);
    expect(await select.isDisabled()).toBe(false);
  });
});

describe('WrSelectHarness — an options array in single mode', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<ArrayHost>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ArrayHost);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => fixture.destroy());

  it('reads the rows the panel draws itself and selects one by its label', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.open();
    expect(await select.getOptionLabels()).toEqual(['Small', 'Medium']);

    await select.selectOption({ text: 'Medium' });

    expect(fixture.componentInstance.size()).toBe(fixture.componentInstance.sizes[1]);
    expect(await select.getValueText()).toBe('Medium');
  });
});

describe('WrSelectHarness — multi', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<MultiHost>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(MultiHost);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => fixture.destroy());

  it('accumulates chips and reads them back in order', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    expect(await select.isMultiple()).toBe(true);

    await select.selectOption({ text: 'Small' });
    await select.selectOption({ text: 'Large' });

    expect(await select.getChipLabels()).toEqual(['Small', 'Large']);
    expect(await select.getValueText()).toBe('Small, Large');
  });

  it('removes one chip by label, leaving the rest', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.selectOption({ text: 'Small' });
    await select.selectOption({ text: 'Medium' });
    await select.selectOption({ text: 'Large' });

    await select.removeChip('Medium');

    // The middle one: an off-by-one in the label/remove pairing would take
    // a neighbour instead.
    expect(await select.getChipLabels()).toEqual(['Small', 'Large']);
  });

  it('says which chip it could not find', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.selectOption({ text: 'Small' });

    await expect(select.removeChip('Huge')).rejects.toThrow(/no chip labelled "Huge"/);
  });

  it('clears every selection at once', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.selectOption({ text: 'Small' });
    await select.selectOption({ text: 'Medium' });

    await select.clear();

    expect(await select.getChipLabels()).toEqual([]);
    expect(fixture.componentInstance.sizes()).toEqual([]);
  });
});

describe('WrSelectHarness — search', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<SearchHost>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(SearchHost);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => fixture.destroy());

  it('filters the offered options as it types', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.open();

    await select.typeSearch('la');

    // `Large` matches; the other two are still in the DOM and must not be counted.
    expect(await select.getOptionLabels()).toEqual(['Large']);
  });

  it('surfaces the empty state when nothing matches', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.open();

    await select.typeSearch('zzz');

    expect(await select.getOptionLabels()).toEqual([]);
    expect(await select.getNoResultsText()).toBeTruthy();
  });

  it('reads the display text out of the input, where search mode keeps it', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.open();

    await select.selectOption({ text: 'Medium' });

    expect(await select.getValueText()).toBe('Medium');
  });

  it('reports the placeholder from the input', async () => {
    const select = await loader.getHarness(WrSelectHarness);

    expect(await select.getPlaceholder()).toBe('Find a size');
  });
});

/** A loader that fails until told otherwise. */
@Component({
  imports: [WrSelect],
  template: `<wr-select mode="search" ariaLabel="City" retryable [debounceMs]="0" [loader]="load" />`,
})
class FailingLoaderHost {
  readonly failing = signal(true);
  readonly load = (query: string): Promise<readonly string[]> =>
    this.failing() ? Promise.reject(new Error('offline')) : Promise.resolve([`${query} city`]);
}

describe('WrSelectHarness — a failed loader', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<FailingLoaderHost>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(FailingLoaderHost);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => fixture.destroy());

  // The debounce is a timer, so the harness waits for it the way a user would.
  const settle = async (): Promise<void> => {
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    await fixture.whenStable();
  };

  it('reads the error row, and runs the load again through it', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.open();
    await select.typeSearch('ber');
    await settle();

    expect(await select.getLoadErrorText()).toBe('Could not load results Try again');
    expect(await select.getNoResultsText()).toBeNull();

    fixture.componentInstance.failing.set(false);
    await select.retryLoad();
    await settle();

    expect(await select.getLoadErrorText()).toBeNull();
    expect(await select.getOptionLabels()).toEqual(['ber city']);
  });

  it('says why there is nothing to retry', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.open();

    await expect(select.retryLoad()).rejects.toThrow(/no retry to run/);
  });
});

describe('WrSelectHarness — two on one page', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<TwoHost>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(TwoHost);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => fixture.destroy());

  it('reads only its own options while both panels are open', async () => {
    // Opened from the keyboard deliberately: clicking the second trigger is an
    // outside pointer event for the first, which closes it — and one panel in a
    // shared overlay container proves nothing about scoping.
    const root = fixture.nativeElement as HTMLElement;
    const triggers = Array.from(root.querySelectorAll<HTMLElement>('.wr-select__trigger'));
    for (const trigger of triggers) {
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    }
    await fixture.whenStable();

    const [fruit, veg] = await loader.getAllHarnesses(WrSelectHarness);

    expect(await fruit.isOpen()).toBe(true);
    expect(await veg.isOpen()).toBe(true);
    expect(await fruit.getOptionLabels()).toEqual(['Apple']);
    expect(await veg.getOptionLabels()).toEqual(['Carrot']);
  });
});

describe('WrSelectHarness — options with a leading visual', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<LeadingHost>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(LeadingHost);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => fixture.destroy());

  it('reads the option text without the visual drawn inside the row', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.open();

    // The row's own textContent starts with "AL"; a harness that read the host
    // whole would report that as the first word of the name.
    expect(await select.getOptionLabels()).toEqual(['Ada Lovelace', 'Grace Hopper']);

    await select.selectOption({ text: 'Ada Lovelace' });
    expect(fixture.componentInstance.ids()).toEqual([1]);
    expect(await select.getChipLabels()).toEqual(['Ada Lovelace']);
  });

  it('tells a row drawing a visual from one that is not', async () => {
    const select = await loader.getHarness(WrSelectHarness);
    await select.open();

    const [ada, grace] = await select.getOptions();
    expect(await ada.hasLeading()).toBe(true);
    expect(await grace.hasLeading()).toBe(false);
  });
});

describe('WrSelectHarness — state', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('reads required, invalid, readonly and focus off a select in a form field', async () => {
    const fixture = TestBed.createComponent(FieldHost);
    fixture.detectChanges();
    const select = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrSelectHarness);

    expect(await select.isRequired()).toBe(true);
    expect(await select.isInvalid()).toBe(false);
    expect(await select.isReadonly()).toBe(false);
    expect(await select.isFocused()).toBe(false);

    await select.focus();
    expect(await select.isFocused()).toBe(true);

    await select.blur();
    expect(await select.isFocused()).toBe(false);
    expect(await select.isInvalid()).toBe(true);

    fixture.componentInstance.locked.set(true);
    expect(await select.isReadonly()).toBe(true);
    fixture.destroy();
  });

  it('reads none of those off a bare select, in a text-input mode too', async () => {
    const fixture = TestBed.createComponent(SearchHost);
    fixture.detectChanges();
    const select = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrSelectHarness);

    expect(await select.isRequired()).toBe(false);
    expect(await select.isInvalid()).toBe(false);

    await select.focus();
    expect(await select.isFocused()).toBe(true);
    await select.blur();
    expect(await select.isFocused()).toBe(false);
    fixture.destroy();
  });

  it('refuses to clear a select with no clear control', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const select = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrSelectHarness);

    await expect(select.clear()).rejects.toThrow(/clearable/);
    fixture.destroy();
  });
});
