/**
 * What a step does to the page. Every helper goes through the DOM, as a user
 * would, so the component's own listeners run.
 */

/** The first match under `root`; a step that finds nothing fails the run. */
export function q<T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`bench: nothing matches "${selector}"`);
  return found;
}

/** The first match inside the open overlays. */
export function inOverlay<T extends HTMLElement = HTMLElement>(selector: string): T {
  return q<T>(document, `.cdk-overlay-container ${selector}`);
}

/** A full pointer and mouse press at the element's centre. */
export function click(target: Element): void {
  const { left, top, width, height } = target.getBoundingClientRect();
  const init = {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: left + width / 2,
    clientY: top + height / 2,
  };
  target.dispatchEvent(new PointerEvent('pointerdown', { ...init, pointerId: 1, isPrimary: true }));
  target.dispatchEvent(new MouseEvent('mousedown', init));
  if (target instanceof HTMLElement) target.focus();
  target.dispatchEvent(new PointerEvent('pointerup', { ...init, pointerId: 1, isPrimary: true }));
  target.dispatchEvent(new MouseEvent('mouseup', init));
  target.dispatchEvent(new MouseEvent('click', init));
}

export function rightClick(target: Element): void {
  const { left, top, width, height } = target.getBoundingClientRect();
  target.dispatchEvent(
    new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      button: 2,
      clientX: left + width / 2,
      clientY: top + height / 2,
    })
  );
}

/** A key press on `target`, or on the focused element. */
export function press(key: string, target: Element = document.activeElement ?? document.body): void {
  const init = { key, code: key, bubbles: true, cancelable: true, composed: true };
  target.dispatchEvent(new KeyboardEvent('keydown', init));
  target.dispatchEvent(new KeyboardEvent('keyup', init));
}

/** Types into a text field one character at a time. */
export function type(field: HTMLInputElement | HTMLTextAreaElement, text: string): void {
  field.focus();
  for (const char of text) {
    field.value += char;
    field.dispatchEvent(new InputEvent('input', { bubbles: true, data: char, inputType: 'insertText' }));
  }
}

/** Empties a text field. */
export function clear(field: HTMLInputElement | HTMLTextAreaElement): void {
  field.focus();
  field.value = '';
  field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }));
}

export function hover(target: Element): void {
  const { left, top, width, height } = target.getBoundingClientRect();
  const init = { bubbles: true, clientX: left + width / 2, clientY: top + height / 2 };
  target.dispatchEvent(new PointerEvent('pointerover', init));
  target.dispatchEvent(new PointerEvent('pointerenter', { ...init, bubbles: false }));
  target.dispatchEvent(new MouseEvent('mouseover', init));
  target.dispatchEvent(new MouseEvent('mouseenter', { ...init, bubbles: false }));
  target.dispatchEvent(new PointerEvent('pointermove', init));
  target.dispatchEvent(new MouseEvent('mousemove', init));
}

export function unhover(target: Element): void {
  target.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
  target.dispatchEvent(new PointerEvent('pointerleave'));
  target.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
  target.dispatchEvent(new MouseEvent('mouseleave'));
}

/** Scrolls a box; the browser sends the scroll event. */
export function scroll(box: Element, top: number): void {
  box.scrollTop = top;
}

/** A pointer drag from one point to another, in steps. Every event starts at `target` and bubbles. */
export function drag(target: Element, from: readonly [number, number], to: readonly [number, number]): void {
  const at = (type: string, [clientX, clientY]: readonly [number, number]): void => {
    const buttons = type === 'up' ? 0 : 1;
    const init = { bubbles: true, cancelable: true, composed: true, clientX, clientY, button: 0, buttons };
    target.dispatchEvent(new PointerEvent(`pointer${type}`, { ...init, pointerId: 1, isPrimary: true }));
    target.dispatchEvent(new MouseEvent(`mouse${type}`, init));
  };
  at('down', from);
  for (let step = 1; step <= 5; step++) {
    at('move', [from[0] + ((to[0] - from[0]) * step) / 5, from[1] + ((to[1] - from[1]) * step) / 5]);
  }
  at('up', to);
}

/** Resolves once nothing in the document matches `selector`: for what a root service removes on its own clock. */
export function gone(selector: string): Promise<void> {
  return new Promise(resolve => {
    if (!document.querySelector(selector)) return resolve();
    const observer = new MutationObserver(() => {
      if (document.querySelector(selector)) return;
      observer.disconnect();
      resolve();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
}
