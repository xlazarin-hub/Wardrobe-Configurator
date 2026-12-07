import type { SavedBuild } from "../../lib/savedBuild";
import { solidFinishColors } from "../../lib/wardrobeConfiguration";
import type { FinishPartId } from "../../lib/wardrobeConfiguration";
import { calculateWardrobeLayout, drawerBoardNames, handleProjection } from "../../lib/wardrobeLayout";
import type { BoardPlacement, Coordinates, HandlePlacement } from "../../lib/wardrobeLayout";

type PreviewPiece = BoardPlacement & {
  name: string;
  color: string;
  horizontalGrain?: boolean;
  coat?: number;
  cylinder?: boolean;
  rotation?: Coordinates;
};

function translated([x, y, z]: Coordinates, [dx, dy, dz]: Coordinates): Coordinates {
  return [x + dx, y + dy, z + dz];
}

export function createUnityPreview(build: SavedBuild) {
  const layout = calculateWardrobeLayout(build);
  const pieces: PreviewPiece[] = [];

  function addBoard(name: string, placement: BoardPlacement, horizontalGrain: boolean, id?: FinishPartId) {
    const finish = (id && build.finishOverrides[id]) || build.material;
    const color = finish === "oak" ? "" : solidFinishColors[finish];
    const coat = build.clearCoat ? (color ? 0.65 : 0.4) : 0;
    pieces.push({ name, ...placement, color, horizontalGrain, coat });
  }

  function addHandle(name: string, { position, length }: HandlePlacement, origin: Coordinates, horizontal: boolean) {
    const center = translated(origin, position);
    const color = "#222421";
    const gripDepth = handleProjection - 0.006;
    pieces.push({
      name: `${name} pull`, color, cylinder: true, size: [0.012, length, 0.012],
      position: translated(center, [0, 0, gripDepth]), rotation: [0, 0, horizontal ? 90 : 0],
    });
    for (const offset of [-length * 0.34, length * 0.34]) {
      pieces.push({
        name: `${name} pull mount`, color, cylinder: true, size: [0.009, gripDepth + 0.0005, 0.009],
        position: translated(center, [horizontal ? offset : 0, horizontal ? 0 : offset, (gripDepth - 0.0005) / 2]),
        rotation: [90, 0, 0],
      });
    }
  }

  for (const [name, placement] of Object.entries(layout.boards)) {
    addBoard(name, placement, name === "top" || name === "bottom" || name === "plinth");
  }
  for (const { id, placement } of layout.dividers) addBoard(id, placement, false, id);
  for (const bay of layout.bays) {
    for (const { id, placement } of bay.shelves) addBoard(id, placement, true, id);
    for (const filler of bay.drawerSideFillers) addBoard(`${bay.id} drawer filler`, filler, false);
    for (const drawer of bay.drawers) {
      for (const board of drawerBoardNames) {
        const { size, position } = drawer.boards[board];
        addBoard(`${drawer.id} ${board}`, { size, position: translated(drawer.origin, position) }, true, drawer.id);
      }
      addHandle(drawer.id, drawer.handle, drawer.origin, true);
    }
    if (bay.door) {
      const { hinge, panel, handle } = bay.door;
      const id = `${bay.id}:door` as const;
      addBoard(id, { size: panel.size, position: translated(hinge, panel.position) }, false, id);
      addHandle(id, handle, hinge, false);
    }
  }

  return { name: build.name, width: layout.width, height: layout.height, depth: layout.depth, pieces };
}
