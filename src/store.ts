import {
  ITEMS,
  applyAction,
  count,
  newGame,
  normalizeGameState,
  resolveTurn,
  type CityPact,
  type CityTradeOffer,
  type DifficultyMode,
  type PactKind,
  type GameAction,
  type GameState,
  type ItemId,
  type MultiplayerCityState,
  type RadioChannel,
  type RadioMessage,
  type ScavengeAction,
  type ScavengeClientView,
} from '@kusatma/rules';
import { useCallback, useEffect, useRef, useState } from 'react';
import { localCity, resetLocalCity, type LocalCity, type LocalMessage } from './localCity';

/** Sunucusuz (statik) derleme: gerçek sunucu aranmaz, şehir tarayıcıda botlarla kurulur. */
export const OFFLINE = import.meta.env.VITE_OFFLINE === 'true';

/** Adreste ?mod=tek varsa eski tek oyunculu (saatsiz, botsuz) oyun açılır. */
export const SOLO = (() => {
  try {
    return new URLSearchParams(window.location.search).get('mod') === 'tek';
  } catch {
    return false;
  }
})();

/** Sunucu yoksa tarayıcıda çalışan botlu şehir (src/localCity.ts). */
let local: LocalCity | null = null;

const SAVE_KEY = 'kusatma/save-v2';
const PLAYER_NAME_KEY = 'kusatma/player-name';
/** Sunucunun verdiği gizli oturum anahtarı (oyuncu kimliği bundan bulunur). */
const SESSION_KEY = 'kusatma/session-token';
const DIFFICULTY_KEY = 'kusatma/difficulty';

function readSavedDifficulty(): DifficultyMode {
  try {
    return localStorage.getItem(DIFFICULTY_KEY) === 'hardcore' ? 'hardcore' : 'standard';
  } catch {
    return 'standard';
  }
}

function writeSavedDifficulty(difficulty: DifficultyMode): void {
  try {
    localStorage.setItem(DIFFICULTY_KEY, difficulty);
  } catch {
    // ignore
  }
}

function readLocalToken(): string | null {
  try {
    return localStorage.getItem('kusatma/local-token');
  } catch {
    return null;
  }
}

function readToken(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function writeToken(token: string | null) {
  try {
    if (token) localStorage.setItem(SESSION_KEY, token);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

/** Varsayılan çağrı adı her sığınakta farklı olsun (anlaşma ve baskın listelerinde karışmasın). */
function getOrInitPlayerName(): string {
  const fresh = `Sığınak_${10 + Math.floor(Math.random() * 90)}`;
  try {
    const saved = localStorage.getItem(PLAYER_NAME_KEY);
    if (saved) return saved;
    localStorage.setItem(PLAYER_NAME_KEY, fresh);
    return fresh;
  } catch {
    return fresh;
  }
}

function load(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    return s.version === 2 ? normalizeGameState(s) : null;
  } catch {
    return null;
  }
}

function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

export type Dispatch = (action: GameAction) => void;

/**
 * offline: tek oyunculu, durum tarayıcıda.
 * online: durum sunucuda; tarayıcı emir gönderir, sunucunun cevabını esas alır.
 * checking: açılışta sunucu aranıyor (birkaç saniye).
 */
export type NetMode = 'checking' | 'online' | 'offline';

/** Sunucunun oyuncuya döndüğü kendi bilgileri. */
export interface MeInfo {
  playerId: string;
  playerName: string;
  email?: string | null;
  state: GameState;
  ready: boolean;
  canUndo: boolean;
  shieldTurnsLeft: number;
  raidedThisTurn: boolean;
  /** Bu sığınağın taraf olduğu anlaşmalar ve öneriler. */
  pacts?: CityPact[];
  /** İttifak ve özel telsiz mesajları. */
  privateRadio?: RadioMessage[];
  /** Sezonlar arası kazanılmış kalıcı unvanlar. */
  titles?: string[];
  /** Sezona geç katıldı; bir sonraki sezonu bekliyor. */
  waiting?: boolean;
  /** Aktif canlı gece keşif oturumu görünümü. */
  activeScavenge?: ScavengeClientView | null;
}

export interface PactProposal {
  kind: PactKind;
  targetId: string;
  turns?: number;
  item?: ItemId;
  qty?: number;
  /** Haraçta kim öder: ben ya da karşı taraf. */
  payer?: 'me' | 'them';
}

export interface NightRun {
  before: GameState;
  after: GameState;
}

type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string; me?: MeInfo };

async function api<T>(path: string, token: string | null, body?: unknown): Promise<ApiResult<T>> {
  if (local) {
    try {
      const r = local.api(path, token, body);
      return r.ok ? { ok: true, data: r.data as T } : { ok: false, status: r.status, error: r.error, me: r.me as MeInfo | undefined };
    } catch {
      return { ok: false, status: 500, error: 'Şehirde bir hata oldu.' };
    }
  }
  try {
    const res = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string; me?: MeInfo };
    if (!res.ok) return { ok: false, status: res.status, error: data.error ?? 'Sunucu isteği reddetti.', me: data.me };
    return { ok: true, data };
  } catch {
    return { ok: false, status: 0, error: 'Sunucuya ulaşılamadı.' };
  }
}

