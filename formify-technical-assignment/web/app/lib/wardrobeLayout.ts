import { bayIds, boardThicknessCm, dividerIds, drawerNumbers, getDrawerId, getDrawerShelfId, getShelfId, shelfNumbers } from "./wardrobeConfiguration";
import type { BayConfiguration, BayId, DrawerId, DrawerShelfId, ShelfId, WardrobeConfiguration } from "./wardrobeConfiguration";

export type Coordinates = [x: number, y: number, z: number];
export type BoardPlacement = { size: Coordinates; position: Coordinates };
export type HandlePlacement = { position: Coordinates; length: number };
type BayBounds = {
  id: BayId;
  min: Coordinates;
  max: Coordinates;
};
export const drawerBoardNames = ["front", "left", "right", "back", "bottom"] as const;
type DoorLayout = { hinge: Coordinates; panel: BoardPlacement; handle: HandlePlacement; openAngle: number };
export type DrawerLayout = {
  id: DrawerId;
  origin: Coordinates;
  travel: number;
  handle: HandlePlacement;
  boards: Record<(typeof drawerBoardNames)[number], BoardPlacement>;
};
export type BayLayout = BayBounds & {
  shelves: { id: ShelfId | DrawerShelfId; placement: BoardPlacement }[];
  door: DoorLayout | null;
  drawers: DrawerLayout[];
  drawerSideFillers: BoardPlacement[];
};
export type WardrobeBoard = "leftSide" | "rightSide" | "top" | "bottom" | "back" | "plinth";

const boardThickness = boardThicknessCm / 100;
const plinthHeight = 0.065;
const plinthSetback = 0.012;
const drawerSideReveal = 0.003;
const drawerFrontInset = 0.026;
const drawerBackClearance = 0.019;
export const handleProjection = 0.022;

function calculateDoor({ min, max }: BayBounds, leftHinge: boolean, swingDegrees: number): DoorLayout {
  const gap = 0.003;
  const panelWidth = max[0] - min[0] - 2 * gap;
  const panelHeight = max[1] - min[1] - 2 * gap;
  const handleEdgeOffset = Math.min(0.045, panelWidth * 0.2);
  return {
    hinge: [leftHinge ? min[0] + gap : max[0] - gap, (min[1] + max[1]) / 2, max[2] - 0.002],
    panel: {
      size: [panelWidth, panelHeight, boardThickness],
      position: [(leftHinge ? 1 : -1) * panelWidth / 2, 0, -boardThickness / 2],
    },
    handle: {
      position: [
        (leftHinge ? 1 : -1) * (panelWidth - handleEdgeOffset),
        Math.min(1.02, panelHeight * 0.52) - panelHeight / 2,
        0,
      ],
      length: Math.min(0.22, panelHeight * 0.36),
    },
    openAngle: (leftHinge ? -1 : 1) * (swingDegrees * Math.PI / 180),
  };
}

function calculateDrawer(
  { min, max }: BayBounds,
  { id, base, height: drawerHeight, sideClearance, frontInset }: {
    id: DrawerId; base: number; height: number; sideClearance: number; frontInset: number;
  },
): DrawerLayout {
  const drawerWidth = max[0] - min[0] - 2 * sideClearance;
  const drawerDepth = max[2] - min[2] - frontInset - drawerBackClearance;
  const boxThickness = 0.012;
  const boxHeight = Math.min(0.12, drawerHeight - boardThickness);
  const insideWidth = drawerWidth - 2 * boxThickness;
  const boxDepth = drawerDepth - boardThickness;
  const boxCenter = -(drawerDepth + boardThickness) / 2;
  const sideCenter = (drawerWidth - boxThickness) / 2;

  return {
    id,
    origin: [(min[0] + max[0]) / 2, base, max[2] - frontInset],
    travel: Math.min(0.42, drawerDepth * 0.75),
    handle: { position: [0, drawerHeight / 2, 0], length: Math.min(0.18, drawerWidth * 0.68) },
    boards: {
      front: { size: [drawerWidth, drawerHeight, boardThickness], position: [0, drawerHeight / 2, -boardThickness / 2] },
      left: { size: [boxThickness, boxHeight, boxDepth], position: [-sideCenter, boxHeight / 2, boxCenter] },
      right: { size: [boxThickness, boxHeight, boxDepth], position: [sideCenter, boxHeight / 2, boxCenter] },
      back: { size: [insideWidth, boxHeight, boxThickness], position: [0, boxHeight / 2, -drawerDepth + boxThickness / 2] },
      bottom: { size: [insideWidth, boxThickness, boxDepth - boxThickness], position: [0, boxThickness / 2, boxCenter + boxThickness / 2] },
    },
  };
}

