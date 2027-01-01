const LINE = 'var(--dsw-alias-line-primary,#444)'
const el = (tag, css, text) => {
  const e = document.createElement(tag)
  if (css) e.style.cssText = css
  if (text !== undefined) e.textContent = text
  return e
}
const button = (label, onClick, primary) => {
  const b = el('button', `border:1px solid ${LINE};border-radius:8px;padding:3px 10px;font:inherit;font-size:12px;cursor:pointer;color:inherit;background:${primary ? 'var(--dsw-alias-interactive-bg-hover,#333)' : 'transparent'}`, label)
  b.type = 'button'
  b.onclick = onClick
  return b
}
const label = (name, r) => r.phase === 'done' ? `${name} ${r.from} ✓` : r.blocked ? `${name} ${r.from}: ${r.newest} needs another dsh version` : `${name} ${r.from} → ${r.to}`
const note = (text) => el('span', 'opacity:.7;font-size:12px;white-space:nowrap', text)

function actions(name, r, { update, dismiss }) {
  if (r.phase === 'idle' && r.blocked) return [button('Later', () => dismiss(name))]
  if (r.phase === 'idle') return [button('Later', () => dismiss(name)), button('Update', () => update(name), true)]
  if (r.phase === 'running') return [note('updating…')]
  if (r.phase === 'error') return [button('Retry', () => update(name), true)]
  if (r.restart) return [note('restart dsh to apply')]
  return [button('Reload', () => location.reload(), true)]
}

/** The floating card. One instance per page, shared by every plugin using the kit. */
export function createCard() {
  let host = null
  return {
    render({ rows, update, dismiss }) {
      if (rows.size === 0) { host?.remove(); host = null; return }
      if (!host) {
        host = el('div', `position:fixed;right:16px;bottom:16px;z-index:9999;width:320px;max-width:calc(100vw - 32px);max-height:50vh;overflow:auto;padding:10px 12px;border-radius:12px;font-size:13px;color:var(--dsw-alias-label-primary,#eee);background:var(--dsw-specific-sidebar-fill,#1c1c1c);border:1px solid ${LINE};box-shadow:0 6px 24px #0006`)
        host.setAttribute('role', 'status')
        host.dataset.dshUpdateKit = ''
        document.body.appendChild(host)
      }
      host.replaceChildren(el('div', 'font-weight:600;margin-bottom:6px', 'Plugin updates'))
      for (const [name, r] of rows) {
        const text = el('div', 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', label(name, r))
        text.title = name
        const line = el('div', 'display:flex;align-items:center;gap:8px;padding:4px 0')
        line.append(text, ...actions(name, r, { update, dismiss }))
        host.append(line)
        if (r.phase === 'error') host.append(el('div', 'color:var(--dsw-alias-state-error-primary,#d33);font-size:12px;padding-bottom:4px', r.msg))
      }
    },
    destroy() { host?.remove(); host = null },
  }
}
