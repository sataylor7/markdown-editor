/**
 * Toolbar rendering and active-state management.
 */

import {
  toggleInline,
  setHeading,
  toggleUnorderedList,
  toggleOrderedList,
  getLinkAtCursor,
} from './commands';
import { selectionIsInTag, getAncestorByTag } from './selection';

// ── SVG icons (inlined) ───────────────────────────────────────────────────────

const ICONS: Record<string, string> = {
  bold: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg>`,
  italic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg>`,
  link: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
  ul: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1" fill="currentColor" stroke="none"/></svg>`,
  ol: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><text x="2" y="8" font-size="7" fill="currentColor" stroke="none">1</text><text x="2" y="14" font-size="7" fill="currentColor" stroke="none">2</text><text x="2" y="20" font-size="7" fill="currentColor" stroke="none">3</text></svg>`,
};

// ── Button descriptors ────────────────────────────────────────────────────────

interface ToolbarItem {
  id: string;
  label: string;
  icon?: string;
  text?: string;
  isActive?: (root: Element) => boolean;
  action: (root: Element, onLinkRequest: () => void) => void;
}

type ToolbarEntry = ToolbarItem | 'separator';

const TOOLBAR_ITEMS: ToolbarEntry[] = [
  {
    id: 'bold',
    label: 'Bold (Ctrl+B)',
    icon: ICONS.bold,
    isActive: (root) => selectionIsInTag('STRONG', root) || selectionIsInTag('B', root),
    action: (root) => toggleInline(root, 'STRONG'),
  },
  {
    id: 'italic',
    label: 'Italic (Ctrl+I)',
    icon: ICONS.italic,
    isActive: (root) => selectionIsInTag('EM', root) || selectionIsInTag('I', root),
    action: (root) => toggleInline(root, 'EM'),
  },
  {
    id: 'link',
    label: 'Insert Link (Ctrl+K)',
    icon: ICONS.link,
    isActive: (root) => getLinkAtCursor(root) !== null,
    action: (_root, onLinkRequest) => onLinkRequest(),
  },
  'separator',
  { id: 'h1', label: 'Heading 1', text: 'H1', isActive: (root) => selectionIsInTag('H1', root), action: (root) => setHeading(root, 1) },
  { id: 'h2', label: 'Heading 2', text: 'H2', isActive: (root) => selectionIsInTag('H2', root), action: (root) => setHeading(root, 2) },
  { id: 'h3', label: 'Heading 3', text: 'H3', isActive: (root) => selectionIsInTag('H3', root), action: (root) => setHeading(root, 3) },
  { id: 'h4', label: 'Heading 4', text: 'H4', isActive: (root) => selectionIsInTag('H4', root), action: (root) => setHeading(root, 4) },
  'separator',
  {
    id: 'ul',
    label: 'Unordered List',
    icon: ICONS.ul,
    isActive: (root) => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return false;
      const li = getAncestorByTag(sel.getRangeAt(0).commonAncestorContainer, 'LI', root);
      return li?.parentElement?.tagName === 'UL';
    },
    action: (root) => toggleUnorderedList(root),
  },
  {
    id: 'ol',
    label: 'Ordered List',
    icon: ICONS.ol,
    isActive: (root) => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return false;
      const li = getAncestorByTag(sel.getRangeAt(0).commonAncestorContainer, 'LI', root);
      return li?.parentElement?.tagName === 'OL';
    },
    action: (root) => toggleOrderedList(root),
  },
];

// ── Toolbar rendering ─────────────────────────────────────────────────────────

export interface ToolbarOptions {
  root: Element;
  content: HTMLElement;
  onLinkRequest: () => void;
}

export function renderToolbar(
  container: HTMLElement,
  options: ToolbarOptions,
): { updateActiveState: () => void } {
  const buttons = new Map<string, HTMLButtonElement>();

  for (const item of TOOLBAR_ITEMS) {
    if (item === 'separator') {
      const sep = document.createElement('div');
      sep.className = 'wmd-separator';
      sep.setAttribute('aria-hidden', 'true');
      container.appendChild(sep);
      continue;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wmd-btn';
    btn.setAttribute('aria-label', item.label);
    btn.setAttribute('aria-pressed', 'false');
    btn.title = item.label;
    btn.tabIndex = -1;

    if (item.icon) {
      btn.innerHTML = item.icon;
    } else if (item.text) {
      btn.textContent = item.text;
    }

    // mousedown: prevent focus loss from the contenteditable
    btn.addEventListener('mousedown', (e) => e.preventDefault());

    // click: selection is still intact in light DOM because mousedown was prevented
    btn.addEventListener('click', () => {
      item.action(options.root, options.onLinkRequest);
      updateActiveState();
    });

    container.appendChild(btn);
    buttons.set(item.id, btn);
  }

  function updateActiveState(): void {
    for (const item of TOOLBAR_ITEMS) {
      if (item === 'separator') continue;
      const btn = buttons.get(item.id);
      if (!btn || !item.isActive) continue;
      btn.setAttribute('aria-pressed', item.isActive(options.root) ? 'true' : 'false');
    }
  }

  return { updateActiveState };
}
