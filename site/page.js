const setups = document.querySelector('.setups')
const filename = document.querySelector('.filename')
const hint = document.querySelector('.hint')
const snippet = document.querySelector('pre code')
const install = document.querySelector('.editor code')
const manualCopy = document.querySelector('.editor textarea')
const hints = {
  'Static HTML':
    'Replace dist with your output folder or an HTML file. The CLI edits files in place. Add --dry-run to preview.',
  Jekyll:
    'Run the CLI after each Jekyll build, then deploy _site. Your posts and layouts stay untouched.'
}
const instructions = {
  'Static HTML':
    'Find the static HTML output folder. Run the rehype-link-favicons CLI on it after building and before deploying. For hand-written HTML, preview eligible links with --dry-run first. The CLI edits HTML in place.',
  Jekyll:
    'Run the rehype-link-favicons CLI on "_site/**/*.html" after bundle exec jekyll build and before deployment. Adjust the path for a custom destination. Preserve the Liquid templates and Markdown posts.',
  Astro:
    'Check the Astro version and Markdown processor. For Astro 7 with Sätteri, use @astrojs/markdown-satteri and register linkFavicons() from rehype-link-favicons/satteri in hastPlugins. For the unified processor or earlier Astro versions, add the default export from rehype-link-favicons to markdown.rehypePlugins.',
  'Next.js':
    'Find the existing Markdown or MDX pipeline. With @next/mdx, add the plugin to options.rehypePlugins. With Turbopack, use the package name as a string and JSON-serializable options. Otherwise use the default export.',
  Docusaurus:
    'Add the default export to the rehypePlugins arrays for the enabled docs and blog sections in the existing preset or plugin configuration. Leave disabled sections off.',
  unified:
    'Register the default export with .use() after remark-rehype and before rehype-stringify. Use async .process() or .run() and await the result.'
}

function setupPrompt(framework) {
  const ignore = hints[framework] ? '--ignore-host' : 'ignoreHosts'
  return `Add favicons to external links in this ${framework} project using rehype-link-favicons.

Inspect the existing configuration, package manager and lockfile. Check for Node.js 20 or later and install the required packages with the project's package manager. Preserve existing plugins and content.

${instructions[framework]}

Keep build-time inlining enabled. If the site has a known hostname, exclude it with ${ignore}. Style img.link-favicon in the content stylesheet so icons stay inline at 1em square, with margin 0 0.3em 0 0 and vertical-align -0.125em.

Run the project build and relevant tests. Check that an external text link gets an embedded favicon when available, and relative links and image links stay unchanged. Summarize the changes and any checks you couldn't complete.

Reference: https://github.com/ikhattab/rehype-link-favicons#quick-start`
}

function showSetup() {
  const setup = setups.querySelector('input:checked')
  manualCopy.hidden = true
  manualCopy.value = setupPrompt(setup.value)
  filename.textContent = setup.dataset.file
  snippet.textContent = setup.parentElement.querySelector('template').content.textContent
  hint.textContent = hints[setup.value] || ''
  hint.hidden = !hint.textContent
  install.textContent =
    'npm i rehype-link-favicons' + (setup.value === 'Astro' ? ' @astrojs/markdown-satteri' : '')
}
setups.addEventListener('change', showSetup)
showSetup()

const status = document.querySelector('[role=status]')
let timeout
for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const isPrompt = button.dataset.copy === 'prompt'
    const source = button.querySelector('code') || snippet
    const text = isPrompt ? manualCopy.value : source.textContent
    const message = isPrompt ? 'Prompt copied!' : 'Copied!'
    try {
      await navigator.clipboard.writeText(text)
      manualCopy.hidden = true
      status.textContent = message
    } catch {
      if (isPrompt) {
        manualCopy.hidden = false
        manualCopy.focus()
        manualCopy.select()
      } else {
        window.getSelection().selectAllChildren(source)
      }
      status.textContent = 'Text selected. Use your device’s Copy command.'
    }
    clearTimeout(timeout)
    timeout = setTimeout(() => (status.textContent = ''), 2200)
  })
}

const modal = document.querySelector('dialog')
const video = modal.querySelector('video')
document.querySelector('.watch').addEventListener('click', () => {
  modal.showModal()
  if (!video.src) video.src = './reel.mp4'
  video.play().catch(() => {
    /* Native controls remain available. */
  })
})
modal.addEventListener('click', (event) => {
  if (event.target === modal) modal.close()
})
modal.addEventListener('close', () => video.pause())

const motion = matchMedia('(prefers-reduced-motion: reduce)')
const canvas = document.querySelector('.css-flight') ? null : document.createElement('canvas')
if (!motion.matches && canvas?.getContext('webgl2', {alpha: true, antialias: true})) {
  import('./scene.js')
    .then(({start}) => start(motion, canvas))
    .catch((error) => {
      console.warn('Using static favicons', error)
    })
}
