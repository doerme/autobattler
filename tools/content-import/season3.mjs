import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { combatEffects } from '../../packages/content/source/combat-173781.mjs'
import { recruitEffects, spellEffects } from '../../packages/content/source/recruit-173781.mjs'

const content = new URL('../../packages/content/', import.meta.url)
const sourceFile = new URL('source/battlegrounds-173781-zhCN.json', content)
const build = 173781
const version = '26.0.4.173781'
const dataUrl = `https://api.hearthstonejson.com/v1/${build}/`
const cardDefsCommit = '0238602958c2a3f362858704e07db42e078dc193'
const news = 'https://hearthstone.blizzard.com/en-us/news/'
const forum = 'https://us.forums.blizzard.com/en/hearthstone/t/'
const sources = {
  enUS: { url: `${dataUrl}enUS/cards.json`, sha256: 'f0b2f2661ce1f8cd2a3c1bb55828e83a4cb4b7249af6b8f9f2f68a6492647b6e' },
  zhCN: { url: `${dataUrl}zhCN/cards.json`, sha256: '60da1d9ceca0407b0c3d8776ff3a2fd3be4ffdd308a9940ddfacfa273923aa4d' },
  cardDefs: {
    url: `${dataUrl}CardDefs.xml`,
    mirror: `https://raw.githubusercontent.com/HearthSim/hsdata/${cardDefsCommit}/CardDefs.xml`,
    sha256: '69f27dfeb31714720fa3011ce1e04b5b5cc663b7e2ead5ec8ba57d5227517130',
  },
  cardTags: { url: 'https://github.com/HearthSim/python-hearthstone/blob/master/hearthstone/enums.py' },
  buildAnUndead: { url: 'https://hearthstone.wiki.gg/wiki/Battlegrounds/Build-An-Undead' },
  '17.4': { date: '2020-06-09', url: `${news}23440114/17-4-patch-notes` },
  '23.6.3': { date: '2022-07-14', url: `${forum}2363-patch-notes/91104` },
  season3Announcement: { date: '2023-01-10', url: `${news}23892224/announcing-battlegrounds-season-3` },
  '25.2': { build: 162867, date: '2023-01-17', url: `${news}23892225/25-2-patch-notes` },
  buddies: { date: '2023-03-07', url: `${news}23913672/battlegrounds-is-bringing-back-buddies` },
  '25.6': { build: 168788, date: '2023-03-14', url: `${news}23921496/25-6-patch-notes` },
  '25.6.1': { date: '2023-03-17', url: `${forum}2561-patch-notes/104261` },
  '25.6.2': { build: 170126, date: '2023-03-23', url: `${news}23921500/25-6-2-patch-notes` },
  '25.6.3': { date: '2023-03-28', url: `${forum}2563-patch-notes/104774` },
  aprilFools: { date: '2023-04-01', url: `${news}23921493/26-0-patch-notes-v3-final-final2-pr-edit-final/` },
  ogreForum: { date: '2023-04-01', url: `${forum}260-patch-notesv3finalfinal2preditfinal/104960/7` },
  ogreArchive: {
    date: '2023-04-01',
    url: 'https://hearthstone.fandom.com/api.php?action=parse&oldid=760573&prop=wikitext&format=json',
  },
  ogreInGame: { date: '2023-04-02', url: 'https://www.reddit.com/r/BobsTavern/comments/129cu3c/what_is_this/' },
  poolArchive: {
    date: '2023-03-28',
    url: 'https://hearthstone.fandom.com/api.php?action=parse&oldid=759961&prop=wikitext&format=json',
  },
  '26.0': { build: 170824, date: '2023-04-04', url: `${news}23934449/26-0-patch-notes` },
  '26.0.1': { date: '2023-04-07', url: `${forum}2601-patch-notes/105294` },
  '26.0.2': { build: 172421, date: '2023-04-14', url: `${news}23935319/26-0-2-patch-notes` },
  '26.0.3': { date: '2023-04-19', url: `${forum}2603-patch-notes/106272` },
  '26.0.4': { build, date: '2023-04-27', url: `${news}23935323/26-0-4-patch-notes` },
  '26.2': { build: 174258, date: '2023-05-09', url: `${news}23935322/26-2-patch-notes` },
  '26.2KnownIssues': { date: '2023-05-08', url: `${forum}262-known-issues/107205` },
}

// BACON_SUBSET tags describe lobby eligibility. CARDRACE tags describe the card's types.
const raceTags = {
  1594: 'BEAST', 1593: 'DEMON', 1591: 'DRAGON', 1688: 'ELEMENTAL', 1595: 'MECHANICAL',
  1592: 'MURLOC', 2272: 'NAGA', 1596: 'PIRATE', 1845: 'QUILBOAR', 2347: 'UNDEAD',
}
const minionRaces = Object.values(raceTags).sort()
const allRaces = new Set([...minionRaces, 'ALL'])

