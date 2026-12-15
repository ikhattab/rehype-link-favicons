import {copyFile, mkdir, readFile, writeFile} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {build} from 'esbuild'
import rehypeStringify from 'rehype-stringify'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import {unified} from 'unified'
import rehypeLinkFavicons from '../index.js'

const article = `
I keep project notes in [Notion](https://notion.so), design in [Figma](https://figma.com),
and ship code on [GitHub](https://github.com). My coding playlist lives on [Spotify](https://spotify.com).

When I get stuck, I look for a walkthrough on [YouTube](https://youtube.com) or ask
around on [Discord](https://discord.com). Then I share the result on
[Bluesky](https://bsky.app) and [Reddit](https://reddit.com).
`

// Each entry is a tile color, foreground color, and the printed logo's width.
const artwork = {
  github: ['#202124', 'white', 68],
  bluesky: ['#1689ff', 'white', 66],
  youtube: ['#ffffff', '#ff0033', 72],
  figma: ['#242426', '', 70],
  notion: ['#ffffff', '#151515', 65],
  spotify: ['#1ed760', '#0d1511', 70],
  discord: ['#5865f2', 'white', 68],
  reddit: ['#ff500b', 'white', 70]
}

await mkdir('dist', {recursive: true})
// Keep the animation separate so page.js can skip it for reduced motion or no WebGL 2.
await build({
  entryPoints: ['site/scene.js'],
  outfile: 'dist/scene.js',
  format: 'esm',
  bundle: true,
  minify: true
})
for (const file of ['style.css', 'page.js', 'mark.svg', 'reel.mp4']) {
  await copyFile('site/' + file, 'dist/' + file)
}
for (const [asset, name] of Object.entries({
  'three/LICENSE': 'three-license.txt',
  '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2': 'sans.woff2',
  '@fontsource-variable/dm-sans/LICENSE': 'sans-license.txt',
  '@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2': 'serif.woff2',
  '@fontsource/instrument-serif/LICENSE': 'serif-license.txt',
  'simple-icons/LICENSE.md': 'icons-license.txt'
})) {
  await copyFile('node_modules/' + asset, 'dist/' + name)
}

async function logoPath(name) {
  const file = await readFile('node_modules/simple-icons/icons/' + name + '.svg', 'utf8')
  return file.split('</title>')[1].split('</svg>')[0]
}

