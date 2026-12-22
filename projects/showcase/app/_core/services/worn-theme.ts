import { isPlatformBrowser } from '@angular/common';
import { type DestroyRef, DOCUMENT, effect, inject, PLATFORM_ID, Service } from '@angular/core';

import { WrTheme, type WrThemeName } from 'ngwr/theme';

const THEME = 'data-wr-theme';
/** The theme a prerendered page wears. The pre-paint script in `index.html` reads it too. */
const WORN = 'data-ngwr-worn';

/**
 * A theme that a page wears only while it is open, whatever the reader picked
 * for the site. The pick itself is neither changed nor stored. Picking another
 * theme while such a page is open takes the worn one off.
 *
 * Created before `WrTheme` (see `app.config.ts`): that service adopts a name it
 * finds on `<html>` as the reader's own, so the worn name steps aside for it.
 */
@Service()
export class WornTheme {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private worn = this.takeOff();
  private readonly theme = inject(WrTheme);
  private picked = this.theme.name();

  constructor() {
    this.write();
    // Runs after the effect of `WrTheme` that writes the same attribute, in the same tick.
    effect(() => {
      if (this.theme.name() !== this.picked) this.worn = null;
      this.write();
    });
  }

  /** Puts `name` on the document until the page behind `page` is gone. */
  wear(name: WrThemeName, page: DestroyRef): void {
    this.picked = this.theme.name();
    this.worn = name;
    this.write();
    if (!this.isBrowser) {
      this.root.setAttribute(WORN, name);
      return;
    }

    page.onDestroy(() => {
      // Another such page may have opened first and put its own theme on.
      if (this.worn !== name) return;
      this.worn = null;
      this.write();
    });
  }

  private write(): void {
    const name = this.worn ?? this.theme.name();
    if (name) this.root.setAttribute(THEME, name);
    else this.root.removeAttribute(THEME);
  }

  private takeOff(): WrThemeName | null {
    const name = this.root.getAttribute(WORN);
    if (!name) return null;
    this.root.removeAttribute(WORN);
    this.root.removeAttribute(THEME);
    return name;
  }
}