/** Sunucu var mı (statik yayında yoktur; o zaman oyun tek oyunculu açılır). */
type SessionResult = ApiResult<{ me: MeInfo; city: MultiplayerCityState; token?: string }>;
let sessionOpening: Promise<SessionResult> | null = null;

/**
 * Oturumu açar ya da sürdürür. Aynı sayfada tek bir istek uçar: React'in geliştirmede efektleri iki kez
 * çalıştırması (StrictMode) ya da hızlı yeniden bağlanma sunucuda fazladan boş oyuncu açmasın.
 */
function openSession(tokenRef: { current: string | null }): Promise<SessionResult> {
  if (local) tokenRef.current = readLocalToken();
  sessionOpening ??= (async () => {
    let res: SessionResult = { ok: false, status: 401, error: '' };
    if (tokenRef.current) res = await api('/api/game/me', tokenRef.current);
    if (!res.ok && res.status === 401) {
      res = await api('/api/session/join', null, {
        name: getOrInitPlayerName(),
        code: readJoinCode(),
        difficulty: readSavedDifficulty(),
      });
      if (res.ok && res.data.token) {
        tokenRef.current = res.data.token;
        if (!local) writeToken(res.data.token);
      }
    }
    return res;
  })().then((res) => {
    if (!res.ok) sessionOpening = null;
    return res;
  });
  return sessionOpening;
}

/** Kapalı denemede davet kodu: adresteki ?davet=KOD bir kez okunur ve saklanır. */
function readJoinCode(): string | undefined {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('davet');
    if (fromUrl) localStorage.setItem('kusatma/join-code', fromUrl);
    return fromUrl ?? localStorage.getItem('kusatma/join-code') ?? undefined;
  } catch {
    return undefined;
  }
}

async function serverAvailable(): Promise<boolean> {
  if (OFFLINE) return false;
  try {
    const ctrl = new AbortController();
    const t = window.setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch('/api/health', { signal: ctrl.signal });
    window.clearTimeout(t);
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean };
    return data.ok === true;
  } catch {
    return false;
  }
}

