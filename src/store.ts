import {
  ITEMS,
  activeCharacters,
  allocateWeapons,
  ammoOf,
  applyAction,
  count,
  defenseTier,
  fighterFromCharacter,
  homeDefense,
  homeSnapshot,
  newGame,
  normalizeGameState,
  resolveTurn,
  type CityTradeOffer,
  type GameAction,
  type GameState,
  type ItemId,
  type MultiplayerCityState,
} from '@kusatma/rules';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Sunucusuz (tek oyunculu, statik) derlemede çok oyunculu ağ çağrıları kapatılır. */
export const OFFLINE = import.meta.env.VITE_OFFLINE === 'true';

const SAVE_KEY = 'kusatma/save-v2';
const PLAYER_ID_KEY = 'kusatma/player-id';
const PLAYER_NAME_KEY = 'kusatma/player-name';

function getOrInitPlayerId(): string {
  try {
    const existing = localStorage.getItem(PLAYER_ID_KEY);
    if (existing) return existing;
    const id = `player_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem(PLAYER_ID_KEY, id);
    return id;
  } catch {
    return 'player_local';
  }
}

function getOrInitPlayerName(): string {
  try {
    return localStorage.getItem(PLAYER_NAME_KEY) || 'Sığınak_74';
  } catch {
    return 'Sığınak_74';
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

export function useGame() {
  const [state, setState] = useState<GameState>(() => load() ?? newGame(randomSeed()));
  /** Bir önceki günün durumu: kaynak değişimlerini göstermek için (kaydedilmez). */
  const [previous, setPrevious] = useState<GameState | null>(null);
  /** Gün içindeki eylemlerin geri alma yığını (gece başlayınca temizlenir). */
  const [undoStack, setUndoStack] = useState<GameState[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [playerId] = useState<string>(getOrInitPlayerId);
  const [playerName, setPlayerNameState] = useState<string>(getOrInitPlayerName);
  const [cityState, setCityState] = useState<MultiplayerCityState | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota
    }
  }, [state]);

  const syncShelterToServer = useCallback(
    async (currentState: GameState, nameOverride?: string) => {
      if (OFFLINE) return;
      try {
        const active = activeCharacters(currentState);
        const alloc = allocateWeapons(currentState);
        const def = homeDefense(currentState, alloc);
        const snapshot = homeSnapshot(currentState, alloc, `${nameOverride ?? playerName} Bodrumu`);
        const defEst = defenseTier(snapshot);
        const moralTier =
          currentState.moralRecord >= 3 ? 'İnsancıl' : currentState.moralRecord <= -3 ? 'Acımasız' : 'Temkinli';

        const res = await fetch('/api/city/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId,
            playerName: nameOverride ?? playerName,
            shelterName: `${nameOverride ?? playerName} Bodrumu`,
            district: 'Eski Mahalle',
            mapX: -7.5,
            mapZ: 1.5,
            day: currentState.day,
            survivorCount: active.length,
            defenseEstimate: defEst,
            defenseScore: Number(def.total.toFixed(1)),
            moralTier,
            protectedUntilDay: Math.max(5, currentState.day <= 5 ? 5 : 0),
            hasTrapAlarm: (currentState.structures.trapAlarm ?? 0) > 0,
            snapshot,
            stashPreview: {
              canned: count(currentState.inventory, 'canned'),
              wood: count(currentState.inventory, 'wood'),
              meds: count(currentState.inventory, 'meds'),
              scrap: count(currentState.inventory, 'scrap'),
            },
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { state: MultiplayerCityState };
          setCityState(data.state);
        }
      } catch {
        // offline fallback
      }
    },
    [playerId, playerName],
  );

  // WebSocket bağlantısı ve otomatik yeniden bağlanma
  useEffect(() => {
    let closedByUnmount = false;
    let reconnectTimer: number | undefined;

    function connect() {
      if (OFFLINE) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        ws.send(JSON.stringify({ type: 'player:hello', playerId }));
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as { type: string; state?: MultiplayerCityState };
          if (msg.type === 'city:sync' && msg.state) {
            setCityState(msg.state);
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByUnmount) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    }

    connect();
    syncShelterToServer(state);

    return () => {
      closedByUnmount = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [playerId]);

  const setPlayerName = (name: string) => {
    const clean = name.trim().slice(0, 24) || 'Sığınak_74';
    setPlayerNameState(clean);
    try {
      localStorage.setItem(PLAYER_NAME_KEY, clean);
    } catch {
      // ignore
    }
    syncShelterToServer(state, clean);
  };

  // Bilgi bildirimleri kendiliğinden kapanır
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const pushUndo = (s: GameState) => setUndoStack((stack) => [...stack.slice(-29), s]);

  const dispatch: Dispatch = (action) => {
    const res = applyAction(state, action);
    if (res.ok) {
      pushUndo(state);
      setState(res.state);
      setError(null);
    } else {
      setError(res.error);
    }
  };

  /** Birden çok eylemi sırayla uygular (tek geri alma adımı). Başarısız eylemler atlanır. */
  const dispatchMany = (actions: GameAction[]): number => {
    let next = state;
    let applied = 0;
    for (const a of actions) {
      const res = applyAction(next, a);
      if (res.ok) {
        next = res.state;
        applied++;
      }
    }
    if (applied > 0) {
      pushUndo(state);
      setState(next);
      setError(null);
    }
    return applied;
  };

  const undo = () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    setUndoStack((stack) => stack.slice(0, -1));
    setState(last);
    setError(null);
    setNotice('Son işlem geri alındı.');
  };

  const sendRadioMessage = async (text: string) => {
    if ((state.structures.radio ?? 0) === 0) {
      setError('Telsiz mesajı göndermek için sığınakta Telsiz İstasyonu kurulu olmalı.');
      return;
    }
    try {
      const res = await fetch('/api/city/radio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderId: playerId,
          senderName: playerName,
          text,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        setError(err.error ?? 'Telsiz mesajı gönderilemedi.');
      }
    } catch {
      setError('Telsiz sunucusuna ulaşılamadı.');
    }
  };

  const createCityTradeOffer = async (offerItem: ItemId, offerQty: number, requestItem: ItemId, requestQty: number) => {
    if (count(state.inventory, offerItem) < offerQty) {
      setError(`Depoda yeterli ${ITEMS[offerItem].name} yok.`);
      return;
    }
    try {
      const res = await fetch('/api/city/trade/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sellerId: playerId,
          sellerName: playerName,
          offerItem,
          offerQty,
          requestItem,
          requestQty,
          day: state.day,
        }),
      });
      if (res.ok) {
        const inv = { ...state.inventory };
        inv[offerItem] = (inv[offerItem] ?? 0) - offerQty;
        if ((inv[offerItem] ?? 0) <= 0) delete inv[offerItem];
        setState({ ...state, inventory: inv, xp: state.xp + 3 });
        setNotice(`Takas teklifi şehir telsiz ağında yayınlandı: ${offerQty} ${ITEMS[offerItem].name}.`);
      }
    } catch {
      setError('Takas teklifi oluşturulamadı.');
    }
  };

  const acceptCityTradeOffer = async (offer: CityTradeOffer) => {
    if (count(state.inventory, offer.requestItem) < offer.requestQty) {
      setError(`Bu teklifi kabul etmek için ${offer.requestQty} ${ITEMS[offer.requestItem].name} gerekli.`);
      return;
    }
    try {
      const res = await fetch('/api/city/trade/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          offerId: offer.id,
          buyerId: playerId,
          buyerName: playerName,
        }),
      });
      if (res.ok) {
        const inv = { ...state.inventory };
        inv[offer.requestItem] = (inv[offer.requestItem] ?? 0) - offer.requestQty;
        if ((inv[offer.requestItem] ?? 0) <= 0) delete inv[offer.requestItem];
        inv[offer.offerItem] = (inv[offer.offerItem] ?? 0) + offer.offerQty;
        setState({ ...state, inventory: inv, xp: state.xp + 5 });
        setNotice(`${offer.sellerName} ile takas tamamlandı: +${offer.offerQty} ${ITEMS[offer.offerItem].name} alındı.`);
      } else {
        const err = (await res.json()) as { error?: string };
        setError(err.error ?? 'Teklif kabul edilemedi.');
      }
    } catch {
      setError('Takas sunucusuna ulaşılamadı.');
    }
  };

  const executePlayerRaid = async (targetPlayerId: string, raiderCharId: string) => {
    const char = activeCharacters(state).find((c) => c.id === raiderCharId);
    if (!char) {
      setError('Baskın için geçerli bir karakter seçilmeli.');
      return;
    }
    const weapon = char.equipment.weapon;
    const ammoItem = ammoOf(weapon);
    const hasAmmo = ammoItem ? count(state.inventory, ammoItem) > 0 : false;
    const usable = weapon !== 'none' && count(state.inventory, weapon) > 0 ? weapon : 'none';
    const squad = { name: playerName, fighters: [fighterFromCharacter(char, usable, hasAmmo, state)], molotov: 0, breachCharge: 0 };

    try {
      const res = await fetch('/api/city/raid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attackerId: playerId,
          attackerName: playerName,
          targetPlayerId,
          squad,
          currentDay: state.day,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        raid?: { success: boolean; witnessIdentified: boolean; loot: Partial<Record<ItemId, number>>; summary: string };
      };
      if (!res.ok || !data.raid) {
        setError(data.error ?? 'Baskın gerçekleştirilemedi.');
        return;
      }

      const raid = data.raid;
      const inv = { ...state.inventory };
      if (ammoItem && hasAmmo) {
        inv[ammoItem] = Math.max(0, (inv[ammoItem] ?? 1) - 1);
        if (inv[ammoItem] === 0) delete inv[ammoItem];
      }
      for (const [k, q] of Object.entries(raid.loot) as [ItemId, number][]) {
        inv[k] = (inv[k] ?? 0) + q;
      }

      // Baskın yapan karakterler suçluluk ve moral kaybı yaşar (GDD Bölüm 9)
      const characters = state.characters.map((c) => {
        if (c.status !== 'active') return c;
        const drop = c.id === raiderCharId ? 10 : c.traits.includes('empathetic') || c.archetype === 'doctor' ? 12 : 6;
        const hpDrop = c.id === raiderCharId && !raid.success ? 14 : 0;
        return {
          ...c,
          morale: Math.max(0, c.morale - drop),
          health: Math.max(5, c.health - hpDrop),
          fatigue: Math.min(100, c.fatigue + (c.id === raiderCharId ? 24 : 0)),
        };
      });

      const latest = state.reports[0];
      const reports = latest
        ? [
            {
              ...latest,
              entries: [
                { tone: raid.success ? ('event' as const) : ('bad' as const), text: `[Oyuncu Baskını] ${raid.summary}` },
                ...latest.entries,
              ],
            },
            ...state.reports.slice(1),
          ]
        : state.reports;

      setState({
        ...state,
        inventory: inv,
        characters,
        moralRecord: state.moralRecord - 2,
        xp: state.xp + (raid.success ? 10 : 3),
        reports,
      });
      setNotice(raid.summary);
    } catch {
      setError('Baskın işlemi sırasında sunucu hatası oluştu.');
    }
  };

  const endTurn = () => {
    const next = resolveTurn(state);
    setUndoStack([]);
    setPrevious(state);
    setState(next);
    setError(null);
    syncShelterToServer(next);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'player:ready',
          playerId,
          ready: true,
          activeEvent: next.cityEvents[0] ?? null,
        }),
      );
    }
    return { before: state, after: next };
  };

  const restart = () => {
    const fresh = newGame(randomSeed());
    setUndoStack([]);
    setPrevious(null);
    setState(fresh);
    setError(null);
    syncShelterToServer(fresh);
  };

  return {
    state,
    previous,
    error,
    notice,
    playerId,
    playerName,
    setPlayerName,
    cityState,
    wsConnected,
    dispatch,
    dispatchMany,
    undo,
    canUndo: undoStack.length > 0,
    sendRadioMessage,
    createCityTradeOffer,
    acceptCityTradeOffer,
    executePlayerRaid,
    endTurn,
    restart,
    clearError: () => setError(null),
    clearNotice: () => setNotice(null),
    notify: (text: string) => setNotice(text),
  };
}
