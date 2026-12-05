# Kuşatma — prototip v0

This War of Mine tonunda, asenkron çok oyunculu bir hayatta kalma ve strateji oyununun ilk prototipi. Tasarım: [GDD.md](GDD.md).

v0 tek oyunculu ve sunucusuz çalışır. 24 saat beklemek yerine "Günü bitir" düğmesi turu çözer. Kayıt tarayıcının `localStorage`'ında tutulur.

## Çalıştırma

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # kural paketi testleri
npm run typecheck
npm run build      # apps/web/dist
```

## Yapı

- `packages/rules`: Oyun kuralları, içerik (eşya, tarif, bölge, arketip) ve tur çözücü. Saf TypeScript, tohumlu RNG ile tekrarlanabilir. v1'de sunucudaki tur çözücü de bu paketi kullanacak.
  - `resolveTurn(state)`: Bir günü çözer. Sıra: gündüz işleri → yemek/ilaç → pasif üretim → gece (keşif, nöbet, baskın) → kış → ihtiyaçlar → bölge yenilenmesi → seviye ve yeni gelen.
  - `applyAction(state, action)`: Oyuncu emirleri (görev, üretim kuyruğu, takas, bağış, yeni gelen).
- `apps/web`: React + Vite arayüzü.
