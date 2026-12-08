// Etkileşimli Gece Taktik Müdahale Motoru:
// Gece sahnesi sırasında kritik bir baskın, keşif teması veya cephe sıkışması oluştuğunda
// oyuncuya kaynak/risk dengeli anlık müdahale seçenekleri sunar ve sonucu oyun durumuna işler.
import { ITEMS, LOCATIONS } from './content';
import { activeCharacters, count, isBroken } from './helpers';
import { addItem, clamp, removeItem } from './internal';
import type { ActionResult, GameState, Inventory, ItemId, LocationId } from './types';

export type NightTacticKind = 'homeRaid' | 'scavengeAmbush' | 'frontlineFlare';

export interface NightTacticChoice {
  id: string;
  label: string;
  detail: string;
  costLabel?: string;
  costPower?: number;
  costItems?: Partial<Record<ItemId, number>>;
  /** Uygulandığında verilecek etki profili */
  healCharId?: string;
  healAmount?: number;
  healAllGuards?: number;
  clearFreshWound?: boolean;
  moraleAll?: number;
  moralDelta?: number;
  fatigueCharId?: string;
  fatigueDelta?: number;
  rewardItems?: Partial<Record<ItemId, number>>;
  xp?: number;
  resultTone: 'good' | 'bad' | 'neutral' | 'event';
  resultText: string;
  visualCue: 'floodlight' | 'gunfire' | 'retreat' | 'flare';
}

export interface NightTacticEvent {
  id: string;
  day: number;
  kind: NightTacticKind;
  /** Sahnenin duraklayacağı saat (0..23) */
  triggerHour: number;
  title: string;
  subtitle: string;
  description: string;
  locationId: LocationId | 'home';
  charId?: string;
  charName?: string;
  choices: NightTacticChoice[];
}

export function canAffordTacticChoice(state: GameState, choice: NightTacticChoice): { ok: boolean; reason?: string } {
  if (choice.costPower && state.powerStorage < choice.costPower) {
    return { ok: false, reason: `En az ${choice.costPower} kWh şarj gerekli.` };
  }
  if (choice.costItems) {
    for (const [id, qty] of Object.entries(choice.costItems) as [ItemId, number][]) {
      if (count(state.inventory, id) < qty) {
        return { ok: false, reason: `${qty} ${ITEMS[id].name} gerekli.` };
      }
    }
  }
  return { ok: true };
}

/**
 * Önceki ve sonraki gün durumunu karşılaştırarak bu gece kritik bir taktik müdahale
 * anı doğup doğmadığını deterministik olarak belirler.
 */
