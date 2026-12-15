'use strict';

const pageSize = 24;
const controls = {
  source: document.getElementById('source'),
  race: document.getElementById('race'),
  search: document.getElementById('search'),
  pagination: document.getElementById('pagination'),
  previous: document.getElementById('previous'),
  next: document.getElementById('next'),
  page: document.getElementById('page'),
  results: document.getElementById('results'),
  cards: document.getElementById('cards'),
  template: document.getElementById('card'),
};
let currentPage = 1;

function fillCard(unit) {
  const card = controls.template.content.firstElementChild.cloneNode(true);
  card.dataset.unitId = unit.id;
  card.dataset.race = unit.race;
  const field = key => card.querySelector('[data-field="' + key + '"]');
  field('name').textContent = unit.name;
  field('origin').textContent = unit.origin;
  field('skill').textContent = unit.role;
  field('emblem').textContent = unit.role.slice(0, 1);
  const portrait = field('portrait');
  if (unit.portrait) {
    portrait.addEventListener('error', () => { portrait.hidden = true; }, { once: true });
    portrait.hidden = false;
    portrait.src = unit.portrait;
  }
  field('rules').textContent = [unit.text, unit.assignment].filter(Boolean).join('\n');
  field('tier').textContent = unit.tier + ' 阶';
  for (const name of unit.races) {
    const race = document.createElement('span');
    race.className = 'tribe';
    race.textContent = name;
    field('races').append(race);
  }
  for (const stat of card.querySelectorAll('[data-stat]')) setCardStat(stat, unit[stat.dataset.stat], false);
  return card;
}

function render() {
  const search = controls.search.value.trim().toLocaleLowerCase();
  const source = controls.source.value;
  const race = controls.race.value;
  const matches = catalog.units.filter(unit =>
    (!source || unit.source === source)
    && (!race || unit.races.includes(race))
    && (!search || [unit.name, unit.assignment, unit.id].some(label => label?.toLocaleLowerCase().includes(search)))
  );
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  currentPage = Math.min(pages, Math.max(1, currentPage));
  const start = (currentPage - 1) * pageSize;
  const visible = matches.slice(start, start + pageSize);
  controls.cards.replaceChildren(...visible.map(fillCard));
  controls.results.textContent = matches.length
    ? '共 ' + matches.length + ' 张卡，显示 ' + (start + 1) + '–' + (start + visible.length) + ' 张'
    : '没有符合条件的卡';
  controls.pagination.hidden = pages === 1;
  controls.page.textContent = currentPage + ' / ' + pages;
  controls.previous.disabled = currentPage === 1;
  controls.next.disabled = currentPage === pages;
}

for (const name of catalog.races) controls.race.add(new Option(name, name));
for (const input of [controls.source, controls.race, controls.search]) {
  input.addEventListener('input', () => {
    currentPage = 1;
    render();
  });
}
for (const [button, direction] of [[controls.previous, -1], [controls.next, 1]]) {
  button.addEventListener('click', () => {
    currentPage += direction;
    render();
    controls.results.scrollIntoView({ block: 'start' });
  });
}
render();
