export const wardrobeDimensions = {
  widthCm: { label: "Width", min: 40, max: 280 },
  heightCm: { label: "Height", min: 60, max: 260 },
  depthCm: { label: "Depth", min: 25, max: 90 },
} as const;

export const wardrobeMaterials = {
  oak: "Natural oak",
  white: "Matte white",
  taupe: "Warm taupe",
  sage: "Soft sage",
  slate: "Slate blue",
  charcoal: "Charcoal",
} as const;

export const solidFinishColors = {
  white: "#f4f0e9",
  taupe: "#b3a08c",
  sage: "#8e9b82",
  slate: "#637989",
  charcoal: "#3e4241",
} as const satisfies Record<Exclude<keyof typeof wardrobeMaterials, "oak">, string>;

export const bayIds = ["bay-1", "bay-2", "bay-3", "bay-4", "bay-5"] as const;
export const bayCounts = [1, 2, 3, 4, 5] as const;
export const dividerIds = ["divider", "divider-2", "divider-3", "divider-4"] as const;
export const boardThicknessCm = 1.8;
export const shelfNumbers = [1, 2, 3] as const;
export const drawerNumbers = [1, 2, 3] as const;
export type BayId = (typeof bayIds)[number];
export type BayCount = (typeof bayCounts)[number];
export type DividerId = (typeof dividerIds)[number];
export type ShelfNumber = (typeof shelfNumbers)[number];
export type DrawerNumber = (typeof drawerNumbers)[number];
export type WardrobeMaterial = keyof typeof wardrobeMaterials;
export type ShelfId = `${BayId}:shelf-${ShelfNumber}`;
export type MovingPartKind = "door" | "drawer";
export type DoorId = `${BayId}:door`;
export type DrawerId = `${BayId}:drawer` | `${BayId}:drawer-${Exclude<DrawerNumber, 1>}`;
export type DrawerShelfId = `${BayId}:drawer-shelf`;
export type MovingPartId = DoorId | DrawerId;
export type FinishPartId = DividerId | ShelfId | DrawerShelfId | MovingPartId;
export type WardrobePartId = "cabinet" | FinishPartId;
type FinishOverrides = Partial<Record<FinishPartId, WardrobeMaterial>>;
export type BayConfiguration = {
  shelfCount: 0 | ShelfNumber;
  hasDoor: boolean;
  drawerCount: 0 | DrawerNumber;
};

const emptyBay = { shelfCount: 0, hasDoor: false, drawerCount: 0 } as const;

export function getBayLabel(id: BayId) {
  return `Section ${bayIds.indexOf(id) + 1}`;
}

export function getPartBay(id: WardrobePartId) {
  return bayIds.find((bayId) => id.startsWith(`${bayId}:`));
}

export function getMinimumCabinetWidth(bayCount: BayCount) {
  return bayCount <= 2 ? wardrobeDimensions.widthCm.min : Math.ceil(bayCount * 18 + (bayCount + 1) * boardThicknessCm);
}

export function getShelfId(bayId: BayId, number: ShelfNumber): ShelfId {
  return `${bayId}:shelf-${number}`;
}

export function getDoorId(bayId: BayId): DoorId {
  return `${bayId}:door`;
}

export function getDrawerId(bayId: BayId, number: DrawerNumber): DrawerId {
  // Preserve the first drawer's finish in older saved builds.
  return number === 1 ? `${bayId}:drawer` : `${bayId}:drawer-${number}`;
}

export function getDrawerShelfId(bayId: BayId): DrawerShelfId {
  return `${bayId}:drawer-shelf`;
}

const finishPartIds = new Set<string>([
  ...dividerIds,
  ...bayIds.flatMap((bayId) => shelfNumbers.map((number) => getShelfId(bayId, number))),
  ...bayIds.flatMap((bayId) => [
    getDoorId(bayId), getDrawerShelfId(bayId),
    ...drawerNumbers.map((number) => getDrawerId(bayId, number)),
  ]),
]);

function isFinishPartId(value: string): value is FinishPartId {
  return finishPartIds.has(value);
}

