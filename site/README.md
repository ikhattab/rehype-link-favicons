# GitHub Pages demo

Run `npm ci` and `npm run site` from the repository root. Serve `dist/` over HTTP, for
example with `python3 -m http.server 4173 --directory dist`. Rebuild after editing the site.
Open `/` for the Three.js landing page or `/compare/` for the interactive comparison.
Asset paths are relative so the same folder works at the project Pages path.

To publish, select **GitHub Actions** under **Settings → Pages** in the repository.
Run **Publish GitHub Pages** from **Actions** on the main branch. Publishing is manual.

The build uses the local plugin with a fixed set of SVGs from Simple Icons and a multicolor
Figma mark, so the demo needs no network access after dependency installation. The setup
snippets come from the root README. The fonts and Three.js are served locally with their licenses.
The build uses esbuild to bundle and minify the animation and Three.js into `scene.js`.
The page loads it only when WebGL 2 is available and the visitor allows motion.
The 30-second MP4 is a 720p web copy of the project reel. It loads on demand.

## CSS and Three.js comparison

[Try the live comparison](https://ikhattab.github.io/rehype-link-favicons/compare/) or read the
[CSS animation](./flight.css), [Three.js scene](./scene.js) and
[comparison page](./compare.html). The [build script](./build.js) pairs each tile
with its destination in the article and calculates the gzipped sizes.

Switch between CSS and Three.js at the same scroll position. The comparison loads both pages.
Open `css.html` on its own to measure the CSS version without loading the WebGL bundle.

The CSS version uses a scroll timeline and anchors each tile to its matching inline image.
On desktop, each cap projects its tilt and yaw onto the screen with one 2D matrix. The six bevel
layers and logo shift by their depth before that transform. The blurred shadow stays
separate from the cap.

On small screens and devices with a coarse pointer, supporting browsers paint the bevel
and lighting once. An anchored box extends from the page origin to each link. Its width
and height give the cap its destination in container units. Scroll-driven transforms
move, turn and shrink the cap without resizing the layers. The two sampled easing curves
approximate the desktop path. WebKit keeps the original path because it resolved those
container units to zero in the animation during testing.

[Walk through the CSS with one icon](https://ihabkhattab.com/blog/scroll-driven-favicons-css/).
Reduced motion and browsers missing the required CSS features get the static layout.
The homepage loads only the original Three.js version.

For the [standalone Cloudflare Pages project](https://css-vs-threejs.pages.dev/),
run `npm run site -- --css` and serve the extra `compare.html` as `index.html`. Include
`css.html`, `three.html`, `flight.css`, `social.jpg` and the shared JS, styles, fonts, icon
and licenses. Only the Cloudflare site redirects `/reel.mp4` to
`https://ikhattab.github.io/rehype-link-favicons/reel.mp4` with a 302. Use a fresh build so the
published files exclude local screenshots. The two sizes are calculated at build time using
Node gzip level 9 and decimal KB.
