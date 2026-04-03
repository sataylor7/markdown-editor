/**
 * Entry point.
 *
 * IIFE bundle:  auto-registers <markdown-editor> as a side effect.
 * ESM bundle:   exports the class and a register() helper for explicit registration.
 */

import { MarkdownEditor } from './editor.js';

export { MarkdownEditor };

/**
 * Register the custom element under the given tag name.
 *
 * @param tagName  Custom element tag name (default: 'markdown-editor')
 */
export function register(tagName = 'markdown-editor'): void {
  if (!customElements.get(tagName)) {
    customElements.define(tagName, MarkdownEditor);
  }
}

// Auto-register synchronously so the IIFE bundle works on file:// and served pages alike
if (typeof customElements !== 'undefined') {
  register();
}
