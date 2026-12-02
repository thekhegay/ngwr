import { Component } from '@angular/core';

import { WrImageCropper } from 'ngwr/image-cropper';

@Component({
  selector: 'ngwr-image-cropper-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrImageCropper],
  template: `<wr-image-cropper src="/images/image_1.webp" />`,
  styles: `
    /* The cropper measures its own box, and a scaled box reads smaller than it is laid out. A card gets one small enough to need no scaling. */
    :host-context(ngwr-doc-preview) wr-image-cropper {
      display: block;
      inline-size: 6.5rem;
    }
  `,
})
export default class ImageCropperPreview {}
