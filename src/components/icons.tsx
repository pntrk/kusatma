import type { ItemCategory, ItemId, StructureId } from '@kusatma/rules';
import type { SVGProps } from 'react';

interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

function BaseSvg({ size = 18, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function ItemIcon({ item, size = 16, className }: { item: ItemId; size?: number; className?: string }) {
  switch (item) {
    case 'wood':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M4 15l12-8 4 3-12 8-4-3z" />
          <path d="M7 17l11-7" />
          <circle cx="5.5" cy="15.5" r="1.5" />
        </BaseSvg>
      );
    case 'scrap':
      return (
        <BaseSvg size={size} className={className}>
          <polygon points="4 17 9 6 15 9 20 7 17 18 9 16 4 17" />
          <line x1="9" y1="6" x2="9" y2="16" />
        </BaseSvg>
      );
    case 'parts':
    case 'weaponParts':
    case 'lockpick':
      return (
        <BaseSvg size={size} className={className}>
          <circle cx="12" cy="12" r="3.5" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
        </BaseSvg>
      );
    case 'electronics':
    case 'flashlight':
      return (
        <BaseSvg size={size} className={className}>
          <rect x="6" y="6" width="12" height="12" rx="2" />
          <rect x="9.5" y="9.5" width="5" height="5" />
          <path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" />
        </BaseSvg>
      );
    case 'cloth':
    case 'armorVest':
    case 'motoJacket':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M5 7c3-2 5 2 8 0s4-2 6 0v10c-2 2-3-2-6 0s-5 2-8 0V7z" />
          <path d="M8 11h8" strokeDasharray="2 2" />
        </BaseSvg>
      );
    case 'chemicals':
    case 'fuel':
    case 'insulin':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M9 3h6M10 3v5l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3" />
          <path d="M7.5 15h9" />
        </BaseSvg>
      );
    case 'dirtyWater':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M12 3c-4 5-6 8.5-6 12a6 6 0 0 0 12 0c0-3.5-2-7-6-12z" />
          <path d="M9 15c1.5 1 4.5-1 6 0" />
        </BaseSvg>
      );
    case 'cleanWater':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M12 3c-4 5-6 8.5-6 12a6 6 0 0 0 12 0c0-3.5-2-7-6-12z" />
          <path d="M9.5 14a2.5 2.5 0 0 0 2.5 2.5" />
        </BaseSvg>
      );
    case 'canned':
      return (
        <BaseSvg size={size} className={className}>
          <ellipse cx="12" cy="6" rx="6" ry="2.5" />
          <path d="M6 6v12c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V6" />
          <path d="M6 12c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5" />
        </BaseSvg>
      );
    case 'rawFood':
    case 'vegetables':
    case 'seeds':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M17 5c-4 0-9 3-11 9 2 2 5 5 7 5 6-2 9-7 9-11-1-2-3-3-5-3z" />
          <path d="M16 4l4-2M14 9l-5 5" />
        </BaseSvg>
      );
    case 'meal':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M4 13h16a8 8 0 0 1-16 0z" />
          <path d="M9 5c0 1.5 1 2 1 3.5M13 4c0 1.5 1 2 1 3.5M17 5c0 1.5 1 2 1 3.5" />
        </BaseSvg>
      );
    case 'bandage':
      return (
        <BaseSvg size={size} className={className}>
          <rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-35 12 12)" />
          <circle cx="11" cy="12" r="0.8" fill="currentColor" />
          <circle cx="13" cy="12" r="0.8" fill="currentColor" />
        </BaseSvg>
      );
    case 'meds':
    case 'antibiotics':
    case 'painkillers':
      return (
        <BaseSvg size={size} className={className}>
          <rect x="7" y="6" width="10" height="15" rx="2" />
          <path d="M9 3h6v3H9zM12 10.5v6M9 13.5h6" />
        </BaseSvg>
      );
    case 'cigarettes':
      return (
        <BaseSvg size={size} className={className}>
          <rect x="3" y="14" width="14" height="3.5" rx="0.8" />
          <line x1="7" y1="14" x2="7" y2="17.5" />
          <path d="M19 14c1-1.5-1-3 0-4.5M21 15c1-2-1-4 0-6" />
        </BaseSvg>
      );
    case 'coffee':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M5 9h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9z" />
          <path d="M16 10h2a2 2 0 0 1 0 4h-2" />
          <path d="M8 4c0 1.5 1 2 1 3M12 4c0 1.5 1 2 1 3" />
        </BaseSvg>
      );
    case 'battery':
    case 'powerbank':
      return (
        <BaseSvg size={size} className={className}>
          <rect x="6" y="5" width="12" height="16" rx="2" />
          <path d="M10 2h4v3h-4z" />
          <path d="M13 9l-2.5 4h3L11 17" />
        </BaseSvg>
      );
    case 'knife':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M19 4l-9 9 3 3c4-3 6-7 6-12z" />
          <path d="M10 13l-5 5 2 2 5-5" />
        </BaseSvg>
      );
    case 'pistol':
    case 'rifle':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M3 8h16v4h-8l-2 7H5l1.5-7H3V8z" />
          <path d="M11 12h3v2.5h-3" />
        </BaseSvg>
      );
    case 'ammo':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M7 10c0-3 1.5-6 2.5-6S12 7 12 10v10H7V10z" />
          <path d="M13 12c0-2.5 1.2-5 2-5s2 2.5 2 5v8h-4v-8z" />
          <line x1="7" y1="17" x2="12" y2="17" />
        </BaseSvg>
      );
    case 'crowbar':
    case 'shovel':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M6 19L17 8a3 3 0 0 1 4 3l-1.5 1.5" />
          <path d="M6 19l-2 1 1-3" />
        </BaseSvg>
      );
  }
}

