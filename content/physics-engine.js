import {
  Body, BodyType, Vec2, Polygon, Space, fractureBody,
} from "@newkrok/nape-js";
import { getBlastRadius } from "./config.js";

const FRAGMENT_COUNT = 6;
const EXPLOSION_IMPULSE = 200;
const MIN_BREAKABLE_AREA = 800;
const MIN_FRAGMENT_AREA = 600;

export function createWorld() {
  const space = new Space();
  space.gravity = new Vec2(0, 600);

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const t = 20;

  addWall(space, vw / 2, vh + t / 2, vw, t);
  addWall(space, -t / 2, vh / 2, t, vh);
  addWall(space, vw + t / 2, vh / 2, t, vh);

  return space;
}

function addWall(space, x, y, w, h) {
  const wall = new Body(BodyType.STATIC, new Vec2(x, y));
  wall.shapes.add(new Polygon(Polygon.box(w, h)));
  wall.userData._isWall = true;
  wall.space = space;
}

export function stepWorld(space) {
  space.step(1 / 60, 8, 3);
}

export function createBodiesFromElements(space, elements, textures) {
  const bodyData = new Map();

  for (const { element, rect } of elements) {
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height / 2;

    const body = new Body(BodyType.DYNAMIC, new Vec2(cx, cy));
    body.shapes.add(new Polygon(Polygon.box(rect.width, rect.height)));
    body.userData._breakable = true;
    body.userData._elementRect = rect;
    body.space = space;

    bodyData.set(body, {
      element,
      rect,
      texture: textures.get(element) || null,
      texOriginX: rect.x,
      texOriginY: rect.y,
    });
  }

  return bodyData;
}

/**
 * Crop a region from the parent texture canvas for a fragment.
 * Returns a new small canvas with just the fragment's portion of the texture.
 */
function cropFragmentTexture(parentTexture, parentRect, fragmentCenterX, fragmentCenterY, fragmentVerts) {
  if (!parentTexture || !(parentTexture instanceof HTMLCanvasElement)) return null;

  // Compute fragment bounding box from its local verts
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < fragmentVerts.length; i++) {
    const v = fragmentVerts.at(i);
    if (v.x < minX) minX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.x > maxX) maxX = v.x;
    if (v.y > maxY) maxY = v.y;
  }
  const fragW = maxX - minX;
  const fragH = maxY - minY;
  if (fragW < 1 || fragH < 1) return null;

  // Where is this fragment's bbox in the parent texture's pixel space?
  // Fragment center is in world coords. Parent texture covers parentRect.
  // Parent texture pixel scale:
  const scaleX = parentTexture.width / parentRect.width;
  const scaleY = parentTexture.height / parentRect.height;

  // Fragment bbox top-left in world = fragmentCenter + minX/minY
  // Relative to parent rect top-left:
  const relX = (fragmentCenterX + minX) - parentRect.x;
  const relY = (fragmentCenterY + minY) - parentRect.y;

  const srcX = Math.round(relX * scaleX);
  const srcY = Math.round(relY * scaleY);
  const srcW = Math.round(fragW * scaleX);
  const srcH = Math.round(fragH * scaleY);

  if (srcW < 1 || srcH < 1) return null;

  const canvas = document.createElement("canvas");
  canvas.width = srcW;
  canvas.height = srcH;
  const ctx = canvas.getContext("2d");

  // Clamp source to parent texture bounds
  const clampSrcX = Math.max(0, Math.min(srcX, parentTexture.width - 1));
  const clampSrcY = Math.max(0, Math.min(srcY, parentTexture.height - 1));
  const clampSrcW = Math.min(srcW, parentTexture.width - clampSrcX);
  const clampSrcH = Math.min(srcH, parentTexture.height - clampSrcY);

  if (clampSrcW > 0 && clampSrcH > 0) {
    ctx.drawImage(parentTexture, clampSrcX, clampSrcY, clampSrcW, clampSrcH, 0, 0, srcW, srcH);
  }

  return { canvas, localOffsetX: minX, localOffsetY: minY, width: fragW, height: fragH };
}

