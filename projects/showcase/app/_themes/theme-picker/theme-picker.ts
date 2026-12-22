import { ApplicationRef, Component, DOCUMENT, inject, ViewEncapsulation } from '@angular/core';

import { WrTheme, type WrThemeName } from 'ngwr/theme';

import { SITE_THEMES } from '#core/constants/themes';

const LINES: Readonly<Record<string, string>> = {
  Default: 'Flat surfaces, thin borders',
  Ramsive: 'A tribute to Dieter Rams and Jony Ive',
  Brockinger: 'A tribute to Josef Müller-Brockmann and Max Miedinger',
};

/** On the root while the picked theme opens over the old one. */
const SWITCHING = 'ngwr-theme-switching';

/**
 * The site's themes as cards. Picking one puts it on the whole site, opening
 * from the card in a circle where the browser has view transitions.
 */
@Component({
  selector: 'ngwr-theme-picker',
  templateUrl: './theme-picker.html',
  styleUrl: './theme-picker.scss',
  // The view transition's pseudo-elements hang off the root, outside any scoping attribute.
  encapsulation: ViewEncapsulation.None,
  host: { class: 'ngwr-theme-picker' },
})
export class ThemePicker {
  private readonly app = inject(ApplicationRef);
  private readonly doc = inject(DOCUMENT);
  protected readonly theme = inject(WrTheme);
  private running: ViewTransition | null = null;

  protected readonly options = SITE_THEMES.map(theme => ({ ...theme, line: LINES[theme.label] ?? '' }));

  protected pick(name: WrThemeName | null, event: Event): void {
    const root = this.doc.documentElement;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || typeof this.doc.startViewTransition !== 'function') {
      this.theme.setName(name);
      return;
    }

    const card = (event.target as HTMLElement).closest('label')?.getBoundingClientRect();
    const x = card ? card.left + card.width / 2 : innerWidth / 2;
    const y = card ? card.top + card.height / 2 : innerHeight / 2;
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
