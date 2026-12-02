import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrForm, WrFormField } from 'ngwr/form';
import { WrInput } from 'ngwr/input';

@Component({
  selector: 'ngwr-form-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrButton, WrForm, WrFormField, WrInput],
  template: `
    <form wrForm>
      <wr-form-field label="Name">
        <input wrInput placeholder="Ada Lovelace" />
      </wr-form-field>
      <wr-form-field label="Email">
        <input wrInput type="email" placeholder="ada@example.com" />
      </wr-form-field>
      <button wr-btn type="button" color="primary">Create account</button>
    </form>
  `,
})
export default class FormPreview {}
