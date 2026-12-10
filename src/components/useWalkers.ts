import { useEffect, useRef, useState } from 'react';
import { advance, idleWalker, retarget, type Pt, type Walker } from '../scene/walkers';

export interface WalkTarget extends Pt {
  id: string;
  facingLeft: boolean;
}

/**
 * Her figürün sahnedeki yürüyüşünü yönetir. Hedef değişince rota çizer; her parça CSS geçişiyle
 * kayar, parça bitince sıradakine geçilir. Hareket kapalıysa figür doğrudan yerine konur.
 */
export function useWalkers(targets: WalkTarget[], animate: boolean): Record<string, Walker> {
  const [walkers, setWalkers] = useState<Record<string, Walker>>({});
  const facing = useRef<Record<string, boolean>>({});
  const key = targets.map((t) => `${t.id}:${Math.round(t.x)}:${Math.round(t.y)}:${t.facingLeft ? 1 : 0}`).join('|');

  useEffect(() => {
    for (const t of targets) facing.current[t.id] = t.facingLeft;
    setWalkers((prev) => {
      const next: Record<string, Walker> = {};
      for (const t of targets) {
        const w = prev[t.id];
        next[t.id] = !w || !animate ? idleWalker({ x: t.x, y: t.y }, t.facingLeft) : retarget(w, { x: t.x, y: t.y }, t.facingLeft);
      }
      return next;
    });
    // targets anahtar üzerinden izleniyor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, animate]);

  // Yürüyen her figürün bu parçası bitince sıradakine geç.
  const segKey = Object.entries(walkers)
    .filter(([, w]) => w.walking)
    .map(([id, w]) => `${id}:${w.seg}:${w.ms}`)
    .join('|');
  useEffect(() => {
    const timers: number[] = [];
    for (const [id, w] of Object.entries(walkers)) {
      if (!w.walking) continue;
      const seg = w.seg;
      timers.push(
        window.setTimeout(() => {
          setWalkers((prev) => {
            const cur = prev[id];
            if (!cur || cur.seg !== seg) return prev;
            return { ...prev, [id]: advance(cur, facing.current[id] ?? cur.facingLeft) };
          });
        }, w.ms),
      );
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segKey]);

  return walkers;
}
