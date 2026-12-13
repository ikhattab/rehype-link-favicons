const setup = document.querySelector('select')
const snippet = document.querySelector('pre code')
const install = document.querySelector('.editor code')
function showSetup() {
  snippet.textContent = setup.querySelectorAll('template')[setup.selectedIndex].content.textContent
  install.textContent =
    'npm i rehype-link-favicons' + (setup.value === 'Astro' ? ' @astrojs/markdown-satteri' : '')
}
setup.addEventListener('change', showSetup)
showSetup()

const status = document.querySelector('[role=status]')
let timeout
for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const source = button.querySelector('code') || snippet
    try {
      await navigator.clipboard.writeText(source.textContent)
      status.textContent = 'Copied!'
    } catch {
      window.getSelection().selectAllChildren(source)
      status.textContent = 'Text selected. Copy it with ⌘C or Ctrl+C.'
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
const canvas = document.createElement('canvas')
if (!motion.matches && canvas.getContext('webgl2', {alpha: true, antialias: true})) {
  import('./scene.js')
    .then(({start}) => start(motion, canvas))
    .catch((error) => {
      console.warn('Using static favicons', error)
    })
}
