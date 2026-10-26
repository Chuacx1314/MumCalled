/**
 * Ticket 39f2: Ghost cursor action runner.
 * Orchestrates automated cursor movement, clicks, typed inputs, and camera zooms
 * across elements identified by data-spot attributes.
 */

import { useEffect, useRef, useState } from "react";
import type { ExpertAction } from "./expertActions";
import {
  cameraTransform,
  IDENTITY_CAMERA_TRANSFORM,
  type CameraTransform,
  type TargetBox,
} from "./cameraTransform";
import { typeIntoInput } from "./typeIntoInput";

export interface ActionRunnerTiming {
  moveMs: number;
  clickMs: number;
  charMs: number;
  zoomMs: number;
  waitSpotMs: number;
}

export const DEFAULT_ACTION_RUNNER_TIMING: ActionRunnerTiming = Object.freeze({
  moveMs: 650,
  clickMs: 260,
  charMs: 70,
  zoomMs: 900,
  waitSpotMs: 4000,
});

export interface ActionRunnerCursor {
  x: number;
  y: number;
  clicking: boolean;
}

export interface UseActionRunnerOptions {
  actions: ExpertAction[];
  rootRef: React.RefObject<HTMLElement | null>;
  run: boolean;
  runKey: string | number;
  timing?: Partial<ActionRunnerTiming>;
  onDone?: () => void;
}

