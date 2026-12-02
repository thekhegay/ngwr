import { Component, computed, inject, signal } from '@angular/core';

import { DOC_SECTION_TITLE } from '../doc-section/doc-section';

/** Deterministic under prerender: the id lands in `aria-controls`, and a page holds many folds. */
let docCodeFoldUid = 0;

/**
 * The source under a live demo, closed at rest behind a "Show code" strip.
 *
 * The projected `<ngwr-doc-code>` stays in the DOM while closed: the markdown
 * twins read it out of the prerendered page, and `hidden="until-found"` lets
 * the browser's find-in-page reach it, opening the fold on a match.
 *
 * @example
 * ```html
 * <ngwr-doc-code-fold>
 *   <ngwr-doc-code [files]="files" />
 * </ngwr-doc-code-fold>
 * ```
 */
@Component({
  selector: 'ngwr-doc-code-fold',
  templateUrl: './doc-code-fold.html',
  styleUrl: './doc-code-fold.scss',
  host: { class: 'wr-not-typeset' },
})
export class DocCodeFoldComponent {
  private readonly sectionTitle = inject(DOC_SECTION_TITLE, { optional: true });

  protected readonly panelId = `ngwr-doc-code-fold-${++docCodeFoldUid}`;
  protected readonly open = signal(false);
  protected readonly text = computed(() => (this.open() ? 'Hide code' : 'Show code'));

  /** Starts with the visible text, so speech input can still call the button by it. */
  protected readonly label = computed(() => {
    const title = this.sectionTitle?.();
    return title ? `${this.text()}: ${title}` : null;
  });
}
