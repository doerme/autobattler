'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const recruits = require('../../packages/content/src/season3-recruits.json');
const nonShop = require('../../packages/content/src/season3-non-shop.json');

const raceNames = {
  BEAST: '林兽', DEMON: '契魔', DRAGON: '龙裔', ELEMENTAL: '元灵', MECHANICAL: '机偶',
  MURLOC: '贝民', NAGA: '潮鳞', PIRATE: '羽人', QUILBOAR: '晶角', UNDEAD: '灯魂',
  NONE: '中立', ALL: '全种族',
};
const raceTerms = {
  野兽:'林兽', 恶魔:'契魔', 机械:'机偶', 鱼人:'贝民', 海盗:'羽人', 纳迦:'潮鳞',
  元素:'元灵', 亡灵:'灯魂', 野猪人:'晶角',
};
const keywords = {taunt:'嘲讽', shield:'圣盾', poisonous:'剧毒', reborn:'复生',
  windfury:'风怒', megaWindfury:'超级风怒', charge:'冲锋', magnetic:'磁力', stealth:'潜行'};
const sections = [
  {source:'shop', origin:'商店队员', units:recruits},
  {source:'buddy', origin:'英雄伙伴', units:nonShop.buddies},
  {source:'token', origin:'衍生物', units:nonShop.tokens},
];
const roster = sections.flatMap(section => section.units);
const preview = process.argv.includes('--preview');
const byId = new Map(roster.map(unit => [unit.id, unit]));
const design = new Map();
for (const line of fs.readFileSync(path.join(__dirname,'cards.tsv'),'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue;
  const [id,name,skill,intro,shot,focus,...extra] = line.split('\t');
  assert.ok(byId.has(id) && !design.has(id) && !extra.length && name && skill && intro && focus, 'Invalid design record: ' + id);
  assert.ok(['portrait','object','action','place','full'].includes(shot), 'Invalid shot: ' + id);
  design.set(id,{name,skill,intro,shot,focus});
}
const names = new Set();
const intros = new Set();
for (const [id,record] of design) {
  assert.ok(!names.has(record.name) && !intros.has(record.intro), 'Repeated name or introduction: ' + id);
  const length = [...record.intro].length;
  assert.ok(length >= 24 && length <= 49, 'Introduction length ' + length + ': ' + id);
  names.add(record.name);
  intros.add(record.intro);
}

const [primary, secondary] = ['BG26_RLK_824', 'BG25_001'].map(id => byId.get(id));
assert.ok(nonShop.undeadCreation.primary.includes(primary.id));
assert.ok(nonShop.undeadCreation.secondary.includes(secondary.id));
const example = {
  names:[primary,secondary].map(unit => design.get(unit.id)?.name ?? unit.name),
  tier:Math.max(primary.tier,secondary.tier),
  attack:primary.attack+secondary.attack,
  health:primary.health+secondary.health,
};

const namedObjects = [...design].filter(([id]) => byId.get(id).name.length >= 3)
  .map(([id,entry]) => [byId.get(id).name,entry.name]).sort((a,b) => b[0].length-a[0].length);
const quotedNames = new Map([...design].map(([id,entry]) => [byId.get(id).name,entry.name]));
const exactPhrases = {'半甲龟':'背甲小卫','一只2/3并具有嘲讽的龟':'一名 2/3 并具有嘲讽的背甲小卫','一只4/6并具有嘲讽的龟':'一名 4/6 并具有嘲讽的背甲小卫'};
function rulesFor(raw, unit, gold) {
  const substitutions = [];
  const protect = value => {
    const marker = '\uE000' + substitutions.length + '\uE001';
    substitutions.push(value);
    return marker;
  };
  let text = raw.replace(/[“「]([^”」]+)[”」]/g, (whole, name) => quotedNames.has(name) ? protect('「'+quotedNames.get(name)+'」') : whole);
  for (const [from,to] of Object.entries(exactPhrases)) text = text.replaceAll(from, () => protect(to));
  for (const [before,after] of namedObjects) {
    if (before === '鲜血宝石' || before === '野猪人') continue;
    text = text.replaceAll(before, () => protect(after));
  }
  text = text.replace(/鲍勃的酒馆|酒馆/g,'招募所').replaceAll('鲍勃','店主')
    .replaceAll('鲜血宝石','赤晶').replaceAll('尤格-萨隆','谜匣大师').replaceAll('暗月奖品','港集奖品')
    .replaceAll('随从类型','队员种族').replaceAll('随从','队员');
  text = text.replace(/野猪人|野兽|恶魔|机械|鱼人|海盗|纳迦|元素|亡灵/g, word => raceTerms[word]);
  text = text.replace(/(友方的?|你的|其他|个|张|名|一|两|三|四|五|六|[0-9])龙(?![裔])/g,'$1龙裔')
    .replace(/(一|两|三|四|五|六|[0-9])条(?:友方的?)?龙(?![裔])/g,
      phrase => phrase.replace('条','名').replace('龙','龙裔'))
    .replace(/龙牌/g,'龙裔牌');
  text = text.replace(/\uE000(\d+)\uE001/g, (_,index) => substitutions[Number(index)]);
  if (text.trim()) return text;
  return (gold ? unit.goldenKeywords ?? unit.keywords : unit.keywords)?.map(key => keywords[key] ?? key).join('、') || '基础衍生单位';
}

const portraitFor = id => path.join(__dirname,'portraits',id+'.jpg');
const units = sections.flatMap(section => section.units.filter(unit => design.has(unit.id)
    && (!preview || fs.existsSync(portraitFor(unit.id))))
  .sort((a,b) => a.tier-b.tier).map(unit => {
    const draft = design.get(unit.id);
    const tags = unit.races ?? [unit.race];
    const races = tags.map(race => raceNames[race]);
    const filters = tags.includes('ALL') ? Object.values(raceNames).filter(race => race!=='中立') : races;
    const dynamic = unit.id === 'BG25_HERO_100pt';
    const buildRule = '由两名组件队员合成。取两者中较高的阶级，攻击和生命分别相加，合并两者的关键词和技能。';
    return {
      id:unit.id, name:draft.name, skill:draft.skill, intro:draft.intro, source:section.source,
      origin:unit.attachment ? '附加效果' : section.origin, races, filters,
      ...(dynamic ? {example} : {}),
      nativeGolden:!!unit.nativeGolden,
      normal:{tier:unit.tier,attack:unit.attack,health:unit.health,rules:dynamic ? buildRule : rulesFor(unit.text,unit,false)},
      gold:{tier:unit.goldenTier ?? unit.tier,attack:unit.goldenAttack ?? unit.attack*(unit.nativeGolden?1:2),
        health:unit.goldenHealth ?? unit.health*(unit.nativeGolden?1:2),
        rules:dynamic ? buildRule : rulesFor(unit.goldenText ?? unit.text,unit,true)},
    };
  }));

if (!preview) assert.equal(units.length,roster.length,'The complete catalog covers every source unit');
for (const unit of units) {
  assert.ok(fs.existsSync(portraitFor(unit.id)), 'Missing portrait: '+unit.id);
}
fs.writeFileSync(path.join(__dirname,'cards.js'), 'const catalog = '+ JSON.stringify({races:Object.values(raceNames),units})+';\n');
console.log('Built',units.length,'minion cards.');
