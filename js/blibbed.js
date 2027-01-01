// The name melts as one screen does into the next in Doom: two columns at a time, each a little later than its neighbour.
{
  const button = document.getElementById('melt'), first = button.querySelector('img')
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const load = src => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = src })
  Promise.all([load('media/name.png'), load('media/name-red.png')]).then(([green, red]) => {
    const wide = green.width, high = green.height, canvas = document.createElement('canvas'), x2d = canvas.getContext('2d')
    canvas.width = wide; canvas.height = high; canvas.setAttribute('aria-hidden', 'true')
    let over = red, under = green, falls = null, last = 0
    const draw = () => {
      x2d.clearRect(0, 0, wide, high)
      if (!falls) return x2d.drawImage(over, 0, 0)
      falls.forEach((y, i) => {
        const x = i * 2, down = Math.max(0, y)
        // What's under shows where the old letters have gone.
        x2d.drawImage(under, x, 0, 2, down, x, 0, 2, down)
        if (down < high) x2d.drawImage(over, x, 0, 2, high - down, x, down, 2, high - down)
      })
    }
    const step = now => {
      if (now - last > 1000 / 35) {
        last = now
        falls = falls.map(y => y < 0 ? y + 1 : y + (y < 6 ? y / 2 + 1 : 3))
        if (falls.every(y => y >= high)) { falls = null; [over, under] = [under, over] }
        draw()
      }
      if (falls) requestAnimationFrame(step)
    }
    const melt = () => {
      if (falls) return
      if (still.matches) { [over, under] = [under, over]; return draw() }
      let y = -Math.floor(Math.random() * 16)
      falls = Array.from({ length: Math.ceil(wide / 2) }, () => y = Math.min(0, Math.max(-15, y + Math.floor(Math.random() * 3) - 1)))
      requestAnimationFrame(step)
    }
    if (still.matches) over = green, under = red
    draw(); first.replaceWith(canvas); button.addEventListener('click', melt)
    if (!still.matches) setTimeout(melt, 900)
  }).catch(() => {}) // then the picture stays

  const comb = document.getElementById('comb'), at = comb.querySelector('input')
  const show = () => comb.style.setProperty('--at', at.value + '%')
  at.addEventListener('input', show); show()

  // The clip only runs while it can be seen.
  const watch = new IntersectionObserver(all => { for (const { target: v, isIntersecting: on } of all) if (!on) v.pause(); else if (!still.matches) v.play().catch(() => {}) }, { threshold: .3 })
  document.querySelectorAll('.look video').forEach(v => watch.observe(v))
}
