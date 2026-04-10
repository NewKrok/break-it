# Break It — Development Guide

## What is this?

A Chrome Manifest V3 extension that shatters webpage elements using Voronoi fracture physics. Users click elements to break them into fragments that fly apart and fall with realistic gravity.

## Tech Stack

- **Language**: Vanilla JavaScript (ES6 modules)
- **Physics**: `@newkrok/nape-js` v3.25.1 — 2D rigid-body engine with built-in `fractureBody()`
- **Rendering**: Canvas 2D API with polygon clipping
- **Build**: esbuild (IIFE bundle targeting Chrome 110+)
- **Extension**: Chrome Manifest V3

## Project Structure

```
content/           Content scripts (injected into webpages)
  content.js       Main orchestrator — lifecycle, animation loop, event handling
  dom-scanner.js   Finds breakable DOM elements by size/visibility
  element-capture.js  Crops textures from full-page screenshot
  physics-engine.js   Physics world, body creation, Voronoi fracture, texture cropping
  renderer.js      Canvas overlay creation and per-frame rendering
  ui.js            Reset button UI
background/
  service-worker.js  Screenshot capture + content script injection
popup/
  popup.html       Extension popup UI (Activate / Reset buttons)
  popup.js         Popup event handlers
icons/             Extension icons (currently placeholders)
scripts/
  gen-icons.mjs    Generates placeholder PNG icons
dist/              Build output (gitignored)
```

## Build & Development

```bash
npm install
npm run build        # Bundle to dist/
```

Load `dist/` as an unpacked extension in `chrome://extensions` (Developer mode).

There is no dev server or hot reload — rebuild and click "Update" in Chrome after changes.

## Architecture Flow

```
Popup "Activate" → service-worker captures screenshot → injects content.js
→ content.js: scanDOM → captureElements → createWorld → createBodiesFromElements
→ Hide original DOM elements → Canvas overlay → Animation loop
→ Click: fractureAtPoint → Voronoi split → fragments with cropped textures
→ "Reset": restore DOM, remove overlay, clear physics
```

## Key Constants

| Constant | File | Value | Purpose |
|---|---|---|---|
| `BLAST_RADIUS` | physics-engine, renderer | 150px | Fracture hit detection radius |
| `FRAGMENT_COUNT` | physics-engine | 6 | Voronoi pieces per fracture |
| `EXPLOSION_IMPULSE` | physics-engine | 200 | Outward force on fragments |
| `MIN_BREAKABLE_AREA` | physics-engine | 800 sq px | Below this, fragments can't re-fracture |
| `MIN_FRAGMENT_AREA` | physics-engine | 300 sq px | Below this, fragments are discarded |
| `MIN_SIZE` | dom-scanner | 32px | Minimum element dimension |
| `MIN_AREA` / `MAX_AREA` | dom-scanner | 1500 / 60000 sq px | Element selection range |

## Coding Conventions

- No framework, no TypeScript — keep it vanilla JS
- Modules export pure functions where possible
- Physics constants are module-level `const` declarations
- Canvas rendering uses save/restore for transform isolation
- DOM elements are hidden with `visibility: hidden` (not removed) so they can be restored

## Known Issues

- `BLAST_RADIUS` is duplicated in `physics-engine.js` and `renderer.js`
- Icons are 1x1 pixel placeholders — need real artwork before publishing
- No texture memory cleanup on long sessions
- Background DOM elements remain rendered behind canvas (visibility hidden but still in layout)

## Testing

No automated tests. Manual testing:
1. Build and load as unpacked extension
2. Navigate to a content-rich page
3. Click "Activate" in popup
4. Click elements to fracture them
5. Verify textures appear correctly on all fragment sizes
6. Verify recursive fracturing preserves textures
7. Click "Reset" to restore the page
