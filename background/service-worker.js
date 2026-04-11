chrome.runtime.setUninstallURL("https://github.com/NewKrok/break-it/issues");

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "activate") {
    activateTab(msg.tabId).then(
      () => sendResponse({ success: true }),
      (err) => sendResponse({ success: false, error: err.message })
    );
    return true; // async sendResponse
  }
  if (msg.action === "captureTab") {
    chrome.tabs.captureVisibleTab(null, { format: "png" }, (dataUrl) => {
      sendResponse({ screenshot: dataUrl });
    });
    return true; // async sendResponse
  }
});

async function activateTab(tabId) {
  // 1. Focus the tab first to ensure captureVisibleTab works
  await chrome.tabs.update(tabId, { active: true });

  // 2. Capture screenshot
  const screenshot = await new Promise((resolve, reject) => {
    chrome.tabs.captureVisibleTab(null, { format: "png" }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(dataUrl);
      }
    });
  });

  // 3. Inject the bundled content script
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content/content.js"],
  });

  // 4. Send screenshot + activate signal to content script
  chrome.tabs.sendMessage(tabId, {
    action: "init",
    screenshot,
  });
}
