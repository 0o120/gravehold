import { FOOTPRINT } from './map'
export type Kind =
  | 'knell'
  | 'crypt'
  | 'fence'
  | 'ballista'
  | 'wisp'
  | 'mortar'
  | 'guard'
  | 'cantor'
  | 'vault'
  | 'knight'
  | 'archer'
  | 'captain'
  | 'priest'
  | 'marshal'
  | 'frost'
  | 'beacon'
  | 'well'
  | 'ranger'
  | 'warden'
  | 'hound'
  | 'bulwark'
  | 'herald'
  | 'pyre'
  | 'organ'
  | 'lens'
  | 'roost'
  | 'reaper'
  | 'hexer'
  | 'rider'
  | 'gatehouse'
  | 'outpost'
  | 'barracks'
  | 'siege'
  | 'mender'
  | 'inquisitor'
  | 'colossus'
  | 'acolyte'
  | 'sapper'
export type Definition = {
  name: string
  cost: number
  echo: number
  size: number
  range: number
  hp: number
  damage: number
  speed: number
  cooldown: number
  windup: number
  build: number
  description: string
  upgrade: string
  attack:
    | 'none'
    | 'cut'
    | 'spear'
    | 'bolt'
    | 'arc'
    | 'lob'
    | 'shield'
    | 'arrow'
    | 'charge'
    | 'sun'
    | 'banner'
    | 'frost'
    | 'aura'
    | 'mend'
    | 'hunt'
    | 'crush'
    | 'burn'
    | 'peal'
    | 'focus'
    | 'raven'
    | 'execute'
    | 'hex'
    | 'chargeLance'
    | 'quake'
    | 'judgment'
    | 'revive'
    | 'demolish'
  elite: boolean
}
function def(name: string, hp: number, values: Partial<Definition>): Definition {
  return {
    name,
    hp,
    cost: 0,
    echo: 0,
    size: 1,
    range: 0,
    damage: 0,
    speed: 0,
    cooldown: 0,
    windup: 0,
    build: 0,
    description: '',
    upgrade: '',
    attack: 'none',
    elite: false,
    ...values,
  }
}
export const DEFS: Record<Kind, Definition> = {
  knell: def('Knell', 285, {
    speed: 8,
    range: 2.4,
    damage: 30,
    cooldown: 16,
    windup: 5,
    attack: 'cut',
    description: 'Builds and sweeps nearby foes.',
    upgrade: 'Stronger key and cloak',
  }),
  crypt: def('Heart Crypt', 1800, {
    size: FOOTPRINT.crypt,
    description: 'Protect the Heart. +2 Bone per second.',
    upgrade: 'Fortify and double the stipend',
  }),
  fence: def('Bone Fence', 265, {
    size: FOOTPRINT.fence,
    cost: 8,
    build: 6,
    description: 'Funnel the living. Keep routes open.',
    upgrade: 'Double durability',
  }),
  ballista: def('Rib Ballista', 340, {
    size: FOOTPRINT.tower,
    cost: 64,
    build: 34,
    range: 9.5,
    damage: 42,
    cooldown: 32,
    windup: 7,
    attack: 'bolt',
    description: 'Pierces up to four enemies in a line.',
    upgrade: 'Heavy bolts and longer reach',
  }),
  wisp: def('Wisp Lantern', 260, {
    size: FOOTPRINT.tower,
    cost: 80,
    build: 32,
    range: 7.5,
    damage: 23,
    cooldown: 22,
    windup: 6,
    attack: 'arc',
    description: 'Lightning leaps between three enemies.',
    upgrade: 'Stronger arc with five targets',
  }),
  mortar: def('Ossuary Mortar', 315, {
    size: FOOTPRINT.tower,
    cost: 110,
    build: 42,
    range: 13,
    damage: 73,
    cooldown: 59,
    windup: 11,
    attack: 'lob',
    description: 'Lobs a skull at groups. Slow to land.',
    upgrade: 'Greater damage and blast radius',
  }),
  guard: def('Risen Guard', 330, {
    cost: 32,
    echo: 1,
    build: 15,
    speed: 5.5,
    range: 2,
    damage: 26,
    cooldown: 21,
    windup: 6,
    attack: 'spear',
    description: 'A mobile spearman who staggers foes.',
    upgrade: 'Longer spear and reinforced shield',
  }),
  cantor: def('Grave Cantor', 220, {
    cost: 54,
    build: 18,
    speed: 5.25,
    range: 7,
    damage: 48,
    cooldown: 45,
    windup: 9,
    attack: 'shield',
    description: 'Weaves shields on nearby allies.',
    upgrade: 'Greater shield and reach',
  }),
  vault: def('Tithe Vault', 400, {
    size: FOOTPRINT.vault,
    cost: 94,
    build: 36,
    description: '+1 Bone each second. Double at outposts.',
    upgrade: 'Double income',
  }),
  frost: def('Frost Spire', 250, {
    size: FOOTPRINT.tower,
    cost: 85,
    build: 32,
    range: 8,
    damage: 16,
    cooldown: 34,
    windup: 9,
    attack: 'frost',
    description: 'Slows foes in a 2.6-tile burst by 35% for 2s. Elites resist half.',
    upgrade: '45% slow and a wider burst',
  }),
  beacon: def('Vigil Beacon', 320, {
    size: FOOTPRINT.tower,
    cost: 115,
    build: 38,
    range: 6,
    damage: 18,
    cooldown: 10,
    attack: 'aura',
    description: 'Nearby allies hit 18% harder. Only the strongest beacon applies.',
    upgrade: 'Raise the damage aura to 25%',
  }),
  well: def('Spirit Well', 360, {
    size: FOOTPRINT.tower,
    cost: 100,
    build: 36,
    range: 6.5,
    damage: 26,
    cooldown: 40,
    attack: 'mend',
    description: 'Restores up to 26 health to three wounded allies every 2s.',
    upgrade: 'Heal four allies per pulse',
  }),
  ranger: def('Shade Ranger', 195, {
    cost: 56,
    echo: 1,
    build: 18,
    speed: 6.2,
    range: 8.5,
    damage: 32,
    cooldown: 23,
    windup: 7,
    attack: 'hunt',
    description: 'Homing spirit arrows. Prioritizes elites in range.',
    upgrade: 'Heavier arrows and longer reach',
  }),
  warden: def('Grave Warden', 490, {
    cost: 74,
    echo: 1,
    build: 24,
    speed: 4.6,
    range: 2.3,
    damage: 39,
    cooldown: 32,
    windup: 9,
    attack: 'crush',
    description: 'A heavy maul strikes every enemy in reach.',
    upgrade: 'Larger shockwave and more damage',
  }),
  pyre: def('Cinder Pyre', 295, {
    size: FOOTPRINT.tower,
    cost: 88,
    build: 36,
    range: 8.2,
    damage: 22,
    cooldown: 37,
    windup: 9,
    attack: 'burn',
    description: 'Ignites a group. Fire deals 9 more damage each second for 3s.',
    upgrade: 'Stronger burn and longer reach',
  }),
  organ: def('Dirge Organ', 370, {
    size: FOOTPRINT.tower,
    cost: 104,
    build: 41,
    range: 5.25,
    damage: 24,
    cooldown: 43,
    windup: 13,
    attack: 'peal',
    description: 'A sound wave strikes every enemy in reach. Double damage to diverted foes.',
    upgrade: 'A wider, stronger peal',
  }),
  lens: def('Soul Lens', 230, {
    size: FOOTPRINT.tower,
    cost: 128,
    build: 42,
    range: 10,
    damage: 17,
    cooldown: 13,
    windup: 4,
    attack: 'focus',
    description: 'Tracks one enemy. Each repeat hit adds 35% power up to four times.',
    upgrade: 'Brighter beam and longer reach',
  }),
  roost: def('Raven Roost', 270, {
    size: FOOTPRINT.tower,
    cost: 96,
    build: 35,
    range: 10.5,
    damage: 32,
    cooldown: 39,
    windup: 8,
    attack: 'raven',
    description: 'Two ravens hunt separate targets. They favor wounded enemies.',
    upgrade: 'Stronger ravens and longer reach',
  }),
  reaper: def('Veil Reaper', 310, {
    cost: 65,
    build: 17,
    speed: 5.85,
    range: 2.25,
    damage: 32,
    cooldown: 24,
    windup: 7,
    attack: 'execute',
    description: 'Scythe sweep finishes ordinary enemies below 20% health.',
    upgrade: 'A deeper cut and wider reach',
  }),
  hexer: def('Pale Hexer', 205, {
    cost: 78,
    build: 19,
    speed: 5.2,
    range: 7.75,
    damage: 18,
    cooldown: 32,
    windup: 8,
    attack: 'hex',
    description: 'Marks a target for 4s. All hits against it deal 25% more damage.',
    upgrade: 'Longer curses and stronger bolts',
  }),
  rider: def('Dusk Rider', 435, {
    cost: 102,
    build: 24,
    speed: 8.3,
    range: 2.35,
    damage: 42,
    cooldown: 27,
    windup: 7,
    attack: 'chargeLance',
    description: 'Move 5 tiles to ready a triple-damage lance strike through a line.',
    upgrade: 'More power and lance reach',
  }),
  gatehouse: def('Waystone', 405, {
    cost: 115,
    size: FOOTPRINT.tower,
    build: 42,
    description: 'Warp Knell here or to the crypt between jobs. All stones share a 35s cooldown.',
    upgrade: 'Shorten this route to 27 seconds',
  }),
  outpost: def('Lantern Post', 580, {
    size: FOOTPRINT.tower,
    cost: 55,
    build: 46,
    description: 'Extends territory 18 tiles. Grants sight, income, recruitment and keeper travel.',
    upgrade: 'Increase supply radius and income',
  }),
  barracks: def('Bone Barracks', 650, {
    size: FOOTPRINT.vault,
    cost: 125,
    build: 50,
    description: 'Automatically fields up to three living Guards. Set a rally point or train specialists.',
    upgrade: 'Raise up to four Guards',
  }),
  siege: def('Grave Engine', 265, {
    cost: 125,
    build: 47,
    speed: 3.8,
    range: 11.7,
    damage: 85,
    windup: 16,
    cooldown: 57,
    attack: 'lob',
    description: 'A mobile catapult. Deals double damage to commanders. Give it an escort.',
    upgrade: 'Heavier missiles and longer reach',
  }),
  mender: def('Soul Mender', 185, {
    cost: 70,
    build: 35,
    speed: 5.7,
    range: 7.5,
    damage: 41,
    windup: 0,
    cooldown: 33,
    attack: 'mend',
    description: 'Heals up to three wounded allies. Moves to help nearby squads.',
    upgrade: 'More healing and another target',
  }),
  inquisitor: def('High Inquisitor', 1850, {
    speed: 2.6,
    range: 10,
    damage: 78,
    cooldown: 64,
    windup: 27,
    attack: 'judgment',
    elite: true,
    description: 'Marks a cross of sacred fire. Step diagonally and hunt her Acolytes.',
  }),
  colossus: def('Iron Colossus', 2450, {
    speed: 2.9,
    range: 6.9,
    damage: 96,
    cooldown: 69,
    windup: 30,
    attack: 'quake',
    elite: true,
    description: 'Smashes a wide ring. Stay close to the center or outside the rim.',
  }),
  acolyte: def('Dawn Acolyte', 76, {
    speed: 4.1,
    range: 5.4,
    damage: 14,
    cooldown: 34,
    windup: 8,
    attack: 'revive',
    description: 'Restores wounded invaders. Use a focused attack to break the healing chain.',
  }),
  sapper: def('Sun Sapper', 105, {
    speed: 4.3,
    range: 1.5,
    damage: 22,
    cooldown: 31,
    windup: 10,
    attack: 'demolish',
    description: 'Hunts structures. Demolition hammers deal triple damage to buildings.',
  }),
  herald: def('Dawn Herald', 132, {
    speed: 4.1,
    range: 2.15,
    damage: 24,
    cooldown: 32,
    windup: 10,
    attack: 'cut',
    description:
      'Eclipse only. Its banner protects nearby rank and file from 40% of damage. Mark or divert the Herald to silence it.',
  }),
  bulwark: def('Sun Bulwark', 140, {
    speed: 3.4,
    range: 1.35,
    damage: 23,
    cooldown: 31,
    windup: 9,
    attack: 'cut',
    description: 'Stops piercing bolts and shrugs off 70% of their damage. Use magic, a Hexer or melee.',
  }),
  hound: def('Dawn Hound', 48, {
    speed: 6.9,
    range: 1.05,
    damage: 10,
    cooldown: 19,
    windup: 5,
    attack: 'cut',
    description: 'Fast pack hunters. Slow them with Frost Spires.',
  }),
  knight: def('Dawn Knight', 68, {
    speed: 4.5,
    range: 1.22,
    damage: 14,
    cooldown: 26,
    windup: 7,
    attack: 'cut',
    description: 'Group them for piercing bolts.',
  }),
  archer: def('Dawn Archer', 54, {
    speed: 4.2,
    range: 6.3,
    damage: 14,
    cooldown: 31,
    windup: 10,
    attack: 'arrow',
    description: 'Outrange them with ballistae.',
  }),
  captain: def('Shield Captain', 850, {
    speed: 3.2,
    range: 5.4,
    damage: 78,
    cooldown: 63,
    windup: 22,
    attack: 'charge',
    elite: true,
    description: 'Bellproof. Sidestep the charge lane.',
  }),
  priest: def('Siege Priest', 1440, {
    speed: 3.2,
    range: 10,
    damage: 104,
    cooldown: 75,
    windup: 32,
    attack: 'sun',
    elite: true,
    description: 'Bellproof. Use mortars or rush the sunburst.',
  }),
  marshal: def('Dawn Marshal', 3600, {
    speed: 3.4,
    range: 8.5,
    damage: 125,
    cooldown: 82,
    windup: 36,
    attack: 'banner',
    elite: true,
    description: 'Bellproof. Dodge through the golden gaps.',
  }),
}

