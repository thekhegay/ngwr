import { NgComponentOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  type Type,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

import { PREVIEWS, PREVIEW_WIDTH } from '#core/constants/previews';

/**
 * A catalog card's live preview, in a box of fixed height.
 *
 * Empty in the prerendered page. In the browser it loads its preview when the
 * box comes within half a viewport and destroys it when the box leaves that zone, so an effect
 * that loops never runs off screen. The preview is laid out at its natural
 * width and scaled down as a whole to fit the box, never cropped. One marked
 * `fill` takes the box as it is.
 */
@Component({
  selector: 'ngwr-doc-preview',
  imports: [NgComponentOutlet],
  templateUrl: './doc-preview.html',
  styleUrl: './doc-preview.scss',
})
export class DocPreviewComponent {
  /** The page's URL, as its nav row carries it: the key into `PREVIEWS`. */
  readonly route = input.required<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly canvas = viewChild<ElementRef<HTMLElement>>('canvas');

  private readonly inView = signal(false);
  private readonly type = signal<Type<unknown> | null>(null);

  protected readonly shown = computed(() => (this.inView() ? this.type() : null));
  protected readonly width = computed(() => PREVIEWS[this.route()]?.width ?? PREVIEW_WIDTH);
  protected readonly fill = computed(() => PREVIEWS[this.route()]?.fill ?? false);

  constructor() {
    const destroyRef = inject(DestroyRef);

    // Half a viewport above and below, so a preview is ready before its card
    // scrolls in and is destroyed once the card is well out of sight.
    afterNextRender(() => {
      const observer = new IntersectionObserver(
        ([entry]) => {
          this.inView.set(entry.isIntersecting);
          if (entry.isIntersecting && !this.type()) void this.load();
        },
        { rootMargin: '50% 0px' }
      );
      observer.observe(this.host);
      destroyRef.onDestroy(() => observer.disconnect());
    });

    effect(onCleanup => {
      const canvas = this.canvas()?.nativeElement;
      if (!canvas) return;

      const fit = (): void => {
        const width = Math.max(canvas.scrollWidth, 1);
        const height = Math.max(canvas.scrollHeight, 1);
        // Written here, not bound: a resize observer runs before paint, so the
        // preview is never shown at full size first.
        canvas.style.scale = `${Math.min(1, this.host.clientWidth / width, this.host.clientHeight / height)}`;
      };
      const observer = new ResizeObserver(fit);
      observer.observe(canvas);
      observer.observe(this.host);
      onCleanup(() => observer.disconnect());
    });
  }

  private async load(): Promise<void> {
    const preview = PREVIEWS[this.route()];
    if (!preview) return;
    // A failed chunk leaves the box empty; the next pass of the card through the zone asks again.
    const loaded = await preview.load().catch(() => null);
    if (loaded) this.type.set(loaded.default);
  }
}
