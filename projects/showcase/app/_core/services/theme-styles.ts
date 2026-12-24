import { isPlatformBrowser } from '@angular/common';
import { DOCUMENT, inject, PLATFORM_ID, Service } from '@angular/core';

import { type WrThemeName } from 'ngwr/theme';

/**
 * The stylesheets of the named themes, one bundle each (`theme-<name>.css`), so
 * a reader downloads only the themes they put on. A link stays once it is
 * there: its rules answer to `data-wr-theme` alone.
 *
 * `index.html` links the reader's own theme before the first paint, in the same
 * place: ahead of the site's stylesheet. A theme carries a copy of the base
 * tokens, which must not land over the fonts the site sets.
 */
@Service()
export class ThemeStyles {
  private readonly head = inject(DOCUMENT).head;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly settled = new Set<WrThemeName>();
  private readonly loading = new Map<WrThemeName, Promise<void>>();

  /** Whether the rules of `name` are here, or have turned out not to load. */
  has(name: WrThemeName): boolean {
    return this.settled.has(name) || !!this.find(name)?.sheet;
  }

  /** Settles when `has(name)` does. A stylesheet that fails to load does not reject. */
  load(name: WrThemeName): Promise<void> {
    if (this.has(name)) return Promise.resolve();
    const link = this.find(name) ?? this.insert(name);
    if (!this.isBrowser) {
      this.settled.add(name);
      return Promise.resolve();
    }

    const running = this.loading.get(name);
    if (running) return running;
    const loading = new Promise<void>(resolve => {
      const done = (): void => {
        this.settled.add(name);
        resolve();
      };
      link.addEventListener('load', done, { once: true });
      link.addEventListener('error', done, { once: true });
    });
    this.loading.set(name, loading);
    return loading;
  }

  private find(name: WrThemeName): HTMLLinkElement | undefined {
    const href = this.href(name);
    return Array.from(this.head.querySelectorAll('link')).find(link => link.getAttribute('href') === href);
  }

  private insert(name: WrThemeName): HTMLLinkElement {
    const link = this.head.ownerDocument.createElement('link');
    link.setAttribute('rel', 'stylesheet');
    link.setAttribute('href', this.href(name));
    this.head.insertBefore(link, this.head.querySelector('link[rel="stylesheet"], style'));
    return link;
  }

  private href(name: WrThemeName): string {
    return `theme-${name}.css`;
  }
}
