export class MarkdownEditor extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <button id="boldBtn">Bold</button>
      <div id="editor" contenteditable="true" style="border: 1px solid #ccc; padding: 10px;">
        Select some text and click Bold.
      </div>
    `;
    this.querySelector('#boldBtn')?.addEventListener('click', () =>
      this.makeBold(),
    );
  }

  makeBold() {
    const selection = window.getSelection();
    if (!selection?.rangeCount) return;

    const range = selection.getRangeAt(0);
    const strong = document.createElement('strong');

    // Wrap the selected content
    strong.appendChild(range.extractContents());
    range.insertNode(strong);

    // Clear selection for better UX
    selection.removeAllRanges();
  }
}
