import { Component, computed, contentChild, contentChildren, effect, inject, input, viewChildren } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { WrAnchor, type WrAnchorLink } from 'ngwr/anchor';
import { WrShimmer } from 'ngwr/animations/shimmer';
import { WrBadge } from 'ngwr/badge';
import { WrTypography } from 'ngwr/typography';

import { DocCodeComponent } from '../doc-code/doc-code';
import type { DocCodeFile } from '../doc-code/types';
import { DocCssVarsComponent } from '../doc-css-vars/doc-css-vars';
import { DocLabelComponent } from '../doc-label/doc-label';
import { DocRichPipe, docRichToText } from '../doc-rich/doc-rich';
import { DOC_PAGE_TITLE, DocSectionComponent } from '../doc-section/doc-section';
import { DocSeeAlsoComponent } from '../doc-see-also/doc-see-also';

import { CSS_VARS, type DocCssVarRoute, type DocCssVars } from '#core/generated/css-vars';
import { INSTALL, type DocInstallEntry, type DocInstallRoute } from '#core/generated/install';
import { MetaService } from '#core/services';
import { depsOf, docPageOf, entryOfRoute, isOptionalLink, pageLabels, releaseLabel } from '#core/utils';

const FALLBACK_CATEGORY = 'Docs';

/**
 * Clusters whose own segment is a container rather than a category — the label
 * lives one level in (`/reference/utils/wr-clamp` → 'Utils'). The value here is
 * what a page sitting directly under the cluster gets instead.
 */
const CLUSTER_CATEGORY: Readonly<Record<string, string>> = {
  guides: 'Guides',
  reference: 'Reference',
};

const CATEGORY_BY_SEGMENT: Readonly<Record<string, string>> = {
  components: 'Components',
  charts: 'Charts',
  docs: 'Docs',
  directives: 'Directives',
  icons: 'Icons',
  pipes: 'Pipes',
  services: 'Services',
  translations: 'Translations',
  interfaces: 'Interfaces',
  typography: 'Typography',
  tokens: 'Design tokens',
  utils: 'Utils',
  validators: 'Validators',
};

/**
 * Top-level documentation page shell.
 *
 * Renders the page header (label chips, title, description) and projects
 * the page content below. Wires up `MetaService` automatically — pages
 * don't need to set the title, description, keywords, or canonical URL.
 *
 * **Category** — the document-title category (e.g. "Components", "Utils") is
 * derived from the URL by default, so per-page boilerplate stays minimal. It is
 * the CLUSTER segment that decides: `icons` / `start` sit at the
 * top level and name themselves, while `reference` and `guides` are containers
 * and the label comes from the segment under them. Override `[category]` only
 * for the rare page that needs a forced label.
 *
 * @example
 * ```html
 * <ngwr-doc-page
 *   title="Badge"
 *   description="Small status indicator with color variants."
 *   [keywords]="['badge', 'wr-badge']"
 *   [labels]="['Component', 'CDK Overlay']"
 * >
 *   <ngwr-doc-section title="Basic usage">...</ngwr-doc-section>
 * </ngwr-doc-page>
 * ```
 */
interface DepsItem {
  readonly text: string;
  readonly url?: string;
  readonly note?: string;
}

interface DepsRow {
  readonly label: string;
  readonly items: readonly DepsItem[];
}

@Component({
  imports: [
    DocCodeComponent,
    DocCssVarsComponent,
    DocLabelComponent,
    DocRichPipe,
    DocSectionComponent,
    DocSeeAlsoComponent,
    RouterLink,
    WrShimmer,
    WrAnchor,
    WrBadge,
    WrTypography,
  ],
  selector: 'ngwr-doc-page',
  templateUrl: './doc-page.html',
  styleUrl: './doc-page.scss',
  // `title` is an input, and a static attribute that feeds an input is still written
  // onto the host, where the browser shows it as a native tooltip over the whole
  // page or section.
  host: { '[attr.title]': 'null', '[class.no-toc]': '!toc()' },
  providers: [{ provide: DOC_PAGE_TITLE, useFactory: () => inject(DocPageComponent).title }],
})
export class DocPageComponent {
  /**
   * "On this page", built from the sections the page renders.
   *
   * Two sources, because the shell renders some of the sections itself:
   * `contentChildren` sees what the PAGE projected, `viewChildren` the
   * Installation, CSS-variables and Dependencies blocks this template adds.
   *
   * Order follows the DOM: Installation first, the page's own sections next,
   * then CSS variables and Dependencies — which is why the view list is split
   * around the projected one rather than concatenated after it.
   */
  private readonly projected = contentChildren(DocSectionComponent);
  private readonly own = viewChildren(DocSectionComponent);

