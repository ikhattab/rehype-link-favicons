# GitHub Pages demo

Run `npm ci` and `npm run site` from the repository root. Serve `dist/` over HTTP, for
example with `python3 -m http.server 4173 --directory dist`. Rebuild after editing the site.
All URLs are relative so the same folder works at the project Pages path.

To publish, select **GitHub Actions** under **Settings → Pages** in the repository.
Run **Publish GitHub Pages** from **Actions** on the main branch. Publishing is manual.

The build uses the local plugin with a fixed set of SVGs from Simple Icons and a multicolor
Figma mark, so the demo needs no network access after dependency installation. The setup
snippets come from the root README. The fonts and Three.js are served locally with their licenses.
The build uses esbuild to bundle and minify the animation and Three.js into `scene.js`.
The page loads it only when WebGL 2 is available and the visitor allows motion.
The 30-second MP4 is a 720p web copy of the project reel. It loads on demand.

## CSS and Three.js comparison

[Try the live comparison](https://css-vs-threejs.pages.dev/) or read the
[CSS animation](./flight.css), [Three.js scene](./scene.js) and
[comparison page](./compare.html). The [build script](./build.js) pairs each tile
with its destination in the article and calculates the gzipped sizes.

Run `npm run site -- --css` and serve `dist/` as above. Open `compare.html` to switch
between CSS and Three.js at the same scroll position. The comparison loads both pages.
Open `css.html` on its own to measure the CSS version without loading the WebGL bundle.

The CSS version uses a scroll timeline and anchors each tile to its matching inline image.
Reduced motion and browsers missing the required CSS features get the static layout.
The standard build still uses Three.js and skips the experiment.

For the standalone Cloudflare Pages project, serve `compare.html` as `index.html`. Include
`css.html`, `three.html`, `flight.css`, `social.jpg` and the shared JS, styles, fonts, icon
and licenses. The live comparison redirects `/reel.mp4` to
`https://ikhattab.github.io/rehype-link-favicons/reel.mp4` with a 302. Use a fresh build so the
published files exclude local screenshots. The two sizes are calculated at build time using
Node gzip level 9 and decimal KB.
