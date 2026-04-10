import { scanDOM } from "./dom-scanner.js";
import { captureElements } from "./element-capture.js";
import { createWorld, createBodiesFromElements, fractureAtPoint, stepWorld } from "./physics-engine.js";
import { createOverlay, renderFrame } from "./renderer.js";
import { createControlPanel } from "./ui.js";

let active = false;
let space = null;
let bodyData = null;
let overlay = null;
let resetBtn = null;
let animFrameId = null;
let mousePos = null;
let hiddenElements = [];

function activate(screenshot) {
  if (active) return;
  active = true;

  // 1. Scan DOM for elements
  const elements = scanDOM(100);

  // 2. Capture textures from screenshot
  captureElements(screenshot, elements).then((textures) => {
    // 3. Create physics world
    space = createWorld();
    bodyData = createBodiesFromElements(space, elements, textures);

    // 4. Hide original DOM elements
    for (const { element } of elements) {
      hiddenElements.push({ element, prev: element.style.visibility });
      element.style.visibility = "hidden";
    }

    // 5. Create canvas overlay
    overlay = createOverlay();

    // 6. Set up click handler for fracture
    overlay.canvas.addEventListener("click", onCanvasClick);
    overlay.canvas.addEventListener("mousemove", onCanvasMouseMove);

    // 7. Create control panel (slider + reset button)
    resetBtn = createControlPanel(reset);

    // 8. Start physics + render loop
    startLoop();
  });
}

function startLoop() {
  let lastTime = performance.now();

  function tick(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    // Pin unfractured bodies in place (they're DYNAMIC so fractureBody works,
    // but we don't want them falling until they're actually fractured)
    for (const [body, data] of bodyData) {
      if (!data.fragTexture && data.rect) {
        body.position.x = data.rect.x + data.rect.width / 2;
        body.position.y = data.rect.y + data.rect.height / 2;
        body.velocity.x = 0;
        body.velocity.y = 0;
        body.angularVel = 0;
        body.rotation = 0;
      }
    }

    // Step physics (1/60, 8 velocity iters, 3 position iters — same as demo)
    const steps = Math.min(Math.floor(dt * 60), 3);
    for (let i = 0; i < Math.max(steps, 1); i++) {
      stepWorld(space);
    }

    // Render
    renderFrame(overlay.ctx, space, bodyData, mousePos);

    animFrameId = requestAnimationFrame(tick);
  }

  animFrameId = requestAnimationFrame(tick);
}

function onCanvasClick(e) {
  const rect = overlay.canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  fractureAtPoint(space, bodyData, x, y);
}

function onCanvasMouseMove(e) {
  const rect = overlay.canvas.getBoundingClientRect();
  mousePos = {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  };
}

function reset() {
  active = false;

  // Stop animation
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }

  // Remove overlay canvas
  if (overlay) {
    overlay.canvas.remove();
    overlay = null;
  }

  // Remove reset button
  if (resetBtn) {
    resetBtn.remove();
    resetBtn = null;
  }

  // Restore DOM elements
  for (const { element, prev } of hiddenElements) {
    element.style.visibility = prev;
  }
  hiddenElements = [];

  // Clean up physics
  if (space) {
    space.clear();
    space = null;
  }
  bodyData = null;
  mousePos = null;
}

// Listen for messages from popup / service-worker
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === "init" && msg.screenshot) {
    activate(msg.screenshot);
  }
  if (msg.action === "reset") {
    reset();
  }
});
