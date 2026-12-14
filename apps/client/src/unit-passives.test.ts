import assert from 'node:assert/strict'
import test from 'node:test'
import { crewRoleNames, crewSkillText, units } from '@autobattler/content'
import { cardDesign } from './harbor-content.ts'
import { passiveSummary, unitPassives } from './unit-passives.ts'

test('cards display the skill of their own definition in addition to their voyage role', () => {
  for (const unit of Object.values(units)) {
    const { skill } = unit
    const labels = [crewRoleNames[unit.voyage.role], ...(skill ? [skill.name] : [])]
    assert.equal(passiveSummary(unitPassives({ unitId: unit.id, keywords: [] })), labels.join('、'))
    assert.equal(cardDesign(unit.id)?.normal.rules, skill ? `${unit.text}\n「${skill.name}」${crewSkillText(skill)}` : unit.text)
  }
})

test('return-to-port roles do not clutter the combat overlay', () => {
  const carrier = units['harbor-crew-beast-2']
  const guard = units['harbor-crew-mechanical-3']
  assert.equal(passiveSummary(unitPassives({ unitId: carrier.id, keywords: [] }, true)), '苔垫护货')
  assert.equal(passiveSummary(unitPassives({ unitId: guard.id, keywords: [] }, true)), '护卫、摆臂承冲')
})
