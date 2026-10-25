export interface ViewBox {
  width: number;
  height: number;
}

export interface TargetBox {
  x?: number;
  y?: number;
  left?: number;
  top?: number;
  width: number;
  height: number;
}

export interface CameraTransform {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

export interface CameraTransformStyle {
  readonly transform: string;
  readonly transformOrigin: "0 0";
}

export const IDENTITY_CAMERA_TRANSFORM: CameraTransform = Object.freeze({
  scale: 1,
  x: 0,
  y: 0,
});

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Computes the 2D transform (scale and translation) required to frame a target
 * region within the viewport so that the target occupies approximately 60% of
 * the view, clamped to [1, maxScale] and centered.
 *
 * Used with transform-origin 0 0: translate(x, y) scale(scale).
 */
export function cameraTransform(
  view: ViewBox | null | undefined,
  target: TargetBox | null | undefined,
  maxScale: number = 2.2
): CameraTransform {
  if (!view || !target) {
    return IDENTITY_CAMERA_TRANSFORM;
  }

  const { width: w, height: h } = view;
  const { width: tw, height: th } = target;
  const tx = target.x ?? target.left;
  const ty = target.y ?? target.top;

  if (
    tx === undefined ||
    ty === undefined ||
    !Number.isFinite(w) ||
    !Number.isFinite(h) ||
    !Number.isFinite(tx) ||
    !Number.isFinite(ty) ||
    !Number.isFinite(tw) ||
    !Number.isFinite(th) ||
    !Number.isFinite(maxScale)
  ) {
    return IDENTITY_CAMERA_TRANSFORM;
  }

  if (w <= 0 || h <= 0 || tw <= 0 || th <= 0) {
    return IDENTITY_CAMERA_TRANSFORM;
  }

  const effectiveMaxScale = Math.max(1, maxScale);
  const rawScale = Math.min((0.6 * w) / tw, (0.6 * h) / th);
  const scale = clamp(rawScale, 1, effectiveMaxScale);

  const x = (w / 2 - (tx + tw / 2) * scale) || 0;
  const y = (h / 2 - (ty + th / 2) * scale) || 0;

  if (scale === 1 && x === 0 && y === 0) {
    return IDENTITY_CAMERA_TRANSFORM;
  }

  return Object.freeze({ scale, x, y });
}

/**
 * Converts a CameraTransform into a CSS inline style object suitable for
 * applying directly to a container element with the expected transform-origin.
 */
export function toCameraTransformStyle(
  transform: CameraTransform = IDENTITY_CAMERA_TRANSFORM
): CameraTransformStyle {
  const t = transform ?? IDENTITY_CAMERA_TRANSFORM;
  return Object.freeze({
    transform: `translate(${t.x}px, ${t.y}px) scale(${t.scale})`,
    transformOrigin: "0 0" as const,
  });
}
