import {
  afterNextRender,
  Component,
  DestroyRef,
  inject,
  Injector,
  signal,
  viewChild,
  type ElementRef,
  type WritableSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { BadgeCheck, Folder, ListChecks, Moon, ShieldCheck, Terminal, TextCursorInput } from 'lucide';
import { WrBlurReveal } from 'ngwr/animations/blur-reveal';
import { WrClickSparks } from 'ngwr/animations/click-sparks';
import { WrDecode } from 'ngwr/animations/decode';
import { WrFlowLines } from 'ngwr/animations/flow-lines';
import { WrGlitch } from 'ngwr/animations/glitch';
import { WrGlowBorder } from 'ngwr/animations/glow-border';
import { WrGradientFlow } from 'ngwr/animations/gradient-flow';
import { WrMarquee, type WrMarqueeItem } from 'ngwr/animations/marquee';
import { WrReveal } from 'ngwr/animations/reveal';
import { WrRotateReveal } from 'ngwr/animations/rotate-reveal';
import { WrShimmer } from 'ngwr/animations/shimmer';
import { WrSpotlight } from 'ngwr/animations/spotlight';
import { WrTilt } from 'ngwr/animations/tilt';
import { WrTypewriter } from 'ngwr/animations/typewriter';
import { WrTag } from 'ngwr/badge';
import { WrButton } from 'ngwr/button';
import { WrCard } from 'ngwr/card';
import { wrLucideIcons, provideWrIcons, WrIcon } from 'ngwr/icon';
import type { WrColor } from 'ngwr/theme';
import { WrTypography } from 'ngwr/typography';

import { Footer } from '../_layout/footer/footer';
import { COMPONENT_GROUPS } from '../_layout/sidebar/configs/components.config';

import { ComponentsBento } from './components-bento/components-bento';
import { HomeOptInComponent } from './opt-in/opt-in';
import { HomeThemes } from './themes/themes';

import { DocCodeComponent, DocNgtrueComponent, DocRichPipe } from '#core/components';
import { QUALITY } from '#core/generated/quality';
import { BRAND_ICONS } from '#core/icons';
import { MetaService } from '#core/services';
import { formatCount } from '#core/utils';
import { ROUTES, wrPath } from '#routes';

interface WhyTile {
  readonly icon: string;
  readonly title: string;
  /** Prose, rendered through `wrDocRich`: a `backtick` run is inline code. */
  readonly description: string;
  /**
   * `neutral` is the name v15 gave this job on `wr-timeline-item`, and the
   * reason it is spelled out rather than borrowed: `secondary` was one of the
   * four intents that release deleted, and the tile using it only looked fine
   * because its rule quietly redirected to `--wr-color-on-surface-muted`. A
   * union listing a token the theme does not have is what the next tile gets
   * written against.
   */
  readonly accent: WrColor | 'neutral';
}

/** One quiet link card under the DX copy. */
interface DxLink {
  readonly icon: string;
  readonly label: string;
  /** The text under the label, rendered through `wrDocRich`: a `backtick` run is inline code. */
  readonly description: string;
  readonly url: string;
}

@Component({
  selector: 'ngwr-home',
  templateUrl: './home.html',
  styleUrl: './home.scss',
  imports: [
    RouterLink,
    WrIcon,
    WrButton,
    WrTag,
    WrCard,
    WrTypography,
    // Effects
    WrFlowLines,
    WrGlowBorder,
    WrBlurReveal,
    WrClickSparks,
    WrDecode,
    WrReveal,
    WrSpotlight,
    WrMarquee,
    WrTilt,
    WrRotateReveal,
    WrShimmer,
    WrGlitch,
    WrTypewriter,
    WrGradientFlow,
    // Sections
    ComponentsBento,
    HomeOptInComponent,
    HomeThemes,
    DocCodeComponent,
    DocNgtrueComponent,
    DocRichPipe,
    Footer,
  ],
  providers: [
    provideWrIcons([
      ...BRAND_ICONS,
      ...wrLucideIcons({
        folder: Folder,
        moon: Moon,
        terminal: Terminal,
        'form-check': ListChecks,
        'form-input': TextCursorInput,
        'badge-check': BadgeCheck,
        'shield-checkmark': ShieldCheck,
      }),
    ]),
  ],
})
export default class HomeComponent {
  protected readonly routes = ROUTES;

  /**
   * Each one-shot tile of the motion block is off for a frame to be re-created
   * on its own cadence: an entrance effect has no restart, a fresh host is the
   * replay. An `@if` is used, not a counter-keyed `@for`, which warns NG0956
   * on every re-creation.
   */
  protected readonly decodePlaying = signal(true);
  protected readonly blurPlaying = signal(true);
  protected readonly revealPlaying = signal(true);
  /** A burst of the glitch tile; off between bursts. */
  protected readonly glitching = signal(false);

  private readonly motionGrid = viewChild<ElementRef<HTMLElement>>('motionGrid');

  /** Absolute link from a node chain — the template cannot call a module function. */
  protected readonly path = wrPath;

  /** A Why card's light in the colour of its icon chip; `neutral` is the chip's muted glyph. */
  protected spotlightColor(accent: WhyTile['accent']): string {
    return accent === 'neutral' ? 'var(--wr-color-on-surface-muted)' : `var(--wr-color-${accent})`;
  }

  /**
   * The third item of the line under the headline, one at a time. The first
   * is the one the server renders and a still page keeps.
   */
  protected readonly qualities: readonly string[] = ['tree-shakable', 'accessible', 'RTL-ready', 'themeable'];

  /**
   * Every component the Reference sidebar lists, flat, in the sidebar's own
   * order: one source for the nav and the row under the hero, so a component
   * added to the catalog shows up in both.
   */
  protected readonly components: readonly WrMarqueeItem[] = COMPONENT_GROUPS.flatMap(
    group => group.children ?? []
  ).flatMap(link => (link.url && !link.disabled ? [{ title: link.title, url: link.url }] : []));

  /**
   * Counted by `pnpm gen:quality`, not typed here. The hero and the "Pay for
   * what you import" tile both stated 202 while the package published 204 — a
   * hand-written catalog size is stale one entry point after it is written, and
   * this is the page most readers see first. Printed through `formatCount`, the
   * one spelling every count on the site takes.
   */
  protected readonly entryPoints = formatCount(QUALITY.entryPoints);

  /**
   * Sample sign-up card shown in the DX section — goes through Shiki.
   *
   * Kept to the shape a consumer actually writes, and to API this repo's own
   * specs use (`projects/lib/form/testing/wr-form-field-harness.spec.ts` binds
   * `[formField]` to `wrInput` exactly like this). The point of the sample is
   * the two bindings: nothing sits between the field and the component.
   */
  protected readonly snippet = `import { Component, signal } from '@angular/core';
import { FormField, email, form, required } from '@angular/forms/signals';

import { WrButton } from 'ngwr/button';
import { WrCheckbox } from 'ngwr/checkbox';
import { WrFormField } from 'ngwr/form';
import { WrInput } from 'ngwr/input';

@Component({
  selector: 'signup-card',
  imports: [FormField, WrFormField, WrInput, WrCheckbox, WrButton],
  template: \`
    <wr-form-field label="Work email" required>
      <input wrInput type="email" [formField]="signup.email" />
    </wr-form-field>

    <wr-checkbox [formField]="signup.agree">I agree to the terms</wr-checkbox>

    <wr-btn color="primary" block (click)="reserve()">
      Reserve your spot
    </wr-btn>
  \`,
})
export class SignupCard {
  private readonly model = signal({ email: '', agree: false });

  // \`signup.email\` writes the input's value and \`signup.agree\` the checkbox's
  // \`checked\` model. No ControlValueAccessor — there is not one in the library.
  // Each rule carries its own message and <wr-form-field> shows it, so no
  // <wr-form-error> has to be written.
  protected readonly signup = form(this.model, path => {
    required(path.email, { message: 'Enter your work email.' });
    email(path.email, { message: 'That is not an email address.' });
  });

  protected reserve(): void {}
}`;

  /**
   * The Installation page's Compatibility section, as a fragment.
   *
   * Bound from a field rather than written as `fragment="compatibility"`: on a
   * `wr-btn` anchor `check:attrs` reads a static attribute as a mistyped button
   * input, while the template lint refuses a bound string literal.
   */
  protected readonly compatibilityFragment = 'compatibility';

  /** The two doors under the DX copy: how the forms work, and what checks ship. */
  protected readonly dxLinks: readonly DxLink[] = [
    {
      icon: 'form-input',
      label: 'Forms guide',
      description: 'Signal Forms, reactive forms, error messages',
      url: wrPath(ROUTES.guides, ROUTES.guides.forms),
    },
    // Names from `WrValidators` itself. `required` and `email` are Angular's,
    // not ngwr's, so they do not belong on this card. Four names, because the
    // two cards sit side by side and this one has to wrap to the same two lines
    // as the forms card beside it: measured at 1440 and 1280, a fifth name
    // (`matchFields`) takes it to three.
    {
      icon: 'badge-check',
      label: 'Validators',
      description: '`iban`, `cardNumber`, `hexColor` and `url`',
      url: wrPath(ROUTES.reference, ROUTES.reference.validators),
    },
  ];

  /**
   * "Why ngwr" tiles. The forms tile leads because it is the sharpest wedge
   * the library has — what the other Angular UI libraries do about Signal
   * Forms today is laid out, with counts, on `start/comparison`, and the tile
   * deliberately claims only what is true of this package.
   *
   * A backtick run in a description renders as inline code — keep the
   * marked-up terms to the ones the prose actually names.
   *
   * "Twenty" is derived, not chosen; the derivation sits in the comment above
   * the DX checklist in `home.html`. A naive re-grep answers twenty-one.
   */
  protected readonly whyTiles: readonly WhyTile[] = [
    {
      icon: 'form-check',
      title: 'Signal Forms, natively',
      description:
        'Twenty value controls implement a Signal Forms interface, so `[formField]` binds to their own model. No `ControlValueAccessor` anywhere.',
      accent: 'primary',
    },
    {
      icon: 'terminal',
      title: 'Zoneless by construction',
      description:
        'Zoneless in the source, not just compatible: signal inputs and state, `afterNextRender()` for DOM work, and no `@NgModule` or `@Input()` at all.',
      accent: 'info',
    },
    {
      icon: 'shield-checkmark',
      title: 'A11y is gated, not claimed',
      description:
        'Three axe gates check structure, painted contrast and open overlays nightly and before every release. A serious violation is a red build.',
      accent: 'danger',
    },
    {
      icon: 'eye',
      title: 'Themed by tokens, not overrides',
      // Not "every visual is a token": a handful of colours are deliberately
      // absolute and could not be anything else — the colour picker's own hue
      // and alpha ramps, and `wr-window`'s macOS traffic lights and Windows
      // close red.
      description:
        'Color, radius, spacing and duration are `--wr-*` custom properties, and an undeclared color token fails lint. Re-skin one component or all.',
      accent: 'neutral',
    },
    {
      icon: 'folder',
      title: 'Pay for what you import',
      description: `${this.entryPoints} entry points, each one tree-shakable on its own. What you don't import never lands in your bundle — the SCSS opts in per component too.`,
      accent: 'success',
    },
    {
      icon: 'moon',
      title: 'Dark mode is first-class',
      description:
        'Plain CSS `color-scheme`: follows the OS without JavaScript and flips on any subtree, since every token that differs is a `light-dark()` pair.',
      accent: 'warning',
    },
  ];

  constructor() {
    const injector = inject(Injector);
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const grid = this.motionGrid()?.nativeElement;
      if (!grid || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      let onScreen = false;
      const observer = new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting));
      observer.observe(grid);
      const timers: ReturnType<typeof setTimeout>[] = [];
      const every = (period: number, phase: number, tick: () => void): void => {
        timers.push(
          setTimeout(() => {
            const run = (): void => {
              if (onScreen && !document.hidden) tick();
            };
            run();
            timers.push(setInterval(run, period));
          }, phase)
        );
      };
      const replay = (tile: WritableSignal<boolean>): void => {
        tile.set(false);
        afterNextRender(() => tile.set(true), { injector });
      };
      every(3200, 0, () => replay(this.decodePlaying));
      every(4100, 1300, () => replay(this.blurPlaying));
      every(3700, 2400, () => replay(this.revealPlaying));
      every(4600, 800, () => {
        this.glitching.set(true);
        timers.push(setTimeout(() => this.glitching.set(false), 1200));
      });
      destroyRef.onDestroy(() => {
        for (const id of timers) {
          clearTimeout(id);
          clearInterval(id);
        }
        observer.disconnect();
      });
    });

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    // The title is the one string a search result shows, so it names the wedge
    // rather than the category. "Angular UI components library" competed for a
    // generic term against every incumbent and said nothing a reader could act
    // on; measured before the change, ngwr was findable by its own name and
    // absent from the results for what it actually does.
    meta.setTitle('The Angular UI library for Signal Forms');
    meta.setDescription(
      'An Angular UI library that binds straight to Signal Forms: twenty value controls implement FormValueControl or FormCheckboxControl — no accessor layer.'
    );
    meta.setKeywords([
      'home',
      'landing',
      'angular components',
      'ngwr',
      'signal forms',
      'formvaluecontrol',
      'signals',
      'zoneless',
      'standalone',
    ]);
  }
}
