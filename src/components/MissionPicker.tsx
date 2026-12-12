import { MISSION_HINTS, MISSION_LABELS, type NightMission, type ReportEntry } from '@kusatma/rules';
import { Segmented } from './ui';

export const MISSION_ICONS: Record<NightMission, string> = {
  search: '🎒',
  scout: '👁',
  support: '⚔',
  patrol: '🚩',
};

/** Rapor satırlarındaki gece olayı işaretleri. */
export const ENTRY_TAG_ICONS: Record<NonNullable<ReportEntry['tag']>, string> = {
  road: '🛣',
  trail: '👣',
  scout: '👁',
  support: '⚔',
  blueprint: '📜',
  raid: '🗡',
  defense: '🛡',
  snow: '❄',
  city: '🏙',
  absent: '⌛',
};

export function EntryTag({ tag }: { tag?: ReportEntry['tag'] }) {
  if (!tag) return null;
  return (
    <span className="entry-tag" aria-hidden="true">
      {ENTRY_TAG_ICONS[tag]}
    </span>
  );
}

/** Gece görevinin türünü seçer: Ara / Devriye / Gözetle / Cepheye destek. */
export function MissionPicker({
  value,
  onChange,
  supportEnabled,
  scoutEnabled = true,
  searchEnabled = true,
  patrolEnabled = true,
  hint = true,
}: {
  value: NightMission;
  onChange: (m: NightMission) => void;
  supportEnabled: boolean;
  scoutEnabled?: boolean;
  searchEnabled?: boolean;
  patrolEnabled?: boolean;
  hint?: boolean;
}) {
  return (
    <div className="mission-picker">
      <Segmented<NightMission>
        value={value}
        options={[
          { value: 'search', label: `${MISSION_ICONS.search} ${MISSION_LABELS.search}`, disabled: !searchEnabled, title: MISSION_HINTS.search },
          { value: 'patrol', label: `${MISSION_ICONS.patrol} ${MISSION_LABELS.patrol}`, disabled: !patrolEnabled, title: MISSION_HINTS.patrol },
          { value: 'scout', label: `${MISSION_ICONS.scout} ${MISSION_LABELS.scout}`, disabled: !scoutEnabled, title: MISSION_HINTS.scout },
          {
            value: 'support',
            label: `${MISSION_ICONS.support} ${MISSION_LABELS.support}`,
            disabled: !supportEnabled,
            title: supportEnabled ? MISSION_HINTS.support : 'Yalnızca saldırı altındaki ya da saldırı hazırlığı olan mahallelere gönderilebilir.',
          },
        ]}
        onChange={onChange}
      />
      {hint && <p className="mission-hint small muted">{MISSION_HINTS[value]}</p>}
    </div>
  );
}
