/**
 * Utilities for working with browser Selection and Range objects.
 * Provides bookmark/restore so DOM mutations don't lose the cursor.
 */

export interface RangeBookmark {
  startContainer: Node;
  startOffset: number;
  endContainer: Node;
  endOffset: number;
  collapsed: boolean;
}

/** Save the current selection as a bookmark that survives DOM mutations. */
export function saveRange(): RangeBookmark | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  return {
    startContainer: range.startContainer,
    startOffset: range.startOffset,
    endContainer: range.endContainer,
    endOffset: range.endOffset,
    collapsed: range.collapsed,
  };
}

/** Restore a previously saved bookmark into the browser selection. */
export function restoreRange(bookmark: RangeBookmark): void {
  const sel = window.getSelection();
  if (!sel) return;
  // If the bookmarked nodes were removed from the DOM by a replaceChild call,
  // addRange will throw. Guard with a document.contains check first.
  if (!document.contains(bookmark.startContainer)) return;
  try {
    const range = document.createRange();
    range.setStart(bookmark.startContainer, bookmark.startOffset);
    range.setEnd(bookmark.endContainer, bookmark.endOffset);
    sel.removeAllRanges();
    sel.addRange(range);
  } catch {
    // Silently ignore any remaining edge cases
  }
}

/** Get the current Range, or null if nothing is selected. */
export function getCurrentRange(): Range | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  return sel.getRangeAt(0);
}

/** Replace the current selection with a new range wrapping the given node. */
export function selectNode(node: Node): void {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(node);
  sel.removeAllRanges();
  sel.addRange(range);
}

/** Place the caret at the end of the given node. */
export function collapseToEnd(node: Node): void {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(node);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

/**
 * Walk up the DOM from `node` until we hit `root` or a block-level element.
 * Returns the nearest block ancestor (or the node itself if it is a block).
 */
export function getBlockAncestor(node: Node, root: Element): Element | null {
  const BLOCK_TAGS = new Set([
    'P',
    'DIV',  // browsers create <div> on Enter inside headings
    'H1',
    'H2',
    'H3',
    'H4',
    'LI',
    'UL',
    'OL',
    'BLOCKQUOTE',
  ]);
  let current: Node | null = node;
  while (current && current !== root) {
    if (current.nodeType === Node.ELEMENT_NODE) {
      const el = current as Element;
      if (BLOCK_TAGS.has(el.tagName)) return el;
    }
    current = current.parentNode;
  }
  return null;
}

/**
 * Return the nearest ancestor element of `node` matching `tagName`,
 * stopping at `root`. Returns null if not found.
 */
export function getAncestorByTag(
  node: Node,
  tagName: string,
  root: Element,
): Element | null {
  let current: Node | null = node;
  const tag = tagName.toUpperCase();
  while (current && current !== root) {
    if (
      current.nodeType === Node.ELEMENT_NODE &&
      (current as Element).tagName === tag
    ) {
      return current as Element;
    }
    current = current.parentNode;
  }
  return null;
}

/**
 * Check whether the current selection is (or is inside) an element with `tagName`.
 */
export function selectionIsInTag(tagName: string, root: Element): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;
  return (
    getAncestorByTag(
      sel.getRangeAt(0).commonAncestorContainer,
      tagName,
      root,
    ) !== null
  );
}
