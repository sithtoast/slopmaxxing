// Makes the changelog pages out of each project's own changelog: `node .github/changelogs.mjs`.
// Everything in changelog/ comes from here, so change the words in the project, and the looks here or in css/changelog.css.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { ask, dayInWords, newestFile } from './github.mjs'

const PROJECTS = [
  { name: 'Bloodamp', page: 'bloodamp/', look: 'bloodamp', font: 'Anton' },
  { name: 'Heparin', page: 'heparin/', look: 'heparin', file: 'heparin/CHANGELOG.md' },
  { name: 'Ferritin', page: 'trinity/#ferritin', look: 'trinity', font: 'Jacquard+24' },
  { name: 'Angiogram', page: 'trinity/#angiogram', look: 'trinity', font: 'Jacquard+24' },
  { name: 'Korotkoff', page: 'trinity/#korotkoff', look: 'trinity', font: 'Jacquard+24' },
  { name: 'Blibbed', page: 'blibbed/', look: 'blibbed', sign: 'blibbed/media/name.png' },
  { name: 'Mesmer', page: 'mesmer/', look: 'mesmer', font: 'Fascinate' },
  { name: 'palscape-blood' },
  { name: 'cannula' },
].map(p => ({ file: 'CHANGELOG.md', ...p, slug: p.name.toLowerCase(), repo: `sithtoast/${p.name.toLowerCase()}` }))

const root = new URL('../', import.meta.url)
const safe = text => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

// As much Markdown as the changelogs use. What it doesn't know is an error, so that no page shows it raw.
function markdown(lines, base) {
  const link = (to, words) => {
    const url = new URL(to, base)
    if (!/^https?:$/.test(url.protocol)) throw new Error(`can't link to ${to}`)
    return `<a href="${safe(url.href)}">${words}</a>`
  }
  const inline = text => {
    let out = '', rest = text
    for (let m; (m = rest.match(/\\([\\`*_[\]<>#-])|(`+)(.+?)\2(?!`)|\*\*(.+?)\*\*|\*(?=\S)(.+?)\*|\[((?:`[^`]*`|[^\]])*)\]\(([^)\s]+)\)|<(https?:[^>\s]+)>/)); rest = rest.slice(m.index + m[0].length)) {
      out += safe(rest.slice(0, m.index))
      if (m[1]) out += safe(m[1])
      else if (m[3]) out += `<code>${safe(m[3].trim())}</code>`
      else if (m[4]) out += `<strong${/^breaking\b/i.test(m[4]) ? ' class="hot"' : ''}>${inline(m[4])}</strong>`
      else if (m[5]) out += `<em>${inline(m[5])}</em>`
      else if (m[7]) out += link(m[7], inline(m[6]))
      else out += link(m[8], safe(m[8]))
    }
    return out + safe(rest)
  }
  const ITEM = /^(?:([-*+])|\d+\.) +/, FENCE = /^```/, HEADING = /^#{3,6} +(.*)$/
  const starts = line => ITEM.test(line) || FENCE.test(line) || HEADING.test(line)
  const blocks = lines => {
    const out = []
    for (let i = 0; i < lines.length;) {
      const line = lines[i]
      if (!line.trim()) { i++; continue }
      if (FENCE.test(line)) {
        const end = lines.findIndex((l, n) => n > i && FENCE.test(l))
        if (end < 0) throw new Error('some code never ends')
        out.push(`<pre><code>${safe(lines.slice(i + 1, end).join('\n'))}</code></pre>`)
        i = end + 1
      } else if (HEADING.test(line)) {
        const words = line.match(HEADING)[1]
        out.push(`<h3${/breaking/i.test(words) ? ' class="hot"' : ''}>${inline(words)}</h3>`)
        i++
      } else if (ITEM.test(line)) {
        const tag = line.match(ITEM)[1] ? 'ul' : 'ol', items = []
        while (i < lines.length && ITEM.test(lines[i]) && (lines[i].match(ITEM)[1] ? 'ul' : 'ol') === tag) {
          const item = [lines[i].replace(ITEM, '')]
          for (i++; i < lines.length; i++) {
            if (/^ {2}/.test(lines[i])) item.push(lines[i].replace(/^ {2,3}(?=\S)|^ {2}/, ''))
            else if (!lines[i].trim()) item.push('')
            else if (item.at(-1) && !starts(lines[i])) item.push(lines[i])
            else break
          }
          items.push(`<li>${blocks(item).join('').replace(/^<p>(.*?)<\/p>/s, '$1')}</li>`)
        }
        out.push(`<${tag}>${items.join('\n')}</${tag}>`)
      } else {
        if (/^\s*(\||>|!\[|<(?!https?:))/.test(line)) throw new Error(`can't show "${line.slice(0, 60)}"`)
        const words = [line.trim()]
        for (i++; i < lines.length && lines[i].trim() && !starts(lines[i]); i++) words.push(lines[i].trim())
        out.push(`<p>${inline(words.join(' '))}</p>`)
      }
    }
    return out
  }
  return blocks(lines)
}