export function buildNightTactic(before: GameState, after: GameState): NightTacticEvent | null {
  if (after.gameOver) return null;
  const report = after.reports[0];
  if (!report || report.day !== before.day) return null;

  const activeAfter = activeCharacters(after);
  if (activeAfter.length === 0) return null;

  // 1. Sığınağa gece baskını yapıldı mı?
  // Gecenin özeti varsa ona bak: öbür sığınaklardaki baskınlar ve ekibin kendi baskını kapıya gelmez.
  const log = after.nightLog && after.nightLog.day === before.day ? after.nightLog : null;
  const raidEntry = log
    ? log.homeRaid
      ? (report.entries.find((e) => e.tag === 'defense') ?? report.entries[0])
      : undefined
    : report.entries.find(
        (e) => e.tag === 'raid' || /baskın|kapıyı zorladı|yağmacı|sığınağa saldırdı/i.test(e.text),
      );
  if (raidEntry) {
    // Baskın kaybedildiyse (depo yağmalandıysa) müdahale onu geri çeviremez; yalnızca kaçışı karşılar.
    const lost = log?.homeRaid?.success ?? false;
    const hasLight = (before.structures.floodlight ?? 0) > 0 || (before.structures.trapAlarm ?? 0) > 0;
    const ammoId: ItemId | null =
      count(after.inventory, 'ammo') > 0
        ? 'ammo'
        : count(after.inventory, 'shells') > 0
          ? 'shells'
          : count(after.inventory, 'bolts') > 0
            ? 'bolts'
            : null;

    const choices: NightTacticChoice[] = [
      {
        id: 'floodlight_alarm',
        label: hasLight ? 'Projektörü Yak & Alarmı Tetikle' : 'Acil Aküyle Girişi Aydınlat',
        detail: 'Karanlıktaki saldırganların gözünü kamaştır, savunmacıların hasarını azalt ve morali yükselt.',
        costLabel: '−4 kWh Elektrik',
        costPower: 4,
        healAllGuards: 10,
        moraleAll: 6,
        xp: 6,
        resultTone: 'good',
        resultText: lost
          ? 'Taktik müdahale: Ani ışık ve siren kaçan baskıncıların peşini bıraktırdı; çalınan gitti ama içeride kimse kaybolmadı.'
          : 'Taktik müdahale: Girişteki ani ışık ve siren baskıncıları dağıttı; nöbetçiler mevziyi korudu.',
        visualCue: 'floodlight',
      },
      {
        id: 'suppressing_fire',
        label: 'Barikattan Bastırma Ateşi Aç',
        detail: lost
          ? 'Kaçan baskıncıların ardından ateş aç; telaşla düşürdüklerinden bir kısmını kurtar.'
          : 'Saldırganları geri püskürtüp kaçarken düşürdükleri malzemeyi topla.',
        costLabel: ammoId ? `−1 ${ITEMS[ammoId].name}` : '−1 Cephane (yok)',
        costItems: ammoId ? { [ammoId]: 1 } : { ammo: 1 },
        healAllGuards: 8,
        rewardItems: lost ? { cloth: 1 } : { scrap: 2, cloth: 1 },
        xp: 8,
        resultTone: 'event',
        resultText: lost
          ? 'Taktik müdahale: Kaçanların ardından açılan ateşle merdivende düşürülmüş bir bohça kaldı.'
          : 'Taktik müdahale: Barikat arkasından açılan kontrollü ateş baskını kırdı; kapı önünde malzeme kaldı.',
        visualCue: 'gunfire',
      },
      {
        id: 'hold_interior',
        label: 'Işıkları Söndür, İç Kemere Çekil',
        detail: 'Kaynak harcama; ekibi koru ve gürültüsüzce saldırının geçmesini bekle.',
        costLabel: 'Kaynak harcamaz',
        healAllGuards: 4,
        moraleAll: -3,
        xp: 3,
        resultTone: 'neutral',
        resultText: 'Taktik müdahale: Ekip iç kemerde sessizce siper aldı; mühimmat ve enerji korundu.',
        visualCue: 'retreat',
      },
    ];

    return {
      id: `nt_raid_${before.day}`,
      day: before.day,
      kind: 'homeRaid',
      triggerHour: 2,
      title: 'Barikatta Gece Baskını',
      subtitle: '02:00 · SIĞINAK GİRİŞ KEMERİ',
      description: 'Merdiven boşluğundan metal tıkırtıları ve fısıltılar yükseliyor. Barikat zorlanırken emrini bekliyorlar.',
      locationId: 'home',
      choices,
    };
  }

  // 2. Gece keşfinde bir karakter yaralandı mı ya da yüksek riskli temasa girdi mi?
  // Yalnızca gerçekten yola çıkanlar: morali çökenler evde kalır, kapalı yoldan dönen hiç varmaz.
  const metSomething = new Set((log?.encounters ?? []).map((e) => e.charId));
  const scoutsBefore = before.characters.filter(
    (c) => c.status === 'active' && c.orders.night.kind === 'scavenge' && !isBroken(c),
  );
  const hurtScout = scoutsBefore
    .map((b) => {
      const a = after.characters.find((x) => x.id === b.id && x.status === 'active');
      if (!a) return null;
      return { before: b, after: a, hpDrop: b.health - a.health };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((x, y) => y.hpDrop - x.hpDrop)[0];

  if (hurtScout && hurtScout.before.orders.night.kind === 'scavenge') {
    const locId = hurtScout.before.orders.night.locationId;
    const locDef = LOCATIONS[locId];
    const tookHit = hurtScout.hpDrop >= 4;
    // Riskli bölgede bir şeyle karşılaşmadıysa geri dönüş koridorunda ayak sesi de yok.
    const riskyLoc = locDef.risk >= 0.22 && (log ? metSomething.has(hurtScout.before.id) : hurtScout.hpDrop > 0);

    if (tookHit || riskyLoc) {
      const c = hurtScout.after;
      const freshWound = c.wound > hurtScout.before.wound;
      const ammoId: ItemId | null =
        count(after.inventory, 'ammo') > 0
          ? 'ammo'
          : count(after.inventory, 'shells') > 0
            ? 'shells'
            : count(after.inventory, 'bolts') > 0
              ? 'bolts'
              : null;

      const choices: NightTacticChoice[] = [
        {
          id: 'shadow_extract',
          label: 'Gölgelere Sız ve Acil Çekil',
          detail: tookHit
            ? `${c.name} çatışmadan sıyrılır; aldığı darbenin büyük kısmını önler (+10 can).`
            : `${c.name} devriyeyi atlatıp sessizce uzaklaşır (+5 moral, +4 yorgunluk).`,
          costLabel: '+5 Yorgunluk',
          healCharId: c.id,
          healAmount: tookHit ? 10 : 4,
          clearFreshWound: freshWound,
          fatigueCharId: c.id,
          fatigueDelta: 5,
          moraleAll: 2,
          xp: 5,
          resultTone: 'good',
          resultText: `Taktik müdahale: ${c.name}, ${locDef.name} karanlığında arka geçitten sıyrılarak ağır yara almaktan kurtuldu.`,
          visualCue: 'retreat',
        },
        {
          id: 'counter_burst',
          label: 'Kısa Ateşle Koridor Aç & Ganimet Kap',
          detail: 'Düşmanı bastırarak ek malzeme çıkar ve hasarı hafiflet.',
          costLabel: ammoId ? `−1 ${ITEMS[ammoId].name}` : '−1 Cephane (yok)',
          costItems: ammoId ? { [ammoId]: 1 } : { ammo: 1 },
          healCharId: c.id,
          healAmount: 7,
          rewardItems: locDef.risk >= 0.35 ? { meds: 1, parts: 1 } : { canned: 1, scrap: 2 },
          xp: 8,
          resultTone: 'event',
          resultText: `Taktik müdahale: ${c.name}, ${locDef.name} çıkışında yolu ateşe tutarak ek malzeme kapıp sığınağa ulaştı.`,
          visualCue: 'gunfire',
        },
        {
          id: 'radio_guide',
          label: 'Telsizle Devriye Rotasını Bildir',
          detail: 'Sığınak aküsünden kısa sinyal gönder; ekibin tamamı güvenle dönsün.',
          costLabel: '−3 kWh Elektrik',
          costPower: 3,
          healCharId: c.id,
          healAmount: 8,
          moraleAll: 5,
          rewardItems: { parts: 1 },
          xp: 6,
          resultTone: 'good',
          resultText: `Taktik müdahale: Telsizden iletilen rota uyarısıyla ${c.name} pusudan kurtulup güvenle sığınağa döndü.`,
          visualCue: 'flare',
        },
      ];

      return {
        id: `nt_ambush_${before.day}_${c.id}`,
        day: before.day,
        kind: 'scavengeAmbush',
        triggerHour: 1,
        title: tookHit ? `${locDef.name}: Karanlıkta Pusu` : `${locDef.name}: Devriye Teması`,
        subtitle: `01:00 · KEŞİFÇİ: ${c.name.toUpperCase()}`,
        description: tookHit
          ? `${c.name} harabeler arasında fener ışığına yakalandı. Saniyeler içinde verilecek karar dönüşünü belirleyecek.`
          : `${c.name} dönüş koridorunda yaklaşan ayak sesleri duydu. Telsizdeki tek kısa tıkırtı senin emrini bekliyor.`,
        locationId: locId,
        charId: c.id,
        charName: c.name,
        choices,
      };
    }
  }

  // 3. Aktif cephe saldırısı veya 3 günde bir gece atmosferi taktik fırsatı (fişek / düşen ikmal)
  const activeOff = (before.offensives ?? []).find((o) => o.startDay <= before.day && o.endDay >= before.day);
  if (activeOff && before.day >= 2) {
    const lead = activeAfter[0]!;
    return {
      id: `nt_flare_${before.day}`,
      day: before.day,
      kind: 'frontlineFlare',
      triggerHour: 3,
      title: 'Ufukta İşaret Fişeği',
      subtitle: '03:00 · GECE NÖBETİ',
      description: 'Yakın mahallede topçu parlamalarının ardından göğe turuncu bir fişek yükseldi; sokakta sahipsiz bir kasa görünüyor.',
      locationId: 'home',
      charId: lead.id,
      charName: lead.name,
      choices: [
        {
          id: 'radio_scan',
          label: 'Telsiz Frekansını Tara',
          detail: 'Çatışma yönünü ve devriye açıklarını dinle; ekibe moral ve tecrübe kazandır.',
          costLabel: '−2 kWh Elektrik',
          costPower: 2,
          moraleAll: 7,
          xp: 8,
          resultTone: 'event',
          resultText: 'Taktik müdahale: Gece telsiz taraması cephe hareketlerini çözdü; sığınakta güven arttı.',
          visualCue: 'flare',
        },
        {
          id: 'quick_grab',
          label: 'Kapı Önünden Hızlıca Topla',
          detail: 'Kısa bir çıkışla yakındaki kasadan acil malzeme çek.',
          costLabel: '+4 Yorgunluk',
          fatigueCharId: lead.id,
          fatigueDelta: 4,
          rewardItems: { wood: 2, scrap: 1 },
          xp: 5,
          resultTone: 'good',
          resultText: `Taktik müdahale: ${lead.name} fişek söner sönmez dışarı fırlayıp 2 Odun ve 1 Hurda kurtardı.`,
          visualCue: 'floodlight',
        },
        {
          id: 'stay_dark',
          label: 'Karartmayı Bozma',
          detail: 'Hiçbir risk alma; enerjiyi koru ve nöbeti sessizce bitir.',
          costLabel: 'Risksiz',
          moraleAll: 2,
          xp: 3,
          resultTone: 'neutral',
          resultText: 'Taktik müdahale: Tam karartma uygulandı; gece vukuatsız şafağa bağlandı.',
          visualCue: 'retreat',
        },
      ],
    };
  }

  return null;
}

/** Seçilen gece taktik müdahalesini mevcut duruma uygular. */
export function applyNightTacticChoice(
  state: GameState,
  event: NightTacticEvent,
  choiceId: string,
): ActionResult {
  // Yalnız az önce biten gecenin müdahalesi, yalnız bir kez uygulanabilir.
  if (state.gameOver || state.reports[0]?.day !== event.day) {
    return { ok: false, error: 'Bu müdahalenin zamanı geçti.' };
  }
  if (state.resolvedTactics?.includes(event.id)) {
    return { ok: false, error: 'Bu müdahale zaten yapıldı.' };
  }
  const choice = event.choices.find((c) => c.id === choiceId);
  if (!choice) return { ok: false, error: 'Geçersiz taktik seçenek.' };

  const check = canAffordTacticChoice(state, choice);
  if (!check.ok) return { ok: false, error: check.reason ?? 'Kaynak yetersiz.' };

  const inv: Inventory = { ...state.inventory };
  if (choice.costItems) {
    for (const [id, qty] of Object.entries(choice.costItems) as [ItemId, number][]) {
      removeItem(inv, id, qty);
    }
  }
  if (choice.rewardItems) {
    for (const [id, qty] of Object.entries(choice.rewardItems) as [ItemId, number][]) {
      addItem(inv, id, qty);
    }
  }

  const powerStorage = Math.max(0, state.powerStorage - (choice.costPower ?? 0));

  const characters = state.characters.map((c) => {
    if (c.status !== 'active') return c;
    let health = c.health;
    let morale = c.morale;
    let fatigue = c.fatigue;
    let wound = c.wound;

    if (choice.healCharId === c.id && choice.healAmount) {
      health = clamp(health + choice.healAmount, 1, 100);
      if (choice.clearFreshWound && wound > 0) {
        wound = (wound - 1) as 0 | 1 | 2;
      }
    }
    if (choice.healAllGuards && c.orders.night.kind === 'guard') {
      health = clamp(health + choice.healAllGuards, 1, 100);
    }
    if (choice.fatigueCharId === c.id && choice.fatigueDelta) {
      fatigue = clamp(fatigue + choice.fatigueDelta);
    }
    if (choice.moraleAll) {
      morale = clamp(morale + choice.moraleAll);
    }

    return { ...c, health, morale, fatigue, wound };
  });

  const latestReport = state.reports[0];
  const reports = latestReport
    ? [
        {
          ...latestReport,
          entries: [
            { tone: choice.resultTone, text: choice.resultText },
            ...latestReport.entries,
          ],
        },
        ...state.reports.slice(1),
      ]
    : state.reports;

  return {
    ok: true,
    state: {
      ...state,
      inventory: inv,
      powerStorage,
      characters,
      moralRecord: state.moralRecord + (choice.moralDelta ?? 0),
      xp: state.xp + (choice.xp ?? 0),
      reports,
      resolvedTactics: [...(state.resolvedTactics ?? []).slice(-9), event.id],
    },
  };
}
