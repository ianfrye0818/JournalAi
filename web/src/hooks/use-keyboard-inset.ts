import { useEffect } from 'react';

/** Shorter than any on-screen keyboard, taller than a browser toolbar sliding in or out. */
const MIN_KEYBOARD_HEIGHT = 150;

const isTyping = () =>
  !!document.activeElement?.matches('input, textarea, select, [contenteditable="true"]');

/**
 * Tracks the on-screen keyboard on touch devices. While it's open, `<html>` has `data-keyboard`
 * (the tab bar hides on it), and `--keyboard` is the height it covers at the bottom of the page.
 *
 * The two differ: iOS draws the keyboard over the page and may also slide the page up, while
 * Android shrinks the page. Either way the visible area gets shorter than it was.
 */
export function useKeyboardInset() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const touch = window.matchMedia('(pointer: coarse)');
    let width = window.innerWidth;
    let tallest = window.innerHeight;

    const update = () => {
      // Rotating starts over.
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        tallest = 0;
      }
      tallest = Math.max(tallest, window.innerHeight);
      const open =
        touch.matches &&
        // Pinch zoom shrinks the visual viewport too; that isn't a keyboard.
        viewport.scale <= 1.01 &&
        tallest - viewport.height > MIN_KEYBOARD_HEIGHT &&
        isTyping();
      const covered = window.innerHeight - viewport.height - viewport.offsetTop;
      root.toggleAttribute('data-keyboard', open);
      root.style.setProperty('--keyboard', `${open ? Math.max(0, Math.round(covered)) : 0}px`);
    };
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);
}
