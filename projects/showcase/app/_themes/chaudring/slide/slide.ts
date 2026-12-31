import { Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';

/** From here on the key counts as slid to the end. */
const END = 95;
/** One press of an arrow key. */
const STEP = 10;

/** A key that slides along a groove: at the far end it does what the words say, let go earlier it runs back. */
@Component({
  selector: 'ngwr-chaudring-slide',
  templateUrl: './slide.html',
  styleUrl: './slide.scss',
  // The arrow on the key points the way it slides, whichever way the page reads.
  host: { class: 'ngwr-slide', dir: 'ltr', '[class.ngwr-slide--off]': 'disabled()' },
})
export class Slide {
  private frame = 0;
  /** A key held down after the end does not slide a second time. */
  private spent = false;

  /** The words in the groove, and the name of the control. */
  readonly label = input.required<string>();
  readonly disabled = input(false);
  /** The key has reached the end. */
  readonly slid = output<void>();

  protected readonly value = signal(0);
  protected readonly fade = computed(() => Math.max(0, 1 - this.value() / 45));

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected move(value: number): void {
    this.stop();
    this.value.set(value);
  }

  protected release(): void {
    if (this.value() >= END) this.finish();
    else this.runBack();
  }

  protected step(event: KeyboardEvent): void {
    const to = this.stepTo(event.key);
    if (to === null) return;
    event.preventDefault();
    if (event.repeat && this.spent) return;
    this.spent = false;
    this.move(Math.min(100, Math.max(0, to)));
    if (this.value() >= END) this.finish();
  }

  private stepTo(key: string): number | null {
    switch (key) {
      case 'ArrowRight':
      case 'ArrowUp':
        return this.value() + STEP;
      case 'ArrowLeft':
      case 'ArrowDown':
        return this.value() - STEP;
      case 'Home':
        return 0;
      case 'End':
      case 'Enter':
        return 100;
      default:
        return null;
    }
  }

  private finish(): void {
    this.move(0);
    this.spent = true;
    this.slid.emit();
  }

  private runBack(): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.value.set(0);
      return;
    }
    const back = (): void => {
      this.value.update(value => Math.floor(value * 0.75));
      if (this.value() > 0) this.frame = requestAnimationFrame(back);
    };
    this.frame = requestAnimationFrame(back);
  }

  private stop(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
}