export function StructureIcon({ id, size = 18, className }: { id: StructureId; size?: number; className?: string }) {
  switch (id) {
    case 'workbench':
    case 'radio':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M3 11h18M5 11v9M19 11v9M5 15h14" />
          <path d="M9 11V7l4-2 2 2-3 4" />
        </BaseSvg>
      );
    case 'stove':
      return (
        <BaseSvg size={size} className={className}>
          <rect x="5" y="11" width="14" height="9" rx="1.5" />
          <path d="M8 11V8h8v3M7 8h10" />
          <path d="M12 14c-1.2 1.5-1 3.5 0 4 1-.5 1.2-2.5 0-4z" />
        </BaseSvg>
      );
    case 'bed':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M3 9v10M21 13v6M3 15h18" />
          <path d="M6 15v-3a2 2 0 0 1 2-2h3v5M11 11h7a3 3 0 0 1 3 3v1" />
        </BaseSvg>
      );
    case 'sofa':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3" />
          <path d="M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z" />
          <path d="M5 17v2M19 17v2" />
        </BaseSvg>
      );
    case 'tableChairs':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M7 10h10M9 10v9M15 10v9" />
          <path d="M3 6v13M3 14h3v5M21 6v13M21 14h-3v5" />
        </BaseSvg>
      );
    case 'waterFilter':
    case 'solarPanel':
      return (
        <BaseSvg size={size} className={className}>
          <polygon points="5 4 19 4 14 11 14 16 10 16 10 11 5 4" />
          <path d="M12 18.5c-1.2 1.5-1.5 2.2-1.5 3a1.5 1.5 0 0 0 3 0c0-.8-.3-1.5-1.5-3z" />
        </BaseSvg>
      );
    case 'rainCollector':
    case 'garden':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M7 4l-2 4M12 3l-2 4M17 4l-2 4" />
          <path d="M5 10h14l-1.5 10h-11L5 10z" />
          <path d="M6 15h12" />
        </BaseSvg>
      );
    case 'heater':
    case 'generator':
      return (
        <BaseSvg size={size} className={className}>
          <rect x="6" y="8" width="12" height="12" rx="2" />
          <path d="M12 2v6M8 20l-1 2M16 20l1 2" />
          <path d="M12 12c-1.8 2-1.5 4.5 0 5.5 1.5-1 1.8-3.5 0-5.5z" />
        </BaseSvg>
      );
    case 'barricade':
    case 'trapAlarm':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M3 7h18v3H3zM3 14h18v3H3z" />
          <path d="M7 4l10 16M17 4L7 20" />
        </BaseSvg>
      );
  }
}

