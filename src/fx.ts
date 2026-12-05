// Küçük görsel geri bildirimler: bir görsel tıklanan yerden hedefe uçar.
import { useEffect, useState } from 'react';

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** imgSrc görselini from öğesinden targetSelector ile bulunan öğeye kavisli bir yolla uçurur. */
export function flyTo(from: Element | null, imgSrc: string, targetSelector: string): void {
  if (!from || prefersReducedMotion() || typeof document === 'undefined') return;
  const target = document.querySelector<HTMLElement>(targetSelector);
  if (!target) return;
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  if (a.width === 0 || b.width === 0) return;
  const size = 42;
  const img = document.createElement('img');
  img.src = imgSrc;
  img.alt = '';
  img.className = 'fly-token';
  img.style.left = `${a.left + a.width / 2 - size / 2}px`;
  img.style.top = `${a.top + a.height / 2 - size / 2}px`;
  document.body.appendChild(img);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const lift = Math.min(160, 60 + Math.abs(dx) * 0.15);
  const anim = img.animate(
    [
      { transform: 'translate(0, 0) scale(0.6)', opacity: 0.2 },
      { transform: 'translate(0, -10px) scale(1.15)', opacity: 1, offset: 0.15 },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - lift}px) scale(1)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.35)`, opacity: 0.4 },
    ],
    { duration: 820, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' },
  );
  const done = () => {
    img.remove();
    target.classList.remove('fly-hit');
    void target.offsetWidth; // animasyonu yeniden başlat
    target.classList.add('fly-hit');
    window.setTimeout(() => target.classList.remove('fly-hit'), 520);
  };
  anim.onfinish = done;
  anim.oncancel = () => img.remove();
}

/**
 * Açılıp kapanan katmanlar (modal, çekmece) için: kapanırken bir süre daha
 * görünür kalır ki çıkış animasyonu oynayabilsin.
 */
export function usePresence(open: boolean, exitMs = 220): { mounted: boolean; closing: boolean } {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return;
    }
    if (!mounted) return;
    if (prefersReducedMotion()) {
      setMounted(false);
      return;
    }
    setClosing(true);
    const t = window.setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, exitMs);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return { mounted, closing };
}

/** Son geçerli değeri tutar: kapanan bir modal, kaybolan veriyi çıkış animasyonu boyunca gösterebilsin. */
export function useLatest<T>(value: T | null | undefined): T | null {
  const [kept, setKept] = useState<T | null>(value ?? null);
  useEffect(() => {
    if (value) setKept(value);
  }, [value]);
  return value ?? kept;
}
