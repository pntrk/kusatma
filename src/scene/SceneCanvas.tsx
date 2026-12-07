// İllüstrasyonun üstüne serilen canlı sahne tuvali. Tıklamaları yakalamaz,
// görünmezken ve sekme arka plandayken durur.
import { useEffect, useRef } from 'react';
import { SceneSim, coverTransform, drawScene, type SceneSpec } from './engine';
import { useMotion } from './motion';

const MAX_DPR = 1.5;

export function SceneCanvas({
  spec,
  shakeTarget,
  className = '',
}: {
  spec: SceneSpec;
  /** Sarsıntıda titreyecek katman (yalnızca arka plan; tıklanan öğeler yerinde kalır). */
  shakeTarget?: React.RefObject<HTMLElement | null>;
  className?: string;
}) {
  const motion = useMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<SceneSim | null>(null);
  const specRef = useRef(spec);
  specRef.current = spec;

  // Spec değişince benzetimi yeniden başlatmadan güncelle.
  useEffect(() => {
    if (motion !== 'off') simRef.current?.setSpec(spec, motion);
  }, [spec, motion]);

  useEffect(() => {
    if (motion === 'off') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const sim = new SceneSim(specRef.current, motion);
    simRef.current = sim;
    // Hata ayıklama ve ekran görüntüsü testleri için: canvas.__sim
    (canvas as HTMLCanvasElement & { __sim?: SceneSim }).__sim = sim;
    sim.onShake = (strength) => {
      const el = shakeTarget?.current;
      if (!el?.animate) return;
      const a = 2 + strength * 3;
      el.animate(
        [
          { transform: 'translate(0, 0)' },
          { transform: `translate(${-a}px, ${a * 0.6}px)` },
          { transform: `translate(${a * 0.8}px, ${-a * 0.4}px)` },
          { transform: `translate(${-a * 0.5}px, ${a * 0.3}px)` },
          { transform: `translate(${a * 0.25}px, 0)` },
          { transform: 'translate(0, 0)' },
        ],
        { duration: 420 + strength * 160, easing: 'ease-out' },
      );
    };

    let width = 0;
    let height = 0;
    let dpr = 1;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1) * (motion === 'reduced' ? 0.8 : 1);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      sim.setViewport(width, height);
    };
    resize();

    let raf = 0;
    let last = 0;
    let visible = true;
    // Azaltılmış harekette yaklaşık 30 kare/sn: pil ve işlemci dostu
    const minFrameMs = motion === 'reduced' ? 30 : 0;
    const frame = (now: number) => {
      raf = 0;
      if (minFrameMs && last && now - last < minFrameMs) {
        schedule();
        return;
      }
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      sim.step(dt);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const s = sim.spec;
      const m = coverTransform(width, height, s.baseWidth, s.aspect);
      ctx.setTransform(m.scale * dpr, 0, 0, m.scale * dpr, m.offX * dpr, m.offY * dpr);
      drawScene(ctx, sim);
      schedule();
    };
    const schedule = () => {
      if (!raf && visible && document.visibilityState !== 'hidden') raf = requestAnimationFrame(frame);
    };
    const pause = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    };
    const onVisibility = () => (document.visibilityState === 'hidden' ? pause() : schedule());

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);
    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            visible = entries.some((e) => e.isIntersecting);
            if (visible) schedule();
            else pause();
          })
        : null;
    io?.observe(canvas);
    document.addEventListener('visibilitychange', onVisibility);
    schedule();

    return () => {
      pause();
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      sim.onShake = null;
      simRef.current = null;
    };
  }, [motion, shakeTarget]);

  if (motion === 'off') return null;
  return <canvas ref={canvasRef} className={`scene-fx ${className}`} aria-hidden="true" />;
}
