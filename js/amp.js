// A copy of Bloodamp's music window. The real one is in Blood; this one leans on the browser.
{
  const $ = id => document.getElementById('amp' + (id && '-' + id))
  const songs = [['Type O Positive', 32], ['Clot Step', 31], ['Platelet Drift', 30], ['Haemoglobin 4000', 33]]
  const file = name => 'media/' + name.toLowerCase().replaceAll(' ', '-') + '.m4a'
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
  const PLAY = 'M6 3.5v13L17 10z', PAUSE = 'M5 3.5h3.6v13H5zM11.4 3.5H15v13h-3.6z'
  const BARS = 47, LOW = 40, HIGH = 16000
  const audio = new Audio()
  audio.preload = 'none'
  let song = 0, context, gain, analyser, bins, drawing = 0, last = 0
  const bars = new Float32Array(BARS), marks = new Float32Array(BARS), held = new Float32Array(BARS)

  // What the window shows before anything has played: the shape of a sound at rest.
  for (let i = 0; i < BARS; i++) {
    bars[i] = 0.1 + 0.3 * Math.abs(Math.sin(i * 0.37 + 1) * Math.sin(i * 1.7)) + 0.22 * Math.exp(-(((i - 22) / 9) ** 2))
    marks[i] = bars[i] + 0.09
  }

  const list = $('list')
  songs.forEach(([name, long], i) => {
    const li = document.createElement('li'), b = document.createElement('button')
    const cell = (tag, text) => { const e = document.createElement(tag); e.textContent = text; b.append(e) }
    cell('i', i + 1); cell('span', 'The Transfusions – ' + name); cell('i', clock(long))
    b.addEventListener('click', () => { load(i); play() })
    li.append(b); list.append(li)
  })

  function load(i) {
    song = (i + songs.length) % songs.length
    const [name, long] = songs[song]
    audio.src = file(name)
    $('title').textContent = 'The Transfusions – ' + name
    $('long').textContent = clock(long)
    $('n').textContent = `${song + 1} of ${songs.length}`
    list.querySelectorAll('button').forEach((b, n) => n === song ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'))
    time()
  }

  function play() {
    if (!context) {
      context = new AudioContext()
      analyser = context.createAnalyser()
      analyser.fftSize = 4096
      analyser.smoothingTimeConstant = 0
      analyser.minDecibels = -84; analyser.maxDecibels = -18
      bins = new Uint8Array(analyser.frequencyBinCount)
      gain = context.createGain()
      // The spectrum is taken before the volume, so turning it down doesn't flatten the bars.
      context.createMediaElementSource(audio).connect(analyser)
      analyser.connect(gain).connect(context.destination)
      volume()
    }
    context.resume()
    audio.play().catch(e => { if (e.name !== 'AbortError') $('bar').textContent = "This song couldn't be played" })
  }
  const toggle = () => audio.paused ? play() : audio.pause()

  function volume() {
    const v = $('vol').value
    $('vol').style.setProperty('--at', v + '%')
    if (gain) gain.gain.value = (v / 100) ** 1.7
  }
  const length = () => audio.duration || songs[song][1]
  function time() {
    const p = Math.min(audio.currentTime / length(), 1)
    $('at').textContent = clock(audio.currentTime)
    $('seek').value = p * 1000
    $('seek').style.setProperty('--at', p * 100 + '%')
    $('seek').setAttribute('aria-valuetext', clock(audio.currentTime))
  }
  function jump(to) { audio.currentTime = Math.max(0, Math.min(to, length() - 0.05)); time() }

  function look(passed) {
    analyser.getByteFrequencyData(bins)
    const wide = context.sampleRate / analyser.fftSize
    for (let i = 0; i < BARS; i++) {
      const from = LOW * (HIGH / LOW) ** (i / BARS) / wide, to = LOW * (HIGH / LOW) ** ((i + 1) / BARS) / wide
      let most = 0
      for (let b = Math.floor(from); b <= Math.max(Math.floor(from), Math.ceil(to) - 1); b++) most = Math.max(most, bins[b])
      const now = most / 255 * (0.72 + 0.28 * i / BARS)
      bars[i] = Math.max(now, bars[i] - passed * 1.6)
      if (bars[i] >= marks[i]) { marks[i] = bars[i]; held[i] = 0.5 }
      else if ((held[i] -= passed) < 0) marks[i] = Math.max(bars[i], marks[i] - passed * 0.5)
    }
  }

  const canvas = $('bars'), c = canvas.getContext('2d')
  function draw() {
    const r = devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight
    if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r) }
    c.setTransform(r, 0, 0, r, 0, 0)
    c.clearRect(0, 0, w, h)
    const step = (w - 26) / BARS, high = h - 24, floor = h - 11
    const paint = c.createLinearGradient(0, floor - high, 0, floor)
    paint.addColorStop(0, '#ff7a5c'); paint.addColorStop(0.45, '#d92638'); paint.addColorStop(1, '#7a1320')
    for (let i = 0; i < BARS; i++) {
      const x = 14 + i * step
      c.fillStyle = paint
      c.fillRect(x, floor - bars[i] * high, step - 2, bars[i] * high)
      c.fillStyle = '#f4ebe8'
      c.fillRect(x, floor - marks[i] * high - 2, step - 2, 2)
    }
  }
  function frame(t) {
    const passed = Math.min((t - last) / 1000, 0.1)
    last = t
    look(passed); draw(); time()
    drawing = audio.paused ? 0 : requestAnimationFrame(frame)
  }

  const shown = () => {
    $('play').setAttribute('aria-label', audio.paused ? 'Play' : 'Pause')
    $('play').querySelector('path').setAttribute('d', audio.paused ? PLAY : PAUSE)
    $('bar').textContent = audio.paused ? 'Bloodamp' : `The Transfusions – ${songs[song][0]} – Bloodamp`
  }
  audio.addEventListener('play', () => { shown(); if (!drawing) { last = performance.now(); drawing = requestAnimationFrame(frame) } })
  audio.addEventListener('pause', shown)
  audio.addEventListener('seeked', time)
  audio.addEventListener('ended', () => { if (song < songs.length - 1) { load(song + 1); play() } else load(0), shown() })

  const move = by => { const on = !audio.paused; load(song + by); if (on) play(); else shown() }
  $('play').addEventListener('click', toggle)
  $('next').addEventListener('click', () => move(1))
  $('prev').addEventListener('click', () => move(-1))
  $('seek').addEventListener('input', () => jump($('seek').value / 1000 * length()))
  $('vol').addEventListener('input', volume)
  $('').addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const louder = by => { $('vol').value = +$('vol').value + by; volume() }
    const does = {
      ' ': toggle, ArrowLeft: () => jump(audio.currentTime - 5), ArrowRight: () => jump(audio.currentTime + 5),
      ArrowUp: () => louder(5), ArrowDown: () => louder(-5), n: () => move(1), b: () => move(-1), 0: () => jump(0),
    }[e.key]
    // Space on one of the three round buttons presses that button.
    if (!does || (e.key === ' ' && e.target.closest('.ctl button'))) return
    e.preventDefault(); does()
  })
  new ResizeObserver(draw).observe(canvas)
  load(0); volume(); draw()
}
