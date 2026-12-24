import { isPlatformBrowser } from '@angular/common';
import { type DestroyRef, DOCUMENT, effect, inject, PLATFORM_ID, Service, signal } from '@angular/core';

import { WrTheme, type WrThemeName } from 'ngwr/theme';

import { ThemeStyles } from './theme-styles';

const THEME = 'data-wr-theme';
/** The theme a prerendered page wears. The pre-paint script in `index.html` reads it too. */
const WORN = 'data-ngwr-worn';

/**
 * A theme that a page wears only while it is open, whatever the reader picked
 * for the site. The pick itself is neither changed nor stored. Another one made
 * while such a page is open is kept, and shows once the page is left.
 *
 * It also holds the look the document has until the stylesheet of the next one
 * is here, so a pick never shows a theme half on.
 *
 * Created before `WrTheme` (see `app.config.ts`): that service adopts a name it
 * finds on `<html>` as the reader's own, so the worn name steps aside for it.
 */
@Service()
export class WornTheme {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly styles = inject(ThemeStyles);
  /** What the document wears now. */
  private shown: WrThemeName | null = null;
  private readonly worn = signal(this.takeOff());
  private readonly theme = inject(WrTheme);

  /** The theme of the open page, `null` on a page that takes the picked one. */
  readonly name = this.worn.asReadonly();

  constructor() {
    this.write();
    // Runs after the effect of `WrTheme` that writes the same attribute, in the same tick.
    effect(() => {
      const picked = this.theme.name();
      // Under a worn theme too, so the pick is ready by the time the page is left.
      if (picked) void this.styles.load(picked);
      this.write();
    });
  }

  /** Puts `name` on the document until the page behind `page` is gone. */
  wear(name: WrThemeName, page: DestroyRef): void {
    this.worn.set(name);
    // On the server the link is in at once, and the page is prerendered in its theme.
    if (!this.isBrowser) void this.styles.load(name);
    this.write();
    if (!this.isBrowser) {
      this.root.setAttribute(WORN, name);
      return;
    }

    page.onDestroy(() => {
      // Another such page may have opened first and put its own theme on.
      if (this.worn() !== name) return;
      this.worn.set(null);
      this.write();
    });
  }

  private write(): void {
    const name = this.worn() ?? this.theme.name();
    if (!name || this.styles.has(name)) this.shown = name;
    else void this.styles.load(name).then(() => this.write());
    // Written even when it stays: `WrTheme` has just put the picked name here.
    if (this.shown) this.root.setAttribute(THEME, this.shown);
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
