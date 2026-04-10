import { scanDOM } from "./dom-scanner.js";
import { captureElements } from "./element-capture.js";
import { createWorld, createBodiesFromElements, fractureAtPoint, stepWorld } from "./physics-engine.js";
import { createOverlay, renderFrame } from "./renderer.js";
import { createControlPanel, setHasFractured } from "./ui.js";

// State lives on window so the single message listener (registered once)
// always references the current values, even after re-injection.
const S = (window.__breakItState ??= {
  active: false,
  hasFractured: false,
  space: null,
  bodyData: null,
  overlay: null,
  controlPanel: null,
  animFrameId: null,
  mousePos: null,
  hiddenElements: [],
});

function activate(screenshot) {
  if (S.active) return;
  S.active = true;
  S.hasFractured = false;
  setHasFractured(false);

  const elements = scanDOM(100);

  captureElements(screenshot, elements).then((textures) => {
    S.space = createWorld();
    S.bodyData = createBodiesFromElements(S.space, elements, textures);

    S.overlay = createOverlay();

    // Hide ALL body children so nothing shows through the opaque canvas.
    // We do this after creating the overlay so we can skip our own elements.
    for (const child of document.body.children) {
      if (child === S.overlay.canvas) continue;
      if (!(child instanceof HTMLElement)) continue;
      S.hiddenElements.push({ element: child, prev: child.style.visibility });
      child.style.visibility = "hidden";
    }

    S.overlay.canvas.addEventListener("click", onCanvasClick);
    S.overlay.canvas.addEventListener("mousemove", onCanvasMouseMove);

    S.controlPanel = createControlPanel(reinitialize, deactivate);

    startLoop();
  });
}

function startLoop() {
  let lastTime = performance.now();

  function tick(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    for (const [body, data] of S.bodyData) {
      if (!data.fragTexture && data.rect) {
        body.position.x = data.rect.x + data.rect.width / 2;
        body.position.y = data.rect.y + data.rect.height / 2;
        body.velocity.x = 0;
        body.velocity.y = 0;
        body.angularVel = 0;
        body.rotation = 0;
      }
    }

    const steps = Math.min(Math.floor(dt * 60), 3);
    for (let i = 0; i < Math.max(steps, 1); i++) {
      stepWorld(S.space);
    }

    renderFrame(S.overlay.ctx, S.space, S.bodyData, S.mousePos);

    S.animFrameId = requestAnimationFrame(tick);
  }

  S.animFrameId = requestAnimationFrame(tick);
}

function onCanvasClick(e) {
  const rect = S.overlay.canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const didFracture = fractureAtPoint(S.space, S.bodyData, x, y);
  if (didFracture) {
    S.hasFractured = true;
    setHasFractured(true);
  }
}

function onCanvasMouseMove(e) {
  const rect = S.overlay.canvas.getBoundingClientRect();
  S.mousePos = {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  };
}

function cleanup() {
  if (S.animFrameId) {
    cancelAnimationFrame(S.animFrameId);
    S.animFrameId = null;
  }

  if (S.overlay) {
    S.overlay.canvas.remove();
    S.overlay = null;
  }

  for (const { element, prev } of S.hiddenElements) {
    element.style.visibility = prev;
  }
  S.hiddenElements = [];

  if (S.space) {
    S.space.clear();
    S.space = null;
  }
  S.bodyData = null;
  S.mousePos = null;
}

function reinitialize() {
  cleanup();
  S.active = false;

  if (S.controlPanel) {
    S.controlPanel.remove();
    S.controlPanel = null;
  }

  // Wait two frames so the browser fully repaints the restored DOM
  // before capturing the screenshot. Without this, the screenshot may
  // still show the hidden/broken state.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      chrome.runtime.sendMessage({ action: "captureTab" }, (response) => {
        if (response?.screenshot) {
          activate(response.screenshot);
        }
      });
    });
  });
}

function deactivate() {
  cleanup();
  S.active = false;

  if (S.controlPanel) {
    S.controlPanel.remove();
    S.controlPanel = null;
  }
}

// Register the message listener exactly once per page.
// The listener references functions that read from window.__breakItState,
// so it always operates on the current state regardless of re-injection.
if (!window.__breakItListener) {
  window.__breakItListener = true;

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.action === "init" && msg.screenshot) {
      activate(msg.screenshot);
    }
    if (msg.action === "reinitialize") {
      reinitialize();
    }
    if (msg.action === "deactivate") {
      deactivate();
    }
    if (msg.action === "queryState") {
      sendResponse({ active: S.active, hasFractured: S.hasFractured });
      return true;
    }
  });
}