const corrections = {
  BG_CS2_200: {
    inShop: false, sources: ['cardDefs', 'ogreArchive', 'ogreForum', 'ogreInGame'],
    note: 'The contemporaneous April 1 wiki revision calls it an April Fools exclusive, and players reported seeing it during that event. The pool flag survives in both 26.0.4 and 26.2. The source retains the original 6/7 and golden 6/7 records.',
  },
  BG21_HERO_030: {
    armor: 17, sources: ['26.0.3', '26.0.4'],
    note: 'The 26.0.3 server hotfix announced 17 Armor. Client data contains 20, the older 25.6.1 value, and 26.0.4 does not list a further change.',
  },
  BG20_HERO_282p: {
    kind: 'passive', sources: ['cardDefs'],
    note: 'Fragrant Phylactery resolves automatically at the start of combat. Its text omits the Passive heading.',
  },
  TB_BaconShop_HERO_14: {
    highRankArmor: 10, sources: ['26.0.2', '26.0.4'],
    note: 'The April 14 patch set Armor to 10. April 27 raises lower ranks to 16 and explicitly leaves higher ranks unchanged.',
  },
  TB_BaconShop_HERO_23: {
    excludedRaces: ['BEAST'], sources: ['23.6.3', '25.6', '26.2'],
    note: '25.6 confirms the Beast-lobby ban. 26.2 explicitly removes it at the start of Season 4.',
  },
  TB_BaconShop_HERO_93: {
    sources: ['cardDefs', '26.2'],
    note: 'Season 3 CardDefs restricts N’Zoth to lobbies with at least one of Beast, Demon, Mech, or Undead. Both the tags and the restriction were removed for Season 4.',
  },
  TB_BaconShop_HERO_76_Buddy: {
    sources: ['cardDefs', '25.6'],
    note: 'The normal Spirit of Air is Tier 3. Its golden card has a Tier 4 client tag. The published Buddy tier and purchase cost use Tier 3.',
  },
  BG20_205: {
    sources: ['cardDefs'],
    note: 'Agamaggan is a Beast with BACON_SUBSET_QUILLBOAR. Its lobby eligibility uses Quilboar; its card type is Beast.',
  },
  TB_BaconUps_125: {
    sources: ['cardDefs', 'enUS', 'zhCN'],
    note: 'The golden Rabid Saurolisk points to absent dbfId 626162 in CardDefs. The localized JSON backlinks point to 62162, whose normal card explicitly links to this golden card.',
  },
}

const rules = {
  minionRaces,
  activeRacesPerLobby: 5,
  multiRacePoolMatch: 'any',
  sharedPoolCopiesByTier: [15, 15, 13, 11, 9, 7],
  sharedPoolCopiesSource: 'poolArchive',
  damageCap: { amount: 15, endsAfterTurnReached: 8, requiresElimination: true },
  questsInAllLobbies: false,
  buddies: {
    purchases: [1, 2], initialCosts: [11, 13, 15, 17, 19, 21], resetCosts: [13, 15, 17, 19, 21, 23],
    winOrTieDiscount: 3, lossDiscount: 2,
    sharedDiscovery: {
      sourceIds: ['BG22_404', 'BG25_HERO_105p'],
      excludedBuddyIds: [
        'TB_BaconShop_HERO_25_Buddy', 'TB_BaconShop_HERO_42_Buddy',
        'TB_BaconShop_HERO_72_Buddy', 'TB_BaconShop_HERO_15_Buddy',
      ],
      sources: ['25.6', '25.6.2', '25.6.3', '26.0.1'],
      note: 'These are the published exclusions. Contemporary accounts describe tier limits and other eligibility rules whose complete server list is unavailable.',
    },
  },
  heroPowerUnlocks: { BG25_HERO_105p: 2 },
  undeadCreation: {
    primary: ['BG_ICC_099', 'BG26_RLK_833', 'BG_RLK_957', 'BG26_RLK_824', 'BG26_tt_004', 'BG25_005', 'BG26_GIL_513',
      'BG26_LOOT_534', 'BG_GIL_681', 'BG25_010', 'BG_LOE_012', 'BG25_014', 'BG25_009', 'BG26_ICC_065', 'BG26_ICC_027', 'BG26_GIL_616'],
    secondary: ['BG25_001', 'BG_EX1_059', 'BG_RLK_958', 'BG_ICC_094', 'BG_ULD_205', 'BG26_OG_248', 'BG_ULD_275',
      'BG26_ICC_026', 'BG26_FP1_005', 'BG26_ICC_028', 'BG25_004', 'BG26_CFM_636', 'BG26_RLK_119', 'BT_703t', 'BG_ULD_721', 'BG_ICC_032'],
    sources: ['25.2', 'buildAnUndead', '26.0.2'],
    festergutExcluded: ['BG_ICC_099'],
  },
  shadyAristocratQuestDifficulty: { sources: ['26.0.2', '26.0.3', '26.0.4'], note: 'Blizzard announced increases without publishing thresholds.' },
  sourceKeys: ['17.4', '25.2', 'buddies', '25.6', '26.0.4', '26.2'],
}

