'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath } = require('node:url');
const { createVoyageCatalog } = require('../../packages/content/src/voyage-cards.ts');
const { crewRoleNames, crewSkillText, keywordNames, raceNames } = require('../../packages/content/src/index.ts');
const { crewPortraits } = require('../../apps/client/src/assets/harbor/voyage-portraits.ts');

const { recruits, buddies, tokens } = createVoyageCatalog();
const tokenNames = new Map(tokens.map(unit => [unit.id, unit.name]));
const sources = [
  { id: 'shop', name: '补给包', roster: recruits },
  { id: 'buddy', name: '船长伙伴', roster: buddies },
  { id: 'token', name: '临时队员', roster: tokens },
];
const units = sources.flatMap(({ id, name, roster }) => roster
  .toSorted((a, b) => a.tier - b.tier)
  .map(unit => {
    const portrait = crewPortraits[unit.id];
    const keywords = unit.keywords?.map(keyword => keywordNames[keyword]).join('、');
    const skill = unit.skill && `「${unit.skill.name}」${crewSkillText(unit.skill, id => tokenNames.get(id) ?? '临时队员')}`;
    return {
      id: unit.id, name: unit.name, source: id, origin: unit.attachment ? '装备' : name,
      race: unit.race, races: (unit.races ?? [unit.race]).map(race => raceNames[race]),
      role: crewRoleNames[unit.voyage.role], assignment: unit.assignment,
      text: [keywords, unit.text, skill].filter(Boolean).join('\n'),
      tier: unit.tier, attack: unit.attack, health: unit.health,
      portrait: portrait ? './portraits/' + path.basename(fileURLToPath(portrait)) : undefined,
    };
  }));
const cardRows = units.map(unit => '    ' + JSON.stringify(unit)).join(',\n');
const output = 'const catalog = {\n  races: ' + JSON.stringify(Object.values(raceNames).filter(name => name !== raceNames.ALL)) +
  ',\n  units: [\n' + cardRows + '\n  ],\n};\n';
fs.writeFileSync(path.join(__dirname, 'cards.js'), output);
console.log('Built ' + units.length + ' voyage crew and equipment cards.');
