// Canlı keşifte tıklanabilir nesnelerin çizimleri: oda türüne göre dolap/sandık ve kapılar.

type ContainerKind = 'box' | 'drawers' | 'cabinet' | 'safe' | 'chest';

const KIND_BY_ROOM: Record<string, ContainerKind> = {
  entry: 'box',
  hall: 'drawers',
  storage: 'cabinet',
  locked: 'safe',
  upper: 'chest',
};

export function ContainerSprite({ roomId, searched, searching }: { roomId: string; searched: boolean; searching: boolean }) {
  const kind = KIND_BY_ROOM[roomId] ?? 'drawers';
  return (
    <svg
      className={`raid-sprite raid-container kind-${kind} ${searched ? 'is-open' : ''} ${searching ? 'is-searching' : ''}`}
      viewBox="0 0 80 80"
      aria-hidden="true"
    >
      <ellipse cx="40" cy="78" rx="34" ry="3" fill="rgba(0,0,0,0.45)" />
      {kind === 'box' && (
        <g>
          <rect x="12" y="40" width="56" height="38" fill="#7a5f3c" stroke="#9a7a50" strokeWidth="2" />
          <line x1="40" y1="40" x2="40" y2="78" stroke="#c2a26e" strokeWidth="3" opacity="0.6" />
          {searched ? (
            <>
              <path d="M12 40 l-8 -14 l30 4 z" fill="#8b6c45" stroke="#9a7a50" strokeWidth="2" />
              <path d="M68 40 l8 -14 l-30 4 z" fill="#8b6c45" stroke="#9a7a50" strokeWidth="2" />
              <rect x="16" y="42" width="48" height="6" fill="#2a2016" />
            </>
          ) : (
            <rect x="10" y="36" width="60" height="7" fill="#8b6c45" stroke="#9a7a50" strokeWidth="2" />
          )}
        </g>
      )}
      {kind === 'drawers' && (
        <g>
          <rect x="10" y="22" width="60" height="56" fill="#4e3624" stroke="#6e4d34" strokeWidth="2" />
          <rect x="6" y="18" width="68" height="6" fill="#5e432e" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={searched && i === 1 ? 'translate(10 0)' : searched && i === 0 ? 'translate(5 0)' : undefined}>
              <rect x="14" y={28 + i * 16} width="52" height="13" fill="#5a3f2a" stroke="#7a573b" strokeWidth="1.5" />
              <rect x="36" y={33 + i * 16} width="8" height="3" fill="#b8955a" />
            </g>
          ))}
          {searched && <rect x="66" y="45" width="10" height="13" fill="#1c140d" />}
        </g>
      )}
      {kind === 'cabinet' && (
        <g>
          <rect x="14" y="8" width="52" height="70" fill="#4e565c" stroke="#7b858c" strokeWidth="2" />
          <line x1="40" y1="8" x2="40" y2="78" stroke="#363c41" strokeWidth="2" />
          {searched ? (
            <>
              <rect x="40" y="10" width="24" height="66" fill="#161a1d" />
              <path d="M66 8 l12 4 v62 l-12 4 z" fill="#5e676e" stroke="#7b858c" strokeWidth="1.5" />
              <line x1="42" y1="32" x2="64" y2="32" stroke="#3a4247" strokeWidth="2" />
              <line x1="42" y1="54" x2="64" y2="54" stroke="#3a4247" strokeWidth="2" />
            </>
          ) : (
            <rect x="44" y="38" width="3" height="10" fill="#b9c1c6" />
          )}
          <rect x="35" y="38" width="3" height="10" fill="#b9c1c6" />
          {[0, 1, 2].map((i) => (
            <line key={i} x1="20" y1={16 + i * 4} x2="34" y2={16 + i * 4} stroke="#363c41" strokeWidth="1.5" />
          ))}
        </g>
      )}
      {kind === 'safe' && (
        <g>
          <rect x="12" y="20" width="56" height="58" rx="3" fill="#3b4247" stroke="#6f7a82" strokeWidth="2.5" />
          {searched ? (
            <>
              <rect x="16" y="24" width="40" height="50" fill="#121517" />
              <path d="M56 24 l18 -6 v62 l-18 -6 z" fill="#4a5359" stroke="#6f7a82" strokeWidth="2" />
            </>
          ) : (
            <>
              <circle cx="40" cy="46" r="10" fill="#2b3135" stroke="#9aa5ad" strokeWidth="2" />
              <line x1="40" y1="46" x2="46" y2="40" stroke="#d1d8dc" strokeWidth="2" />
              <rect x="55" y="40" width="6" height="14" rx="2" fill="#9aa5ad" />
            </>
          )}
        </g>
      )}
      {kind === 'chest' && (
        <g>
          <rect x="10" y="44" width="60" height="34" fill="#5a3b24" stroke="#7c5636" strokeWidth="2" />
          <rect x="10" y="56" width="60" height="4" fill="#3a2616" />
          {searched ? (
            <path d="M10 44 l4 -26 h52 l4 26 z" fill="#4a301d" stroke="#7c5636" strokeWidth="2" />
          ) : (
            <path d="M10 44 q30 -18 60 0 z" fill="#6a4529" stroke="#7c5636" strokeWidth="2" />
          )}
          <rect x="36" y="48" width="8" height="10" fill="#c09a52" />
        </g>
      )}
      {!searched && <circle className="raid-glint" cx="58" cy="30" r="3" fill="#ffe0a6" />}
    </svg>
  );
}

