# wysiwyg-markdown

A native browser Web Component WYSIWYG editor that stores content as Markdown. Zero dependencies, single file drop-in.

## Quick start

```html
<script src="dist/wysiwyg-markdown.js"></script>

<markdown-editor placeholder="Start writing…"></markdown-editor>
```

That's it. The element registers itself automatically.

## Installation

### Via script tag (no build step)

Download `dist/wysiwyg-markdown.js` and include it on your page:

```html
<script src="wysiwyg-markdown.js"></script>
```

### Via npm (NOT DONE YET)

```bash
npm install wysiwyg-markdown
```

```js
import { register } from 'wysiwyg-markdown';
register(); // registers <markdown-editor>
```

---

## Attributes

| Attribute     | Type    | Description                                      |
|---------------|---------|--------------------------------------------------|
| `value`       | string  | Initial Markdown content                         |
| `placeholder` | string  | Placeholder text shown when empty                |
| `readonly`    | boolean | Disables editing and hides the toolbar           |
| `name`        | string  | Field name for form submission (see Forms below) |

## JavaScript API

```js
const editor = document.querySelector('markdown-editor');

// Read the current content as a Markdown string
editor.value;

// Set content from a Markdown string
editor.value = '# Hello\n\nSome **bold** text.';

// Check if the editor is empty
editor.isEmpty; // boolean

// Toggle readonly
editor.readonly = true;
```

## Events

| Event    | Detail             | Description                                      |
|----------|--------------------|--------------------------------------------------|
| `input`  | `{ value: string }` | Fires on every keystroke (not debounced)        |
| `change` | `{ value: string }` | Fires after the user stops typing (300ms debounce) |

```js
editor.addEventListener('change', (e) => {
  console.log(e.detail.value); // Markdown string
});
```

---

## Supported formatting

| Format          | Toolbar | Keyboard shortcut | Markdown shorthand |
|-----------------|---------|-------------------|--------------------|
| Bold            | ✓       | Ctrl/Cmd+B        |                    |
| Italic          | ✓       | Ctrl/Cmd+I        |                    |
| Link            | ✓       | Ctrl/Cmd+K        |                    |
| Heading 1–4     | ✓       |                   |                    |
| Unordered list  | ✓       |                   | `- ` at line start |
| Ordered list    | ✓       |                   | `1. ` at line start |

---

## Using inside a form

The component is a [form-associated custom element](https://developer.mozilla.org/en-US/docs/Web/API/ElementInternals). Add a `name` attribute and it participates in form submission just like a `<textarea>` — no extra JavaScript needed.

```html
<form id="my-form">
  <markdown-editor name="body" value="# Hello"></markdown-editor>
  <button type="submit">Submit</button>
</form>
```

```js
document.getElementById('my-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const data = new FormData(e.target);
  console.log(data.get('body')); // → Markdown string
});
```

The editor's Markdown value is kept in sync with the form automatically — on initial load, on programmatic `value` changes, and on every edit.

> **Browser support:** `ElementInternals` is supported in Chrome 77+, Firefox 93+, and Safari 16.4+. In older browsers the component still works; read the value manually with `editor.value` instead of `FormData`.

---

## Building from source

```bash
npm install
npm run build    # outputs to dist/
npm run dev      # watch mode
```

Open `demo/index.html` in a browser to see a live demo (no server required).

---

## License

MIT
