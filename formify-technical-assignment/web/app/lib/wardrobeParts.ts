import { bayIds, dividerIds, drawerNumbers, getDoorId, getDrawerId, getDrawerShelfId, getShelfId, shelfNumbers } from "./wardrobeConfiguration";
import type {
  BayId, DividerId, DrawerShelfId, MovingPartId, MovingPartKind, ShelfId, WardrobeConfiguration,
} from "./wardrobeConfiguration";

export type PartMotionTargets = Partial<Record<MovingPartId, boolean>>;

export type PartOption =
  | { id: "cabinet" | DividerId; label: string; kind: "fixed" }
  | { id: ShelfId | DrawerShelfId; label: string; kind: "shelf"; bayId: BayId }
  | { id: MovingPartId; label: string; kind: MovingPartKind; bayId: BayId };

export function listWardrobeParts(configuration: WardrobeConfiguration): PartOption[] {
  const parts: PartOption[] = [{ id: "cabinet", label: "Closet", kind: "fixed" }];
  for (const [index, id] of dividerIds.slice(0, configuration.bayCount - 1).entries()) {
    parts.push({ id, label: configuration.bayCount === 2 ? "Center divider" : `Divider ${index + 1}`, kind: "fixed" });
  }
  for (const bayId of bayIds.slice(0, configuration.bayCount)) {
    const { shelfCount, drawerCount, hasDoor } = configuration.bays[bayId];
    for (const number of shelfNumbers.slice(0, shelfCount)) {
      parts.push({ id: getShelfId(bayId, number), label: `Shelf ${number}`, kind: "shelf", bayId });
    }
    if (drawerCount > 0) {
      parts.push({ id: getDrawerShelfId(bayId), label: "Drawer shelf", kind: "shelf", bayId });
    }
    for (const number of drawerNumbers.slice(0, drawerCount)) {
      parts.push({ id: getDrawerId(bayId, number), label: `Drawer ${number}`, kind: "drawer", bayId });
    }
    if (hasDoor) parts.push({ id: getDoorId(bayId), label: "Door", kind: "door", bayId });
  }
  return parts;
}
