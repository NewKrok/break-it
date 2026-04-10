/**
 * Create the floating reset button in the bottom-right corner.
 * Returns the button element.
 */
export function createResetButton(onReset) {
  const btn = document.createElement("button");
  btn.textContent = "Reset Page";
  btn.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    z-index: 9999999;
    padding: 10px 20px;
    background: #f85149;
    color: #fff;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    transition: opacity 0.2s;
  `;
  btn.addEventListener("mouseenter", () => (btn.style.opacity = "0.85"));
  btn.addEventListener("mouseleave", () => (btn.style.opacity = "1"));
  btn.addEventListener("click", onReset);
  document.body.appendChild(btn);
  return btn;
}
