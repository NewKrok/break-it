const SKIP_TAGS = new Set([
  "SCRIPT", "STYLE", "NOSCRIPT", "LINK", "META", "HEAD", "BR", "HR",
  "CANVAS", "VIDEO", "AUDIO", "IFRAME",
]);

const MIN_SIZE = 8;
const MIN_AREA = 200;
const CHILD_MIN_SIZE = 8;

/**
 * Returns true if the element has its own visual appearance (background,
 * border, shadow, or is a replaced/form element like img, input, svg, etc.)
 * rather than being a purely structural wrapper.
 */
function hasOwnVisuals(el, style) {
  const replaced = new Set(["IMG", "SVG", "INPUT", "TEXTAREA", "SELECT", "BUTTON", "VIDEO", "CANVAS", "PICTURE"]);
  if (replaced.has(el.tagName)) return true;

  const bg = style.backgroundColor;
  const hasBg = bg && bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)";
  if (hasBg) return true;

  const bgImg = style.backgroundImage;
  if (bgImg && bgImg !== "none") return true;

  const border = parseFloat(style.borderWidth);
  if (border > 0 && style.borderStyle !== "none") return true;

  const shadow = style.boxShadow;
  if (shadow && shadow !== "none") return true;

  return false;
}

export function scanDOM(maxElements = 500) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const candidates = [];

  function getVisibleChildren(el) {
    const result = [];
    for (const child of el.children) {
      if (!(child instanceof HTMLElement)) continue;
      if (SKIP_TAGS.has(child.tagName)) continue;
      const cs = getComputedStyle(child);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const cr = child.getBoundingClientRect();
      if (cr.width >= CHILD_MIN_SIZE && cr.height >= CHILD_MIN_SIZE) {
        result.push(child);
      }
    }
    return result;
  }

  function addCandidate(el, rect) {
    const cx = Math.max(0, rect.x);
    const cy = Math.max(0, rect.y);
    const cw = Math.min(rect.width, vw - cx);
    const ch = Math.min(rect.height, vh - cy);
    if (cw >= MIN_SIZE && ch >= MIN_SIZE && cw * ch >= MIN_AREA) {
      candidates.push({ element: el, rect: { x: cx, y: cy, width: cw, height: ch }, area: cw * ch });
    }
  }

  function walk(el, depth) {
    if (candidates.length >= maxElements * 4) return;
    if (!(el instanceof HTMLElement)) return;
    if (SKIP_TAGS.has(el.tagName)) return;

    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) return;

    const rect = el.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (w < MIN_SIZE || h < MIN_SIZE) return;
    if (rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw) return;

    const area = w * h;
    if (area < MIN_AREA) return;

    const visibleChildren = getVisibleChildren(el);

    if (visibleChildren.length > 0 && depth < 12) {
      // Check how much of this element's area the children cover.
      let childrenArea = 0;
      for (const child of visibleChildren) {
        const cr = child.getBoundingClientRect();
        childrenArea += cr.width * cr.height;
      }
      const coverage = childrenArea / area;

      // If this element has its own visual appearance (background, border, etc.)
      // and children don't cover most of its area, treat it as a single piece.
      // This prevents e.g. an input field from being split into its icons while
      // losing the field's background and border.
      if (hasOwnVisuals(el, style) && coverage < 0.6) {
        addCandidate(el, rect);
        return;
      }

      for (const child of visibleChildren) {
        walk(child, depth + 1);
      }
      return;
    }

    // Leaf element (no visible children) — add it as a candidate.
    addCandidate(el, rect);
  }

  for (const child of document.body.children) {
    walk(child, 0);
  }

  candidates.sort((a, b) => b.area - a.area);
  return removeOverlaps(candidates.slice(0, maxElements));
}

function removeOverlaps(elements) {
  const result = [];
  const removed = new Set();
  for (let i = 0; i < elements.length; i++) {
    if (removed.has(i)) continue;
    const a = elements[i].rect;
    for (let j = i + 1; j < elements.length; j++) {
      if (removed.has(j)) continue;
      const b = elements[j].rect;
      const overlapX = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
      const overlapY = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
      if (b.width * b.height > 0 && (overlapX * overlapY) / (b.width * b.height) > 0.8) {
        removed.add(i);
        break;
      }
    }
  }
  for (let i = 0; i < elements.length; i++) {
    if (!removed.has(i)) result.push(elements[i]);
  }
  return result;
}