export function fractureAtPoint(space, bodyData, clickX, clickY) {
  const toFracture = [];
  const radius = getBlastRadius();
  const radiusSq = radius * radius;

  for (const body of space.bodies) {
    if (body.isStatic()) continue;
    if (!body.userData._breakable) continue;

    // Compute the body's axis-aligned bounding box in world space
    const shape = body.shapes.at(0);
    let halfW, halfH;
    const rect = body.userData._elementRect;
    if (rect) {
      halfW = rect.width / 2;
      halfH = rect.height / 2;
    } else if (shape && shape.isPolygon()) {
      const verts = shape.castPolygon.localVerts;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let i = 0; i < verts.length; i++) {
        const v = verts.at(i);
        if (v.x < minX) minX = v.x;
        if (v.y < minY) minY = v.y;
        if (v.x > maxX) maxX = v.x;
        if (v.y > maxY) maxY = v.y;
      }
      halfW = (maxX - minX) / 2;
      halfH = (maxY - minY) / 2;
    } else {
      halfW = 0;
      halfH = 0;
    }

    // Find the closest point on the body's AABB to the click position
    const cx = body.position.x;
    const cy = body.position.y;
    const closestX = Math.max(cx - halfW, Math.min(clickX, cx + halfW));
    const closestY = Math.max(cy - halfH, Math.min(clickY, cy + halfH));
    const dx = closestX - clickX;
    const dy = closestY - clickY;

    if (dx * dx + dy * dy < radiusSq) {
      toFracture.push(body);
    }
  }

  if (toFracture.length === 0) return false;

  for (const body of toFracture) {
    const parentData = bodyData.get(body);
    if (!parentData) continue;

    // Determine which texture and rect to use for cropping.
    // For re-fractured fragments, use their own pre-cropped texture and
    // compute a rect matching the fragment's current world-space bbox,
    // so the crop coordinates stay correct even after the piece has moved.
    let cropTexture;
    let cropRect;
    if (parentData.fragTexture) {
      cropTexture = parentData.fragTexture.canvas;
      const parentShape = body.shapes.at(0);
      const pVerts = parentShape && parentShape.isPolygon() ? parentShape.castPolygon.localVerts : null;
      if (pVerts) {
        let pMinX = Infinity, pMinY = Infinity, pMaxX = -Infinity, pMaxY = -Infinity;
        for (let i = 0; i < pVerts.length; i++) {
          const v = pVerts.at(i);
          if (v.x < pMinX) pMinX = v.x;
          if (v.y < pMinY) pMinY = v.y;
          if (v.x > pMaxX) pMaxX = v.x;
          if (v.y > pMaxY) pMaxY = v.y;
        }
        cropRect = {
          x: body.position.x + pMinX,
          y: body.position.y + pMinY,
          width: pMaxX - pMinX,
          height: pMaxY - pMinY,
        };
      } else {
        cropTexture = parentData.texture;
        cropRect = parentData.rect;
      }
    } else {
      cropTexture = parentData.texture;
      cropRect = parentData.rect;
    }

    try {
      const result = fractureBody(body, Vec2.get(clickX, clickY), {
        fragmentCount: FRAGMENT_COUNT,
        explosionImpulse: EXPLOSION_IMPULSE,
      });

      for (const fragment of result.fragments) {
        const shape = fragment.shapes.at(0);
        const area = shape ? shape.area : 0;

        if (area < MIN_FRAGMENT_AREA) {
          fragment.space = null;
          continue;
        }

        fragment.userData._breakable = area >= MIN_BREAKABLE_AREA;
        fragment.userData._fragment = true;

        // Crop the exact fragment region from the parent texture
        const verts = shape.isPolygon() ? shape.castPolygon.localVerts : null;
        let fragTexture = null;
        if (verts && cropTexture) {
          fragTexture = cropFragmentTexture(
            cropTexture,
            cropRect,
            fragment.position.x,
            fragment.position.y,
            verts,
          );
        }

        bodyData.set(fragment, {
          element: parentData.element,
          rect: parentData.rect,
          texture: null,
          texOriginX: parentData.texOriginX,
          texOriginY: parentData.texOriginY,
          fragTexture,
        });
      }

      // Release parent texture memory — cropping already completed synchronously
      if (parentData.texture instanceof HTMLCanvasElement) {
        parentData.texture.width = 0;
        parentData.texture.height = 0;
      }
      if (parentData.fragTexture?.canvas) {
        parentData.fragTexture.canvas.width = 0;
        parentData.fragTexture.canvas.height = 0;
      }
      bodyData.delete(body);
    } catch (e) {
      console.warn("[Break It] fracture failed:", e);
    }
  }

  return true;
}
