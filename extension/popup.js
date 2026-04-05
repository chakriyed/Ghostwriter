const statusText = document.querySelector("#statusText");

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const activeTab = tabs[0];

  if (!activeTab?.id) {
    statusText.textContent = "No active tab found.";
    return;
  }

  chrome.tabs.sendMessage(activeTab.id, { type: "ghostwriter:status" }, (response) => {
    if (chrome.runtime.lastError) {
      statusText.textContent =
        "This page does not currently allow the Ghostwriter content script.";
      return;
    }

    statusText.textContent = response?.message
      ? response.message
      : "Ghostwriter is ready when an editable field is focused.";
  });
});
