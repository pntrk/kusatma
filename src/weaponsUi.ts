import { ARMORS, ITEMS, WEAPONS, WEAPON_IDS, count, type GameState, type WeaponChoice } from '@kusatma/rules';

/** Segmented/select için silah seçenekleri: elde olanlar ve cephane durumu. */
export function weaponOptions(state: GameState, opts: { onlyOwned?: boolean } = {}) {
  const list = [...WEAPON_IDS].reverse();
  return [
    { value: 'none' as WeaponChoice, label: 'Silahsız', disabled: false },
    ...list
      .filter((w) => !opts.onlyOwned || count(state.inventory, w) > 0)
      .map((w) => {
        const ammo = WEAPONS[w].ammo;
        const ammoText = ammo ? ` · ${count(state.inventory, ammo)} ${ITEMS[ammo].name.toLowerCase()}` : '';
        return {
          value: w as WeaponChoice,
          label: `${WEAPONS[w].name} (${count(state.inventory, w)}${ammoText})`,
          disabled: count(state.inventory, w) === 0,
        };
      }),
  ];
}

/** Silahın kısa özelliği (ipucu metni). */
export function weaponHint(w: WeaponChoice): string {
  if (w === 'none') return 'Silahsız';
  const s = WEAPONS[w];
  const parts = [`+${s.power} güç`];
  if (s.ammo) parts.push(`${ITEMS[s.ammo].name} ister`);
  if (s.homeMult > 1) parts.push(`evde ×${s.homeMult}`);
  parts.push(s.noise === 0 ? 'sessiz' : s.noise >= 2 ? 'çok gürültülü' : 'gürültülü');
  return `${s.name}: ${parts.join(', ')}`;
}

export const ARMOR_IDS = Object.keys(ARMORS) as (keyof typeof ARMORS)[];