export const STANDARD_RANGE = 5.5
// Kept for the replay of pre-1.3 runs only. New matches have a single bag.
export const LEGACY_ARMORY: Kind[] = ['frost', 'beacon', 'well', 'ranger', 'warden']
export const TOWERS: Kind[] = ['ballista', 'wisp', 'mortar', 'frost', 'pyre', 'organ', 'lens', 'roost']
export const TROOPS: Kind[] = ['guard', 'cantor', 'ranger', 'warden', 'hexer', 'reaper', 'rider']
export const SUPPORT: Kind[] = ['vault', 'well', 'beacon', 'gatehouse']
export const BASIC: Kind[] = ['fence', 'ballista']
export const DRAW_POOL: Kind[] = [...TOWERS.slice(1), ...TROOPS, ...SUPPORT]
export type Role = 'Tower' | 'Troop' | 'Support' | 'Wall' | 'Keeper' | 'Heart' | 'Dawn'
// Rule 5 saves retain their old construction catalog for deterministic replay.
export const LEGACY_EXPANSION: Kind[] = ['outpost', 'barracks', 'siege', 'mender']
export const isTroop = (k: Kind) => TROOPS.includes(k) || k === 'siege' || k === 'mender'
export const role = (k: Kind): Role =>
  k === 'outpost' || k === 'barracks'
    ? 'Support'
    : TOWERS.includes(k)
      ? 'Tower'
      : isTroop(k)
        ? 'Troop'
        : SUPPORT.includes(k)
          ? 'Support'
          : k === 'fence'
            ? 'Wall'
            : k === 'knell'
              ? 'Keeper'
              : k === 'crypt'
                ? 'Heart'
                : 'Dawn'
export const shortName = (k: Kind) =>
  (
    ({
      gatehouse: 'Stone',
      ballista: 'Ballista',
      wisp: 'Wisp',
      beacon: 'Beacon',
      mortar: 'Mortar',
    }) as Partial<Record<Kind, string>>
  )[k] ?? DEFS[k].name.split(' ').at(-1)!