  protected readonly tocLinks = computed<readonly WrAnchorLink[]>(() => {
    const shell = this.own();
    const install = shell.filter(s => s.title() === 'Installation');
    const tail = shell.filter(s => s.title() === 'CSS variables' || s.title() === 'Dependencies');
    const all = [...install, ...this.projected(), ...tail];
    return all.map(s => ({ id: s.anchorId(), label: s.title() }));
  });

  /** Page title. Used as the H1 and in the document title. */
  readonly title = input.required<string>();

  /** Short page description. Used as the lede and meta description. */
  readonly description = input<string | null>(null);

  /** Page-scoped keywords appended to the global set. */
  readonly keywords = input<readonly string[]>([]);

  /** Decorative chips shown above the title (e.g. "Component", "Standalone"). */
  readonly labels = input<readonly string[]>([]);

  /**
   * The library version this page's subject FIRST SHIPPED IN — `'14.5.0'`.
   * Absent (the default) prints nothing, which is what almost every page does.
   *
   * **The page is the source of that fact.** Nothing in `projects/lib` carries
   * an `@since` tag, so there is no history to derive one from, and git cannot
   * supply it either — a renamed entry point looks new the day it moves. So only
   * a page that DECLARES a version gets the line, and the silence everywhere
   * else is the escape hatch rather than a backlog.
   *
   * It is also the one string behind the nav's "new" mark:
   * `pnpm gen:api-docs` reads this attribute out of the template into
   * `#core/generated/since`, and the sidebar and the cluster index pages mark a
   * link whose version is on the current major. Write it as a plain
   * attribute — a bound `[since]` cannot be read by that scan, and
   * `pnpm check:api-docs` fails on one rather than letting the mark go missing.
   *
   * @example
   * ```html
   * <ngwr-doc-page title="Graph" since="14.5.0"> … </ngwr-doc-page>
   * ```
   */
  readonly since = input<string | null>(null);

  /**
   * The library version this page's subject last changed its PUBLIC API in —
   * an input, an output, an export, a token, or the entry point's own path —
   * `'15.0.0'`. Prints "Updated in v15" beside the title, and the nav marks the
   * row `Updated` while that version is on the current major, the same expiring
   * rule as {@link since}. A restyle or a bug fix is not an update; a change a
   * consumer has to act on is.
   *
   * A plain attribute, read by `pnpm gen:api-docs` into `#core/generated/since`
   * for the same reason as `since`. Never a version no later than `since`: the
   * generator refuses it.
   *
   * @example
   * ```html
   * <ngwr-doc-page title="Bar Chart" updated="15.0.0"> … </ngwr-doc-page>
   * ```
   */
  readonly updated = input<string | null>(null);

  /** Whether the page keeps the "On this page" column. A catalog of cards gives it up for width. */
  readonly toc = input(true);

  /**
   * Override the auto-derived category. Pass `null` to use the URL-derived
   * value (default behaviour). The derived value comes from the cluster
   * segment, mapped via {@link CATEGORY_BY_SEGMENT}.
   */
  readonly category = input<string | null>(null);

  private readonly router = inject(Router);
  private readonly meta = inject(MetaService);

  protected readonly resolvedCategory = computed(() => this.category() ?? this.deriveCategoryFromUrl());

  /**
   * "Added in v14.5", or `null` when the page declares nothing.
   *
   * A whole phrase rather than a bare version, because it sits in the chip row
   * beside "Component" and "Standalone": those are what the thing IS, and a
   * lone "v14.5" among them reads as another one of those. It is also the chip's
   * accessible text, and it stays OUT of the `<h1>` so the heading's own name
   * remains the page title.
   */
  protected readonly addedIn = computed(() => {
    const version = this.since();
    return version ? `Added in ${releaseLabel(version)}` : null;
  });

  /** "Updated in v15", or `null`. The same chip as {@link addedIn}, for the same reasons. */
  protected readonly updatedIn = computed(() => {
    const version = this.updated();
    return version ? `Updated in ${releaseLabel(version)}` : null;
  });

