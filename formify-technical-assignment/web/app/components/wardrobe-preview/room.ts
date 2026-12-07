import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry } from "three";

export function createShowroom() {
  const group = new Group();
  const planeGeometry = new PlaneGeometry(1, 1);
  const trimGeometry = new BoxGeometry(1, 1, 1);
  const wallMaterial = new MeshStandardMaterial({ color: "#e1dfda", roughness: 1 });
  const floorMaterial = new MeshStandardMaterial({ color: "#b7b1a8", roughness: 1 });
  const trimMaterial = new MeshStandardMaterial({ color: "#d5d2ca", roughness: 0.9 });
  const roomWidth = 12;
  const roomDepth = 12;
  const wallHeight = 6;
  const leftEdge = -2.8;
  const centerX = leftEdge + roomWidth / 2;

  const floor = new Mesh(planeGeometry, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.scale.set(roomWidth, roomDepth, 1);
  floor.position.set(centerX, 0, roomDepth / 2);

  const backWall = new Mesh(planeGeometry, wallMaterial);
  backWall.scale.set(roomWidth, wallHeight, 1);
  backWall.position.set(centerX, wallHeight / 2, 0);

  const sideWall = new Mesh(planeGeometry, wallMaterial);
  sideWall.rotation.y = Math.PI / 2;
  sideWall.scale.set(roomDepth, wallHeight, 1);
  sideWall.position.set(leftEdge, wallHeight / 2, roomDepth / 2);

  const trimHeight = 0.06;
  const trimDepth = 0.009;
  const backTrim = new Mesh(trimGeometry, trimMaterial);
  backTrim.scale.set(roomWidth, trimHeight, trimDepth);
  backTrim.position.set(centerX, trimHeight / 2, trimDepth / 2);

  const sideTrim = new Mesh(trimGeometry, trimMaterial);
  sideTrim.scale.set(trimDepth, trimHeight, roomDepth - trimDepth);
  sideTrim.position.set(leftEdge + trimDepth / 2, trimHeight / 2, (roomDepth + trimDepth) / 2);

  for (const surface of [floor, backWall, sideWall, backTrim, sideTrim]) {
    surface.receiveShadow = true;
    group.add(surface);
  }

  function positionAroundWardrobe({ height, depth }: { height: number; depth: number }) {
    const floorClearance = 0.001;
    const rearClearance = 0.1;
    group.position.set(0, -height / 2 - floorClearance, -depth / 2 - rearClearance);
  }

  function dispose() {
    planeGeometry.dispose();
    trimGeometry.dispose();
    floorMaterial.dispose();
    wallMaterial.dispose();
    trimMaterial.dispose();
  }

  return { group, positionAroundWardrobe, dispose };
}
