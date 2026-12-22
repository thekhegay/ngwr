import { Component, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';

type Operator = '÷' | '×' | '−' | '+';

const DIGITS = 8;
const LIMIT = 10 ** DIGITS;

const OPERATIONS: Readonly<Record<Operator, (a: number, b: number) => number>> = {
  '÷': (a, b) => a / b,
  '×': (a, b) => a * b,
  '−': (a, b) => a - b,
  '+': (a, b) => a + b,
};

function isOperator(key: string): key is Operator {
  return key in OPERATIONS;
}

/** `value` in at most eight digits and never in exponent form, or `E` when it does not fit. */
function print(value: number): string {
  if (!Number.isFinite(value) || Math.abs(value) >= LIMIT) return 'E';
  const whole = Math.trunc(Math.abs(value)).toString().length;
  const text = value.toFixed(DIGITS - whole);
  if (Number(text) === 0) return '0';
  if (Math.abs(Number(text)) >= LIMIT) return 'E';
  return text.includes('.') ? text.replace(/\.?0+$/, '') : text;
}

/** A pocket calculator on a grid of `wr-btn` keys. */
@Component({
  selector: 'ngwr-calculator',
  templateUrl: './calculator.html',
  styleUrl: './calculator.scss',
  imports: [WrButton],
})
export class Calculator {
  protected readonly keys = [
    { key: 'C', label: 'Clear' },
    { key: '±', label: 'Change sign' },
    { key: '%', label: 'Percent' },
    { key: '÷', label: 'Divide' },
    { key: '7' },
    { key: '8' },
    { key: '9' },
    { key: '×', label: 'Multiply' },
    { key: '4' },
    { key: '5' },
    { key: '6' },
    { key: '−', label: 'Subtract' },
    { key: '1' },
    { key: '2' },
    { key: '3' },
    { key: '+', label: 'Add' },
    { key: '0' },
    { key: '.', label: 'Decimal point' },
    { key: '=', label: 'Equals', main: true },
  ] as const satisfies readonly { key: string; label?: string; main?: boolean }[] as readonly {
    readonly key: string;
    readonly label?: string;
    readonly main?: boolean;
  }[];

  protected readonly shown = signal('0');

  private stored: number | null = null;
  private operator: Operator | null = null;
  /** The next digit starts a new number. */
  private fresh = true;
  /** The number shown is the second one of the waiting operation. */
  private entered = false;

  protected press(key: string): void {
    if (key === 'C') this.clear();
    else if (this.shown() === 'E') return;
    else if (key === '±') this.negate();
    else if (key === '%') this.percent();
    else if (key === '=') this.settle(null);
    else if (isOperator(key)) this.settle(key);
    else this.type(key);
  }

  private clear(): void {
    this.shown.set('0');
    this.stored = null;
    this.operator = null;
    this.fresh = true;
    this.entered = false;
  }

  private negate(): void {
    // Before the second number the sign opens it, so the next digit joins it.
    const text = this.operator && !this.entered ? '0' : this.shown();
    this.shown.set(text.startsWith('-') ? text.slice(1) : `-${text}`);
    if (Number(text) === 0) {
      this.fresh = false;
      this.entered = true;
    }
  }

  private percent(): void {
    this.shown.set(print(Number(this.shown()) / 100));
    this.fresh = true;
    this.entered = true;
  }

  /** Runs the waiting operation, unless it has no second number, and keeps the next one. */
  private settle(next: Operator | null): void {
    if (this.operator && this.stored !== null && this.entered) {
      this.shown.set(print(OPERATIONS[this.operator](this.stored, Number(this.shown()))));
    }
    this.stored = Number(this.shown());
    this.operator = next;
    this.fresh = true;
    this.entered = false;
  }

  private type(key: string): void {
    const text = this.fresh ? '0' : this.shown();
    this.fresh = false;
    this.entered = true;
    if (key === '.') {
      this.shown.set(text.includes('.') ? text : `${text}.`);
      return;
    }
    if (text.replace(/\D/g, '').length >= DIGITS) return;
    this.shown.set(text.replace(/^(-?)0$/, '$1') + key);
  }
}
