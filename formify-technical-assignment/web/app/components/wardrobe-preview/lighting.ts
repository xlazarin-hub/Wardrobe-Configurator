import { AmbientLight, DirectionalLight, HemisphereLight, PMREMGenerator } from "three";
import type { Scene, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { ViewportSettings } from "../../lib/viewportSettings";

export function addShowroomLighting(scene: Scene, renderer: WebGLRenderer) {
  // Generate the studio fill once and reuse it as the wardrobe changes.
  const studio = new RoomEnvironment();
  const pmrem = new PMREMGenerator(renderer);
  const studioLighting = pmrem.fromScene(studio, 0.04);
  studio.dispose();
  pmrem.dispose();

  const ambientFill = new HemisphereLight(0xffffff, 0xb0a090);
  const neutralFill = new AmbientLight(0xffffff, 1.8);
  neutralFill.visible = false;
  const keyLight = new DirectionalLight(0xfff5e8);
  keyLight.position.set(-1.8, 3.2, 4.2);
  keyLight.castShadow = true;

  const shadow = keyLight.shadow;
  shadow.mapSize.set(2048, 2048);
  shadow.camera.left = -3;
  shadow.camera.right = 3;
  shadow.camera.top = 3;
  shadow.camera.bottom = -3;
  shadow.camera.near = 0.1;
  shadow.camera.far = 15;
  shadow.camera.updateProjectionMatrix();
  shadow.normalBias = 0.003;
  shadow.bias = -0.00025;
  shadow.radius = 1.5;
  scene.add(ambientFill, keyLight, neutralFill);

  function update(settings: ViewportSettings) {
    scene.environment = settings.lighting ? studioLighting.texture : null;
    scene.environmentIntensity = settings.environmentIntensity;
    ambientFill.visible = keyLight.visible = settings.lighting;
    neutralFill.visible = !settings.lighting;
    keyLight.castShadow = settings.lighting && settings.shadows;
    ambientFill.intensity = settings.fillIntensity;
    keyLight.intensity = settings.keyIntensity;
    shadow.intensity = settings.shadowIntensity;
  }

  function dispose() {
    scene.environment = null;
    scene.remove(ambientFill, keyLight, neutralFill);
    studioLighting.dispose();
    shadow.dispose();
  }

  return { update, dispose };
}
