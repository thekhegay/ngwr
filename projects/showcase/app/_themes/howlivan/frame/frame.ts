import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { booleanAttribute, Component, input, output } from '@angular/core';

import { Picture } from '../picture/picture';
import type { PictureName } from '../pictures';

/**
 * A window that lies in the page. It wears the classes of `ngwr/window`, whose
 * windows float over the page, so the theme dresses both. With `cdkDrag` on it
 * the title bar moves it.
 */
@Component({
  selector: 'ngwr-howlivan-frame',
  templateUrl: './frame.html',
  styleUrl: './frame.scss',
  imports: [CdkDragHandle, Picture],
  host: {
    class: 'ngwr-frame wr-window wr-window--os-windows',
    role: 'region',
    '[class.ngwr-frame--still]': 'still()',
    '[class.wr-window--inactive]': '!live()',
    '[attr.aria-label]': 'caption()',
  },
})
export class Frame {
  readonly caption = input.required<string>();
  readonly picture = input.required<PictureName>();
  /** The window at work: its bar is blue, the rest are grey. */
  readonly live = input(true);
  /** It takes the whole desk. */
  readonly wide = input(false);
  /** It stays where it is, and its three buttons are only drawn. */
  readonly still = input(false, { transform: booleanAttribute });

  readonly minimize = output();
  readonly maximize = output();
  readonly shut = output();
}
