import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass } from '../spec-sass';

import { WrComment } from './comment';
import type { WrCommentSide, WrCommentVariant } from './types';

/**
 * The pattern for a component spec here: a tiny host that uses the component
 * the way a consumer would, and assertions against the RENDERED DOM. The
 * `.wr-comment*` classes and the slot attributes are public API.
 */
@Component({
  imports: [WrComment],
  template: `
    <wr-comment
      [author]="author()"
      [time]="time()"
      [datetime]="datetime()"
      [variant]="variant()"
      [side]="side()"
      [repliesLabel]="repliesLabel()"
    >
      <span wrCommentAvatar class="avatar">AN</span>
      Looks good to me.
      <div wrCommentActions><button type="button">Reply</button></div>
      @for (reply of replies(); track reply) {
        <wr-comment [author]="reply">Thanks!</wr-comment>
      }
    </wr-comment>
  `,
})
class Host {
  readonly author = signal('Ann');
  readonly time = signal('2 hours ago');
  readonly datetime = signal<Date | string | null>(null);
  readonly variant = signal<WrCommentVariant>('row');
  readonly side = signal<WrCommentSide>('start');
  readonly repliesLabel = signal<string | null>(null);
  readonly replies = signal<string[]>([]);
}

@Component({
  imports: [WrComment],
  template: `
    <wr-comment>
      <a wrCommentAuthor href="/ann">Ann</a>
      Plain body.
    </wr-comment>
  `,
})
class SlotAuthorHost {}

@Component({
  imports: [WrComment],
  template: `
    <wr-comment author="Root">
      Level one.
      <wr-comment author="Child">
        Level two.
        <wr-comment author="Grandchild">
          Level three.
          <wr-comment author="Great-grandchild">Level four.</wr-comment>
        </wr-comment>
      </wr-comment>
    </wr-comment>
  `,
})
class DeepHost {}

