/**
 * Tarayıcı / PWA bildirim tercihleri ve sessiz saatler (23:00–08:00).
 * Harici push sunucusuna bağımlı kalmadan standart Web Notification + Service Worker API kullanır.
 */
import { activeCharacters, type GameState } from '@kusatma/rules';

export interface NotificationPrefs {
  enabled: boolean;
  nightResolved: boolean;
  raided: boolean;
  criticalCrew: boolean;
  turnClosing: boolean;
  quietHours: boolean;
}

const PREFS_KEY = 'kusatma/notify-prefs-v1';

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  enabled: false,
  nightResolved: true,
  raided: true,
  criticalCrew: true,
  turnClosing: true,
  quietHours: true,
};

export function loadNotificationPrefs(): NotificationPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_PREFS };
    return { ...DEFAULT_NOTIFICATION_PREFS, ...(JSON.parse(raw) as Partial<NotificationPrefs>) };
  } catch {
    return { ...DEFAULT_NOTIFICATION_PREFS };
  }
}

export function saveNotificationPrefs(prefs: NotificationPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // depolama kapalı
  }
}

/** Yerel saat 23:00–08:00 arasındaysa bildirim sessize alınır. */
export function isQuietHour(date = new Date()): boolean {
  const h = date.getHours();
  return h >= 23 || h < 8;
}

export async function requestNotificationAccess(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function sendGameNotification(title: string, body: string, tag: string, now = new Date()): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  const prefs = loadNotificationPrefs();
  if (!prefs.enabled || Notification.permission !== 'granted') return false;
  if (prefs.quietHours && isQuietHour(now)) return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, { body, tag });
        return true;
      }
    }
    new Notification(title, { body, tag });
    return true;
  } catch {
    return false;
  }
}

/** Gece çözüldüğünde arka plandaki sekmeye sabah özeti / baskın / kritik sağlık bildirimi gönderir. */
export function notifyNightOutcome(before: GameState, after: GameState): void {
  if (typeof document !== 'undefined' && !document.hidden) return;
  const prefs = loadNotificationPrefs();
  if (!prefs.enabled) return;

  const latestReport = after.reports[0];
  const wasRaided = Boolean(
    latestReport?.entries.some(
      (e) => e.tag === 'raid' && (e.itemKind === 'stolen' || e.tone === 'bad'),
    ),
  );
  const critical = activeCharacters(after).find(
    (c) => c.health <= 30 || c.hunger >= 80 || c.thirst >= 80 || c.illness >= 3,
  );

  if (wasRaided && prefs.raided) {
    void sendGameNotification(
      `KUŞATMA · ${after.day}. Gün Sabahı — Baskın!`,
      'Gece sığınağın saldırıya uğradı. Sabah raporunu ve hasarı kontrol et.',
      `kusatma-raid-${after.day}`,
    );
    return;
  }
  if (critical && prefs.criticalCrew) {
    void sendGameNotification(
      `KUŞATMA · ${critical.name} Kritik Durumda`,
      `${after.day}. güne girerken sığınakta acil müdahale bekleyen biri var.`,
      `kusatma-crit-${after.day}`,
    );
    return;
  }
  if (prefs.nightResolved && after.day !== before.day) {
    void sendGameNotification(
      `KUŞATMA · ${after.day}. Gün Sabah Raporu Hazır`,
      `${activeCharacters(after).length} kişi hayatta. Yeni günün emirlerini verebilirsin.`,
      `kusatma-morning-${after.day}`,
    );
  }
}