export function CategoryIcon({ category, size = 16 }: { category: ItemCategory; size?: number }) {
  switch (category) {
    case 'raw':
      return <ItemIcon item="scrap" size={size} />;
    case 'food':
      return <ItemIcon item="canned" size={size} />;
    case 'medical':
      return <ItemIcon item="meds" size={size} />;
    case 'luxury':
      return <ItemIcon item="coffee" size={size} />;
    case 'tool':
      return <ItemIcon item="crowbar" size={size} />;
    case 'weapon':
      return <ItemIcon item="pistol" size={size} />;
  }
}

export function StatIcon({
  kind,
  size = 15,
  className,
}: {
  kind:
    | 'hunger'
    | 'thirst'
    | 'fatigue'
    | 'health'
    | 'morale'
    | 'carry'
    | 'combat'
    | 'defense'
    | 'winter'
    | 'warm'
    | 'day'
    | 'night'
    | 'radio'
    | 'power';
  size?: number;
  className?: string;
}) {
  switch (kind) {
    case 'hunger':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M4 12h16a8 8 0 0 1-16 0z" />
          <path d="M9 8l2-4M15 8l-1-4" />
        </BaseSvg>
      );
    case 'thirst':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M12 3.5c-3 4-5.5 7.2-5.5 10.2a5.5 5.5 0 0 0 11 0c0-3-2.5-6.2-5.5-10.2z" />
          <path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" />
        </BaseSvg>
      );
    case 'fatigue':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M18 14.5A7.5 7.5 0 0 1 9.5 6a7.5 7.5 0 1 0 8.5 8.5z" />
        </BaseSvg>
      );
    case 'health':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
        </BaseSvg>
      );
    case 'morale':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M12 3c-2.5 3.5-5 6.5-5 10a5 5 0 0 0 10 0c0-3.5-2.5-6.5-5-10z" />
        </BaseSvg>
      );
    case 'carry':
      return (
        <BaseSvg size={size} className={className}>
          <rect x="6" y="7" width="12" height="13" rx="3" />
          <path d="M9 7V5a3 3 0 0 1 6 0v2M6 12h12" />
        </BaseSvg>
      );
    case 'combat':
      return (
        <BaseSvg size={size} className={className}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
        </BaseSvg>
      );
    case 'defense':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M12 3l8 3.5v5.5c0 5-3.5 8-8 9.5-4.5-1.5-8-4.5-8-9.5V6.5L12 3z" />
        </BaseSvg>
      );
    case 'winter':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M12 2v20M4.9 6l14.2 12M19.1 6L4.9 18" />
        </BaseSvg>
      );
    case 'warm':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M12 3c-3 4-5 7-5 11a5 5 0 0 0 10 0c0-4-2-7-5-11z" />
          <path d="M12 12c-1 1.5-1.5 2.5-1.5 3.5a1.5 1.5 0 0 0 3 0c0-1-.5-2-1.5-3.5z" />
        </BaseSvg>
      );
    case 'day':
      return (
        <BaseSvg size={size} className={className}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" />
        </BaseSvg>
      );
    case 'night':
      return (
        <BaseSvg size={size} className={className}>
          <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" />
          <path d="M17 5l.5 1.5L19 7l-1.5.5L17 9l-.5-1.5L15 7l1.5-.5L17 5z" />
        </BaseSvg>
      );
    case 'radio':
      return (
        <BaseSvg size={size} className={className}>
          <rect x="3" y="8" width="18" height="12" rx="2" />
          <path d="M7 8l10-5M8 14h4M8 17h2" />
          <circle cx="16.5" cy="14.5" r="2.2" />
        </BaseSvg>
      );
    case 'power':
      return (
        <BaseSvg size={size} className={className}>
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </BaseSvg>
      );
  }
}
