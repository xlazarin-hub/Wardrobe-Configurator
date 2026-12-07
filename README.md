# Wardrobe Configurator

Formify technical assignment. Configure a wardrobe in a Next.js and Three.js web app, save it, and load the same build in a Unity URP viewer. Both previews use the same panel layout and render a procedural oak material.

![The same oak wardrobe in the web configurator on the left and the Unity viewer on the right](docs/web-unity-comparison.png)

The web preview is on the left and the Unity preview is on the right.

## Run the web app

Install **Node.js 20.9 or newer**. On Windows, double-click [Start-Web.cmd](formify-technical-assignment/Start-Web.cmd). It installs the web dependencies on the first run if needed and starts the local development server. Leave its window open while using the web app or Unity.

To start it from a terminal instead, run these commands from the repository root.

```sh
cd formify-technical-assignment/web
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). If port 3000 is already in use, stop the previous server before starting another one.

## Try the main features

1. **Configure the closet.** Change its dimensions, pick a section in the diagram, and add shelves, drawers, or a door. Drag to orbit and scroll to zoom.
2. **Try a material and open a part.** Choose **Natural oak** or a solid color. Select an individual panel, door, or drawer to apply a material override. Use the controls in **Selected part** to open or close a door or drawer. Try **Clear coat** to compare the finish.
3. **Save and reload.** Open **Saved builds**, enter a name, and click **Save build**. Pick an entry in the same menu to reload it or try an included example.
4. **Load the same build in Unity.** In Unity Hub, open [WardrobeConfigurator](formify-technical-assignment/unity/WardrobeConfigurator) with **Unity 6000.5.4f1**. Open [WardrobeViewer.unity](formify-technical-assignment/unity/WardrobeConfigurator/Assets/Level/Scenes/WardrobeViewer.unity) and enter Play mode. With the web server running, open **Saved builds** in the upper-right corner of the Game view and select the build you saved. Drag to orbit and scroll to zoom. Doors and drawers appear closed in the Unity viewer.

## Implementation

- [Wardrobe layout](formify-technical-assignment/web/app/lib/wardrobeLayout.ts) calculates board placement once for both previews. The Unity API response converts that layout into the pieces the viewer renders.
- [Saved-build API](formify-technical-assignment/web/app/api/configurations/route.ts) validates requests and stores each build as a JSON file under the web app’s `data/` directory. Unity reads from the same local API. No separate database is required.
- [Three.js oak material](formify-technical-assignment/web/app/components/wardrobe-preview/proceduralOak.ts) and the [Unity URP shader](formify-technical-assignment/unity/WardrobeConfigurator/Assets/Code/Shaders/ProceduralOak.shader) generate oak grain from board-local coordinates. The grain keeps its scale as dimensions change, and horizontal and vertical boards use different grain orientations.

See [AI usage](formify-technical-assignment/AI-USAGE.md) for what I used AI for during development.
