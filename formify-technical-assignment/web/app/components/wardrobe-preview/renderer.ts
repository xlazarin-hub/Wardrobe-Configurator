import {
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  WebGLRenderer,
} from "three";
import type { Scene } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createPostProcessing } from "./postProcessing";
import type { ViewportSettings } from "../../lib/viewportSettings";

export function createViewport(host: HTMLDivElement, scene: Scene, advanceMotion: (timestamp: number) => boolean) {
  const camera = new PerspectiveCamera(40, 1, 0.01, 100);
  camera.position.set(0.45, 0.35, 4.05);
  camera.lookAt(0, 0, 0);

  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.domElement.style.display = "block";
  host.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.cursorStyle = "grab";
  controls.rotateSpeed = 0.65;
  controls.minAzimuthAngle = -Math.PI / 9;
  controls.maxAzimuthAngle = Math.PI / 3.5;
  controls.minPolarAngle = Math.PI / 3;
  controls.maxPolarAngle = Math.PI / 2;
  controls.minDistance = 3.1;
  controls.maxDistance = 7;
  controls.update();

  const postProcessing = createPostProcessing(renderer, scene, camera);

  let pendingFrame: number | null = null;
  let shadowsEnabled = true;

  // Coalesce input and resize events into one render per animation frame.
  function requestRender({ updateShadows = false } = {}) {
    if (updateShadows && shadowsEnabled) renderer.shadowMap.needsUpdate = true;
    if (pendingFrame !== null) return;

    pendingFrame = window.requestAnimationFrame((timestamp) => {
      pendingFrame = null;
      const moving = advanceMotion(timestamp);
      if (moving && shadowsEnabled) renderer.shadowMap.needsUpdate = true;
      postProcessing.composer.render();
      if (moving) requestRender();
    });
  }

  function updateSettings(settings: ViewportSettings) {
    const wereShadowsEnabled = shadowsEnabled;
    shadowsEnabled = settings.lighting && settings.shadows;
    renderer.toneMappingExposure = settings.exposure;
    postProcessing.update(settings);
    requestRender({ updateShadows: shadowsEnabled && !wereShadowsEnabled });
  }

  function onCameraChange() {
    requestRender();
  }

  function resize() {
    const { clientWidth, clientHeight } = host;
    if (!clientWidth || !clientHeight) return;
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight);
    postProcessing.composer.setSize(clientWidth, clientHeight);
    requestRender();
  }

  controls.addEventListener("change", onCameraChange);
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  resize();

  function dispose() {
    resizeObserver.disconnect();
    controls.removeEventListener("change", onCameraChange);
    controls.dispose();
    if (pendingFrame !== null) window.cancelAnimationFrame(pendingFrame);
    postProcessing.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }

  return { camera, renderer, requestRender, updateSettings, dispose };
}
