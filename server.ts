import express from 'express';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { ITEMS, RAID } from './src/rules/content';
import { Rng } from './src/rules/rng';
import { resolveRaid, sanitizeSquad, syntheticSnapshot, type ShelterSnapshot } from './src/rules/raid';
import type {
  Abundance,
  CityEvent,
  CityTradeOffer,
  ItemId,
  LocationId,
  MultiplayerCityState,
  OnlinePlayerShelter,
  RaidLogEntry,
} from './src/rules/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

/**
 * Oyuncuların son bildirdiği sığınak anlık görüntüleri (depo, savunma, nöbetçiler).
 * Herkese yayınlanan cityState'ten ayrı tutulur: başka oyuncular depoyu göremez.
 */
const shelterSnapshots = new Map<string, ShelterSnapshot>();

// Sunucu yetkili (server-authoritative) ortak şehir durumu
const cityState: MultiplayerCityState = {
  cityName: 'Vardovia Kuşatma Bölgesi #04',
  globalDay: 1,
  activeCityEvent: {
    id: 'city_ev_1',
    kind: 'convoy',
    title: 'Merkez Bulvar İnsani Yardım Konvoyu',
    description: 'BM konvoyundan düşen erzak ve antibiyotik sandıkları Süpermarket çevresine dağıldı.',
    targetLocation: 'supermarket',
    daysRemaining: 2,
  },
  sharedLocations: {
    apartment: 'rich',
    school: 'rich',
    elderly: 'medium',
    supermarket: 'rich',
    hospital: 'medium',
    factory: 'rich',
    mall: 'medium',
    checkpoint: 'rich',
    hardware: 'rich',
    bakery: 'rich',
    pharmacy: 'medium',
    gasStation: 'medium',
    railyard: 'rich',
    policeStation: 'rich',
  },
  shelters: [
    {
      playerId: 'shelter_kuzey_01',
      playerName: 'Komutan_Kaan',
      shelterName: 'Kuzey Su Kulesi Sığınağı',
      district: 'Eski Mahalle',
      mapX: -13.5,
      mapZ: -0.5,
      day: 6,
      survivorCount: 3,
      defenseEstimate: 'Yüksek',
      defenseScore: 7.4,
      moralTier: 'Temkinli',
      protectedUntilDay: 5,
      hasTrapAlarm: true,
      online: true,
      readyForNextTurn: false,
      stashPreview: { canned: 8, ammo: 12, scrap: 10, meds: 4, fuel: 4 },
    },
    {
      playerId: 'shelter_liman_02',
      playerName: 'Dr_Elif',
      shelterName: 'Eski Eczane Mahzeni',
      district: 'Merkez Bulvar',
      mapX: -1.8,
      mapZ: 5.2,
      day: 7,
      survivorCount: 4,
      defenseEstimate: 'Orta',
      defenseScore: 4.8,
      moralTier: 'İnsancıl',
      protectedUntilDay: 5,
      hasTrapAlarm: false,
      online: true,
      readyForNextTurn: true,
      stashPreview: { antibiotics: 6, bandage: 8, insulin: 4, cleanWater: 9, vegetables: 6 },
    },
    {
      playerId: 'shelter_demir_03',
      playerName: 'Tamirci_Baris',
      shelterName: 'Trafo İstasyonu Bodrumu',
      district: 'Sanayi Bölgesi',
      mapX: 5.2,
      mapZ: 4.5,
      day: 8,
      survivorCount: 2,
      defenseEstimate: 'Düşük',
      defenseScore: 3.1,
      moralTier: 'Acımasız',
      protectedUntilDay: 5,
      hasTrapAlarm: false,
      online: true,
      readyForNextTurn: false,
      stashPreview: { electronics: 8, parts: 12, battery: 8, weaponParts: 4, wood: 12 },
    },
    {
      playerId: 'shelter_fener_04',
      playerName: 'Gozcu_Zeynep',
      shelterName: 'Saat Kulesi Altı',
      district: 'Nehir Kıyısı',
      mapX: 2.4,
      mapZ: -4.2,
      day: 3,
      survivorCount: 2,
      defenseEstimate: 'Orta',
      defenseScore: 4.2,
      moralTier: 'İnsancıl',
      protectedUntilDay: 5, // Yeni oyuncu koruması (İlk 5 gün)
      hasTrapAlarm: true,
      online: true,
      readyForNextTurn: true,
      stashPreview: { canned: 5, coffee: 6, cigarettes: 6, seeds: 5 },
    },
  ],
  tradeOffers: [
    {
      id: 'offer_init_1',
      sellerId: 'shelter_liman_02',
      sellerName: 'Dr_Elif (Eski Eczane)',
      offerItem: 'antibiotics',
      offerQty: 1,
      requestItem: 'wood',
      requestQty: 3,
      createdAtDay: 1,
    },
    {
      id: 'offer_init_2',
      sellerId: 'shelter_liman_02',
      sellerName: 'Dr_Elif (Eski Eczane)',
      offerItem: 'insulin',
      offerQty: 1,
      requestItem: 'canned',
      requestQty: 2,
      createdAtDay: 1,
    },
    {
      id: 'offer_init_3',
      sellerId: 'shelter_demir_03',
      sellerName: 'Tamirci_Baris (Trafo Bodrumu)',
      offerItem: 'weaponParts',
      offerQty: 1,
      requestItem: 'cleanWater',
      requestQty: 2,
      createdAtDay: 1,
    },
    {
      id: 'offer_init_4',
      sellerId: 'shelter_kuzey_01',
      sellerName: 'Komutan_Kaan (Su Kulesi)',
      offerItem: 'ammo',
      offerQty: 4,
      requestItem: 'bandage',
      requestQty: 2,
      createdAtDay: 1,
    },
  ],
  radioMessages: [
    {
      id: 'msg_1',
      senderId: 'system',
      senderName: 'ŞEHİR TELSİZ AĞI [104.8 MHz]',
      frequency: '104.8 MHz',
      text: 'Kuşatma 1. hafta: Köprü geçişleri hasarlı. Ortak frekanstan diğer sığınaklarla takas ve yardımlaşma yapılabilir.',
      timestamp: '06:00',
      isSystem: true,
    },
    {
      id: 'msg_2',
      senderId: 'shelter_liman_02',
      senderName: 'Dr_Elif',
      frequency: '104.8 MHz',
      text: 'Eski Eczane Mahzeni konuşuyor: Elimde fazla antibiyotik ve insülin var. Yakacak odun veya konserve ile takas edebilirim.',
      timestamp: '06:14',
    },
    {
      id: 'msg_3',
      senderId: 'shelter_kuzey_01',
      senderName: 'Komutan_Kaan',
      frequency: '104.8 MHz',
      text: 'Kuzey cephesinde keskin nişancı ateşi var. Gece keşfe çıkacaklar el feneri ve temkinli duruş kullansın.',
      timestamp: '06:28',
    },
  ],
  raidLogs: [],
};

