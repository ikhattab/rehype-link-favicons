import * as THREE from './three.module.js'

// One unit wide, with a broad radius around the face and a smaller bevel around the rim.
function keycap() {
  const shape = new THREE.Shape()
  const r = 0.14
  const d = 0.28
  shape.absarc(d, d, r, 0, Math.PI / 2)
  shape.absarc(-d, d, r, Math.PI / 2, Math.PI)
  shape.absarc(-d, -d, r, Math.PI, 1.5 * Math.PI)
  shape.absarc(d, -d, r, 1.5 * Math.PI, 2 * Math.PI)
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelSegments: 8,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    curveSegments: 10
  })
  geometry.center()
  const {uv, position} = geometry.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) + 0.5, position.getY(i) + 0.5)
  return geometry
}

export async function start(motion, surface) {
  const flight = document.querySelector('.flight')
  const toggle = document.querySelector('#demo input')
  const demo = document.querySelector('#demo')
  const elements = [...flight.querySelectorAll('.tile')]
  await Promise.all([document.fonts.ready, ...elements.map((el) => el.firstElementChild.decode())])
  const renderer = new THREE.WebGLRenderer({canvas: surface, alpha: true, antialias: true})
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 1000)
  camera.position.z = 500
  const key = new THREE.DirectionalLight(0xfffaf5, 2.15)
  key.position.set(-3, 6, 5)
  const rim = new THREE.DirectionalLight(0xffffff, 2)
  rim.position.set(3, 3, -2)
  scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0xffe5cf, 1.55))

  const geometry = keycap()
  const links = [...demo.querySelectorAll('.link-favicon')]
  const tiles = elements.map((el) => {
    const img = el.firstElementChild
    const target = links.find((link) => link.src === img.src)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    canvas.getContext('2d').drawImage(img, 0, 0, 256, 256)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.needsUpdate = true
    const cap = new THREE.Mesh(geometry, [
      new THREE.MeshStandardMaterial({map: texture, roughness: 0.62}),
      new THREE.MeshStandardMaterial({color: el.dataset.color, roughness: 0.36})
    ])
    scene.add(cap)
    return {el, cap, target}
  })
  flight.append(renderer.domElement)

  let distance
  let manualLanding = Infinity
  // Measure only after layout changes. Both endpoints are in document coordinates.
  function measure() {
    const width = document.documentElement.clientWidth
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(width, innerHeight, false)
    camera.right = width
    camera.bottom = -innerHeight
    camera.updateProjectionMatrix()
    distance = demo.offsetTop * 0.78
    for (const tile of tiles) {
      const {el, target} = tile
      const end = target.getBoundingClientRect()
      tile.x = el.offsetLeft
      tile.y = el.offsetTop
      tile.angle = (parseFloat(getComputedStyle(el).getPropertyValue('--turn')) * Math.PI) / 180
      tile.size = el.offsetWidth
      tile.endX = end.left + end.width / 2
      tile.endY = end.top + scrollY + end.height / 2
      tile.endSize = end.width
    }
    draw()
  }

  let frame
  function draw() {
    frame = 0
    const scroll = window.scrollY
    if (scroll <= 0) manualLanding = Infinity
    const t = Math.min(1, Math.max(0, scroll / Math.min(distance, manualLanding)))
    const animate = !motion.matches && toggle.checked && !renderer.getContext().isContextLost()
    const active = animate && t < 1
    flight.classList.toggle('flying', active)
    flight.classList.toggle('landed', animate && !active)
    if (!active) {
      for (const {el} of tiles) el.style.transform = ''
      return
    }
    const p = t * t * (3 - 2 * t)
    const arc = Math.sin(Math.PI * p)
    flight.style.setProperty('--shadow', 1 - p)
    for (const tile of tiles) {
      const {x, y, angle, size, endX, endY, endSize, cap, el} = tile
      // Keep the tiles near the margins until the paragraph rises into view.
      const side = Math.sign(x - camera.right / 2)
      const dx = (endX - x) * p * p + side * arc * size * 0.36
      const dy = (endY - y) * p + arc * size * angle * 3
      const scale = size + (endSize - size) * p
      cap.position.set(x + dx, scroll - y - dy, 0)
      cap.rotation.set(
        (-0.27 + arc * 0.8) * (1 - p),
        angle * 1.3 + side * arc * 0.65,
        -angle,
        'ZXY'
      )
      cap.rotation.y *= 1 - p
      cap.rotation.z *= 1 - p
      cap.scale.setScalar(scale)
      el.style.transform = `translate(${dx}px,${dy}px) scale(${scale / size})`
    }
    renderer.render(scene, camera)
  }

  window.addEventListener(
    'scroll',
    () => {
      if (!frame) frame = requestAnimationFrame(draw)
    },
    {passive: true}
  )
  new ResizeObserver(measure).observe(demo)
  window.addEventListener('resize', measure)
  motion.addEventListener('change', draw)
  toggle.addEventListener('change', () => {
    // The switch can be reached while the animation is still in progress.
    // Always show the requested result immediately.
    if (toggle.checked) manualLanding = Math.max(1, scrollY)
    measure()
  })
  surface.addEventListener('webglcontextlost', draw)
  surface.addEventListener('webglcontextrestored', measure)
  measure()
}
