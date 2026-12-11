/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { isDevMode } from '@angular/core';
import { type AbstractControl, type ValidationErrors, type ValidatorFn } from '@angular/forms';

import { wrParseDate } from 'ngwr/date';

function stringValue(control: AbstractControl): string {
  const v: unknown = control.value;
  if (v == null) return '';
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' || typeof v === 'boolean') return String(v).trim();
  return '';
}

/** Like {@link stringValue} but preserves whitespace — for checks that inspect spacing. */
function rawStringValue(control: AbstractControl): string {
  const v: unknown = control.value;
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return '';
}

/**
 * `localhost` or a dotted name, then a port: a host the user typed without a
 * scheme, not a scheme of that name. A one-label name (`tel:911`) is left a
 * scheme, since nothing in the text tells the two apart; so is `myhost:8080`.
 */
const HOST_WITH_PORT = /^(?:localhost|[a-z0-9-]+(?:\.[a-z0-9-]+)+):\d+(?:[/?#]|$)/i;

/** Luhn checksum. Returns true when the digit string is a valid card number. */
function luhn(digits: string): boolean {
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

/** ISO 13616 mod-97 check for IBANs. Returns the remainder; valid IBANs yield 1. */
function mod97(iban: string): number {
  // Move first 4 chars to the end + convert letters to digits (A=10..Z=35).
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let expanded = '';
  for (let i = 0; i < rearranged.length; i++) {
    const code = rearranged.charCodeAt(i);
    if (code >= 65 && code <= 90) expanded += (code - 55).toString();
    else expanded += rearranged.charAt(i);
  }
  // Apply mod 97 in chunks — BigInt isn't necessary.
  let remainder = 0;
  for (let i = 0; i < expanded.length; i += 7) {
    const slice = remainder.toString() + expanded.substring(i, i + 7);
    remainder = Number.parseInt(slice, 10) % 97;
  }
  return remainder;
}

/** A full date-only string, the one bound `maxDate`'s `endOfDay` widens. */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A bound or a value as milliseconds, read as `wrParseDate` reads it. A date-only
 * string (`'2026-01-01'`) is that day's LOCAL midnight, so `minDate('2026-01-01')`
 * accepts the 1 January a date picker emits, in every zone, and a backend's
 * `'2026-01-01 14:30:00'` is the instant its `T` form names.
 */
function toMs(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  if (typeof value !== 'string' && typeof value !== 'number') return Number.NaN;
  return wrParseDate(value)?.getTime() ?? Number.NaN;
}

/**
 * Bundled `ValidatorFn`s — pure functions, no DOM, no DI. (`matchFields` keeps
 * one bit of per-instance state, a latch so its dev-mode misconfiguration
 * warning fires once rather than on every validation run; it is never read as
 * part of the result.) Mirrors the API shape of Angular's built-in
 * `Validators` so it composes cleanly:
 *
 * ```ts
 * import { Validators } from '@angular/forms';
 * import { WrValidators } from 'ngwr/validators';
 *
 * new FormControl('', [
 *   Validators.required,
 *   WrValidators.cardNumber,
 *   WrValidators.cvc(3),
 *   WrValidators.match('password'),
 *   WrValidators.oneOf(['xs', 'sm', 'md', 'lg', 'xl']),
 * ]);
 * ```
 *
 * Each error is keyed under the validator name (e.g. `cardNumber`,
 * `cvc`, `iban`) so consumers can branch in templates.
 *
 * Anything Angular already ships (`required`, `email`, `min`, `max`,
 * `pattern`, …) is deliberately NOT duplicated here.
 *
 * @see https://ngwr.dev/reference/validators
 */
export const WrValidators = {
  // String shape

  /** No whitespace anywhere in the value. */
  noWhitespace: (control: AbstractControl): ValidationErrors | null => {
    const v = rawStringValue(control);
    if (v === '') return null;
    return /\s/.test(v) ? { noWhitespace: true } : null;
  },

  /** 3, 4, 6, or 8-digit hex colour (`#abc`, `#1a2b3c`, `#1a2b3c4d`). */
  hexColor: (control: AbstractControl): ValidationErrors | null => {
    const v = stringValue(control);
    if (v === '') return null;
    return /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) ? null : { hexColor: true };
  },

  // Network / payments

  /**
   * Valid URL. Accepts any scheme by default; pass `{ protocols: ['https'] }`
   * to restrict. A scheme is required by default; pass `{ requireProtocol: false }`
   * to also accept bare domains (e.g. `ngwr.dev`), assuming `https`. `localhost`
   * or a dotted name followed by a port (`ngwr.dev:8080`) is a bare domain, not a
   * scheme called `ngwr.dev`.
   */
  url: (options: { readonly protocols?: readonly string[]; readonly requireProtocol?: boolean } = {}): ValidatorFn => {
    const allow = options.protocols?.map(p => p.replace(/:$/, '').toLowerCase());
    const requireProtocol = options.requireProtocol ?? true;
    return (control: AbstractControl): ValidationErrors | null => {
      const v = stringValue(control);
      if (v === '') return null;
      // Without a scheme `new URL()` always throws, so this is the input it
      // cannot take — plus a host with a port. `localhost:4200` and
      // `ngwr.dev:443/docs` PARSE, the name before the colon being a legal
      // scheme and the port a legal path, and nobody typing one meant a scheme
      // called `localhost`.
      if (HOST_WITH_PORT.test(v) || !/^[a-z][a-z0-9+.-]*:/i.test(v)) {
        if (requireProtocol) return { url: true };
        // Bare domain support: when protocols aren't required, retry assuming
        // `https://`.
        let retried: URL;
        try {
          retried = new URL(`https://${v}`);
        } catch {
          return { url: true };
        }
        // Unreachable, and kept as a guard rather than deleted. `https` is a
        // WHATWG "special" scheme, which may not have an empty host, so
        // `new URL('https://' + v)` either threw above or produced one —
        // there is no `v` that lands here (checked by brute force over
        // two-character ASCII as well as by the spec). It stays because the
        // line above is the only thing making that true, and a future retry
        // through a non-special scheme would need it back.
        if (retried.host === '') {
          return { url: true };
        }
        if (allow && !allow.includes('https')) {
          return { url: { allowed: allow } };
        }
        return null;
      }
      let parsed: URL;
      try {
        parsed = new URL(v);
      } catch {
        return { url: true };
      }
      const protocol = parsed.protocol.replace(/:$/, '').toLowerCase();
      // WHATWG auto-inserts the authority for "special" schemes, so `http:host`
      // (missing `//`) still parses. Require the explicit `//` for those.
      const needsAuthority = ['http', 'https', 'ws', 'wss', 'ftp', 'file'].includes(protocol);
      if (needsAuthority && !/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) {
        return { url: true };
      }
      if (allow && !allow.includes(protocol)) {
        return { url: { allowed: allow } };
      }
      return null;
    };
  },

  /** Credit card number — Luhn check + 13-19 digit length. Spaces and dashes are stripped first. */
  cardNumber: (control: AbstractControl): ValidationErrors | null => {
    const raw = stringValue(control).replace(/[\s-]/g, '');
    if (raw === '') return null;
    if (!/^\d{13,19}$/.test(raw)) return { cardNumber: true };
    return luhn(raw) ? null : { cardNumber: true };
  },

  /** CVC / CVV — N digits (default 3). Common: 3 for Visa/MC, 4 for Amex. */
  cvc: (length = 3): ValidatorFn => {
    const re = new RegExp(`^\\d{${length}}$`);
    return (control: AbstractControl): ValidationErrors | null => {
      const v = stringValue(control);
      if (v === '') return null;
      return re.test(v) ? null : { cvc: { length } };
    };
  },

  /**
   * IBAN — basic structure (CC + 2 digits + up to 30 alphanumerics) +
   * the mod-97 check. Country-length tables not enforced.
   */
  iban: (control: AbstractControl): ValidationErrors | null => {
    const raw = stringValue(control).replace(/\s/g, '').toUpperCase();
    if (raw === '') return null;
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{4,30}$/.test(raw)) return { iban: true };
    return mod97(raw) === 1 ? null : { iban: true };
  },

  // Cross-field

  /**
   * Value must equal a sibling control's value (e.g. confirm-password).
   * The target lookup uses `control.parent.get(name)`, so it works
   * inside `FormGroup` and nested groups.
   *
   * **It cannot report a mismatch until something revalidates the control.**
   * Angular runs a control's validators inside the control's own constructor,
   * before the control has a parent — so the lookup finds nothing and this
   * returns `null`, and attaching the control to a group does not re-run it.
   *
   * `formControlName` revalidates when it binds, so a group rendered through
   * the reactive-forms directives corrects itself on its first change
   * detection. The window is open for everything that reads validity BEFORE
   * that: a route guard or resolver checking `form.valid`, a form built and
   * submitted from a service, a unit test. Such a group reports itself valid
   * with two values that plainly disagree.
   *
   * Put {@link WrValidators.matchFields} on the group to close it, and keep
   * this one on the child for the per-field message. They do not conflict —
   * different error keys, different hosts.
   *
   * @see WrValidators.matchFields
   */
  match: (targetName: string): ValidatorFn => {
    return (control: AbstractControl): ValidationErrors | null => {
      const target = control.parent?.get(targetName);
      if (!target) return null;
      const a = (control.value as unknown) ?? '';
      const b = (target.value as unknown) ?? '';
      return a === b ? null : { match: { target: targetName } };
    };
  },

  /**
   * Every named control must hold the same value — the group-level counterpart
   * to {@link WrValidators.match}. Attach it to the group that OWNS the fields,
   * not to one of its children.
   *
   * Unlike `match` this has no ordering hole: Angular attaches the children and
   * aggregates their values BEFORE it runs the group's own validators, so a
   * group built from a record whose fields already disagree is invalid the
   * moment it exists — no revalidation step, and nothing that depends on the
   * form having been rendered.
   *
   * Names are `AbstractControl.get()` paths, so `'billing.zip'` reaches into a
   * nested group. `null`, `undefined` and `''` all count as the same empty
   * value; everything else is compared with `===`, so two equal `Date`s are NOT
   * equal — compare a derived primitive instead. **Disabled controls are
   * skipped**, which makes the rule compare exactly what `group.value`
   * contains, and the error names only the controls it actually compared.
   *
   * A name that resolves to nothing, or to a group or an array rather than a
   * leaf control, turns the whole check off and warns once per validator
   * instance in dev — never a partial comparison of the names that did
   * resolve, and never an error the user has no way to satisfy.
   *
   * The error lands on the GROUP, and `<wr-form-field>` only reads the one
   * control projected into it — so pair this with `match` for a per-field
   * message, or render it yourself from `form.hasError('matchFields')`.
   *
   * @example
   * ```ts
   * new FormGroup(
   *   {
   *     password: new FormControl(''),
   *     confirm: new FormControl('', [WrValidators.match('password')]),
   *   },
   *   { validators: [WrValidators.matchFields('password', 'confirm')] },
   * );
   * ```
   */
  matchFields: (first: string, second: string, ...rest: readonly string[]): ValidatorFn => {
    // Frozen because the payload hands these names out: a consumer who mutated
    // the array would be editing the validator's own configuration, and a
    // `push` of a name that resolves to nothing switches the check OFF — the
    // form then goes valid with two values that plainly disagree.
    const fields: readonly string[] = Object.freeze([first, second, ...rest]);

    // Per-instance, never module-level: a shared latch is process-wide state
    // under SSR, where one request's warning would silence every later one.
    let warned = false;

    const warn = (message: string): void => {
      if (!isDevMode() || warned) return;
      warned = true;
      // `warn`, not `error`: a prerender worker forwards app console errors as
      // `ERROR …` and `scripts/build/showcase-app.ts` fails the build on them —
      // and adding the control later is a legitimate pattern, not a red build.
      // Reported rather than thrown for the same reason.
      // eslint-disable-next-line no-console -- a silent pass is the very bug this validator removes
      console.warn(`[NGWR] matchFields: ${message} — the check did not run.`);
    };

    return (group: AbstractControl): ValidationErrors | null => {
      const compared: string[] = [];
      const values: unknown[] = [];

      for (const name of fields) {
        const found = group.get(name);
        if (!found) {
          warn(`no control at "${name}". Names are AbstractControl.get() paths, relative to this group`);
          return null;
        }

        // A group or an array RESOLVES, so it slips past the check above and
        // would then be compared by reference against another container —
        // never equal, whatever the user types. `'billing'` instead of
        // `'billing.zip'` is the easy mistake, and it makes a form that can
        // never be submitted and says nothing about why.
        if ('controls' in found) {
          warn(`"${name}" is a group or an array; name a leaf control, e.g. "${name}.<field>"`);
          return null;
        }

        // A disabled control is absent from `group.value` and its own
        // validators do not run; blocking a form on a value the user cannot
        // edit is not a rule anyone can satisfy.
        if (found.disabled) continue;

        compared.push(name);
        values.push((found.value as unknown) ?? '');
      }

      if (values.length < 2) return null;
      // A fresh array, and only the names that actually took part: naming a
      // disabled control would point the reader at something they cannot edit.
      // No control VALUES — this guards passwords, and error objects reach the
      // DOM, logs and error reporters.
      return values.every(v => v === values[0]) ? null : { matchFields: { fields: [...compared] } };
    };
  },

  // Choice

  /** Value must be one of the allowed entries (strict equality). */
  oneOf: <T>(allowed: readonly T[]): ValidatorFn => {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = control.value as T;
      if (v == null || (v as unknown) === '') return null;
      return allowed.includes(v) ? null : { oneOf: { allowed } };
    };
  },

  // Date bounds

  /**
   * Value (Date | parseable) must be ≥ `min`. A date-only string (`'2026-01-01'`),
   * as the bound or the value, is that day's LOCAL midnight, and a backend's
   * `'2026-01-01 14:30:00'` is read as its `T` form.
   */
  minDate: (min: Date | string | number): ValidatorFn => {
    const minMs = toMs(min);
    return (control: AbstractControl): ValidationErrors | null => {
      const v: unknown = control.value;
      if (v == null || v === '') return null;
      const got = toMs(v);
      if (Number.isNaN(got)) return { minDate: { min } };
      return got >= minMs ? null : { minDate: { min } };
    };
  },

  /**
   * Value (Date | parseable) must be ≤ `max`. A date-only string (`'2026-12-31'`),
   * as the bound or the value, is that day's LOCAL midnight, and a backend's
   * `'2026-12-31 14:30:00'` is read as its `T` form.
   *
   * So a date-only bound refuses its own day once the value carries a time.
   * `{ endOfDay: true }` reads a `YYYY-MM-DD` bound as the whole day, for a datetime
   * field: `maxDate('2026-12-31', { endOfDay: true })` accepts 31 December
   * 14:30 and refuses 1 January. A bound with a time, a `Date` or a number
   * stays exact.
   */
  maxDate: (max: Date | string | number, options: { readonly endOfDay?: boolean } = {}): ValidatorFn => {
    let maxMs = toMs(max);
    if (options.endOfDay && typeof max === 'string' && DAY.test(max.trim()) && !Number.isNaN(maxMs)) {
      const end = new Date(maxMs);
      end.setDate(end.getDate() + 1);
      // A midnight a DST jump skips parses as 01:00; the next day starts at 00:00.
      end.setHours(0, 0, 0, 0);
      maxMs = end.getTime() - 1;
    }
    return (control: AbstractControl): ValidationErrors | null => {
      const v: unknown = control.value;
      if (v == null || v === '') return null;
      const got = toMs(v);
      if (Number.isNaN(got)) return { maxDate: { max } };
      return got <= maxMs ? null : { maxDate: { max } };
    };
  },
};
