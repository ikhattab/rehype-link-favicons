import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'
import {promisify} from 'node:util'

const cli = fileURLToPath(new URL('../lib/cli.js', import.meta.url))
const exec = promisify(execFile)
const link = "<a title='a > b' href='https://dev.to/x?a=b&amp;c=d'><em>Dev</em></a>"
const icon = 'data:image/png;base64,YWJj'

/** @param {import('node:test').TestContext} t */
async function fixture(t) {
  const cwd = await mkdtemp(join(tmpdir(), 'favicons-cli-'))
  t.after(() => rm(cwd, {recursive: true, force: true}))
  await mkdir(join(cwd, '_site', 'blog'), {recursive: true})
  return {
    cwd,
    /** @param {string} path */
    read: (path) => readFile(join(cwd, path), 'utf8'),
    /** @param {string} path @param {string} html */
    write: (path, html) => writeFile(join(cwd, path), html),
    /** @param {...string} args */
    run: (...args) => exec(process.execPath, [cli, ...args], {cwd})
  }
}

test('Jekyll glob inlines cached icons, preserves original markup and is repeatable', async (t) => {
  const {cwd, read, write, run} = await fixture(t)
  await mkdir(join(cwd, '.icons'))
  await write('.icons/dev.to-32.txt', icon)
  const html = `\uFEFF<!DOCTYPE HTML>\r\n<html lang=en><body>🌍 ${link} &amp; ${link}\r\n</body></html>`
  await write('_site/index.html', html)
  await write('_site/blog/post.html', link)
  await write('_site/blog/post.md', link)
  await write('source.html', link)
  const args = ['_site/**/*.html', '--cache-dir', '.icons']
  const {stdout} = await run(...args)
  assert.match(stdout, /3 favicons/)
  const img = `<img src="${icon}" alt="" width="16" height="16" loading="lazy" decoding="async" class="link-favicon">`
  const expected = html.replaceAll('<em>', img + '<em>')
  assert.equal(await read('_site/index.html'), expected)
  assert.equal(await read('_site/blog/post.html'), link.replace('<em>', img + '<em>'))
  assert.equal(await read('_site/blog/post.md'), link)
  assert.equal(await read('source.html'), link)
  assert.match((await run(...args)).stdout, /0 favicons/)
  assert.equal(await read('_site/index.html'), expected)
})

test('directory mode skips non-HTML, symlinks, ignored hosts and ineligible links', async (t) => {
  const {cwd, read, write, run} = await fixture(t)
  const skip =
    '<a href="https://docs.example.org">Docs</a><a href="https://example.com">Home</a>' +
    '<a href="/notes">Notes</a><a href="https://dev.to"><img src="logo.png"></a>' +
    `<script>const html = "${link}"</script><svg><a href="https://dev.to">Dev</a></svg>`
  await write('_site/blog/a file.htm', skip + link)
  await write('_site/data.txt', link)
  await write('outside.html', link)
  await symlink(join(cwd, 'outside.html'), join(cwd, '_site', 'other.html'))
  await run(
    '_site',
    '--ignore-host',
    'example.com',
    '--ignore-host',
    'example.org',
    '--position',
    'end',
    '--size',
    '20',
    '--no-inline'
  )
  const output = await read('_site/blog/a file.htm')
  assert.ok(output.startsWith(skip))
  assert.match(
    output,
    /<\/em><img src="https:\/\/www.google.com\/.*sz=40" alt="" width="20".*><\/a>$/
  )
  assert.equal(await read('_site/data.txt'), link)
  assert.equal(await read('outside.html'), link)
})

test('dry run reports eligible links without changing pages or populating the cache', async (t) => {
  const {cwd, read, write, run} = await fixture(t)
  await write('_site/index.html', link)
  const {stdout} = await run('_site/index.html', '--dry-run')
  assert.match(stdout, /_site\/index.html: 1/)
  assert.equal(await read('_site/index.html'), link)
  assert.deepEqual(await readdir(cwd), ['_site'])
})

test('prints help and fails on missing inputs or invalid flags before writing', async (t) => {
  const {run, write, read} = await fixture(t)
  await write('_site/index.html', link)
  assert.match((await run('--help')).stdout, /Usage: rehype-link-favicons/)
  await assert.rejects(run(), /Provide an HTML file/)
  await assert.rejects(run('missing/**/*.html'), /No HTML files matched/)
  await assert.rejects(run('_site', '--size', '0'), /positive integer/)
  await assert.rejects(run('_site', '--position', 'left'), /start or end/)
  await assert.rejects(run('_site', '--typo'), /--typo/)
  assert.equal(await read('_site/index.html'), link)
})
