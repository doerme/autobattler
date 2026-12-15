'use strict';

const pageSize = 24;
const unitsById = new Map(catalog.units.map(unit => [unit.id, unit]));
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

function showsGold() {
  return document.querySelector('input[name="quality"]:checked').value === 'gold';
}

function updateQuality(card, unit, useGold, animate = false) {
  const shown = useGold ? unit.gold : unit.normal;
  const stats = unit.example ?? shown;
  card.classList.toggle('is-gold', useGold || unit.nativeGolden);
  card.querySelector('[data-field="rules"]').textContent = shown.rules;
  card.querySelector('[data-field="tier"]').textContent = stats.tier + ' 阶';
  for (const stat of card.querySelectorAll('[data-stat]')) {
    setCardStat(stat, stats[stat.dataset.stat], animate);
  }
}

function fillCard(unit, useGold) {
  const card = controls.template.content.firstElementChild.cloneNode(true);
  card.dataset.unitId = unit.id;
  const field = key => card.querySelector('[data-field="' + key + '"]');
  field('name').textContent = unit.name;
  field('origin').textContent = unit.origin;
  field('skill').textContent = unit.skill;
  field('intro').textContent = unit.intro;
  if (unit.example) {
    const example = field('example');
    example.textContent = '普通组件示例 · ' + unit.example.names.join(' ＋ ');
    example.hidden = false;
  }
  for (const name of unit.races) {
    const race = document.createElement('span');
    race.className = 'tribe';
    race.textContent = name;
    field('races').append(race);
  }
  const image = card.querySelector('img');
  image.addEventListener('error', () => {
    card.querySelector('.art-unavailable').hidden = false;
  }, { once: true });
  image.src = './portraits/' + unit.id + '.jpg';
  updateQuality(card, unit, useGold);
  return card;
}

function render() {
  const search = controls.search.value.trim().toLocaleLowerCase();
  const source = controls.source.value;
  const race = controls.race.value;
  const useGold = showsGold();
  const matches = catalog.units.filter(unit =>
    (!source || unit.source === source)
    && (!race || unit.filters.includes(race))
    && (!search || unit.name.toLocaleLowerCase().includes(search) || unit.id.toLocaleLowerCase().includes(search))
  );
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  currentPage = Math.min(pages, Math.max(1, currentPage));
  const start = (currentPage - 1) * pageSize;
  const visible = matches.slice(start, start + pageSize);
  controls.cards.replaceChildren(...visible.map(unit => fillCard(unit, useGold)));
  controls.results.textContent = matches.length
    ? '共 ' + matches.length + ' 名队员，显示 ' + (start + 1) + '–' + (start + visible.length) + ' 名'
    : '没有符合条件的队员';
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
document.querySelector('.quality').addEventListener('change', () => {
  const useGold = showsGold();
  for (const card of controls.cards.children) {
    updateQuality(card, unitsById.get(card.dataset.unitId), useGold, true);
  }
});
for (const [button, direction] of [[controls.previous, -1], [controls.next, 1]]) {
  button.addEventListener('click', () => {
    currentPage += direction;
    render();
    controls.results.scrollIntoView({block:'start'});
  });
}
render();
