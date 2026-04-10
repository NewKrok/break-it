import { getBlastRadius, setBlastRadius } from "./config.js";

const FONT_FAMILY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

let hasFractured = false;

export function setHasFractured(value) {
  hasFractured = value;
  if (resetBtnRef) {
    resetBtnRef.disabled = !hasFractured;
    resetBtnRef.style.opacity = hasFractured ? "1" : "0.4";
    resetBtnRef.style.cursor = hasFractured ? "pointer" : "default";
  }
}

let resetBtnRef = null;

/**
 * Create the floating control panel in the bottom-right corner.
 * Contains a blast radius slider, a reset button, and a close (X) button.
 * Returns the container element.
 */
export function createControlPanel(onReset, onClose) {
  const container = document.createElement("div");
  container.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    z-index: 9999999;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 12px;
    background: rgba(30, 30, 30, 0.9);
    border-radius: 10px;
    box-shadow: 0 2px 12px rgba(0,0,0,0.4);
    font-family: ${FONT_FAMILY};
    backdrop-filter: blur(8px);
  `;

  // Blast radius slider
  const sliderGroup = document.createElement("div");
  sliderGroup.style.cssText = "display: flex; align-items: center; gap: 8px;";

  const label = document.createElement("span");
  label.textContent = "Size";
  label.style.cssText = "color: #ccc; font-size: 12px; font-weight: 500; white-space: nowrap;";

  const slider = document.createElement("input");
  slider.type = "range";
  slider.min = "30";
  slider.max = "400";
  slider.value = String(getBlastRadius());
  slider.style.cssText = `
    width: 100px;
    height: 4px;
    accent-color: #f85149;
    cursor: pointer;
  `;

  const valueLabel = document.createElement("span");
  valueLabel.textContent = slider.value;
  valueLabel.style.cssText = "color: #fff; font-size: 12px; font-weight: 600; min-width: 28px; text-align: right;";

  slider.addEventListener("input", () => {
    setBlastRadius(Number(slider.value));
    valueLabel.textContent = slider.value;
  });

  sliderGroup.appendChild(label);
  sliderGroup.appendChild(slider);
  sliderGroup.appendChild(valueLabel);

  // Reset button — disabled until something is fractured
  const btn = document.createElement("button");
  btn.textContent = "Reset";
  btn.disabled = true;
  btn.style.cssText = `
    padding: 6px 16px;
    background: #f85149;
    color: #fff;
    border: none;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 600;
    font-family: ${FONT_FAMILY};
    cursor: default;
    transition: opacity 0.2s;
    white-space: nowrap;
    opacity: 0.4;
  `;
  btn.addEventListener("mouseenter", () => {
    if (!btn.disabled) btn.style.opacity = "0.85";
  });
  btn.addEventListener("mouseleave", () => {
    if (!btn.disabled) btn.style.opacity = "1";
  });
  btn.addEventListener("click", () => {
    if (!btn.disabled) onReset();
  });
  resetBtnRef = btn;

  // Close (X) button — deactivates the extension
  const closeBtn = document.createElement("button");
  closeBtn.textContent = "\u2715";
  closeBtn.title = "Deactivate Break It";
  closeBtn.style.cssText = `
    width: 28px;
    height: 28px;
    padding: 0;
    background: #30363d;
    color: #e0e0e0;
    border: none;
    border-radius: 6px;
    font-size: 16px;
    font-weight: 600;
    font-family: ${FONT_FAMILY};
    cursor: pointer;
    transition: opacity 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
  `;
  closeBtn.addEventListener("mouseenter", () => (closeBtn.style.opacity = "0.85"));
  closeBtn.addEventListener("mouseleave", () => (closeBtn.style.opacity = "1"));
  closeBtn.addEventListener("click", onClose);

  container.appendChild(sliderGroup);
  container.appendChild(btn);
  container.appendChild(closeBtn);
  document.body.appendChild(container);
  return container;
}
