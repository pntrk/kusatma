// Gece haritasında yağmacılar: gece saatine bağlı (duraklatma, 2× ve taktik beklemesiyle birlikte durur/hızlanır).
// Evden çıkar, köşelerde durup fenerle kolaçan eder, hedefe eğilerek yaklaşır, arar; dönüşte yüklüyse ağır,
// yaralıysa topallayarak, pusudan kaçtıysa koşarak gelir. Geçtiği yerde izi kalır.
import { useEffect, useRef, type MutableRefObject } from 'react';
import { pathD, pathLength, pointAt } from '../streets';
import { NIGHT_HOURS, sampleTrip, type TripPlan, type TripState } from '../scene/nightTrip';
import { MapPerson, ScoutBadge, subscribeFrame } from './StreetActors';

/** Gece saati (0 = 22:00 … 8 = 06:00): sahnenin saat adımına yumuşakça yetişir, saat ilerlemezse bekler. */
export function useNightClock(hourIdx: number, stepMs: number, running: boolean): MutableRefObject<number> {
  const h = useRef(0);
  const live = useRef({ hourIdx, stepMs, running });
  live.current = { hourIdx, stepMs, running };
  useEffect(() => {
    let last = performance.now();
    return subscribeFrame((now) => {
      const dt = Math.min(100, now - last);
      last = now;
      const { hourIdx: hi, stepMs: ms, running: run } = live.current;
      let v = h.current;
      if (run && ms > 0) v += dt / ms;
      // Saat ileri atlandıysa (taktik anına geç) yetiş; bir sonraki saatin önüne geçme
      v = Math.max(hi, Math.min(hi + 1, v));
      h.current = Math.min(NIGHT_HOURS, v);
    });
  }, []);
  return h;
}

const STATE_CLASSES: Record<TripState, string> = {
  home: 'is-home',
  walk: 'is-moving',
  peek: 'is-peeking',
  sneak: 'is-moving is-sneaking',
  search: 'is-searching',
  run: 'is-moving is-running',
  limp: 'is-moving is-limping',
  laden: 'is-moving is-laden',
};
const ALL_CLASSES = ['is-home', 'is-moving', 'is-peeking', 'is-sneaking', 'is-searching', 'is-running', 'is-limping', 'is-laden'];

export function NightScout({
  plan,
  stroke,
  portrait,
  clipId,
  clock,
}: {
  plan: TripPlan;
  stroke: string;
  portrait: string;
  clipId: string;
  clock: MutableRefObject<number>;
}) {
  const outer = useRef<SVGGElement | null>(null);
  const body = useRef<SVGGElement | null>(null);
  const trail = useRef<SVGPathElement | null>(null);
  const L = pathLength(plan.pts);
  const d = pathD(plan.pts);

  useEffect(() => {
    let flip = 1;
    let reach = 0;
    let lastState = '';
    return subscribeFrame(() => {
      const el = outer.current;
      const b = body.current;
      if (!el || !b) return;
      const smp = sampleTrip(plan, clock.current);
      const p = pointAt(plan.pts, smp.s);
      el.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`);
      if (smp.state !== 'peek' && smp.state !== 'search' && smp.state !== 'home') {
        const vx = p.dx * smp.dir;
        if (Math.abs(vx) > 0.01) flip = vx < 0 ? -1 : 1;
      }
      b.setAttribute('transform', `scale(${flip} 1)`);
      if (smp.state !== lastState) {
        b.classList.remove(...ALL_CLASSES);
        b.classList.add(...STATE_CLASSES[smp.state].split(' '));
        el.classList.toggle('is-out', smp.state !== 'home');
        lastState = smp.state;
      }
      if (smp.dir === 1) reach = Math.max(reach, smp.s);
      trail.current?.setAttribute('stroke-dashoffset', (L * (1 - reach)).toFixed(1));
    });
  }, [plan, clock, L]);

  const p0 = plan.pts[0] ?? [0, 0];
  return (
    <g className="ns-scout">
      <path className="ns-route" d={d} stroke={stroke} />
      <path
        ref={trail}
        className="ns-trail"
        d={d}
        stroke={stroke}
        strokeDasharray={`${L.toFixed(1)} ${L.toFixed(1)}`}
        strokeDashoffset={L.toFixed(1)}
      />
      <g ref={outer} className="ns-map-walker" transform={`translate(${p0[0]} ${p0[1]})`}>
        <g className="ns-walker-body">
          <g ref={body} className="mover-body is-home">
            <MapPerson kind="scout" coat="#4a4038" lamp />
          </g>
          <ScoutBadge href={portrait} stroke={stroke} clipId={clipId} />
        </g>
      </g>
    </g>
  );
}
