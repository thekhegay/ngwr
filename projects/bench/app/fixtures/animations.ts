import { Component, inject } from '@angular/core';

import { WrAurora } from 'ngwr/animations/aurora';
import { WrBlurReveal } from 'ngwr/animations/blur-reveal';
import { WrClickSparks } from 'ngwr/animations/click-sparks';
import { WrConfetti } from 'ngwr/animations/confetti';
import { WrDecode } from 'ngwr/animations/decode';
import { WrDestruct } from 'ngwr/animations/destruct';
import { WrDotGrid } from 'ngwr/animations/dot-grid';
import { WrFallingLetters } from 'ngwr/animations/falling-letters';
import { WrFlowLines } from 'ngwr/animations/flow-lines';
import { WrFluidCursor } from 'ngwr/animations/fluid-cursor';
import { WrGlitch } from 'ngwr/animations/glitch';
import { WrGlowBorder } from 'ngwr/animations/glow-border';
import { WrGradientFlow } from 'ngwr/animations/gradient-flow';
import { WrMarquee, type WrMarqueeItem } from 'ngwr/animations/marquee';
import { WrOrbit } from 'ngwr/animations/orbit';
import { WrReveal } from 'ngwr/animations/reveal';
import { WrRippleGrid } from 'ngwr/animations/ripple-grid';
import { WrRotateReveal } from 'ngwr/animations/rotate-reveal';
import { WrShimmer } from 'ngwr/animations/shimmer';
import { WrSpotlight } from 'ngwr/animations/spotlight';
import { WrThreadLines } from 'ngwr/animations/thread-lines';
import { WrTilt } from 'ngwr/animations/tilt';
import { WrTypewriter } from 'ngwr/animations/typewriter';
import { WrButton } from 'ngwr/button';
import { WrCard } from 'ngwr/card';
import { WrIcon } from 'ngwr/icon';
import { WrTypography } from 'ngwr/typography';

import { click, gone, hover, q, unhover } from '../dom';
import { type BenchFixture, fixture } from '../fixture';

const BOX = '.bench-box';

/** A second move after the hover: an effect that follows the pointer starts on the distance between two. */
function over(host: HTMLElement, selector: string): void {
  const target = q(host, selector);
  hover(target);
  const { left, top, width, height } = target.getBoundingClientRect();
  const init = { bubbles: true, clientX: left + width * 0.75, clientY: top + height * 0.75 };
  target.dispatchEvent(new PointerEvent('pointermove', init));
  target.dispatchEvent(new MouseEvent('mousemove', init));
}

function off(host: HTMLElement, selector: string): void {
  unhover(q(host, selector));
}

function pointerSteps(selector: string): {
  readonly move: (instance: unknown, host: HTMLElement) => void;
  readonly leave: (instance: unknown, host: HTMLElement) => void;
} {
  return {
    move: (_, host) => over(host, selector),
    leave: (_, host) => off(host, selector),
  };
}

@Component({ selector: 'bench-aurora', imports: [WrAurora], template: `<div class="bench-box"><wr-aurora /></div>` })
class AuroraBench {}

@Component({
  selector: 'bench-blur-reveal',
  imports: [WrBlurReveal, WrTypography],
  template: `<p wrTypography wrBlurReveal>Signal Forms, with nothing in between.</p>`,
})
class BlurRevealBench {}

@Component({
  selector: 'bench-click-sparks',
  imports: [WrButton, WrClickSparks],
  template: `<button wr-btn outlined size="lg" type="button" wrClickSparks>Click me</button>`,
})
class ClickSparksBench {}

@Component({
  selector: 'bench-confetti',
  imports: [WrButton],
  template: `<button wr-btn size="lg" type="button" (click)="burst($event)">Celebrate</button>`,
})
class ConfettiBench {
  private readonly confetti = inject(WrConfetti);

  protected burst(event: Event): void {
    this.confetti.burst(event.currentTarget as Element, {});
  }
}

