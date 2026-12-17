# A Garden For You — 3D edition ✿

A romantic, animated 3D flower field built with **Three.js**, HTML, CSS and JavaScript. It runs as a static website and is suitable for free GitHub Pages hosting.

## Personalise the name
Open `script.js` and change:

```js
const HER_NAME = "YOUR NAME";
```

You can also edit the letter in `index.html` (the `.letter`, `.forever`, and `.signature` text).

## Run it
Because this project uses JavaScript modules, run it through a local static server (not by double-clicking `index.html`). For example, in VS Code use the Live Server extension.

## Publish on GitHub Pages
1. Create a repository, e.g. `for-you-garden`.
2. Upload `index.html`, `style.css`, and `script.js` to the repository root.
3. Go to **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch **main** and folder **/(root)**, then save.
6. Wait for GitHub Pages to publish the site. Your URL will look like:
   `https://YOUR-USERNAME.github.io/for-you-garden/`

## Notes
- Three.js is loaded from jsDelivr using an import map. An internet connection is needed when the page first loads.
- No build step, npm install, backend, or paid service is required.
- GitHub Pages serves this project as a static site.
- If a phone struggles with performance, lower `particleCount` and reduce the flower row/count loops in `script.js`.
