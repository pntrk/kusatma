const KEYS: [string, string][] = [
  ['1 · 2 · 3 · 4', 'Komuta · Sığınak · Şehir · Atölye'],
  ['P', 'Önerilen planı uygula'],
  ['N', 'Geceyi başlat'],
  ['U  ya da  Ctrl+Z', 'Son işlemi geri al'],
  ['G', 'Günlüğü aç / kapat'],
  ['E', 'Envanteri aç / kapat'],
  ['Esc', 'Açık pencereyi kapat, geceyi atla'],
  ['?', 'Bu listeyi aç / kapat'],
];

export function ShortcutHelp({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Klavye kısayolları" onClick={onClose}>
      <div className="modal shortcuts" onClick={(e) => e.stopPropagation()}>
        <h2>Kısayollar</h2>
        <dl className="shortcut-list">
          {KEYS.map(([k, v], i) => (
            <div key={k} style={{ ['--i' as string]: i }}>
              <dt>
                {k.split('  ya da  ').map((part, j) => (
                  <span key={part}>
                    {j > 0 && <em> ya da </em>}
                    <kbd>{part}</kbd>
                  </span>
                ))}
              </dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <button type="button" className="primary" onClick={onClose} autoFocus>
          Tamam
        </button>
      </div>
    </div>
  );
}
