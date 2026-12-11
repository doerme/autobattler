'use strict';

function setCardStat(stat, value, animate = false) {
  const number = stat.querySelector('.card-stat-value');
  const previous = number.textContent;
  const next = String(value);
  if (previous === next) return;
  if (!animate || previous === '') {
    number.textContent = next;
    return;
  }

  const difference = value - Number(previous);
  const change = difference > 0 ? 'up' : 'down';
  // A fresh number restarts the pulse, including consecutive changes in the same direction.
  const updated = number.cloneNode(false);
  updated.textContent = next;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    updated.dataset.change = change;
    const clearPulse = () => delete updated.dataset.change;
    updated.addEventListener('animationend', clearPulse, { once: true });
    updated.addEventListener('animationcancel', clearPulse, { once: true });
  }
  number.replaceWith(updated);

  stat.querySelector('.card-stat-delta')?.remove();
  const delta = document.createElement('span');
  delta.className = 'card-stat-delta';
  delta.dataset.change = change;
  delta.setAttribute('aria-hidden', 'true');
  delta.textContent = (difference > 0 ? '+' : '−') + Math.abs(difference);
  const removeDelta = () => delta.remove();
  delta.addEventListener('animationend', removeDelta, { once: true });
  delta.addEventListener('animationcancel', removeDelta, { once: true });
  updated.parentElement.append(delta);
}
