import { ensureCardStyles } from './css.js'
import { icon } from './icons.js'

const el = (tag, cls, text) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}
const button = (label, onClick, kind = 'ghost') => {
  const b = el('button', `dsuk-btn dsuk-${kind}`, label)
  b.type = 'button'
  b.onclick = onClick
  return b
}
const sub = (...parts) => {
  const s = el('span', 'dsuk-sub')
  for (const p of parts) s.append(typeof p === 'string' ? p : Object.assign(el('b'), { textContent: p.b }))
  return s
}

/** What a row shows: [icon name + tone, sub line, footer element(s)]. Pure view logic per phase. */
function describe(name, r, a) {
  const later = button('Later', () => a.dismiss(name))
  switch (r.phase) {
    case 'running': return { icon: ['spin', '', 'dsuk-spin'], sub: sub('Updating…'), bar: true }
    case 'restarting': return { icon: ['spin', '', 'dsuk-spin'], sub: sub('Restarting dsh…'), bar: true }
    case 'error': return { icon: ['error', 'dsuk-err'], sub: sub(r.msg), foot: [later, button('Retry', () => a.update(name), 'primary')] }
    case 'done': return { icon: ['check', 'dsuk-ok'], sub: sub('Updated to ', { b: r.from }, '. Reload to use it, or restart dsh.'), // dsh hot-loaded it: Reload shows the new UI. Restart is there too for changes that only a fresh process picks up.
      foot: [...(r.canRestart ? [button('Restart dsh', a.restartNow, 'ghost')] : []), button('Reload', a.reload, 'primary')] }
    case 'restart': return {
      icon: ['restart', 'dsuk-warn'], sub: sub('Updated to ', { b: r.from }, '. ', r.msg || 'Restart dsh to apply it.'),
      // With several waiting, one shared button in the header restarts for all of them.
      foot: a.sharedRestart ? undefined : r.canRestart
        ? [button('Restart now', a.restartNow, 'primary')]
        : [el('span', 'dsuk-note', 'Restart dsh yourself to apply this update.')],
    }
    default:
      if (r.blocked) return { icon: ['warn', 'dsuk-warn'], sub: sub('Version ', { b: r.newest }, ' needs a different dsh'), foot: [later] }
      return { icon: ['up', ''], sub: sub({ b: r.from }, ' → ', { b: r.to }), foot: [later, button('Update', () => a.update(name), 'primary')] }
  }
}

function buildRow(name, r, a) {
  const d = describe(name, r, a)
  const row = el('div', 'dsuk-row')
  const main = el('div', 'dsuk-main')
  const ic = el('span', `dsuk-icon ${d.icon[1] ?? ''}`)
  ic.append(icon(d.icon[0], d.icon[2]))
  const title = el('span', 'dsuk-name', name)
  title.title = name
  const text = el('div', 'dsuk-text')
  text.append(title, d.sub)
  main.append(ic, text)
  row.append(main)
  if (d.bar) row.append(el('div', 'dsuk-bar'))
  if (d.foot) { const f = el('div', 'dsuk-actions'); f.append(...d.foot); row.append(f) }
  return row
}

/** Header buttons: one Update all when 2+ updates wait, one shared Restart now when 2+ wait for a restart. */
function headerActions(rows, a) {
  const all = [...rows.values()]
  const idle = all.filter(r => r.phase === 'idle' && !r.blocked).length
  const restartable = all.filter(r => r.phase === 'restart')
  const out = []
  if (idle >= 2) out.push(button('Update all', a.updateAll, 'primary'))
  if (restartable.length >= 2 && restartable.every(r => r.canRestart)) out.push(button('Restart now', a.restartNow, 'primary'))
  return out
}

/** The floating card. One instance per page, shared by every plugin using the kit. */
export function createCard() {
  let host = null
  return {
    render({ rows, ...actions }) {
      if (rows.size === 0) { host?.remove(); host = null; return }
      if (!host) {
        ensureCardStyles()
        host = el('div', 'dsuk-card')
        host.setAttribute('role', 'status')
        host.setAttribute('aria-live', 'polite')
        host.dataset.dshUpdateKit = ''
        document.body.appendChild(host)
      }
      const head = el('div', 'dsuk-head')
      head.append(icon('up'), el('span', '', 'Plugin updates'), el('span', 'dsuk-count', String(rows.size)))
      const bar = headerActions(rows, actions)
      const sharedRestart = bar.length > 0 && [...rows.values()].filter(r => r.phase === 'restart').length >= 2
      const rowActions = { ...actions, sharedRestart }
      const toolbar = bar.length ? Object.assign(el('div', 'dsuk-actions dsuk-bar-actions'), {}) : null
      toolbar?.append(...bar)
      host.replaceChildren(head, ...(toolbar ? [toolbar] : []), ...[...rows].map(([name, r]) => buildRow(name, r, rowActions)))
    },
    destroy() { host?.remove(); host = null },
  }
}
