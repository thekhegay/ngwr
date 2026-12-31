import { JsonPipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';

import { WrAvatar } from 'ngwr/avatar';
import { WrButton } from 'ngwr/button';
import { WrFormError, WrFormField } from 'ngwr/form';
import {
  WrOption,
  WrOptionGroup,
  WrOptionLeading,
  type WrOptionLeadingPlacement,
  WrSelect,
  WrSelectFooter,
  WrSelectHeader,
  WrSelectLoadError,
} from 'ngwr/select';

import SelectPreview from './select.preview';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

interface Plan {
  id: string;
  name: string;
}

function customerPage(from: number): readonly string[] {
  return Array.from({ length: 20 }, (_, i) => `Customer ${String(from + i + 1).padStart(3, '0')}`);
}

@Component({
  selector: 'ngwr-select-page',
  templateUrl: './select.html',
  imports: [
    SelectPreview,
    DocOverviewComponent,
    FormsModule,
    ReactiveFormsModule,
    JsonPipe,
    WrSelect,
    WrOption,
    WrOptionGroup,
    WrOptionLeading,
    WrSelectLoadError,
    WrSelectHeader,
    WrSelectFooter,
    WrAvatar,
    WrFormField,
    WrFormError,
    WrButton,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class SelectComponent {
  protected readonly size = signal<string | null>(null);
  protected readonly framework = signal<string | null>('angular');
  protected readonly tags = signal<readonly string[]>(['typescript', 'angular']);
  /**
   * The tag demo's own model. It used to share `tags` with the multi demo,
   * which is backed by four `<wr-option>`s — nothing prunes a multi value
   * against the registry, so a tag typed here rendered as a chip up there via
   * the `displayWith` fallback, and removing a chip up there deleted it here.
   */
  protected readonly freeTags = signal<readonly string[]>(['ngwr', 'zoneless']);
  protected readonly manyTags = signal<readonly string[]>(['typescript', 'angular', 'rxjs', 'signals']);
  protected readonly recipients = signal<readonly string[]>(['ada@ngwr.dev']);

  /** Tag-mode validator demo: reasonable email check. */
  protected readonly isEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

  protected readonly invited = signal<readonly string[]>([]);
  protected readonly inviteError = signal('');

  protected refuseInvite(text: string): void {
    this.inviteError.set(`${text} is not an email address.`);
  }

  /** Reactive-forms demo — `formControlName` on `<wr-select>`, no accessor in sight. */
  // Bound so the lint rule's unbound-method check stays satisfied.
  private readonly required = Validators.required.bind(Validators);
  protected readonly reactiveForm = new FormGroup({
    framework: new FormControl<string | null>(null, this.required),
  });

  protected submitReactive(): void {
    this.reactiveForm.markAllAsTouched();
  }

  /** Controlled demo: a fake 700 ms request that fails every other time. */
  protected readonly servedStatus = signal<string | null>('open');
  protected readonly statusState = signal('');
  private statusAttempts = 0;
  private statusTimer: ReturnType<typeof setTimeout> | null = null;

  protected saveStatus(next: unknown): void {
    if (this.statusTimer) clearTimeout(this.statusTimer);
    this.statusState.set('Saving…');
    this.statusTimer = setTimeout(() => {
      if (++this.statusAttempts % 2 === 0) {
        this.statusState.set('The request failed.');
        return;
      }
      this.servedStatus.set(next as string | null);
      this.statusState.set('');
    }, 700);
  }

  protected readonly owners = signal<readonly string[]>(['Ada', 'Grace', 'Linus']);
  protected readonly owner = signal<string | null>(null);

  protected addOwner(): void {
    const name = `Guest ${this.owners().length - 2}`;
    this.owners.update(list => [...list, name]);
    this.owner.set(name);
  }

  protected readonly snippets = {
    controlledHtml: `<wr-select controlled [value]="ticket().status" (valueRequest)="save($event)">
  <wr-option value="open">Open</wr-option>
  <wr-option value="review">In review</wr-option>
  <wr-option value="closed">Closed</wr-option>
</wr-select>`,
    controlledTs: `private readonly http = inject(HttpClient);

readonly ticket = signal<Ticket>({ id: 7, status: 'open' });

save(status: unknown): void {
  this.http
    .patch<Ticket>('/api/tickets/7', { status })
    // On an error nothing is written, so the select is still on the server's value.
    .subscribe(saved => this.ticket.set(saved));
}`,
    slots: `<wr-select #team placeholder="Pick an owner" [(value)]="owner">
  <div wrSelectHeader>People in this project</div>
  @for (name of owners(); track name) {
    <wr-option [value]="name">{{ name }}</wr-option>
  }
  <div wrSelectFooter>
    <button wr-btn size="sm" type="button" (click)="addOwner(); team.close()">Add a guest</button>
  </div>
</wr-select>`,
    openFromCode: `<wr-select #sizes [(value)]="size" (opened)="onOpened()" (closed)="onClosed()">…</wr-select>
<button wr-btn [attr.aria-expanded]="sizes.isOpen()" (click)="sizes.open()">Open</button>`,

    typed: `interface Country {
  code: string;
  name: string;
}

protected readonly countries: readonly Country[] = [...];
protected readonly country = signal<Country | null>(null);
protected readonly countryName = (country: Country): string => country.name;

<wr-select mode="search" [options]="countries" [displayWith]="countryName" [(value)]="country" />`,
    basic: `<wr-select placeholder="Pick a size" [(value)]="size">
  <wr-option value="sm">Small</wr-option>
  <wr-option value="md">Medium</wr-option>
  <wr-option value="lg">Large</wr-option>
  <wr-option value="xl" disabled>Extra large — out of stock</wr-option>
</wr-select>`,
    groups: `<wr-select [(value)]="framework">
  <wr-option-group label="Frontend">
    <wr-option value="angular">Angular</wr-option>
    <wr-option value="react">React</wr-option>
    <wr-option value="vue">Vue</wr-option>
  </wr-option-group>
  <wr-option-group label="Backend">
    <wr-option value="nest">NestJS</wr-option>
    <wr-option value="fastify">Fastify</wr-option>
  </wr-option-group>
</wr-select>`,
    optionsArray: `interface Plan {
  id: string;
  name: string;
}

protected readonly plans: readonly Plan[] = [
  { id: 'free', name: 'Free' },
  { id: 'team', name: 'Team' },
  { id: 'business', name: 'Business' },
];
protected readonly plan = signal<Plan | null>(null);
protected readonly planName = (plan: Plan): string => plan.name;

<wr-select placeholder="Pick a plan" [options]="plans" [displayWith]="planName" [(value)]="plan" />`,
    valueWith: `protected readonly planKey = signal<string | null>('team');
protected readonly planName = (plan: Plan): string => plan.name;
protected readonly planId = (plan: Plan): string => plan.id;

<wr-select
  placeholder="Pick a plan"
  [options]="plans"
  [displayWith]="planName"
  [valueWith]="planId"
  [(value)]="planKey"
/>`,
    position: `<wr-select placeholder="Opens above" position="top" [(value)]="size">
  <wr-option value="sm">Small</wr-option>
  <wr-option value="md">Medium</wr-option>
  <wr-option value="lg">Large</wr-option>
</wr-select>`,
    disabled: `<wr-select placeholder="Disabled" disabled />`,
    block: `<wr-select block placeholder="Full width" [(value)]="size">
  <wr-option value="sm">Small</wr-option>
  <wr-option value="md">Medium</wr-option>
  <wr-option value="lg">Large</wr-option>
</wr-select>`,
    multi: `<wr-select mode="multi" clearable placeholder="Pick tags" [(value)]="tags">
  <wr-option value="typescript">TypeScript</wr-option>
  <wr-option value="angular">Angular</wr-option>
  <wr-option value="rxjs">RxJS</wr-option>
  <wr-option value="signals">Signals</wr-option>
</wr-select>`,
    multiOverflow: `<wr-select mode="multi" [maxTagCount]="2" [maxItems]="4" [(value)]="manyTags">
  <wr-option value="typescript">TypeScript</wr-option>
  <wr-option value="angular">Angular</wr-option>
  <wr-option value="rxjs">RxJS</wr-option>
  <wr-option value="signals">Signals</wr-option>
  <wr-option value="cdk">CDK</wr-option>
  <wr-option value="ssr">SSR</wr-option>
</wr-select>`,
    keepRejected: `<wr-form-field label="Invite by email" [error]="error()">
  <wr-select
    mode="tag"
    keepRejected
    [(value)]="invited"
    [validate]="isEmail"
    (valueChange)="error.set('')"
    (tagRejected)="refuse($event)"
  />
</wr-form-field>`,
    keepRejectedTs: `readonly invited = signal<readonly string[]>([]);
readonly error = signal('');

readonly isEmail = (value: string): boolean => /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value);

refuse(text: string): void {
  this.error.set(\`\${text} is not an email address.\`);
}`,
    tag: `<wr-select mode="tag" placeholder="Add a tag" [(value)]="freeTags" />

<!-- Custom separators, a validator and a cap -->
<wr-select
  mode="tag"
  placeholder="Add email and press Enter or ,"
  [(value)]="recipients"
  [separators]="['Enter', ',', ' ']"
  [validate]="isEmail"
  [maxItems]="5"
/>`,
    forms: `<!-- Signal Forms -->
<wr-select [formField]="form.framework">
  <wr-option value="angular">Angular</wr-option>
  <wr-option value="react">React</wr-option>
</wr-select>

<!-- Reactive forms -->
<form [formGroup]="form">
  <wr-form-field label="Framework" required>
    <wr-select formControlName="framework" placeholder="Pick one">
      <wr-option value="angular">Angular</wr-option>
      <wr-option value="react">React</wr-option>
    </wr-select>
    <wr-form-error key="required">Pick a framework.</wr-form-error>
  </wr-form-field>
</form>

<!-- Template-driven -->
<wr-select [(ngModel)]="framework" name="framework">…</wr-select>`,
    formsTs: `import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { WrFormError, WrFormField } from 'ngwr/form';
import { WrOption, WrSelect } from 'ngwr/select';

@Component({
  imports: [ReactiveFormsModule, WrFormField, WrFormError, WrSelect, WrOption],
  templateUrl: './my.html',
})
export class MyComponent {
  protected readonly form = new FormGroup({
    framework: new FormControl<string | null>(null, Validators.required),
  });
}`,
    search: `<wr-select mode="search" clearable placeholder="Search a country" [(value)]="country">
  @for (c of countries; track c) {
    <wr-option [value]="c">{{ c }}</wr-option>
  }
</wr-select>`,
    leading: `<wr-select placeholder="Assign to" [(value)]="assignee">
  @for (p of people; track p.id) {
    <wr-option [value]="p.id" [label]="p.name">
      <ng-template wrOptionLeading let-placement="placement">
        <wr-avatar shape="circle" [size]="avatarPx[placement]">{{ p.initials }}</wr-avatar>
      </ng-template>
      {{ p.name }} <small>{{ p.team }}</small>
    </wr-option>
  }
</wr-select>

<!-- Search -->
<wr-select mode="search" clearable placeholder="Search people" [(value)]="reviewer">
  @for (p of people; track p.id) { … the same options … }
</wr-select>

<!-- Multi -->
<wr-select mode="multi" searchable clearable placeholder="Add assignees" [(value)]="assignees">
  @for (p of people; track p.id) { … the same options … }
</wr-select>

<!-- [options], [loader] and virtualScroll rows: a template directly in <wr-select>. -->
<wr-select mode="search" virtualScroll [options]="people" [displayWith]="name">
  <ng-template wrOptionLeading let-person let-placement="placement">
    <wr-avatar shape="circle" [size]="avatarPx[placement]">{{ person.initials }}</wr-avatar>
  </ng-template>
</wr-select>`,
    leadingItem: `<wr-select [options]="people" [displayWith]="personName" [valueWith]="personId" [(value)]="assigneeId">
  <ng-template wrOptionLeading let-item="item">
    <wr-avatar shape="circle" [url]="item.photo" />
  </ng-template>
</wr-select>`,
    leadingTs: `import { WrAvatar } from 'ngwr/avatar';
import { WrOption, WrOptionLeading, type WrOptionLeadingPlacement, WrSelect } from 'ngwr/select';

@Component({ imports: [WrSelect, WrOption, WrOptionLeading, WrAvatar] })
export class AssigneePicker {
  // One template, three places: size it per placement.
  protected readonly avatarPx: Record<WrOptionLeadingPlacement, number> = { option: 24, value: 20, chip: 16 };
}`,
    selectAll: `<wr-select mode="multi" selectAll searchable clearable [maxTagCount]="3" [(value)]="picked">
  @for (c of allCategories; track c) {
    <wr-option [value]="c">{{ c }}</wr-option>
  }
</wr-select>`,
    searchableMulti: `<wr-select mode="multi" searchable placeholder="Filter categories" [(value)]="categories">
  @for (c of allCategories; track c) {
    <wr-option [value]="c">{{ c }}</wr-option>
  }
</wr-select>`,
    loaderAbort: `import type { WrSelectSearchLoader } from 'ngwr/select';

search: WrSelectSearchLoader<Country> = (query, { signal }) =>
  fetch(\`/api/countries?q=\${encodeURIComponent(query)}\`, { signal }).then(r => r.json());`,
    loaderError: `<wr-select mode="search" retryable [loader]="search" [(value)]="country" />`,
    loaderErrorTemplate: `<wr-select mode="search" retryable [loader]="search" [(value)]="country">
  <ng-template wrSelectLoadError let-query="query" let-canRetry="canRetry" let-retry="retry" let-retrying="retrying">
    <p>Search for “{{ query }}” is offline.</p>
    @if (canRetry) {
      <span class="wr-btn wr-btn--sm wr-btn--primary" (click)="retry()">
        {{ retrying ? 'Retrying…' : 'Retry now' }}
      </span>
    }
  </ng-template>
</wr-select>`,
    serverSearch: `<wr-select
  mode="search"
  serverSearch
  placeholder="Search a country"
  [options]="results()"
  [loading]="pending()"
  [error]="failed()"
  retryable
  [(value)]="picked"
  (searchChange)="onSearch($event)"
  (searchRetry)="onSearch(query())"
/>`,
    serverSearchTs: `// Debounced by [debounceMs]; emits '' when the field is cleared.
onSearch(query: string): void {
  this.store.dispatch(searchCountries({ query }));
}`,
    scrollEnd: `<wr-select
  placeholder="Pick a customer"
  [options]="customers()"
  [loading]="pending()"
  [(value)]="picked"
  (scrollEnd)="loadNextPage()"
/>`,
    scrollEndTs: `loadNextPage(): void {
  if (this.pending() || this.done()) return;
  this.pending.set(true);
  this.api.customers({ offset: this.customers().length }).subscribe(page => {
    this.customers.update(rows => [...rows, ...page.rows]);
    this.done.set(page.last);
    this.pending.set(false);
  });
}`,
    virtual: `<wr-select
  mode="search"
  virtualScroll
  placeholder="Search 5,000 items"
  [options]="bigOptions"
  [(value)]="picked"
/>`,
    identity: `<!-- Bind the key, not the object. -->
<wr-select formControlName="categoryId" placeholder="Pick a category">
  @for (cat of categories(); track cat.id) {
    <wr-option [value]="cat.id">{{ cat.name }}</wr-option>
  }
</wr-select>`,
    identityTs: `// Never matches: the trigger shows the placeholder, the form stays valid.
const category = new FormControl<Category | null>(null);
category.setValue({ id: 2, name: 'Laptops' });

// This matches.
const categoryId = new FormControl<number | null>(null);
categoryId.setValue(2);`,
  };

  protected readonly plans: readonly Plan[] = [
    { id: 'free', name: 'Free' },
    { id: 'team', name: 'Team' },
    { id: 'business', name: 'Business' },
  ];
  protected readonly plan = signal<Plan | null>(null);
  protected readonly planName = (plan: Plan): string => plan.name;
  protected readonly planKey = signal<string | null>('team');
  protected readonly planId = (plan: Plan): string => plan.id;

  protected readonly countries = [
    'Australia',
    'Brazil',
    'Canada',
    'Denmark',
    'Estonia',
    'France',
    'Germany',
    'India',
    'Italy',
    'Japan',
    'Kazakhstan',
    'Mexico',
    'Netherlands',
    'Norway',
    'Poland',
    'Portugal',
    'Russia',
    'Spain',
    'Sweden',
    'Switzerland',
    'Turkey',
    'United Kingdom',
    'United States',
    'Vietnam',
  ];

  protected readonly country = signal<string | null>(null);

  protected readonly allCategories = [
    'Excavators',
    'Loaders',
    'Cranes',
    'Dump trucks',
    'Graders',
    'Rollers',
    'Bulldozers',
    'Forklifts',
  ];

  protected readonly categories = signal<readonly string[]>(['Cranes']);
  protected readonly allPicked = signal<readonly string[]>([]);

  // Assignee-picker demo — a leading avatar per person, kept out of the label.
  protected readonly people = [
    { id: 1, name: 'Ada Lovelace', initials: 'AL', team: 'Analysis' },
    { id: 2, name: 'Grace Hopper', initials: 'GH', team: 'Compilers' },
    { id: 3, name: 'Alan Turing', initials: 'AT', team: 'Research' },
    { id: 4, name: 'Katherine Johnson', initials: 'KJ', team: 'Flight' },
    { id: 5, name: 'Margaret Hamilton', initials: 'MH', team: 'Guidance' },
    { id: 6, name: 'Linus Torvalds', initials: 'LT', team: 'Kernel' },
  ];

  protected readonly assignee = signal<number | null>(2);
  protected readonly reviewer = signal<number | null>(4);
  protected readonly assignees = signal<readonly number[]>([1, 3, 5]);

  /** One template, three surfaces: a panel row, a trigger's selected value, a chip. */
  protected readonly avatarPx: Record<WrOptionLeadingPlacement, number> = { option: 24, value: 20, chip: 16 };

  /** Every other call fails, so the demo shows the error row and the retry. */
  private flakyCalls = 0;
  protected readonly flakyPick = signal<string | null>(null);
  protected readonly flakyLoader = (query: string): Promise<readonly string[]> =>
    this.flakyCalls++ % 2 === 0
      ? new Promise((_, reject) => setTimeout(() => reject(new Error('offline')), 400))
      : new Promise(resolve =>
          setTimeout(() => resolve(this.countries.filter(c => c.toLowerCase().includes(query.toLowerCase()))), 800)
        );

  private flakyCallsTwo = 0;
  protected readonly flakyPickTwo = signal<string | null>(null);
  protected readonly flakyLoaderTwo = (query: string): Promise<readonly string[]> =>
    this.flakyCallsTwo++ % 2 === 0
      ? new Promise((_, reject) => setTimeout(() => reject(new Error('offline')), 400))
      : new Promise(resolve =>
          setTimeout(() => resolve(this.countries.filter(c => c.toLowerCase().includes(query.toLowerCase()))), 800)
        );

  // Server-side search demo. Stands in for "dispatch an action, read the
  // results back out of a store" — the (searchChange) output is the only wiring.

  protected readonly serverResults = signal<readonly string[]>([]);
  protected readonly serverPending = signal(false);
  protected readonly serverPicked = signal<string | null>(null);
  private serverTimer: ReturnType<typeof setTimeout> | null = null;

  // Paged demo: twenty more rows on each scroll to the end, up to a hundred.
  protected readonly pagedCustomers = signal<readonly string[]>(customerPage(0));
  protected readonly pagePending = signal(false);
  protected readonly pagedPick = signal<string | null>(null);
  private pageTimer: ReturnType<typeof setTimeout> | null = null;

  protected loadNextPage(): void {
    const loaded = this.pagedCustomers().length;
    if (this.pagePending() || loaded >= 100) return;
    this.pagePending.set(true);
    this.pageTimer = setTimeout(() => {
      this.pagedCustomers.update(rows => [...rows, ...customerPage(loaded)]);
      this.pagePending.set(false);
    }, 500);
  }

  constructor() {
    // The fake request outlives navigation otherwise — it would write to signals
    // of a destroyed page.
    inject(DestroyRef).onDestroy(() => {
      if (this.serverTimer) clearTimeout(this.serverTimer);
      if (this.statusTimer) clearTimeout(this.statusTimer);
      if (this.pageTimer) clearTimeout(this.pageTimer);
    });
  }

  protected onServerSearch(query: string): void {
    if (this.serverTimer) clearTimeout(this.serverTimer);
    const q = query.trim().toLowerCase();
    if (!q) {
      this.serverResults.set([]);
      this.serverPending.set(false);
      return;
    }
    this.serverPending.set(true);
    this.serverTimer = setTimeout(() => {
      this.serverResults.set(this.countries.filter(c => c.toLowerCase().includes(q)));
      this.serverPending.set(false);
    }, 700);
  }

  // 5,000-item array for the virtual-scroll demo ([options] path).
  protected readonly bigOptions = Array.from({ length: 5000 }, (_, i) => `Item ${String(i + 1).padStart(4, '0')}`);
  protected readonly bigPick = signal<string | null>(null);

  protected readonly api = API.WrSelect;

  protected readonly outputsApi: readonly DocApiRow[] = [
    {
      name: '(searchChange)',
      description: "Debounced query, for server-side search. Emits `''` when cleared; `[minChars]` does not gate it.",
      type: 'string',
      default: '—',
    },
    {
      name: '(scrollEnd)',
      description:
        'The open list is near its end or does not fill the panel. Once for each number of options, never while `loading`.',
      type: 'void',
      default: '—',
    },
    {
      name: '(tagRejected)',
      description: 'Tag mode: `[validate]` refused this text. Once for each refused piece.',
      type: 'string',
      default: '—',
    },
    {
      name: '(searchQueryChange)',
      description: 'Raw, undebounced query — the `[(searchQuery)]` half. Prefer `(searchChange)` for server calls.',
      type: 'string',
      default: '—',
    },
    {
      name: '(valueChange)',
      description: 'The `[(value)]` half. Bound automatically by `[formField]` / `[(ngModel)]`.',
      type: 'V | readonly V[] | null',
      default: '—',
    },
    {
      name: '(valueRequest)',
      description: 'The value the user asked for. Emitted only with `controlled`, in place of the write to `value`.',
      type: 'V | readonly V[] | null',
      default: '—',
    },
    {
      name: '(opened)',
      description: 'Fires after the panel opens, by the user or by `open()`.',
      type: 'void',
      default: '—',
    },
    {
      name: '(closed)',
      description: 'Fires after the panel closes, by the user or by `close()`.',
      type: 'void',
      default: '—',
    },
    {
      name: '(touch)',
      description: 'Emitted on blur / commit so a bound field marks itself touched.',
      type: 'void',
      default: '—',
    },
  ];

  protected readonly optionApi: readonly DocApiRow[] = [
    { name: 'value', description: 'Form value contributed when chosen.', type: 'unknown', required: true },
    { name: 'disabled', description: 'Disable this option.', type: 'boolean', default: 'false' },
    {
      name: 'label',
      description: 'What the trigger, chips and search use for this option. Defaults to the option’s text.',
      type: 'string | null',
      default: 'null',
    },
  ];

  protected readonly leadingApi: readonly DocApiRow[] = [
    {
      name: '[wrOptionLeading]',
      description:
        'On an `<ng-template>` inside a `<wr-option>`, or directly in `<wr-select>` for every row, which `[options]`, `[loader]` and virtual rows need.',
      type: 'TemplateRef<WrOptionLeadingContext>',
    },
    { name: '$implicit', description: 'The option’s value — `let-value`.', type: 'T' },
    {
      name: 'item',
      description:
        'The `[options]` item behind the value, so under `[valueWith]` a template reads its picture without a lookup. Equals the value without `[valueWith]`, on a hand-written `<wr-option>`, and for a value no item carries.',
      type: 'T',
    },
    {
      name: 'placement',
      description: "Where it is drawn: `'option'` (a panel row), `'chip'` (a multi chip) or `'value'` (the trigger).",
      type: "'option' | 'chip' | 'value'",
    },
  ];

  protected readonly loadErrorApi: readonly DocApiRow[] = [
    {
      name: '[wrSelectLoadError]',
      description:
        'On an `<ng-template>` directly in `<wr-select>`: replaces the row a failed `[loader]` shows. Draws inside an option, so nothing in it may be focusable.',
      type: 'TemplateRef<WrSelectLoadErrorContext>',
    },
    { name: '$implicit', description: 'What the loader threw or rejected with — `let-error`.', type: 'E' },
    { name: 'query', description: 'The query whose load failed.', type: 'string' },
    {
      name: 'canRetry',
      description:
        'A retry is on offer: `retryable` is set and nothing else is in the panel. Draw the control only then.',
      type: 'boolean',
    },
    {
      name: 'retry',
      description: 'Runs the load again, while `canRetry` and no retry is in flight.',
      type: '() => void',
    },
    { name: 'retrying', description: 'A retry is in flight, for a loader of your own.', type: 'boolean' },
  ];

  protected readonly groupApi: readonly DocApiRow[] = [
    { name: 'label', description: 'Section heading.', type: 'string', required: true },
  ];
}
