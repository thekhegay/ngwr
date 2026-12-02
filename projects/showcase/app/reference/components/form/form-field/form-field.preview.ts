import { Component } from '@angular/core';

import { WrFormField } from 'ngwr/form';
import { WrInput } from 'ngwr/input';

@Component({
  selector: 'ngwr-form-field-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrFormField, WrInput],
  template: `
    <wr-form-field label="Email" hint="We'll never share it." required>
      <input wrInput type="email" placeholder="ada@example.com" />
    </wr-form-field>
  `,
})
export default class FormFieldPreview {}
