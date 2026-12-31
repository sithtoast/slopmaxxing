// Tabs. Without this script, every panel is simply shown.
for (const list of document.querySelectorAll('[role=tablist]')) {
  const tabs = [...list.querySelectorAll('[role=tab]')]
  const pick = (tab, focus) => {
    for (const t of tabs) {
      const on = t === tab
      t.setAttribute('aria-selected', on)
      t.tabIndex = on ? 0 : -1
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on
    }
    if (focus) tab.focus()
  }
  list.addEventListener('click', e => { const t = e.target.closest('[role=tab]'); if (t) pick(t) })
  list.addEventListener('keydown', e => {
    const i = tabs.indexOf(document.activeElement), n = tabs.length
    const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key]
    if (to !== undefined) { e.preventDefault(); pick(tabs[to], true) }
  })
  let first = tabs[0]
  if (list.parentElement.id === 'download') {
    const ua = navigator.userAgent
    if (/Windows/.test(ua)) first = document.getElementById('t-win')
    else if (/Linux|X11/.test(ua) && !/Android/.test(ua)) first = document.getElementById('t-linux')
  }
  pick(first)
}