function fitBayContents(bay: BayBounds, { shelfCount, hasDoor, drawerCount }: BayConfiguration, index: number, total: number): BayLayout {
  const [left, floor, rear] = bay.min;
  const [right, ceiling, front] = bay.max;
  const innerHeight = ceiling - floor;
  const reveal = 0.004;
  // The drawer still needs to pass the thickness of the open inset door.
  const sideClearance = hasDoor ? boardThickness + 0.005 : drawerSideReveal;
  // Recess the drawer enough to keep its pull clear of the closed door.
  const frontInset = drawerFrontInset + (hasDoor ? handleProjection : 0);
  const drawers = drawerNumbers.slice(0, drawerCount).map((number) => {
    // Short cabinets shrink the drawers to retain usable shelf space above the stack.
    const height = Math.min(0.18, innerHeight * 0.34, (innerHeight * 0.72 - boardThickness) / drawerCount - reveal);
    return calculateDrawer(bay, {
      id: getDrawerId(bay.id, number),
      base: floor + reveal + (number - 1) * (height + reveal),
      height,
      sideClearance,
      frontInset,
    });
  });
  const shelfFront = front - 0.024;
  const placeShelf = (centerY: number): BoardPlacement => ({
    size: [right - left, boardThickness, shelfFront - rear],
    position: [(left + right) / 2, centerY, (rear + shelfFront) / 2],
  });
  const shelves: BayLayout["shelves"] = [];
  const drawerSideFillers: BoardPlacement[] = [];
  let shelfSpaceFloor = floor;
  const topDrawer = drawers.at(-1);
  if (topDrawer) {
    const coverBottom = topDrawer.origin[1] + topDrawer.boards.front.size[1] + reveal;
    shelves.push({ id: getDrawerShelfId(bay.id), placement: placeShelf(coverBottom + boardThickness / 2) });
    shelfSpaceFloor = coverBottom + boardThickness;
    if (hasDoor) {
      // Fixed fillers stop behind the drawer fronts and outside their path.
      const width = sideClearance - drawerSideReveal;
      const height = coverBottom - floor;
      const fillerFront = topDrawer.origin[2] - 0.001;
      for (const x of [left + width / 2, right - width / 2]) {
        drawerSideFillers.push({
          size: [width, height, boardThickness],
          position: [x, floor + height / 2, fillerFront - boardThickness / 2],
        });
      }
    }
  }
  const gap = (ceiling - shelfSpaceFloor - shelfCount * boardThickness) / (shelfCount + 1);
  for (const number of shelfNumbers.slice(0, shelfCount)) {
    const centerY = shelfSpaceFloor + number * (gap + boardThickness) - boardThickness / 2;
    shelves.push({ id: getShelfId(bay.id, number), placement: placeShelf(centerY) });
  }
  const interior = index > 0 && index < total - 1;
  const leftHinge = index === 0 || interior;
  // Middle doors stop at 90 degrees so they cannot sweep across the adjacent bay.
  const door = hasDoor ? calculateDoor(bay, leftHinge, interior ? 90 : 110) : null;
  return { ...bay, shelves, door, drawers, drawerSideFillers };
}

// Coordinates are in meters, relative to the center of the cabinet's outer bounds.
export function calculateWardrobeLayout({
  widthCm,
  heightCm,
  depthCm,
  bayCount,
  bays: bayConfigurations,
}: WardrobeConfiguration) {
  const width = widthCm / 100;
  const height = heightCm / 100;
  const depth = depthCm / 100;
  const innerWidth = width - 2 * boardThickness;
  const innerHeight = height - 2 * boardThickness - plinthHeight;
  const sideCenter = (width - boardThickness) / 2;
  const topCenter = (height - boardThickness) / 2;
  const frontBoardCenter = (depth - boardThickness) / 2;
  const innerDepth = depth - boardThickness;
  const cabinetFloor = -height / 2 + boardThickness + plinthHeight;
  const cabinetCeiling = height / 2 - boardThickness;
  const innerBack = -depth / 2 + boardThickness;

  const boards: Record<WardrobeBoard, BoardPlacement> = {
    leftSide: { size: [boardThickness, height, depth], position: [-sideCenter, 0, 0] },
    rightSide: { size: [boardThickness, height, depth], position: [sideCenter, 0, 0] },
    top: { size: [innerWidth, boardThickness, depth], position: [0, topCenter, 0] },
    bottom: {
      size: [innerWidth, boardThickness, depth],
      position: [0, -topCenter + plinthHeight, 0],
    },
    back: {
      size: [innerWidth, innerHeight, boardThickness],
      position: [0, plinthHeight / 2, -frontBoardCenter],
    },
    plinth: {
      size: [innerWidth, plinthHeight, boardThickness],
      position: [0, -(height - plinthHeight) / 2, frontBoardCenter - plinthSetback],
    },
  };

  const bayWidth = (innerWidth - (bayCount - 1) * boardThickness) / bayCount;
  const bayStride = bayWidth + boardThickness;
  const bays = bayIds.slice(0, bayCount).map((id, index) => {
    const left = -innerWidth / 2 + index * bayStride;
    return fitBayContents({
      id,
      min: [left, cabinetFloor, innerBack],
      max: [left + bayWidth, cabinetCeiling, depth / 2],
    }, bayConfigurations[id], index, bayCount);
  });
  const dividers = dividerIds.slice(0, bayCount - 1).map((id, index) => ({
    id,
    placement: {
      size: [boardThickness, innerHeight, innerDepth],
      position: [bays[index].max[0] + boardThickness / 2, plinthHeight / 2, boardThickness / 2],
    } satisfies BoardPlacement,
  }));

  return { width, height, depth, boards, dividers, bays };
}
