chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "activate") {
    activateTab(msg.tabId);
  }
  if (msg.action === "captureTab") {
    chrome.tabs.captureVisibleTab(null, { format: "png" }, (dataUrl) => {
      sendResponse({ screenshot: dataUrl });
    });
    return true; // async sendResponse
  }
});

async function activateTab(tabId) {
  // 1. Capture screenshot first
  const screenshot = await new Promise((resolve) => {
    chrome.tabs.captureVisibleTab(null, { format: "png" }, resolve);
  });

  // 2. Inject the bundled content script
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content/content.js"],
  });

  // 3. Send screenshot + activate signal to content script
  chrome.tabs.sendMessage(tabId, {
    action: "init",
    screenshot,
  });
}
