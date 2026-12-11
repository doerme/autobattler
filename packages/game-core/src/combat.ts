import {
  distinctRaceUnits, economy, effectValue, hasRace, minionRaces, season3RecruitUnits, season3Spells, season3UnitId,
  shopUnitAvailable, summonPools, undeadCreationOptions, units, unitTier,
} from '@autobattler/content'
import type { BuffEffect, DamageEffect, EffectValue, MinionRace, Race, SummonEffect, UnitDefinition } from '@autobattler/content'
import { BOARD_SIZE } from '@autobattler/protocol'
import type { BattleView, CombatEvent, Keyword, UnitEffect, UnitView } from '@autobattler/protocol'
import { adjacentUnits, auraContributions, combatAuraContribution, copySummon, summonMultipliers } from './effects.ts'
import { hasBattlecry, recruitEffectsFor } from './season3-recruit.ts'
import { nextInt } from './random.ts'

type Side = 'left' | 'right'
type Board = (UnitView | null)[]
type LegacyAction = BuffEffect | DamageEffect | SummonEffect
type EffectIdentity = Pick<UnitView, 'unitId' | 'golden'>
type EffectTarget = UnitEffect['targets'][number]
type Deathrattle = NonNullable<UnitView['deathrattles']>[number]

export type CombatTargetName = 'self' | 'subject' | 'target' | 'selected' | 'killer' | 'adjacent' | 'adjacentToSubject'
  | 'allAllies' | 'allEnemies' | 'all' | 'randomAlly' | 'randomEnemy' | 'oneEach' | 'leftmost' | 'rightmost' | 'edges'
  | 'lowestHealth' | 'highestHealth' | 'leftmostEnemy' | 'rightmostEnemy' | 'lowestEnemyHealth' | 'highestEnemyHealth'
  | 'targetAndNeighbors' | 'targetNeighbors' | 'nearestEnemies' | 'died'
export type CombatTarget = CombatTargetName | {
  target: CombatTargetName
  race?: Race
  keyword?: Keyword
  missingKeyword?: Keyword
  other?: true
  count?: EffectValue
  nongolden?: true
}
export type CombatScale = 'friendlyDragons' | 'sourceAttack' | 'sourceMaxHealth' | 'targetAttack' | 'targetHealth' | 'targetTier'
  | 'subjectAttack' | 'subjectHealth' | 'excessDamage' | 'damageDealt' | 'fallenMechs' | 'tavernTier'
  | { variable: string } | { race: Race }
export type CombatPool = {
  race?: Race
  tier?: number | 'tavern' | 'tavernOrLower' | 'lowerThanSource'
  mechanic?: 'deathrattle' | 'battlecry'
  other?: true
} | 'fallenMechs' | 'spellcraft' | 'undeadCreations'

type CardSource = { unitId: string; pool?: never } | { unitId?: never; pool: CombatPool }
export type CombatAction =
  | { kind: 'buff'; target: CombatTarget; attack?: EffectValue; health?: EffectValue; keywords?: readonly Keyword[];
    count?: EffectValue; repeats?: EffectValue; permanent?: true | 'event'; scale?: CombatScale;
    deathrattle?: { unitId: string; golden?: true } }
  | { kind: 'damage'; target: CombatTarget; amount: EffectValue; count?: EffectValue; repeats?: EffectValue;
    scale?: CombatScale; repeatScale?: CombatScale; poisonous?: true }
  | ({ kind: 'summon'; count: EffectValue; golden?: true; attack?: EffectValue; health?: EffectValue;
    keywords?: readonly Keyword[]; immediateAttack?: true; addToHand?: true; scale?: CombatScale; statBonus?: CombatScale;
    overflow?: Omit<Extract<CombatAction, { kind: 'buff' }>, 'kind'> } & CardSource)
  | ({ kind: 'addCard'; count: EffectValue } & (CardSource | { from: 'subject' | 'target' }))
  | { kind: 'destroy'; target: CombatTarget; resummon?: 'exact'; shareStats?: number }
  | { kind: 'attack' | 'golden'; target: CombatTarget }
  | { kind: 'summonCopy'; target: CombatTarget }
  | { kind: 'removeKeywords'; target: CombatTarget; keywords: readonly Keyword[] }
  | { kind: 'mantid'; count: EffectValue }
  | { kind: 'triggerDeathrattle'; count: EffectValue }
  | { kind: 'copyDeathrattles'; count: EffectValue }
  | { kind: 'shopBuff'; race?: Race; attack?: EffectValue; health?: EffectValue }
  | { kind: 'undeadAttack' | 'sellValue'; amount: EffectValue }
  | { kind: 'remember'; key: string; amount: EffectValue }
  | { kind: 'secret'; count: EffectValue }
  | { kind: 'immuneWhileAttacking' }
  | { kind: 'invoke'; element?: 'earth' | 'fire' | 'water' | 'lightning'; repeats?: EffectValue }

export type CombatTrigger = 'combatStart' | 'beforeAttack' | 'beforeAttacked' | 'afterAttack' | 'onSummon' | 'onDamage'
  | 'onAllyDeath' | 'onEnemyDeath' | 'onAllyKill' | 'onShieldLost' | 'onReborn' | 'onStatGain' | 'onHeroPowerDamage'
  | 'onCardGain'
export interface CombatHook {
  trigger: CombatTrigger
  actions: readonly CombatAction[]
  avenge?: EffectValue
  race?: Race
  keyword?: Keyword
  unitId?: string
  tier?: 'tavern'
  self?: true
  other?: true
  survives?: true
  frenzy?: true
  nth?: EffectValue
  first?: EffectValue
  distinctAttackers?: true
  gain?: 'attack'
  duplicate?: true
  beforeDeaths?: true
  deathrattle?: true
}

export interface CombatAura {
  target: 'allAllies' | 'all'
  attack: EffectValue
  health?: EffectValue
  race?: Race
  keyword?: Keyword
  other?: true
}

export interface CombatEffects {
  deathrattle?: readonly CombatAction[]
  hooks?: readonly CombatHook[]
  aura?: CombatAura
  deathrattleExtra?: EffectValue
  retainEnchantments?: EffectValue
  rebornWithEnchantments?: true
  eternalKnight?: true
  attackPerFriendlyDeath?: EffectValue
  cleave?: true
  attackTarget?: 'lowestAttack'
}

export interface CombatSideOptions {
  heroId?: string
  heroEffects?: Pick<CombatEffects, 'hooks' | 'aura'>
  rewards?: readonly { id: string; effects: Pick<CombatEffects, 'hooks' | 'aura'> }[]
  targetId?: string
  variables?: Readonly<Record<string, number>>
  // Starting boards supply raw stats. These bonuses also apply to minions summoned during combat.
  undeadAttack?: number
  eternalKnightDeaths?: number
  // handSize includes spells. handUnitIds is used to detect duplicate minions.
  handSize?: number
  handLimit?: number
  handUnitIds?: readonly string[]
  secrets?: readonly string[]
  effectiveHealth?: number
  immune?: true
}

export type CombatMutation =
  | { kind: 'buff'; id: string; attack: number; health: number; keywords?: Keyword[]; deathrattles?: Deathrattle[] }
  | { kind: 'addCard'; unitId: string; combatResolved: true }
  | { kind: 'shopBuff'; race?: Race; attack: number; health: number }
  | { kind: 'sellValue'; id: string; amount: number }
  | { kind: 'undeadAttack' | 'eternalKnightDeaths'; amount: number }
  | { kind: 'remember'; key: string; amount: number }
  | { kind: 'secret'; unitId: string; active: boolean }

export interface CombatSideResult {
  // Lich Doctor and similar effects refer to the original warband, including units that later Reborn.
  ownDeaths: string[]
  // Credited kills include summoned minions and exclude enemies killed by their own side.
  enemyDeaths: string[]
  mutations: CombatMutation[]
  friendlyDeaths: number
  lastFriendlyDeath?: string
  attacks: number
  summons: number
  statsGained: number
  deathrattles: number
}

export interface CombatOptions {
  left?: CombatSideOptions
  right?: CombatSideOptions
  activeRaces?: readonly MinionRace[]
  recruitUnits?: readonly UnitDefinition[]
  damageCap?: number
  // Game-core callers settle these private mutations after combat.
  results?: Partial<Record<Side, CombatSideResult>>
}

interface CombatUnit {
  definition: UnitDefinition
  view: UnitView
  side: Side
  slot: number
  rawAttack: number
  maxHealth: number
  auraHealth: number
  auras: ReturnType<typeof auraContributions>
  originId?: string
  heroId?: string
  combat?: CombatEffects
  killer?: CombatUnit
  immuneWhileAttacking?: true
  enchantmentKeywords?: Set<Keyword>
  deathPosition?: number
  formationSizeAtDeath?: number
}

interface SummonPosition {
  side: Side
  after?: CombatUnit
  before?: true
}

interface EffectFeedback {
  trigger: UnitEffect['trigger']
  identity?: EffectIdentity
  onApplied?: () => void
}

interface EffectContext extends EffectFeedback {
  subject?: CombatUnit
  position?: SummonPosition
  initialDragons?: number
  attacker?: CombatUnit
  target?: CombatUnit
  damageDealt?: number
  excessDamage?: number
  attackGain?: number
  permanentGain?: boolean
  duplicate?: boolean
  beforeDeaths?: boolean
  hookChain?: ReadonlySet<CombatHook>
}

interface Hit {
  source: CombatUnit
  target: CombatUnit
  amount: number
  poisonous?: boolean
  retaliation?: true
}

interface HitGroup {
  hits: Hit[]
  feedback?: EffectFeedback
}

interface AttackTarget {
  unit: CombatUnit
  changedTargets: boolean
}

interface ShieldLoss {
  unit: CombatUnit
  observers: CombatUnit[]
}

interface CombatSideState {
  result: CombatSideResult
  variables: Record<string, number>
  undeadAttack: number
  eternalKnightDeaths: number
  handSize: number
  handLimit: number
  handUnitIds: Set<string>
  ownedUnitIds: Set<string>
  secrets: Set<string>
  elements: Set<CombatElement>
}

