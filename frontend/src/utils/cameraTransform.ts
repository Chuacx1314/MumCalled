export interface ViewBox {
  width: number;
  height: number;
}

export interface TargetBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CameraTransform {
  scale: number;
  x: number;
  y: number;
}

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
  view: ViewBox,
  target: TargetBox | null,
  maxScale: number = 2.2
): CameraTransform {
  if (!target) {
    return { scale: 1, x: 0, y: 0 };
  }

  const { width: w, height: h } = view;
  const { x: tx, y: ty, width: tw, height: th } = target;

  if (
    !Number.isFinite(w) ||
    !Number.isFinite(h) ||
    !Number.isFinite(tx) ||
    !Number.isFinite(ty) ||
    !Number.isFinite(tw) ||
    !Number.isFinite(th) ||
    !Number.isFinite(maxScale)
  ) {
    return { scale: 1, x: 0, y: 0 };
  }

  if (w <= 0 || h <= 0 || tw <= 0 || th <= 0) {
    return { scale: 1, x: 0, y: 0 };
  }

  const effectiveMaxScale = Math.max(1, maxScale);
  const rawScale = Math.min((0.6 * w) / tw, (0.6 * h) / th);
  const scale = clamp(rawScale, 1, effectiveMaxScale);

  const x = w / 2 - (tx + tw / 2) * scale;
  const y = h / 2 - (ty + th / 2) * scale;

  return { scale, x, y };
}
