import { Component } from '@angular/core';

/**
 * The stage a component page opens with: its preview, centred, above
 * Installation. Not a section, so it has no heading and no row in "On this
 * page". The box is drawn by `showcase/styles/_demo.scss`.
 *
 * @example
 * ```html
 * <ngwr-doc-page title="Button">
 *   <ngwr-doc-overview><ngwr-button-preview /></ngwr-doc-overview>
 * </ngwr-doc-page>
 * ```
 */
@Component({
  selector: 'ngwr-doc-overview',
  host: { class: 'wr-not-typeset' },
  template: '<ng-content />',
})
export class DocOverviewComponent {}
