import { ApplicationRef, DOCUMENT, inject, Service } from '@angular/core';

import { WrTheme, type WrThemeName } from 'ngwr/theme';

import { ThemeStyles } from '#core/services';

/** On the root while the picked theme opens over the old one. Its rules are in `styles.scss`. */
const SWITCHING = 'ngwr-theme-switching';

/**
 * Puts a theme on the whole site. The new look opens in a circle from what was
 * pressed, where the browser has view transitions.
 */
@Service()
export class ThemeSwitch {
  private readonly app = inject(ApplicationRef);
  private readonly doc = inject(DOCUMENT);
  private readonly theme = inject(WrTheme);
  private readonly styles = inject(ThemeStyles);
  private asked: WrThemeName | null = null;
  private running: ViewTransition | null = null;

  async to(name: WrThemeName | null, from: Element | null): Promise<void> {
    this.asked = name;
    // The new snapshot is taken at once, so the rules have to be here before it.
    if (name) await this.styles.load(name);
    // Another theme was picked while this one was loading.
    if (this.asked !== name) return;

    const root = this.doc.documentElement;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || typeof this.doc.startViewTransition !== 'function') {
      this.theme.setName(name);
      return;
    }

    const box = from?.getBoundingClientRect();
    const x = box ? box.left + box.width / 2 : innerWidth / 2;
    const y = box ? box.top + box.height / 2 : innerHeight / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    root.classList.add(SWITCHING);
    const transition = this.doc.startViewTransition(() => {
      this.theme.setName(name);
      // The service writes the attribute in an effect, and the new snapshot is taken on return.
      this.app.tick();
    });
    transition.ready.then(
      () =>
        root.animate(
          { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 600, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' }
        ),
      // Skipped, by a second pick or a hidden tab: the theme is on either way.
      () => undefined
    );
    this.running = transition;
    void transition.finished.finally(() => {
      // A newer pick still needs the class.
      if (this.running === transition) root.classList.remove(SWITCHING);
    });
  }
}
