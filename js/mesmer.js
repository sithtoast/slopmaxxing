// The eyes follow you, and the watch can be stopped.
{
  const gaze = document.getElementById('gaze'), scene = gaze.querySelector('svg'), hold = document.getElementById('hold')
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  hold.hidden = still.matches
  still.addEventListener('change', () => { hold.hidden = still.matches })
  hold.addEventListener('click', () => {
    hold.textContent = gaze.classList.toggle('held') ? 'let it swing' : 'stop the watch'
  })

  let due = 0
  addEventListener('pointermove', e => {
    if (due || still.matches || gaze.classList.contains('held')) return
    due = requestAnimationFrame(() => {
      due = 0
      const box = scene.getBoundingClientRect()
      const x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height * .22
      const far = Math.hypot(x, y), pull = Math.min(1, far / 300) / (far || 1)
      scene.style.setProperty('--x', `${x * pull * 62}px`)
      scene.style.setProperty('--y', `${y * pull * 16}px`)
    })
  }, { passive: true })
}

// The name runs through ten kinds of letters, slower and slower, and stays with Fascinate. A click takes the next one.
{
  const name = document.getElementById('name')
  // Each with its weight, and the size that makes the name about as wide as the others
  const letters = [['Fascinate', 400, .83], ['Mystery Quest', 400, 1], ['Spirax', 400, .96], ['Limelight', 400, .79], ['Elsie Swash Caps', 900, .86],
    ['Emilys Candy', 400, 1], ['Eagle Lake', 400, .76], ['Federant', 400, .89], ['Risque', 400, 1], ['Gorditas', 700, .85]]
  let at = 0, timer = 0, clicked = false
  const next = () => {
    at = (at + 1) % letters.length
    const [font, weight, size] = letters[at]
    Object.assign(name.style, { fontFamily: `"${font}", Impact, sans-serif`, fontWeight: weight, fontSize: size + 'em' })
  }
  name.addEventListener('click', () => { clicked = true; clearTimeout(timer); next() })

  const run = wait => { timer = setTimeout(() => { next(); if (at) run(wait * 1.13) }, wait) }
  const began = performance.now()
  Promise.all(letters.map(([font, weight]) => document.fonts.load(`${weight} 20px "${font}"`, 'Mesmer'))).then(() => {
    // Not if it would come late, when somebody is already reading
    if (!clicked && performance.now() - began < 3000 && !matchMedia('(prefers-reduced-motion: reduce)').matches) run(90)
  }).catch(() => {}) // then it stays as it is
}

// The phone waits. It rings twice once it's seen, and whenever it's clicked.
{
  const phone = document.getElementById('phone'), head = phone.querySelector('b'), small = phone.querySelector('span'), waiting = head.textContent
  let steps = []
  const ring = () => {
    steps.forEach(clearTimeout)
    const on = now => phone.classList.toggle('ringing', now)
    on(true); head.textContent = 'PC 1 is calling'; small.style.visibility = 'hidden'
    steps = [setTimeout(on, 1200, false), setTimeout(on, 1900, true), setTimeout(on, 3100, false),
      setTimeout(() => { head.textContent = waiting; small.style.visibility = '' }, 3600)]
  }
  phone.querySelector('button').addEventListener('click', ring)
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const seen = new IntersectionObserver(([{ isIntersecting }]) => {
      if (isIntersecting) { seen.disconnect(); steps = [setTimeout(ring, 1500)] }
    }, { threshold: .8 })
    seen.observe(phone)
  }
}