const clientSockets = new Map<WebSocket, string>();

function broadcastCityState(wss: WebSocketServer) {
  const payload = JSON.stringify({
    type: 'city:sync',
    state: cityState,
  });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

function nowTimeStr(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  const httpServer = createServer(app);
  const wss = new WebSocketServer({ server: httpServer });

  // REST API: Şehir durumunu getir
  app.get('/api/city', (_req, res) => {
    res.json(cityState);
  });

  // REST API: Oyuncu sığınağını kaydet / güncelle
  app.post('/api/city/register', (req, res) => {
    const body = req.body as Partial<OnlinePlayerShelter> & { snapshot?: ShelterSnapshot };
    if (!body.playerId) {
      res.status(400).json({ error: 'playerId gerekli' });
      return;
    }
    if (body.snapshot && typeof body.snapshot === 'object' && Array.isArray(body.snapshot.defenders)) {
      shelterSnapshots.set(body.playerId, { ...body.snapshot, id: body.playerId });
    }

    const existingIdx = cityState.shelters.findIndex((s) => s.playerId === body.playerId);
    const shelter: OnlinePlayerShelter = {
      playerId: body.playerId,
      playerName: body.playerName || 'Sığınak_Lideri',
      shelterName: body.shelterName || 'Eski Mahalle Bodrumu',
      district: body.district || 'Eski Mahalle',
      mapX: body.mapX ?? -7.5,
      mapZ: body.mapZ ?? 1.5,
      day: body.day ?? 1,
      survivorCount: body.survivorCount ?? 2,
      defenseEstimate: body.defenseEstimate || 'Orta',
      defenseScore: body.defenseScore ?? 4.5,
      moralTier: body.moralTier || 'Temkinli',
      protectedUntilDay: body.protectedUntilDay ?? 5,
      hasTrapAlarm: body.hasTrapAlarm ?? false,
      online: true,
      readyForNextTurn: body.readyForNextTurn ?? false,
      stashPreview: body.stashPreview ?? { canned: 3, wood: 5, cleanWater: 3 },
    };
    delete (shelter as { snapshot?: unknown }).snapshot;

    if (existingIdx >= 0) {
      cityState.shelters[existingIdx] = {
        ...cityState.shelters[existingIdx]!,
        ...shelter,
      };
    } else {
      cityState.shelters.unshift(shelter);
    }

    cityState.globalDay = Math.max(cityState.globalDay, shelter.day);
    broadcastCityState(wss);
    res.json({ ok: true, state: cityState });
  });

  // REST API: Telsiz mesajı gönder
  app.post('/api/city/radio', (req, res) => {
    const { senderId, senderName, text, frequency } = req.body as {
      senderId: string;
      senderName: string;
      text: string;
      frequency?: string;
    };
    if (!text || !text.trim()) {
      res.status(400).json({ error: 'Mesaj boş olamaz' });
      return;
    }

    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    if (!cityState.radioMessages.some((m) => m.id === msgId)) {
      cityState.radioMessages.unshift({
        id: msgId,
        senderId: senderId || 'anon',
        senderName: senderName || 'Bilinmeyen Sığınak',
        frequency: frequency || '104.8 MHz',
        text: text.trim().slice(0, 260),
        timestamp: nowTimeStr(),
      });
      if (cityState.radioMessages.length > 40) {
        cityState.radioMessages.length = 40;
      }
    }

    broadcastCityState(wss);
    res.json({ ok: true, state: cityState });
  });

  // REST API: Açık takas teklifi oluştur
  app.post('/api/city/trade/create', (req, res) => {
    const { sellerId, sellerName, offerItem, offerQty, requestItem, requestQty, day } = req.body as {
      sellerId: string;
      sellerName: string;
      offerItem: ItemId;
      offerQty: number;
      requestItem: ItemId;
      requestQty: number;
      day?: number;
    };

    if (!ITEMS[offerItem] || !ITEMS[requestItem] || offerQty <= 0 || requestQty <= 0) {
      res.status(400).json({ error: 'Geçersiz takas teklifi.' });
      return;
    }

    const offer: CityTradeOffer = {
      id: `offer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sellerId,
      sellerName: sellerName || 'Sığınak',
      offerItem,
      offerQty,
      requestItem,
      requestQty,
      createdAtDay: day ?? cityState.globalDay,
    };

    cityState.tradeOffers.unshift(offer);
    cityState.radioMessages.unshift({
      id: `msg_trade_${offer.id}`,
      senderId: 'system',
      senderName: 'TELSİZ TAKAS İLANI',
      frequency: '104.8 MHz',
      text: `${offer.sellerName}: ${offer.offerQty} ${ITEMS[offer.offerItem].name} veriyor → karşılığında ${offer.requestQty} ${ITEMS[offer.requestItem].name} arıyor.`,
      timestamp: nowTimeStr(),
      isSystem: true,
    });

    broadcastCityState(wss);
    res.json({ ok: true, offer, state: cityState });
  });

  // REST API: Açık takas teklifini kabul et
  app.post('/api/city/trade/accept', (req, res) => {
    const { offerId, buyerName } = req.body as { offerId: string; buyerId: string; buyerName: string };
    const idx = cityState.tradeOffers.findIndex((o) => o.id === offerId);
    if (idx === -1) {
      res.status(404).json({ error: 'Bu takas teklifi artık mevcut değil.' });
      return;
    }
    const offer = cityState.tradeOffers[idx]!;
    cityState.tradeOffers.splice(idx, 1);

    cityState.radioMessages.unshift({
      id: `msg_trade_done_${Date.now()}`,
      senderId: 'system',
      senderName: 'TAKAS TAMAMLANDI',
      frequency: '104.8 MHz',
      text: `${buyerName || 'Bir sığınak'}, ${offer.sellerName} ile takası tamamladı (${offer.offerQty} ${ITEMS[offer.offerItem].name} ⇄ ${offer.requestQty} ${ITEMS[offer.requestItem].name}).`,
      timestamp: nowTimeStr(),
      isSystem: true,
    });

    broadcastCityState(wss);
    res.json({ ok: true, offer, state: cityState });
  });

  // REST API: Oyuncular arası gece baskını. Çözümleme kural katmanındaki resolveRaid ile sunucuda yapılır:
  // hedefin savunması sunucudaki anlık görüntüden gelir, zar sunucuda atılır; istemcinin "güç" iddiasına güvenilmez.
  app.post('/api/city/raid', (req, res) => {
    const { attackerId, attackerName, targetPlayerId, currentDay, squad: rawSquad } = req.body as {
      attackerId: string;
      attackerName: string;
      targetPlayerId: string;
      currentDay: number;
      squad?: unknown;
    };

    const target = cityState.shelters.find((s) => s.playerId === targetPlayerId);
    if (!target) {
      res.status(404).json({ error: 'Hedef sığınak bulunamadı.' });
      return;
    }
    if (attackerId === targetPlayerId) {
      res.status(400).json({ error: 'Kendi sığınağına baskın yapamazsın.' });
      return;
    }

    // 1. Yeni oyuncu koruması (İlk 5 tur) ve baskın sonrası koruma kontrolü
    if (target.day <= 5 || currentDay <= target.protectedUntilDay) {
      res.status(400).json({
        error: `${target.shelterName} koruma kalkanı altında (${target.protectedUntilDay}. güne kadar baskın yapılamaz).`,
      });
      return;
    }

    const squad = sanitizeSquad(rawSquad);
    if (!squad) {
      res.status(400).json({ error: 'Baskın ekibi geçersiz.' });
      return;
    }
    const snapshot =
      shelterSnapshots.get(target.playerId) ??
      syntheticSnapshot(target.playerId, target.shelterName, target.survivorCount, target.defenseScore, target.stashPreview, target.hasTrapAlarm);
    const rng = new Rng((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
    const outcome = resolveRaid(squad, snapshot, rng);
    const success = outcome.success;
    const witnessIdentified = outcome.identified;
    const loot = outcome.loot;

    if (success) {
      for (const [k, q] of Object.entries(loot) as [ItemId, number][]) {
        snapshot.stash[k] = Math.max(0, (snapshot.stash[k] ?? 0) - q);
        if (target.stashPreview[k] !== undefined) target.stashPreview[k] = Math.max(0, (target.stashPreview[k] ?? 0) - q);
      }
      // Soyulan eve baskından sonra koruma tanınır
      target.protectedUntilDay = currentDay + RAID.shieldDays;
    }
    snapshot.bearTrap = Math.max(0, snapshot.bearTrap - outcome.spent.defender.bearTrap);
    snapshot.molotov = Math.max(0, snapshot.molotov - outcome.spent.defender.molotov);
    shelterSnapshots.set(target.playerId, snapshot);

    const lootText =
      Object.entries(loot)
        .map(([k, q]) => `${q} ${ITEMS[k as ItemId].name}`)
        .join(', ') || 'Yok';

    const logEntry: RaidLogEntry = {
      id: `raid_${Date.now()}`,
      day: currentDay,
      attackerId,
      attackerName: witnessIdentified ? attackerName : 'Kimliği Belirsiz Yağmacılar',
      defenderId: target.playerId,
      defenderName: target.shelterName,
      success,
      witnessIdentified,
      loot,
      summary: success
        ? `${witnessIdentified ? attackerName : 'Meçhul bir grup'}, ${target.shelterName} savunmasını aşarak şunları yağmaladı: ${lootText}. (${target.shelterName} için 2 gün koruma aktif)`
        : `${target.shelterName} nöbetçileri gece baskınını püskürttü!${witnessIdentified ? ` Alarm sistemi saldırganın ${attackerName} olduğunu tespit etti!` : ''}`,
    };

    cityState.raidLogs.unshift(logEntry);
    cityState.radioMessages.unshift({
      id: `msg_${logEntry.id}`,
      senderId: 'system',
      senderName: 'GECE BASKIN RAPORU',
      frequency: '104.8 MHz',
      text: logEntry.summary,
      timestamp: nowTimeStr(),
      isSystem: true,
    });

    broadcastCityState(wss);
    res.json({ ok: true, raid: logEntry, outcome, state: cityState });
  });

  // WebSocket bağlantıları
  wss.on('connection', (ws) => {
    ws.send(JSON.stringify({ type: 'city:sync', state: cityState }));

    ws.on('message', (raw) => {
      try {
        const data = JSON.parse(String(raw)) as {
          type: string;
          playerId?: string;
          ready?: boolean;
          locationAbundance?: Record<LocationId, Abundance>;
          activeEvent?: CityEvent | null;
        };

        if (data.type === 'player:hello' && data.playerId) {
          clientSockets.set(ws, data.playerId);
          const sh = cityState.shelters.find((s) => s.playerId === data.playerId);
          if (sh) sh.online = true;
          broadcastCityState(wss);
        } else if (data.type === 'player:ready' && data.playerId) {
          const sh = cityState.shelters.find((s) => s.playerId === data.playerId);
          if (sh) {
            sh.readyForNextTurn = !!data.ready;
          }
          if (data.locationAbundance) {
            cityState.sharedLocations = { ...cityState.sharedLocations, ...data.locationAbundance };
          }
          if (data.activeEvent !== undefined) {
            cityState.activeCityEvent = data.activeEvent;
          }
          broadcastCityState(wss);
        }
      } catch {
        // ignore malformed WS message
      }
    });

    ws.on('close', () => {
      const pid = clientSockets.get(ws);
      clientSockets.delete(ws);
      if (pid) {
        const sh = cityState.shelters.find((s) => s.playerId === pid);
        if (sh) sh.online = false;
        broadcastCityState(wss);
      }
    });
  });

  // Vite dev middleware veya production static servis
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`KUŞATMA sunucusu http://0.0.0.0:${PORT} adresinde çalışıyor`);
  });
}

startServer();
