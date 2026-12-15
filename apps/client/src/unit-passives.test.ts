import assert from 'node:assert/strict'
import test from 'node:test'
import { crewRoleNames, crewSkillText, heroRoster, keywordNames, units } from '@autobattler/content'
import { cardDesign } from './harbor-content.ts'
import { heroPowerLabel } from './presentation.ts'
import { passiveSummary, unitKeywords, unitPassives } from './unit-passives.ts'

test('cards display the skill of their own definition in addition to their voyage role', () => {
  for (const unit of Object.values(units)) {
    const { skill } = unit
    const keywords = unitKeywords(unit)
    const labels = [crewRoleNames[unit.voyage.role], ...(skill ? [skill.name] : []), ...new Set(keywords.map(keyword => keywordNames[keyword]))]
    assert.equal(passiveSummary(unitPassives({ unitId: unit.id, keywords })), labels.join('、'))
    assert.equal(cardDesign(unit.id)?.normal.rules, skill ? `${unit.text}\n「${skill.name}」${crewSkillText(skill)}` : unit.text)
  }
})

test('combat badges follow current keywords as units gain effects and lose shields', () => {
  const carrier = Object.values(units).find(unit => unit.voyage.role === 'carrier' && unit.skill)!
  const guard = Object.values(units).find(unit => unit.voyage.role === 'guard')!
  assert.equal(passiveSummary(unitPassives({ unitId: carrier.id, keywords: ['shield', 'cleave', 'cleave'] }, true)),
    ['护罩', '横扫', carrier.skill!.name].join('、'))
  assert.equal(passiveSummary(unitPassives({ unitId: carrier.id, keywords: ['cleave'] }, true)), ['横扫', carrier.skill!.name].join('、'))
  assert.deepEqual(unitPassives({ unitId: guard.id, keywords: ['taunt'] }, true).map(([,,, id]) => id),
    ['taunt', ...(guard.skill ? ['crewSkill'] : [])])
})

test('captain cards show passive status or the active preparation cost', () => {
  for (const kind of ['active', 'passive'] as const) {
    const hero = heroRoster.find(entry => entry.kind === kind)!
    assert.equal(heroPowerLabel(hero), `${hero.powerName} · ${kind === 'passive' ? '被动' : `${hero.cost} 补给`}`)
  }
})
