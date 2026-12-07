# Wardrobe configurator

The web app uses Next.js and Three.js and requires Node.js 20.9 or newer.

On Windows, double-click [Start-Web.cmd](../Start-Web.cmd) in the project root. It installs the dependencies if needed. Leave its window open while you use the browser or Unity.

For a manual start, run these commands from the directory containing this README.

```sh
npm ci
npm run dev
```

Open [the local configurator](http://localhost:3000). Set the dimensions and section contents, then use **Saved builds** to name, save, and reload a build. Keep the web server running to load those same builds from the Unity viewer.

To run a production build locally, run `npm run build` then `npm start`.

## How it fits together

- `app/lib/wardrobeLayout.ts` calculates panel positions in meters. The Three.js preview and Unity API response both use this layout.
- `app/components/wardrobe-preview/` contains the mesh, material, lighting, and post-processing code.
- `app/api/configurations/` validates and stores saved builds. The default GET response serves the web app. Adding `format=unity` returns the list or the preview geometry that Unity expects.

The server writes JSON files under `data/` when you save a build. Any example builds checked into that directory appear in the saved-build list. If you deploy the app, use a writable, persistent filesystem for this directory.
