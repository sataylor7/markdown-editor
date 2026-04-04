/**
 * MarkdownEditor — main Web Component class.
 *
 * Uses light DOM (no Shadow DOM) so window.getSelection() can always see
 * selections inside the contenteditable. Shadow DOM breaks the Selection API
 * across browsers — startContainer resolves to <body> instead of the actual
 * text node, making all range-based formatting commands fail.
 *
 * Usage:
 *   <markdown-editor value="# Hello" placeholder="Write something..."></markdown-editor>
 *
 * JS API:
 *   editor.value          // → Markdown string (serialized from DOM)
 *   editor.value = "..."  // set Markdown, replaces DOM content
 *   editor.addEventListener('change', e => e.detail.value)
 */

import { injectStyles } from './styles';
import { parseMarkdown } from './parser';
import { serializeToMarkdown } from './serializer';
import { renderToolbar } from './toolbar';
import { attachKeymap } from './keymap';
import { insertLink, getLinkAtCursor } from './commands';

const DEBOUNCE_MS = 300;

export class MarkdownEditor extends HTMLElement {
  static get observedAttributes(): string[] {
    return ['value', 'placeholder', 'readonly', 'name'];
  }

  private _editorRoot!: HTMLDivElement;
  private _toolbar!: HTMLDivElement;
  private _content!: HTMLDivElement;
  private _linkPopover: HTMLDivElement | null = null;

  private _updateActiveState: (() => void) | null = null;
  private _keymapCleanup: (() => void) | null = null;
  private _selectionChangeHandler: (() => void) | null = null;
  private _debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private _internals: ElementInternals | null = null;
  private _composing = false;
  /** Saved selection range before the link popover opens */
  private _savedLinkRange: Range | null = null;

  constructor() {
    super();
    if ('attachInternals' in this) {
      try { this._internals = this.attachInternals(); } catch { /* not supported */ }
    }
  }

  // ── Lifecycle ───────────────────────────────────────────────────────────────

  connectedCallback(): void {
    injectStyles();
    this._render();
    this._setupEvents();

    const initialValue = this.getAttribute('value');
    if (initialValue) {
      this._setContent(initialValue);
    } else {
      this._ensureDefaultBlock();
    }
    this._internals?.setFormValue(this.value);
  }

  disconnectedCallback(): void {
    this._keymapCleanup?.();
    if (this._selectionChangeHandler) {
      document.removeEventListener('selectionchange', this._selectionChangeHandler);
    }
    if (this._debounceTimer !== null) clearTimeout(this._debounceTimer);
  }

  attributeChangedCallback(name: string, _oldValue: string | null, newValue: string | null): void {
    if (!this._content) return;
    switch (name) {
      case 'value':
        this._setContent(newValue ?? '');
        this._internals?.setFormValue(this.value);
        break;
      case 'placeholder':
        this._content.dataset.placeholder = newValue ?? '';
        break;
      case 'readonly':
        this._content.contentEditable = newValue !== null ? 'false' : 'true';
        this._toolbar.style.display = newValue !== null ? 'none' : '';
        break;
    }
  }

  // ── Public API ──────────────────────────────────────────────────────────────

  get value(): string {
    if (!this._content) return '';
    return serializeToMarkdown(this._content);
  }

  set value(markdown: string) {
    this.setAttribute('value', markdown);
    if (this._content) this._setContent(markdown);
  }

  get readonly(): boolean { return this.hasAttribute('readonly'); }
  set readonly(val: boolean) {
    if (val) this.setAttribute('readonly', '');
    else this.removeAttribute('readonly');
  }

  get isEmpty(): boolean { return this._content?.textContent?.trim() === ''; }

  // ── Rendering ───────────────────────────────────────────────────────────────

  private _render(): void {
    this._editorRoot = document.createElement('div');
    this._editorRoot.className = 'wmd-root';

    this._toolbar = document.createElement('div');
    this._toolbar.className = 'wmd-toolbar';
    this._toolbar.setAttribute('role', 'toolbar');
    this._toolbar.setAttribute('aria-label', 'Text formatting');

    this._content = document.createElement('div');
    this._content.className = 'wmd-content';
    this._content.contentEditable = this.hasAttribute('readonly') ? 'false' : 'true';
    this._content.setAttribute('role', 'textbox');
    this._content.setAttribute('aria-multiline', 'true');
    this._content.setAttribute('spellcheck', 'true');
    this._content.dataset.placeholder = this.getAttribute('placeholder') ?? 'Start writing…';

    const { updateActiveState } = renderToolbar(this._toolbar, {
      root: this._content,
      content: this._content,
      onLinkRequest: () => this._openLinkPopover(),
    });
    this._updateActiveState = updateActiveState;

    this._editorRoot.appendChild(this._toolbar);
    this._editorRoot.appendChild(this._content);
    this.appendChild(this._editorRoot);

    if (this.hasAttribute('readonly')) this._toolbar.style.display = 'none';
  }

