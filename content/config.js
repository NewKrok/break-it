/** Shared runtime configuration. Mutate via setBlastRadius(). */
let blastRadius = 150;

export function getBlastRadius() {
  return blastRadius;
}

export function setBlastRadius(value) {
  blastRadius = Math.max(30, Math.min(400, value));
}
