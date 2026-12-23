import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { Component, input } from '@angular/core';

/** A window that lies on the page. With `cdkDrag` on it the title bar moves it. */
@Component({
  selector: 'ngwr-kare-window',
  templateUrl: './window.html',
  styleUrl: './window.scss',
  imports: [CdkDragHandle],
})
export class Window {
  readonly caption = input.required<string>();
}
