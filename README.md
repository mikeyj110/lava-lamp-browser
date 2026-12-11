# Lava Lamp

A browser-based lava lamp with flat amber wax, moving blobs, and three merge patterns. The controls let you pause, scrub the current cycle, replay the merge, or jump to the next pattern.

## Run locally

From the repository folder, start a static server:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open <http://127.0.0.1:8000> in your browser. The preview reads pixel masks from its local images, so serve it over HTTP rather than opening the HTML file directly.

## Edit the animation

- `app.js` defines the paths, speeds, merge timing, and sprite animation.
- `index.html` contains the merge filter and playback controls.
- `style.css` controls the layout.
- `assets/` contains the background and wax sprites used by the rendering code.
