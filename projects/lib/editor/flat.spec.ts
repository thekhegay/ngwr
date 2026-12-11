import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass } from '../spec-sass';

const css = compileSass(`@use 'editor/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');

const rule = (selector: string): string => {
  const at = css.indexOf(`${selector} {`);
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at));
};

describe('editor flat look', () => {
  it(
    'takes the frame, the background, the minimum height and the padding away through the hooks',
    () => {
      const flat = rule('.wr-editor--flat');

      expect(flat).toContain('--wr-editor-bg: transparent');
      expect(flat).toContain('--wr-editor-border: transparent');
      expect(flat).toContain('--wr-editor-min-height: 0');
      expect(flat).toContain('--wr-editor-padding-y: 0px');
      expect(flat).toContain('--wr-editor-padding-x: 0px');
      // Hooks only: a property set here could not be tuned back.
      expect(flat).not.toMatch(/[;{]\s*(border|background|padding|min-block-size)\s*:/);
    },
    COMPILE_TIMEOUT
  );

  it(
    'keeps the focus cue: the focused rule comes later, and the static ring moves outside',
    () => {
      expect(css.indexOf('.wr-editor--focused {')).toBeGreaterThan(css.indexOf('.wr-editor--flat {'));
      expect(rule('.wr-editor--focused')).toContain('--wr-editor-ring: var(--wr-focus-field-halo)');
      expect(rule('.wr-editor--flat .wr-editor__preview--static:focus-visible')).toContain(
        'outline-offset: var(--wr-focus-ring-offset)'
      );
    },
    COMPILE_TIMEOUT
  );

  it(
    'does not fill a disabled flat editor',
    () => {
      expect(rule('.wr-editor--flat.wr-editor--disabled')).toContain('--wr-editor-bg: transparent');
    },
    COMPILE_TIMEOUT
  );
});
