/**
 * Şehrin kalıcı kaydı: tek bir JSON dosyası, önce geçici dosyaya yazılıp yerine taşınır (yarım
 * kalan yazım eski kaydı bozmaz). Birkaç oyunculuk kapalı deneme için yeterli; oyuncu sayısı
 * büyüdüğünde aynı arayüzle bir veritabanına geçilebilir.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import path from 'path';
import type { WorldData } from './world';

export interface WorldStore {
  load(): WorldData | null;
  save(data: WorldData): void;
}

export function fileStore(file: string): WorldStore {
  return {
    load() {
      try {
        const data = JSON.parse(readFileSync(file, 'utf8')) as WorldData;
        return data.version === 1 ? data : null;
      } catch {
        return null;
      }
    },
    save(data) {
      mkdirSync(path.dirname(file), { recursive: true });
      const tmp = `${file}.tmp`;
      // Geri alma yığını kaydedilmez (yeniden başlayınca gün içi geri alma sıfırlanır).
      const json = JSON.stringify(data, (k, v) => (k === 'undo' ? [] : v));
      writeFileSync(tmp, json);
      renameSync(tmp, file);
    },
  };
}

export function memoryStore(): WorldStore & { saved: WorldData | null } {
  return {
    saved: null,
    load() {
      return this.saved ? (JSON.parse(JSON.stringify(this.saved)) as WorldData) : null;
    },
    save(data) {
      this.saved = JSON.parse(JSON.stringify(data, (k, v) => (k === 'undo' ? [] : v))) as WorldData;
    },
  };
}

/** Değişiklikleri kısa bir gecikmeyle toplu kaydeder. */
export function debouncedSaver(store: WorldStore, get: () => WorldData, delayMs = 400): { schedule: () => void; flush: () => void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    store.save(get());
  };
  return {
    schedule() {
      if (timer) return;
      timer = setTimeout(flush, delayMs);
    },
    flush,
  };
}
