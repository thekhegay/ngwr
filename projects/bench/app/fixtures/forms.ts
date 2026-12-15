import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FormField, email, form, metadata, minLength, required, schema } from '@angular/forms/signals';

import { WrCheckbox, WrCheckboxGroup } from 'ngwr/checkbox';
import { WrEditor, type WrEditorValue } from 'ngwr/editor';
import { WrFileUpload } from 'ngwr/file-upload';
import { WR_FIELD, WrFormField } from 'ngwr/form';
import { WrInput, WrInputGroup, WrInputPrefix, WrInputSuffix, WrPasswordToggle } from 'ngwr/input';
import { WrInputNumber } from 'ngwr/input-number';
import { WrInputOtp } from 'ngwr/input-otp';
import { WrKnob } from 'ngwr/knob';
import { WrRadio, WrRadioGroup } from 'ngwr/radio';
import { WrRating } from 'ngwr/rating';
import { WrSchemaForm } from 'ngwr/schema-form';
import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';
import { WrSlider, type WrSliderValue } from 'ngwr/slider';
import { WrSwitch } from 'ngwr/switch';
import { WrTextarea } from 'ngwr/textarea';

import { options } from '../data';
import { clear, click, drag, press, q, type } from '../dom';
import { type BenchFixture, fixture } from '../fixture';

function all(host: HTMLElement, selector: string): HTMLElement[] {
  return Array.from(host.querySelectorAll<HTMLElement>(selector));
}

function transferOf(names: readonly string[]): DataTransfer {
  const transfer = new DataTransfer();
  for (const name of names) transfer.items.add(new File(['x'], name));
  return transfer;
}

function typeInto(surface: HTMLElement, text: string): void {
  const paragraph = q(surface, 'p');
  let node = paragraph.firstChild;
  if (node?.nodeType !== Node.TEXT_NODE) node = paragraph.insertBefore(document.createTextNode(''), node);
  node.nodeValue = `${node.nodeValue ?? ''}${text}`;
  surface.focus();
  document.getSelection()?.collapse(node, node.nodeValue.length);
  document.dispatchEvent(new Event('selectionchange'));
}

@Component({
  selector: 'bench-input',
  imports: [FormsModule, WrFormField, WrInput, WrInputGroup, WrInputPrefix, WrInputSuffix, WrPasswordToggle],
  template: `
    <div style="display: grid; gap: 12px; width: 420px">
      <wr-form-field label="Full name" required>
        <wr-input-group clearable>
          <input wrInput placeholder="Full name" autocomplete="off" [(ngModel)]="name" />
        </wr-input-group>
      </wr-form-field>
      <wr-form-field label="Work email" hint="We send the invoice here.">
        <wr-input-group clearable>
          <input wrInput type="email" placeholder="Work email" autocomplete="off" [(ngModel)]="mail" />
        </wr-input-group>
      </wr-form-field>
      <wr-form-field label="Budget">
        <wr-input-group>
          <span wrInputPrefix>$</span>
          <input wrInput placeholder="Budget" autocomplete="off" [(ngModel)]="budget" />
          <span wrInputSuffix>USD</span>
        </wr-input-group>
      </wr-form-field>
      <wr-form-field label="Website">
        <wr-input-group>
          <span wrInputPrefix>https://</span>
          <input wrInput placeholder="example.com" autocomplete="off" [(ngModel)]="site" />
        </wr-input-group>
      </wr-form-field>
      <wr-form-field label="Password">
        <wr-input-group>
          <input
            #pw
            wrInput
            type="password"
            placeholder="Password"
            autocomplete="new-password"
            [(ngModel)]="password"
          />
          <wr-password-toggle [for]="pw" />
        </wr-input-group>
      </wr-form-field>
      <wr-form-field label="Search">
        <wr-input-group rounded>
          <input wrInput placeholder="Search people" autocomplete="off" [(ngModel)]="query" />
        </wr-input-group>
      </wr-form-field>
    </div>
  `,
})
class InputForm {
  protected readonly name = signal('');
  protected readonly mail = signal('');
  protected readonly budget = signal('');
  protected readonly site = signal('');
  protected readonly password = signal('');
  protected readonly query = signal('');
}

@Component({
  selector: 'bench-input-number',
  imports: [WrInputNumber],
  template: `<wr-input-number
    style="width: 200px"
    ariaLabel="Seats"
    prefix="$"
    suffix="/ seat"
    [min]="0"
    [max]="500"
    [step]="5"
    [(value)]="seats"
  />`,
})
class InputNumber {
  protected readonly seats = signal<number | null>(20);
}

@Component({
  selector: 'bench-input-otp',
  imports: [WrInputOtp],
  template: `<wr-input-otp ariaLabel="Verification code" [length]="6" [(value)]="code" />`,
})
class InputOtp {
  protected readonly code = signal('');
}

