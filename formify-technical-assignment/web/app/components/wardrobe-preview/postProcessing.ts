import { HalfFloatType, WebGLRenderTarget } from "three";
import type { Camera, Scene, WebGLRenderer } from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import type { ViewportSettings } from "../../lib/viewportSettings";

export function createPostProcessing(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  const renderTarget = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    samples: Math.min(8, renderer.capabilities.maxSamples),
  });
  const composer = new EffectComposer(renderer, renderTarget);
  const ambientOcclusion = new GTAOPass(scene, camera, 1, 1);
  const outputPass = new OutputPass();
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(ambientOcclusion);
  composer.addPass(outputPass);

  function update(settings: ViewportSettings) {
    ambientOcclusion.enabled = settings.ambientOcclusion;
    ambientOcclusion.blendIntensity = settings.aoIntensity;
    ambientOcclusion.updateGtaoMaterial({
      radius: settings.aoRadius,
      thickness: settings.aoThickness,
      samples: settings.aoSamples,
    });
  }

  function dispose() {
    ambientOcclusion.dispose();
    outputPass.dispose();
    composer.dispose();
  }

  return { composer, update, dispose };
}
