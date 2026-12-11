import { CylinderGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three'
import type { Material } from 'three'
import { makeContactShadow, makeRing, NEAR_COLOR, FAR_COLOR } from './arena.ts'
import { arenaGroundHeight } from './arena-terrain'
import type { ArenaTheme } from './arena-themes'
import { Character, CharacterLibrary, disposeVisualResources } from './characters.ts'
import { HERO_FOLLOW_THROUGH_MS, HERO_RECOVERY_MS, HERO_TRAVEL_MS, HERO_WINDUP_MS } from './battle-presentation.ts'
import type { CombatHero, HeroSides, PlayerImpact } from './battle-presentation.ts'
import { heroAttack, heroBlueprint } from './hero-models.ts'
import { PaintedFigure } from './painted-figure'
import { heroIllustration } from '../harbor-content'

type Side = keyof HeroSides
type Project = (position: Vector3) => { x: number; y: number }

interface Figure {
  view: CombatHero
  character: Character | PaintedFigure
  group: Group
  stand: Group
  ghostMaterials: Material[]
}

const sides = ['near', 'far'] as const
const home = { near: new Vector3(-7.15, 0.03, 5.38), far: new Vector3(7.15, 0.03, -5.64) }
const angle = { near: 0.46, far: -0.48 }
const smooth = (x: number) => MathUtils.smoothstep(x, 0, 1)
const baseY = 0.29

export function heroStrikeProgress(since: number): number {
  return since < -HERO_TRAVEL_MS
    ? smooth((since + HERO_TRAVEL_MS + HERO_WINDUP_MS) / HERO_WINDUP_MS) * 0.44
    : MathUtils.lerp(0.44, 1, smooth((since + HERO_TRAVEL_MS) / (HERO_TRAVEL_MS + HERO_FOLLOW_THROUGH_MS)))
}

function pedestal(side: Side, theme: ArenaTheme) {
  const stand = new Group()
  const color = side === 'near' ? NEAR_COLOR : FAR_COLOR
  const { x, y, z } = home[side]
  const foundationDepth = y - arenaGroundHeight(theme.id, x, z) + 0.06
  const foundation = new Mesh(new CylinderGeometry(1.08, 1.25, foundationDepth, 10), new MeshStandardMaterial({
    color: theme.stone, roughness: 0.84, metalness: theme.id === 'machine-city' ? 0.43 : 0.09,
  }))
  foundation.position.y = 0.025 - foundationDepth / 2
  const footing = new Mesh(new CylinderGeometry(1.03, 1.17, 0.18, 10), new MeshStandardMaterial({
    color: theme.stone, roughness: 0.68, metalness: 0.24,
  }))
  footing.position.y = 0.091
  const rim = new Mesh(new CylinderGeometry(0.97, 1.04, 0.074, 10), new MeshStandardMaterial({
    color: theme.trim, roughness: 0.48, metalness: 0.48,
  }))
  rim.position.y = 0.204
  const face = new Mesh(new CylinderGeometry(0.90, 0.97, 0.04, 10), new MeshStandardMaterial({
    color: 0x3a4854, roughness: 0.67, metalness: 0.37,
  }))
  face.position.y = 0.253
  const shadow = new Mesh(new PlaneGeometry(1.47, 1.40), new MeshBasicMaterial({
    map: makeContactShadow(), color: 0x050811, transparent: true, depthWrite: false, opacity: 0.68,
  }))
  shadow.position.y = 0.277
  shadow.rotation.x = -Math.PI / 2
  const ring = makeRing(0.79, 0.858, color, 0.72)
  ring.position.y = 0.279
  stand.add(foundation, footing, rim, face, shadow, ring)
  for (let i = 0; i < 10; i += 1) {
    const theta = (i + 0.5) * Math.PI / 5
    const notch = new Mesh(new CylinderGeometry(0.038, 0.048, 0.035, 4), new MeshBasicMaterial({ color }))
    notch.position.set(Math.cos(theta) * 0.917, 0.27, Math.sin(theta) * 0.917)
    stand.add(notch)
  }
  return stand
}

export class HeroStage {
  readonly group = new Group()
  private readonly assets = new CharacterLibrary(heroBlueprint)
  private readonly figures: Partial<Record<Side, Figure>> = {}
  private readonly source = new Vector3()
  private readonly target = new Vector3()
  private readonly theme: ArenaTheme

  constructor(theme: ArenaTheme) {
    this.theme = theme
  }

  get visible() { return !!(this.figures.near || this.figures.far) }
  get paired() { return !!(this.figures.near && this.figures.far) }

  set(views: HeroSides) {
    for (const side of sides) {
      const next = views[side]
      const old = this.figures[side]
      if (old && next?.id === old.view.id && next.seat === old.view.seat && next.ghost === old.view.ghost) {
        old.view = next
        continue
      }
      this.remove(side)
      if (!next) continue
      const portrait = heroIllustration(next.id)
      const character = portrait ? new PaintedFigure(portrait, 2.57) : this.assets.create(next.id)
      if (!character) continue
      const group = new Group()
      group.position.copy(home[side])
      const stand = pedestal(side, this.theme)
      group.add(stand, character.model)
      const ghostMaterials = next.ghost && character instanceof Character ? this.tintGhost(character) : []
      this.figures[side] = { view: next, character, group, stand, ghostMaterials }
      this.group.add(group)
    }
  }

  private tintGhost(character: Character) {
    const materials = new Map<Material, Material>()
    character.model.traverse(part => {
      if (!(part instanceof Mesh) || Array.isArray(part.material)) return
      const shared = part.material as Material
      let spectral = materials.get(shared)
      if (!spectral) {
        spectral = shared.clone()
        if (spectral instanceof MeshStandardMaterial || spectral instanceof MeshBasicMaterial) spectral.color.setHex(0xa1e9ff)
        spectral.transparent = true
        spectral.depthWrite = false
        materials.set(shared, spectral)
      }
      part.material = spectral
    })
    return [...materials.values()]
  }

  private remove(side: Side) {
    const figure = this.figures[side]
    if (!figure) return
    figure.character.dispose()
    figure.group.removeFromParent()
    disposeVisualResources(figure.stand)
    for (const material of figure.ghostMaterials) material.dispose()
    delete this.figures[side]
  }

  dispose() {
    this.remove('near')
    this.remove('far')
    this.assets.dispose()
    this.group.removeFromParent()
  }

  pose(now: number, impact?: PlayerImpact, since = -Infinity, reduced = false) {
    const loser = impact?.near ? 'near' : 'far'
    for (const side of sides) {
      const figure = this.figures[side]
      if (!figure) continue
      const { character, view } = figure
      const damaged = !!impact && side === loser && since >= 0
      const striking = !!impact && side !== loser && since >= -(HERO_WINDUP_MS + HERO_TRAVEL_MS) && since < HERO_FOLLOW_THROUGH_MS && !reduced
      const fall = damaged && impact.health === 0 && (reduced || since >= 235)
      const recoil = damaged && !reduced ? Math.sin(Math.PI * Math.min(1, since / 300)) : 0
      const ghostFade = view.ghost && damaged ? (reduced ? 1 : smooth((since - 80) / 410)) : 0
      const turn = striking ? smooth((since + HERO_WINDUP_MS + HERO_TRAVEL_MS) / 185) * (1 - smooth((since - 55) / 135)) : 0
      character.model.scale.setScalar(1 - ghostFade * 0.28)
      character.model.visible = ghostFade < 1
      character.model.position.set(recoil * (side === 'near' ? -0.20 : 0.20), baseY + ghostFade * 0.55, 0)
      character.model.rotation.set(-recoil * 0.10, angle[side] + turn * (side === 'near' ? 0.43 : -0.37), recoil * (side === 'near' ? 0.17 : -0.17))
      for (const material of figure.ghostMaterials) material.opacity = 0.66 * (1 - ghostFade)
      if (character instanceof PaintedFigure) character.setFade(view.ghost ? 0.66 * (1 - ghostFade) : 1)
      const idle = reduced ? 0 : now / 1000 + (side === 'near' ? 0 : 0.54)
      if (fall) character.sample('death', reduced ? 1 : smooth((since - 235) / 285), idle)
      else if (damaged && since < 340 && !reduced) character.sample('hit', since / 340, idle)
      else if (striking) character.sample('attack', heroStrikeProgress(since), idle, heroAttack(view.id))
      else character.sample('idle', 0, idle)
    }
  }

  lens(impact: PlayerImpact, since: number, camera: { zoom: number }, project: Project, width: number, height: number) {
    const windup = smooth((since + HERO_TRAVEL_MS + HERO_WINDUP_MS) / HERO_WINDUP_MS)
    const recovery = 1 - smooth(since / HERO_RECOVERY_MS)
    let available = 1.125
    const margin = 0.05
    for (const side of sides) {
      const figure = this.figures[side]
      if (!figure) continue
      const { max, min } = figure.character.bounds
      for (const x of [min.x - 0.16, max.x + 0.16]) for (const y of [0, max.y + baseY + 0.17]) {
        const anchor = project(this.source.copy(home[side]).add(this.target.set(x, y, 0)))
        // Use the projection's center as the zoom pivot and keep each endpoint inside the frame.
        available = Math.min(available, (0.5 - margin) / Math.max(0.01, Math.abs(anchor.x / width - 0.5)),
          (0.5 - margin) / Math.max(0.01, Math.abs(anchor.y / height - 0.5)))
      }
    }
    camera.zoom = 1 + Math.max(0, available - 1) * windup * recovery
    const attacker = impact.near ? this.figures.far : this.figures.near
    if (!attacker) return undefined
    const midpoint = project(this.source.copy(attacker.group.position).add(this.target.set(0, 1.2, 0)))
    const bias = (camera.zoom - 1) * (1 - smooth((since + HERO_TRAVEL_MS) / HERO_TRAVEL_MS) * 0.6) * 0.20
    return { x: (midpoint.x / width - 0.5) * bias, y: (midpoint.y / height - 0.5) * bias }
  }

  anchor(side: Side, project: Project) {
    const figure = this.figures[side]
    return figure && project(this.source.copy(figure.group.position).add(this.target.set(0, baseY + 0.08, 0)))
  }

  effectAnchor(side: Side) {
    const figure = this.figures[side]
    return figure && { position: figure.group.position, height: figure.character.bounds.max.y + baseY }
  }

  strike(impact: PlayerImpact, project: Project) {
    const from = impact.near ? this.figures.far : this.figures.near
    const to = impact.near ? this.figures.near : this.figures.far
    if (!from || !to) return undefined
    const source = from.character.socket('cast', this.source)
    const target = to.character.socket('impact', this.target)
    if (!source || !target) return undefined
    const start = project(source)
    const end = project(target)
    return { start, end, attack: heroAttack(from.view.id), heroId: from.view.id }
  }
}
