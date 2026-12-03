import { Component, signal } from '@angular/core';

import { WrEditor, type WrEditorValue } from 'ngwr/editor';

@Component({
  selector: 'ngwr-editor-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrEditor],
  template: `<wr-editor ariaLabel="Agenda" placeholder="What is on the agenda?" [(value)]="agenda" />`,
})
export default class EditorPreview {
  protected readonly agenda = signal<WrEditorValue>({
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Agenda' }] },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Budget', marks: [{ type: 'strong' }] },
          { type: 'text', text: ' review, then the hiring plan.' },
        ],
      },
    ],
  });
}
