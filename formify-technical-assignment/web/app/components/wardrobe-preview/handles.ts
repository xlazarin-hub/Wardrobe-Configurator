import { CylinderGeometry, FrontSide, Group, Mesh, MeshPhysicalMaterial } from "three";
import type { MovingPartId } from "../../lib/wardrobeConfiguration";
import { handleProjection } from "../../lib/wardrobeLayout";
import type { HandlePlacement } from "../../lib/wardrobeLayout";

export function createHandleHardware() {
  const geometry = new CylinderGeometry(0.5, 0.5, 1, 16);
  const material = new MeshPhysicalMaterial({ color: "#222421", metalness: 0.38, roughness: 0.46 });
  material.shadowSide = FrontSide;

  const gripDiameter = 0.012;
  const postDiameter = 0.009;
  const gripCenterDepth = handleProjection - gripDiameter / 2;
  const mountInset = 0.0005;

  function attach(parent: Group, id: MovingPartId, direction: "vertical" | "horizontal") {
    const group = new Group();
    if (direction === "horizontal") group.rotation.z = -Math.PI / 2;
    parent.add(group);

    function addPiece() {
      const mesh = new Mesh(geometry, material);
      mesh.userData.partId = id;
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    }

    const grip = addPiece();
    grip.position.z = gripCenterDepth;
    const posts = [addPiece(), addPiece()];
    for (const post of posts) {
      post.rotation.x = Math.PI / 2;
      post.scale.set(postDiameter, gripCenterDepth + mountInset, postDiameter);
      post.position.z = (gripCenterDepth - mountInset) / 2;
    }

    return ({ position, length }: HandlePlacement) => {
      group.position.set(...position);
      grip.scale.set(gripDiameter, length, gripDiameter);
      const postOffset = length * 0.34;
      posts[0].position.y = -postOffset;
      posts[1].position.y = postOffset;
    };
  }

  function dispose() {
    geometry.dispose();
    material.dispose();
  }

  return { attach, dispose };
}