  /**
   * The `--wr-*` hooks this page's component publishes, or `null` for a route
   * that documents no entry point.
   *
   * Rendered by the shell rather than asked for per page, and that is the point
   * rather than a convenience. A component's own custom properties are the
   * sanctioned, non-breaking way to restyle it, and until this section existed
   * they were catalogued nowhere — so a consumer who could not find a hook
   * overrode the internal BEM class instead, against a stability statement that
   * did not intend to cover those. A per-page opt-in would have reproduced the
   * gap one page at a time; here a component with hooks cannot ship without
   * them listed. The catalogue is written by `pnpm gen:css-vars` from the
   * library's stylesheets, so a renamed hook moves on the next build.
   */
  /**
   * The two halves of an installation, rendered by the SHELL.
   *
   * The import was always here, written by hand on 128 pages. The `@use` was
   * on none of them — and v15 is the release that made it load-bearing, by
   * removing the `@use 'ngwr'` umbrella. A page that shows only the import
   * teaches half an installation, and the half it omits fails silently: the
   * component renders, unstyled, with nothing in the build or the console.
   *
   * Generated from the page's own imports (`#core/generated/install`), so the
   * recipe cannot disagree with the page it sits on, and a component that
   * moves entry point carries its install line with it.
   */
  /** A page that writes its own `<ngwr-doc-see-also>`; the shell adds one otherwise. */
  protected readonly ownSeeAlso = contentChild(DocSeeAlsoComponent);

  /** The Dependencies table: what the documented entry point needs and what uses it. */
  protected readonly deps = computed<readonly DepsRow[] | null>(() => {
    const d = depsOf(entryOfRoute(this.router.url));
    if (!d) return null;
    const link = (ep: string): DepsItem => {
      const page = docPageOf(ep);
      return page ? { text: page.title, url: `/${page.route}` } : { text: `ngwr/${ep}` };
    };
    const rows: DepsRow[] = [];
    for (const p of d.peers) {
      const note = p.optional ? 'optional peer' : undefined;
      if (p.pkg === '@angular/cdk') rows.push({ label: 'Angular CDK', items: p.parts.map(part => ({ text: part })) });
      else if (p.pkg === 'prosemirror')
        rows.push({
          label: 'ProseMirror',
          items: [{ text: 'prosemirror-*', note: `${p.parts.length} packages${p.optional ? ', optional peers' : ''}` }],
        });
      else rows.push({ label: p.pkg, items: [{ text: p.pkg, note }] });
    }
    if (d.addons.length) {
      rows.push({
        label: 'Add-on',
        items: d.addons.map(a => ({
          text: `ngwr/${a.path}`,
          note: a.peers.length ? `needs ${a.peers.join(', ')}` : undefined,
        })),
      });
    }
    if (d.uses.length) rows.push({ label: 'Built on', items: d.uses.map(link) });
    if (d.usedBy.length) rows.push({ label: 'Used by', items: d.usedBy.map(link) });
    return rows.length ? rows : null;
  });

  /** The header chips: the page's kind from its route, then the traits it declares. */
  protected readonly shownLabels = computed(() => {
    const derived = pageLabels(this.router.url);
    return derived.length ? derived : this.labels();
  });

  /** Whether this page documents an opt-in part of ngwr. */
  protected readonly optional = computed(() => isOptionalLink(this.router.url));