describe('WrComment', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const host = (): HTMLElement => root().querySelector<HTMLElement>('wr-comment')!;
  const query = <T extends HTMLElement>(selector: string): T | null => host().querySelector<T>(`:scope > ${selector}`);

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('is an article named after the author', () => {
    expect(host().getAttribute('role')).toBe('article');
    expect(host().getAttribute('aria-label')).toBe('Ann');
    expect(host().classList.contains('wr-comment')).toBe(true);
  });

  it('drops the name when no author is given, so a projected author is not shadowed', () => {
    fixture.componentInstance.author.set('');
    fixture.detectChanges();

    expect(host().hasAttribute('aria-label')).toBe(false);
    expect(host().querySelector('.wr-comment__author')).toBeNull();
  });

  it('prints the author, the time and the body', () => {
    expect(host().querySelector('.wr-comment__author')?.textContent?.trim()).toBe('Ann');
    expect(host().querySelector('.wr-comment__time')?.textContent?.trim()).toBe('2 hours ago');
    expect(host().querySelector('.wr-comment__body')?.textContent?.trim()).toBe('Looks good to me.');
  });

  it('prints the time as plain text until a datetime is given', () => {
    expect(host().querySelector('.wr-comment__time')?.tagName).toBe('SPAN');
    expect(host().querySelector('time')).toBeNull();
  });

  it('renders a real <time> with an ISO datetime from a Date', () => {
    fixture.componentInstance.datetime.set(new Date(Date.UTC(2026, 10, 5, 9, 41)));
    fixture.detectChanges();

    const time = host().querySelector<HTMLTimeElement>('time.wr-comment__time');
    expect(time?.getAttribute('datetime')).toBe('2026-11-05T09:41:00.000Z');
    expect(time?.textContent?.trim()).toBe('2 hours ago');
  });

  it('passes a string datetime through as given', () => {
    fixture.componentInstance.datetime.set('2026-11-05');
    fixture.detectChanges();

    expect(host().querySelector('time')?.getAttribute('datetime')).toBe('2026-11-05');
  });

  it('refuses an invalid Date rather than writing "Invalid Date" into the attribute', () => {
    fixture.componentInstance.datetime.set(new Date('nope'));
    fixture.detectChanges();

    expect(host().querySelector('time')).toBeNull();
    expect(host().querySelector('.wr-comment__time')?.tagName).toBe('SPAN');
  });

  it('renders no time element at all without a printed time', () => {
    fixture.componentInstance.time.set('');
    fixture.componentInstance.datetime.set('2026-11-05');
    fixture.detectChanges();

    expect(host().querySelector('.wr-comment__time')).toBeNull();
  });

  it('projects the avatar and the actions into their own slots', () => {
    expect(query('.wr-comment__avatar')?.querySelector('.avatar')?.textContent).toBe('AN');
    expect(query('.wr-comment__main')?.querySelector('.wr-comment__actions button')?.textContent).toBe('Reply');
  });

  it('projects a [wrCommentAuthor] element into the head', () => {
    fixture.destroy();
    fixture = TestBed.createComponent(SlotAuthorHost) as unknown as typeof fixture;
    fixture.detectChanges();

    const head = host().querySelector('.wr-comment__head');
    expect(head?.querySelector('a[href="/ann"]')?.textContent).toBe('Ann');
    expect(head?.querySelector('.wr-comment__author')).toBeNull();
    expect(host().hasAttribute('aria-label')).toBe(false);
  });

  it('keeps the replies group empty, and so hidden by its own rule, until there are replies', () => {
    const replies = query('.wr-comment__replies')!;
    expect(replies.getAttribute('role')).toBe('group');
    expect(replies.getAttribute('aria-label')).toBe('Replies');
    expect(replies.children.length).toBe(0);
  });

  it('nests replies written as wr-comment children inside the replies group', () => {
    fixture.componentInstance.replies.set(['Bob', 'Cy']);
    fixture.detectChanges();

    const replies = query('.wr-comment__replies')!;
    const nested = replies.querySelectorAll(':scope > wr-comment');
    expect([...nested].map(el => el.getAttribute('aria-label'))).toEqual(['Bob', 'Cy']);
    expect(nested[0].querySelector('.wr-comment__body')?.textContent?.trim()).toBe('Thanks!');
    // The reply is an article of its own, not part of the parent's body.
    expect(query('.wr-comment__main')?.querySelector('wr-comment')).toBeNull();
  });

  it('names the replies group through the override input', () => {
    fixture.componentInstance.repliesLabel.set('Ответы');
    fixture.detectChanges();

    expect(query('.wr-comment__replies')?.getAttribute('aria-label')).toBe('Ответы');
  });

  it('nests to any depth, each level its own article in its parent group', () => {
    fixture.destroy();
    fixture = TestBed.createComponent(DeepHost) as unknown as typeof fixture;
    fixture.detectChanges();

    const path = 'wr-comment > .wr-comment__replies > wr-comment';
    const depthFour = root().querySelector(`${path} > .wr-comment__replies > ${path}`);
    expect(depthFour?.getAttribute('aria-label')).toBe('Great-grandchild');
    expect(depthFour?.querySelector('.wr-comment__body')?.textContent?.trim()).toBe('Level four.');
  });

  it('carries no variant class in the row variant', () => {
    expect(host().className).toBe('wr-comment');
  });

  it('marks a bubble with its side, and the side changes nothing for a row', () => {
    fixture.componentInstance.side.set('end');
    fixture.detectChanges();
    expect(host().className).toBe('wr-comment');

    fixture.componentInstance.variant.set('bubble');
    fixture.detectChanges();
    expect(host().classList.contains('wr-comment--bubble')).toBe(true);
    expect(host().classList.contains('wr-comment--end')).toBe(true);

    fixture.componentInstance.side.set('start');
    fixture.detectChanges();
    expect(host().classList.contains('wr-comment--start')).toBe(true);
    expect(host().classList.contains('wr-comment--end')).toBe(false);
  });
});

/**
 * `<div wrCommentActions>` is one child of the actions row, so the row's `gap`
 * never reaches the buttons inside it. jsdom loads no stylesheet, so the spec
 * reads the rule out of the sheet and runs its selector against rendered
 * wrappers, the way `toolbar.spec.ts` does for a zone.
 */