const icons = new Map()
let tiles = ''
for (const [name, [base, ink, width]] of Object.entries(artwork)) {
  const logo =
    name === 'figma'
      ? `
    <path fill="#f24e1e" d="M12 0H8a4 4 0 0 0 0 8h4Z"/>
    <path fill="#ff7262" d="M12 0h4a4 4 0 0 1 0 8h-4Z"/>
    <path fill="#a259ff" d="M12 8H8a4 4 0 0 0 0 8h4Z"/>
    <circle fill="#1abcfe" cx="16" cy="12" r="4"/>
    <path fill="#0acf83" d="M12 16H8a4 4 0 1 0 4 4Z"/>`
      : await logoPath(name)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 100 100">
    <rect width="100" height="100" rx="21" fill="${base}"/>
    <g fill="${ink || 'none'}" transform="translate(${(100 - width) / 2} ${(100 - width) / 2}) scale(${width / 24})">${logo}</g>
  </svg>`
  icons.set(name, svg)
  const src = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
  tiles += `<div class="tile ${name}" data-color="${base}">
    <img alt="" src="${src}" />
  </div>`
}

// Use the real transformer, with local artwork so the demo builds even offline.
const html = await unified()
  .use(remarkParse)
  .use(remarkRehype)
  .use(rehypeLinkFavicons, {
    cacheDir: false,
    providers: [(host) => (host === 'bsky.app' ? 'bluesky' : host.split('.')[0])],
    fetch: async (name) =>
      new Response(icons.get(name), {headers: {'Content-Type': 'image/svg+xml'}})
  })
  .use(rehypeStringify)
  .process(article)
if (String(html).split('class="link-favicon"').length !== icons.size + 1) {
  throw new Error('Every demo link should have an inline favicon')
}

// Keep the setup examples in sync with the package documentation.
const readme = await readFile('README.md', 'utf8')
const examples = []
for (const [name, icon, filename] of [
  ['Static HTML', 'html5', 'Terminal'],
  ['Jekyll', 'jekyll', 'Terminal'],
  ['Astro', 'astro', 'astro.config.mjs'],
  ['Next.js', 'nextdotjs', 'next.config.mjs'],
  ['Docusaurus', 'docusaurus', 'docusaurus.config.js'],
  ['unified', null, 'JavaScript']
]) {
  const section = readme.split('### ' + name + '\n')[1].split('\n##')[0]
  const language = filename === 'Terminal' ? 'sh' : 'js'
  const code = section.split('```' + language + '\n')[1].split('\n```')[0]
  const mark = icon
    ? await logoPath(icon)
    : '<path fill="none" stroke="currentColor" d="M7 6 1 12l6 6M17 6l6 6-6 6M14 3l-4 18"/>'
  examples.push(`<label>
    <input type="radio" name="setup" value="${name}" data-file="${filename}" ${examples.length ? '' : 'checked'}>
    <svg viewBox="0 0 24 24" aria-hidden="true">${mark}</svg>${name}
    <template>${code.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</template>
  </label>`)
}
const template = (await readFile('site/index.html', 'utf8'))
  .replace('<!-- github -->', await logoPath('github'))
  .replace('<!-- examples -->', examples.join(''))
const homepage = template.replace('<!-- tiles -->', tiles).replace('<!-- article -->', String(html))
await writeFile('dist/index.html', homepage)
console.log('Built dist/index.html')
await buildComparison()

async function buildComparison() {
  let article = String(html)
  let caps = ''
  // Cross sections of the rounded bevel, from the side wall to the printed face.
  const bevel = Array.from({length: 6}, (_, i) => `<span style="--i:${i}"></span>`).join('')
  for (const [name, svg] of icons) {
    const src = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
    article = article.replace(`src="${src}"`, `src="${src}" style="anchor-name:--${name}"`)
    caps += `<div class="tile ${name}" style="position-anchor:--${name};--base:${artwork[name][0]}">
      <div class="cap">${bevel}<img alt="" src="${src}" /></div>
    </div>`
  }
  await copyFile('site/flight.css', 'dist/flight.css')
  await copyFile('site/social.jpg', 'dist/social.jpg')
  const embed = (page) => page.replaceAll('href="https://', 'target="_top" href="https://')
  const original = embed(homepage)
  const experiment = embed(
    template
      .replace('<title>', '<title>CSS · ')
      .replace('</head>', '<link rel="stylesheet" href="./flight.css" /></head>')
      .replace('class="flight"', 'class="flight css-flight"')
      .replace('<!-- tiles -->', caps)
      .replace('<!-- article -->', article)
  )
  const gzip = (data) => gzipSync(data, {level: 9}).length
  const css = gzip(await readFile('dist/flight.css')) + gzip(experiment) - gzip(original)
  const three = gzip(await readFile('dist/scene.js'))
  const comparison = (await readFile('site/compare.html', 'utf8'))
    .replace('{{css}}', (css / 1000).toFixed(1))
    .replace('{{three}}', (three / 1000).toFixed(1))
  await writeFile('dist/three.html', original)
  await writeFile('dist/css.html', experiment)

  // The two frames share the homepage assets at the project root.
  function render(root, path) {
    return comparison
      .replaceAll('{{assets}}', path ? '../' : './')
      .replaceAll('{{url}}', root + path)
      .replace('{{image}}', root + 'social.jpg')
  }
  await mkdir('dist/compare', {recursive: true})
  await writeFile(
    'dist/compare/index.html',
    render('https://ikhattab.github.io/rehype-link-favicons/', 'compare/')
  )
  console.log('Built dist/compare/index.html, dist/css.html and dist/three.html')

  if (process.argv.includes('--css')) {
    await writeFile('dist/compare.html', render('https://css-vs-threejs.pages.dev/', ''))
    console.log('Built dist/compare.html for Cloudflare Pages')
  }
}
