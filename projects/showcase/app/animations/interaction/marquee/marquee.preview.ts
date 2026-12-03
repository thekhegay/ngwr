import { Component } from '@angular/core';

import { WrMarquee, type WrMarqueeItem } from 'ngwr/animations/marquee';

import { ROUTES, wrPath } from '#routes';

@Component({
  selector: 'ngwr-marquee-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrMarquee],
  template: `<wr-marquee label="Text effects" [items]="items" />`,
})
export default class MarqueePreview {
  protected readonly items: readonly WrMarqueeItem[] = [
    ROUTES.animations.blurReveal,
    ROUTES.animations.orbit,
    ROUTES.animations.decode,
    ROUTES.animations.glitch,
    ROUTES.animations.reveal,
    ROUTES.animations.shimmer,
  ].map(node => ({ title: node.title, url: wrPath(ROUTES.animations, node) }));
}