  // ── Event wiring ─────────────────────────────────────────────────────────────

  private _setupEvents(): void {
    this._keymapCleanup = attachKeymap(this._content, {
      root: this._content,
      onLinkRequest: () => this._openLinkPopover(),
    });

    this._content.addEventListener('input', () => {
      if (this._composing) return;
      this._scheduleChange();
    });

    this._content.addEventListener('compositionstart', () => { this._composing = true; });
    this._content.addEventListener('compositionend', () => {
      this._composing = false;
      this._scheduleChange();
    });

    this._content.addEventListener('paste', (e) => this._handlePaste(e));

    this._selectionChangeHandler = () => this._updateActiveState?.();
    document.addEventListener('selectionchange', this._selectionChangeHandler);

    this._content.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'A') {
        e.preventDefault();
        this._openLinkPopover();
      }
    });
  }

  // ── Content management ───────────────────────────────────────────────────────

  private _setContent(markdown: string): void {
    if (!markdown.trim()) {
      this._content.innerHTML = '<p><br></p>';
      return;
    }
    this._content.innerHTML = parseMarkdown(markdown);
    this._ensureDefaultBlock();
  }

  private _ensureDefaultBlock(): void {
    if (this._content.children.length === 0) {
      const p = document.createElement('p');
      p.innerHTML = '<br>';
      this._content.appendChild(p);
    }
  }

  // ── Change event ─────────────────────────────────────────────────────────────

  private _scheduleChange(): void {
    if (this._debounceTimer !== null) clearTimeout(this._debounceTimer);
    this.dispatchEvent(new CustomEvent('input', { bubbles: true, composed: true, detail: { value: this.value } }));
    this._debounceTimer = setTimeout(() => {
      const markdown = this.value;
      this._internals?.setFormValue(markdown);
      this.dispatchEvent(new CustomEvent('change', { bubbles: true, composed: true, detail: { value: markdown } }));
    }, DEBOUNCE_MS);
  }

  // ── Paste ────────────────────────────────────────────────────────────────────

  private _handlePaste(e: ClipboardEvent): void {
    e.preventDefault();
    const text = e.clipboardData?.getData('text/plain') ?? '';
    if (!text) return;
    document.execCommand('insertText', false, text);
    this._scheduleChange();
  }

  // ── Link popover ─────────────────────────────────────────────────────────────

  private _openLinkPopover(): void {
    const sel = window.getSelection();
    this._savedLinkRange = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
    const existingHref = getLinkAtCursor(this._content) ?? '';

    this._closeLinkPopover();

    const popover = document.createElement('div');
    popover.className = 'wmd-link-popover';

    const input = document.createElement('input');
    input.type = 'url';
    input.placeholder = 'https://';
    input.value = existingHref;

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'wmd-btn-confirm';
    confirmBtn.textContent = 'Apply';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'wmd-btn-cancel';
    cancelBtn.textContent = 'Cancel';

    const apply = () => {
      const href = input.value.trim();
      this._closeLinkPopover();
      this._content.focus();
      if (href) {
        this._restoreSelection();
        insertLink(this._content, href);
        this._scheduleChange();
      }
    };

    const cancel = () => {
      this._closeLinkPopover();
      this._content.focus();
    };

    confirmBtn.addEventListener('click', apply);
    cancelBtn.addEventListener('click', cancel);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); apply(); }
      if (e.key === 'Escape') { e.preventDefault(); cancel(); }
    });

    popover.appendChild(input);
    popover.appendChild(confirmBtn);
    popover.appendChild(cancelBtn);

    const toolbarRect = this._toolbar.getBoundingClientRect();
    popover.style.top = `${toolbarRect.bottom + 4}px`;
    popover.style.left = `${toolbarRect.left + 8}px`;

    document.body.appendChild(popover);
    this._linkPopover = popover;

    requestAnimationFrame(() => input.focus());
  }

  private _closeLinkPopover(): void {
    this._linkPopover?.parentNode?.removeChild(this._linkPopover);
    this._linkPopover = null;
  }

  private _restoreSelection(): void {
    if (!this._savedLinkRange) return;
    const sel = window.getSelection();
    if (!sel) return;
    sel.removeAllRanges();
    sel.addRange(this._savedLinkRange);
    this._savedLinkRange = null;
  }

  static get formAssociated(): boolean { return true; }
}