// The parts under "## 0.6.0 - 2026-12-30", "## 0.38.2 (2026-12-31)" or "## [0.16.0] - 2027-01-01". Others, such as
// "## Before that (2026-12-26 to 2026-12-27)", keep their words. What's unreleased isn't shown.
function read(text, base) {
  const parts = []
  let fenced = false
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('```')) fenced = !fenced
    if (!fenced && line.startsWith('## ')) parts.push({ title: line.slice(3).trim(), lines: [] })
    else parts.at(-1)?.lines.push(line)
  }
  return parts.filter(p => !/^\[?unreleased\b/i.test(p.title)).map(({ title, lines }) => {
    const [, version, day] = title.match(/^\[?(\d+\.\d+\.\d+)\]?(?: - | \()(\d{4}-\d\d-\d\d)\)?$/) ?? []
    if (!version && /^\[?v?\d/.test(title)) throw new Error(`"${title}" isn't a version and its day`)
    const [, words, when] = title.match(/^(.*?)(?: \((.*)\))?$/)
    const body = markdown(lines, base).join('\n')
    return { version, day, words, when: when?.replace(/\d{4}-\d\d-\d\d/g, dayInWords), body, breaking: body.includes('class="hot"') }
  })
}

async function all(path) {
  const found = []
  for (let page = 1; ; page++) {
    const some = await ask(`${path}?per_page=100&page=${page}`)
    found.push(...some)
    if (some.length < 100) return found
  }
}

function show(project, parts, tags, releases) {
  const { name, slug, repo, file, page, look, font, sign } = project
  const github = `https://github.com/${repo}`
  const versions = parts.filter(p => p.version), latest = versions[0].version
  const home = page ? `../../${page}` : github
  const about = `What's new in each version of ${name}. The latest is ${latest}.`

  const rail = part => {
    if (!part.version) return `<h2>${safe(part.words)}</h2>${part.when ? `\n        <p>${safe(part.when)}</p>` : ''}`
    const { version, day, breaking } = part, tag = `v${version}`
    const before = versions.slice(versions.indexOf(part) + 1).find(p => tags.has(`v${p.version}`))
    const links = tags.has(tag) ? [
      releases.has(tag) ? `<a class="out" href="${github}/releases/tag/${tag}">release</a>` : `<a class="out" href="${github}/tree/${tag}">code</a>`,
      ...before ? [`<a class="out" href="${github}/compare/v${before.version}...${tag}">compare</a>`] : [],
    ] : []
    return [
      `<h2><a href="#${tag}">${version}</a>${version === latest ? ' <span class="stamp">latest</span>' : ''}${breaking ? ' <span class="breaking">breaking</span>' : ''}</h2>`,
      `<p><time datetime="${day}">${dayInWords(day)}</time></p>`,
      ...tags.has(tag) ? [`<p>commit <a href="${github}/commit/${tags.get(tag)}">${tags.get(tag).slice(0, 7)}</a></p>`] : [],
      ...links.length ? [`<p class="links">${links.join(' ')}</p>`] : [],
    ].join('\n        ')
  }

  return `<!doctype html>
<!-- Made by .github/changelogs.mjs. Changes made here are lost. -->
<html lang="en"${look ? ` data-project="${look}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} changelog</title>
<meta name="description" content="${about}">
<link rel="canonical" href="https://slopmaxxing.pro/changelog/${slug}/">
<meta property="og:title" content="${name} changelog">
<meta property="og:description" content="${about}">
<meta property="og:url" content="https://slopmaxxing.pro/changelog/${slug}/">${look ? `
<meta property="og:image" content="https://slopmaxxing.pro/${look}/media/card.jpg">
<meta name="twitter:card" content="summary_large_image">` : ''}
<meta name="theme-color" content="#0b0a09">
<link rel="icon" href="../../${look ? `${look}/media/icon.png` : 'favicon.svg'}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${font ? `family=${font}&` : ''}family=Recursive:slnt,wght,CASL,CRSV,MONO@-15..0,300..1000,0..1,0..1,0..1&display=swap">
<link rel="stylesheet" href="../../css/site.css">
<link rel="stylesheet" href="../../css/changelog.css">
</head>
<body>
<svg class="defs" aria-hidden="true"><filter id="ink" x="-5%" y="-20%" width="110%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".045 .11" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="2.5" xChannelSelector="R" yChannelSelector="G"/></filter></svg>
<main>
  <header class="top">
    <div class="bar"><a class="name" href="${home}">${sign ? `<img src="../../${sign}" alt="${name}">` : `<span>${name}</span>`}</a><nav class="corner" aria-label="Site"><a href="../../">slopmaxxing</a><a class="out" href="${github}">github</a></nav></div>
    <div class="title"><h1>changelog</h1><p>${versions.length} version${versions.length === 1 ? '' : 's'} · latest <a href="#v${latest}">${latest}</a></p></div>
    <p class="about">what's new in each version of ${name}, newest first. <span>it's written in <a href="${github}/blob/HEAD/${file}">${file.split('/').at(-1)}</a>, and this page follows within about an hour.</span></p>${versions.some(v => v.breaking) ? `
    <p class="warn"><strong class="hot">breaking</strong> marks what programs that use it have to change.</p>` : ''}
    <nav class="versions" aria-labelledby="h-versions"><h2 id="h-versions">versions</h2><ul>${versions.map(v => `<li><a href="#v${v.version}">${v.version}</a></li>`).join('')}</ul></nav>
  </header>
${parts.map(part => `  <section class="version"${part.version ? ` id="v${part.version}"` : ''}>
    <div class="rail"><div>
        ${rail(part)}
    </div></div>
    <div class="notes">
${part.body}
    </div>
  </section>`).join('\n')}
</main>
<footer class="foot">changelogs: ${PROJECTS.map(p => p === project ? `<span aria-current="page">${p.slug}</span>` : `<a href="../${p.slug}/">${p.slug}</a>`).join(' · ')}</footer>
</body>
</html>
`
}

await Promise.all(PROJECTS.map(async project => {
  // If anything isn't as expected, the page stays as it was, and the run fails so that it's noticed.
  try {
    const { slug, repo, file } = project
    const [text, tags, releases] = await Promise.all([
      newestFile(repo, file), all(`${repo}/tags`), all(`${repo}/releases`)])
    const parts = read(text, `https://github.com/${repo}/blob/HEAD/${file}`)
    if (!parts.some(p => p.version)) throw new Error(`${file} has no versions`)
    const html = show(project, parts, new Map(tags.map(t => [t.name, t.commit.sha])), new Set(releases.filter(r => !r.draft).map(r => r.tag_name)))
    const path = new URL(`changelog/${slug}/index.html`, root)
    const was = await readFile(path, 'utf8').catch(() => '')
    if (was !== html) { await mkdir(new URL('.', path), { recursive: true }); await writeFile(path, html) }
    console.log(`${project.name}: ${parts.length} parts, ${was === html ? 'already there' : 'updated'}`)
  } catch (e) {
    console.error(`${project.name}: ${e.message}. Its changelog wasn't changed.`)
    process.exitCode = 1
  }
}))