describe('the thread line of a level of replies', () => {
  const css = compileSass(`@use 'comment/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
  /** The declarations of the first rule whose selector is exactly `selector`. */
  const rule = (selector: string, sheet = css): string => {
    for (const [, list, decls] of sheet.matchAll(/(?:^|\n)\s*([^{}@]+)\{([^{}]*)\}/g)) {
      if (list.trim() === selector) return decls;
    }
    return '';
  };

  it(
    'is drawn by the replies group from its own hooks, at the inline start',
    () => {
      expect(rule('.wr-comment')).toMatch(/--wr-comment-thread-color:\s*var\(--wr-border-base\);/);
      expect(rule('.wr-comment')).toMatch(/--wr-comment-thread-width:\s*1px;/);

      const line = rule('.wr-comment__replies::before');
      expect(line).toMatch(/inset-inline-start:\s*0;/);
      expect(line).toMatch(/inset-block:\s*0;/);
      expect(line).toMatch(
        /border-inline-start:\s*var\(--wr-comment-thread-width\) solid var\(--wr-comment-thread-color\);/
      );
    },
    COMPILE_TIMEOUT
  );

  it(
    'takes no room, so the indent stays the indent hook',
    () => {
      expect(rule('.wr-comment__replies::before')).toMatch(/position:\s*absolute;/);
      expect(rule('.wr-comment__replies')).toMatch(/padding-inline-start:\s*var\(--wr-comment-indent\);/);
      expect(rule('.wr-comment__replies')).not.toMatch(/border/);
    },
    COMPILE_TIMEOUT
  );

  it(
    'goes with an empty group, and with a level that sits flush',
    () => {
      expect(rule('.wr-comment__replies:empty')).toMatch(/display:\s*none;/);
      expect(rule('.wr-comment__replies .wr-comment__replies .wr-comment__replies::before')).toMatch(
        /content:\s*none;/
      );
      const phone = /@media \(max-width: 480px\)\s*\{([\s\S]*?\})\s*\}/.exec(css)![1];
      expect(rule('.wr-comment__replies .wr-comment__replies::before', phone)).toMatch(/content:\s*none;/);
    },
    COMPILE_TIMEOUT
  );
});

describe('which action button hangs its padding outside the row', () => {
  const css = compileSass(`@use 'comment/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
  const selector = /([^{}]*\.wr-btn--ghost[^{}]*)\{\s*margin-inline-start:/.exec(css)?.[1].trim();

  /** A row of `.wr-comment__actions`; `probe` is the button asked about. */
  const hangs = (row: string): boolean => {
    const host = document.createElement('div');
    host.innerHTML = `<div class="wr-comment__actions">${row}</div>`;
    return host.querySelector('[data-probe]')!.matches(selector!);
  };
  const ghost = (label: string, probe = ''): string =>
    `<button class="wr-btn wr-btn--ghost" ${probe}><span class="wr-btn__label">${label}</span></button>`;

  it('the first ghost button, on its own or in the wrapper', () => {
    expect(selector).toBeTruthy();
    expect(hangs(ghost('Reply', 'data-probe'))).toBe(true);
    expect(hangs(`<div>${ghost('Reply', 'data-probe')}${ghost('Like')}</div>`)).toBe(true);
  });

  it('not an icon-only one, and not one nested further along the row', () => {
    expect(hangs(`<div>${ghost('', 'data-probe')}</div>`)).toBe(false);
    expect(hangs(`<div>${ghost('Reply')}<span>${ghost('Like', 'data-probe')}</span></div>`)).toBe(false);
  });
});

describe('which action wrappers the stylesheet spaces', () => {
  const scss = readFileSync(join(process.cwd(), 'projects/lib/comment/styles/_index.scss'), 'utf8');
  const rule = /^(:where\(\.wr-comment__actions > div[^{]*\)) \{([^}]*)\}/m.exec(scss);

  @Component({
    imports: [WrComment],
    template: `
      <wr-comment author="Ann">
        Looks good to me.
        <div wrCommentActions data-probe="bare">
          <button type="button">Reply</button>
          <button type="button">Like</button>
        </div>
        <div wrCommentActions data-probe="classed" class="my-actions"><button type="button">Share</button></div>
        <div wrCommentActions data-probe="hidden" hidden><button type="button">Delete</button></div>
      </wr-comment>
    `,
  })
  class Wrapped {}

  let fixture: ReturnType<typeof TestBed.createComponent<Wrapped>>;
  const probe = (name: string): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-probe="${name}"]`)!;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Wrapped);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('gives two buttons in one bare wrapper the row gap', () => {
    expect(rule).not.toBeNull();
    expect(probe('bare').parentElement!.classList).toContain('wr-comment__actions');
    expect(probe('bare').querySelectorAll('button').length).toBe(2);
    expect(probe('bare').matches(rule![1])).toBe(true);
    expect(rule![2]).toMatch(/display:\s*flex/);
    expect(rule![2]).toMatch(/gap:\s*inherit/);
  });

  it('leaves a wrapper with a class or [hidden] to the consumer', () => {
    expect(probe('classed').matches(rule![1])).toBe(false);
    expect(probe('hidden').matches(rule![1])).toBe(false);
  });
});
