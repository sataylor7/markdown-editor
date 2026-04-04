const STYLE_ID = 'wysiwyg-markdown-styles';

export function injectStyles(): void {
  if (document.getElementById(STYLE_ID)) return; // already injected
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = css;
  document.head.appendChild(style);
}

const css = `
  .wmd-root {
    display: flex;
    flex-direction: column;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    overflow: hidden;
    background: #fff;
    min-height: 200px;
    box-sizing: border-box;
    font-family: inherit;
  }

  /* ── Toolbar ─────────────────────────────────── */

  .wmd-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px;
    padding: 6px 8px;
    border-bottom: 1px solid #e5e7eb;
    background: #f9fafb;
  }

  .wmd-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border: 1px solid transparent;
    border-radius: 4px;
    background: transparent;
    color: #374151;
    cursor: pointer;
    padding: 0;
    font-size: 13px;
    font-weight: 600;
    transition: background 0.1s, border-color 0.1s;
    user-select: none;
    -webkit-user-select: none;
  }

  .wmd-btn:hover {
    background: #e5e7eb;
    border-color: #d1d5db;
  }

  .wmd-btn[aria-pressed="true"] {
    background: #dbeafe;
    border-color: #93c5fd;
    color: #1d4ed8;
  }

  .wmd-btn svg {
    width: 14px;
    height: 14px;
    pointer-events: none;
  }

  .wmd-separator {
    width: 1px;
    height: 20px;
    background: #e5e7eb;
    margin: 0 4px;
    flex-shrink: 0;
  }

  /* ── Content area ────────────────────────────── */

  .wmd-content {
    flex: 1;
    padding: 16px;
    outline: none;
    overflow-y: auto;
    min-height: 150px;
    line-height: 1.6;
    color: #111827;
    font-size: 15px;
    caret-color: #111827;
    box-sizing: border-box;
  }

  .wmd-content:empty::before {
    content: attr(data-placeholder);
    color: #9ca3af;
    pointer-events: none;
  }

  /* ── Typography inside editor ────────────────── */

  .wmd-content h1,
  .wmd-content h2,
  .wmd-content h3,
  .wmd-content h4 {
    margin: 0.5em 0 0.25em;
    font-weight: 700;
    line-height: 1.3;
  }

  .wmd-content h1 { font-size: 2em; }
  .wmd-content h2 { font-size: 1.5em; }
  .wmd-content h3 { font-size: 1.25em; }
  .wmd-content h4 { font-size: 1.1em; }

  .wmd-content p {
    margin: 0 0 0.75em;
  }

  .wmd-content p:last-child {
    margin-bottom: 0;
  }

  .wmd-content strong { font-weight: 700; }
  .wmd-content em { font-style: italic; }

  .wmd-content a {
    color: #2563eb;
    text-decoration: underline;
    cursor: pointer;
  }

  .wmd-content ul,
  .wmd-content ol {
    margin: 0 0 0.75em;
    padding-left: 1.5em;
  }

  .wmd-content li {
    margin: 0.25em 0;
  }

  /* ── Link popover ────────────────────────────── */

  .wmd-link-popover {
    position: fixed;
    z-index: 9999;
    background: #fff;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    padding: 10px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.12);
    display: flex;
    gap: 6px;
    align-items: center;
    min-width: 280px;
  }

  .wmd-link-popover input {
    flex: 1;
    border: 1px solid #d1d5db;
    border-radius: 4px;
    padding: 5px 8px;
    font-size: 13px;
    outline: none;
  }

  .wmd-link-popover input:focus {
    border-color: #3b82f6;
    box-shadow: 0 0 0 2px rgba(59,130,246,0.2);
  }

  .wmd-link-popover button {
    padding: 5px 10px;
    border-radius: 4px;
    border: 1px solid transparent;
    font-size: 13px;
    cursor: pointer;
    font-weight: 600;
  }

  .wmd-link-popover .wmd-btn-confirm {
    background: #2563eb;
    color: #fff;
  }

  .wmd-link-popover .wmd-btn-confirm:hover {
    background: #1d4ed8;
  }

  .wmd-link-popover .wmd-btn-cancel {
    background: #f3f4f6;
    color: #374151;
    border-color: #d1d5db;
  }

  .wmd-link-popover .wmd-btn-cancel:hover {
    background: #e5e7eb;
  }
`;
