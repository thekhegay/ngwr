import { Component, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { wrChartColor } from 'ngwr/charts/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrGauge } from './gauge';

@Component({
  imports: [WrGauge],
  template: `
    <wr-gauge
      [value]="value()"
      [min]="min()"
      [max]="max()"
      [strokeWidth]="strokeWidth()"
      [showValue]="showValue()"
      [suffix]="suffix()"
    />
  `,
})
class Host {
  readonly value = signal(40);
  readonly min = signal(0);
  readonly max = signal(100);
  readonly strokeWidth = signal(16);
  readonly showValue = signal(true);
  readonly suffix = signal('');
}

/**
 * The gauge draws nothing a screen reader can use — the `<svg>` is `aria-hidden` and the
 * printed number is optional — so `role="meter"` and its value attributes ARE the
 * accessible representation. That makes the relationship between what is drawn and what
 * is announced the contract: a meter whose `aria-valuenow` sits outside its own
 * min/max is an invalid state, however the bar happens to look.
 *
 * `wr-gauge` and `wr-knob` share their arc maths down to
 * `radius = 50 - strokeWidth / 2 - 0.5`, so where they disagree one of them is wrong.
 */
describe('WrGauge', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const meter = (): HTMLElement => root().querySelector<HTMLElement>('[role="meter"]')!;
  const track = (): SVGPathElement => root().querySelector<SVGPathElement>('.wr-gauge__track')!;
  const bar = (): SVGPathElement => root().querySelector<SVGPathElement>('.wr-gauge__value')!;
  const text = (): string => root().querySelector('.wr-gauge__text')?.textContent?.trim() ?? '';
  const radii = (path: SVGPathElement): number[] => {
    const m = /A (\S+) (\S+) /.exec(path.getAttribute('d')!)!;
    return [Number(m[1]), Number(m[2])];
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('is announced as a named meter with a range and a reading', () => {
    expect(meter().getAttribute('aria-label')).toBe('Gauge');
    expect(meter().getAttribute('aria-valuemin')).toBe('0');
    expect(meter().getAttribute('aria-valuemax')).toBe('100');
    expect(meter().getAttribute('aria-valuenow')).toBe('40');
    expect(meter().getAttribute('aria-valuetext')).toBe('40');
    expect(root().querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('gives both arcs a class a consumer can style', () => {
    // `.wr-*` names are public API, and `wr-knob` names its equivalents
    // `.wr-knob__track` / `.wr-knob__value` — these two had no class at all.
    expect(track()).not.toBeNull();
    expect(bar()).not.toBeNull();
  });

  it("fills the bar in the shared palette's first colour unless told otherwise", () => {
    // The input keeps the literal default the docs print; this holds it to the palette.
    expect(bar().getAttribute('stroke')).toBe(wrChartColor(0));
  });

  it('sweeps the bar from nothing to the whole track', () => {
    // Radius is `50 - stroke / 2 - 0.5` — 44.5 at the default stroke of 16px, which is 10
    // of the drawing's 100 units at the default 160px — so the semicircle runs from x = 5.5 to x = 94.5 along y = 50.
    fixture.componentInstance.value.set(0);
    fixture.detectChanges();
    // At zero there is no bar at all. It used to be a zero-length arc, and with a round
    // cap that paints a dot a stroke wide beside the `0`, which reads as a small reading.
    expect(bar().hasAttribute('d')).toBe(false);

    fixture.componentInstance.value.set(100);
    fixture.detectChanges();
    expect(bar().getAttribute('d')).toBe('M 5.5 50 A 44.5 44.5 0 0 1 94.50 50.00');
    expect(track().getAttribute('d')).toBe('M 5.5 50 A 44.5 44.5 0 0 1 94.5 50');
  });

  it('announces the value it can actually show, not one past the end', () => {
    // Only the drawn ratio was clamped, so an over-range value drew a full bar and
    // announced `aria-valuenow="500"` against a `valuemax` of 100 — an invalid meter
    // state — while the printed number said 500 too.
    fixture.componentInstance.value.set(500);
    fixture.detectChanges();

    expect(meter().getAttribute('aria-valuenow')).toBe('100');
    expect(meter().getAttribute('aria-valuetext')).toBe('100');
    expect(text()).toBe('100');

    fixture.componentInstance.value.set(-20);
    fixture.detectChanges();
    expect(meter().getAttribute('aria-valuenow')).toBe('0');
    expect(text()).toBe('0');
  });

  it('reads a value that is not a number as the bottom of the range', () => {
    // `value` was the only numeric input with no coercion, so a NaN reached the path
    // `d` as the literal text `NaN` — invalid path geometry, and the arc disappears.
    // A range that starts below zero, so the coerced `0` still draws a bar to check:
    // at the bottom of the range there is no bar and no `d` at all.
    fixture.componentInstance.min.set(-100);
    fixture.componentInstance.value.set(Number.NaN);
    fixture.detectChanges();

    expect(bar().getAttribute('d')).toBe('M 5.5 50 A 44.5 44.5 0 0 1 50.00 5.50');
    expect(meter().getAttribute('aria-valuenow')).toBe('0');
  });

  it('keeps the arc radius positive however fat the stroke', () => {
    // `50 - stroke / 2 - 0.5` goes negative past 99 units, and a negative radius is
    // invalid in the SVG path grammar — the browser drops the arc and the dial
    // vanishes. `wr-knob` floors it for exactly this reason. 224px is 140 units at 160px.
    fixture.componentInstance.strokeWidth.set(224);
    fixture.detectChanges();

    for (const path of [track(), bar()]) {
      for (const r of radii(path)) expect(r).toBeGreaterThan(0);
    }
  });

  it('respects a narrowed range', () => {
    fixture.componentInstance.min.set(10);
    fixture.componentInstance.max.set(20);
    fixture.componentInstance.value.set(15);
    fixture.detectChanges();

    expect(meter().getAttribute('aria-valuemin')).toBe('10');
    expect(meter().getAttribute('aria-valuenow')).toBe('15');
    // Half way along the range is half the arc: the end point sits above the centre.
    expect(bar().getAttribute('d')).toBe('M 5.5 50 A 44.5 44.5 0 0 1 50.00 5.50');
  });

  it('reads a min above max as the reversed pair', () => {
    fixture.componentInstance.min.set(20);
    fixture.componentInstance.max.set(10);
    fixture.componentInstance.value.set(15);
    fixture.detectChanges();

    expect(meter().getAttribute('aria-valuemin')).toBe('10');
    expect(meter().getAttribute('aria-valuemax')).toBe('20');
    expect(meter().getAttribute('aria-valuenow')).toBe('15');
    expect(bar().getAttribute('d')).toBe('M 5.5 50 A 44.5 44.5 0 0 1 50.00 5.50');
  });

  it('prints the suffix beside the reading, and hides the text on request', () => {
    fixture.componentInstance.suffix.set('%');
    fixture.detectChanges();
    expect(text()).toBe('40%');
    expect(meter().getAttribute('aria-valuetext')).toBe('40%');

    fixture.componentInstance.showValue.set(false);
    fixture.detectChanges();
    expect(root().querySelector('.wr-gauge__text')).toBeNull();
    // The meter still reads out, which is the reason the role is there at all.
    expect(meter().getAttribute('aria-valuenow')).toBe('40');
  });

  it('lets the browser decide which way the reading and its unit read', () => {
    // ⚠️ This one guards the MECHANISM, not the rendering, as `wr-knob`'s twin does.
    // jsdom runs no BiDi algorithm and lays nothing out, so the order is unassertable
    // here and the attribute is the whole of the fix.
    //
    // Measured in Chromium at 390px on an `<html dir="rtl">` page: the centre text is a
    // flex row of the number's text and the suffix's span, and it ran right to left, so
    // `72%` was drawn `% 72` and `9.5/10` as `10/ 9.5`. With `dir="auto"` the number
    // comes first and the suffix keeps its gap after it, and an Arabic suffix still
    // reads right to left, which is why this is not a hard `dir="ltr"`.
    fixture.componentInstance.suffix.set('%');
    fixture.detectChanges();

    const label = root().querySelector<HTMLElement>('.wr-gauge__text')!;
    expect(label.getAttribute('dir')).toBe('auto');
    expect(label.textContent?.trim()).toBe('40%');
  });
});

@Component({
  imports: [WrGauge],
  template: `<wr-gauge
    [value]="130"
    suffix="%"
    [ariaLabel]="ariaLabel()"
    [tooltip]="tooltip()"
    [valueColor]="valueColor()"
  />`,
})
class TooltipHost {
  readonly ariaLabel = signal<string | null>('CPU');
  readonly tooltip = signal(true);
  readonly valueColor = signal('var(--wr-color-primary)');
}

describe('WrGauge tooltip', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<TooltipHost>>;

  const surface = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-gauge__surface')!;
  const chip = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-chart-tooltip');
  const part = (name: string): HTMLElement | null =>
    chip()?.querySelector<HTMLElement>(`.wr-chart-tooltip__${name}`) ?? null;

  const hover = (): void => {
    surface().dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(TooltipHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('says what the meter announces — the clamped reading with its suffix — under its name', () => {
    hover();

    // 130 on a 0–100 dial is drawn full and announced as 100; the tooltip is a third
    // place that reading appears, and it must not be the one that disagrees.
    expect(part('value')!.textContent.trim()).toBe('100%');
    expect(surface().getAttribute('aria-valuetext')).toBe('100%');
    expect(part('label')!.textContent.trim()).toBe('CPU');
  });

  it("keys the reading with the bar's own colour, and follows a bound one", () => {
    hover();
    // Off the `style` attribute the panel wrote: jsdom resolves no `var()`.
    expect(part('swatch')!.getAttribute('style')).toContain('var(--wr-color-primary)');

    fixture.componentInstance.valueColor.set('var(--wr-color-danger)');
    fixture.detectChanges();
    expect(part('swatch')!.getAttribute('style')).toContain('var(--wr-color-danger)');
  });

  it('leaves the label out rather than printing the generic name from the catalog', () => {
    fixture.componentInstance.ariaLabel.set(null);
    fixture.detectChanges();

    hover();

    expect(part('label')).toBeNull();
    expect(part('value')!.textContent.trim()).toBe('100%');
  });

  it('shows nothing with `tooltip` off', () => {
    fixture.componentInstance.tooltip.set(false);
    fixture.detectChanges();

    hover();

    expect(chip()).toBeNull();
  });
});

@Component({
  imports: [WrGauge],
  template: `<wr-gauge [value]="value" [max]="10000" suffix=" pts" [valueFormat]="valueFormat()" />`,
})
class FormatHost {
  readonly value = 1234.5;
  readonly valueFormat = signal<((value: number) => string) | null>(null);
}

/**
 * How the reading is written: `Intl` in Angular's `LOCALE_ID` unless `valueFormat` says
 * otherwise, in the centre, the tooltip and `aria-valuetext` alike — while
 * `aria-valuenow` stays a number, which is all the role allows there.
 */
describe('WrGauge number format', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<FormatHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const meter = (): HTMLElement => root().querySelector<HTMLElement>('[role="meter"]')!;
  const text = (): string => root().querySelector('.wr-gauge__text')!.textContent.trim();
  const tooltipValue = (): string => {
    meter().dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    return document.querySelector('.wr-chart-tooltip__value')!.textContent.trim();
  };
  const create = (locale?: string): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: locale ? [{ provide: LOCALE_ID, useValue: locale }] : [] });
    fixture = TestBed.createComponent(FormatHost);
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  it('groups the reading in English by default', () => {
    create();
    expect(text()).toBe('1,234.5 pts');
    expect(meter().getAttribute('aria-valuetext')).toBe('1,234.5 pts');
  });

  it("follows LOCALE_ID's own convention by default", () => {
    create('de');
    expect(text()).toBe('1.234,5 pts');
    expect(meter().getAttribute('aria-valuetext')).toBe('1.234,5 pts');
    expect(meter().getAttribute('aria-valuenow')).toBe('1234.5');
    expect(tooltipValue()).toBe('1.234,5 pts');
  });

  it('writes the reading through `valueFormat` when one is given, over the locale', () => {
    create('de');
    fixture.componentInstance.valueFormat.set(value => value.toFixed(0));
    fixture.detectChanges();

    // The suffix still follows it.
    expect(text()).toBe('1235 pts');
    expect(meter().getAttribute('aria-valuetext')).toBe('1235 pts');
    expect(meter().getAttribute('aria-valuenow')).toBe('1234.5');
    expect(tooltipValue()).toBe('1235 pts');
  });
});
