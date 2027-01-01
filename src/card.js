import { ensureCardStyles } from './css.js'
import { icon } from './icons.js'

const el = (tag, cls, text) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}
const button = (label, onClick, kind = 'ghost') => {
  const b = el('button', `dsk2-btn dsk2-${kind}`, label)
  b.type = 'button'
  b.onclick = onClick
  return b
}
const sub = (...parts) => {
  const s = el('span', 'dsk2-sub')
  for (const p of parts) s.append(typeof p === 'string' ? p : Object.assign(el('b'), { textContent: p.b }))
  return s
}
const count = (rows, ...phases) => [...rows.values()].filter(r => phases.includes(r.phase)).length
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

/** What one row shows for its phase: icon, sub line, optional buttons / progress bar. */
function describe(name, r, a) {
  const later = button('Later', () => a.dismiss(name))
  switch (r.phase) {
    case 'queued': return { icon: ['clock', ''], sub: sub('Waiting · ', { b: r.to }) }
    case 'running': return { icon: ['spin', '', 'dsk2-spin'], sub: sub('Installing ', { b: r.to }, '…'), bar: true }
    case 'restarting': return { icon: ['spin', '', 'dsk2-spin'], sub: sub('Restarting dsh…'), bar: true }
    case 'error': return { icon: ['error', 'dsk2-err'], sub: sub(r.msg), foot: [later, button('Retry', () => a.update(name), 'primary')] }
    case 'done': return { icon: ['check', 'dsk2-ok'], sub: sub('Updated to ', { b: r.from }) }
    case 'restart': return { icon: ['restart', 'dsk2-warn'], sub: sub('Updated to ', { b: r.from }, ' · needs a restart') }
    default:
      if (r.blocked) return { icon: ['warn', 'dsk2-warn'], sub: sub('Version ', { b: r.newest }, ' needs a different dsh'), foot: [later] }
      return { icon: ['up', ''], sub: sub({ b: r.from }, ' → ', { b: r.to }), action: button('Update', () => a.update(name), 'ghost') }
  }
}

function buildRow(name, r, a) {
  const d = describe(name, r, a)
  const row = el('div', 'dsk2-row')
  const main = el('div', 'dsk2-main')
  const ic = el('span', `dsk2-icon ${d.icon[1] ?? ''}`)
  ic.append(icon(d.icon[0], d.icon[2]))
  const title = el('span', 'dsk2-name', name)
  title.title = name
  const text = el('div', 'dsk2-text')
  text.append(title, d.sub)
  main.append(ic, text)
  if (d.action) main.append(d.action)
  row.append(main)
  if (d.bar) row.append(el('div', 'dsk2-bar'))
  if (d.foot) { const f = el('div', 'dsk2-actions'); f.append(...d.foot); row.append(f) }
  return row
}

/** The collapsed pill's label and tone: what the user most needs to know. */
function pillState(rows) {
  const restart = count(rows, 'restart'), busy = count(rows, 'queued', 'running'), failed = count(rows, 'error')
  if (restart) return ['restart', 'dsk2-warn', 'Restart needed']
  const finished = count(rows, 'done', 'restart', 'error')
  if (busy) return ['spin', '', `Updating ${finished + 1} of ${finished + busy}…`]
  if (failed) return ['error', 'dsk2-err', `${plural(failed, 'update')} failed`]
  const waiting = count(rows, 'idle')
  return ['up', '', waiting ? `${plural(waiting, 'update')} available` : 'Plugins up to date']
}

/** Summary line inside the open panel, plus its main button. */
function overview(rows, a) {
  const idle = [...rows.values()].filter(r => r.phase === 'idle' && !r.blocked).length
  const busy = count(rows, 'queued', 'running'), restart = count(rows, 'restart'), done = count(rows, 'done'), finished = count(rows, 'done', 'restart', 'error')
  if (restart) return { text: `${plural(restart, 'update')} installed · restart dsh to apply`, button: button('Restart now', a.restartNow, 'primary') }
  if (busy) return { text: `Installing ${finished + 1} of ${finished + busy}…` }
  if (idle >= 1) return { text: `${plural(idle, 'plugin')} can be updated`, button: idle >= 2 ? button('Update all', a.updateAll, 'primary') : null }
  if (done) return { text: `${plural(done, 'update')} installed`, button: button('Reload', a.reload, 'primary') }
  return { text: '' }
}

/** The overview: header, summary line with the main button, and one row per plugin. `collapse` adds the chevron. */
function buildPanel(rows, a, { collapse, enter }) {
  const o = overview(rows, a)
  const head = el('div', 'dsk2-head')
  head.append(icon('up'), el('span', '', 'Plugin updates'), el('span', 'dsk2-count', String(rows.size)))
  if (collapse) {
    const close = button('', a.toggle, 'ghost')
    close.classList.add('dsk2-close')
    close.setAttribute('aria-label', 'Collapse')
    close.append(icon('chevron'))
    head.append(close)
  }
  const summary = el('div', 'dsk2-summary')
  summary.append(el('span', 'dsk2-note', o.text))
  if (o.button) summary.append(o.button)
  const list = el('div', 'dsk2-list')
  list.append(...[...rows].map(([name, r]) => buildRow(name, r, a)))
  const panel = el('div', 'dsk2-card')
  panel.append(head, summary, list)
  if (count(rows, 'idle') >= 2 && !count(rows, 'queued', 'running')) {
    const foot = el('div', 'dsk2-foot')
    foot.append(button('Hide for now', a.dismissAll))
    panel.append(foot)
  }
  return panel
}

/** The floating widget: a small pill, expanding into the overview. One per page. */
export function createCard() {
  let host = null
  let wasOpen = false
  return {
    render({ rows, open, ...actions }) {
      if (rows.size === 0) { host?.remove(); host = null; return }
      if (!host) {
        ensureCardStyles()
        host = el('div', 'dsk2-root')
        host.setAttribute('role', 'status')
        host.setAttribute('aria-live', 'polite')
        host.dataset.dshUpdateKit = ''
        document.body.appendChild(host)
      }
      const [pillIcon, tone, label] = pillState(rows)
      const pill = el('button', `dsk2-pill ${tone}`)
      pill.type = 'button'
      pill.setAttribute('aria-expanded', String(open))
      pill.onclick = actions.toggle
      pill.append(icon(pillIcon, pillIcon === 'spin' ? 'dsk2-spin' : ''), el('span', '', label))
      if (!open) { wasOpen = false; return host.replaceChildren(pill) }
      const panel = buildPanel(rows, { ...actions }, { collapse: true })
      if (!wasOpen) panel.classList.add('dsk2-enter')
      wasOpen = true
      host.replaceChildren(panel, pill)
    },
    destroy() { host?.remove(); host = null },
  }
}

/** The same overview inside a container (the Plugins page tab), with an all-clear state and a Check button. */
export function createInlineView(container) {
  return {
    render({ rows, ...actions }) {
      ensureCardStyles()
      if (rows.size === 0) {
        const empty = el('div', 'dsk2-card dsk2-inline dsk2-empty')
        empty.append(el('span', 'dsk2-note', 'All plugins are up to date.'), button('Check for updates', actions.checkNow, 'ghost'))
        return container.replaceChildren(empty)
      }
      const panel = buildPanel(rows, actions, { collapse: false })
      panel.classList.add('dsk2-inline')
      container.replaceChildren(panel)
    },
    destroy() { container.replaceChildren() },
  }
}