// Generated minions used by late Season 3 cards, Buddies, hero powers, Secrets, and Undead creations.
const tokenIds = [
  'BG19_010t', 'BG22_HERO_001p_t1et', 'BG22_HERO_305t', 'BG23_353_Gt',
  'BG23_HERO_201pt', 'BG23_HERO_201pt2', 'BG23_HERO_201pt3', 'BG23_HERO_201pt4', 'BG23_HERO_201pt5', 'BG23_HERO_201pt6',
  'BG25_010t', 'BG25_309t', 'BG25_807t', 'BG25_807t2', 'BG25_807t3', 'BG25_HERO_100pt',
  'BG_AV_309t', 'BG_BOT_312t', 'BG_BRM_006t', 'BG_CFM_315t', 'BG_CFM_316t', 'BG_CS2_065',
  'BG_DMF_533t', 'BG_EX1_170', 'BG_EX1_554t', 'BG_EX1_556t', 'BG_ICC_026t', 'BG_RLK_833t',
  'BGS_029', 'BGS_061t', 'BGS_115t', 'TB_BaconShop_HP_022t', 'TB_BaconShop_HP_033t', 'TB_BaconShop_HP_105t',
  // Darkmoon Prizes and the non-shop components available to Build-An-Undead.
  'BG_SCH_149', 'BG26_CFM_636', 'BG26_FP1_005', 'BG26_GIL_513', 'BG26_GIL_616', 'BG26_ICC_026',
  'BG26_ICC_027', 'BG26_ICC_028', 'BG26_ICC_065', 'BG26_LOOT_534', 'BG26_OG_248', 'BG26_RLK_117',
  'BG26_RLK_119', 'BG26_RLK_824', 'BG26_RLK_833', 'BG26_tt_004', 'BG26_ULD_274',
  'BG_ICC_099', 'BG_RLK_538', 'BG_RLK_957', 'BG_RLK_958', 'BG_ULD_205', 'BG_ULD_275', 'BG_ULD_721',
  'BG_EX1_059', 'BG_GIL_681', 'BG_ICC_032', 'BG_ICC_094', 'BG_LOE_012', 'BT_703t',
  'GIL_616t', 'GIL_616t2',
]
const attachmentIds = ['BG21_HERO_030p', 'BG22_HERO_001p_t1e']
const attachedCombatEffects = {
  BG21_HERO_030p: { deathrattle: [{ kind: 'summon', pool: { tier: 'lowerThanSource' }, count: 1 }] },
}
const unitEffects = {
  BG_LOE_077: { multipliers: { battlecry: [2, 3] } },
}
const specificSpellIds = new Set([
  'BG20_GEM', 'BG20_HERO_202pt', 'BG22_BuddySpell', 'BG22_BuddySpell_2', 'EX1_014t',
  'TB_BaconShop_HP_008a', 'TB_BaconShop_HP_038t', 'TB_BaconShop_HP_047t', 'TB_BaconShop_HP_080t',
  'TB_BaconShop_HP_101t2', 'TB_BaconShop_Triples_01',
  'BG24_Reward_715t', 'BG24_Reward_715t2', 'BG24_Reward_715t3', 'BG24_Reward_715t4', 'BG24_Reward_718t', 'BG24_Reward_719t',
])

// The UI target categories describe the initial minion selection. Other choices use hero-specific handlers.
const powerTargets = {
  BG20_HERO_101p: 'shop', BG20_HERO_201p: 'any', BG20_HERO_201p2: 'any', BG20_HERO_301p: 'board',
  BG21_HERO_020p: 'any', BG21_HERO_030p: 'owned', BG25_HERO_103p: 'board',
  TB_BaconShop_HP_001: 'board', TB_BaconShop_HP_010: 'board', TB_BaconShop_HP_011: 'shop',
  TB_BaconShop_HP_014: 'shop', TB_BaconShop_HP_022: 'board', TB_BaconShop_HP_024: 'board',
  TB_BaconShop_HP_036: 'board', TB_BaconShop_HP_040: 'board', TB_BaconShop_HP_046: 'board',
  TB_BaconShop_HP_052: 'any', TB_BaconShop_HP_068: 'shop', TB_BaconShop_HP_075: 'board',
  TB_BaconShop_HP_084: 'board', TB_BaconShop_HP_085: 'board', TB_BaconShop_HP_702: 'board',
}

const keywordByTag = {
  TAUNT: 'taunt', DIVINE_SHIELD: 'shield', POISONOUS: 'poisonous', REBORN: 'reborn',
  WINDFURY: 'windfury', MEGA_WINDFURY: 'megaWindfury', CHARGE: 'charge', MODULAR: 'magnetic', STEALTH: 'stealth',
}
const keywordByCardText = {
  Taunt: 'taunt', 'Divine Shield': 'shield', Poisonous: 'poisonous', Reborn: 'reborn',
  Windfury: 'windfury', 'Mega-Windfury': 'megaWindfury', Charge: 'charge', Magnetic: 'magnetic', Stealth: 'stealth',
}
const leadingKeyword = new RegExp(`^(${Object.keys(keywordByCardText).join('|')})(?=$|[\\s,.])`)

const serialize = data => `${JSON.stringify(data, null, 2)}\n`
const normalizeText = (text = '') => text
  .replace(/\[x\]|<\/?[biu]>/g, '')
  .replace(/(^|\n)_+/g, '$1')
  .replace(/^(被动)\s*\n/u, '$1：')
  .replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/gu, '$1')
  .replace(/\s+/g, ' ')
  .trim()

