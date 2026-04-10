/**
 * Load a full-page screenshot and crop individual element regions from it.
 *
 * @param {string} screenshotDataUrl - data:image/png;base64,... from captureVisibleTab
 * @param {Array<{element: HTMLElement, rect: {x:number,y:number,width:number,height:number}}>} elements
 * @returns {Promise<Map<HTMLElement, HTMLCanvasElement>>} element → cropped canvas
 */
export async function captureElements(screenshotDataUrl, elements) {
  const img = await loadImage(screenshotDataUrl);

  // Derive the actual scale from the screenshot size vs viewport size.
  // captureVisibleTab may or may not apply devicePixelRatio depending on Chrome version.
  const scaleX = img.naturalWidth / window.innerWidth;
  const scaleY = img.naturalHeight / window.innerHeight;

  const textures = new Map();

  for (const { element, rect } of elements) {
    // Source coordinates in the screenshot image
    const sx = Math.round(rect.x * scaleX);
    const sy = Math.round(rect.y * scaleY);
    const sw = Math.round(rect.width * scaleX);
    const sh = Math.round(rect.height * scaleY);

    // Clamp to image bounds
    const clampedSx = Math.max(0, Math.min(sx, img.naturalWidth - 1));
    const clampedSy = Math.max(0, Math.min(sy, img.naturalHeight - 1));
    const clampedSw = Math.min(sw, img.naturalWidth - clampedSx);
    const clampedSh = Math.min(sh, img.naturalHeight - clampedSy);

    if (clampedSw < 1 || clampedSh < 1) continue;

    const cropCanvas = document.createElement("canvas");
    cropCanvas.width = clampedSw;
    cropCanvas.height = clampedSh;

    const ctx = cropCanvas.getContext("2d");
    ctx.drawImage(
      img,
      clampedSx, clampedSy, clampedSw, clampedSh,
      0, 0, clampedSw, clampedSh,
    );

    textures.set(element, cropCanvas);
  }

  return textures;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