export type DimensionKey = keyof typeof wardrobeDimensions;
export type WardrobeDimensions = Record<DimensionKey, number>;
export type WardrobeConfiguration = WardrobeDimensions & {
  bayCount: BayCount;
  material: WardrobeMaterial;
  clearCoat: boolean;
  bays: Record<BayId, BayConfiguration>;
  finishOverrides: FinishOverrides;
};

export const defaultWardrobeConfiguration: WardrobeConfiguration = {
  widthCm: 140,
  heightCm: 210,
  depthCm: 55,
  bayCount: 1,
  material: "oak",
  clearCoat: false,
  bays: Object.fromEntries(bayIds.map((id) => [id, { ...emptyBay }])) as Record<BayId, BayConfiguration>,
  finishOverrides: {},
};

type ConfigurationError = { valid: false; error: string; field?: DimensionKey };
type ConfigurationValidation =
  | { valid: true; configuration: WardrobeConfiguration }
  | ConfigurationError;

function isValidDimension(value: unknown, field: DimensionKey): value is number {
  const { min, max } = wardrobeDimensions[field];
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function dimensionError(field: DimensionKey): ConfigurationError {
  const { label, min, max } = wardrobeDimensions[field];
  return { valid: false, field, error: `${label} must be between ${min} and ${max} cm.` };
}

export function isWardrobeMaterial(value: unknown): value is WardrobeMaterial {
  return typeof value === "string" && Object.hasOwn(wardrobeMaterials, value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readBay(value: unknown): BayConfiguration | null {
  if (value === undefined) return { ...emptyBay };
  if (!isRecord(value)) return null;
  const { shelfCount = 0, hasDoor = false, hasDrawer = false, drawerCount = hasDrawer ? 1 : 0 } = value;
  if (shelfCount !== 0 && shelfCount !== 1 && shelfCount !== 2 && shelfCount !== 3) return null;
  if (typeof hasDoor !== "boolean" || typeof hasDrawer !== "boolean") return null;
  if (drawerCount !== 0 && drawerCount !== 1 && drawerCount !== 2 && drawerCount !== 3) return null;
  return { shelfCount, hasDoor, drawerCount };
}

export function validateWardrobeConfiguration(input: unknown): ConfigurationValidation {
  if (!isRecord(input)) {
    return { valid: false, error: "Expected a wardrobe configuration." };
  }

  const {
    widthCm, heightCm, depthCm, bayCount = 1, material, clearCoat = false,
    bays = {}, finishOverrides = {},
  } = input;
  if (!isValidDimension(widthCm, "widthCm")) return dimensionError("widthCm");
  if (!isValidDimension(heightCm, "heightCm")) return dimensionError("heightCm");
  if (!isValidDimension(depthCm, "depthCm")) return dimensionError("depthCm");
  const supportedBayCount = bayCounts.find((count) => count === bayCount);
  if (!supportedBayCount) return { valid: false, error: "Choose between one and five sections." };
  const minimumWidth = getMinimumCabinetWidth(supportedBayCount);
  if (widthCm < minimumWidth) {
    return { valid: false, field: "widthCm", error: `Use a width of at least ${minimumWidth} cm for ${supportedBayCount} sections.` };
  }
  if (!isWardrobeMaterial(material)) return { valid: false, error: "Choose a supported material." };
  if (typeof clearCoat !== "boolean") return { valid: false, error: "Clear coat must be true or false." };

  if (!isRecord(bays)) return { valid: false, error: "Invalid section configuration." };
  const bayConfigurations = {} as Record<BayId, BayConfiguration>;
  for (const id of bayIds) {
    const bay = readBay(bays[id]);
    if (!bay) return { valid: false, error: "Choose up to three shelves, three drawers, and one door per section." };
    bayConfigurations[id] = bay;
  }

  const overrides: FinishOverrides = {};
  if (!isRecord(finishOverrides)) return { valid: false, error: "Invalid part materials." };
  for (const [partId, finish] of Object.entries(finishOverrides)) {
    if (!isFinishPartId(partId) || !isWardrobeMaterial(finish)) {
      return { valid: false, error: "Invalid part material." };
    }
    overrides[partId] = finish;
  }

  return {
    valid: true,
    configuration: {
      widthCm, heightCm, depthCm, bayCount: supportedBayCount, material, clearCoat,
      bays: bayConfigurations,
      finishOverrides: overrides,
    },
  };
}