function textVariants(text) {
  if (!text?.includes('@')) return [text]
  // Some CardDefs texts append a second complete string after @. Most @ characters are numeric placeholders.
  const prefix = normalizeText(text).slice(0, 9)
  const split = [...text.matchAll(/@/g)].find(({ index }) => normalizeText(text.slice(index + 1)).startsWith(prefix))
  return split ? [text.slice(0, split.index), text.slice(split.index + 1)] : [text]
}

function displayText(text = '', scriptData = {}) {
  return normalizeText(text)
    .replace(/\$(?=\d)/g, '')
    .replace(/\{(\d+)\}/g, (placeholder, index) => scriptData[Number(index) + 2] ?? placeholder)
}

function decodedXml(text) {
  return text.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, (_, entity) => {
    if (entity.startsWith('#x')) return String.fromCodePoint(Number.parseInt(entity.slice(2), 16))
    if (entity.startsWith('#')) return String.fromCodePoint(Number(entity.slice(1)))
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[entity]
  })
}

function verifiedFile(directory, name, source) {
  const bytes = readFileSync(join(directory, `${build}-${name}`))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), source.sha256, `Unexpected hash for ${name}`)
  return bytes.toString('utf8')
}

function parseCardDefs(xml, cards) {
  assert.match(xml, /<CardDefs build="173781">/)
  const defs = new Map()
  for (const [, id, dbfId, body] of xml.matchAll(/<Entity CardID="([^"]+)" ID="(\d+)"[^>]*>([\s\S]*?)<\/Entity>/g)) {
    const card = cards.get(id)
    assert.equal(card?.dbfId, Number(dbfId), `CardDefs and cards.json disagree for ${id}`)
    if (!['MINION', 'HERO', 'HERO_POWER', 'SPELL', 'BATTLEGROUND_QUEST_REWARD', 'GAME_MODE_BUTTON'].includes(card.type) &&
        !attachmentIds.includes(id)) continue
    const tags = {}
    let enUS
    let zhCN
    for (const [, attributes, localized] of body.matchAll(/<Tag\s+([^>]+?)(?:\/>|>([\s\S]*?)<\/Tag>)/g)) {
      const tag = Number(attributes.match(/\benumID="(\d+)"/)?.[1])
      if (tag === 184 && localized) {
        enUS = decodedXml(localized.match(/<enUS>([\s\S]*?)<\/enUS>/)?.[1] ?? '')
        zhCN = decodedXml(localized.match(/<zhCN>([\s\S]*?)<\/zhCN>/)?.[1] ?? '')
      }
      const value = attributes.match(/\bvalue="(-?\d+)"/)
      if (value) tags[tag] = Number(value[1])
    }
    defs.set(id, { tags, enUS, zhCN })
  }
  return defs
}

function eligibility(tags) {
  return Object.entries(raceTags).filter(([tag]) => tags[tag] === 1).map(([, race]) => race).sort()
}

function localizedText(seen, raw) {
  const [base, dynamic] = textVariants(raw)
  const joinedVariants = dynamic !== undefined && seen !== undefined && seen.length > Math.max(base.length, dynamic.length) + 10
  const text = joinedVariants ? base : seen ?? base ?? ''
  const template = /[@{}]|\$\d/.test(dynamic ?? base ?? '') ? dynamic ?? base : undefined
  return { text, template }
}

