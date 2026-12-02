import { NgComponentOutlet } from '@angular/common';
import { Component, ElementRef, type Type, computed, effect, inject, input, signal, viewChild } from '@angular/core';

import { WrInView } from 'ngwr/directives';

import { PREVIEWS, PREVIEW_WIDTH } from '#core/constants/previews';

/**
 * A catalog card's live preview, in a box of fixed height.
 *
 * Empty in the prerendered page. In the browser it loads its preview when the
 * box enters the viewport and destroys it when the box leaves, so an effect
 * that loops never runs off screen. The preview is laid out at its natural
 * width and scaled down as a whole to fit the box, never cropped.
 */
@Component({
  selector: 'ngwr-doc-preview',
  imports: [NgComponentOutlet],
  hostDirectives: [WrInView],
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

  constructor() {
    inject(WrInView, { self: true }).wrInView.subscribe(inView => {
      this.inView.set(inView);
      if (inView && !this.type()) void this.load();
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
    if (preview) this.type.set((await preview.load()).default);
  }
}
