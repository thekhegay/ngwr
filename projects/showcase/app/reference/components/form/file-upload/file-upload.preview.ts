import { Component, signal } from '@angular/core';

import { WrFileUpload } from 'ngwr/file-upload';

@Component({
  selector: 'ngwr-file-upload-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrFileUpload],
  template: `<wr-file-upload [(value)]="file" />`,
})
export default class FileUploadPreview {
  protected readonly file = signal<File | null>(null);
}
