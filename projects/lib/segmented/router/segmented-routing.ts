/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { LocationStrategy } from '@angular/common';
import { Directive, forwardRef, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  containsTree,
  type IsActiveMatchOptions,
  NavigationEnd,
  Router,
  type UrlTree,
} from '@angular/router';

import { filter, map, startWith } from 'rxjs';

import { WR_SEGMENTED_ROUTING, type WrSegmentedLink, type WrSegmentedRoutingAdapter } from 'ngwr/segmented';

/**
 * How `routerLinkActive` matches by default: a path prefix, and the option's
 * query params a subset of the address's.
 */
const MATCH: IsActiveMatchOptions = {
  paths: 'subset',
  queryParams: 'subset',
  fragment: 'ignored',
  matrixParams: 'ignored',
};

/** `exact` on an option: the path must match whole, everything else as in `MATCH`. */
const MATCH_EXACT: IsActiveMatchOptions = { ...MATCH, paths: 'exact' };

/**
 * Router support for `<wr-segmented>`: options that carry a `url` become links,
 * and the one the current route matches is selected, with `aria-current="page"`.
 * Add it to the `imports` of the component that declares the strip and put the
 * attribute on the strip, or on an ancestor of it:
 *
 * @example
 * ```ts
 * import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';
 * import { WrSegmentedRouting } from 'ngwr/segmented/router';
 *
 * @Component({ imports: [WrSegmented, WrSegmentedRouting], template: `
 *   <wr-segmented wrSegmentedRouting ariaLabel="Section" [options]="sections" />
 *   <router-outlet />
 * ` })
 * export class PeoplePage {
 *   readonly sections: WrSegmentedOption[] = [
 *     { value: 'members', label: 'Members', url: ['members'] },
 *     { value: 'groups', label: 'Groups', url: ['groups'] },
 *   ];
 * }
 * ```
 *
 * A separate entry point, like `ngwr/tabs/router`, so a strip that only picks a
 * value does not pull `@angular/router` in. A directive rather than a provider
 * function, so a relative `url` resolves against the `ActivatedRoute` of the
 * component that declares the strip.
 */
@Directive({
  selector: '[wrSegmentedRouting]',
  exportAs: 'wrSegmentedRouting',
  providers: [
    {
      provide: WR_SEGMENTED_ROUTING,
      // eslint-disable-next-line @angular-eslint/no-forward-ref
      useExisting: forwardRef(() => WrSegmentedRouting),
    },
  ],
})
export class WrSegmentedRouting implements WrSegmentedRoutingAdapter {
  private readonly router = inject(Router);
  private readonly locationStrategy = inject(LocationStrategy);
  private readonly route = inject(ActivatedRoute);

  /** The current URL as a signal: a relative link's target moves when the route does. */
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(e => e.urlAfterRedirects),
      startWith(this.router.url)
    ),
    { initialValue: this.router.url }
  );

  href(commands: readonly (string | number)[], link?: WrSegmentedLink): string {
    this.url();
    // `prepareExternalUrl`, as `RouterLink` does: the href is what the browser
    // uses for "open in new tab", under a hash location or a base href too.
    return this.locationStrategy.prepareExternalUrl(this.router.serializeUrl(this.tree(commands, link)));
  }

  isActive(commands: readonly (string | number)[], exact: boolean, link?: WrSegmentedLink): boolean {
    const current = this.router.lastSuccessfulNavigation()?.finalUrl ?? this.router.parseUrl(this.url());
    return containsTree(current, this.tree(commands, link), exact ? MATCH_EXACT : MATCH);
  }

  navigate(commands: readonly (string | number)[], event: MouseEvent, link?: WrSegmentedLink): void {
    // The guard `RouterLink` applies: a middle click or a modified one belongs to the browser.
    if (event.button !== 0 || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    void this.router.navigateByUrl(this.tree(commands, link));
  }

  private tree(commands: readonly (string | number)[], link?: WrSegmentedLink): UrlTree {
    return this.router.createUrlTree([...commands], {
      relativeTo: this.route,
      queryParams: link?.queryParams,
      queryParamsHandling: link?.queryParamsHandling,
      fragment: link?.fragment,
    });
  }
}