function sourceCard(card, chinese, def) {
  const { tags } = def
  assert.equal(card.dbfId, chinese.dbfId, `${card.id} locale dbfId differs`)
  for (const [field, tag] of [['attack', 47], ['health', 45], ['techLevel', 1440], ['armor', 292]]) {
    if (card[field] !== undefined || tags[tag] !== undefined) {
      assert.equal(card[field] ?? 0, tags[tag] ?? 0, `${card.id} ${field} differs between CardDefs and cards.json`)
    }
  }
  const en = localizedText(card.text, def.enUS)
  const zh = localizedText(chinese.text, def.zhCN)
  const scriptData = Object.fromEntries(Object.entries(tags).filter(([tag]) => Number(tag) <= 7))
  const poolRaces = eligibility(tags)
  return {
    id: card.id, dbfId: card.dbfId, type: card.type, set: card.set,
    name: chinese.name, nameEn: card.name, text: zh.text, textEn: en.text,
    ...(zh.template && { textTemplate: zh.template }), ...(en.template && { textTemplateEn: en.template }),
    ...(Object.keys(scriptData).length > 0 && { scriptData }),
    ...(card.race && { race: card.race }), ...(card.races && { races: card.races }),
    ...(poolRaces.length > 0 && { poolRaces }),
    ...(card.attack !== undefined && { attack: card.attack }), ...(card.health !== undefined && { health: card.health }),
    ...(tags[1440] && { tier: tags[1440] }), ...(card.cost !== undefined && { cost: card.cost }),
    ...(card.elite || card.rarity === 'LEGENDARY' ? { legendary: true } : {}),
    ...(card.mechanics?.length && { mechanics: card.mechanics }),
    ...(tags[189] && { windfuryTag: tags[189] }), ...(tags[1531] && { startOfCombatTag: true }),
    ...(tags[2859] && { magneticToRaceTag: tags[2859] }),
    ...(card.referencedTags?.length && { referencedTags: card.referencedTags }),
    ...(tags[1456] === 1 && { poolMinion: true }), ...(tags[1491] === 1 && { selectableHero: true }),
    ...(tags[2154] === 1 && { buddy: true }), ...(tags[12] === 1 && { golden: true }),
    ...(tags[1429] && { premiumDbfId: tags[1429] }), ...(tags[1471] && { normalDbfId: tags[1471] }),
    ...(card.battlegroundsNormalDbfId && card.battlegroundsNormalDbfId !== tags[1471] && {
      jsonNormalDbfId: card.battlegroundsNormalDbfId,
    }),
    ...(tags[380] && { powerDbfId: tags[380] }), ...(tags[2130] && { buddyDbfId: tags[2130] }),
    ...(tags[2376] && { baseHeroDbfId: tags[2376] }), ...(tags[2519] && { nextPowerDbfId: tags[2519] }),
    ...(tags[2359] > 1 && { spellcraftDbfId: tags[2359] }),
    ...(tags[292] !== undefined && { clientArmor: tags[292] }), ...(tags[2954] !== undefined && { clientLowerRankArmor: tags[2954] }),
    ...(card.hideCost && { hideCost: true }), ...(card.battlegroundsDarkmoonPrizeTurn && { prizeTier: card.battlegroundsDarkmoonPrizeTurn }),
    ...(card.id.startsWith('BG24_Quest_') && tags[2466] === 1 && { questGoal: tags[535] }),
    ...(card.type === 'BATTLEGROUND_QUEST_REWARD' && tags[2641] === 1 && {
      rewardDifficulty: tags[2467], ...(tags[2645] && { rewardAvailability: tags[2645] }),
    }),
  }
}

function extractSeason3(directory) {
  const enCards = JSON.parse(verifiedFile(directory, 'enUS.json', sources.enUS))
  const zhCards = JSON.parse(verifiedFile(directory, 'zhCN.json', sources.zhCN))
  const enById = new Map(enCards.map(card => [card.id, card]))
  const zhById = new Map(zhCards.map(card => [card.id, card]))
  const enByDbfId = new Map(enCards.map(card => [card.dbfId, card]))
  const defs = parseCardDefs(verifiedFile(directory, 'hsjson-CardDefs.xml', sources.cardDefs), enById)
  const fromDbf = dbfId => enByDbfId.get(dbfId)?.id
  const selected = new Set([...tokenIds, ...attachmentIds])
  const shop = []
  const heroes = []
  for (const [id, { tags }] of defs) {
    const card = enById.get(id)
    assert.equal(tags[1456] === 1, Boolean(card.isBattlegroundsPoolMinion), `Pool flag disagrees for ${id}`)
    assert.equal(tags[1491] === 1, Boolean(card.battlegroundsHero), `Hero flag disagrees for ${id}`)
    assert.equal(tags[2154] === 1, Boolean(card.isBattlegroundsBuddy), `Buddy flag disagrees for ${id}`)
    if (tags[1456] === 1) shop.push(id)
    if (tags[1491] === 1) heroes.push(id)
  }
  assert.equal(shop.length, 193)
  assert.equal(heroes.length, 92)
  const heroDbfIds = new Set(heroes.map(id => enById.get(id).dbfId))
  const buddies = heroes.map(id => fromDbf(defs.get(id).tags[2130]))
  assert.equal(new Set(buddies).size, heroes.length)
  for (const id of [...shop, ...buddies, ...heroes]) selected.add(id)

  for (const id of [...selected]) {
    const { tags } = defs.get(id)
    if (tags[1429]) selected.add(fromDbf(tags[1429]))
  }
  const minions = [...selected].filter(id => enById.get(id).type === 'MINION')
  const spells = []
  const heroPowers = []
  const quests = []
  for (const card of enCards) {
    if (card.type === 'HERO_POWER' && heroDbfIds.has(defs.get(card.id).tags[2376])) heroPowers.push(card.id)
    if (card.type === 'SPELL' && (specificSpellIds.has(card.id) || card.id.startsWith('BGS_Treasures_') ||
        card.id.startsWith('TB_Bacon_Secrets_') || card.id.startsWith('BG22_HERO_001p_t') ||
        minions.some(id => card.id.startsWith(`${id}t`) || card.id.startsWith(`${id}_t`)))) spells.push(card.id)
    if (card.id.startsWith('BG24_Quest_') && card.type === 'SPELL' && card.id !== 'BG24_Quest_Bob') quests.push(card.id)
    if (card.id.startsWith('BG24_Reward_') && card.type === 'BATTLEGROUND_QUEST_REWARD') selected.add(card.id)
  }
  const tavernButtons = [2, 3, 4, 5, 6].map(level => `TB_BaconShopTechUp0${level}_Button`)
  for (const id of [...spells, ...heroPowers, ...quests, ...tavernButtons]) selected.add(id)
  for (const id of [...selected]) {
    for (const dbfId of [defs.get(id).tags[1471], enById.get(id).battlegroundsNormalDbfId]) {
      const normalId = fromDbf(dbfId)
      if (normalId) selected.add(normalId)
    }
  }
  const cards = [...selected].sort().map(id => sourceCard(enById.get(id), zhById.get(id), defs.get(id)))
  return {
    schemaVersion: 1, season: 3, build, version, liveFrom: '2023-04-27', supersededOn: '2023-05-09',
    sources, rules: { ...rules, tavernUpgradeCosts: tavernButtons.map(id => defs.get(id).tags[48]) }, corrections,
    tokens: [...tokenIds].sort(), attachments: attachmentIds, spells: spells.sort(), quests: quests.sort(), cards,
  }
}