@Component({
  selector: 'bench-textarea',
  imports: [WrTextarea],
  template: `<wr-textarea
    style="width: 420px"
    ariaLabel="Notes"
    placeholder="Notes for the team"
    autosize
    clearable
    [rows]="2"
    [maxRows]="8"
    [(value)]="notes"
  />`,
})
class Textarea {
  protected readonly notes = signal('');
}

@Component({
  selector: 'bench-slider',
  imports: [WrSlider],
  template: `
    <div style="display: grid; gap: 32px; width: 420px; padding: 24px 0">
      <wr-slider ariaLabel="Volume" [min]="0" [max]="100" [(value)]="volume" />
      <wr-slider
        ariaLabel="Price"
        upperLabel="Maximum price"
        range
        [min]="0"
        [max]="1000"
        [step]="50"
        [(value)]="price"
      />
    </div>
  `,
})
class Slider {
  protected readonly volume = signal<WrSliderValue>(30);
  protected readonly price = signal<WrSliderValue>([200, 700]);
}

@Component({
  selector: 'bench-rating',
  imports: [WrRating],
  template: `<wr-rating ariaLabel="Rating" [count]="5" [(value)]="stars" />`,
})
class Rating {
  protected readonly stars = signal<number | null>(2);
}

@Component({
  selector: 'bench-file-upload',
  imports: [WrFileUpload],
  template: `<wr-file-upload
    style="width: 420px"
    multiple
    helperText="Up to 5 files"
    [maxFiles]="5"
    [(value)]="files"
  />`,
})
class FileUpload {
  protected readonly files = signal<File | readonly File[] | null>(null);
}

interface Profile {
  name: string;
  email: string;
  website: string;
  bio: string;
  age: number;
  country: string;
  languages: string[];
  tags: string[];
  newsletter: boolean;
  darkMode: boolean;
  plan: string;
  billing: string;
  volume: number;
  rating: number | null;
  avatar: File | null;
}

const COUNTRIES = [
  { value: 'de', label: 'Germany' },
  { value: 'kz', label: 'Kazakhstan' },
  { value: 'us', label: 'United States' },
];
const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'de', label: 'German' },
  { value: 'ru', label: 'Russian' },
];
const PLANS = [
  { value: 'free', label: 'Free' },
  { value: 'team', label: 'Team' },
  { value: 'enterprise', label: 'Enterprise' },
];
const BILLING = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

@Component({
  selector: 'bench-schema-form',
  imports: [WrSchemaForm],
  template: `<wr-schema-form style="width: 860px" [field]="profile" [columns]="2" />`,
})
class SchemaForm {
  private readonly model = signal<Profile>({
    name: '',
    email: '',
    website: '',
    bio: '',
    age: 30,
    country: 'de',
    languages: ['en'],
    tags: ['ui'],
    newsletter: false,
    darkMode: false,
    plan: 'team',
    billing: 'monthly',
    volume: 40,
    rating: null,
    avatar: null,
  });

  protected readonly profile = form(
    this.model,
    schema<Profile>(path => {
      required(path.name, { message: 'Enter your name.' });
      required(path.email, { message: 'Enter your email.' });
      email(path.email, { message: 'That is not an email address.' });
      metadata(path.name, WR_FIELD, () => ({ kind: 'input', placeholder: 'Ada Lovelace' }));
      metadata(path.email, WR_FIELD, () => ({ kind: 'input', type: 'email', placeholder: 'ada@example.com' }));
      metadata(path.website, WR_FIELD, () => ({ kind: 'input', type: 'url', placeholder: 'https://example.com' }));
      metadata(path.bio, WR_FIELD, () => ({ kind: 'textarea', span: 2, hint: 'A line or two.' }));
      metadata(path.age, WR_FIELD, () => ({ kind: 'number' }));
      metadata(path.country, WR_FIELD, () => ({ kind: 'select', options: COUNTRIES }));
      metadata(path.languages, WR_FIELD, () => ({ kind: 'multiselect', options: LANGUAGES }));
      metadata(path.tags, WR_FIELD, () => ({ kind: 'tags' }));
      metadata(path.newsletter, WR_FIELD, () => ({ kind: 'checkbox', label: 'Send me the newsletter' }));
      metadata(path.darkMode, WR_FIELD, () => ({ kind: 'switch', label: 'Dark mode' }));
      metadata(path.plan, WR_FIELD, () => ({ kind: 'radio', options: PLANS }));
      metadata(path.billing, WR_FIELD, () => ({ kind: 'segmented', options: BILLING }));
      metadata(path.volume, WR_FIELD, () => ({ kind: 'slider', step: 5 }));
      metadata(path.rating, WR_FIELD, () => ({ kind: 'rating' }));
      metadata(path.avatar, WR_FIELD, () => ({ kind: 'file', span: 2 }));
    })
  );
}

