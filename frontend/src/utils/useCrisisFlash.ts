import { useState, useRef, useEffect, useCallback } from "react";

export function useCrisisFlash(visible: boolean): {
  flash: boolean;
  shake: boolean;
  endShake(): void;
  reset(): void;
} {
  const [flash, setFlash] = useState(false);
  const [shake, setShake] = useState(false);
  const hasFlashedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const endShake = useCallback(() => {
    setShake(false);
  }, []);

  const reset = useCallback(() => {
    hasFlashedRef.current = false;
    setFlash(false);
    setShake(false);
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (visible && !hasFlashedRef.current) {
      hasFlashedRef.current = true;
      setFlash(true);
      setShake(true);

      timerRef.current = setTimeout(() => {
        setFlash(false);
        timerRef.current = null;
      }, 500);
    }
  }, [visible]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return { flash, shake, endShake, reset };
}
