# AI assistance

I used ChatGPT through Codex as a coding and debugging partner for this assignment. I used it to learn the parts of Next.js and Three.js I was new to, and to draft and revise implementation code as the configurator took shape.

- On the web side, AI helped implement the saved-build API and file storage, the wardrobe layout and Three.js scene, the procedural oak material, and parts of the configurator UI.
- On the Unity side, AI helped port the oak grain to URP and add the orbit camera, saved-build viewer, and clear coat preview. The viewer uses the same layout calculations as the web app through the saved-build API.
- I decided how the configurator should behave and worked through the results in the browser and Unity. My feedback drove changes to panel construction, drawer clearance, the section inspector, material selection, and viewport controls. I set up URP and tuned the Unity scene's ambient occlusion and cavity shading.

I used AI during debugging and verification too, including checking that both clients could read the same saved configuration.
