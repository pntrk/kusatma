import { DIFFICULTY_PROFILES, type DifficultyMode, type GameState } from '@kusatma/rules';
import { useEffect, useMemo, useState } from 'react';
import type { Screen } from '../alerts';
import { guideProgress, type GuideStep, type GuideView } from '../guide';

const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* depolama kapalıysa rehber yalnızca bu oturumda hatırlanır */
    }
  },
};

/** Rehberin oyun (tohum) başına kalıcı durumu. */
export function useGuide(state: GameState) {
  const key = `kusatma/guide/${state.seed}`;
  const [completed, setCompleted] = useState<Set<string>>(() => new Set(JSON.parse(store.get(key) ?? '[]')));
  const [hidden, setHidden] = useState(() => store.get(`${key}/hidden`) === '1');
  const [welcomed, setWelcomed] = useState(() => store.get(`${key}/welcome`) === '1' || state.day > 1);

  // Yeni oyun başlayınca rehberi sıfırla
  useEffect(() => {
    setCompleted(new Set(JSON.parse(store.get(key) ?? '[]')));
    setHidden(store.get(`${key}/hidden`) === '1');
    setWelcomed(store.get(`${key}/welcome`) === '1' || state.day > 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const progress = useMemo(() => guideProgress(state, completed), [state, completed]);

  useEffect(() => {
    const nowDone = progress.steps.filter((s) => s.done && !completed.has(s.step.id)).map((s) => s.step.id);
    if (nowDone.length === 0) return;
    const next = new Set([...completed, ...nowDone]);
    setCompleted(next);
    store.set(key, JSON.stringify([...next]));
  }, [progress, completed, key]);

  return {
    progress,
    hidden,
    welcomed,
    hide: () => {
      setHidden(true);
      store.set(`${key}/hidden`, '1');
    },
    show: () => {
      setHidden(false);
      store.set(`${key}/hidden`, '0');
    },
    welcome: (withGuide: boolean) => {
      setWelcomed(true);
      store.set(`${key}/welcome`, '1');
      if (!withGuide) {
        setHidden(true);
        store.set(`${key}/hidden`, '1');
      }
    },
  };
}

/** Dar ekran: rehber kartı kapalı başlar, yalnız başlık şeridi görünür. */
function isPhone(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 600px)').matches;
}

export function GuideCard({
  progress,
  onShow,
  onHide,
}: {
  progress: ReturnType<typeof useGuide>['progress'];
  onShow: (step: GuideStep) => void;
  onHide: () => void;
}) {
  const [open, setOpen] = useState(() => !isPhone());
  const step = progress.current;
  const total = progress.steps.length;
  // Yeni adımda kart açılır (telefonda tek satır şerit olarak kalır, ekranı örtmesin);
  // "Göster"den sonra küçülür, yönlendirmeyi hedefteki balon sürdürür.
  useEffect(() => setOpen(!isPhone()), [step?.id]);
  if (!step) return null;
  return (
    <aside className={`guide-card ${open ? 'open' : ''}`} aria-label="Rehber">
      <button type="button" className="guide-head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className="guide-badge" aria-hidden="true">
          ?
        </span>
        <span className="guide-head-text">
          <strong>Rehber</strong>
          <span>
            {progress.doneCount}/{total} · {step.title}
          </span>
        </span>
        <span className="guide-chevron" aria-hidden="true">
          {open ? '▾' : '▴'}
        </span>
      </button>
      {open && (
        <div className="guide-body" key={step.id}>
          <ol className="guide-dots" aria-hidden="true">
            {progress.steps.map((s) => (
              <li key={s.step.id} className={s.done ? 'done' : s.step.id === step.id ? 'now' : ''} />
            ))}
          </ol>
          <strong className="guide-title">{step.title}</strong>
          <p>{step.text}</p>
          <div className="guide-actions">
            <button
              type="button"
              className="small primary"
              onClick={() => {
                onShow(step);
                setOpen(false);
              }}
            >
              Göster
            </button>
            <button type="button" className="small" onClick={onHide}>
              Rehberi kapat
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}

/**
 * Etkin adımın hedef öğesini parlatır ve yanına kısa bir balon koyar.
 * Hedef yalnızca doğru ekrandaysa (ve görünüyorsa) işaretlenir.
 */
/** Hedef "a|b" biçiminde birden çok aday olabilir: ilk bulunan (tercihen etkin) seçilir. */
function queryGuideTarget(target: string): HTMLElement | null {
  for (const t of target.split('|')) {
    const el =
      document.querySelector<HTMLElement>(`[data-guide="${t}"]:not([disabled])`) ??
      document.querySelector<HTMLElement>(`[data-guide="${t}"]`);
    if (el) return el;
  }
  return null;
}

export function GuideSpotlight({
  step,
  screen,
  view,
  pulse,
}: {
  step: GuideStep | null;
  screen: Screen;
  view: GuideView | null;
  /** "Göster"e her basışta artar: hedefi görünür alana kaydırır. */
  pulse: number;
}) {
  const [rect, setRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const onTarget = !!step && (step.screen === screen || step.target === 'end-turn') && (!step.view || step.view === view);

  useEffect(() => {
    if (!step || !onTarget) {
      setRect(null);
      return;
    }
    let el: HTMLElement | null = null;
    const find = () => {
      const next = queryGuideTarget(step.target);
      if (next !== el) {
        el?.classList.remove('guide-target');
        el = next;
        el?.classList.add('guide-target');
      }
      if (el) {
        const r = el.getBoundingClientRect();
        setRect((prev) =>
          prev && prev.top === r.top && prev.left === r.left && prev.width === r.width && prev.height === r.height
            ? prev
            : { top: r.top, left: r.left, width: r.width, height: r.height },
        );
      } else {
        setRect(null);
      }
    };
    find();
    const timer = window.setInterval(find, 300);
    window.addEventListener('scroll', find, { passive: true });
    window.addEventListener('resize', find);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('scroll', find);
      window.removeEventListener('resize', find);
      el?.classList.remove('guide-target');
    };
  }, [step, onTarget]);

  useEffect(() => {
    if (!pulse || !step) return;
    const t = window.setTimeout(() => {
      const el = queryGuideTarget(step.target);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(t);
  }, [pulse, step]);

  if (!step || !rect || rect.width === 0) return null;
  // Hedef ekranın dışındaysa balon kenarda asılı kalıp rehber kartının üstüne binmesin
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  if (rect.top > vh - 70 || rect.top + rect.height < 0) return null;
  const below = rect.top < 140;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const left = Math.max(12, Math.min(vw - 252, rect.left + rect.width / 2 - 120));
  return (
    <div
      className={`guide-bubble ${below ? 'below' : 'above'}`}
      role="note"
      style={{
        left,
        top: below ? rect.top + rect.height + 12 : rect.top - 12,
        ['--arrow-x' as string]: `${Math.max(16, Math.min(224, rect.left + rect.width / 2 - left))}px`,
      }}
    >
      {step.title}
    </div>
  );
}

function DifficultyPicker({
  value,
  onChange,
}: {
  value: DifficultyMode;
  onChange: (mode: DifficultyMode) => void;
}) {
  const modes: DifficultyMode[] = ['standard', 'hardcore'];
  return (
    <div className="difficulty-grid" role="radiogroup" aria-label="Zorluk seviyesi">
      {modes.map((id) => {
        const p = DIFFICULTY_PROFILES[id];
        const selected = value === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`difficulty-card ${selected ? 'is-selected' : ''} ${id === 'hardcore' ? 'is-hardcore' : ''}`}
            onClick={() => onChange(id)}
          >
            <div className="difficulty-card-head">
              <strong>{p.label}</strong>
              <span className="mono small">
                Kış {p.winterStart}–{p.winterEnd}.g
              </span>
            </div>
            <p className="small muted">{p.summary}</p>
          </button>
        );
      })}
    </div>
  );
}

export function WelcomeModal({
  initialDifficulty = 'standard',
  onStart,
  closing,
}: {
  initialDifficulty?: DifficultyMode;
  onStart: (withGuide: boolean, difficulty: DifficultyMode) => void;
  closing?: boolean;
}) {
  const [difficulty, setDifficulty] = useState<DifficultyMode>(initialDifficulty);
  const profile = DIFFICULTY_PROFILES[difficulty];
  return (
    <div
      className={`modal-backdrop ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Kuşatma'ya hoş geldin"
    >
      <div className="modal welcome">
        <div className="gameover-eyebrow mono">1. GÜN · 45 GÜNLÜK KUŞATMA</div>
        <h2>Şehir kuşatma altında</h2>
        <p className="muted">
          Üç ekranla sığınağını yönet: Sabah brifingini oku, Sığınak&apos;ta ekibi ve üretimi kur, Gece keşif ve
          savunmayı planla.
        </p>

        <DifficultyPicker value={difficulty} onChange={setDifficulty} />

        <ol className="welcome-steps">
          <li style={{ ['--i' as string]: 0 }}>
            <span aria-hidden="true">☀</span>
            <div>
              <strong>1. Sabah &amp; 2. Sığınak</strong>
              <p>Tayın politikasını seç, gündüz işlerini ata; kış gelmeden soba, yalıtım ve su arıtmayı kur.</p>
            </div>
          </li>
          <li style={{ ['--i' as string]: 1 }}>
            <span aria-hidden="true">☾</span>
            <div>
              <strong>3. Gece &amp; Tükenen Şehir</strong>
              <p>Keşifçi ve nöbetçileri belirle. Günler ilerledikçe yakın mahalleler boşalır, gece baskınları sertleşir.</p>
            </div>
          </li>
          <li style={{ ['--i' as string]: 2 }}>
            <span aria-hidden="true">❄</span>
            <div>
              <strong>Derin Kış ({profile.winterStart}–{profile.winterEnd}. gün)</strong>
              <p>Ağır hastalık antibiyotik ister; yakıt ve savunma hazırlığı olmadan 45. güne ulaşmak zordur.</p>
            </div>
          </li>
        </ol>
        <div className="welcome-actions">
          <button type="button" className="primary" onClick={() => onStart(true, difficulty)} autoFocus>
            Rehberle başla
          </button>
          <button type="button" onClick={() => onStart(false, difficulty)}>
            Rehbersiz oyna
          </button>
        </div>
      </div>
    </div>
  );
}

export function NewGameModal({
  currentDifficulty,
  isLocal,
  inProgress,
  onConfirm,
  onClose,
}: {
  currentDifficulty: DifficultyMode;
  isLocal: boolean;
  inProgress: boolean;
  onConfirm: (difficulty: DifficultyMode) => void;
  onClose: () => void;
}) {
  const [difficulty, setDifficulty] = useState<DifficultyMode>(currentDifficulty);
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Yeni Oyun ve Zorluk Seçimi" onClick={onClose}>
      <div className="modal welcome" onClick={(e) => e.stopPropagation()}>
        <div className="gameover-eyebrow mono">YENİ SEZON</div>
        <h2>Zorluk seviyesini seç</h2>
        <p className="muted">
          {inProgress
            ? isLocal
              ? 'Şehir ve bütün sığınaklar seçtiğin zorlukla 1. günden yeniden kurulacak.'
              : 'Mevcut kuşatma sıfırlanır ve seçtiğin zorlukla 1. günden yeni bir sığınak başlar.'
            : 'Yeni 45 günlük kuşatma için zorluk seviyesini belirle.'}
        </p>

        <DifficultyPicker value={difficulty} onChange={setDifficulty} />

        <div className="welcome-actions">
          <button type="button" className="primary" onClick={() => onConfirm(difficulty)} autoFocus>
            {DIFFICULTY_PROFILES[difficulty].label} ile başlat
          </button>
          <button type="button" onClick={onClose}>
            Vazgeç
          </button>
        </div>
      </div>
    </div>
  );
}
