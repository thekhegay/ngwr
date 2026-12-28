import { type Direction } from '@angular/cdk/bidi';
import { DOCUMENT, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';

import { filter } from 'rxjs';

import { ChevronDown, Search, Settings } from 'lucide';
import { WrBurger } from 'ngwr/burger';
import { WrButton } from 'ngwr/button';
import { WrCommandPalette, type WrCommandItem } from 'ngwr/command-palette';
import { WrDensity, type WrDensityValue } from 'ngwr/density';
import { WrDrawer } from 'ngwr/drawer';
import { WrDropdown, WrDropdownItem, WrDropdownMenu } from 'ngwr/dropdown';
import { WrHotkey } from 'ngwr/hotkey';
import { wrLucideIcons, provideWrIcons, WrIcon } from 'ngwr/icon';
import { WrPopover } from 'ngwr/popover';
import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';
import { WrTheme, type WrThemeMode, type WrThemeName } from 'ngwr/theme';
import { NGWR_VERSION_TOKEN } from 'ngwr/version';

import { Sidebar } from '../../_layout/sidebar/sidebar';
import { NGWR_PACKAGE } from '../../docs/package-spec';

import { SITE_THEMES } from '#core/constants/themes';
import { QUALITY } from '#core/generated/quality';
import { BRAND_ICONS } from '#core/icons';
import { DocsSearch, SiteDirection, WornTheme } from '#core/services';
import { ROUTES, wrPath } from '#routes';

/**
 * The branch the StackBlitz starter opens from: `next` while the site documents
 * a prerelease, `main` once it is stable. Read off `NGWR_PACKAGE` rather than
 * the version, so the install snippets and the playground switch on one rule —
 * the npm dist-tag and the branch share the name `next`.
 */
const STARTER_BRANCH = NGWR_PACKAGE.endsWith('@next') ? 'next' : 'main';

interface NavLink {
  readonly url: string;
  readonly label: string;
}

interface ActionLink {
  readonly url: string;
  readonly icon: string;
  readonly modifier: string;
  readonly label: string;
}

/**
 * Where each first-open suggestion goes. Kept beside the list rather than inside
 * it so the paths stay checkable against `#routing` at a glance — a suggestion
 * pointing at a route that no longer exists fails silently, as a click that
 * lands on the 404 shell.
 */
const SUGGESTION_ROUTES: Readonly<Record<string, string>> = {
  's:install': wrPath(ROUTES.docs, ROUTES.docs.installation),
  's:forms': wrPath(ROUTES.guides, ROUTES.guides.forms),
  's:theming': wrPath(ROUTES.guides, ROUTES.guides.theming),
  's:components': wrPath(ROUTES.reference, ROUTES.reference.components),
  's:migration': wrPath(ROUTES.docs, ROUTES.docs.migration),
};

/** First major whose docs snapshot is served: older ones ship code the library has since removed. */
const OLDEST_ARCHIVED_MAJOR = 15;

/** Archived majors, newest first: v15 … v(current − 1). */
function archivedMajors(current: number): readonly number[] {
  return Array.from({ length: Math.max(0, current - OLDEST_ARCHIVED_MAJOR) }, (_, i) => current - 1 - i);
}

/** The newest stable release of a major, e.g. `15.6.0`. */
function releaseOf(major: number): string {
  return (QUALITY.lastReleaseByMajor as Readonly<Record<number, string | undefined>>)[major] ?? String(major);
}

interface DocVersion {
  readonly label: string;
  readonly url: string;
  readonly active: boolean;
}

function docVersionList(version: string, next: boolean): readonly DocVersion[] {
  const major = Number(version.split('.')[0]);
  // The next major is served from its own host, so its links back are absolute.
  const stable = next ? 'https://ngwr.dev' : '';
  const archived = (current: number): DocVersion[] =>
    archivedMajors(current).map(v => ({ label: releaseOf(v), url: `${stable}/v${v}/`, active: false }));
  return next
    ? [
        { label: 'next', url: '/', active: true },
        { label: `${releaseOf(major - 1)} · latest`, url: `${stable}/`, active: false },
        ...archived(major - 1),
      ]
    : [{ label: `${version} · latest`, url: '/', active: true }, ...archived(major)];
}

function themeLabel(name: WrThemeName | null): string {
  return SITE_THEMES.find(theme => theme.value === name)?.label ?? 'Default';
}

@Component({
  selector: 'ngwr-header',
  templateUrl: './header.html',
  styleUrl: './header.scss',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    Sidebar,
    WrBurger,
    WrButton,
    WrCommandPalette,
    WrDrawer,
    WrIcon,
    WrDropdown,
    WrDropdownItem,
    WrDropdownMenu,
    WrPopover,
    WrSegmented,
  ],
  providers: [
    provideWrIcons([
      ...BRAND_ICONS,
      ...wrLucideIcons({ settings: Settings, 'chevron-down': ChevronDown, search: Search }),
    ]),
  ],
})
export class Header {
  private readonly docsSearch = inject(DocsSearch);
  private readonly router = inject(Router);

