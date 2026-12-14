#!/usr/bin/env node

import {isUtf8} from 'node:buffer'
import {readFile, writeFile} from 'node:fs/promises'
import {parseArgs} from 'node:util'
import {fromHtml} from 'hast-util-from-html'
import {toHtml} from 'hast-util-to-html'
import {glob} from 'tinyglobby'
import {SKIP, visit} from 'unist-util-visit'
import {createLinkFavicons} from './core.js'

const help = `Usage: rehype-link-favicons [options] <file | directory | glob> ...

Add favicons to external text links in UTF-8 HTML files in place.
Run after your site build and before deployment.

  rehype-link-favicons "_site/**/*.html"
  rehype-link-favicons dist --ignore-host example.com
  rehype-link-favicons index.html --dry-run

Options:
  --dry-run           Count eligible links by file without fetching or writing
  --ignore-host HOST  Skip a hostname and its subdomains (repeatable)
  --size PIXELS       Icon width and height (default 16)
  --position SIDE     Insert at start or end of link text (default start)
  --cache-dir PATH    Directory for cached icons
  --no-inline         Let browsers fetch icons from the first provider
  -h, --help          Show this help`

async function main() {
  const {values, positionals} = parseArgs({
    allowPositionals: true,
    options: {
      help: {type: 'boolean', short: 'h'},
      'dry-run': {type: 'boolean'},
      'ignore-host': {type: 'string', multiple: true},
      size: {type: 'string'},
      position: {type: 'string'},
      'cache-dir': {type: 'string'},
      'no-inline': {type: 'boolean'}
    }
  })
  if (values.help) return console.log(help)
  if (!positionals.some((pattern) => pattern && !pattern.startsWith('!'))) {
    throw new Error('Provide an HTML file, directory or glob. See --help.')
  }
  const size = Number(values.size ?? 16)
  if (!Number.isSafeInteger(size) || size < 1) throw new Error('--size must be a positive integer')
  const position = values.position ?? 'start'
  if (position !== 'start' && position !== 'end') throw new Error('--position must be start or end')

  const favicons = createLinkFavicons({
    size,
    position,
    cacheDir: values['cache-dir'],
    ignoreHosts: values['ignore-host'],
    inline: !values['no-inline']
  })
  const paths = await glob(positionals, {
    followSymbolicLinks: false,
    ignore: ['**/node_modules/**']
  })
  const files = paths.filter((path) => /\.html?$/i.test(path)).sort()
  if (!files.length) throw new Error('No HTML files matched: ' + positionals.join(' '))

  let changed = 0
  let total = 0
  for (const path of files) {
    const bytes = await readFile(path)
    if (!isUtf8(bytes)) throw new Error(`Expected UTF-8 HTML in ${path}`)
    const html = bytes.toString()
    const tree = fromHtml(html, {verbose: true})
    /** @type {{offset: number, hostname: string}[]} */
    const links = []
    visit(tree, 'element', (element) => {
      if (element.tagName === 'svg' || element.tagName === 'math') return SKIP
      if (element.tagName !== 'a') return
      const tags = element.data?.position
      const offset = position === 'start' ? tags?.opening?.end.offset : tags?.closing?.start.offset
      if (offset === undefined) return
      const hostname = favicons.match(element, {path})
      if (hostname) links.push({offset, hostname})
    })
    if (!links.length) continue
    if (values['dry-run']) {
      console.log(`${path}: ${links.length}`)
      total += links.length
      continue
    }

    // Serialize only the new images. Keep the original HTML, including whitespace,
    // entities and inline scripts, even when the parser reorders elements.
    links.sort((a, b) => a.offset - b.offset)
    const images = await Promise.all(links.map(({hostname}) => favicons.icon(hostname)))
    let cursor = 0
    let output = ''
    for (const [index, image] of images.entries()) {
      if (!image) continue
      const {offset} = links[index]
      output += html.slice(cursor, offset) + toHtml(image)
      cursor = offset
      total++
    }
    if (cursor) {
      await writeFile(path, output + html.slice(cursor))
      changed++
    }
  }
  const scanned = `${files.length} HTML file${files.length === 1 ? '' : 's'}`
  console.log(
    values['dry-run']
      ? `Dry run: ${total} eligible link${total === 1 ? '' : 's'} in ${scanned}.`
      : `Added ${total} favicon${total === 1 ? '' : 's'}. Updated ${changed} of ${scanned}.`
  )
}

main().catch((error) => {
  console.error('rehype-link-favicons: ' + error.message)
  process.exitCode = 1
})
