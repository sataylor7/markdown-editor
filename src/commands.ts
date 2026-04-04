/**
 * Formatting commands — operate on the current browser Selection.
 * All functions use the Selection API and Range API directly;
 * no execCommand is used for formatting.
 */

import {
  getCurrentRange,
  getAncestorByTag,
  getBlockAncestor,
  saveRange,
  restoreRange,
} from './selection';

// ── Inline formatting ─────────────────────────────────────────────────────────

/**
 * Toggle an inline element (STRONG or EM) around the current selection.
 */
export function toggleInline(root: Element, tagName: 'STRONG' | 'EM'): void {
  const range = getCurrentRange();
  console.log(`[commands] toggleInline(${tagName}) range:`, range);
  if (!range) { console.warn('[commands] no range from getCurrentRange'); return; }

  const inRoot = root.contains(range.commonAncestorContainer);
  console.log(`[commands] commonAncestorContainer in root:`, inRoot, range.commonAncestorContainer);
  if (!inRoot) { console.warn('[commands] range is outside editor root'); return; }

  console.log(`[commands] range collapsed:`, range.collapsed, '— text:', range.toString());

  const existing = getAncestorByTag(range.commonAncestorContainer, tagName, root);
  console.log(`[commands] existing <${tagName}>:`, existing);

  if (existing) {
    unwrapElement(existing);
  } else {
    if (range.collapsed) { console.warn('[commands] range is collapsed — nothing to wrap'); return; }
    wrapRangeWithElement(range, tagName.toLowerCase());
  }
}

/** Wrap the contents of `range` in a new element with the given tag. */
function wrapRangeWithElement(range: Range, tag: string): void {
  try {
    const wrapper = document.createElement(tag);
    // surroundContents throws if the range partially overlaps a non-text node.
    // In that case, fall back to extractContents + wrap.
    range.surroundContents(wrapper);
    // Restore selection inside the wrapper
    const sel = window.getSelection();
    if (sel) {
      const newRange = document.createRange();
      newRange.selectNodeContents(wrapper);
      sel.removeAllRanges();
      sel.addRange(newRange);
    }
  } catch {
    // Partial overlap — extract, wrap, reinsert
    const fragment = range.extractContents();
    const wrapper = document.createElement(tag);
    wrapper.appendChild(fragment);
    range.insertNode(wrapper);
    const sel = window.getSelection();
    if (sel) {
      const newRange = document.createRange();
      newRange.selectNodeContents(wrapper);
      sel.removeAllRanges();
      sel.addRange(newRange);
    }
  }
}

/** Remove the element wrapper, leaving its children in place. */
function unwrapElement(el: Element): void {
  const parent = el.parentNode;
  if (!parent) return;
  const bookmark = saveRange();
  while (el.firstChild) {
    parent.insertBefore(el.firstChild, el);
  }
  parent.removeChild(el);
  if (bookmark) restoreRange(bookmark);
}

// ── Block formatting ──────────────────────────────────────────────────────────

/**
 * Set the heading level for the block containing the caret.
 * If the block is already the requested heading, convert it back to a paragraph.
 */
export function setHeading(root: Element, level: 1 | 2 | 3 | 4): void {
  const sel = window.getSelection();
  console.log(`[commands] setHeading(${level}) sel:`, sel, 'rangeCount:', sel?.rangeCount);
  if (!sel || sel.rangeCount === 0) { console.warn('[commands] setHeading: no selection'); return; }

  const anchor = sel.getRangeAt(0).commonAncestorContainer;
  console.log(`[commands] setHeading anchor:`, anchor, 'in root:', root.contains(anchor));
  if (!root.contains(anchor)) { console.warn('[commands] setHeading: anchor outside root'); return; }

  let block = getBlockAncestor(anchor, root);

  // If no block found, the caret is directly in the root (empty editor or bare
  // text node). Wrap whatever is there in a <p> first, then replace it.
  if (!block || block === root) {
    block = ensureBlockInRoot(root);
  }
  if (!block) { console.warn('[commands] setHeading: could not find or create block'); return; }

  const targetTag = `H${level}`;
  const newTag = block.tagName === targetTag ? 'P' : targetTag;
  console.log(`[commands] setHeading replacing <${block.tagName}> with <${newTag}>`);
  replaceBlockTag(block, newTag);
}

/**
 * Toggle an unordered list. If the current block is already a <ul><li>,
 * unwrap it back to a <p>. Otherwise convert the block to a list item.
 */
export function toggleUnorderedList(root: Element): void {
  toggleList(root, 'UL');
}

/**
 * Toggle an ordered list. If the current block is already an <ol><li>,
 * unwrap it back to a <p>. Otherwise convert the block to a list item.
 */
