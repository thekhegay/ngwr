/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { isDevMode } from '@angular/core';

import qrcodegen from './qrcodegen';
import type { WrQrErrorLevel } from './types';

interface DrawOptionsInternal {
  readonly value: string;
  readonly size: number;
  readonly padding: number;
  readonly color: string;
  readonly bgColor: string;
  readonly level: WrQrErrorLevel;
  readonly iconUrl?: string | null;
  readonly iconSize?: number;
  /** Resolved colour of the square under the icon. `null` or absent paints `bgColor`. */
  readonly iconBackground?: string | null;
}

const ERROR_LEVEL_MAP: Record<WrQrErrorLevel, qrcodegen.QrCode.Ecc> = {
  L: qrcodegen.QrCode.Ecc.LOW,
  M: qrcodegen.QrCode.Ecc.MEDIUM,
  Q: qrcodegen.QrCode.Ecc.QUARTILE,
  H: qrcodegen.QrCode.Ecc.HIGH,
};

const SCALE = 10;

/** Share of the symbol each level is rated to recover. */
const RECOVERY: Record<WrQrErrorLevel, number> = { L: 0.07, M: 0.15, Q: 0.25, H: 0.3 };

/** Icon coverage already reported, one entry per distinct configuration. */
const coverageReported = new Set<string>();

/** `transparent`, or a resolved colour whose alpha is zero. */
function isTransparent(color: string): boolean {
  const value = color.trim().toLowerCase();
  if (value === 'transparent') return true;
  // The alpha follows a slash, or is the fourth comma-separated channel: `rgb(0, 0, 0)` is opaque.
  const alpha = /\/\s*([\d.]+%?)\s*\)$/.exec(value) ?? /^(?:rgba?|hsla?)\((?:[^,]*,){3}\s*([\d.]+%?)\s*\)$/.exec(value);
  return alpha !== null && parseFloat(alpha[1]) === 0;
}

/** Latest draw per canvas: an icon that finishes loading after a newer draw must not paint. */
const drawTokens = new WeakMap<HTMLCanvasElement, number>();

function drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number, bgColor: string): void {
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);
}

function drawModules(ctx: CanvasRenderingContext2D, code: qrcodegen.QrCode, padding: number, color: string): void {
  ctx.fillStyle = color;
  for (let y = 0; y < code.size; y++) {
    for (let x = 0; x < code.size; x++) {
      if (code.getModule(x, y)) {
        ctx.fillRect(padding + x * SCALE, padding + y * SCALE, SCALE, SCALE);
      }
    }
  }
}

/**
 * The `iconUrl` a consumer bound, or `null` when it names a scheme an image must
 * not fetch.
 *
 * A security audit of 13.0.0 bound an attacker-shaped `[iconUrl]` and watched the
 * page make the request: the value went to `new Image().src` verbatim, which is
 * the one thing Angular would have sanitised had the template written `[src]`
 * itself. The library does the loading here, so the app loses that protection
 * without being told.
 *
 * Same rules as the link and image URL check inside `ngwr/editor`, and
 * deliberately a copy rather than an import: an entry point may not depend on
 * another's internals, and one call site does not earn a shared util. A third
 * would — put it in `ngwr/utils` beside `wrIsSafeCssValue` when that happens.
 *
 * `data:` is allowed for raster types only. An SVG can carry script, and
 * `data:text/html` is a same-origin document.
 */
function safeIconUrl(raw: string): string | null {
  const url = raw.trim();
  // Control characters are stripped BEFORE the scheme is read: a browser ignores
  // them while resolving, so a check reading the raw string sees a relative path
  // and waves `java\u0000script:` through.
  // eslint-disable-next-line no-control-regex
  const bare = url.replace(/[\s\u0000-\u001f\u007f]/g, '');
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(bare);

  // No scheme: a relative path or `//host` — nothing executable.
  if (!scheme) return url;

  const name = scheme[1].toLowerCase();
  if (name === 'data') return /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=]+$/i.test(bare) ? bare : null;

  return name === 'http' || name === 'https' ? url : null;
}

/**
 * Reports an icon that hides more of the symbol than its level is rated to recover.
 *
 * What counts is what hides modules: the square under the icon, or the inset image
 * alone when the square is transparent and the modules around the image stay visible.
 * The share is that box's area over the symbol's module area, the quiet zone left
 * out, held against the standard ratings. It is a ceiling, not a promise: a code can
 * stop scanning below it, since the centre also carries alignment patterns.
 *
 * Same policy as the encoder report below: said in dev, never thrown.
 */
