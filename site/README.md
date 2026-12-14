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
