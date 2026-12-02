import { Component } from '@angular/core';

import { WrImageCropper } from 'ngwr/image-cropper';

@Component({
  selector: 'ngwr-image-cropper-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrImageCropper],
  template: `<wr-image-cropper src="/images/image_1.webp" />`,
})
export default class ImageCropperPreview {}