const AGENDA: WrEditorValue = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Quarterly review' }] },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Budget', marks: [{ type: 'strong' }] },
        { type: 'text', text: ' review first, then the hiring plan for the platform team.' },
      ],
    },
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'Growth is ahead of the forecast in both regions and churn is flat.' }],
    },
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'Open questions go to the thread before Friday, owners are listed below.' }],
    },
  ],
};

@Component({
  selector: 'bench-editor',
  imports: [WrEditor],
  template: `<wr-editor
    style="width: 720px"
    ariaLabel="Agenda"
    placeholder="What is on the agenda?"
    [(value)]="agenda"
  />`,
})
class Editor {
  protected readonly agenda = signal<WrEditorValue>(AGENDA);
}

@Component({
  selector: 'bench-checkbox',
  imports: [WrCheckbox, WrCheckboxGroup],
  template: `
    <wr-checkbox-group [(value)]="selected">
      @for (item of items; track item.value) {
        <wr-checkbox [checkboxValue]="item.value">{{ item.label }}</wr-checkbox>
      }
    </wr-checkbox-group>
  `,
})
class Checkbox {
  protected readonly items = options(20);
  protected readonly selected = signal<unknown[]>([1]);
}

@Component({
  selector: 'bench-switch',
  imports: [WrSwitch],
  template: `<wr-switch [(checked)]="on">Email notifications</wr-switch>`,
})
class Switch {
  protected readonly on = signal(false);
}

