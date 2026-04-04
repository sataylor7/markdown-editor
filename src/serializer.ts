/**
 * DOM → Markdown serializer.
 * Performs a depth-first walk of the contenteditable's children and converts
 * each allowed element to its Markdown equivalent.
 */

/** Serialize the contents of the contenteditable root to a Markdown string. */
export function serializeToMarkdown(root: Element): string {
  const parts: string[] = [];
  for (const child of Array.from(root.childNodes)) {
    parts.push(serializeNode(child));
  }
  // Collapse runs of 3+ newlines down to 2 (one blank line between blocks)
  return parts.join('').replace(/\n{3,}/g, '\n\n').trim();
}

// ── Node dispatch ─────────────────────────────────────────────────────────────

function serializeNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeMarkdown(node.textContent ?? '');
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as Element;

  switch (el.tagName) {
    case 'H1': return `# ${serializeChildren(el)}\n\n`;
    case 'H2': return `## ${serializeChildren(el)}\n\n`;
    case 'H3': return `### ${serializeChildren(el)}\n\n`;
    case 'H4': return `#### ${serializeChildren(el)}\n\n`;
    case 'P':
    case 'DIV': {
      // Treat <div> as a paragraph — the browser creates these on Enter in some cases.
      // Skip blocks that are empty or contain only a <br> (cursor placeholder).
      const text = serializeChildren(el).replace(/\n/g, '').trim();
      if (!text) return '';
      return `${serializeChildren(el)}\n\n`;
    }
    case 'STRONG': return `**${serializeChildren(el)}**`;
    case 'B':      return `**${serializeChildren(el)}**`;
    case 'EM':     return `_${serializeChildren(el)}_`;
    case 'I':      return `_${serializeChildren(el)}_`;
    case 'A': {
      const href = el.getAttribute('href') ?? '';
      return `[${serializeChildren(el)}](${href})`;
    }
    case 'UL': return serializeList(el, 'ul');
    case 'OL': return serializeList(el, 'ol');
    case 'LI': return serializeChildren(el); // handled by parent list serializer
    case 'BR': return ''; // lone <br> is just a cursor placeholder in empty blocks
    default:
      return serializeChildren(el);
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function serializeChildren(el: Element): string {
  return Array.from(el.childNodes).map(serializeNode).join('');
}

function serializeList(el: Element, kind: 'ul' | 'ol'): string {
  const items = Array.from(el.children).filter(c => c.tagName === 'LI');
  const lines = items.map((li, index) => {
    const bullet = kind === 'ul' ? '-' : `${index + 1}.`;
    return `${bullet} ${serializeChildren(li)}`;
  });
  return lines.join('\n') + '\n\n';
}

/**
 * Escape characters that are Markdown-significant.
 * `#` is escaped because a text node starting with `#` inside a heading would
 * produce output like `## # text` which parses as a nested heading.
 */
function escapeMarkdown(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\*/g, '\\*')
    .replace(/_/g, '\\_')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .replace(/^(#{1,6}\s)/gm, '\\$1'); // escape leading # sequences
}