  /** Palette state. Opens from the header button or the palette's own `mod+k`. */
  protected readonly searchOpen = signal(false);
  protected readonly searchQuery = signal('');
  protected readonly searching = signal(false);

  private readonly hits = signal<readonly WrCommandItem[]>([]);

  /**
   * What the palette shows. An empty query has no results by construction — the
   * index is only asked once something is typed — so an untouched palette would
   * open as a blank box. These are the pages people actually arrive looking for,
   * and they double as a legend for what the search can reach.
   */
  protected readonly searchResults = computed<readonly WrCommandItem[]>(() =>
    this.searchQuery().trim().length === 0 ? this.suggestions : this.hits()
  );

  private readonly suggestions: readonly WrCommandItem[] = [
    { id: 's:install', label: 'Installation', description: 'Add ngwr to an Angular app', group: 'Start here' },
    { id: 's:forms', label: 'Signal Forms', description: 'The wedge, and what it replaces', group: 'Start here' },
    { id: 's:theming', label: 'Theming', description: 'Tokens, light / dark, your own palette', group: 'Start here' },
    { id: 's:components', label: 'Components', description: 'The full catalog', group: 'Browse' },
    { id: 's:migration', label: 'Migration guide', description: 'Every step back to v6', group: 'Browse' },
  ].map(item => ({ ...item, action: (): void => void this.router.navigate([SUGGESTION_ROUTES[item.id]]) }));

  /**
   * Which query owns the panel. The service already aborts the previous request,
   * but an aborted `fetch` still settles — as an empty result — and it can do so
   * AFTER a newer query has started, which would blank the panel and lower the
   * spinner under the search that is actually running. The counter is what makes
   * a late answer harmless rather than merely unlikely.
   */
  private searchSeq = 0;

  /**
   * Runs on `(searchChange)`, which the palette debounces — so this is one
   * request per settled query rather than one per keystroke. That matters here
   * beyond politeness: the search plan is metered per request.
   */
  protected async onSearch(query: string): Promise<void> {
    const mine = ++this.searchSeq;

    if (query.trim().length === 0) {
      this.hits.set([]);
      this.searching.set(false);
      return;
    }

    this.searching.set(true);
    const items = await this.docsSearch.search(query);
    if (mine !== this.searchSeq) return;

    this.hits.set(items);
    this.searching.set(false);
  }

  /**
   * The settings panel's name. Bound rather than written as a static
   * `ariaLabel="…"`, which would also land on the button as a stray
   * `arialabel` attribute.
   */
  protected readonly settingsLabel = 'Settings';
  protected readonly theme = inject(WrTheme);
  protected readonly density = inject(WrDensity);
  protected readonly direction = inject(SiteDirection);

  /** The full version (e.g. `15.6.0`), shown on the version-switcher trigger. */
  protected readonly version = String(inject(NGWR_VERSION_TOKEN));

  /** A prerelease is the next major, deployed at next.ngwr.dev beside the previous major's stable site. */
  protected readonly next = this.version.includes('-');

  /**
   * Documentation versions, each a separate static deployment. The live site is
   * `latest`; older majors are archived snapshots served from a versioned path
   * (so these are full-page `href` links, not in-app routes).
   *
   * Derived, not listed by hand. `release-finish.yml` freezes the superseded major on
   * every major release, so the archives are exactly v15 … v(current − 1) — and a
   * hand-written list is precisely what went wrong before: v8 and v9 were
   * archived and deployed, but nobody added them here, so for two majors the
   * snapshots existed on the server with nothing linking to them. On the next
   * major, `latest` is the major below it.
   */
  protected readonly docVersions = docVersionList(this.version, this.next);

  private readonly document = inject(DOCUMENT);

  /**
   * A full-page load, because each version is its own deployment. A menu item is
   * not an anchor, so the navigation is the click's — which is also what Enter
   * and Space on the item fire.
   */
  protected openVersion(url: string): void {
    this.document.location.assign(url);
  }

