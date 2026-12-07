import { Group, Mesh } from "three";
import type { BoxGeometry, MeshPhysicalMaterial } from "three";
import { drawerNumbers, getDoorId, getDrawerId, getDrawerShelfId, getShelfId, shelfNumbers } from "../../lib/wardrobeConfiguration";
import type { BayId, FinishPartId, WardrobePartId } from "../../lib/wardrobeConfiguration";
import { drawerBoardNames } from "../../lib/wardrobeLayout";
import type { BayLayout, BoardPlacement, DrawerLayout } from "../../lib/wardrobeLayout";
import type { PartMotionTargets } from "../../lib/wardrobeParts";
import type { createHandleHardware } from "./handles";

type BoardMesh = Mesh<BoxGeometry, MeshPhysicalMaterial>;

function placeBoard(mesh: BoardMesh, { size, position }: BoardPlacement) {
  mesh.scale.set(...size);
  mesh.position.set(...position);
}

function advanceProgress(progress: number, open: boolean, increment: number) {
  return open ? Math.min(1, progress + increment) : Math.max(0, progress - increment);
}

function smoothProgress(progress: number) {
  return progress * progress * (3 - 2 * progress);
}

export function createBayContents(
  bayId: BayId,
  geometry: BoxGeometry,
  initialFinish: MeshPhysicalMaterial,
  attachHandle: ReturnType<typeof createHandleHardware>["attach"],
) {
  const group = new Group();
  const hinge = new Group();
  const doorId = getDoorId(bayId);
  const selectableMeshes = new Map<FinishPartId, BoardMesh>();

  function createBoard(parent: Group, partId: WardrobePartId) {
    const mesh = new Mesh(geometry, initialFinish);
    mesh.userData.partId = partId;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const shelfIds = [getDrawerShelfId(bayId), ...shelfNumbers.map((number) => getShelfId(bayId, number))];
  const shelves = new Map(shelfIds.map((id) => {
    const shelf = createBoard(group, id);
    selectableMeshes.set(id, shelf);
    return [id, shelf] as const;
  }));
  const doorPanel = createBoard(hinge, doorId);
  const placeDoorHandle = attachHandle(hinge, doorId, "vertical");
  selectableMeshes.set(doorId, doorPanel);
  const drawerSideFillers = [createBoard(group, "cabinet"), createBoard(group, "cabinet")];
  const drawers = drawerNumbers.map((number) => {
    const id = getDrawerId(bayId, number);
    const slide = new Group();
    const boards = drawerBoardNames.map((name) => ({ name, mesh: createBoard(slide, id) }));
    const placeHandle = attachHandle(slide, id, "horizontal");
    selectableMeshes.set(id, boards[0].mesh);
    group.add(slide);
    return { id, slide, boards, placeHandle, progress: 0, layout: undefined as DrawerLayout | undefined };
  });
  group.add(hinge);
  group.visible = false;

  let layout: BayLayout | undefined;
  let doorProgress = 0;

  function applyMotion() {
    if (layout?.door) hinge.rotation.y = layout.door.openAngle * smoothProgress(doorProgress);
    for (const drawer of drawers) {
      if (!drawer.layout) continue;
      const { origin, travel } = drawer.layout;
      drawer.slide.position.z = origin[2] + travel * smoothProgress(drawer.progress);
    }
  }

  function update(
    nextLayout: BayLayout | undefined,
    getFinish: (id: FinishPartId, grain: "horizontal" | "vertical") => MeshPhysicalMaterial,
    cabinetFinish: MeshPhysicalMaterial,
  ) {
    const previousDoor = layout?.door;
    layout = nextLayout;
    group.visible = Boolean(layout);
    for (const mesh of shelves.values()) mesh.visible = false;
    for (const { id, placement } of layout?.shelves ?? []) {
      const mesh = shelves.get(id)!;
      mesh.visible = true;
      placeBoard(mesh, placement);
      mesh.material = getFinish(id, "horizontal");
    }

    drawerSideFillers.forEach((mesh, index) => {
      const placement = layout?.drawerSideFillers[index];
      mesh.visible = Boolean(placement);
      if (!placement) return;
      placeBoard(mesh, placement);
      mesh.material = cabinetFinish;
    });

    const door = layout?.door;
    hinge.visible = Boolean(door);
    if (door) {
      if (!previousDoor && drawers.some(({ progress }) => progress > 0)) doorProgress = 1;
      hinge.position.set(...door.hinge);
      placeBoard(doorPanel, door.panel);
      placeDoorHandle(door.handle);
      doorPanel.material = getFinish(doorId, "vertical");
    } else {
      doorProgress = 0;
    }

    for (const [index, drawer] of drawers.entries()) {
      const placement = layout?.drawers[index];
      drawer.layout = placement;
      drawer.slide.visible = Boolean(placement);
      if (!placement) {
        drawer.progress = 0;
        continue;
      }
      drawer.slide.position.set(...placement.origin);
      drawer.placeHandle(placement.handle);
      const finish = getFinish(drawer.id, "horizontal");
      for (const { name, mesh } of drawer.boards) {
        placeBoard(mesh, placement.boards[name]);
        mesh.material = finish;
      }
    }
    applyMotion();
  }

  function advanceMotion(targets: PartMotionTargets, elapsedMs: number) {
    if (!layout) return false;
    const wantsDoorOpen = Boolean(targets[doorId]);
    // Wait for clearance in both directions, including while a part is still moving.
    const doorOpen = wantsDoorOpen || drawers.some(({ progress }) => progress > 0);
    const drawerHasClearance = !layout.door || (wantsDoorOpen && doorProgress === 1);
    const nextDoor = layout.door ? advanceProgress(doorProgress, doorOpen, elapsedMs / 360) : 0;
    let moved = nextDoor !== doorProgress;
    doorProgress = nextDoor;
    for (const drawer of drawers) {
      if (!drawer.layout) continue;
      const next = advanceProgress(drawer.progress, Boolean(targets[drawer.id]) && drawerHasClearance, elapsedMs / 300);
      if (next !== drawer.progress) moved = true;
      drawer.progress = next;
    }
    if (moved) applyMotion();
    return moved;
  }

  return { group, selectableMeshes, update, advanceMotion };
}
