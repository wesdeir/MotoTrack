import { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useDisplayMode } from '../context/DisplayModeContext';

const ROUTES = ['/', '/maintenance', '/fuel', '/reports', '/settings'];
const MIN_SWIPE_X = 70;

function inHorizontalScroller(el: Element): boolean {
  let node: Element | null = el;
  while (node && node !== document.body) {
    const { overflowX } = window.getComputedStyle(node);
    if (
      (overflowX === 'auto' || overflowX === 'scroll') &&
      node.scrollWidth > node.clientWidth
    ) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

export function useSwipeNavigation() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isCarMode } = useDisplayMode();
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const pathnameRef = useRef(location.pathname);
  pathnameRef.current = location.pathname;

  useEffect(() => {
    // Disabled in Car Mode to prevent accidental resistive-touch tab switches
    if (isCarMode) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (document.body.style.overflow === 'hidden') return;
      const target = e.target as Element;
      if (target.closest('input, select, textarea')) return;
      if (inHorizontalScroller(target)) return;
      const t = e.touches[0];
      startRef.current = { x: t.clientX, y: t.clientY };
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!startRef.current) return;
      const { x: sx, y: sy } = startRef.current;
      startRef.current = null;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (Math.abs(dx) < MIN_SWIPE_X) return;
      if (Math.abs(dy) > Math.abs(dx) * 0.5) return;

      const idx = ROUTES.indexOf(pathnameRef.current);
      if (idx === -1) return;

      if (dx < 0 && idx < ROUTES.length - 1) {
        navigate(ROUTES[idx + 1]);
      } else if (dx > 0 && idx > 0) {
        navigate(ROUTES[idx - 1]);
      }
    };

    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('touchend', handleTouchEnd, { passive: true });
    return () => {
      document.removeEventListener('touchstart', handleTouchStart);
      document.removeEventListener('touchend', handleTouchEnd);
    };
  }, [navigate, isCarMode]);
}
