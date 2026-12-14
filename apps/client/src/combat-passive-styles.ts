import rules from '../../../design/battle-table/effect-frame-rules.js?raw'
import type { PassivePlacement } from './unit-passives'

const palettes: Record<PassivePlacement['position'], Record<string, string>> = JSON.parse(
  rules.slice(rules.indexOf('{')),
)

export const combatPassiveStyles = new Map<string, PassivePlacement>()
for (const position of ['left', 'center', 'right'] as const) {
  for (const [id, color] of Object.entries(palettes[position])) combatPassiveStyles.set(id, { position, color })
}
combatPassiveStyles.set('crewSkill', { position: 'right', color: '#efc38f' })
