// A clip only runs while it can be seen.
{
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const watch = new IntersectionObserver(all => { for (const { target: v, isIntersecting: on } of all) if (!on) v.pause(); else if (!still.matches) v.play().catch(() => {}) }, { threshold: .3 })
  document.querySelectorAll('.look video').forEach(v => watch.observe(v))
}

// The torn picture and the mended one.
{
  const comb = document.getElementById('comb'), at = comb.querySelector('input')
  const show = () => comb.style.setProperty('--at', at.value + '%')
  at.addEventListener('input', show); show()
}

// The listening test. Which of the two is the AAC is drawn anew each time the page opens.
{
  const box = document.getElementById('ears'), play = document.getElementById('ears-play'), said = box.querySelector('.said')
  const picks = [...box.querySelectorAll('.tabs button')], canvas = box.querySelector('canvas'), x2d = canvas.getContext('2d')
  const order = Math.random() < .5 ? ['tune.m4a', 'tune.flac'] : ['tune.flac', 'tune.m4a'], aac = order.indexOf('tune.m4a')
  let context, gains, source, look, bins, heard = 0, loading = false

  // Encoders put some silence first, and browsers differ in how much of it they cut. This finds how much later b is than a.
  // It goes by the smallest difference, as the loudest match can be another beat.
  const late = (a, b) => {
    const from = 30000, many = 6000; let least = Infinity, at = 0
    for (let lag = -3000; lag <= 5000; lag++) { let sum = 0; for (let i = 0; i < many && sum < least; i += 3) sum += (a[from + i] - b[from + i + lag]) ** 2; if (sum < least) { least = sum; at = lag } }
    return at
  }
  async function load() {
    context = new AudioContext()
    const [flac, other] = await Promise.all(['tune.flac', 'tune.m4a'].map(async f => {
      const answer = await fetch('media/' + f); if (!answer.ok) throw new Error(answer.status)
      return context.decodeAudioData(await answer.arrayBuffer())
    }))
    const lag = late(flac.getChannelData(0), other.getChannelData(0)), long = flac.length
    // Both go in one buffer with four channels, so they can't drift apart.
    const both = context.createBuffer(4, long, context.sampleRate)
    for (let c = 0; c < 2; c++) {
      both.copyToChannel(flac.getChannelData(c), c + (aac === 0 ? 2 : 0))
      const to = both.getChannelData(c + (aac === 0 ? 0 : 2)), from = other.getChannelData(c)
      for (let i = 0; i < long; i++) to[i] = from[i + lag] ?? 0
    }
    look = context.createAnalyser(); look.fftSize = 2048; look.smoothingTimeConstant = .8; bins = new Uint8Array(look.frequencyBinCount); look.connect(context.destination)
    gains = [0, 1].map(n => { const g = context.createGain(); g.gain.value = n === heard ? .8 : 0; g.connect(look); return g })
    return both
  }
  let both
  async function toggle() {
    if (loading) return
    if (source) { source.stop(); source = null; play.textContent = 'play'; return }
    if (!both) {
      loading = true; play.textContent = 'loading'
      try { both = await load() } catch { both = null; play.textContent = 'play'; said.textContent = "the tune couldn't be loaded here."; return } finally { loading = false }
    }
    context.resume()
    source = context.createBufferSource(); source.buffer = both; source.loop = true
    const split = context.createChannelSplitter(4); source.connect(split)
    gains.forEach((g, n) => { const pair = context.createChannelMerger(2); split.connect(pair, n * 2, 0); split.connect(pair, n * 2 + 1, 1); pair.connect(g) })
    source.start(); play.textContent = 'stop'; requestAnimationFrame(draw)
  }
  const choose = n => {
    heard = n; picks.forEach((b, i) => b.setAttribute('aria-pressed', i === n))
    gains?.forEach((g, i) => g.gain.setTargetAtTime(i === n ? .8 : 0, context.currentTime, .008))
  }
  // Five bars, as on the cube.
  const tall = [20, 52, 32, 64, 20], bars = [0, 0, 0, 0, 0], BANDS = [[40, 120], [120, 400], [400, 1500], [1500, 5000], [5000, 14000]]
  function draw() {
    const scale = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight
    if (canvas.width !== Math.round(w * scale)) { canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale) }
    x2d.setTransform(scale, 0, 0, scale, 0, 0); x2d.clearRect(0, 0, w, h)
    if (source) { look.getByteFrequencyData(bins); const wide = context.sampleRate / look.fftSize; BANDS.forEach(([a, b], i) => { let most = 0; for (let k = Math.floor(a / wide); k <= b / wide; k++) most = Math.max(most, bins[k]); bars[i] = most / 255 }) }
    x2d.strokeStyle = '#d92638'; x2d.lineCap = 'round'; x2d.lineWidth = 16
    bars.forEach((v, i) => { const x = w / 2 + (i - 2) * 30, half = source ? 4 + v * (h / 2 - 14) : tall[i] * .75; x2d.beginPath(); x2d.moveTo(x, h / 2 - half); x2d.lineTo(x, h / 2 + half); x2d.stroke() })
    if (source) requestAnimationFrame(draw)
  }
  new ResizeObserver(() => { if (!source) draw() }).observe(canvas)
  play.addEventListener('click', toggle)
  picks.forEach((b, n) => b.addEventListener('click', () => choose(n)))
  box.querySelectorAll('.press[value]').forEach(b => b.addEventListener('click', () => {
    said.textContent = `${+b.value === aac ? 'yes' : 'no'}, the AAC is the ${aac ? 'second' : 'first'}. it takes 0.3 MB, and the FLAC 1.8 MB.`
  }))
}