  /** Mode segmented — user choice (`auto` resolves via `prefers-color-scheme`). */
  protected readonly modeOptions: readonly WrSegmentedOption<WrThemeMode>[] = [
    { value: 'auto', label: 'Auto' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];

  protected readonly themeOptions = SITE_THEMES;
  private readonly worn = inject(WornTheme).name;
  protected readonly pickedLabel = computed(() => themeLabel(this.theme.name()));
  /** The theme a theme's own page keeps whatever is picked, `null` elsewhere. */
  protected readonly wornLabel = computed(() => (this.worn() ? themeLabel(this.worn()) : null));

  /**
   * Direction segmented — the switch that makes RTL reviewable at all.
   * `SiteDirection` moves both halves (the document `dir` and the CDK's
   * `Directionality`) together and remembers the pick across reloads.
   */
  protected readonly directionOptions: readonly WrSegmentedOption<Direction>[] = [
    { value: 'ltr', label: 'LTR' },
    { value: 'rtl', label: 'RTL' },
  ];

  /** Density segmented — sm / md / lg (the `touch` step is omitted here). */
  protected readonly densityOptions: readonly WrSegmentedOption<WrDensityValue>[] = [
    { value: 'sm', label: 'sm' },
    { value: 'md', label: 'md' },
    { value: 'lg', label: 'lg' },
  ];

  protected readonly routes = ROUTES;
  /**
   * Five doors, ordered by what the reader is doing. The previous thirteen
   * mirrored how the code is organised (Components / Directives / Pipes /
   * Services / Utils…), which is not a question anyone arrives with — those
   * are all one thing now, `Reference`, and you reach them from the guide for
   * the job you are actually doing.
   */
  protected readonly nav: readonly NavLink[] = [
    { url: wrPath(ROUTES.docs), label: ROUTES.docs.title },
    { url: wrPath(ROUTES.guides), label: ROUTES.guides.title },
    { url: wrPath(ROUTES.reference), label: ROUTES.reference.title },
    { url: wrPath(ROUTES.icons), label: ROUTES.icons.title },
    { url: wrPath(ROUTES.charts), label: ROUTES.charts.title },
    { url: wrPath(ROUTES.animations), label: ROUTES.animations.title },
    { url: wrPath(ROUTES.themes), label: ROUTES.themes.title },
  ];
  protected readonly actions: readonly ActionLink[] = [
    { url: 'https://github.com/thekhegay/ngwr', icon: 'github', modifier: 'github', label: 'GitHub' },
    { url: 'https://www.npmjs.com/package/ngwr', icon: 'npm', modifier: 'npm', label: 'npm' },
    // Replaces the Playground page: the same thing, run where a reader can
    // actually edit it, instead of a tile on a docs site pretending to.
    {
      url: `https://stackblitz.com/github/thekhegay/ngwr/tree/${STARTER_BRANCH}/projects/starter?file=src/app/app.ts`,
      icon: 'stackblitz',
      modifier: 'stackblitz',
      label: 'Playground on StackBlitz',
    },
  ];

  /**
   * The menu sheet. Below `xl` it holds the inline nav, which collapses to a
   * burger there; below `md` it is the one menu, with the section list, the
   * settings and the external links the header drops.
   */
  protected readonly menuOpen = signal(false);

  /** The section list inside the sheet, there once the deferred block has loaded. */
  private readonly sectionNav = viewChild<Sidebar>('sectionNav');

  /** Segmented emits `T | null`; the panel's options are never null, so just guard. */
  protected onModeChange(mode: WrThemeMode | null): void {
    if (mode) this.theme.set(mode);
  }

  protected onDensityChange(density: WrDensityValue | null): void {
    if (density) this.density.set(density);
  }

  protected onDirectionChange(direction: Direction | null): void {
    if (direction) this.direction.set(direction);
  }

  /**
   * Publish the header's rendered height as `--ngwr-header-height` on
   * `<html>` so descendants (sticky sidebar, scroll-padding, etc.) can
   * react to the actual measured value instead of a hard-coded `4rem`.
   *
   * ResizeObserver fires on every layout-affecting change (responsive
   * wrap, font-loading shift, mobile chrome resize) and writes the
   * current `offsetHeight` in `px`. Cleared on destroy so a stale value
   * doesn't leak.
   */
  constructor() {
    // Open the menu on the current row of the section list. After render: the
    // drawer moves its content into the overlay as it opens.
    const injector = inject(Injector);
    effect(() => {
      const nav = this.sectionNav();
      if (!this.menuOpen() || !nav) return;
      afterNextRender(() => nav.revealCurrent(), { injector });
    });

    // Close the menu once the picked page has loaded.
    this.router.events
      .pipe(
        filter(e => e instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(() => this.menuOpen.set(false));

    const platformId = inject(PLATFORM_ID);
    if (!isPlatformBrowser(platformId)) return;

    // The palette loads on first use, so the chord is bound here and the palette's own is off.
    const hotkey = inject(WrHotkey).bind(
      'mod+k',
      event => {
        event.preventDefault();
        this.searchOpen.update(v => !v);
      },
      { allowInInput: true }
    );

    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const root = document.documentElement;

    const publish = (): void => {
      root.style.setProperty('--ngwr-header-height', `${host.offsetHeight}px`);
    };

    const observer = new ResizeObserver(publish);
    observer.observe(host);
    publish();

    inject(DestroyRef).onDestroy(() => {
      hotkey.unbind();
      observer.disconnect();
      root.style.removeProperty('--ngwr-header-height');
    });
  }
}
