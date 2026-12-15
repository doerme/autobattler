import { captainBattleSkills, heroes, heroRoster } from '@autobattler/content'
import type { CrewRole, HeroDefinition } from '@autobattler/content'
import { voyageFigure } from './voyage-figure.ts'
import type { Blueprint } from './sculpt.ts'
import type { HeroStyle } from './hero-tailoring.ts'

export type AttackMark = 'crack' | 'arrow' | 'tide' | 'chain' | 'star' | 'shield' | 'weave' | 'crate'
  | 'raven' | 'weight' | 'gate' | 'crystal' | 'rock' | 'spear' | 'bell' | 'crucible' | 'sickle'
  | 'frost' | 'pillar' | 'dragon' | 'spirit' | 'coal' | 'rings' | 'rain'

export interface HeroAttack {
  mark: AttackMark
  ink: string
  light: string
  arc: number
  lift: number
  cross: number
  twist: number
}
type Tailoring = readonly [coat: HeroStyle['coat'], width: number, headTurn: number, attack: HeroAttack]

function attack(mark: AttackMark, ink: string, light: string, arc: number, lift: number, cross: number, twist: number): HeroAttack {
  return { mark, ink, light, arc, lift, cross, twist }
}

const looks = {
  forgeForeman: ['plate', 0.56, 1.12, attack('crack', '#fa5025', '#ffd28b', 0.06, 0.86, -0.52, 0.22)],
  mossTracker: ['cloak', 0.36, 0.72, attack('arrow', '#7fc64b', '#eaff9a', 0.22, 0.32, 0.48, -0.27)],
  shoalDispatcher: ['tunic', 0.40, 1.14, attack('tide', '#179cde', '#b4fdfb', 0.37, 0.49, 0.23, 0.30)],
  ashBinder: ['robe', 0.40, 0.86, attack('chain', '#d14679', '#ffbea7', 0.18, 0.18, 0.86, 0.41)],
  starSmith: ['robe', 0.42, 0.86, attack('star', '#70a7ff', '#fff6c2', 0.62, 0.78, 0.17, -0.18)],
  towerGuard: ['plate', 0.51, 1.03, attack('shield', '#659ad9', '#ebfaff', 0.02, -0.06, 0.24, -0.28)],
  shieldWeaver: ['cloak', 0.36, 0.74, attack('weave', '#a082ed', '#e9e7ff', 0.42, 0.57, -0.41, -0.37)],
  warehouseBroker: ['tunic', 0.46, 1.04, attack('crate', '#ce8744', '#ffe1a4', 0.48, 0.15, 0.16, 0.21)],
  fogGuide: ['cloak', 0.34, 0.79, attack('raven', '#7b9cb2', '#ddfee5', 0.60, 0.30, -0.82, 0.35)],
  copperAppraiser: ['tunic', 0.53, 1.11, attack('weight', '#ca8251', '#ffe0a4', 0.54, 0.22, 0.99, -0.54)],
  alleyKeeper: ['robe', 0.47, 1.17, attack('gate', '#bd6468', '#ffe0b8', 0.12, 0.22, -0.38, 0.16)],
  wellProspector: ['plate', 0.43, 1.02, attack('crystal', '#28bddc', '#c8fcff', 0.78, 0.72, -0.67, 0.43)],
  stoneMayor: ['plate', 0.64, 1.29, attack('rock', '#a98c6c', '#ffe4ac', 0.29, 0.92, 0.33, -0.44)],
  emberAccountant: ['robe', 0.35, 0.74, attack('spear', '#fb6d28', '#ffe093', 0.20, 0.51, 0.72, 0.19)],
  bellOverseer: ['tunic', 0.53, 1.00, attack('bell', '#d5aa52', '#fff2b3', 0.04, 0.24, -0.57, -0.32)],
  greenApprentice: ['tunic', 0.34, 0.81, attack('crucible', '#55db65', '#dcff9b', 0.70, 0.87, 0.52, 0.34)],
  granaryClerk: ['tunic', 0.42, 0.88, attack('sickle', '#edac39', '#fff1a2', 0.45, 0.31, -0.92, 0.53)],
  frostPainter: ['cloak', 0.34, 0.77, attack('frost', '#68c9f4', '#e6fcff', 0.38, 0.35, 0.95, -0.24)],
  rampartWarden: ['plate', 0.59, 1.02, attack('pillar', '#b79a92', '#ffe9c6', 0.00, 0.96, -0.21, 0.12)],
  dragonScribe: ['robe', 0.38, 0.85, attack('dragon', '#9b63df', '#e9d1ff', 0.83, 0.52, -0.47, -0.43)],
  duskTamer: ['cloak', 0.45, 0.84, attack('spirit', '#64cbbf', '#e8fff5', 0.54, 0.64, 0.38, 0.32)],
  sparkSalvager: ['tunic', 0.47, 1.18, attack('coal', '#fa612e', '#ffdf9c', 0.61, 0.59, -0.86, -0.45)],
  twinRingSmith: ['plate', 0.56, 0.99, attack('rings', '#68c5cc', '#ffe2a9', 0.28, 0.38, 0.83, 0.46)],
  rainMerchant: ['cloak', 0.37, 0.78, attack('rain', '#43add6', '#d8f9ff', 0.49, 0.99, 0.55, -0.22)],
} satisfies Record<string, Tailoring>

export type HeroModelId = keyof typeof looks


export const heroAttackProfiles: ReadonlyMap<HeroModelId, HeroAttack> = new Map(
  (Object.keys(looks) as HeroModelId[]).map(id => [id, looks[id][3]]),
)

const jobs = {
  cargo: 'carrier', repair: 'repair', attack: 'striker', health: 'guard', supply: 'purser',
} as const satisfies Record<CrewAppearance, CrewRole>
type CrewAppearance = (typeof captainBattleSkills)[keyof typeof captainBattleSkills]['previousAction']
const profiles = {
  cargo: 'warehouseBroker', repair: 'forgeForeman', attack: 'mossTracker', health: 'towerGuard', supply: 'bellOverseer',
} satisfies Record<keyof typeof jobs, HeroModelId>

function appearanceAction({ voyage }: HeroDefinition) {
  return captainBattleSkills[voyage.skill].previousAction
}

const figures = new Map(heroRoster.map(hero => [hero.id,
  voyageFigure(hero.id, hero.race, jobs[appearanceAction(hero)], 4, true)]))

export function heroBlueprint(id: string): Blueprint | undefined {
  return figures.get(id)
}

export function heroModelSource(id: string): string | undefined {
  return figures.has(id) ? 'voyage-figure' : undefined
}

export function heroAttack(id: string): HeroAttack {
  const hero = heroes[id]
  return looks[hero ? profiles[appearanceAction(hero)] : 'towerGuard'][3]
}