function peelKeywords(text) {
  const words = []
  for (let match = leadingKeyword.exec(text); match; match = leadingKeyword.exec(text)) {
    words.push(keywordByCardText[match[1]])
    text = text.slice(match[0].length).replace(/^[,.\s]+/, '')
  }
  return { words, text }
}

function keywords(card) {
  // Several minions receive their printed keywords through card rules rather than a base stat tag.
  const words = new Set([
    ...(card.mechanics ?? []).map(tag => keywordByTag[tag]).filter(Boolean),
    ...peelKeywords(normalizeText(card.textEn)).words,
  ])
  if (card.windfuryTag === 3) words.add('megaWindfury')
  if (words.has('megaWindfury')) words.delete('windfury')
  return Object.values(keywordByTag).filter(word => words.has(word))
}

function unitDefinition(row, premium, isRecruit, attachment = false) {
  const races = row.races ?? (row.race ? [row.race] : [])
  const extraRaces = isRecruit ? row.poolRaces?.filter(race => !races.includes(race)) : undefined
  const normalKeywords = keywords(row)
  const goldenKeywords = premium && keywords(premium)
  const recruit = recruitEffects[row.id]
  const combat = combatEffects[row.id] ?? attachedCombatEffects[row.id]
  assert.ok(attachment || row.type === 'MINION', `${row.id} is not a minion`)
  assert.ok(races.every(race => allRaces.has(race)), `${row.id} has an unknown minion race`)
  assert.ok(attachment || Number.isInteger(row.attack) && Number.isInteger(row.health), `${row.id} is missing combat stats`)
  assert.ok(!isRecruit || row.tier >= 1 && row.tier <= 6, `${row.id} is missing its Tavern Tier`)
  assert.ok(!premium || premium.type === 'MINION' && Number.isInteger(premium.attack) && Number.isInteger(premium.health), `${row.id} has an invalid golden card`)
  return {
    id: row.id, sourceId: row.id, dbfId: row.dbfId,
    name: normalizeText(row.name), text: displayText(row.text, row.scriptData),
    tier: row.tier ?? 1, race: row.race ?? races[0] ?? 'NONE', ...(races.length > 0 && { races }),
    ...(extraRaces?.length && { requiredRaces: extraRaces, poolRaces: row.poolRaces }),
    attack: row.attack ?? 0, health: row.health ?? 1, keywords: normalKeywords,
    ...(row.cost !== undefined && { manaCost: row.cost }), ...(row.legendary && { legendary: true }),
    ...(row.buddy && { buddy: true }), ...(row.golden && { nativeGolden: true }),
    ...(unitEffects[row.id] && { effects: unitEffects[row.id] }),
    ...(recruit && { recruitEffects: recruit }),
    ...(combat && { combatEffects: combat }),
    ...(attachment && { attachment: true }),
    ...(row.textTemplate && { textTemplate: normalizeText(row.textTemplate) }),
    ...(premium && {
      goldenId: premium.id, goldenDbfId: premium.dbfId,
      goldenAttack: premium.attack, goldenHealth: premium.health,
      ...(premium.tier !== undefined && premium.tier !== row.tier && { goldenTier: premium.tier }),
      goldenText: displayText(premium.text, premium.scriptData),
      ...(premium.textTemplate && { goldenTextTemplate: normalizeText(premium.textTemplate) }),
      ...(goldenKeywords.join(',') !== normalKeywords.join(',') && { goldenKeywords }),
    }),
  }
}

function validateShopEffects(rows, cardsByDbfId) {
  const missing = new Set()
  for (const row of rows) {
    const recruit = recruitEffects[row.id]
    const combat = combatEffects[row.id]
    for (const card of [row, cardsByDbfId.get(row.premiumDbfId)]) {
      const mechanics = new Set(card.mechanics ?? [])
      const { text } = peelKeywords(normalizeText(card.textEn))
      if (mechanics.has('BATTLECRY') && !recruit?.battlecry) missing.add(`${row.id} Battlecry`)
      if (mechanics.has('DEATHRATTLE') && !combat?.deathrattle?.length) missing.add(`${row.id} Deathrattle`)
      if (mechanics.has('AVENGE') && !combat?.hooks?.some(hook => hook.avenge)) missing.add(`${row.id} Avenge`)
      if (mechanics.has('FRENZY') && !combat?.hooks?.some(hook => hook.frenzy)) missing.add(`${row.id} Frenzy`)
      if (card.startOfCombatTag && !combat?.hooks?.some(hook => hook.trigger === 'combatStart')) missing.add(`${row.id} Start of Combat`)
      if (card.spellcraftDbfId && !recruit?.spellcraft) missing.add(`${row.id} Spellcraft`)
      if (text && !recruit && !combat && !unitEffects[row.id] &&
          !(row.races?.includes('ALL') && /^This has all minion types[.!]?$/i.test(text))) {
        missing.add(`${row.id} text`)
      }
    }
  }
  assert.equal(missing.size, 0, `Season 3 recruit effects missing: ${[...missing].join(', ')}`)
}

