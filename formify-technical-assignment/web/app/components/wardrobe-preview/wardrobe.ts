import { BoxGeometry, EdgesGeometry, FrontSide, Group, LineBasicMaterial, LineSegments, Mesh, MeshPhysicalMaterial } from "three";
import { bayIds, dividerIds, solidFinishColors } from "../../lib/wardrobeConfiguration";
import type { FinishPartId, WardrobeConfiguration, WardrobeMaterial, WardrobePartId } from "../../lib/wardrobeConfiguration";
import { calculateWardrobeLayout } from "../../lib/wardrobeLayout";
import type { WardrobeBoard } from "../../lib/wardrobeLayout";
import type { PartMotionTargets } from "../../lib/wardrobeParts";
import { createBayContents } from "./bayContents";
import { createHandleHardware } from "./handles";
import { isVisibleInHierarchy } from "./partInteraction";
import { createOakMaterial } from "./proceduralOak";

export function createWardrobe() {
  const group = new Group();
  const boardGeometry = new BoxGeometry(1, 1, 1);
  const solidFinishes = new Map<string, MeshPhysicalMaterial>(Object.entries(solidFinishColors).map(([id, color]) => [id, new MeshPhysicalMaterial({
    color,
    roughness: 0.75,
    clearcoatRoughness: 0.24,
  })]));
  const verticalOak = createOakMaterial("vertical");
  const horizontalOak = createOakMaterial("horizontal");
  const finishes = [...solidFinishes.values(), verticalOak, horizontalOak];
  // Cast from the light-facing surface of each thin panel to reduce light leaks.
  for (const finish of finishes) finish.shadowSide = FrontSide;

  const leftSide = new Mesh(boardGeometry, verticalOak);
  const rightSide = new Mesh(boardGeometry, verticalOak);
  const top = new Mesh(boardGeometry, horizontalOak);
  const bottom = new Mesh(boardGeometry, horizontalOak);
  const back = new Mesh(boardGeometry, verticalOak);
  const plinth = new Mesh(boardGeometry, horizontalOak);
  const dividerMeshes = dividerIds.map((id) => {
    const mesh = new Mesh(boardGeometry, verticalOak);
    mesh.visible = false;
    mesh.userData.partId = id;
    return { id, mesh };
  });
  const meshes: Record<WardrobeBoard, Mesh<BoxGeometry, MeshPhysicalMaterial>> = {
    leftSide, rightSide, top, bottom, back, plinth,
  };
  const boardNames = Object.keys(meshes) as WardrobeBoard[];
  for (const board of Object.values(meshes)) board.userData.partId = "cabinet";
  for (const board of [...Object.values(meshes), ...dividerMeshes.map(({ mesh }) => mesh)]) {
    board.castShadow = true;
    board.receiveShadow = true;
    group.add(board);
  }

  const handles = createHandleHardware();
  const bays = bayIds.map((id) => createBayContents(id, boardGeometry, verticalOak, handles.attach));
  for (const bay of bays) group.add(bay.group);
  const selectableMeshes = new Map<WardrobePartId, Mesh>(dividerMeshes.map(({ id, mesh }) => [id, mesh]));
  for (const bay of bays) {
    for (const [id, mesh] of bay.selectableMeshes) selectableMeshes.set(id, mesh);
  }

  const outline = new LineSegments(
    new EdgesGeometry(boardGeometry),
    new LineBasicMaterial({ color: "#308067", depthWrite: false }),
  );
  outline.scale.setScalar(1.012);
  let selectedPart: WardrobePartId = "cabinet";
  let motionTargets: PartMotionTargets = {};
  let lastMotionFrame: number | undefined;

  function setSelectedPart(partId: WardrobePartId) {
    selectedPart = partId;
    outline.removeFromParent();
    const mesh = selectableMeshes.get(partId);
    if (mesh && isVisibleInHierarchy(mesh)) mesh.add(outline);
  }

  function update(configuration: WardrobeConfiguration) {
    const { height, width, depth, boards, dividers, bays: bayLayouts } = calculateWardrobeLayout(configuration);
    for (const name of boardNames) {
      meshes[name].scale.set(...boards[name].size);
      meshes[name].position.set(...boards[name].position);
    }

    const { material, clearCoat, finishOverrides } = configuration;
    for (const finish of solidFinishes.values()) finish.clearcoat = clearCoat ? 0.65 : 0;
    verticalOak.clearcoat = horizontalOak.clearcoat = clearCoat ? 0.4 : 0;
    function resolveMaterial(finish: WardrobeMaterial, grain: "horizontal" | "vertical") {
      return solidFinishes.get(finish) ?? (grain === "horizontal" ? horizontalOak : verticalOak);
    }
    const verticalFinish = resolveMaterial(material, "vertical");
    const horizontalFinish = resolveMaterial(material, "horizontal");
    const getFinish = (id: FinishPartId, grain: "horizontal" | "vertical") =>
      resolveMaterial(finishOverrides[id] ?? material, grain);
    leftSide.material = rightSide.material = back.material = verticalFinish;
    dividerMeshes.forEach(({ id, mesh }, index) => {
      const divider = dividers[index];
      mesh.visible = Boolean(divider);
      if (!divider) return;
      mesh.scale.set(...divider.placement.size);
      mesh.position.set(...divider.placement.position);
      mesh.material = getFinish(id, "vertical");
    });
    top.material = bottom.material = plinth.material = horizontalFinish;
    bays.forEach((bay, index) => bay.update(bayLayouts[index], getFinish, verticalFinish));
    setSelectedPart(selectedPart);
    return { height, width, depth };
  }

  function setMotionTargets(targets: PartMotionTargets) {
    motionTargets = targets;
  }

  function advanceMotion(timestamp: number) {
    const elapsed = lastMotionFrame === undefined ? 16 : Math.min(50, timestamp - lastMotionFrame);
    let motionChanged = false;
    for (const bay of bays) {
      if (bay.advanceMotion(motionTargets, elapsed)) motionChanged = true;
    }
    lastMotionFrame = motionChanged ? timestamp : undefined;
    return motionChanged;
  }

  function dispose() {
    outline.geometry.dispose();
    outline.material.dispose();
    boardGeometry.dispose();
    handles.dispose();
    for (const finish of finishes) finish.dispose();
  }

  return { group, update, setSelectedPart, setMotionTargets, advanceMotion, dispose };
}