const VIEWS: readonly WrSegmentedOption<string>[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

@Component({
  selector: 'bench-segmented',
  imports: [WrSegmented],
  template: `<div style="width: 480px"><wr-segmented block [options]="views" [(value)]="view" /></div>`,
})
class Segmented {
  protected readonly views = VIEWS;
  protected readonly view = signal<string | null>('day');
}

@Component({
  selector: 'bench-knob',
  imports: [WrKnob],
  template: `<wr-knob ariaLabel="Gain" suffix=" dB" [min]="-20" [max]="20" [(value)]="gain" />`,
})
class Knob {
  protected readonly gain = signal(0);
}

@Component({
  selector: 'bench-radio',
  imports: [WrRadio, WrRadioGroup],
  template: `
    <wr-radio-group [(value)]="plan">
      <wr-radio value="free">Free</wr-radio>
      <wr-radio value="team">Team</wr-radio>
      <wr-radio value="enterprise">Enterprise</wr-radio>
    </wr-radio-group>
  `,
})
class Radio {
  protected readonly plan = signal<string | null>('free');
}

interface Account {
  username: string;
  email: string;
}

@Component({
  selector: 'bench-form',
  imports: [FormField, WrFormField, WrInput],
  template: `
    <div style="display: grid; gap: 12px; width: 420px">
      <wr-form-field label="Username" hint="At least 3 characters." required>
        <input wrInput placeholder="Username" autocomplete="off" [formField]="account.username" />
      </wr-form-field>
      <wr-form-field label="Email" required>
        <input wrInput type="email" placeholder="Email" autocomplete="off" [formField]="account.email" />
      </wr-form-field>
    </div>
  `,
})
class SignalForm {
  private readonly model = signal<Account>({ username: '', email: '' });

  protected readonly account = form(
    this.model,
    schema<Account>(path => {
      required(path.username, { message: 'Pick a username.' });
      minLength(path.username, 3, { message: 'Use at least 3 characters.' });
      required(path.email, { message: 'Enter your email.' });
      email(path.email, { message: 'That is not an email address.' });
    })
  );
}

export const FORM_FIXTURES: readonly BenchFixture[] = [
  fixture('forms/input', InputForm, {
    typeName: (_, host) => type(q<HTMLInputElement>(host, 'input[placeholder="Full name"]'), 'Mira Okafor'),
    typeEmail: (_, host) => type(q<HTMLInputElement>(host, 'input[placeholder="Work email"]'), 'mira@acme.dev'),
    clearName: (_, host) => click(q(host, '.wr-input-group__clear')),
    reveal: (_, host) => click(q(host, '.wr-input-group__toggle')),
    hide: (_, host) => click(q(host, '.wr-input-group__toggle')),
  }),
  fixture('forms/input-number', InputNumber, {
    type: (_, host) => {
      const field = q<HTMLInputElement>(host, 'input');
      clear(field);
      type(field, '42');
    },
    stepUp: (_, host) => click(q(host, '.wr-input-number__step')),
    arrowUp: (_, host) => press('ArrowUp', q(host, 'input')),
  }),
  fixture('forms/input-otp', InputOtp, {
    type: (_, host) => {
      all(host, '.wr-input-otp__cell').forEach((cell, index) => type(cell as HTMLInputElement, String(index + 1)));
    },
    erase: (_, host) => clear(all(host, '.wr-input-otp__cell')[5] as HTMLInputElement),
    backspace: (_, host) => press('Backspace', all(host, '.wr-input-otp__cell')[5]),
  }),
  fixture('forms/textarea', Textarea, {
    type: (_, host) => {
      const line = 'The release moves to Thursday because the audit needs one more pass over the billing export.\n';
      type(q<HTMLTextAreaElement>(host, 'textarea'), line.repeat(3));
    },
    clear: (_, host) => clear(q<HTMLTextAreaElement>(host, 'textarea')),
  }),
  fixture('forms/slider', Slider, {
    arrows: (_, host) => {
      const thumb = q(host, '.wr-slider__thumb--low');
      for (let i = 0; i < 5; i++) press('ArrowRight', thumb);
    },
    drag: (_, host) => {
      const thumb = q(host, '.wr-slider__thumb--low');
      const { left, top, width, height } = thumb.getBoundingClientRect();
      const y = top + height / 2;
      drag(thumb, [left + width / 2, y], [left + width / 2 + 120, y]);
    },
    rangeArrows: (_, host) => {
      const thumb = q(host, '.wr-slider__thumb--high');
      for (let i = 0; i < 3; i++) press('ArrowLeft', thumb);
    },
  }),
  fixture('forms/rating', Rating, {
    click: (_, host) => click(all(host, '.wr-rating__slot')[3]),
    arrows: (_, host) => {
      const row = q(host, '.wr-rating__row');
      press('ArrowLeft', row);
      press('ArrowLeft', row);
      press('ArrowRight', row);
    },
  }),
  fixture('forms/file-upload', FileUpload, {
    drop: (_, host) =>
      q(host, '.wr-file-upload__zone').dispatchEvent(
        new DragEvent('drop', {
          bubbles: true,
          cancelable: true,
          dataTransfer: transferOf(['report.pdf', 'budget.xlsx']),
        })
      ),
    pick: (_, host) => {
      const picker = q<HTMLInputElement>(host, '.wr-file-upload__picker');
      picker.files = transferOf(['notes.txt']).files;
      picker.dispatchEvent(new Event('change', { bubbles: true }));
    },
    remove: (_, host) => click(q(host, '.wr-file-upload__remove')),
  }),
  fixture('forms/schema-form', SchemaForm, {
    typeName: (_, host) => type(q<HTMLInputElement>(host, 'input[placeholder="Ada Lovelace"]'), 'Mira Okafor'),
    typeEmail: (_, host) => type(q<HTMLInputElement>(host, 'input[type="email"]'), 'mira@acme.dev'),
    toggle: (_, host) => click(q(host, '.wr-switch__input')),
  }),
  fixture('forms/editor', Editor, {
    focus: (_, host) => q(host, '.wr-editor__surface').focus(),
    type: (_, host) => typeInto(q(host, '.wr-editor__surface'), ' Two more items were added.'),
    bold: (_, host) => click(q(host, '.wr-editor__tool')),
    typeBold: (_, host) => typeInto(q(host, '.wr-editor__surface'), ' Done.'),
  }),
  fixture('forms/checkbox', Checkbox, {
    toggle: (_, host) => {
      const boxes = all(host, '.wr-checkbox__input');
      for (const index of [2, 9, 16]) click(boxes[index]);
    },
  }),
  fixture('forms/switch', Switch, {
    on: (_, host) => click(q(host, '.wr-switch__input')),
    off: (_, host) => click(q(host, '.wr-switch__input')),
  }),
  fixture('forms/segmented', Segmented, {
    pick: (_, host) => click(all(host, '.wr-segmented__option')[2]),
    resize: (_, host) => void (q(host, 'div').style.width = '280px'),
    widen: (_, host) => void (q(host, 'div').style.width = '480px'),
  }),
  fixture('forms/knob', Knob, {
    arrows: (_, host) => {
      const surface = q(host, '.wr-knob__surface');
      for (let i = 0; i < 5; i++) press('ArrowUp', surface);
      press('ArrowDown', surface);
    },
  }),
  fixture('forms/radio', Radio, {
    pick: (_, host) => click(all(host, '.wr-radio__input')[1]),
    pickAgain: (_, host) => click(all(host, '.wr-radio__input')[2]),
  }),
  fixture('forms/form', SignalForm, {
    typeInvalid: (_, host) => type(q<HTMLInputElement>(host, 'input[placeholder="Username"]'), 'ab'),
    fix: (_, host) => type(q<HTMLInputElement>(host, 'input[placeholder="Username"]'), 'cd'),
    typeBadEmail: (_, host) => type(q<HTMLInputElement>(host, 'input[type="email"]'), 'nope'),
    fixEmail: (_, host) => {
      const field = q<HTMLInputElement>(host, 'input[type="email"]');
      clear(field);
      type(field, 'mira@acme.dev');
    },
  }),
];
