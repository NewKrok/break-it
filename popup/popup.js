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
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  chrome.tabs.sendMessage(tab.id, { action: "reset" });
  window.close();
});