export function toggleOrderedList(root: Element): void {
  toggleList(root, 'OL');
}

function toggleList(root: Element, listTag: 'UL' | 'OL'): void {
  const sel = window.getSelection();
  console.log(`[commands] toggleList(${listTag}) sel:`, sel, 'rangeCount:', sel?.rangeCount);
  if (!sel || sel.rangeCount === 0) { console.warn('[commands] toggleList: no selection'); return; }

  const anchorNode = sel.getRangeAt(0).commonAncestorContainer;
  console.log(`[commands] toggleList anchorNode:`, anchorNode, 'in root:', root.contains(anchorNode));
  if (!root.contains(anchorNode)) { console.warn('[commands] toggleList: anchor outside root'); return; }

  // Check if we're already inside a list item of this type
  const li = getAncestorByTag(anchorNode, 'LI', root);
  const list = li ? li.parentElement : null;

  if (li && list && list.tagName === listTag) {
    // Already in this list type → unwrap to paragraph
    const p = document.createElement('p');
    p.innerHTML = li.innerHTML;
    const bookmark = saveRange();

    if (list.children.length === 1) {
      // Last item — remove the whole list
      list.parentNode?.replaceChild(p, list);
    } else {
      // Multiple items — just replace this li with a p after the list
      list.removeChild(li);
      list.parentNode?.insertBefore(p, list.nextSibling);
    }

    // Restore caret inside new paragraph
    if (bookmark) {
      try {
        restoreRange(bookmark);
      } catch {
        collapseInto(p);
      }
    } else {
      collapseInto(p);
    }
    return;
  }

  // Convert current block to a list item
  let block = getBlockAncestor(anchorNode, root);
  if (!block || block === root) block = ensureBlockInRoot(root);
  if (!block) return;

  const li2 = document.createElement('li');
  li2.innerHTML = block.innerHTML;

  const newList = document.createElement(listTag.toLowerCase());
  newList.appendChild(li2);

  block.parentNode?.replaceChild(newList, block);
  collapseInto(li2);
}

// ── Link ──────────────────────────────────────────────────────────────────────

/**
 * Wrap the current selection in an <a> element with the given href.
 * If the selection is already a link, update its href.
 */
export function insertLink(root: Element, href: string): void {
  const range = getCurrentRange();
  if (!range) return;
  // Guard: never mutate outside the editor
  if (!root.contains(range.commonAncestorContainer)) return;

  const existingLink = getAncestorByTag(
    range.commonAncestorContainer,
    'A',
    root,
  );
  if (existingLink) {
    existingLink.setAttribute('href', href);
    return;
  }

  if (range.collapsed) {
    // No selection — insert a placeholder link
    const a = document.createElement('a');
    a.href = href;
    a.textContent = href;
    range.insertNode(a);
    collapseInto(a);
  } else {
    wrapRangeWithElement(range, 'a');
    // Set href on the newly created anchor
    const newLink = getAncestorByTag(
      window.getSelection()?.getRangeAt(0).commonAncestorContainer ??
        range.commonAncestorContainer,
      'A',
      root,
    );
    if (newLink) newLink.setAttribute('href', href);
  }
}

/**
 * Check if the current selection is inside an anchor element.
 * Returns the href if it is, otherwise null.
 */
export function getLinkAtCursor(root: Element): string | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const a = getAncestorByTag(
    sel.getRangeAt(0).commonAncestorContainer,
    'A',
    root,
  );
  return a ? (a.getAttribute('href') ?? '') : null;
}

// ── Internal helpers ──────────────────────────────────────────────────────────

/** Replace a block element with a new one of a different tag, keeping innerHTML. */
function replaceBlockTag(block: Element, newTag: string): void {
  const bookmark = saveRange();
  const newEl = document.createElement(newTag);
  newEl.innerHTML = block.innerHTML;
  block.parentNode?.replaceChild(newEl, block);
  if (bookmark) {
    try {
      restoreRange(bookmark);
    } catch {
      collapseInto(newEl);
    }
  }
}

/**
 * When the caret is directly inside root (no block wrapper), wrap all root
 * children in a <p> and return it so commands have a block to act on.
 */
function ensureBlockInRoot(root: Element): Element | null {
  // Collect all direct children into a <p>
  const p = document.createElement('p');
  while (root.firstChild) {
    p.appendChild(root.firstChild);
  }
  // If the paragraph ended up empty, give it a <br> so it is focusable
  if (!p.textContent?.trim()) p.innerHTML = '<br>';
  root.appendChild(p);
  collapseInto(p);
  return p;
}

function collapseInto(el: Element): void {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}
