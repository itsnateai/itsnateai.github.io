// Puts today's download totals from GitHub on the page. It changes only the number in each app's "downloads so far" line.
// Run once a day by .github/workflows/downloads.yml.
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const APP = /<article class="app" id="([\w-]+)"[\s\S]*?<\/article>/g
const COUNT = /(<p class="count"><strong>)([\d,]+)(<\/strong> downloads so far<\/p>)/g

export async function update(html, total) {
  const apps = [...html.matchAll(APP)], fresh = new Map()
  if (!apps.length) throw new Error('No apps found on the page, so nothing was changed')
  await Promise.all(apps.map(async ([part, id]) => {
    const lines = [...part.matchAll(COUNT)], repo = part.match(/github\.com\/itsnateai\/([\w.-]+)\/releases\//)?.[1]
    if (lines.length !== 1 || !repo) throw new Error(`${id}: the download line isn't where it should be, so nothing was changed`)
    const was = Number(lines[0][2].replaceAll(',', '')), now = await total(repo)
    if (!Number.isSafeInteger(now) || now < 0) throw new Error(`${id}: "${now}" isn't a download total, so nothing was changed`)
    if (now < was) return console.log(`::warning::${id} went down from ${was} to ${now}, so the page keeps ${was}`)
    console.log(`${id}: ${was} -> ${now}`)
    fresh.set(id, now.toLocaleString('en-US'))
  }))
  return html.replace(APP, (part, id) => fresh.has(id) ? part.replace(COUNT, (_, before, old, after) => before + fresh.get(id) + after) : part)
}

// The same rule as the rest of the site: programs only, every version.
async function fromGitHub(repo) {
  let sum = 0
  for (let page = 1; ; page++) {
    const r = await fetch(`https://api.github.com/repos/itsnateai/${repo}/releases?per_page=100&page=${page}`, { headers: process.env.GH_TOKEN ? { authorization: `Bearer ${process.env.GH_TOKEN}` } : {} })
    if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${repo}, so nothing was changed`)
    const releases = await r.json()
    for (const file of releases.filter(x => !x.draft).flatMap(x => x.assets)) if (/\.(exe|zip|msi)$/i.test(file.name)) sum += file.download_count
    if (releases.length < 100) return sum
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await writeFile('index.html', await update(await readFile('index.html', 'utf8'), fromGitHub))
