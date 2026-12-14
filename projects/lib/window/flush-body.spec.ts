import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrWindowManager } from 'ngwr/window';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

@Component({ template: '<p>body</p>' })
class Body {}

describe('a flush window body', () => {
  let manager: WrWindowManager;

  const host = (): HTMLElement => document.querySelector<HTMLElement>('wr-window')!;

  beforeEach(() => {
    TestBed.resetTestingModule();
    manager = TestBed.inject(WrWindowManager);
  });

  afterEach(() => {
    manager.closeAll();
    TestBed.resetTestingModule();
  });

  it('leaves a window alone by default', () => {
    manager.open(Body, { title: 'Notes' });
    TestBed.tick();
    expect(host().classList).not.toContain('wr-window--flush');
  });

  it('marks the window when asked', () => {
    manager.open(Body, { title: 'Chat', flush: true });
    TestBed.tick();
    expect(host().classList).toContain('wr-window--flush');
  });

  describe('its sheet', () => {
    const css = compileSass(`@use 'window/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = [...css.matchAll(/(?:^|\n)\s*([^{}]*)\{([^}]*)\}/g)].map(([, list, decls]) => ({
      selector: list.trim(),
      decls,
    }));
    const flush = rules.findIndex(rule => rule.selector === '.wr-window--flush .wr-window__body');

    it('drops the padding, stacks the content and clips it', () => {
      const decls = rules[flush]?.decls ?? '';
      expect(decls).toMatch(/--wr-window-body-padding: 0;/);
      expect(decls).toMatch(/display: flex;/);
      expect(decls).toMatch(/flex-direction: column;/);
      expect(decls).toMatch(/overflow: hidden;/);
    });

    it('still hides the body of a minimized window', () => {
      const minimized = rules.findIndex(
        rule => rule.selector === '.wr-window--minimized .wr-window__body' && rule.decls.includes('display: none')
      );
      expect(flush).toBeGreaterThan(-1);
      expect(minimized).toBeGreaterThan(flush);
    });
  });
});
