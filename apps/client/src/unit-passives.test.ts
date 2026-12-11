import assert from 'node:assert/strict'
import test from 'node:test'
import { units } from '@autobattler/content'
import { passiveSummary, unitKeywords, unitPassives } from './unit-passives.ts'

function printedPassives(unitId: string, combat = false) {
  return passiveSummary(unitPassives({ unitId, keywords: unitKeywords(units[unitId]) }, combat))
}

test('passive markers distinguish automatic effects from the unit’s own play and sell actions', () => {
  assert.equal(printedPassives('BG20_100'), '')
  assert.equal(printedPassives('BG20_301'), '')
  assert.equal(printedPassives('BG20_105'), '亡语')
  assert.equal(printedPassives('BG21_039'), '光环')
  assert.equal(printedPassives('BG21_002'), '复仇')
  assert.equal(printedPassives('BG20_203'), '嘲讽、上阵联动')
})

test('combat markers reflect live keywords and keep the stronger form of windfury', () => {
  const unitId = 'BG20_204'
  const keywords = unitKeywords(units[unitId], true)
  assert.equal(passiveSummary(unitPassives({ unitId, keywords }, true)), '圣盾、超级风怒、暴怒')
  assert.equal(passiveSummary(unitPassives({ unitId, keywords: ['windfury', 'megaWindfury', 'poisonous'] }, true)), '剧毒、超级风怒、暴怒')
})

test('recruit effects are available on cards and omitted during combat', () => {
  assert.equal(printedPassives('BG20_201'), '回合结束')
  assert.equal(printedPassives('BG20_201', true), '')
  assert.equal(printedPassives('BG23_000'), '塑造法术')
  assert.equal(printedPassives('BG23_009'), '塑造法术永久生效')
})

test('creations and attached deathrattles provide only their inherited mechanics', () => {
  const unit = {
    unitId: 'BG25_HERO_100pt', keywords: [] as const,
    creation: { primary: 'BG19_010', secondary: 'BG25_020' },
    deathrattles: [{ unitId: 'BG19_010', golden: false }, { unitId: 'BG21_039', golden: true }],
  }
  assert.equal(passiveSummary(unitPassives(unit)), '亡语、复生后')
  assert.equal(passiveSummary(unitPassives({ unitId: 'BG20_100', keywords: [], deathrattles: unit.deathrattles }, true)), '亡语')
})
