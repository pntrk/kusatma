import { useLayoutEffect, useRef, type ReactNode } from 'react';

/**
 * Sahne çizimini telefonda yatay kaydırılabilir yapar. Geniş ekranda hiçbir şey
 * değişmez (CSS'te taşma yoktur). Dar ekranda çizim kendi en-boy oranında kalır,
 * yuvalar ve pinler çizimdeki yerlerinden kaymaz; parmakla sağa sola gezilir.
 * İlk açılışta `focusX` (0–1) oranındaki nokta ortaya alınır.
 */
export function ScenePan({ focusX = 0.5, children }: { focusX?: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const extra = el.scrollWidth - el.clientWidth;
    if (extra > 0) el.scrollLeft = Math.round(el.scrollWidth * focusX - el.clientWidth / 2);
    // Yalnızca ilk açılışta: oyuncunun kaydırdığı yeri sonradan ezme.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="scene-pan" ref={ref}>
      {children}
    </div>
  );
}
