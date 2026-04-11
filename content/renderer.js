import { getBlastRadius } from "./config.js";

function getPageBackground() {
  const htmlBg = getComputedStyle(document.documentElement).backgroundColor;
  const bodyBg = getComputedStyle(document.body).backgroundColor;
  const isTransparent = (c) => !c || c === "transparent" || c === "rgba(0, 0, 0, 0)";
  if (!isTransparent(bodyBg)) return bodyBg;
  if (!isTransparent(htmlBg)) return htmlBg;
  return "white";
}

export function createOverlay() {
  const canvas = document.createElement("canvas");
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;

  canvas.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: ${window.innerWidth}px;
    height: ${window.innerHeight}px;
    z-index: 999999;
    pointer-events: auto;
    cursor: crosshair;
    background: ${getPageBackground()};
  `;

  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  document.body.appendChild(canvas);
  return { canvas, ctx };
}

export function renderFrame(ctx, space, bodyData, mousePos) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  ctx.clearRect(0, 0, w, h);

  for (const body of space.bodies) {
    if (body.userData._isWall) continue;

    const data = bodyData.get(body);
    if (!data) continue;

    // Skip bodies entirely off-screen
    const bx = body.position.x;
    const by = body.position.y;
    const halfW = data.rect ? data.rect.width / 2 : 100;
    const halfH = data.rect ? data.rect.height / 2 : 100;
    const margin = Math.max(halfW, halfH) * 1.42;
    if (bx + margin < 0 || bx - margin > w || by + margin < 0 || by - margin > h) {
      continue;
    }

    const shape = body.shapes.at(0);
    if (!shape || !shape.isPolygon()) continue;

    const poly = shape.castPolygon;
    if (!poly) continue;

    const verts = poly.localVerts;
    if (!verts || verts.length < 3) continue;

    ctx.save();
    ctx.translate(body.position.x, body.position.y);
    ctx.rotate(body.rotation);

    // Clip to polygon shape
    ctx.beginPath();
    ctx.moveTo(verts.at(0).x, verts.at(0).y);
    for (let i = 1; i < verts.length; i++) {
      ctx.lineTo(verts.at(i).x, verts.at(i).y);
    }
    ctx.closePath();
    ctx.clip();

    if (data.fragTexture) {
      // Fragment: draw pre-cropped texture at the correct local offset
      const ft = data.fragTexture;
      ctx.drawImage(ft.canvas, ft.localOffsetX, ft.localOffsetY, ft.width, ft.height);
    } else if (!body.userData._fragment && data.texture && data.texture instanceof HTMLCanvasElement) {
      // Intact body: texture centered on body
      const texW = data.rect.width;
      const texH = data.rect.height;
      ctx.drawImage(data.texture, -texW / 2, -texH / 2, texW, texH);
    } else {
      ctx.fillStyle = "rgba(120, 120, 140, 0.5)";
      ctx.fill();
    }

    ctx.restore();

    // Subtle edge outline
    ctx.save();
    ctx.translate(body.position.x, body.position.y);
    ctx.rotate(body.rotation);
    ctx.beginPath();
    ctx.moveTo(verts.at(0).x, verts.at(0).y);
    for (let i = 1; i < verts.length; i++) {
      ctx.lineTo(verts.at(i).x, verts.at(i).y);
    }
    ctx.closePath();
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 0.5;
    ctx.stroke();
    ctx.restore();
  }

  // Blast radius indicator
  if (mousePos) {
    ctx.beginPath();
    ctx.arc(mousePos.x, mousePos.y, getBlastRadius(), 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(248,81,73,0.35)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