export function useGame() {
  const [mode, setMode] = useState<NetMode>(SOLO ? 'offline' : 'checking');
  /** Şehir tarayıcıda botlarla mı çalışıyor (sunucu yok). */
  const [isLocal, setIsLocal] = useState(false);
  const [localSpeed, setLocalSpeedState] = useState(240);
  const [state, setState] = useState<GameState>(() => load() ?? newGame(randomSeed(), readSavedDifficulty()));
  /** Bir önceki günün durumu: kaynak değişimlerini göstermek için (kaydedilmez). */
  const [previous, setPrevious] = useState<GameState | null>(null);
  /** Gün içindeki eylemlerin geri alma yığını (gece başlayınca temizlenir). Yalnızca tek oyunculuda. */
  const [undoStack, setUndoStack] = useState<GameState[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string>('');
  const [playerName, setPlayerNameState] = useState<string>(getOrInitPlayerName);
  const [cityState, setCityState] = useState<MultiplayerCityState | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [me, setMe] = useState<Omit<MeInfo, 'state'> | null>(null);
  /** Sunucuda çözülen gecenin sonucu: arayüz gece sahnesini bundan oynatır. */
  const [nightResult, setNightResult] = useState<NightRun | null>(null);
  /** Canlı oda oda gece keşfi ve çok oyunculu karşılaşma görünümü. */
  const [activeScavenge, setActiveScavenge] = useState<ScavengeClientView | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const tokenRef = useRef<string | null>(readToken());
  const stateRef = useRef(state);
  stateRef.current = state;
  /** Sunucuya giden emir kuyruğu: sırayla gider, cevaplar sırayla işlenir. */
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const pendingRef = useRef(0);
  const online = mode === 'online';

  useEffect(() => {
    if (mode !== 'offline') return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota
    }
  }, [state, mode]);

  const adopt = useCallback((info: MeInfo | undefined, force = false) => {
    if (!info) return;
    const { state: serverState, ...rest } = info;
    setMe(rest);
    setPlayerId(rest.playerId);
    setPlayerNameState(rest.playerName);
    if (rest.activeScavenge !== undefined) {
      setActiveScavenge(rest.activeScavenge ?? null);
    }
    // Yolda emir varken gelen eski durum, iyimser durumun üstüne yazılmaz.
    if (force || pendingRef.current === 0) setState(serverState);
  }, []);

  /** Gece çözüldü: önceki ve yeni durum birlikte gelir. */
  const onNight = useCallback(
    (before: GameState, after: GameState, info?: MeInfo) => {
      pendingRef.current = 0;
      setPrevious(before);
      setNightResult({ before, after });
      if (info) adopt(info, true);
      else setState(after);
    },
    [adopt],
  );

  // Açılış: sunucu varsa oturum aç (ya da sürdür), yoksa tarayıcıda botlu şehir kur.
  useEffect(() => {
    if (SOLO) return;
    let cancelled = false;
    (async () => {
      if (!(await serverAvailable())) {
        if (cancelled) return;
        local = localCity();
        setIsLocal(true);
        setLocalSpeedState(local.speed);
      }
      const res = await openSession(tokenRef);
      if (cancelled) return;
      if (!res.ok) {
        setMode('offline');
        setError(
          res.status === 403 || res.status === 429
            ? `${res.error} Tek oyunculu devam ediliyor.`
            : 'Çevrimiçi şehre bağlanılamadı; tek oyunculu devam ediliyor.',
        );
        return;
      }
      adopt(res.data.me, true);
      setCityState(res.data.city);
      setUndoStack([]);
      setMode('online');
    })();
    return () => {
      cancelled = true;
    };
  }, [adopt]);

  // Botlu şehir: iletiler WebSocket yerine doğrudan yerel şehirden gelir.
  useEffect(() => {
    if (!online || !isLocal || !local) return;
    setWsConnected(true);
    return local.subscribe((msg: LocalMessage) => {
      if (msg.type === 'city:sync') setCityState(msg.state);
      else if (msg.type === 'game:sync') adopt(msg.me as MeInfo);
      else if (msg.type === 'game:night') onNight(msg.before, msg.after, msg.me as MeInfo);
    });
  }, [online, isLocal, adopt, onNight]);

  // WebSocket: şehir görünümü, kendi durumun ve gece sonucu buradan gelir.
  useEffect(() => {
    if (!online || isLocal) return;
    let closedByUnmount = false;
    let reconnectTimer: number | undefined;

    function connect() {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}`);
      wsRef.current = ws;
      ws.onopen = () => {
        setWsConnected(true);
        ws.send(JSON.stringify({ type: 'player:hello', token: tokenRef.current }));
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as {
            type: string;
            state?: MultiplayerCityState;
            me?: MeInfo;
            before?: GameState;
            after?: GameState;
            view?: ScavengeClientView | null;
          };
          if (msg.type === 'city:sync' && msg.state) setCityState(msg.state);
          else if (msg.type === 'game:sync') adopt(msg.me);
          else if (msg.type === 'game:night' && msg.before && msg.after) {
            setActiveScavenge(null);
            onNight(msg.before, msg.after, msg.me);
          } else if (msg.type === 'scavenge:sync') {
            setActiveScavenge(msg.view ?? null);
          }
        } catch {
          // ignore
        }
      };
      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByUnmount) reconnectTimer = window.setTimeout(connect, 2500);
      };
    }

    connect();
    return () => {
      closedByUnmount = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [online, isLocal, adopt, onNight]);

  // Bağlantı koptuysa gece kaçmasın: hazırken arada bir sunucuya sor.
  useEffect(() => {
    if (!online || isLocal || !me?.ready) return;
    const t = window.setInterval(async () => {
      if (wsRef.current?.readyState === WebSocket.OPEN) return;
      const res = await api<{ me: MeInfo }>('/api/game/me', tokenRef.current);
      if (res.ok && res.data.me.state.day !== stateRef.current.day) onNight(stateRef.current, res.data.me.state, res.data.me);
    }, 15000);
    return () => window.clearInterval(t);
  }, [online, isLocal, me?.ready, onNight]);

  /** Emirleri sunucuya sırayla gönderir; iyimser durum hemen gösterilir, sunucu cevabı esastır. */
  const sendActions = (actions: GameAction[]) => {
    pendingRef.current += 1;
    queueRef.current = queueRef.current.then(async () => {
      const res = await api<{ me: MeInfo }>('/api/game/actions', tokenRef.current, { actions });
      pendingRef.current = Math.max(0, pendingRef.current - 1);
      if (res.ok) adopt(res.data.me);
      else {
        setError(res.error);
        if (res.me) adopt(res.me, pendingRef.current === 0);
      }
    });
  };

  const renameTimer = useRef<number | undefined>(undefined);
  const setPlayerName = (name: string) => {
    const clean = name.trim().slice(0, 24) || 'Sığınak_74';
    setPlayerNameState(name.slice(0, 24));
    try {
      localStorage.setItem(PLAYER_NAME_KEY, clean);
    } catch {
      // ignore
    }
    if (!online) return;
    window.clearTimeout(renameTimer.current);
    renameTimer.current = window.setTimeout(() => {
      void api<{ me: MeInfo }>('/api/game/rename', tokenRef.current, { name: clean });
    }, 800);
  };

  // Bilgi bildirimleri kendiliğinden kapanır
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const pushUndo = (s: GameState) => setUndoStack((stack) => [...stack.slice(-29), s]);

  const blockedWhileChecking = () => {
    if (mode !== 'checking') return false;
    setNotice('Şehir sunucusuna bağlanılıyor…');
    return true;
  };

  const lockedByReady = () => {
    if (!online || !me?.ready) return false;
    setError('Gece emirlerin kilitli. Değiştirmek için "Emirleri değiştir"e bas.');
    return true;
  };

  const dispatch: Dispatch = (action) => {
    if (blockedWhileChecking() || lockedByReady()) return;
    const res = applyAction(state, action);
    if (res.ok) {
      if (online) sendActions([action]);
      else pushUndo(state);
      setState(res.state);
      setError(null);
    } else {
      setError(res.error);
    }
  };

  /** Birden çok eylemi sırayla uygular (tek geri alma adımı). Başarısız eylemler atlanır. */
  const dispatchMany = (actions: GameAction[]): number => {
    if (blockedWhileChecking() || lockedByReady()) return 0;
    let next = state;
    const applied: GameAction[] = [];
    for (const a of actions) {
      const res = applyAction(next, a);
      if (res.ok) {
        next = res.state;
        applied.push(a);
      }
    }
    if (applied.length > 0) {
      if (online) sendActions(applied);
      else pushUndo(state);
      setState(next);
      setError(null);
    }
    return applied.length;
  };

  const undo = () => {
    if (online) {
      if (lockedByReady()) return;
      queueRef.current = queueRef.current.then(async () => {
        const res = await api<{ me: MeInfo }>('/api/game/undo', tokenRef.current, {});
        if (res.ok) {
          adopt(res.data.me, true);
          setNotice('Son işlem geri alındı.');
        } else setError(res.error);
      });
      return;
    }
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    setUndoStack((stack) => stack.slice(0, -1));
    setState(last);
    setError(null);
    setNotice('Son işlem geri alındı.');
  };

  const sendRadioMessage = async (text: string, opts?: { channel?: RadioChannel; recipientId?: string }) => {
    if ((state.structures.radio ?? 0) === 0) {
      setError('Telsiz mesajı göndermek için sığınakta Telsiz İstasyonu kurulu olmalı.');
      return;
    }
    const res = await api<{ ok: boolean; me?: MeInfo }>('/api/city/radio', tokenRef.current, {
      text,
      channel: opts?.channel ?? 'public',
      recipientId: opts?.recipientId,
    });
    if (!res.ok) setError(res.error);
    else if (res.data.me) adopt(res.data.me);
  };

  const reportPlayer = async (targetPlayerId: string, reason: string) => {
    const res = await api<{ ok: boolean }>('/api/city/report', tokenRef.current, { targetPlayerId, reason });
    if (res.ok) setNotice('Bildirimin yönetici incelemesi için kaydedildi.');
    else setError(res.error);
  };

  const requestAccountCode = async (
    email: string,
  ): Promise<{ ok: boolean; devCode?: string; existingShelterName?: string; error?: string }> => {
    const res = await api<{ ok: boolean; devCode?: string; existingShelterName?: string }>(
      '/api/account/request-code',
      tokenRef.current,
      { email },
    );
    if (!res.ok) {
      setError(res.error);
      return { ok: false, error: res.error };
    }
    return { ok: true, devCode: res.data.devCode, existingShelterName: res.data.existingShelterName };
  };

  const verifyAccountCode = async (email: string, code: string): Promise<boolean> => {
    const res = await api<{ ok: boolean; bound: boolean; token?: string; me: MeInfo; city: MultiplayerCityState }>(
      '/api/account/verify-code',
      tokenRef.current,
      { email, code },
    );
    if (!res.ok) {
      setError(res.error);
      return false;
    }
    if (res.data.token) {
      tokenRef.current = res.data.token;
      if (!isLocal) writeToken(res.data.token);
      wsRef.current?.close();
    }
    adopt(res.data.me, true);
    setCityState(res.data.city);
    setNotice(res.data.bound ? 'E-posta adresin bu sığınağa bağlandı.' : `${res.data.me.playerName} sığınağı bu cihaza aktarıldı.`);
    return true;
  };

  const logoutAllDevices = async () => {
    const res = await api<{ token: string; me: MeInfo }>('/api/account/logout-all', tokenRef.current, {});
    if (!res.ok) {
      setError(res.error);
      return;
    }
    tokenRef.current = res.data.token;
    if (!isLocal) writeToken(res.data.token);
    wsRef.current?.close();
    adopt(res.data.me, true);
    setNotice('Diğer tüm cihazlardaki oturumlar kapatıldı.');
  };

  const createCityTradeOffer = async (offerItem: ItemId, offerQty: number, requestItem: ItemId, requestQty: number) => {
    if (count(state.inventory, offerItem) < offerQty) {
      setError(`Depoda yeterli ${ITEMS[offerItem].name} yok.`);
      return;
    }
    const res = await api<{ me: MeInfo }>('/api/city/trade/create', tokenRef.current, { offerItem, offerQty, requestItem, requestQty });
    if (res.ok) {
      adopt(res.data.me, true);
      setNotice(`İlan yayında. ${offerQty} ${ITEMS[offerItem].name} takas olana dek emanette duruyor.`);
    } else setError(res.error);
  };

  const cancelCityTradeOffer = async (offer: CityTradeOffer) => {
    const res = await api<{ me: MeInfo }>('/api/city/trade/cancel', tokenRef.current, { offerId: offer.id });
    if (res.ok) {
      adopt(res.data.me, true);
      setNotice(`İlan kaldırıldı; ${offer.offerQty} ${ITEMS[offer.offerItem].name} depoya döndü.`);
    } else setError(res.error);
  };

  const pactCall = async (path: string, body: unknown, done: string) => {
    const res = await api<{ me: MeInfo }>(path, tokenRef.current, body);
    if (res.ok) {
      adopt(res.data.me, true);
      setNotice(done);
    } else setError(res.error);
  };
  const proposePact = (p: PactProposal) => pactCall('/api/city/pact/propose', p, 'Öneri telsizle gönderildi; karşı tarafın yanıtı bekleniyor.');
  const respondPact = (pactId: string, accept: boolean) =>
    pactCall('/api/city/pact/respond', { pactId, accept }, accept ? 'Anlaşma kabul edildi.' : 'Öneri reddedildi.');
  const cancelPact = (pactId: string) => pactCall('/api/city/pact/cancel', { pactId }, 'Öneri geri çekildi.');
  const breakPact = (pactId: string) => pactCall('/api/city/pact/break', { pactId }, 'Anlaşma bozuldu; şehir telsizden duydu.');
  const shareAllianceResource = (targetId: string, kind: 'fuel' | 'energy') =>
    pactCall(
      '/api/city/pact/share',
      { targetId, kind },
      kind === 'fuel' ? 'Müttefik sığınağa kış yakıt desteği gönderildi.' : 'Müttefik sığınağa enerji desteği aktarıldı.',
    );

  const acceptCityTradeOffer = async (offer: CityTradeOffer) => {
    if (count(state.inventory, offer.requestItem) < offer.requestQty) {
      setError(`Bu teklifi kabul etmek için ${offer.requestQty} ${ITEMS[offer.requestItem].name} gerekli.`);
      return;
    }
    const res = await api<{ me: MeInfo }>('/api/city/trade/accept', tokenRef.current, { offerId: offer.id });
    if (res.ok) {
      adopt(res.data.me, true);
      setNotice(`${offer.sellerName} ile takas tamamlandı: +${offer.offerQty} ${ITEMS[offer.offerItem].name}.`);
    } else setError(res.error);
  };

  /**
   * Günü bitir. Tek oyunculuda gece hemen çözülür ve sonucu döner.
   * Çevrimiçide yalnızca "hazırım" denir; gece sunucuda herkes için birlikte çözülünce gelir (null döner).
   */
  const endTurn = (): NightRun | null => {
    if (blockedWhileChecking()) return null;
    if (online) {
      queueRef.current = queueRef.current.then(async () => {
        const res = await api<{ me: MeInfo }>('/api/game/ready', tokenRef.current, { ready: true });
        if (res.ok) adopt(res.data.me);
        else setError(res.error);
      });
      return null;
    }
    const next = resolveTurn(state);
    setUndoStack([]);
    setPrevious(state);
    setState(next);
    setError(null);
    return { before: state, after: next };
  };

  /** Çevrimiçide "hazırım" geri alınır; emirler yeniden değiştirilebilir. */
  const cancelReady = () => {
    if (!online) return;
    queueRef.current = queueRef.current.then(async () => {
      const res = await api<{ me: MeInfo }>('/api/game/ready', tokenRef.current, { ready: false });
      if (res.ok) adopt(res.data.me);
      else setError(res.error);
    });
  };

  /** Botlu şehirde saati bekletir (gece sahnesi ve kararlar ekrandayken). */
  const setClockHold = useCallback((on: boolean) => local?.hold(on), []);

  const setLocalSpeed = (seconds: number) => {
    if (!local) return;
    local.setSpeed(seconds);
    setLocalSpeedState(seconds);
  };

  /** Botlu şehri baştan kurar (bütün sığınaklar yeni sezona başlar). */
  const resetCity = () => {
    resetLocalCity();
    local = null;
    window.location.reload();
  };

  const restart = (difficulty?: DifficultyMode, opts?: { inPlace?: boolean }) => {
    const targetDiff: DifficultyMode = difficulty ?? state.difficulty ?? readSavedDifficulty();
    writeSavedDifficulty(targetDiff);
    if (isLocal && !state.gameOver && !opts?.inPlace) {
      resetCity();
      return;
    }
    if (online) {
      void api<{ me: MeInfo }>('/api/game/restart', tokenRef.current, {
        difficulty: targetDiff,
        force: opts?.inPlace === true,
      }).then((res) => {
        if (res.ok) {
          setPrevious(null);
          adopt(res.data.me, true);
        } else setError(res.error);
      });
      return;
    }
    const fresh = newGame(randomSeed(), targetDiff);
    setUndoStack([]);
    setPrevious(null);
    setState(fresh);
    setError(null);
  };

  const configureLobby = async (cfg: {
    cityName?: string;
    turnSeconds?: number;
    seasonTurns?: number;
    botCount?: number;
  }) => {
    if (typeof cfg.turnSeconds === 'number' && local) {
      setLocalSpeedState(cfg.turnSeconds);
    }
    const res = await api<{ city?: MultiplayerCityState; me?: MeInfo }>('/api/city/config', tokenRef.current, cfg);
    if (res.ok) {
      if (res.data.city) setCityState(res.data.city);
      if (res.data.me) adopt(res.data.me, true);
      setNotice('Şehir lobisi ve maç ayarları güncellendi.');
    } else {
      setError(res.error);
    }
  };

  const startLiveScavenge = async (charId?: string): Promise<boolean> => {
    if (!online) {
      setError('Canlı oda oda gece keşfi ortak şehirde çalışır.');
      return false;
    }
    const res = await api<{ view: ScavengeClientView; me: MeInfo }>('/api/scavenge/start', tokenRef.current, { charId });
    if (!res.ok) {
      setError(res.error);
      return false;
    }
    adopt(res.data.me, true);
    setActiveScavenge(res.data.view);
    return true;
  };

  const sendScavengeAction = async (action: ScavengeAction): Promise<{ ok: boolean; extracted?: boolean }> => {
    if (!online) return { ok: false };
    const res = await api<{ view: ScavengeClientView; extracted: boolean; me: MeInfo }>(
      '/api/scavenge/action',
      tokenRef.current,
      { action },
    );
    if (!res.ok) {
      setError(res.error);
      return { ok: false };
    }
    adopt(res.data.me, true);
    if (res.data.extracted) {
      setActiveScavenge(null);
      setNotice('Keşifçi sırt çantasındaki ganimetle sığınağa döndü!');
    } else {
      setActiveScavenge(res.data.view);
    }
    return { ok: true, extracted: res.data.extracted };
  };

  const closeLiveScavenge = () => setActiveScavenge(null);

  return {
    state,
    previous,
    error,
    notice,
    mode,
    online,
    isLocal,
    localSpeed,
    setLocalSpeed,
    setClockHold,
    resetCity,
    configureLobby,
    playerId,
    playerName,
    setPlayerName,
    cityState,
    wsConnected,
    turnInfo: me,
    nightResult,
    consumeNightResult: () => setNightResult(null),
    activeScavenge,
    startLiveScavenge,
    sendScavengeAction,
    closeLiveScavenge,
    dispatch,
    dispatchMany,
    undo,
    canUndo: online ? Boolean(me?.canUndo) && !me?.ready : undoStack.length > 0,
    sendRadioMessage,
    reportPlayer,
    requestAccountCode,
    verifyAccountCode,
    logoutAllDevices,
    createCityTradeOffer,
    cancelCityTradeOffer,
    proposePact,
    respondPact,
    cancelPact,
    breakPact,
    shareAllianceResource,
    acceptCityTradeOffer,
    endTurn,
    cancelReady,
    restart,
    clearError: () => setError(null),
    clearNotice: () => setNotice(null),
    notify: (text: string) => setNotice(text),
  };
}