export interface UseActionRunnerResult {
  cursor: ActionRunnerCursor;
  camera: CameraTransform;
  focusSpot: string | null;
  done: boolean;
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getActionTarget(el: HTMLElement, kind: "click" | "type"): HTMLElement {
  if (kind === "type") {
    const isDirect = el.tagName === "INPUT" || el.tagName === "TEXTAREA";
    return isDirect ? el : (el.querySelector<HTMLElement>("input, textarea") || el);
  }
  const role = typeof el.getAttribute === "function" ? el.getAttribute("role") : null;
  const isDirect =
    el.tagName === "BUTTON" ||
    el.tagName === "INPUT" ||
    el.tagName === "A" ||
    role === "button" ||
    role === "link";
  return isDirect
    ? el
    : (el.querySelector<HTMLElement>("button, [role='button'], input, textarea, a") || el);
}

function querySpot(root: HTMLElement | null, selector: string): HTMLElement | null {
  if (!root || !selector) return null;
  try {
    if (typeof root.matches === "function" && root.matches(selector)) {
      return root;
    }
    return root.querySelector<HTMLElement>(selector);
  } catch {
    return null;
  }
}

function getElementCenterRelativeToRoot(
  element: HTMLElement,
  root: HTMLElement
): { x: number; y: number } {
  const elRect = element.getBoundingClientRect();
  const rootRect = root.getBoundingClientRect();
  return {
    x: elRect.left + elRect.width / 2 - rootRect.left,
    y: elRect.top + elRect.height / 2 - rootRect.top,
  };
}

function getTargetBoxRelativeToRoot(
  element: HTMLElement,
  root: HTMLElement,
  currentCamera: CameraTransform
): TargetBox {
  const elRect = element.getBoundingClientRect();
  const rootRect = root.getBoundingClientRect();
  const scale = currentCamera.scale || 1;
  return {
    x: (elRect.left - rootRect.left - currentCamera.x) / scale,
    y: (elRect.top - rootRect.top - currentCamera.y) / scale,
    width: elRect.width / scale,
    height: elRect.height / scale,
  };
}

async function waitForSpotElement(
  rootRef: React.RefObject<HTMLElement | null>,
  spot: string,
  waitSpotMs: number,
  isAborted: () => boolean
): Promise<HTMLElement | null> {
  if (!spot || typeof spot !== "string" || !spot.trim()) {
    return null;
  }

  const safeSpot = spot.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const selector = `[data-spot="${safeSpot}"]`;

  const immediate = querySpot(rootRef.current, selector);
  if (immediate) {
    return immediate;
  }

  if (waitSpotMs <= 0 || isAborted()) {
    return null;
  }

  const startTime = Date.now();
  const pollInterval = Math.min(50, Math.max(10, Math.floor(waitSpotMs / 20)));

  while (Date.now() - startTime < waitSpotMs) {
    await sleep(pollInterval);
    if (isAborted()) return null;

    const el = querySpot(rootRef.current, selector);
    if (el) {
      return el;
    }
  }

  return querySpot(rootRef.current, selector);
}

export function useActionRunner({
  actions,
  rootRef,
  run,
  runKey,
  timing,
  onDone,
}: UseActionRunnerOptions): UseActionRunnerResult {
  const [cursor, setCursor] = useState<ActionRunnerCursor>({
    x: 0,
    y: 0,
    clicking: false,
  });
  const [camera, setCamera] = useState<CameraTransform>(IDENTITY_CAMERA_TRANSFORM);
  const [focusSpot, setFocusSpot] = useState<string | null>(null);
  const [done, setDone] = useState<boolean>(false);

  const cursorRef = useRef<ActionRunnerCursor>({ x: 0, y: 0, clicking: false });
  const cameraRef = useRef<CameraTransform>(IDENTITY_CAMERA_TRANSFORM);
  const tokenRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);

  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const timingRef = useRef(timing);
  timingRef.current = timing;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      tokenRef.current++;
    };
  }, []);

  useEffect(() => {
    if (!run) {
      tokenRef.current++;
      setCursor((prev) => (prev.clicking ? { ...prev, clicking: false } : prev));
      cursorRef.current.clicking = false;
      return;
    }

    const currentToken = ++tokenRef.current;
    const isAborted = () => !isMountedRef.current || tokenRef.current !== currentToken;

    const t: ActionRunnerTiming = {
      moveMs: timingRef.current?.moveMs ?? DEFAULT_ACTION_RUNNER_TIMING.moveMs,
      clickMs: timingRef.current?.clickMs ?? DEFAULT_ACTION_RUNNER_TIMING.clickMs,
      charMs: timingRef.current?.charMs ?? DEFAULT_ACTION_RUNNER_TIMING.charMs,
      zoomMs: timingRef.current?.zoomMs ?? DEFAULT_ACTION_RUNNER_TIMING.zoomMs,
      waitSpotMs: timingRef.current?.waitSpotMs ?? DEFAULT_ACTION_RUNNER_TIMING.waitSpotMs,
    };

    const runExecution = async () => {
      // Start: focusSpot null, done false, clicking false
      setCursor((prev) => (prev.clicking ? { ...prev, clicking: false } : prev));
      cursorRef.current.clicking = false;
      setFocusSpot(null);
      setDone(false);

      // if the camera is not identity, set identity and wait zoomMs first (so measurements are unzoomed)
      if (
        cameraRef.current.scale !== 1 ||
        cameraRef.current.x !== 0 ||
        cameraRef.current.y !== 0
      ) {
        setCamera(IDENTITY_CAMERA_TRANSFORM);
        cameraRef.current = IDENTITY_CAMERA_TRANSFORM;
        await sleep(t.zoomMs);
        if (isAborted()) return;
      }

      const currentActions = actionsRef.current;
      if (!currentActions || currentActions.length === 0) {
        setDone(true);
        onDoneRef.current?.();
        return;
      }

      for (const action of currentActions) {
        if (isAborted()) return;

        const el = await waitForSpotElement(rootRef, action.spot, t.waitSpotMs, isAborted);
        if (isAborted()) return;
        if (!el) {
          // Missing -> skip that action
          continue;
        }

        const currentRoot = rootRef.current;
        if (!currentRoot) return;

        if (action.kind === "click") {
          const target = getActionTarget(el, "click");
          const center = getElementCenterRelativeToRoot(target, currentRoot);
          setCursor({ x: center.x, y: center.y, clicking: false });
          cursorRef.current = { x: center.x, y: center.y, clicking: false };

          await sleep(t.moveMs);
          if (isAborted()) return;

          const clickCenter = getElementCenterRelativeToRoot(
            target,
            rootRef.current || currentRoot
          );
          setCursor({ x: clickCenter.x, y: clickCenter.y, clicking: true });
          cursorRef.current = { x: clickCenter.x, y: clickCenter.y, clicking: true };

          try {
            if (typeof target.focus === "function") {
              target.focus();
            }
            if (typeof target.click === "function") {
              target.click();
            }
            await sleep(t.clickMs);
          } finally {
            setCursor((prev) => (prev.clicking ? { ...prev, clicking: false } : prev));
            cursorRef.current.clicking = false;
          }
          if (isAborted()) return;
        } else if (action.kind === "type") {
          const target = getActionTarget(el, "type");
          const center = getElementCenterRelativeToRoot(target, currentRoot);
          const dist = Math.hypot(
            cursorRef.current.x - center.x,
            cursorRef.current.y - center.y
          );

          if (dist > 1) {
            setCursor({ x: center.x, y: center.y, clicking: false });
            cursorRef.current = { x: center.x, y: center.y, clicking: false };
            await sleep(t.moveMs);
            if (isAborted()) return;
          }

          await typeIntoInput(target, action.text, {
            charMs: t.charMs,
            isAborted,
          });
          if (isAborted()) return;
        } else if (action.kind === "zoom") {
          const targetBox = getTargetBoxRelativeToRoot(el, currentRoot, cameraRef.current);
          const rootRect = currentRoot.getBoundingClientRect();
          const nextTransform = cameraTransform(
            { width: rootRect.width, height: rootRect.height },
            targetBox
          );

          setCamera(nextTransform);
          cameraRef.current = nextTransform;

          await sleep(t.zoomMs);
          if (isAborted()) return;

          setFocusSpot(action.spot);
        }
      }

      if (isAborted()) return;

      setDone(true);
      onDoneRef.current?.();
    };

    runExecution();

    return () => {
      tokenRef.current++;
      cursorRef.current.clicking = false;
      setCursor((prev) => (prev.clicking ? { ...prev, clicking: false } : prev));
    };
  }, [run, runKey]);

  return {
    cursor,
    camera,
    focusSpot,
    done,
  };
}
