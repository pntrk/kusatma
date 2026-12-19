// İlk oyun rehberi: her ekranda bir kez çıkan kısa ipucu ve oyun içinden açılan "Nasıl oynanır".
import { useState } from 'react';

const KEY = 'kusatma-v2/tips';

function seen(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}
function markSeen(id: string) {
  const s = seen();
  s.add(id);
  try {
    localStorage.setItem(KEY, JSON.stringify([...s]));
  } catch {
    /* gizli sekme */
  }
}
export function resetTips() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* yok */
  }
}

export const TIPS = {
  morning: { title: 'Sabah', text: 'Her sabah gece olanları okursun. Bazen bir karar gelir: seçeneklerin bedeli yanında yazılı, şanslı olanlarda olasılık da. Kararların bazıları günler sonra geri döner.' },
  day: { title: 'Gündüz', text: 'Herkese tek bir iş ver. Eller hiçbir zaman yetmez: su taşıyan yapı yapamaz, yapı yapan dinlenemez. Yapılar kalıcı fayda sağlar; parça ve emek ister. Hazır olunca üstteki düğmeyle akşama geç.' },
  evening: { title: 'Akşam', text: 'En fazla iki kişi dışarı çıkabilir. Haritadan bir yer seç: riski ve nedenleri açıkça yazılı. Sessiz giriş daha güvenli, hızlı giriş daha çok taşır. Evde kalanlardan birini nöbete koyabilirsin. İlk gecelerde tehlikesi 1 olan yakın yerler (Yıkık apartman, İlkokul) iyi başlangıçtır.' },
  night: { title: 'Gece', text: 'Sonucu izle. Kimse çıkmasa da gece geçer: yiyecek, su ve kışın yakıt her gece tükenir.' },
} as const;

export function Tip({ id, show = true, float }: { id: keyof typeof TIPS; show?: boolean; float?: boolean }) {
  const [open, setOpen] = useState(() => show && !seen().has(id));
  if (!open) return null;
  const t = TIPS[id];
  return (
    <aside className={`v2-tip ${float ? 'is-float' : ''}`} role="note" onClick={(e) => e.stopPropagation()}>
      <span className="v2-eyebrow">İpucu · {t.title}</span>
      <p>{t.text}</p>
      <button
        className="v2-btn"
        onClick={(e) => {
          e.stopPropagation();
          markSeen(id);
          setOpen(false);
        }}
      >
        Anladım
      </button>
    </aside>
  );
}

export function HowTo() {
  return (
    <ol className="v2-howto">
      <li><b>Amaç:</b> otuzuncu güne, ateşkese kadar bodrumdakileri hayatta tut.</li>
      <li><b>Sabah</b> gece ne olduğunu öğren, gelen olaya ya da ev kuralına karar ver.</li>
      <li><b>Gündüz</b> herkese tek bir iş ver, tayını ayarla, yapı kur, komşularla takas yap.</li>
      <li><b>Akşam</b> kimin, nereye, nasıl çıkacağını seç. Olasılıklar ve nedenleri yazılı.</li>
      <li><b>Gece</b> sonucu izle. Kaybedilen kaynak değil, insandır.</li>
      <li><b>Kış</b> 11. günde gelir ve 22. güne kadar sürer: soba ve yakıt olmadan soğuk öldürür.</li>
      <li><b>Güçler:</b> askerler, çete ve mahalleli yaptıklarını hatırlar. Gürültü yaptığın mahalleye baskın gelir.</li>
    </ol>
  );
}

export function HelpButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="v2-help-btn" title="Nasıl oynanır" aria-label="Nasıl oynanır" onClick={() => setOpen(true)}>
        ?
      </button>
      {open && (
        <div className="v2-modal" role="dialog" aria-modal="true" aria-label="Nasıl oynanır" onClick={() => setOpen(false)}>
          <div className="v2-modal-box" onClick={(e) => e.stopPropagation()}>
            <h2>Nasıl oynanır</h2>
            <HowTo />
            <div className="v2-modal-actions">
              <button className="v2-btn" onClick={() => { resetTips(); setOpen(false); }}>İpuçlarını yeniden göster</button>
              <button className="v2-btn is-primary" onClick={() => setOpen(false)}>Kapat</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
