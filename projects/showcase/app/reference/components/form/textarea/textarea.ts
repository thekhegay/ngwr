import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { WrTextarea } from 'ngwr/textarea';

import TextareaPreview from './textarea.preview';

import {
  DocApiComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-textarea-page',
  templateUrl: './textarea.html',
  imports: [
    TextareaPreview,
    DocOverviewComponent,
    FormsModule,
    WrTextarea,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocApiComponent,
  ],
})
export default class TextareaComponent {
  protected readonly text = signal('Call the supplier back before Friday.');
  protected readonly autoText = signal('Type to see autosize…');
  protected readonly clearText = signal('Clear me');

  protected readonly snippets = {
    basic: `<wr-textarea placeholder="Notes" [(value)]="text" />`,
    rows: `<wr-textarea [rows]="5" />`,
    autosize: `<wr-textarea autosize [maxRows]="6" [(value)]="text" />`,
    clearable: `<wr-textarea clearable [(value)]="text" />
<wr-textarea [loading]="saving()" [(value)]="draft" />`,
    rounded: `<wr-textarea rounded placeholder="Rounded" />`,
    fixed: `<wr-textarea [resizable]="false" [rows]="4" placeholder="No resize handle" />`,
  };

  protected readonly api = API.WrTextarea;
}
