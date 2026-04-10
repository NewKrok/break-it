const SKIP_TAGS = new Set([
  "SCRIPT", "STYLE", "NOSCRIPT", "LINK", "META", "HEAD", "BR", "HR",
  "CANVAS", "VIDEO", "AUDIO", "IFRAME",
]);

const MIN_SIZE = 32;
const MIN_AREA = 1500;
const MAX_AREA = 60000;
const CHILD_MIN_SIZE = 16;

export function scanDOM(maxElements = 100) {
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

    if (area > MAX_AREA) {
      if (visibleChildren.length > 0 && depth < 10) {
        for (const child of visibleChildren) {
          walk(child, depth + 1);
        }
      } else {
        const cx = Math.max(0, rect.x);
        const cy = Math.max(0, rect.y);
        const cw = Math.min(w, vw - cx);
        const ch = Math.min(h, vh - cy);
        if (cw >= MIN_SIZE && ch >= MIN_SIZE && cw * ch >= MIN_AREA) {
          candidates.push({ element: el, rect: { x: cx, y: cy, width: cw, height: ch }, area: cw * ch });
        }
      }
      return;
    }

    if (visibleChildren.length > 0 && depth < 10 && area > MIN_AREA * 3) {
      let childrenArea = 0;
      for (const child of visibleChildren) {
        const cr = child.getBoundingClientRect();
        childrenArea += cr.width * cr.height;
      }
      if (childrenArea / area > 0.3) {
        for (const child of visibleChildren) {
          walk(child, depth + 1);
        }
        return;
      }
    }

    candidates.push({
      element: el,
      rect: {
        x: Math.max(0, rect.x),
        y: Math.max(0, rect.y),
        width: Math.min(w, vw - Math.max(0, rect.x)),
        height: Math.min(h, vh - Math.max(0, rect.y)),
      },
      area,
    });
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
