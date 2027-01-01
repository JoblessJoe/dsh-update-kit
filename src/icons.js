const NS = 'http://www.w3.org/2000/svg'
const PATHS = {
  up: ['M12 19V5', 'm5 12 7-7 7 7'],
  check: ['M20 6 9 17l-5-5'],
  spin: ['M21 12a9 9 0 1 1-6.2-8.55'],
  warn: ['M12 9v4', 'M12 17h.01', 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'],
  restart: ['M21 12a9 9 0 1 1-2.64-6.36', 'M21 3v6h-6'],
  clock: ['M12 6v6l4 2', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z'],
  chevron: ['m6 9 6 6 6-6'],
  error: ['M12 8v4', 'M12 16h.01', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z'],
}

/** A 16px stroke icon from the small built-in set. */
export function icon(name, cls = '') {
  const s = document.createElementNS(NS, 'svg')
  for (const [k, v] of Object.entries({ width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v)
  if (cls) s.setAttribute('class', cls)
  for (const d of PATHS[name]) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p) }
  return s
}