function validateEffectReferences(value, units, spells) {
  if (!value || typeof value !== 'object') return
  for (const [key, entry] of Object.entries(value)) {
    if (key === 'unitId') assert.ok(units.has(entry) || spells.has(entry), `Unresolved Season 3 card ${entry}`)
    if (key === 'unitIds') for (const id of entry) assert.ok(units.has(id), `Unresolved Season 3 minion ${id}`)
    if (key === 'spellId') assert.ok(spells.has(entry), `Unresolved Season 3 spell ${entry}`)
    if (key === 'spellcraft' && Array.isArray(entry)) {
      for (const id of entry) assert.ok(spells.has(id), `Unresolved Season 3 Spellcraft spell ${id}`)
    }
    validateEffectReferences(entry, units, spells)
  }
}

function powerDefinition(row, unlockTier, correction) {
  const passive = correction?.kind === 'passive' || row.hideCost || /^Passive\b/i.test(normalizeText(row.textEn))
  return {
    powerId: row.id, powerDbfId: row.dbfId, powerName: normalizeText(row.name),
    description: displayText(row.text, row.scriptData),
    ...(row.textTemplate && { descriptionTemplate: normalizeText(row.textTemplate) }),
    ...(passive ? { kind: 'passive' } : { kind: 'active', cost: row.cost ?? 0, target: powerTargets[row.id] ?? 'none' }),
    ...(unlockTier && { unlockTier }),
  }
}

function heroDefinition(row, buddy, power, override, powerOverride, unlockTier) {
  assert.equal(row.type, 'HERO', `${row.id} is not a hero`)
  assert.ok(buddy?.buddy && !buddy.golden && power?.type === 'HERO_POWER', `${row.id} has an unresolved power or Buddy`)
  assert.equal(power.baseHeroDbfId, row.dbfId, `${row.id} Hero Power belongs to another hero`)
  const armor = override?.armor ?? row.clientLowerRankArmor ?? row.clientArmor ?? 0
  const highRankArmor = override?.highRankArmor ?? (row.clientLowerRankArmor !== undefined ? row.clientArmor : undefined)
  return {
    id: row.id, dbfId: row.dbfId, name: normalizeText(row.name), health: row.health, armor,
    ...(highRankArmor !== undefined && { highRankArmor }), buddyId: buddy.id,
    ...powerDefinition(power, unlockTier, powerOverride),
    ...(row.poolRaces?.length && { requiredRaces: row.poolRaces }),
    ...(override?.excludedRaces && { excludedRaces: override.excludedRaces }),
  }
}

function validateSource(source) {
  assert.equal(source.build, build)
  assert.equal(source.version, version)
  const ids = new Set()
  const dbfIds = new Set()
  for (const card of source.cards) {
    assert.match(card.id, /^[A-Za-z0-9_]+$/)
    assert.ok(Number.isInteger(card.dbfId) && card.dbfId > 0, `Invalid dbfId for ${card.id}`)
    assert.ok(!ids.has(card.id) && !dbfIds.has(card.dbfId), `Duplicate Season 3 card or dbfId for ${card.id}`)
    assert.ok(card.name && card.nameEn, `Missing localized names for ${card.id}`)
    ids.add(card.id)
    dbfIds.add(card.dbfId)
  }
  for (const card of source.cards) {
    for (const key of ['premiumDbfId', 'powerDbfId', 'buddyDbfId', 'baseHeroDbfId', 'nextPowerDbfId', 'spellcraftDbfId']) {
      assert.ok(!card[key] || dbfIds.has(card[key]), `Missing ${key} of ${card.id}`)
    }
    assert.ok(!card.normalDbfId || dbfIds.has(card.normalDbfId) || dbfIds.has(card.jsonNormalDbfId), `Missing normal card of ${card.id}`)
  }
}