@Component({
  selector: 'bench-decode',
  imports: [WrDecode, WrTypography],
  template: `<p wrTypography wrDecode trigger="hover">Release 15.7 is out.</p>`,
})
class DecodeBench {}

@Component({
  selector: 'bench-destruct',
  imports: [WrDestruct, WrTypography],
  template: `<p wrTypography><span wrDestruct>Hover me</span></p>`,
})
class DestructBench {}

@Component({
  selector: 'bench-dot-grid',
  imports: [WrDotGrid],
  template: `<div class="bench-box"><wr-dot-grid /></div>`,
})
class DotGridBench {}

@Component({
  selector: 'bench-falling-letters',
  imports: [WrFallingLetters, WrTypography],
  template: `<p wrTypography wrFallingLetters>Click this line and watch it fall.</p>`,
})
class FallingLettersBench {}

@Component({
  selector: 'bench-flow-lines',
  imports: [WrFlowLines],
  template: `<div class="bench-box"><wr-flow-lines /></div>`,
})
class FlowLinesBench {}

@Component({
  selector: 'bench-fluid-cursor',
  imports: [WrFluidCursor, WrTypography],
  template: `<div class="bench-box">
    <wr-fluid-cursor />
    <p wrTypography variant="h5">Ink under the pointer</p>
  </div>`,
})
class FluidCursorBench {}

@Component({
  selector: 'bench-glitch',
  imports: [WrGlitch, WrTypography],
  template: `<p wrTypography wrGlitch>Hover me</p>`,
})
class GlitchBench {}

@Component({
  selector: 'bench-glow-border',
  imports: [WrButton, WrGlowBorder],
  template: `<button wr-btn outlined size="lg" type="button" wrGlowBorder>Get started</button>`,
})
class GlowBorderBench {}

@Component({
  selector: 'bench-gradient-flow',
  imports: [WrGradientFlow, WrTypography],
  template: `<p wrTypography><span wrGradientFlow>ngtrue</span></p>`,
})
class GradientFlowBench {}

@Component({
  selector: 'bench-marquee',
  imports: [WrMarquee],
  template: `<wr-marquee label="Text effects" [items]="items" />`,
})
class MarqueeBench {
  protected readonly items: readonly WrMarqueeItem[] = [
    'Blur reveal',
    'Orbit',
    'Decode',
    'Glitch',
    'Reveal',
    'Shimmer',
    'Typewriter',
    'Destruct',
  ].map(title => ({ title, url: `/animations/${title.toLowerCase().replace(' ', '-')}` }));
}

@Component({
  selector: 'bench-orbit',
  imports: [WrIcon, WrOrbit],
  template: `<wr-orbit text="Open source · MIT · Signals-first · "><wr-icon name="star" /></wr-orbit>`,
})
class OrbitBench {}

@Component({
  selector: 'bench-reveal',
  imports: [WrReveal, WrTypography],
  template: `<p wrTypography><wr-reveal text="Components that bind straight to Signal Forms." /></p>`,
})
class RevealBench {}

@Component({
  selector: 'bench-ripple-grid',
  imports: [WrRippleGrid],
  template: `<div class="bench-box"><wr-ripple-grid /></div>`,
})
class RippleGridBench {}

@Component({
  selector: 'bench-rotate-reveal',
  imports: [WrRotateReveal, WrTypography],
  template: `<p wrTypography>Zoneless, SSR-safe, <wr-rotate-reveal [words]="qualities" /></p>`,
})
class RotateRevealBench {
  protected readonly qualities: readonly string[] = ['tree-shakable', 'accessible', 'RTL-ready', 'themeable'];
}

@Component({
  selector: 'bench-shimmer',
  imports: [WrShimmer, WrTypography],
  template: `<p wrTypography><span wrShimmer>A band of light across the glyphs.</span></p>`,
})
class ShimmerBench {}

