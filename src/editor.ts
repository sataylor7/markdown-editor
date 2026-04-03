/**
 * MarkdownEditor — the main Web Component class.
 *
 * Usage:
 *   <markdown-editor value="# Hello" placeholder="Write something..."></markdown-editor>
 *
 * JS API:
 *   editor.value          // → Markdown string (serialized from DOM)
 *   editor.value = "..."  // set Markdown, replaces DOM content
 *   editor.addEventListener('change', e => e.detail.value)
 */

import { styles } from './styles';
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

  // ── Shadow DOM refs ─────────────────────────────────────────────────────────

  private _shadow: ShadowRoot;
  private _editorRoot!: HTMLDivElement;
  private _toolbar!: HTMLDivElement;
  private _content!: HTMLDivElement;
  private _linkPopover: HTMLDivElement | null = null;

  // ── Internal state ──────────────────────────────────────────────────────────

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
    this._shadow = this.attachShadow({ mode: 'open' });

    // Form association (ElementInternals)
    if ('attachInternals' in this) {
      try {
        this._internals = this.attachInternals();
      } catch {
        // Not supported in all environments
      }
    }
  }

  // ── Lifecycle ───────────────────────────────────────────────────────────────

  connectedCallback(): void {
    this._render();
    this._setupEvents();

    // Set initial value from attribute
    const initialValue = this.getAttribute('value');
    if (initialValue) {
      this._setContent(initialValue);
    } else {
      this._ensureDefaultBlock();
    }
    // Sync form value on initial load so FormData works before any edits
    this._internals?.setFormValue(this.value);
  }

  disconnectedCallback(): void {
    this._keymapCleanup?.();
    if (this._selectionChangeHandler) {
      document.removeEventListener(
        'selectionchange',
        this._selectionChangeHandler,
      );
    }
    if (this._debounceTimer !== null) clearTimeout(this._debounceTimer);
  }

  attributeChangedCallback(
    name: string,
    _oldValue: string | null,
    newValue: string | null,
  ): void {
    if (!this._content) return; // Not yet rendered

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

  /** Get the current editor content as a Markdown string. */
  get value(): string {
    if (!this._content) return '';
    return serializeToMarkdown(this._content);
  }

  /** Set editor content from a Markdown string. */
  set value(markdown: string) {
    this.setAttribute('value', markdown);
    if (this._content) {
      this._setContent(markdown);
    }
  }

  get readonly(): boolean {
    return this.hasAttribute('readonly');
  }

  set readonly(val: boolean) {
    if (val) this.setAttribute('readonly', '');
    else this.removeAttribute('readonly');
  }

  get isEmpty(): boolean {
    return this._content?.textContent?.trim() === '';
  }

  // ── Rendering ───────────────────────────────────────────────────────────────

  private _render(): void {
    // Inject styles
    const styleEl = document.createElement('style');
    styleEl.textContent = styles;
    this._shadow.appendChild(styleEl);

    // Editor root wrapper
    this._editorRoot = document.createElement('div');
    this._editorRoot.className = 'editor-root';

    // Toolbar
    this._toolbar = document.createElement('div');
    this._toolbar.className = 'toolbar';
    this._toolbar.setAttribute('role', 'toolbar');
    this._toolbar.setAttribute('aria-label', 'Text formatting');

    // Contenteditable area
    this._content = document.createElement('div');
    this._content.className = 'content';
    this._content.contentEditable = this.hasAttribute('readonly')
      ? 'false'
      : 'true';
    this._content.setAttribute('role', 'textbox');
    this._content.setAttribute('aria-multiline', 'true');
    this._content.setAttribute('spellcheck', 'true');
    this._content.dataset.placeholder =
      this.getAttribute('placeholder') ?? 'Start writing…';

    // Mount toolbar buttons
    const { updateActiveState } = renderToolbar(this._toolbar, {
      root: this._content,
      content: this._content,
      onLinkRequest: () => this._openLinkPopover(),
    });
    this._updateActiveState = updateActiveState;

    this._editorRoot.appendChild(this._toolbar);
    this._editorRoot.appendChild(this._content);
    this._shadow.appendChild(this._editorRoot);

    if (this.hasAttribute('readonly')) {
      this._toolbar.style.display = 'none';
    }
  }

  // ── Event wiring ─────────────────────────────────────────────────────────────

  private _setupEvents(): void {
    // Keymap
    this._keymapCleanup = attachKeymap(this._content, {
      root: this._content,
      onLinkRequest: () => this._openLinkPopover(),
    });

    // Input → debounced change event
    this._content.addEventListener('input', () => {
      if (this._composing) return;
      this._scheduleChange();
    });

    // IME composition
    this._content.addEventListener('compositionstart', () => {
      this._composing = true;
    });
    this._content.addEventListener('compositionend', () => {
      this._composing = false;
      this._scheduleChange();
    });

    // Paste — strip to plain text, then re-parse as block structure
    this._content.addEventListener('paste', (e) => this._handlePaste(e));

    // selectionchange fires on document, not on the element
    this._selectionChangeHandler = () => {
      if (!this._shadow.activeElement && document.activeElement !== this)
        return;
      this._updateActiveState?.();
    };
    document.addEventListener('selectionchange', this._selectionChangeHandler);

    // Click on links in the editor — open link popover
    this._content.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'A') {
        e.preventDefault();
        this._openLinkPopover();
      }
    });
  }

  // ── Content management ────────────────────────────────────────────────────────

  private _setContent(markdown: string): void {
    if (!markdown.trim()) {
      this._content.innerHTML = '<p><br></p>';
      return;
    }
    this._content.innerHTML = parseMarkdown(markdown);
    this._ensureDefaultBlock();
  }

  /** Ensure there is always at least one block element to type into. */
  private _ensureDefaultBlock(): void {
    if (this._content.children.length === 0) {
      const p = document.createElement('p');
      p.innerHTML = '<br>';
      this._content.appendChild(p);
    }
  }

  // ── Change event ──────────────────────────────────────────────────────────────

  private _scheduleChange(): void {
    if (this._debounceTimer !== null) clearTimeout(this._debounceTimer);
    // Dispatch immediate 'input' event
    this.dispatchEvent(
      new CustomEvent('input', {
        bubbles: true,
        composed: true,
        detail: { value: this.value },
      }),
    );

    this._debounceTimer = setTimeout(() => {
      const markdown = this.value;
      // Update form value
      this._internals?.setFormValue(markdown);
      this.dispatchEvent(
        new CustomEvent('change', {
          bubbles: true,
          composed: true,
          detail: { value: markdown },
        }),
      );
    }, DEBOUNCE_MS);
  }

  // ── Paste handling ────────────────────────────────────────────────────────────

  private _handlePaste(e: ClipboardEvent): void {
    e.preventDefault();
    const text = e.clipboardData?.getData('text/plain') ?? '';
    if (!text) return;

    // Insert as plain text using insertText command (preserves undo stack)
    document.execCommand('insertText', false, text);
    this._scheduleChange();
  }

  // ── Link popover ──────────────────────────────────────────────────────────────

  private _openLinkPopover(): void {
    // Save current selection so we can restore it after the popover input steals focus
    const sel = window.getSelection();
    this._savedLinkRange =
      sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;

    const existingHref = getLinkAtCursor(this._content) ?? '';

    // Remove any existing popover
    this._closeLinkPopover();

    const popover = document.createElement('div');
    popover.className = 'link-popover';

    const input = document.createElement('input');
    input.type = 'url';
    input.placeholder = 'https://';
    input.value = existingHref;

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'btn-confirm';
    confirmBtn.textContent = 'Apply';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn-cancel';
    cancelBtn.textContent = 'Cancel';

    const apply = () => {
      const href = input.value.trim();
      // Close popover and re-focus the editor FIRST so that the URL input is
      // no longer active. Browsers block window.getSelection() modifications
      // while a form input has focus, so _restoreSelection() must run after
      // focus has returned to the contenteditable.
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
      if (e.key === 'Enter') {
        e.preventDefault();
        apply();
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
    });

    popover.appendChild(input);
    popover.appendChild(confirmBtn);
    popover.appendChild(cancelBtn);

    // Use fixed positioning anchored to the toolbar's viewport coordinates so
    // the popover is never clipped by overflow:hidden on any ancestor element.
    const toolbarRect = this._toolbar.getBoundingClientRect();
    popover.style.position = 'fixed';
    popover.style.top = `${toolbarRect.bottom + 4}px`;
    popover.style.left = `${toolbarRect.left + 8}px`;
    popover.style.zIndex = '9999';

    // Append to shadow root so it still lives inside the component
    this._shadow.appendChild(popover);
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

  // ── Static form association ───────────────────────────────────────────────────

  static get formAssociated(): boolean {
    return true;
  }
}