export function DoorSprite({ blocked, obstacle, hatch }: { blocked: boolean; obstacle?: string; hatch?: boolean }) {
  if (hatch) {
    return (
      <svg className={`raid-sprite raid-hatch ${blocked ? 'is-blocked' : ''}`} viewBox="0 0 80 20" aria-hidden="true">
        <rect x="2" y="4" width="76" height="12" fill={blocked ? '#3a2d22' : '#120f0c'} stroke="#6b5640" strokeWidth="2" />
        {blocked && obstacle === 'rubble' && (
          <path d="M4 4 l10 -4 l8 3 l12 -3 l10 4 l14 -4 l10 3 l8 1 z" fill="#5a5048" />
        )}
        {blocked && obstacle === 'locked' && <rect x="34" y="6" width="12" height="9" rx="2" fill="#b8955a" />}
      </svg>
    );
  }
  return (
    <svg className={`raid-sprite raid-door ${blocked ? 'is-blocked' : 'is-open'}`} viewBox="0 0 50 110" aria-hidden="true">
      <rect x="4" y="2" width="42" height="108" fill="#16120f" stroke="#5a4632" strokeWidth="4" />
      {blocked ? (
        <>
          <rect x="8" y="6" width="34" height="104" fill="#5a412c" stroke="#7a5a3e" strokeWidth="1.5" />
          <rect x="12" y="12" width="26" height="36" fill="none" stroke="#6e5038" strokeWidth="1.5" />
          <rect x="12" y="56" width="26" height="44" fill="none" stroke="#6e5038" strokeWidth="1.5" />
          <circle cx="36" cy="58" r="2.5" fill="#c09a52" />
          {obstacle === 'locked' && (
            <g>
              <path d="M8 50 L42 66 M8 66 L42 50" stroke="#8e969c" strokeWidth="2.5" />
              <rect x="19" y="54" width="12" height="11" rx="2" fill="#b8955a" />
              <path d="M21 54 v-4 a4 4 0 0 1 8 0 v4" stroke="#b8955a" strokeWidth="2" fill="none" />
            </g>
          )}
          {obstacle === 'rubble' && (
            <path d="M-2 110 l6 -22 l10 6 l6 -18 l12 10 l8 -8 l10 14 l6 18 z" fill="#5a5048" stroke="#776b60" strokeWidth="1.5" />
          )}
        </>
      ) : (
        <path d="M8 6 L20 10 L20 108 L8 110 Z" fill="#5a412c" stroke="#7a5a3e" strokeWidth="1.5" />
      )}
    </svg>
  );
}