function reportCoverage(
  options: DrawOptionsInternal,
  modules: number,
  ratio: number,
  iconPx: number,
  inset: number,
  bare: boolean
): void {
  const limit = RECOVERY[options.level];
  const side = (bare ? iconPx - 2 * inset : iconPx) / SCALE;
  const share = (side * side) / (modules * modules);
  if (share <= limit) return;

  const key = [options.level, modules, options.size, options.padding, options.iconSize ?? 42, bare].join('|');
  if (coverageReported.has(key)) return;
  coverageReported.add(key);

  // The largest side the level allows, in bitmap units, taken back to an `iconSize`.
  const fitSide = modules * Math.sqrt(limit) * SCALE;
  const fitBox = bare ? fitSide + 2 * Math.min(10 * ratio, fitSide / 2) : fitSide;
  const percent = (value: number): string => `${Math.round(value * 1000) / 10}%`;
  // eslint-disable-next-line no-console -- a code that will not scan must be visible, but must not throw
  console.warn(
    `[NGWR] <wr-qr> icon covers ${percent(share)} of the code, and error-correction level ` +
      `"${options.level}" recovers about ${percent(limit)}, so it may not scan. ` +
      `Set [iconSize] to ${Math.floor(fitBox / ratio)} or less, or raise the level.`
  );
}

function overlayIcon(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  options: DrawOptionsInternal,
  token: number,
  modules: number
): void {
  const src = safeIconUrl(options.iconUrl!);
  if (src === null) return;

  const iconImg = new Image();
  iconImg.crossOrigin = 'anonymous';
  iconImg.src = src;

  const ratio = canvas.width / options.size;
  const iconPx = (options.iconSize ?? 42) * ratio;
  const coord = canvas.width / 2 - iconPx / 2;
  // 10 CSS px of inset on every side, never more than a quarter of the box.
  const inset = Math.min(10 * ratio, iconPx / 4);
  const plate = options.iconBackground ?? options.bgColor;
  const bare = isTransparent(plate);

  if (typeof ngDevMode === 'undefined' || ngDevMode) reportCoverage(options, modules, ratio, iconPx, inset, bare);

  iconImg.onload = (): void => {
    if (drawTokens.get(canvas) !== token) return;
    if (!bare) {
      ctx.fillStyle = plate;
      ctx.fillRect(coord, coord, iconPx, iconPx);
    }
    // Fitted into the box at its own proportions. An SVG may report no size.
    const box = iconPx - 2 * inset;
    const { naturalWidth: w, naturalHeight: h } = iconImg;
    const fit = w > 0 && h > 0 ? box / Math.max(w, h) : 0;
    const width = fit ? w * fit : box;
    const height = fit ? h * fit : box;
    ctx.drawImage(iconImg, (canvas.width - width) / 2, (canvas.width - height) / 2, width, height);
  };
}

/**
 * Encodes the payload, or reports `null` when it does not fit.
 *
 * A version-40 code tops out around 2953 bytes at level L and 1273 at level H, and the
 * vendored encoder answers a longer one by throwing `RangeError('Data too long')`. That
 * is a value the consumer bound, not a bug — and `WrQr` calls this from an `effect()`,
 * where an exception escapes into `runEffectsInView` and abandons every remaining effect
 * in the view, so one over-long string would stop the OTHER QR codes on the page from
 * repainting. Same policy as `wr-icon` with an unregistered name: reported in dev,
 * never thrown.
 *
 * Only that one RangeError is absorbed. Anything else the encoder raises is a genuine
 * bug in it, and swallowing those would turn a crash into a silently blank code.
 */
function encode(options: DrawOptionsInternal): qrcodegen.QrCode | null {
  try {
    return qrcodegen.QrCode.encodeText(options.value, ERROR_LEVEL_MAP[options.level]);
  } catch (error) {
    if (!(error instanceof RangeError) || error.message !== 'Data too long') throw error;
    if (isDevMode()) {
      // eslint-disable-next-line no-console -- a payload that cannot be encoded must be visible, but must not throw
      console.error(
        `[NGWR] <wr-qr> cannot encode ${options.value.length} characters at error-correction level ` +
          `"${options.level}" — the largest QR code holds about 2953 bytes at level "L" and 1273 at "H", ` +
          `and non-ASCII text costs several bytes per character. Shorten the value, or lower the level.`
      );
    }
    return null;
  }
}

function draw(canvas: HTMLCanvasElement, options: DrawOptionsInternal): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const token = (drawTokens.get(canvas) ?? 0) + 1;
  drawTokens.set(canvas, token);

  canvas.style.width = `${options.size}px`;
  canvas.style.height = `${options.size}px`;

  if (!options.value) {
    ctx.fillStyle = options.bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return;
  }

  const code = encode(options);
  if (!code) {
    // Over capacity: leave a blank surface rather than a stale code. Painting the
    // whole bitmap is what clears the previous value — `canvas.width` is only reassigned
    // once an encode succeeds, so the surface still holds the last code's modules.
    drawBackground(ctx, canvas.width, canvas.height, options.bgColor);
    return;
  }

  const padding = options.padding;
  canvas.width = code.size * SCALE + padding * 2;
  canvas.height = code.size * SCALE + padding * 2;

  drawBackground(ctx, canvas.width, canvas.height, options.bgColor);
  drawModules(ctx, code, padding, options.color);

  if (options.iconUrl) {
    overlayIcon(canvas, ctx, options, token, code.size);
  }
}

/** Options accepted by {@link drawQrCode}. @internal */
export type DrawOptions = DrawOptionsInternal;

/**
 * Renders a QR code (with optional center icon) onto the given canvas.
 *
 * @internal
 */
export const drawQrCode = draw;
