import { useEffect, useRef } from 'react';

/**
 * Race-free LIFO overlay back-stack for mobile hardware/gesture Back buttons.
 *
 * Uses a single global `popstate` listener and defers synthetic `history.back()`
 * calls by one tick so swapping one overlay for another in the same render
 * (e.g., closing 4B-Instruct drawer and opening Command Palette) reuses the
 * history slot cleanly instead of firing a stray `popstate` that closes the new overlay.
 */
interface StackEntry {
  id: string;
  onDismiss: () => void;
  closedByPop: boolean;
}

const stack: StackEntry[] = [];
let seq = 0;
let listenerBound = false;
let pendingBackCount = 0;
let backTimer: number | null = null;
let suppressPopCount = 0;

function ensureGlobalListener() {
  if (listenerBound || typeof window === 'undefined') return;
  listenerBound = true;

  window.addEventListener('popstate', (event: PopStateEvent) => {
    if (suppressPopCount > 0) {
      suppressPopCount -= 1;
      return;
    }
    const targetOverlayId = event.state?.__mclmOverlayId;
    if (stack.length === 0) return;

    const top = stack[stack.length - 1];
    if (targetOverlayId !== top.id) {
      stack.pop();
      top.closedByPop = true;
      top.onDismiss();
    }
  });
}

function scheduleSyntheticBack() {
  pendingBackCount += 1;
  if (backTimer !== null) return;
  backTimer = window.setTimeout(() => {
    backTimer = null;
    const count = pendingBackCount;
    pendingBackCount = 0;
    if (count > 0 && typeof window !== 'undefined') {
      suppressPopCount += count;
      try {
        window.history.go(-count);
      } catch {
        suppressPopCount = Math.max(0, suppressPopCount - count);
      }
    }
  }, 0);
}

export function cancelPendingOverlayBack(): void {
  if (backTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(backTimer);
    backTimer = null;
  }
  pendingBackCount = 0;
}

export function useBackDismiss(open: boolean, onDismiss: () => void, label = 'overlay'): void {
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    ensureGlobalListener();

    const id = `${label}-${++seq}`;
    const entry: StackEntry = {
      id,
      onDismiss: () => onDismissRef.current(),
      closedByPop: false,
    };
    stack.push(entry);

    try {
      const prevState =
        window.history.state && typeof window.history.state === 'object'
          ? window.history.state
          : {};
      // If another overlay just closed in the same render tick, reuse its history entry!
      if (pendingBackCount > 0) {
        pendingBackCount -= 1;
        if (pendingBackCount === 0 && backTimer !== null) {
          window.clearTimeout(backTimer);
          backTimer = null;
        }
        window.history.replaceState(
          { ...prevState, __mclmOverlayId: id },
          '',
          window.location.href
        );
      } else {
        window.history.pushState(
          { ...prevState, __mclmOverlayId: id },
          '',
          window.location.href
        );
      }
    } catch {
      const idx = stack.indexOf(entry);
      if (idx >= 0) stack.splice(idx, 1);
      return;
    }

    return () => {
      const idx = stack.indexOf(entry);
      if (idx >= 0) stack.splice(idx, 1);
      if (!entry.closedByPop && window.history.state?.__mclmOverlayId === id) {
        scheduleSyntheticBack();
      }
    };
  }, [open, label]);
}
