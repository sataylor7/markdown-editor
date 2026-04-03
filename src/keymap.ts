/**
 * Keyboard shortcut bindings for the editor.
 */

import {
  toggleInline,
  toggleUnorderedList,
  toggleOrderedList,
} from './commands';

export type LinkRequestHandler = () => void;

export interface KeymapOptions {
  root: Element;
  onLinkRequest: LinkRequestHandler;
}

/**
 * Attach keyboard event listeners to the contenteditable element.
 * Returns a cleanup function that removes all listeners.
 */
export function attachKeymap(
  content: HTMLElement,
  options: KeymapOptions,
): () => void {
  const handler = (e: KeyboardEvent) => handleKeydown(e, content, options);
  content.addEventListener('keydown', handler);
  return () => content.removeEventListener('keydown', handler);
}

function handleKeydown(
  e: KeyboardEvent,
  content: HTMLElement,
  options: KeymapOptions,
): void {
  const ctrl = e.ctrlKey || e.metaKey;

  if (ctrl) {
    switch (e.key.toLowerCase()) {
      case 'b':
        e.preventDefault();
        toggleInline(options.root, 'STRONG');
        break;
      case 'i':
        e.preventDefault();
        toggleInline(options.root, 'EM');
        break;
      case 'k':
        e.preventDefault();
        options.onLinkRequest();
        break;
    }
    return;
  }

  // Exit list on Enter at end of empty list item
  if (e.key === 'Enter') {
    handleEnter(e, content, options.root);
    return;
  }

  // Exit list on Backspace at start of empty list item
  if (e.key === 'Backspace') {
    handleBackspace(e, options.root);
    return;
  }

  // Markdown shorthand: typing "- " at start of empty paragraph → unordered list
  if (e.key === ' ') {
    handleSpace(e, content, options.root);
  }
}

/** Handle Enter key — exit list when pressing Enter on an empty list item. */
function handleEnter(
  e: KeyboardEvent,
  content: HTMLElement,
  root: Element,
): void {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;

  const range = sel.getRangeAt(0);
  if (!range.collapsed) return;

  // Find the nearest <li> ancestor
  let node: Node | null = range.startContainer;
  let li: HTMLElement | null = null;
  while (node && node !== root) {
    if (
      node.nodeType === Node.ELEMENT_NODE &&
      (node as Element).tagName === 'LI'
    ) {
      li = node as HTMLElement;
      break;
    }
    node = node.parentNode;
  }
  if (!li) return;

  // If the li is empty, exit the list
  if (li.textContent?.trim() === '') {
    e.preventDefault();
    const list = li.parentElement;
    if (!list) return;

    // Remove the empty li
    list.removeChild(li);

    // Insert a new paragraph after the list
    const p = document.createElement('p');
    p.innerHTML = '<br>';
    list.parentNode?.insertBefore(p, list.nextSibling);

    // Remove the list if it is now empty
    if (list.children.length === 0) {
      list.parentNode?.removeChild(list);
    }

    // Move caret into the new paragraph
    const newRange = document.createRange();
    newRange.setStart(p, 0);
    newRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(newRange);
  }
}

/** Handle Backspace — exit list when at the start of a list item. */
function handleBackspace(e: KeyboardEvent, root: Element): void {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;

  const range = sel.getRangeAt(0);
  if (!range.collapsed) return;
  if (range.startOffset !== 0) return;

  // Are we at the very start of a list item?
  let node: Node | null = range.startContainer;
  let li: HTMLElement | null = null;
  while (node && node !== root) {
    if (
      node.nodeType === Node.ELEMENT_NODE &&
      (node as Element).tagName === 'LI'
    ) {
      li = node as HTMLElement;
      break;
    }
    node = node.parentNode;
  }
  if (!li) return;

  // Only act on first list item to avoid fighting browser default behavior
  const list = li.parentElement;
  if (!list || li !== list.firstElementChild) return;

  e.preventDefault();

  const p = document.createElement('p');
  p.innerHTML = li.innerHTML || '<br>';
  list.parentNode?.insertBefore(p, list);
  list.removeChild(li);

  if (list.children.length === 0) {
    list.parentNode?.removeChild(list);
  }

  // Move caret to start of new paragraph
  const newRange = document.createRange();
  newRange.setStart(p, 0);
  newRange.collapse(true);
  sel.removeAllRanges();
  sel.addRange(newRange);
}

/**
 * Handle Space key — detect markdown shorthand at start of a block.
 * "- " → unordered list, "1. " → ordered list.
 */
function handleSpace(
  e: KeyboardEvent,
  content: HTMLElement,
  root: Element,
): void {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;

  const range = sel.getRangeAt(0);
  if (!range.collapsed) return;

  // We need the current text of the block to check for "- " or "1."
  const container = range.startContainer;
  if (container.nodeType !== Node.TEXT_NODE) return;

  const textNode = container as Text;
  const textBefore = textNode.textContent?.slice(0, range.startOffset) ?? '';

  if (textBefore === '-' || textBefore === '*') {
    e.preventDefault();
    // Clear the text and toggle an unordered list
    textNode.textContent = textNode.textContent?.slice(range.startOffset) ?? '';
    toggleUnorderedList(root);
  } else if (/^1\./.test(textBefore)) {
    e.preventDefault();
    textNode.textContent = textNode.textContent?.slice(range.startOffset) ?? '';
    toggleOrderedList(root);
  }
}
