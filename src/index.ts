/**
 * Entry point.
 *
 * IIFE bundle:  auto-registers <markdown-editor> as a side effect.
 * ESM bundle:   exports the class and a register() helper for explicit registration.
 */

export { MarkdownEditor } from './editor.js';

/**
 * Register the custom element under the given tag name.
 * The IIFE bundle calls this automatically with the default tag name.
 *
 * @param tagName  Custom element tag name (default: 'markdown-editor')
 */
export function register(tagName = 'markdown-editor'): void {
  if (customElements.get(tagName)) return; // Already registered
  // Dynamically import to avoid circular dep at module evaluation time
  import('./editor.js').then(({ MarkdownEditor }) => {
    customElements.define(tagName, MarkdownEditor);
  });
}

// Auto-register in IIFE/browser context
// (The ESM consumer can call register() themselves.)
if (typeof window !== 'undefined' && typeof customElements !== 'undefined') {
  import('./editor.js').then(({ MarkdownEditor }) => {
    if (!customElements.get('markdown-editor')) {
      customElements.define('markdown-editor', MarkdownEditor);
    }
  });
}
