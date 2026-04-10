const RESTRICTED_PREFIXES = [
  "chrome://",
  "chrome-extension://",
  "edge://",
  "about:",
  "chrome-search://",
  "devtools://",
];

function isRestrictedUrl(url) {
  if (!url) return true;
  return RESTRICTED_PREFIXES.some((prefix) => url.startsWith(prefix));
}

function showWarning(msg) {
  const el = document.getElementById("warning");
  el.textContent = msg;
  el.style.display = "block";
}

function showActiveUI(isActive, hasFractured = false) {
  document.getElementById("activateBtn").classList.toggle("hidden", isActive);
  document.getElementById("resetBtn").classList.toggle("hidden", !isActive);
  document.getElementById("deactivateBtn").classList.toggle("hidden", !isActive);

  const resetBtn = document.getElementById("resetBtn");
  resetBtn.disabled = !hasFractured;
  resetBtn.style.opacity = hasFractured ? "1" : "0.4";
  resetBtn.style.cursor = hasFractured ? "pointer" : "default";
}

// Query the content script to see if Break It is active on this tab
(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || isRestrictedUrl(tab.url)) return;

  try {
    const response = await chrome.tabs.sendMessage(tab.id, { action: "queryState" });
    if (response?.active) {
      showActiveUI(true, response.hasFractured);
    }
  } catch {
    // Content script not injected yet — show activate button (default)
  }
})();

document.getElementById("activateBtn").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  if (isRestrictedUrl(tab.url)) {
    showWarning("Cannot activate on this page. Navigate to a regular website first.");
    return;
  }

  const response = await chrome.runtime.sendMessage({
    action: "activate",
    tabId: tab.id,
  });

  if (response?.success) {
    window.close();
  } else {
    showWarning(
      response?.error || "Failed to activate. Try clicking on the page first, then try again."
    );
  }
});

document.getElementById("resetBtn").addEventListener("click", async () => {
  const resetBtn = document.getElementById("resetBtn");
  if (resetBtn.disabled) return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  chrome.tabs.sendMessage(tab.id, { action: "reinitialize" });
  window.close();
});

document.getElementById("deactivateBtn").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  chrome.tabs.sendMessage(tab.id, { action: "deactivate" });
  window.close();
});