@Component({
  selector: 'bench-spotlight',
  imports: [WrSpotlight, WrCard, WrTypography],
  template: `<wr-card wrSpotlight>
    <p wrTypography variant="h5">Signals first</p>
    <p wrTypography variant="body">Every input, output and state is a signal.</p>
  </wr-card>`,
})
class SpotlightBench {}

@Component({
  selector: 'bench-thread-lines',
  imports: [WrThreadLines],
  template: `<div class="bench-box"><wr-thread-lines /></div>`,
})
class ThreadLinesBench {}

@Component({
  selector: 'bench-tilt',
  imports: [WrTilt, WrCard, WrTypography],
  template: `<wr-card wrTilt>
    <p wrTypography variant="h5">Forms guide</p>
    <p wrTypography variant="body">Signal Forms, end to end.</p>
  </wr-card>`,
})
class TiltBench {}

@Component({
  selector: 'bench-typewriter',
  imports: [WrTypewriter, WrTypography],
  template: `<p wrTypography><wr-typewriter trigger="load" loop [lines]="lines" /></p>`,
})
class TypewriterBench {
  protected readonly lines: readonly string[] = ['accessible.', 'tree-shakable.', 'zoneless.'];
}

const CLOCKED = { clocked: true } as const;

export const ANIMATION_FIXTURES: readonly BenchFixture[] = [
  fixture('animations/aurora', AuroraBench, pointerSteps(BOX), CLOCKED),
  fixture('animations/blur-reveal', BlurRevealBench),
  fixture('animations/click-sparks', ClickSparksBench, { fire: (_, host) => click(q(host, 'button')) }),
  // The burst belongs to a root service and outlives its trigger, so the cycle waits for it to land.
  fixture(
    'animations/confetti',
    ConfettiBench,
    { fire: (_, host) => click(q(host, 'button')), land: () => gone('canvas.wr-confetti') },
    CLOCKED
  ),
  fixture('animations/decode', DecodeBench, pointerSteps('p')),
  fixture('animations/destruct', DestructBench, pointerSteps('[wrDestruct]')),
  fixture('animations/dot-grid', DotGridBench, pointerSteps(BOX), CLOCKED),
  fixture('animations/falling-letters', FallingLettersBench, { fall: (_, host) => click(q(host, 'p')) }),
  fixture('animations/flow-lines', FlowLinesBench, pointerSteps(BOX), CLOCKED),
  fixture('animations/fluid-cursor', FluidCursorBench, pointerSteps(BOX), CLOCKED),
  fixture('animations/glitch', GlitchBench, pointerSteps('p'), CLOCKED),
  fixture('animations/glow-border', GlowBorderBench, {}, CLOCKED),
  fixture('animations/gradient-flow', GradientFlowBench, {}, CLOCKED),
  fixture('animations/marquee', MarqueeBench, pointerSteps('wr-marquee'), CLOCKED),
  fixture('animations/orbit', OrbitBench, pointerSteps('wr-orbit'), CLOCKED),
  fixture('animations/reveal', RevealBench),
  fixture(
    'animations/ripple-grid',
    RippleGridBench,
    {
      fire: (_, host) => {
        const box = q(host, BOX);
        const { left, top, width, height } = box.getBoundingClientRect();
        box.dispatchEvent(
          new MouseEvent('click', {
            bubbles: true,
            detail: 1,
            clientX: left + width / 2,
            clientY: top + height / 2,
          })
        );
      },
    },
    CLOCKED
  ),
  fixture('animations/rotate-reveal', RotateRevealBench),
  fixture('animations/shimmer', ShimmerBench, { hover: (_, host) => over(host, '[wrShimmer]') }),
  fixture('animations/spotlight', SpotlightBench, pointerSteps('wr-card')),
  fixture('animations/thread-lines', ThreadLinesBench, pointerSteps(BOX), CLOCKED),
  fixture('animations/tilt', TiltBench, pointerSteps('wr-card')),
  fixture('animations/typewriter', TypewriterBench, {}, CLOCKED),
];
