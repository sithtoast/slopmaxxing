// The drop from Heparin's guide channel, with the sums of its src/drop.blood.
{
  const canvas = document.getElementById('drop'), x2d = canvas.getContext('2d')
  const HIGH = 96, ROUND = 22, TALL = 60, LEAN = 0.045, TURN = 2600, BOUNCE = 1500
  const dots = [], middle = TALL - ROUND, slope = ROUND / middle, touch = middle - ROUND * slope
  const sin = Math.sin(LEAN * 2 * Math.PI), cos = Math.cos(LEAN * 2 * Math.PI)
  for (let py = -36; py < 36; py++) for (let px = -36; px < 36; px++) {
    const dx = px + .5, dy = py + .5, x = dx * cos + dy * sin, y = dy * cos - dx * sin + TALL / 2
    if (y < 0 || y >= TALL) continue
    const wide = y < touch ? y * slope / Math.sqrt(1 - slope * slope) : Math.sqrt(Math.max(ROUND * ROUND - (y - middle) ** 2, 0))
    if (Math.abs(x) < wide) dots.push([px, py, Math.asin(x / wide) / (2 * Math.PI) + 1, Math.floor(y / TALL * 8) % 2])
  }
  let wide = 0
  const fit = () => { wide = Math.max(84, Math.round(canvas.clientWidth / canvas.clientHeight * HIGH)); canvas.width = wide; canvas.height = HIGH }
  const draw = ms => {
    x2d.fillStyle = '#0a1730'; x2d.fillRect(0, 0, wide, HIGH)
    x2d.fillStyle = '#2b55a0'
    for (let i = 5; i < wide; i += 12) x2d.fillRect(i, 0, 1, HIGH)
    for (let i = 5; i < HIGH; i += 12) x2d.fillRect(0, i, wide, 1)
    // It goes as fast sideways as the real one, however wide the wall is.
    const way = wide - 58, t = ms * 26 / 2600 / way % 2, up = ms % BOUNCE / BOUNCE, turned = ms % TURN / TURN
    const x = 26 + Math.floor((t < 1 ? t : 2 - t) * way), y = HIGH - 33 - Math.floor(4 * up * (1 - up) * 30)
    x2d.fillStyle = '#050b18'
    for (const [px, py] of dots) x2d.fillRect(x + px + 9, y + py, 1, 1)
    for (const [px, py, around, odd] of dots) { x2d.fillStyle = Math.floor((around + turned) * 12) % 2 === odd ? '#dd1111' : '#fff'; x2d.fillRect(x + px, y + py, 1, 1) }
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  let seen = false, asked = 0
  const go = ms => { draw(ms); asked = seen && !still.matches ? requestAnimationFrame(go) : 0 }
  new ResizeObserver(() => { fit(); draw(still.matches ? 700 : performance.now()) }).observe(canvas)
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !asked && !still.matches) asked = requestAnimationFrame(go) }).observe(canvas)

  // A clip only runs while it can be seen.
  const watch = new IntersectionObserver(all => { for (const { target: v, isIntersecting: on } of all) if (!on) v.pause(); else if (!still.matches) v.play().catch(() => {}) }, { threshold: .3 })
  document.querySelectorAll('.look video').forEach(v => watch.observe(v))
}

// A small copy of how a channel from a folder gets its evening.
{
  const shows = [['Otto the Otter', 12, '#0055aa'], ['The Moss Hour', 52, '#1c6b4a'], ['Vein Street', 41, '#8a1a50']]
  const list = document.getElementById('evening'), round = document.getElementById('round')
  const all = shows.flatMap(([name, long, of]) => [1, 2, 3].map(n => ({ name: `${name}, ${n}`, long, of })))
  const clock = m => `${Math.floor(m / 60 + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${m % 1440 < 720 ? 'AM' : 'PM'}`
  let order = 'name', mixed = []
  const mix = () => { mixed = [...all]; for (let i = mixed.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [mixed[i], mixed[j]] = [mixed[j], mixed[i]] } }
  const show = () => {
    const films = order === 'name' ? all : order === 'turns' ? [0, 1, 2].flatMap(n => [0, 1, 2].map(s => all[s * 3 + n])) : mixed
    list.replaceChildren(); let at = 18 * 60
    const row = (name, long, of) => {
      const li = document.createElement('li'), cell = (tag, text) => { const e = document.createElement(tag); e.textContent = text; li.append(e) }
      if (of) li.style.setProperty('--of', of); else li.className = 'fill'
      cell('time', clock(at)); cell('span', name); cell('small', `${long} min`); list.append(li); at += long
    }
    films.forEach((f, i) => { row(f.name, f.long, f.of); const left = (30 - at % 30) % 30; if (round.checked && left && i < films.length - 1) row('ads and trailers', left) })
  }
  document.getElementById('order').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return
    order = b.value; if (order === 'mixed') mix()
    for (const o of e.currentTarget.children) o.setAttribute('aria-pressed', o === b)
    show()
  })
  round.addEventListener('change', show); mix(); show()
}