const sides = ['left', 'right'] as const
const opposite = { left: 'right', right: 'left' } as const
const maxTurns = 160
const maxEvents = 8_000
const maxEffectDepth = 64
const stat = (value: number) => Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, value))
const hasKeyword = (unit: CombatUnit, keyword: Keyword) => unit.view.keywords.includes(keyword)
const asTarget = (unit: UnitView): EffectTarget => ({ id: unit.id })
const combatEffectsFor = (definition: UnitDefinition): CombatEffects | undefined => definition.combatEffects as CombatEffects | undefined
const sourceId = (unit: UnitDefinition) => unit.sourceId ?? unit.id
const triggerLabels: Record<CombatTrigger, UnitEffect['trigger']> = {
  combatStart: 'combatStart', beforeAttack: 'onAttack', beforeAttacked: 'onAttacked', afterAttack: 'afterAttack',
  onSummon: 'onSummon', onDamage: 'onDamage', onAllyDeath: 'onAllyDeath', onEnemyDeath: 'onAllyDeath',
  onAllyKill: 'onAllyKill', onShieldLost: 'onShieldLost', onReborn: 'onReborn', onStatGain: 'onStatGain',
  onHeroPowerDamage: 'heroPower', onCardGain: 'onGain',
}
const invocations = {
  earth: [{ kind: 'buff', target: 'randomAlly', count: 4, deathrattle: { unitId: season3UnitId('BG22_HERO_001p_t1e') } }],
  fire: [{ kind: 'buff', target: 'leftmost', attack: 1, scale: 'targetAttack' }],
  water: [{ kind: 'buff', target: 'rightmost', health: 3, keywords: ['taunt'] }],
  lightning: [{ kind: 'damage', target: 'randomEnemy', count: 5, amount: 1 }],
} as const satisfies Record<string, readonly CombatAction[]>
type CombatElement = keyof typeof invocations
const secretIds = [
  'TB_Bacon_Secrets_01', 'TB_Bacon_Secrets_02', 'TB_Bacon_Secrets_04', 'TB_Bacon_Secrets_05', 'TB_Bacon_Secrets_07',
  'TB_Bacon_Secrets_08', 'TB_Bacon_Secrets_10', 'TB_Bacon_Secrets_11', 'TB_Bacon_Secrets_12', 'TB_Bacon_Secrets_13',
]
const spellcraftCards = season3RecruitUnits.flatMap(unit => {
  const id = recruitEffectsFor(unit)?.spellcraft?.[0]
  return id && season3Spells[id]?.spellcraft ? [{ id, unit }] : []
})

function randomSelection<T>(candidates: readonly T[], limit: number, choose: (options: readonly T[]) => T | undefined): T[] {
  const remaining = [...candidates]
  const selected: T[] = []
  while (remaining.length && selected.length < limit) {
    const target = choose(remaining)!
    selected.push(target)
    remaining.splice(remaining.indexOf(target), 1)
  }
  return selected
}

function baseStats(definition: UnitDefinition, golden: boolean) {
  return {
    attack: golden ? definition.goldenAttack ?? 2 * definition.attack : definition.attack,
    health: golden ? definition.goldenHealth ?? 2 * definition.health : definition.health,
    keywords: golden ? definition.goldenKeywords ?? definition.keywords ?? [] : definition.keywords ?? [],
  }
}

function combatEffectsWithCreation(view: UnitView, definition: UnitDefinition): CombatEffects | undefined {
  const effects = combatEffectsFor(definition)
  if (!view.creation) return effects
  const components = [...new Set([view.creation.primary, view.creation.secondary])]
    .filter(unitId => unitId !== view.unitId && !!units[unitId])
    .flatMap(unitId => combatEffectsFor(units[unitId]) ?? [])
  if (!components.length) return effects
  const all = effects ? [effects, ...components] : components
  return {
    ...effects,
    hooks: all.flatMap(effect => effect.hooks ?? []),
    aura: all.find(effect => effect.aura)?.aura,
    deathrattleExtra: all.reduce((sum, effect) => sum + effectValue(effect.deathrattleExtra, view.golden), 0),
    retainEnchantments: all.reduce((count, effect) => Math.max(count, effectValue(effect.retainEnchantments, view.golden)), 0),
    attackPerFriendlyDeath: all.reduce((sum, effect) => sum + effectValue(effect.attackPerFriendlyDeath, view.golden), 0),
    rebornWithEnchantments: all.some(effect => effect.rebornWithEnchantments) || undefined,
    cleave: all.some(effect => effect.cleave) || undefined,
    attackTarget: all.find(effect => effect.attackTarget)?.attackTarget,
  }
}

function combatUnit(view: UnitView, side: Side, slot: number, maxHealth = view.health): CombatUnit {
  const definition = units[view.unitId]
  return {
    definition, view, side, slot, rawAttack: view.attack, maxHealth, auraHealth: 0, auras: [],
    combat: combatEffectsWithCreation(view, definition),
  }
}