  /** The URL with its leading and trailing slashes off — how both generated maps are keyed. */
  private readonly routeKey = computed(() => this.router.url.split(/[?#]/)[0].replace(/^\/+|\/+$/g, ''));

  protected readonly install = computed<readonly DocCodeFile[] | null>(() => {
    // `DocInstallEntry`, not a restatement of its fields. The inline shape this
    // replaces had gone stale the moment the generator grew `declarables`, and
    // a structural cast is exactly the kind that goes stale silently.
    const entries = INSTALL[this.routeKey() as DocInstallRoute] as readonly DocInstallEntry[] | undefined;
    if (!entries || entries.length === 0) return null;

    const withSymbols = entries.filter(e => e.symbols.length > 0);
    const imports = withSymbols.map(e => `import { ${e.symbols.join(', ')} } from '${e.path}';`).join('\n');
    // Only a `@Component`, `@Directive` or `@Pipe` may go in `imports: []`, so
    // a provider function or a service is imported and used elsewhere. There
    // is no footnote saying which is which any more: the recipe now carries the
    // page's OWN entry point alone, so everything in it belongs to the thing
    // the page documents, and a reader is not asked to sort a demo's
    // scaffolding out of their own installation.
    const declared = withSymbols.flatMap(e => e.declarables);

    const ts =
      declared.length > 0
        ? `import { Component } from '@angular/core';\n${imports}\n\n` +
          `@Component({ imports: [${declared.join(', ')}] })\nexport class MyComponent {}`
        : imports;

    // One line, and no `@use 'ngwr/theme'` above it: every component entry
    // loads the token layer itself, measured — `@use 'ngwr/button'` alone emits
    // the whole `:root` block, both schemes in it, and the box-sizing reset. The
    // theme line is needed only to CONFIGURE the layer, which is a different
    // recipe and lives on the theming guide.
    const styled = entries.filter(e => e.styled);
    const scss = styled.map(e => `@use '${e.path}';`).join('\n');

    const files: DocCodeFile[] = [];
    if (ts) files.push({ label: 'TS', language: 'typescript', code: ts });
    if (scss) files.push({ label: 'SCSS', language: 'scss', code: scss });
    return files.length > 0 ? files : null;
  });

  /**
   * The section's own description, which follows whether an SCSS half was
   * emitted. `ngwr/pipes`, `ngwr/validators`, `ngwr/utils` and `ngwr/date` carry
   * no `sass` condition, so there is no second half to insist on — and insisting
   * sends a careful reader looking for the line the page did not print, where
   * `@use 'ngwr/pipes'` fails the Sass build outright rather than doing nothing.
   */
  protected readonly installDescription = computed(() =>
    this.install()?.some(f => f.language === 'scss')
      ? 'Import the class, and `@use` the entry point in your global styles. Nothing warns you when the `@use` is missing.'
      : 'Import the class. This entry point has no stylesheet.'
  );

  protected readonly cssVars = computed<DocCssVars | null>(() => {
    const route = this.routeKey();
    return Object.hasOwn(CSS_VARS, route) ? CSS_VARS[route as DocCssVarRoute] : null;
  });

  /**
   * Why the section says "on the element itself, more specific than its selector".
   *
   * The library declares each default ON the block — `.wr-alert { --wr-alert-bg:
   * … }` — so a custom property inherited from `:root` or a wrapper is shadowed by
   * it, and an override there silently does nothing. A rule on the bare block loses
   * too from a global stylesheet where the component has a `styleUrl`, since Angular
   * appends that `<style>` after the linked sheet. The instruction is the one thing a
   * reader has to know before the table is usable. An entry point that declares its
   * defaults on `:root`, such as `ngwr/icon`, is the other way round, and there a
   * wrapper is exactly what works.
   */
  protected cssVarsDescription({ subpath, vars }: DocCssVars): string {
    if (vars.every(row => row.scope === ':root')) {
      return `Set these on \`:root\` in a global stylesheet, after \`${subpath}\`, or on a wrapper to reach only what is inside it: each default is declared on \`:root\` and inherits. In a component stylesheet use a wrapper, because \`:root\` matches nothing there.`;
    }
    return `Set these on the element itself, with a rule more specific than its Declared on selector. In a global stylesheet, put a class of yours on an ancestor it really has: \`<body>\` for an overlay panel, which renders outside your markup. In a component stylesheet the selector alone works, but only for an element in that component's own template. A value on a wrapper or \`:root\` is shadowed, because \`${subpath}\` declares each default on its own element.`;
  }

  constructor() {
    this.meta.setCanonicalURL();
    this.meta.setMarkdownAlternate();

    effect(() => {
      this.meta.setTitle([this.title(), this.resolvedCategory()]);

      const description = this.description();
      // Stripped, not raw: the lede renders the same string through `wrDocRich`,
      // and a `<meta>` value is read by a search result and a social card, which
      // render nothing. Left raw, 109 of 199 prerendered pages advertised their
      // own backticks — and `/reference/components/qrcode` shipped a whole
      // `[text](url)`, brackets and URL included, as its snippet.
      if (description) this.meta.setDescription(docRichToText(description));

      const keywords = this.keywords();
      if (keywords.length) this.meta.setKeywords([...keywords]);
    });
  }

  private deriveCategoryFromUrl(): string {
    // `/reference/utils/wr-clamp` → ['reference', 'utils', 'wr-clamp'].
    const [first = '', second = ''] = this.router.url.split(/[/?#]/).filter(s => s.length > 0);

    // Read the cluster before the first segment: the IA moved every page under
    // `/reference/*`, `/guides/*` and `/start/*`, and a first-segment-only
    // lookup then missed for all but `icons` — 174 prerendered
    // pages shipped `<title>… · Docs · ngwr</title>` off the fallback below,
    // which is exactly what a fallback looks like when it is doing the work.
    // A cluster page with nothing mapped under it keeps the cluster's own name.
    const cluster = CLUSTER_CATEGORY[first];
    if (cluster) return CATEGORY_BY_SEGMENT[second] ?? cluster;

    return CATEGORY_BY_SEGMENT[first] ?? FALLBACK_CATEGORY;
  }
}