export function importSeason3(check) {
  const source = JSON.parse(readFileSync(sourceFile, 'utf8'))
  validateSource(source)
  const byId = new Map(source.cards.map(row => [row.id, row]))
  const byDbf = new Map(source.cards.map(row => [row.dbfId, row]))
  const load = id => {
    assert.ok(byId.has(id), `Missing Season 3 card ${id}`)
    return byId.get(id)
  }
  const definition = (row, isRecruit = false) => unitDefinition(row, byDbf.get(row.premiumDbfId), isRecruit)
  const roster = source.cards.filter(row => row.poolMinion && source.corrections[row.id]?.inShop !== false)
  const recruits = roster.map(row => definition(row, true))
  const heroes = source.cards.filter(row => row.selectableHero).map(row => {
    const power = byDbf.get(row.powerDbfId)
    return heroDefinition(row, byDbf.get(row.buddyDbfId), power, source.corrections[row.id],
      source.corrections[power?.id], source.rules.heroPowerUnlocks[power?.id])
  })
  const buddyIds = new Set(heroes.map(hero => hero.buddyId))
  const buddies = source.cards.filter(row => buddyIds.has(row.id)).map(row => definition(row))
  const tokens = [...source.tokens.map(id => definition(load(id))), ...source.attachments.map(id => unitDefinition(load(id), undefined, false, true))]
  const spells = source.spells.map(id => {
    const row = load(id)
    return {
      id, dbfId: row.dbfId, name: normalizeText(row.name), text: displayText(row.text, row.scriptData),
      ...(row.textTemplate && { textTemplate: normalizeText(row.textTemplate) }),
      ...(row.prizeTier && { prizeTier: row.prizeTier }),
      ...(spellEffects[id] && { ...spellEffects[id] }),
    }
  })
  const quests = source.quests.map(load).filter(row => row.questGoal).map(row => ({
    id: row.id, name: normalizeText(row.name), text: normalizeText(row.text), goal: row.questGoal,
  }))
  const rewards = source.cards.filter(row => row.rewardDifficulty).map(row => ({
    id: row.id, name: normalizeText(row.name), text: normalizeText(row.text), difficulty: row.rewardDifficulty,
    ...(row.rewardAvailability && { availability: row.rewardAvailability }),
  }))
  assert.equal(quests.length, 14)
  assert.equal(rewards.length, 32)
  const primaryPowers = new Set(heroes.map(hero => hero.powerId))
  const heroPowers = source.cards.filter(row => row.type === 'HERO_POWER' && !primaryPowers.has(row.id))
    .map(row => ({
      ...powerDefinition(row, source.rules.heroPowerUnlocks[row.id], source.corrections[row.id]),
      heroId: byDbf.get(row.baseHeroDbfId)?.id,
    }))
  const byTier = [1, 2, 3, 4, 5, 6].map(tier => recruits.filter(row => row.tier === tier).length)
  assert.deepEqual(byTier, [24, 32, 35, 40, 34, 27])
  assert.equal(heroes.length, 92)
  assert.equal(new Set(heroes.map(hero => hero.buddyId)).size, heroes.length)
  assert.deepEqual(heroes.find(hero => hero.id === 'TB_BaconShop_HERO_34')?.health, 60, 'Incorrect Patchwerk starting health')
  assert.equal(new Set([...recruits, ...buddies, ...tokens].map(row => row.id)).size, recruits.length + buddies.length + tokens.length)
  assert.ok([...roster, ...heroes.map(hero => load(hero.buddyId))].every(row => byDbf.has(row.premiumDbfId)), 'A recruit or Buddy has no golden pair')
  const unitIds = new Set([...recruits, ...buddies, ...tokens].map(row => row.id))
  const spellIds = new Set(source.spells)
  for (const id of [...source.rules.undeadCreation.primary, ...source.rules.undeadCreation.secondary]) assert.ok(unitIds.has(id), `Missing Undead component ${id}`)
  for (const id of [...Object.keys(recruitEffects), ...Object.keys(combatEffects), ...Object.keys(attachedCombatEffects), ...Object.keys(unitEffects)]) {
    assert.ok(unitIds.has(id), `No generated Season 3 unit for effect ${id}`)
  }
  for (const id of Object.keys(spellEffects)) assert.ok(spellIds.has(id), `No generated Season 3 spell for effect ${id}`)
  validateEffectReferences([recruitEffects, combatEffects, attachedCombatEffects, spellEffects], unitIds, spellIds)
  validateShopEffects(roster, byDbf)

  const outputs = {
    'src/season3-recruits.json': recruits,
    'src/season3-non-shop.json': {
      tokens, buddies, spells, heroPowers, quests, rewards, buddyRules: source.rules.buddies,
      copiesByTier: source.rules.sharedPoolCopiesByTier, upgradeCosts: source.rules.tavernUpgradeCosts, undeadCreation: source.rules.undeadCreation,
    },
    'src/season3-heroes.json': heroes,
  }
  for (const [path, data] of Object.entries(outputs)) {
    const output = new URL(path, content)
    const serialized = serialize(data)
    if (check) {
      assert.ok(existsSync(output) && readFileSync(output, 'utf8').replaceAll('\r\n', '\n') === serialized, `${path} is stale. Run pnpm content:import`)
    } else {
      writeFileSync(output, serialized)
    }
  }
  console.log(`Validated Season 3 ${version}: ${recruits.length} recruits (${byTier.join('/')} by tier), ${heroes.length} heroes and Buddies, ${source.tokens.length} minion tokens, ${source.attachments.length} attachments, ${spells.length} spells.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2)
  if (args[0] === '--extract') {
    assert.equal(args.length, 2, 'Usage: node tools/content-import/season3.mjs --extract <verified-download-directory>')
    const source = extractSeason3(args[1])
    validateSource(source)
    writeFileSync(sourceFile, serialize(source))
  } else {
    assert.ok(args.length === 0 || args.length === 1 && args[0] === '--check', 'Usage: node tools/content-import/season3.mjs [--check]')
    importSeason3(args.includes('--check'))
  }
}