export function simulateBattle(
  left: Board, right: Board, leftSeat: number, rightSeat: number, ghostSeat: number | null,
  leftTier: number, rightTier: number, seed: number, options: CombatOptions = {},
): BattleView {
  const tiers = { left: leftTier, right: rightTier }
  const sideOptions = { left: options.left, right: options.right }
  const { activeRaces, recruitUnits = season3RecruitUnits } = options
  const boards: Record<Side, (CombatUnit | null)[]> = {
    left: left.map((view, slot) => view && { ...combatUnit(structuredClone(view), 'left', slot), originId: view.id }),
    right: right.map((view, slot) => view && { ...combatUnit(structuredClone(view), 'right', slot), originId: view.id }),
  }
  const occupied = (side: Side) => boards[side].filter(unit => unit !== null)
  const present = (unit: CombatUnit) => boards[unit.side][unit.slot] === unit
  const alive = (unit: CombatUnit) => present(unit) && unit.view.health > 0
  const living = (side: Side) => occupied(side).filter(alive)
  // Keep an attacker's place in the order if it dies, and the places of deaths still resolving.
  const formation = { left: occupied('left'), right: occupied('right') }
  for (const side of sides) {
    for (const unit of formation[side]) {
      const intrinsic = baseStats(unit.definition, unit.view.golden).keywords
      unit.enchantmentKeywords = new Set(unit.view.keywords.filter(keyword => !intrinsic.includes(keyword)))
    }
  }
  function createSideState(side: Side): CombatSideState {
    const settings = sideOptions[side]
    const result: CombatSideResult = { ownDeaths: [], enemyDeaths: [], mutations: [], friendlyDeaths: 0,
      attacks: 0, summons: 0, statsGained: 0, deathrattles: 0 }
    if (options.results) options.results[side] = result
    const elements = new Set<CombatElement>()
    for (const element of Object.keys(invocations) as CombatElement[]) {
      if (settings?.variables?.[`element:${element}`]) elements.add(element)
    }
    return {
      result, variables: { ...settings?.variables }, undeadAttack: settings?.undeadAttack ?? 0,
      eternalKnightDeaths: settings?.eternalKnightDeaths ?? 0,
      handSize: settings?.handSize ?? settings?.handUnitIds?.length ?? 0,
      handLimit: settings?.handLimit ?? 10, handUnitIds: new Set(settings?.handUnitIds),
      ownedUnitIds: new Set(formation[side].map(unit => unit.view.unitId)), secrets: new Set(settings?.secrets), elements,
    }
  }
  const sideState = { left: createSideState('left'), right: createSideState('right') }
  const heroSources: Partial<Record<Side, CombatUnit>> = {}
  const rewardSources: Record<Side, CombatUnit[]> = { left: [], right: [] }
  for (const side of sides) {
    const settings = sideOptions[side]
    const source = (unitId: string, combat: CombatSideOptions['heroEffects'], heroId?: string): CombatUnit => ({
      definition: { id: unitId, name: unitId, race: 'NONE', attack: 0, health: 0, tier: 0, text: '' },
      view: { id: `hero-${side}`, unitId, attack: 0, health: 0, golden: false, keywords: [] },
      heroId, combat, side, slot: -1, rawAttack: 0, maxHealth: 0, auraHealth: 0, auras: [],
    })
    if (settings?.heroId || settings?.heroEffects) heroSources[side] = source(settings.heroId ?? `${side}-hero`, settings.heroEffects, settings.heroId)
    rewardSources[side] = (settings?.rewards ?? []).map(({ id, effects }) => source(id, effects))
  }
  const combatPool = activeRaces ? recruitUnits.filter(unit => shopUnitAvailable(unit, activeRaces)) : recruitUnits
  const lastAttacker: Partial<Record<Side, CombatUnit>> = {}
  const fallenMechs: Record<Side, CombatUnit[]> = { left: [], right: [] }
  const resummons: { unit: CombatUnit; view: UnitView; position: SummonPosition }[] = []
  const hookCounts = new WeakMap<CombatUnit, Map<CombatHook, number>>()
  const coveredAttackers = new WeakMap<CombatUnit, Set<CombatUnit>>()
  const shieldLosses: ShieldLoss[] = []
  const events: CombatEvent[] = []
  let gameplayEvents = 0
  let effectDepth = 0
  let effectSteps = 0
  let deathDepth = 0
  const withinLimit = () => gameplayEvents < maxEvents && effectSteps < maxEvents
  const usedIds = new Set([...formation.left, ...formation.right].map(unit => unit.view.id))
  let random = seed
  let tokenId = 0
  let summons = 0

  function choose<T>(options: readonly T[]): T | undefined {
    if (!options.length) return undefined
    const [index, next] = nextInt(random, options.length)
    random = next
    return options[index]
  }

  function emit(event: Exclude<CombatEvent, { type: 'Effect' }>) {
    events.push(event)
    gameplayEvents += 1
  }

  function emitEffect(source: UnitView, trigger: UnitEffect['trigger'], outcome: UnitEffect['outcome'],
    targets: EffectTarget[], { identity = source, onApplied }: Omit<EffectFeedback, 'trigger'> = {}, heroId?: string) {
    if (!targets.length && !(outcome === 'action' && trigger === 'heroPower')) return
    const { unitId, golden } = identity
    onApplied?.()
    events.push({ type: 'Effect', effect: { trigger, outcome, sourceId: source.id, unitId, golden, targets,
      ...(heroId && { heroId }) } })
  }

  function update(unit: CombatUnit, full = false) {
    const { id, attack, health, keywords } = unit.view
    emit({ type: 'Update', unitId: id, attack, health, keywords: [...keywords], ...(full && { unit: structuredClone(unit.view) }) })
  }

  function mutate(side: Side, mutation: CombatMutation) {
    if (options.results) sideState[side].result.mutations.push(mutation)
  }

  function globalStats(unit: CombatUnit) {
    const state = sideState[unit.side]
    const knight = unit.combat?.eternalKnight ? state.eternalKnightDeaths * (unit.view.golden ? 2 : 1) : 0
    return { attack: knight + (hasRace(unit.definition, 'UNDEAD') ? state.undeadAttack : 0), health: knight }
  }

  function restoreGlobalStats(unit: CombatUnit) {
    if (!unit.view.health) return
    const { attack, health } = globalStats(unit)
    unit.view.attack = stat(unit.rawAttack + attack)
    unit.view.health = stat(unit.view.health + health)
    unit.auraHealth = health
  }

  function tierOf(unit: CombatUnit) {
    return unitTier(unit.view)
  }

  function combatAuraContributions(unit: CombatUnit) {
    const result: CombatUnit['auras'] = []
    for (const side of sides) {
      const hero = heroSources[side]
      for (const source of [...(hero ? [hero] : []), ...rewardSources[side], ...living(side)]) {
        const aura = source.combat?.aura
        const contribution = aura && combatAuraContribution(unit.view, source.view, aura, side === unit.side)
        if (contribution) result.push(contribution)
      }
    }
    return result
  }

  function reconcileAuras() {
    const views = { left: living('left').map(unit => unit.view), right: living('right').map(unit => unit.view) }
    const targetsBySource = new Map<UnitView, EffectTarget[]>()
    for (const side of sides) {
      for (const unit of living(side)) {
        const contributions = [...auraContributions(unit.view, views[side], views[opposite[side]]), ...combatAuraContributions(unit)]
        const state = sideState[side]
        const global = globalStats(unit)
        let auraAttack = global.attack + state.result.friendlyDeaths * effectValue(unit.combat?.attackPerFriendlyDeath, unit.view.golden)
        let auraHealth = global.health
        for (const contribution of contributions) {
          auraAttack += contribution.attack
          auraHealth += contribution.health
        }
        const attack = stat(unit.rawAttack + auraAttack)
        // A health gain raises current health. Losing an aura lowers the maximum and clips excess health.
        const health = stat(Math.min(unit.maxHealth + auraHealth,
          unit.view.health + Math.max(0, auraHealth - unit.auraHealth)))
        const previous = unit.auras
        unit.auras = contributions
        unit.auraHealth = auraHealth
        if (attack === unit.view.attack && health === unit.view.health) continue

        // Attribute only the visible part of each new contribution, including when stats are capped.
        let remainingAttack = Math.max(0, attack - unit.view.attack)
        let remainingHealth = Math.max(0, health - unit.view.health)
        for (const contribution of contributions) {
          const { source } = contribution
          const prior = previous.find(aura => aura.source === source)
          const attackGain = Math.max(0, Math.min(remainingAttack, contribution.attack - (prior?.attack ?? 0)))
          const healthGain = Math.max(0, Math.min(remainingHealth, contribution.health - (prior?.health ?? 0)))
          if (!attackGain && !healthGain) continue
          remainingAttack -= attackGain
          remainingHealth -= healthGain
          const targets = targetsBySource.get(source) ?? []
          targets.push({ id: unit.view.id, ...(attackGain > 0 && { attackGain }), ...(healthGain > 0 && { healthGain }) })
          targetsBySource.set(source, targets)
        }

        Object.assign(unit.view, { attack, health })
        update(unit)
      }
    }
    for (const [source, targets] of targetsBySource) {
      const hero = sides.find(side => heroSources[side]?.view === source)
      emitEffect(source, 'aura', 'buff', targets, {}, hero && heroSources[hero]?.heroId)
    }
  }

  function buffTargets(source: CombatUnit, effect: BuffEffect, subject?: CombatUnit): CombatUnit[] {
    const { target } = effect
    if (target === 'self') return alive(source) ? [source] : []
    if (target === 'subject') return subject && alive(subject) ? [subject] : []
    if (target === 'adjacent') {
      const order = formation[source.side]
      return adjacentUnits(order.map(unit => alive(unit) ? unit : null), order.indexOf(source))
    }
    const allies = living(source.side)
    if (target === 'allAllies') return allies
    if (target === 'taunts') return allies.filter(unit => hasKeyword(unit, 'taunt'))
    if (target === 'randomAlly') {
      const selected = choose(effect.keyword === 'shield' ? allies.filter(unit => !hasKeyword(unit, 'shield')) : allies)
      return selected ? [selected] : []
    }
    if ('oneEach' in target) {
      return target.oneEach.flatMap(race => {
        const selected = choose(allies.filter(unit => hasRace(unit.definition, race)))
        return selected ? [selected] : []
      })
    }
    const matching = allies.filter(unit => hasRace(unit.definition, target.race) && (!target.others || unit !== source))
    if (target.mode === 'all') return matching
    const selected = target.mode === 'chosen' && subject && matching.includes(subject) ? subject : choose(matching)
    return selected ? [selected] : []
  }

  function buff(source: CombatUnit, effect: BuffEffect, context: EffectContext) {
    const { golden } = context.identity ?? source.view
    const scale = effect.scale === 'sourceAttack' ? source.view.attack
      : effect.scale === 'friendlyDragons' ? dragonCount(source.side) : 1
    const attackGain = effectValue(effect.attack, golden) * scale
    const healthGain = effectValue(effect.health, golden) * scale
    const repeats = effect.repeats === undefined ? 1 : effectValue(effect.repeats, golden)
    const applied = new Map<string, EffectTarget>()
    for (let i = 0; i < repeats && withinLimit(); i += 1) {
      for (const target of buffTargets(source, effect, context.subject)) {
        const { view } = target
        const attack = stat(view.attack + attackGain)
        const health = stat(view.health + healthGain)
        const keyword = effect.keyword && !hasKeyword(target, effect.keyword) ? effect.keyword : undefined
        if (attack === view.attack && health === view.health && !keyword) continue
        const attackChange = attack - view.attack
        const healthChange = health - view.health
        if (attackChange > 0 || healthChange > 0) sideState[target.side].result.statsGained += 1
        if (attackChange > 0 || healthChange > 0 || keyword) {
          const feedback = applied.get(view.id) ?? { id: view.id }
          if (attackChange > 0) feedback.attackGain = (feedback.attackGain ?? 0) + attackChange
          if (healthChange > 0) feedback.healthGain = (feedback.healthGain ?? 0) + healthChange
          if (keyword) (feedback.keywords ??= []).push(keyword)
          applied.set(view.id, feedback)
        }
        target.rawAttack = stat(target.rawAttack + attackGain)
        target.maxHealth = stat(target.maxHealth + healthGain)
        Object.assign(view, { attack, health })
        if (keyword) view.keywords.push(keyword)
        update(target)
      }
    }
    emitEffect(source.view, context.trigger, 'buff', [...applied.values()], context)
  }

  function insertSummon(position: SummonPosition, unit: CombatUnit) {
    const { side, after } = position
    const board = boards[side]
    const order = formation[side]
    const index = after ? order.indexOf(after) + Number(!position.before) : order.length
    const previous = order.slice(0, index).findLast(present)
    const following = order.slice(index).find(present)
    const preferredSlot = after ? after.slot + Number(!position.before && present(after)) : BOARD_SIZE
    let slot = Math.max((previous?.slot ?? -1) + 1, Math.min(preferredSlot, following?.slot ?? BOARD_SIZE))

    function move(from: number, to: number) {
      const moved = board[from]!
      board[to] = moved
      board[from] = null
      moved.slot = to
      emit({ type: 'Move', unitId: moved.view.id, slot: to })
    }

    const freeOnRight = board.indexOf(null, slot)
    if (freeOnRight >= 0) {
      for (let to = freeOnRight; to > slot; to -= 1) move(to - 1, to)
    } else {
      slot -= 1
      const freeOnLeft = board.lastIndexOf(null, slot)
      for (let to = freeOnLeft; to < slot; to += 1) move(to + 1, to)
    }
    unit.slot = slot
    board[slot] = unit
    order.splice(index, 0, unit)
    position.after = unit
    delete position.before
    emit({ type: 'Summon', side, slot, unit: structuredClone(unit.view) })
  }

  function recordEnchantment(target: CombatUnit, attack: number, health: number, keywords: Keyword[],
    deathrattles: Deathrattle[], permanent = false) {
    const retained = effectValue(target.combat?.retainEnchantments, target.view.golden)
    const times = retained || Number(permanent)
    if (!target.originId || !times) return
    mutate(target.side, { kind: 'buff', id: target.originId, attack: stat(attack * times), health: stat(health * times),
      ...(keywords.length && { keywords }), ...(deathrattles.length && { deathrattles: Array.from({ length: times }, () => deathrattles).flat() }) })
  }

  function spawn(position: SummonPosition, view: Omit<UnitView, 'id'>, maxHealth: number, enchantmentKeywords?: Set<Keyword>): CombatUnit | undefined {
    const { side } = position
    if (!withinLimit() || !boards[side].includes(null)) return undefined
    let id: string
    do { id = `combat-${++tokenId}` } while (usedIds.has(id))
    usedIds.add(id)
    const unit = combatUnit({ ...view, id, keywords: [...view.keywords] }, side, -1, maxHealth)
    if (enchantmentKeywords) unit.enchantmentKeywords = new Set(enchantmentKeywords)
    restoreGlobalStats(unit)
    insertSummon(position, unit)
    summons += 1
    sideState[side].result.summons += 1
    reconcileAuras()
    for (const observer of living(side)) {
      const trigger = observer.definition.effects?.onSummon
      if (observer !== unit && trigger && hasRace(unit.definition, trigger.race)) {
        buff(observer, trigger.buff, { trigger: 'onSummon', subject: unit })
      }
    }
    dispatch(side, 'onSummon', { subject: unit })
    return unit
  }

  function spawnBase(position: SummonPosition, definition: UnitDefinition, golden: boolean,
    keyword?: Keyword, reborn = false) {
    const stats = baseStats(definition, golden)
    const keywords = new Set(stats.keywords)
    if (keyword) keywords.add(keyword)
    if (reborn) keywords.delete('reborn')
    return spawn(position, {
      unitId: definition.id, golden, attack: stats.attack, health: reborn ? 1 : stats.health,
      keywords: [...keywords],
    }, stats.health)
  }

  function summon(source: CombatUnit, effect: SummonEffect, context: EffectContext) {
    const { golden } = context.identity ?? source.view
    const side = effect.side === 'enemy' ? opposite[source.side] : source.side
    const position = context.position?.side === side ? context.position
      : { side, after: side === source.side ? source : formation[side].at(-1) }
    const count = effectValue(effect.count, golden) * (effect.scale === 'sourceAttack' ? source.view.attack : 1)
    const pool = effect.pool
    const canSummon = () => withinLimit() && boards[side].includes(null)
    const originals: EffectTarget[] = []
    const copiesBySource = new Map<UnitView, EffectTarget[]>()

    function summonMinion(definition: UnitDefinition, isGolden: boolean) {
      const multipliers = summonMultipliers(living(source.side).map(unit => unit.view))
      const original = spawnBase(position, definition, isGolden, effect.keyword)
      if (!original) return
      originals.push({ id: original.view.id })

      // Khadgar copies the minion after summon buffs. Each copy can trigger earlier Khadgars and summon buffs again.
      copySummon(original, multipliers, (unit, multiplier) => {
        const { unitId, golden, keywords, health } = unit.view
        const copy = spawn(position, {
          unitId, golden, keywords, attack: unit.rawAttack, health: stat(health - unit.auraHealth),
        }, unit.maxHealth)
        if (copy) {
          const targets = copiesBySource.get(multiplier) ?? []
          targets.push({ id: copy.view.id })
          copiesBySource.set(multiplier, targets)
        }
        return copy
      })
    }

    if (typeof pool === 'object') {
      for (let i = 0; i < count && canSummon(); i += 1) {
        summonMinion(units[pool.unitId], golden && !!pool.golden)
      }
    } else if (pool === 'fallenMechs') {
      for (const mech of fallenMechs[side].slice(0, count)) {
        if (!canSummon()) break
        summonMinion(mech.definition, mech.view.golden)
      }
    } else {
      const choices = summonPools[pool].filter(definition => definition.id !== source.view.unitId)
      if (!choices.length) return
      for (let i = 0; i < count && canSummon(); i += 1) summonMinion(choose(choices)!, false)
    }
    // All actors in the group exist after their summons and reactions have run.
    emitEffect(source.view, context.trigger, 'summon', originals, context)
    for (const [multiplier, targets] of copiesBySource) emitEffect(multiplier, 'summonMultiplier', 'summon', targets)
  }

  function hitAll(groups: HitGroup[], attacker?: CombatUnit): number {
    const damaged: (Hit & { actual: number; killed: boolean })[] = []
    let overkills = 0
    for (const { hits, feedback } of groups) {
      if (feedback) {
        // Each group has distinct targets. A shield absorbs the hit and still consumes a charge.
        const applicable = hits.filter(({ target, amount }) => amount > 0 && alive(target))
        if (applicable.length) {
          emitEffect(applicable[0].source.view, feedback.trigger, 'damage',
            applicable.map(({ target }) => ({ id: target.view.id })), feedback, applicable[0].source.heroId)
        }
      }
      for (const hit of hits) {
        const { source, target, amount } = hit
        if (amount <= 0 || !alive(target) || (hit.retaliation && target.immuneWhileAttacking)) continue
        const { view } = target
        if (hasKeyword(target, 'shield')) {
          emitEffect(view, 'shield', 'action', [{ id: view.id }])
          view.keywords = view.keywords.filter(keyword => keyword !== 'shield')
          emit({ type: 'ShieldBroken', unitId: view.id })
          shieldLosses.push({ unit: target, observers: living(target.side) })
        } else {
          if (source === attacker && target.side !== source.side && amount > view.health) overkills += 1
          const health = Math.max(0, view.health - amount)
          const poisonous = hit.poisonous ?? hasKeyword(source, 'poisonous')
          if (poisonous && health > 0) {
            emitEffect(source.view, 'poisonous', 'damage', [{ id: view.id }])
          }
          const actual = Math.min(view.health, amount)
          view.health = poisonous ? 0 : health
          const killed = view.health === 0
          if (killed) target.killer = source
          emit({ type: 'Damage', unitId: view.id, amount, health: view.health })
          damaged.push({ ...hit, actual, killed })
        }
      }
    }
    // Finish simultaneous damage before reacting. Mortally wounded units still occupy their slots here.
    for (const { source, target, actual, killed } of damaged) {
      const effect = target.definition.effects?.onDamage
      if (effect) summon(target, effect, { trigger: 'onDamage' })
      dispatch(target.side, 'onDamage', { subject: target, target: source, damageDealt: actual })
      if (source.heroId) dispatch(source.side, 'onHeroPowerDamage', { subject: target, damageDealt: actual })
      if (killed && source.side !== target.side) {
        for (const observer of living(source.side)) {
          const trigger = observer.definition.effects?.onAllyKill
          if (trigger && hasRace(source.definition, trigger.race)) {
            buff(observer, trigger.buff, { trigger: 'onAllyKill', subject: source })
          }
        }
        if (source !== heroSources[source.side]) dispatch(source.side, 'onAllyKill', { subject: source, target })
      }
    }
    return overkills
  }

  function resolveShieldLosses() {
    if (shieldLosses.length) reconcileAuras()
    for (const { unit, observers } of shieldLosses.splice(0)) {
      for (const observer of observers) {
        const trigger = observer.definition.effects?.onShieldLost
        if (trigger && alive(observer) && (!trigger.othersOnly || observer !== unit)) {
          buff(observer, trigger, { trigger: 'onShieldLost', subject: unit })
        }
      }
      dispatch(unit.side, 'onShieldLost', { subject: unit }, observers)
    }
  }

  function dragonCount(side: Side): number {
    return living(side).filter(unit => hasRace(unit.definition, 'DRAGON')).length
  }

  function damage(source: CombatUnit, effect: DamageEffect, context: EffectContext): number {
    const { golden } = context.identity ?? source.view
    const repeats = effect.repeats === undefined ? 1 : effectValue(effect.repeats, golden)
    const scale = effect.scale === 'friendlyDragons' ? context.initialDragons ?? dragonCount(source.side) : 1
    const amount = stat(effectValue(effect.amount, golden) * scale)
    if (amount === 0) return 0
    let overkills = 0
    for (let i = 0; i < repeats && withinLimit(); i += 1) {
      const enemies = living(opposite[source.side])
      const target = effect.target === 'randomEnemy' ? choose(enemies) : enemies[0]
      const targets = effect.target === 'all' ? [...living('left'), ...living('right')] : target ? [target] : []
      overkills += hitAll([{ hits: targets.map(target => ({ source, target, amount })), feedback: context }], context.attacker)
    }
    return overkills
  }

  function applyEffect(source: CombatUnit, effect: LegacyAction, context: EffectContext) {
    switch (effect.kind) {
      case 'buff': buff(source, effect, context); break
      case 'summon': summon(source, effect, context); break
      case 'damage': damage(source, effect, context); break
    }
  }

  function neighbors(unit: CombatUnit): CombatUnit[] {
    const order = formation[unit.side]
    const index = order.indexOf(unit)
    if (index < 0) return []
    return adjacentUnits(order.map(member => alive(member) ? member : null), index)
  }

  function targetsFor(source: CombatUnit, selector: CombatTarget, context: EffectContext, count?: EffectValue): CombatUnit[] {
    const filter = typeof selector === 'string' ? { target: selector } : selector
    const target = filter.target
    const allies = living(source.side)
    const enemies = living(opposite[source.side])
    const eligible = (unit: CombatUnit | undefined): unit is CombatUnit => Boolean(unit && alive(unit) &&
      (!filter.other || unit !== source) && (!filter.race || hasRace(unit.definition, filter.race)) &&
      (!filter.keyword || hasKeyword(unit, filter.keyword)) && (!filter.missingKeyword || !hasKeyword(unit, filter.missingKeyword)) &&
      (!filter.nongolden || !unit.view.golden))
    const requested = filter.count ?? count
    const limit = requested === undefined ? undefined : effectValue(requested, (context.identity ?? source.view).golden)
    switch (target) {
      case 'self': return [source].filter(eligible)
      case 'subject': return [context.subject].filter(eligible)
      case 'died': return context.subject ? [context.subject] : []
      case 'target': return [context.target].filter(eligible)
      case 'selected': return allies.filter(unit => unit.view.id === sideOptions[source.side]?.targetId && eligible(unit))
      case 'killer': return [source.killer].filter(eligible)
      case 'adjacent': return neighbors(source).filter(eligible)
      case 'adjacentToSubject': return context.subject ? neighbors(context.subject).filter(eligible) : []
      case 'allAllies': return allies.filter(eligible).slice(0, limit)
      case 'allEnemies': return enemies.filter(eligible).slice(0, limit)
      case 'all': return [...living('left'), ...living('right')].filter(eligible).slice(0, limit)
      case 'randomAlly': return randomSelection(allies.filter(eligible), limit ?? 1, choose)
      case 'randomEnemy': return randomSelection(enemies.filter(eligible), limit ?? 1, choose)
      case 'leftmost': return allies.filter(eligible).slice(0, limit ?? 1)
      case 'rightmost': return allies.filter(eligible).reverse().slice(0, limit ?? 1)
      case 'leftmostEnemy': return enemies.filter(eligible).slice(0, limit ?? 1)
      case 'rightmostEnemy': return enemies.filter(eligible).reverse().slice(0, limit ?? 1)
      case 'edges': return [...new Set([allies[0], allies.at(-1)])].filter(eligible)
      case 'oneEach': {
        const available = allies.filter(eligible).map(unit => unit.view)
        const selected = distinctRaceUnits(available, minionRaces, choose, limit)
        return selected.map(view => allies.find(unit => unit.view === view)!)
      }
      case 'lowestHealth':
      case 'highestHealth':
      case 'lowestEnemyHealth':
      case 'highestEnemyHealth': {
        const direction = target.startsWith('lowest') ? 1 : -1
        const candidates = (target.endsWith('EnemyHealth') ? enemies : allies).filter(eligible)
          .sort((a, b) => direction * (a.view.health - b.view.health))
        return randomSelection(candidates.filter(unit => unit.view.health === candidates[0]?.view.health), limit ?? 1, choose)
      }
      case 'targetAndNeighbors': return context.target ? [context.target, ...neighbors(context.target)].filter(eligible) : []
      case 'targetNeighbors': return context.target ? randomSelection(neighbors(context.target).filter(eligible), limit ?? 1, choose) : []
      case 'nearestEnemies': {
        const position = source.deathPosition ?? allies.indexOf(source)
        const offset = ((source.formationSizeAtDeath ?? allies.length) - enemies.length) / 2
        return enemies.map((unit, index) => ({ unit, distance: Math.abs(index - position + offset) }))
          .filter(({ unit }) => eligible(unit)).sort((a, b) => a.distance - b.distance).slice(0, limit ?? 2).map(({ unit }) => unit)
      }
    }
  }

  function scaleFor(source: CombatUnit, scale: CombatScale | undefined, context: EffectContext, target?: CombatUnit): number {
    if (!scale) return 1
    if (typeof scale === 'object') return 'variable' in scale
      ? sideState[source.side].variables[scale.variable] ?? 0
      : living(source.side).filter(unit => hasRace(unit.definition, scale.race)).length
    switch (scale) {
      case 'friendlyDragons': return context.initialDragons ?? dragonCount(source.side)
      case 'sourceAttack': return source.view.attack
      case 'sourceMaxHealth': return source.maxHealth + source.auraHealth
      case 'targetAttack': return target?.view.attack ?? 0
      case 'targetHealth': return target ? target.maxHealth + target.auraHealth : 0
      case 'targetTier': return target ? tierOf(target) : 0
      case 'subjectAttack': return context.subject?.view.attack ?? 0
      case 'subjectHealth': return context.subject?.view.health ?? 0
      case 'excessDamage': return context.excessDamage ?? 0
      case 'damageDealt': return context.damageDealt ?? 0
      case 'fallenMechs': return fallenMechs[source.side].length
      case 'tavernTier': return tiers[source.side]
    }
  }

  function dispatch(side: Side, trigger: CombatTrigger, payload: Omit<EffectContext, 'trigger'>,
    observers: readonly CombatUnit[] = living(side)) {
    const hero = heroSources[side]
    if (hero) runHooks(hero, trigger, payload)
    for (const reward of rewardSources[side]) runHooks(reward, trigger, payload)
    for (const source of observers) if (source.combat?.hooks && alive(source)) runHooks(source, trigger, payload)
  }

  function runHooks(source: CombatUnit, trigger: CombatTrigger, payload: Omit<EffectContext, 'trigger'>) {
    const { subject } = payload
    for (const hook of source.combat?.hooks ?? []) {
      if (!withinLimit() || (source.slot >= 0 && !alive(source))) return
      if (hook.trigger !== trigger || payload.hookChain?.has(hook)) continue
      if (trigger === 'afterAttack' && Boolean(hook.beforeDeaths) !== Boolean(payload.beforeDeaths)) continue
      if ((hook.self && subject !== source) || (hook.other && subject === source) || (hook.survives && !alive(source))) continue
      if ((hook.race && (!subject || !hasRace(subject.definition, hook.race))) ||
          (hook.deathrattle && (!subject || !deathrattles(subject).length)) ||
          (hook.keyword && (!subject || !hasKeyword(subject, hook.keyword))) ||
          (hook.unitId && (!subject || sourceId(subject.definition) !== (units[hook.unitId]?.sourceId ?? hook.unitId))) ||
          (hook.tier === 'tavern' && (!subject || tierOf(subject) !== tiers[source.side])) ||
          (hook.gain === 'attack' && !payload.attackGain) || (hook.duplicate && !payload.duplicate)) continue

      const { golden } = source.view
      if (hook.distinctAttackers && subject) {
        const covered = coveredAttackers.get(source) ?? new Set<CombatUnit>()
        if (covered.has(subject) || covered.size >= effectValue(hook.first, golden)) continue
        covered.add(subject)
        coveredAttackers.set(source, covered)
      }
      if (hook.avenge || hook.frenzy || hook.nth || hook.first) {
        let counts = hookCounts.get(source)
        if (!counts) hookCounts.set(source, counts = new Map())
        const count = (counts.get(hook) ?? 0) + 1
        counts.set(hook, count)
        if (hook.avenge && count % effectValue(hook.avenge, golden) !== 0) continue
        if (hook.frenzy && (count !== 1 || !alive(source))) continue
        if (hook.nth && count !== effectValue(hook.nth, golden)) continue
        if (hook.first && count > effectValue(hook.first, golden)) continue
      }

      const label = source.heroId ? 'heroPower' : hook.avenge ? 'avenge' : hook.frenzy ? 'frenzy' : triggerLabels[trigger]
      const hookChain = trigger === 'onStatGain' ? new Set([...(payload.hookChain ?? []), hook]) : payload.hookChain
      if (!runActions(source, hook.actions, { ...payload, trigger: label, hookChain })) break
    }
  }

  function runActions(source: CombatUnit, actions: readonly CombatAction[], context: EffectContext): boolean {
    if (effectDepth >= maxEffectDepth) {
      effectSteps = maxEvents
      return false
    }
    effectDepth += 1
    try {
      for (const action of actions) {
        if (!withinLimit()) return false
        effectSteps += 1
        runAction(source, action, context)
      }
      return withinLimit()
    } finally {
      effectDepth -= 1
    }
  }

  function buffCombat(source: CombatUnit, action: Extract<CombatAction, { kind: 'buff' }>, context: EffectContext) {
    const { golden } = context.identity ?? source.view
    const affected = new Map<string, EffectTarget>()
    const gains: { target: CombatUnit; attackGain: number; permanentGain: boolean }[] = []
    const repeats = action.repeats === undefined ? 1 : effectValue(action.repeats, golden)
    const permanent = action.permanent === true || (action.permanent === 'event' && !!context.permanentGain)
    let keywordChanged = false
    for (let i = 0; i < repeats && withinLimit(); i += 1) {
      for (const target of targetsFor(source, action.target, context, action.count)) {
        const { view } = target
        const scale = scaleFor(source, action.scale, context, target)
        if (action.target === 'died') {
          const attack = effectValue(action.attack, golden) * scale
          const health = effectValue(action.health, golden) * scale
          if (permanent && target.originId) mutate(target.side, { kind: 'buff', id: target.originId, attack, health })
          affected.set(view.id, { id: view.id, attackGain: attack, healthGain: health })
          continue
        }
        const attackGain = stat(view.attack + effectValue(action.attack, golden) * scale) - view.attack
        const healthGain = stat(view.health + effectValue(action.health, golden) * scale) - view.health
        const keywords = (action.keywords ?? []).filter(keyword => !hasKeyword(target, keyword) &&
          !(keyword === 'windfury' && hasKeyword(target, 'megaWindfury')))
        const rattles = action.deathrattle ? [{ unitId: action.deathrattle.unitId, golden: !!action.deathrattle.golden && golden }] : []
        if (!attackGain && !healthGain && !keywords.length && !rattles.length) continue
        target.rawAttack = stat(target.rawAttack + attackGain)
        target.maxHealth = stat(target.maxHealth + healthGain)
        view.attack += attackGain
        view.health += healthGain
        view.keywords.push(...keywords)
        if (keywords.length) {
          keywordChanged = true
          for (const keyword of keywords) (target.enchantmentKeywords ??= new Set()).add(keyword)
        }
        if (rattles.length) (view.deathrattles ??= []).push(...rattles)
        recordEnchantment(target, attackGain, healthGain, keywords, rattles, permanent)
        update(target, rattles.length > 0)
        const feedback = affected.get(view.id) ?? asTarget(view)
        if (attackGain > 0) feedback.attackGain = stat((feedback.attackGain ?? 0) + attackGain)
        if (healthGain > 0) feedback.healthGain = stat((feedback.healthGain ?? 0) + healthGain)
        if (attackGain > 0 || healthGain > 0) sideState[target.side].result.statsGained += 1
        if (keywords.length) (feedback.keywords ??= []).push(...keywords)
        affected.set(view.id, feedback)
        if (attackGain || healthGain) gains.push({ target, attackGain,
          permanentGain: permanent || effectValue(target.combat?.retainEnchantments, view.golden) > 0 })
      }
    }
    emitEffect(source.view, context.trigger, 'buff', [...affected.values()], context, source.heroId)
    if (keywordChanged) reconcileAuras()
    for (const { target, attackGain, permanentGain } of gains) {
      dispatch(target.side, 'onStatGain', { subject: target, attackGain, permanentGain, hookChain: context.hookChain })
    }
  }

  function resolveCombatDamage(source: CombatUnit, action: Extract<CombatAction, { kind: 'damage' }>, context: EffectContext) {
    const { golden } = context.identity ?? source.view
    const repeats = (action.repeats === undefined ? 1 : effectValue(action.repeats, golden)) * scaleFor(source, action.repeatScale, context)
    const amount = effectValue(action.amount, golden)
    for (let i = 0; i < Math.min(repeats, maxEvents) && withinLimit(); i += 1) {
      const hits = targetsFor(source, action.target, context, action.count).map(target => ({
        source, target, amount: stat(amount * scaleFor(source, action.scale, context, target)), poisonous: !!action.poisonous,
      }))
      if (!hits.length) break
      hitAll([{ hits, feedback: context }])
    }
  }

  function cardChoices(source: CombatUnit, pool: Exclude<CombatPool, 'fallenMechs' | 'undeadCreations'>): string[] {
    if (pool === 'spellcraft') return spellcraftCards.filter(({ unit }) => unit.tier <= tiers[source.side] &&
      (!activeRaces || shopUnitAvailable(unit, activeRaces))).map(({ id }) => id)
    const { race, tier, mechanic, other } = pool
    return combatPool.filter(unit => (!race || hasRace(unit, race)) && (!other || sourceId(unit) !== sourceId(source.definition)) &&
      (tier === undefined || (tier === 'tavernOrLower' ? unit.tier <= tiers[source.side]
        : tier === 'lowerThanSource' ? unit.tier === Math.max(1, source.definition.tier - 1)
        : unit.tier === (tier === 'tavern' ? tiers[source.side] : tier))) &&
      (!mechanic || (mechanic === 'battlecry' ? hasBattlecry(unit) : !!(combatEffectsFor(unit)?.deathrattle?.length || unit.effects?.deathrattle))))
      .map(unit => unit.id)
  }

  function addCard(source: CombatUnit, unitId: string, context: EffectContext) {
    const state = sideState[source.side]
    const extra = unitId === 'BG20_GEM' ? living(source.side).reduce((total, unit) =>
      total + effectValue(recruitEffectsFor(unit.definition)?.extraGems, unit.view.golden), 0) : 0
    for (let i = 0; i <= extra && state.handSize < state.handLimit; i += 1) {
      const duplicate = !!units[unitId] && (state.handUnitIds.has(unitId) || state.ownedUnitIds.has(unitId))
      state.handSize += 1
      state.handUnitIds.add(unitId)
      mutate(source.side, { kind: 'addCard', unitId, combatResolved: true })
      emitEffect(source.view, context.trigger, 'action', [asTarget(source.view)], context, source.heroId)
      dispatch(source.side, 'onCardGain', { duplicate })
    }
  }

  function summonCombat(source: CombatUnit, action: Extract<CombatAction, { kind: 'summon' }>, context: EffectContext) {
    const { golden } = context.identity ?? source.view
    const count = effectValue(action.count, golden) * scaleFor(source, action.scale, context)
    const chosenPosition = context.position
    const position = chosenPosition ?? { side: source.side, after: formation[source.side].includes(source) ? source : undefined }
    const pool = action.pool
    const fallen = pool === 'fallenMechs' ? fallenMechs[source.side].slice(0, count) : undefined
    const choices = pool && pool !== 'fallenMechs' && pool !== 'undeadCreations' ? cardChoices(source, pool) : undefined
    let missed = 0
    for (let i = 0; i < Math.min(maxEvents, count) && withinLimit(); i += 1) {
      const original = fallen?.[i]
      const unitId = original?.view.unitId ?? action.unitId ?? (choices && choose(choices))
      if (pool === 'undeadCreations') {
        if (!boards[position.side].includes(null)) break
        const unit = summonUndeadCreation(position)
        if (unit) emitEffect(source.view, context.trigger, 'summon', [{ id: unit.view.id }], context, source.heroId)
        continue
      }
      if (!unitId || !units[unitId]) break
      if (action.addToHand) addCard(source, unitId, context)
      if (!boards[position.side].includes(null)) {
        missed += 1
        if (!action.addToHand && !action.overflow) break
        continue
      }
      const definition = units[unitId]
      const isGolden = original?.view.golden ?? (!!action.golden && golden)
      const base = baseStats(definition, isGolden)
      const bonus = action.statBonus === undefined ? 0 : scaleFor(source, action.statBonus, context)
      const attack = stat((action.attack === undefined ? base.attack : effectValue(action.attack, golden)) + bonus)
      const health = stat((action.health === undefined ? base.health : effectValue(action.health, golden)) + bonus)
      const keywords = [...new Set([...base.keywords, ...action.keywords ?? []])]
      const unit = spawn(position, { unitId, golden: isGolden, attack, health, keywords }, health)
      if (!unit) continue
      const targets = [asTarget(unit.view)]
      emitEffect(source.view, context.trigger, 'summon', targets, context, source.heroId)
      if (action.immediateAttack) extraAttack(unit)
    }
    if (action.overflow && missed) {
      buffCombat(source, { ...action.overflow, kind: 'buff',
        attack: effectValue(action.overflow.attack, golden) * missed,
        health: effectValue(action.overflow.health, golden) * missed }, context)
    }
  }

  function runAction(source: CombatUnit, action: CombatAction, context: EffectContext) {
    const { golden } = context.identity ?? source.view
    const value = (number: EffectValue | undefined) => effectValue(number, golden)
    switch (action.kind) {
      case 'buff': buffCombat(source, action, context); break
      case 'summon': summonCombat(source, action, context); break
      case 'summonCopy': {
        for (const original of targetsFor(source, action.target, context)) {
          const { id: _id, ...view } = original.view
          const copy = spawn({ side: source.side }, { ...structuredClone(view), attack: original.rawAttack,
            health: Math.max(1, view.health - original.auraHealth) }, original.maxHealth, original.enchantmentKeywords)
          if (copy) emitEffect(source.view, context.trigger, 'summon', [asTarget(copy.view)], context, source.heroId)
        }
        break
      }
      case 'damage': resolveCombatDamage(source, action, context); break
      case 'addCard': {
        const fixed = 'from' in action ? context[action.from]?.view.unitId : action.unitId
        const choices = 'pool' in action && action.pool && action.pool !== 'fallenMechs' && action.pool !== 'undeadCreations'
          ? cardChoices(source, action.pool) : undefined
        for (let i = 0; i < value(action.count) && sideState[source.side].handSize < sideState[source.side].handLimit; i += 1) {
          const unitId = fixed ?? (choices && choose(choices))
          if (!unitId) break
          addCard(source, unitId, context)
        }
        break
      }
      case 'destroy': {
        for (const unit of targetsFor(source, action.target, context)) {
          const { attack, health } = unit.view
          if (action.resummon) resummons.push({ unit, view: structuredClone(unit.view), position: { side: unit.side, after: unit, before: true } })
          unit.killer = source
          unit.view.health = 0
          update(unit)
          emitEffect(source.view, context.trigger, 'action', [asTarget(unit.view)], context, source.heroId)
          if (action.shareStats) {
            buffCombat(source, { kind: 'buff', target: 'randomAlly', count: action.shareStats, attack, health }, context)
          }
          if (source.side !== unit.side && source !== heroSources[source.side]) dispatch(source.side, 'onAllyKill', { subject: source, target: unit })
        }
        break
      }
      case 'attack': for (const unit of targetsFor(source, action.target, context)) extraAttack(unit); break
      case 'golden': for (const unit of targetsFor(source, action.target, context)) makeGolden(unit, source, context); break
      case 'removeKeywords': {
        for (const unit of targetsFor(source, action.target, context)) {
          const keywords = unit.view.keywords.filter(keyword => !action.keywords.includes(keyword))
          if (keywords.length === unit.view.keywords.length) continue
          unit.view.keywords = keywords
          for (const keyword of action.keywords) unit.enchantmentKeywords?.delete(keyword)
          update(unit)
          emitEffect(source.view, context.trigger, 'action', [{ id: unit.view.id }], context, source.heroId)
          reconcileAuras()
        }
        break
      }
      case 'mantid': {
        const available = living(source.side).map(unit => unit.view)
        const races = distinctRaceUnits(available, minionRaces, choose).length
        for (let i = 0; i < races * value(action.count) && withinLimit() && alive(source); i += 1) {
          const keyword = choose([undefined, ...(['windfury', 'shield', 'taunt'] as const).filter(keyword => !hasKeyword(source, keyword))])
          buffCombat(source, keyword ? { kind: 'buff', target: 'self', keywords: [keyword] }
            : { kind: 'buff', target: 'self', attack: 5, health: 5 }, context)
        }
        break
      }
      case 'triggerDeathrattle': {
        const target = choose(living(source.side).filter(unit => unit !== source && deathrattles(unit).length > 0))
        if (!target) break
        emitEffect(source.view, context.trigger, 'action', [{ id: target.view.id }], context, source.heroId)
        const position = { side: target.side, after: target }
        for (let i = 0; i < value(action.count) && withinLimit(); i += 1) triggerDeathrattles(target, position)
        break
      }
      case 'copyDeathrattles': {
        const rattles = context.subject && deathrattles(context.subject)
        if (!rattles?.length) break
        const capacity = maxEvents - (source.view.deathrattles?.length ?? 0)
        if (capacity <= 0) break
        const added = Array.from({ length: value(action.count) }, () => rattles).flat().slice(0, capacity)
        ;(source.view.deathrattles ??= []).push(...added)
        update(source, true)
        emitEffect(source.view, context.trigger, 'action', [{ id: source.view.id }], context)
        break
      }
      case 'shopBuff':
        mutate(source.side, { kind: 'shopBuff', race: action.race, attack: value(action.attack), health: value(action.health) })
        emitEffect(source.view, context.trigger, 'action', [{ id: source.view.id }], context, source.heroId)
        break
      case 'undeadAttack': {
        const amount = value(action.amount)
        sideState[source.side].undeadAttack += amount
        mutate(source.side, { kind: 'undeadAttack', amount })
        emitEffect(source.view, context.trigger, 'buff', living(source.side).filter(unit => hasRace(unit.definition, 'UNDEAD'))
          .map(unit => ({ id: unit.view.id, attackGain: amount })), context, source.heroId)
        reconcileAuras()
        break
      }
      case 'sellValue': {
        const amount = value(action.amount)
        source.view.sellValue = (source.view.sellValue ?? economy.sell) + amount
        if (source.originId) mutate(source.side, { kind: 'sellValue', id: source.originId, amount })
        update(source, true)
        emitEffect(source.view, context.trigger, 'action', [{ id: source.view.id }], context)
        break
      }
      case 'remember': {
        const variables = sideState[source.side].variables
        const amount = value(action.amount)
        variables[action.key] = (variables[action.key] ?? 0) + amount
        mutate(source.side, { kind: 'remember', key: action.key, amount })
        emitEffect(source.view, context.trigger, 'action', alive(source) ? [{ id: source.view.id }] : [], context, source.heroId)
        break
      }
      case 'secret': {
        const active = sideState[source.side].secrets
        for (const unitId of randomSelection(secretIds.filter(id => !active.has(id)), Math.min(5 - active.size, value(action.count)), choose)) {
          active.add(unitId)
          mutate(source.side, { kind: 'secret', unitId, active: true })
          emitEffect(source.view, context.trigger, 'action', [{ id: source.view.id }], context, source.heroId)
        }
        break
      }
      case 'immuneWhileAttacking': if (context.subject) context.subject.immuneWhileAttacking = true; break
      case 'invoke': {
        const elements = sideState[source.side].elements
        if (action.element && !elements.has(action.element) && living(source.side).some(unit => unit.combat?.deathrattle?.some(action => action.kind === 'invoke'))) {
          elements.add(action.element)
          mutate(source.side, { kind: 'remember', key: `element:${action.element}`, amount: 1 })
        }
        const repeats = action.repeats === undefined ? 1 : value(action.repeats)
        for (let i = 0; i < repeats && withinLimit(); i += 1) {
          for (const element of action.element ? [action.element] : elements) {
            runActions(source, invocations[element], context)
          }
        }
        break
      }
    }
  }

  function deathrattleMultiplier(allies: readonly CombatUnit[]) {
    let count = 1
    let source: UnitView | undefined
    const extra: { view: UnitView; count: number }[] = []
    for (const unit of allies) {
      const additional = effectValue(unit.combat?.deathrattleExtra, unit.view.golden)
      if (additional) extra.push({ view: unit.view, count: additional })
      const multiplier = effectValue(unit.definition.effects?.multipliers?.deathrattle, unit.view.golden)
      if (multiplier > count) {
        count = multiplier
        source = unit.view
      }
    }
    return [undefined, ...Array<UnitView | undefined>(count - 1).fill(source),
      ...extra.flatMap(({ view, count }) => Array<UnitView>(count).fill(view))]
  }

  function deathrattles(unit: CombatUnit): Deathrattle[] {
    const innate = [{ unitId: unit.view.unitId, golden: unit.view.golden }]
    if (unit.view.creation) {
      const { primary, secondary } = unit.view.creation
      innate.push(...[primary, secondary].filter(unitId => unitId !== unit.view.unitId).map(unitId => ({ unitId, golden: unit.view.golden })))
    }
    return [...innate, ...unit.view.deathrattles ?? []].filter(({ unitId }) => {
      const definition = units[unitId]
      return definition && (combatEffectsFor(definition)?.deathrattle?.length || definition.effects?.deathrattle)
    })
  }

  function triggerDeathrattles(unit: CombatUnit, position: SummonPosition,
    multipliers: () => (UnitView | undefined)[] = () => deathrattleMultiplier(living(unit.side))) {
    for (const identity of deathrattles(unit)) {
      const definition = units[identity.unitId]
      const actions = combatEffectsFor(definition)?.deathrattle
      const effect = definition.effects?.deathrattle
      const reported = new Set<UnitView>()
      for (const source of multipliers()) {
        if (!withinLimit()) break
        sideState[unit.side].result.deathrattles += 1
        const onApplied = source && (() => {
          if (reported.has(source)) return
          reported.add(source)
          emitEffect(source, 'deathrattleMultiplier', 'action', [{ id: unit.view.id }])
        })
        const context: EffectContext = { trigger: 'deathrattle', identity, position, onApplied }
        if (actions) runActions(unit, actions, context)
        else if (effect) applyEffect(unit, effect, context)
      }
    }
  }

  function triggerSecret(side: Side, unitId: string, targets: EffectTarget[], resolve: () => void) {
    if (!sideState[side].secrets.delete(unitId)) return
    mutate(side, { kind: 'secret', unitId, active: false })
    const hero = heroSources[side]
    const identity = { unitId, golden: false }
    emitEffect(hero?.view ?? { id: `hero-${side}`, attack: 0, health: 0, keywords: [], ...identity },
      'heroPower', 'action', targets, { identity }, hero?.heroId)
    resolve()
  }

  function beforeAttackedSecrets(unit: CombatUnit) {
    const { side, view } = unit
    const position = { side, after: unit }
    const source = heroSources[side] ?? unit
    const context = { trigger: 'heroPower', position } as const
    const targets = [{ id: view.id }]
    if (boards[side].includes(null)) {
      triggerSecret(side, 'TB_Bacon_Secrets_01', targets, () =>
        summonCombat(source, { kind: 'summon', unitId: season3UnitId('BG_EX1_170'), count: 1 }, context))
      triggerSecret(side, 'TB_Bacon_Secrets_02', targets, () =>
        summonCombat(source, { kind: 'summon', unitId: season3UnitId('BG_EX1_554t'), count: 3 }, context))
      triggerSecret(side, 'TB_Bacon_Secrets_04', targets, () => {
        const { id: _id, ...copy } = view
        spawn(position, { ...copy, attack: unit.rawAttack, health: Math.max(1, view.health - unit.auraHealth) }, unit.maxHealth,
          unit.enchantmentKeywords)
      })
    }
    triggerSecret(side, 'TB_Bacon_Secrets_07', targets, () =>
      buffCombat(source, { kind: 'buff', target: 'subject', keywords: ['shield'] }, { ...context, subject: unit }))
  }

  function deathSecrets(unit: CombatUnit, deathNumber: number) {
    const { side } = unit
    const targets = [{ id: unit.view.id }]
    const source = heroSources[side] ?? unit
    const position = { side, after: unit }
    if (boards[side].includes(null)) {
      triggerSecret(side, 'TB_Bacon_Secrets_05', targets, () => {
        const definition = choose(combatPool.filter(definition => definition.tier === tierOf(unit)))
        if (definition) spawnBase(position, definition, false)
      })
      if (boards[side].includes(null)) {
        triggerSecret(side, 'TB_Bacon_Secrets_10', targets, () => {
          const { id: _id, ...view } = unit.view
          spawn(position, { ...view, attack: unit.rawAttack, health: 1 }, unit.maxHealth, unit.enchantmentKeywords)
        })
      }
      if (deathNumber === 2 && boards[side].includes(null)) {
        triggerSecret(side, 'TB_Bacon_Secrets_11', targets, () => {
          const { id: _id, ...view } = unit.view
          spawn(position, { ...view, attack: unit.rawAttack, health: unit.maxHealth }, unit.maxHealth, unit.enchantmentKeywords)
        })
      }
    }
    if (living(side).length) {
      triggerSecret(side, 'TB_Bacon_Secrets_08', targets, () =>
        buffCombat(source, { kind: 'buff', target: 'randomAlly', attack: 3, health: 2 }, { trigger: 'heroPower' }))
    }
  }

  function rebornUnit(unit: CombatUnit, position: SummonPosition) {
    let reborn: CombatUnit | undefined
    if (unit.combat?.rebornWithEnchantments) {
      const { id: _id, ...view } = unit.view
      const keywords = new Set([...baseStats(unit.definition, view.golden).keywords, ...view.keywords, ...unit.enchantmentKeywords ?? []])
      keywords.delete('reborn')
      reborn = spawn(position, { ...view, attack: unit.rawAttack, health: unit.maxHealth, keywords: [...keywords] }, unit.maxHealth,
        unit.enchantmentKeywords)
    } else if (unit.view.creation) {
      const base = baseStats(unit.definition, unit.view.golden)
      const { primary, secondary } = unit.view.creation
      const components = [...new Set([primary, secondary])].filter(unitId => unitId !== unit.view.unitId)
        .flatMap(unitId => units[unitId] ? [units[unitId]] : [])
      const bonus = components.map(definition => baseStats(definition, unit.view.golden))
      const keywords = [...new Set([...base.keywords, ...bonus.flatMap(stats => stats.keywords)])].filter(keyword => keyword !== 'reborn')
      reborn = spawn(position, {
        unitId: unit.view.unitId, attack: base.attack + bonus.reduce((total, stats) => total + stats.attack, 0),
        health: 1, golden: unit.view.golden, keywords, creation: { primary, secondary },
      }, base.health + bonus.reduce((total, stats) => total + stats.health, 0))
    } else {
      reborn = spawnBase(position, unit.definition, unit.view.golden, undefined, true)
    }
    if (reborn) {
      emitEffect(unit.view, 'reborn', 'summon', [{ id: reborn.view.id }])
      dispatch(unit.side, 'onReborn', { subject: reborn })
    }
  }

  function resolveResummons() {
    for (let index = 0; index < resummons.length && withinLimit();) {
      const { unit, view, position } = resummons[index]
      if (present(unit) || !boards[unit.side].includes(null)) {
        index += 1
        continue
      }
      resummons.splice(index, 1)
      const { id: _id, ...details } = view
      const replacement = spawn(position, { ...details, attack: unit.rawAttack, health: Math.max(1, view.health - unit.auraHealth) }, unit.maxHealth,
        unit.enchantmentKeywords)
      if (replacement) emitEffect((heroSources[unit.side] ?? unit).view, 'heroPower', 'summon', [{ id: replacement.view.id }],
        {}, heroSources[unit.side]?.heroId)
    }
  }

  function resolveDeathWaves() {
    while (true) {
      resolveShieldLosses()
      const current = { left: occupied('left'), right: occupied('right') }
      const dead = [...current.left, ...current.right].filter(unit => unit.view.health === 0)
      if (!dead.length) {
        resolveResummons()
        if (![...occupied('left'), ...occupied('right')].some(unit => unit.view.health === 0)) break
        continue
      }
      // Baron's existing aura can apply when Baron dies in the same wave. A summon refreshes that aura.
      const multipliers = { left: deathrattleMultiplier(current.left), right: deathrattleMultiplier(current.right) }
      const summonsBeforeDeaths = summons
      const deathNumbers = new Map<CombatUnit, number>()
      for (const unit of dead) {
        unit.deathPosition = current[unit.side].indexOf(unit)
        unit.formationSizeAtDeath = current[unit.side].length
        boards[unit.side][unit.slot] = null
        emit({ type: 'Death', unitId: unit.view.id })
        const state = sideState[unit.side]
        if (hasRace(unit.definition, 'MECHANICAL')) fallenMechs[unit.side].push(unit)
        state.result.friendlyDeaths += 1
        state.result.lastFriendlyDeath = unit.view.unitId
        deathNumbers.set(unit, state.result.friendlyDeaths)
        if (unit.originId) state.result.ownDeaths.push(unit.originId)
        if (unit.killer?.side === opposite[unit.side]) sideState[unit.killer.side].result.enemyDeaths.push(unit.view.unitId)
        if (unit.combat?.eternalKnight) {
          state.eternalKnightDeaths += 1
          mutate(unit.side, { kind: 'eternalKnightDeaths', amount: 1 })
        }
      }
      const observers = { left: living('left'), right: living('right') }
      reconcileAuras()
      if (!withinLimit()) break
      const reborn: { unit: CombatUnit; position: SummonPosition }[] = []
      for (const unit of dead) {
        const position = { side: unit.side, after: unit }
        triggerDeathrattles(unit, position, () => summons === summonsBeforeDeaths && !unit.combat
          ? multipliers[unit.side] : deathrattleMultiplier(living(unit.side)))
        if (hasKeyword(unit, 'reborn')) reborn.push({ unit, position })
        if (sideState[unit.side].secrets.size) deathSecrets(unit, deathNumbers.get(unit)!)
        for (const observer of observers[unit.side]) {
          const trigger = observer.definition.effects?.onAllyDeath
          if (alive(observer) && trigger && hasRace(unit.definition, trigger.race)) {
            applyEffect(observer, trigger.action, { trigger: 'onAllyDeath', subject: unit })
          }
        }
        dispatch(unit.side, 'onAllyDeath', { subject: unit }, observers[unit.side])
        dispatch(opposite[unit.side], 'onEnemyDeath', { subject: unit }, observers[opposite[unit.side]])
      }
      for (const entry of reborn) rebornUnit(entry.unit, entry.position)
      resolveResummons()
    }
  }

  function resolveDeaths() {
    if (deathDepth >= maxEffectDepth) {
      effectSteps = maxEvents
      return
    }
    deathDepth += 1
    try {
      resolveDeathWaves()
    } finally {
      deathDepth -= 1
      if (deathDepth === 0) for (const side of sides) {
        formation[side] = formation[side].filter(unit => present(unit) || unit === lastAttacker[side] ||
          resummons.some(({ position }) => position.after === unit))
      }
    }
  }

  function makeGolden(unit: CombatUnit, source: CombatUnit, context: EffectContext) {
    if (unit.view.golden) return
    const normal = baseStats(unit.definition, false)
    const golden = baseStats(unit.definition, true)
    const extra = unit.view.keywords.filter(keyword => !normal.keywords.includes(keyword))
    const baseKeywords = golden.keywords.filter(keyword => unit.view.keywords.includes(keyword) || !normal.keywords.includes(keyword))
    const healthGain = golden.health - normal.health
    unit.rawAttack = stat(unit.rawAttack + golden.attack - normal.attack)
    unit.maxHealth = stat(unit.maxHealth + healthGain)
    unit.view.golden = true
    unit.combat = combatEffectsWithCreation(unit.view, unit.definition)
    unit.view.health = stat(unit.view.health + healthGain)
    unit.view.attack = stat(unit.view.attack + golden.attack - normal.attack)
    unit.view.keywords = [...new Set([...baseKeywords, ...extra])]
    update(unit, true)
    emitEffect(source.view, context.trigger, 'action', [{ id: unit.view.id }], context, source.heroId)
    reconcileAuras()
  }

  function summonUndeadCreation(position: SummonPosition): CombatUnit | undefined {
    const tier = tiers[position.side]
    const primary = choose(undeadCreationOptions(tier, 'primary', undefined, true))
    const secondary = primary && choose(undeadCreationOptions(tier, 'secondary', primary.id, true))
    if (!primary || !secondary) return undefined
    const attack = primary.attack + secondary.attack
    const health = primary.health + secondary.health
    return spawn(position, { unitId: season3UnitId('BG25_HERO_100pt'), attack, health, golden: false,
      keywords: [...new Set([...primary.keywords ?? [], ...secondary.keywords ?? []])],
      creation: { primary: primary.id, secondary: secondary.id } }, health)
  }

  function startCombat(firstAttack: Side) {
    reconcileAuras()
    resolveDeaths()
    // A unit generated by a hero power is already in combat when it is summoned.
    const starters = {
      left: living('left').filter(unit => unit.definition.effects?.combatStart || unit.combat?.hooks?.some(hook => hook.trigger === 'combatStart')),
      right: living('right').filter(unit => unit.definition.effects?.combatStart || unit.combat?.hooks?.some(hook => hook.trigger === 'combatStart')),
    }
    const initialDragons = { left: dragonCount('left'), right: dragonCount('right') }
    for (const side of [firstAttack, opposite[firstAttack]]) {
      const hero = heroSources[side]
      for (const source of [...(hero ? [hero] : []), ...rewardSources[side]]) {
        runHooks(source, 'combatStart', { initialDragons: initialDragons[side] })
        resolveDeaths()
      }
    }
    const dragons = { left: dragonCount('left'), right: dragonCount('right') }
    const hasSeasonStarters = [...starters.left, ...starters.right].some(unit => !!unit.combat)
    const first = hasSeasonStarters ? firstAttack : starters.left.length && starters.right.length ? choose(sides)! : 'left'
    const count = Math.max(starters.left.length, starters.right.length)
    for (let i = 0; i < count && withinLimit(); i += 1) {
      for (const side of [first, opposite[first]]) {
        const unit = starters[side][i]
        const effect = unit?.definition.effects?.combatStart
        if (!unit || !alive(unit)) continue
        if (effect) damage(unit, effect, { trigger: 'combatStart', initialDragons: dragons[side] })
        runHooks(unit, 'combatStart', { initialDragons: dragons[side] })
        resolveDeaths()
      }
    }
  }

  function attackTarget(attacker: CombatUnit): AttackTarget | undefined {
    const livingEnemies = living(opposite[attacker.side])
    const visible = livingEnemies.filter(unit => !hasKeyword(unit, 'stealth'))
    const enemies = visible.length ? visible : livingEnemies
    if (!enemies.length) return undefined
    const taunts = enemies.filter(unit => hasKeyword(unit, 'taunt'))
    const normalTargets = taunts.length ? taunts : enemies
    if ((attacker.combat?.attackTarget ?? attacker.definition.effects?.attackTarget) === 'lowestAttack') {
      const minimum = Math.min(...enemies.map(unit => unit.view.attack))
      const targets = enemies.filter(unit => unit.view.attack === minimum)
      return {
        unit: choose(targets)!,
        changedTargets: targets.length !== normalTargets.length || targets.some((unit, index) => unit !== normalTargets[index]),
      }
    }
    return { unit: choose(normalTargets)!, changedTargets: false }
  }

  function strike(attacker: CombatUnit, { unit: target, changedTargets }: AttackTarget, extraSwing = false) {
    if (hasKeyword(attacker, 'stealth')) {
      attacker.view.keywords = attacker.view.keywords.filter(keyword => keyword !== 'stealth')
      update(attacker)
    }
    sideState[attacker.side].result.attacks += 1
    emit({ type: 'Attack', attackerId: attacker.view.id, targetId: target.view.id })
    const targets = [{ id: target.view.id }]
    if (extraSwing) emitEffect(attacker.view, 'windfury', 'action', targets)
    if (changedTargets) emitEffect(attacker.view, 'attackTarget', 'action', targets)
    const multiplier = effectValue(attacker.definition.effects?.attackMultiplier, attacker.view.golden)
    if (multiplier > 1) {
      const before = attacker.view.attack
      const gain = (multiplier - 1) * attacker.view.attack
      attacker.rawAttack = stat(attacker.rawAttack + gain)
      attacker.view.attack = stat(attacker.view.attack + gain)
      update(attacker)
      const attackGain = attacker.view.attack - before
      if (attackGain > 0) emitEffect(attacker.view, 'attackMultiplier', 'buff', [{ id: attacker.view.id, attackGain }])
    }
    delete attacker.immuneWhileAttacking
    if (sideState[target.side].secrets.size) beforeAttackedSecrets(target)
    dispatch(target.side, 'beforeAttacked', { subject: target, target: attacker })
    dispatch(attacker.side, 'beforeAttack', { subject: attacker, target })
    let excessDamage = 0
    if (alive(attacker) && alive(target)) {
      const attack = attacker.view.attack
      if (!hasKeyword(target, 'shield')) excessDamage = Math.max(0, attack - target.view.health)
      const groups: HitGroup[] = [{ hits: [
        { source: attacker, target, amount: attack },
        { source: target, target: attacker, amount: target.view.attack, retaliation: true },
      ] }]
      if (attacker.combat?.cleave || attacker.definition.effects?.cleave) {
        const neighbors = adjacentUnits(boards[target.side], target.slot)
        groups.push({
          hits: neighbors.map(target => ({ source: attacker, target, amount: attack })),
          feedback: { trigger: 'cleave' },
        })
      }
      const effect = attacker.definition.effects?.overkill
      const position = { side: attacker.side, after: attacker }
      // Overkill damage is still part of the attack. Its next target must already be alive before deathrattles.
      for (let pending = hitAll(groups, attacker); effect && pending > 0 && withinLimit(); pending -= 1) {
        if (effect.kind === 'summon') summon(attacker, effect, { trigger: 'overkill', position })
        else pending += damage(attacker, effect, { trigger: 'overkill', attacker })
      }
    }
    delete attacker.immuneWhileAttacking
    dispatch(attacker.side, 'afterAttack', { subject: attacker, target, excessDamage, beforeDeaths: true })
    resolveDeaths()
    dispatch(attacker.side, 'afterAttack', { subject: attacker, target, excessDamage })
    resolveDeaths()
  }

  function attack(attacker: CombatUnit, target: AttackTarget) {
    const swings = hasKeyword(attacker, 'megaWindfury') ? 4 : hasKeyword(attacker, 'windfury') ? 2 : 1
    strike(attacker, target)
    for (let i = 1; i < swings && withinLimit() && alive(attacker) && attacker.view.attack > 0; i += 1) {
      const nextTarget = attackTarget(attacker)
      if (!nextTarget) break
      strike(attacker, nextTarget, true)
    }
  }

  function extraAttack(attacker: CombatUnit) {
    if (!withinLimit() || !alive(attacker) || attacker.view.attack <= 0) return
    const target = attackTarget(attacker)
    if (target) attack(attacker, target)
  }

  let next = formation.left.length === formation.right.length ? choose(sides)!
    : formation.left.length > formation.right.length ? 'left' : 'right'

  function initialBoard(side: Side, original: Board): Board {
    if (!sideState[side].undeadAttack && !sideState[side].eternalKnightDeaths) return original
    return boards[side].map(unit => {
      if (!unit) return null
      restoreGlobalStats(unit)
      return structuredClone(unit.view)
    })
  }

  const initialLeft = initialBoard('left', left)
  const initialRight = initialBoard('right', right)
  startCombat(next)

  let idleTurns = 0
  for (let turn = 0; turn < maxTurns && withinLimit() && idleTurns < 2; turn += 1) {
    if (!living('left').length || !living('right').length) break
    const side = next
    next = opposite[side]
    const order = formation[side]
    const previous = lastAttacker[side]
    const start = previous ? order.indexOf(previous) + 1 : 0
    const attacker = [...order.slice(start), ...order.slice(0, start)]
      .find(unit => alive(unit) && unit.view.attack > 0)
    const target = attacker && attackTarget(attacker)
    if (!attacker || !target) {
      idleTurns += 1
      continue
    }
    idleTurns = 0
    lastAttacker[side] = attacker
    attack(attacker, target)
  }

  const remaining = { left: living('left'), right: living('right') }
  let winner: BattleView['winner'] = 'draw'
  if (withinLimit() && remaining.left.length && !remaining.right.length) winner = 'left'
  if (withinLimit() && remaining.right.length && !remaining.left.length) winner = 'right'
  let playerDamage = winner === 'draw' ? 0 : Math.min(
    options.damageCap ?? economy.damageCap, tiers[winner] +
    remaining[winner].reduce((sum, unit) => sum + tierOf(unit), 0),
  )
  if (winner !== 'draw' && playerDamage > 0) {
    const loser = opposite[winner]
    const health = sideOptions[loser]?.effectiveHealth
    if (sideOptions[loser]?.immune) playerDamage = 0
    else if (health !== undefined && playerDamage >= health) {
      triggerSecret(loser, 'TB_Bacon_Secrets_12', [], () => { playerDamage = 0 })
    }
  }
  return { left: initialLeft, right: initialRight, leftSeat, rightSeat, ghostSeat, winner, playerDamage, events }
}
