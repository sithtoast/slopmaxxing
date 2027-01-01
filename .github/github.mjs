// What versions.mjs and changelogs.mjs both need.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export async function get(url, headers = {}) {
  const answer = await fetch(url, { headers: { 'User-Agent': 'site-versions', ...headers }, signal: AbortSignal.timeout(20_000) })
  if (!answer.ok) throw new Error(`${url} answered ${answer.status}`)
  return answer
}

const api = (path, headers) => {
  const token = process.env.GITHUB_TOKEN
  return get(`https://api.github.com/repos/${path}`, token ? { ...headers, Authorization: `Bearer ${token}` } : headers)
}

export const ask = async path => (await api(path)).json()

// A file as it is now. raw.githubusercontent.com may still have an older one for a while.
export const newestFile = async (repo, file) => (await api(`${repo}/contents/${file}`, { Accept: 'application/vnd.github.raw+json' })).text()

// "2026-12-30" in words: "30 December 2026".
export function dayInWords(iso) {
  const [, year, month, day] = iso.match(/^(\d{4})-(\d\d)-(\d\d)$/) ?? []
  if (!MONTHS[month - 1]) throw new Error(`"${iso}" isn't a day`)
  return `${+day} ${MONTHS[month - 1]} ${year}`
}
