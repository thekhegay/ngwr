import { booleanAttribute, Component, input } from '@angular/core';

/** The cat in the cardboard box, drawn into a `<g ngwr-cat>`. Its head is 250 units wide, its middle is at 320. */
@Component({
  selector: '[ngwr-cat]',
  templateUrl: './cat.html',
  styleUrl: './cat.scss',
  host: { class: 'ngwr-cat' },
})
export class Cat {
  /** Eyes open. Asleep in the sun otherwise. */
  readonly awake = input(false, { transform: booleanAttribute });
}
