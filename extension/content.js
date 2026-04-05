function findEditableFields() {
  return [
    ...document.querySelectorAll("textarea, input[type='text'], [contenteditable='true']"),
  ];
}

function injectHint(field) {
  if (field.dataset.ghostwriterBound === "true") {
    return;
  }

  field.dataset.ghostwriterBound = "true";
  field.addEventListener("focus", () => {
    field.style.outline = "2px solid rgba(182, 70, 45, 0.35)";
    field.style.outlineOffset = "2px";
    field.title =
      "Ghostwriter MVP: this field can later receive style-aware suggestions.";
  });
}

function bindEditableFields() {
  const fields = findEditableFields();

  for (const field of fields) {
    injectHint(field);
  }

  return fields.length;
}

bindEditableFields();

const observer = new MutationObserver(() => {
  bindEditableFields();
});

observer.observe(document.documentElement, {
  childList: true,
  subtree: true,
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "ghostwriter:status") {
    const fieldCount = bindEditableFields();

    sendResponse({
      message:
        fieldCount > 0
          ? `Ghostwriter found ${fieldCount} editable field${fieldCount === 1 ? "" : "s"} on this page.`
          : "Ghostwriter did not find any editable fields on this page yet.",
    });
  }
});
