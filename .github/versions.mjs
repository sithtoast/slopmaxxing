// Puts the newest released versions and the numbers of stars on the pages: `node .github/versions.mjs`.
// It fills in what's marked with data-release or data-stars. All other words on the pages are written by hand.
import { readFile, writeFile } from 'node:fs/promises'

const PROJECTS = [
  { name: 'Bloodamp', page: 'bloodamp/index.html', repo: 'sithtoast/bloodamp', changelog: 'CHANGELOG.md', newest: newestRelease },
  // Heparin has no releases on GitHub. What people get is the container, so its version counts.
  { name: 'Heparin', page: 'heparin/index.html', repo: 'sithtoast/heparin', changelog: 'heparin/CHANGELOG.md', newest: newestContainer },
  // The packages have no releases, only tags, and share a page. So what's marked there begins with their name.
  ...['Ferritin', 'Angiogram', 'Korotkoff'].map(name => (
    { name, page: 'trinity/index.html', mark: `${name.toLowerCase()} `, repo: `sithtoast/${name.toLowerCase()}`, changelog: 'CHANGELOG.md', newest: newestTag })),
]

const PAGES = ['index.html', ...new Set(PROJECTS.map(p => p.page))]

const root = new URL('../', import.meta.url)
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

async function get(url, headers = {}) {
  const answer = await fetch(url, { headers: { 'User-Agent': 'site-versions', ...headers }, signal: AbortSignal.timeout(20_000) })
  if (!answer.ok) throw new Error(`${url} answered ${answer.status}`)
  return answer
}

async function ask(path) {
  const token = process.env.GITHUB_TOKEN
  return (await get(`https://api.github.com/repos/${path}`, token ? { Authorization: `Bearer ${token}` } : {})).json()
}

const last = names => names.filter(t => /^\d+\.\d+\.\d+$/.test(t)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1)

async function newestRelease(repo) {
  const release = await ask(`${repo}/releases/latest`)
  return { version: release.tag_name.replace(/^v/, ''), files: release.assets }
}

async function newestContainer(repo) {
  const { token } = await (await get(`https://ghcr.io/token?scope=repository:${repo}:pull`)).json()
  const { tags } = await (await get(`https://ghcr.io/v2/${repo}/tags/list?n=1000`, { Authorization: `Bearer ${token}` })).json()
  return { version: last(tags), files: [] }
}

async function newestTag(repo) {
  const tags = await ask(`${repo}/tags?per_page=100`)
  return { version: last(tags.map(t => t.name.replace(/^v/, ''))), files: [] }
}

// The day is the one in the changelog: "## 0.6.0 - 2026-12-30" or "## 0.38.2 (2026-12-31)".
async function dayOf({ repo, changelog }, version) {
  const text = await (await get(`https://raw.githubusercontent.com/${repo}/v${version}/${changelog}`)).text()
  const line = text.split('\n').find(l => l.startsWith(`## ${version} `))
  const day = line?.match(/\b(\d{4})-(\d\d)-(\d\d)\b/)
  if (!day || !MONTHS[day[2] - 1]) throw new Error(`${changelog} has no day for ${version}`)
  return { iso: day[0], words: `${+day[3]} ${MONTHS[day[2] - 1]} ${day[1]}` }
}

function fill(html, { repo, mark = '' }, version, files, day) {
  const seen = { version: 0, date: 0 }
  const filled = html.replace(/<(strong|time|a)\b([^>]*?) data-release="([^"]+)"[^>]*>.*?<\/\1>/g, (all, tag, before, marked) => {
    if (!marked.startsWith(mark)) return all
    const what = marked.slice(mark.length)
    if (what === 'version') { seen.version++; return `<strong data-release="${marked}">${version}</strong>` }
    if (what === 'date') { seen.date++; return `<time data-release="${marked}" datetime="${day.iso}">${day.words}</time>` }
    // A download: what's marked is how its file's name ends, after the version.
    const name = `${repo.split('/')[1]}-${version}-${what}`
    const file = files.find(f => f.name === name)
    if (!file) throw new Error(`release ${version} has no ${name}`)
    const label = all.match(/<b>.*?<\/b>/)[0], kind = what.match(/\.(tar\.gz|\w+)$/)[1]
    return `<a${before} data-release="${what}" href="https://github.com/${repo}/releases/download/v${version}/${name}">${label}<span>${kind}, ${(file.size / 1e6).toFixed(1)} MB</span></a>`
  })
  if (seen.version !== 1 || seen.date !== 1) throw new Error('the page has to have one version and one date that are marked')
  return filled
}

for (const project of PROJECTS) {
  // If anything about a project isn't as expected, its page stays as it was, and the run fails so that it's noticed.
  try {
    const { version, files } = await project.newest(project.repo)
    if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`"${version}" isn't a version`)
    const day = await dayOf(project, version)
    const file = new URL(project.page, root), html = await readFile(file, 'utf8')
    const filled = fill(html, project, version, files, day)
    if (filled !== html) await writeFile(file, filled)
    console.log(`${project.name} ${version}, ${day.words}: ${filled === html ? 'already there' : 'updated'}`)
  } catch (e) {
    console.error(`${project.name}: ${e.message}. Its page wasn't changed.`)
    process.exitCode = 1
  }
}

// Stars are marked with their repository, on any page. One that can't be counted keeps the number it had.
// None at all is hidden, until there's a first one.
const STARS = /<span class="stars" data-stars="([^"]+)"(?: hidden)?>\d+<\/span>/g
const counted = new Map()
for (const page of PAGES) {
  const file = new URL(page, root), html = await readFile(file, 'utf8')
  for (const [, repo] of html.matchAll(STARS)) {
    if (counted.has(repo)) continue
    counted.set(repo, null)
    try {
      const { stargazers_count: stars } = await ask(repo)
      if (!Number.isInteger(stars)) throw new Error('GitHub gave no number of stars')
      counted.set(repo, stars)
      console.log(`${repo}: ${stars} stars`)
    } catch (e) {
      console.error(`${repo}: ${e.message}. Its stars weren't changed.`)
      process.exitCode = 1
    }
  }
  const filled = html.replace(STARS, (all, repo) => {
    const stars = counted.get(repo)
    return stars === null ? all : `<span class="stars" data-stars="${repo}"${stars ? '' : ' hidden'}>${stars}</span>`
  })
  if (filled !== html) await writeFile(file, filled)
}
