import {
  bayCounts, drawerNumbers, getDoorId, getDrawerId, getMinimumCabinetWidth, shelfNumbers, wardrobeDimensions,
} from "../lib/wardrobeConfiguration";
import type {
  BayConfiguration, BayCount, DimensionKey, FinishPartId, MovingPartId,
  WardrobeConfiguration, WardrobeMaterial, WardrobePartId,
} from "../lib/wardrobeConfiguration";
import type { PartMotionTargets, PartOption } from "../lib/wardrobeParts";
import styles from "../configurator.module.css";
import MaterialPicker from "./MaterialPicker";

const dimensionKeys = Object.keys(wardrobeDimensions) as DimensionKey[];
type CabinetDraft = Record<DimensionKey, string> & Pick<WardrobeConfiguration, "bayCount" | "material" | "clearCoat">;

export function CabinetControls({ draft, invalidDimension, error, onChange, onChangeBayCount }: {
  draft: CabinetDraft;
  invalidDimension?: DimensionKey;
  error?: string;
  onChange: (changes: Partial<CabinetDraft>) => void;
  onChangeBayCount: (count: BayCount) => void;
}) {
  return (
    <section className={styles.cabinetControls} aria-labelledby="cabinet-heading">
      <h3 id="cabinet-heading">Closet</h3>
      <div className={styles.cabinetDimensions}>
        {dimensionKeys.map((key) => {
          const { label, min, max } = wardrobeDimensions[key];
          const invalid = key === invalidDimension;
          return (
            <label key={key}>
              {label} (cm)
              <input
                type="number"
                min={key === "widthCm" ? getMinimumCabinetWidth(draft.bayCount) : min}
                max={max}
                step="any"
                value={draft[key]}
                aria-invalid={invalid || undefined}
                aria-describedby={invalid ? "wardrobe-validation" : undefined}
                onChange={(event) => onChange({ [key]: event.target.value })}
              />
            </label>
          );
        })}
      </div>
      <div className={styles.cabinetOptions}>
        <MaterialPicker
          label="Closet Material"
          value={draft.material}
          onChange={(material) => { if (material) onChange({ material }); }}
        />
        <label>
          Sections
          <select
            value={draft.bayCount}
            onChange={(event) => {
              const count = bayCounts.find((value) => String(value) === event.target.value);
              if (count) onChangeBayCount(count);
            }}
          >
            {bayCounts.map((count) => <option key={count} value={count}>{count}</option>)}
          </select>
        </label>
        <label className={styles.compactSwitch}>
          <span>Clear coat</span>
          <input type="checkbox" role="switch" checked={draft.clearCoat} onChange={(event) => onChange({ clearCoat: event.target.checked })} />
          <span className={styles.toggleTrack} aria-hidden="true" />
        </label>
      </div>
      {error && <p id="wardrobe-validation" role="alert">{error}</p>}
    </section>
  );
}

type BayPartCount = 0 | 1 | 2 | 3;

function CountStepper({ label, singular, value, onChange }: {
  label: string;
  singular: string;
  value: BayPartCount;
  onChange: (value: BayPartCount) => void;
}) {
  return (
    <div className={styles.settingRow} role="group" aria-label={label}>
      <span>{label}</span>
      <div className={styles.stepper}>
        <output aria-label={`${label} count`}>{value}</output>
        <div>
          <button type="button" aria-label={`Add ${singular}`} disabled={value === 3} onClick={() => onChange(shelfNumbers.at(value) ?? value)}>
            <span className={styles.stepUp} aria-hidden="true" />
          </button>
          <button type="button" aria-label={`Remove ${singular}`} disabled={value === 0} onClick={() => onChange(shelfNumbers[value - 2] ?? 0)}>
            <span className={styles.stepDown} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

type BayControlsProps = {
  bay: BayConfiguration;
  onChange: (changes: Partial<BayConfiguration>) => void;
};

export function BayControls({ bay, onChange }: BayControlsProps) {
  return (
    <div className={styles.bayControls}>
      <CountStepper label="Shelves" singular="shelf" value={bay.shelfCount} onChange={(shelfCount) => onChange({ shelfCount })} />
      <CountStepper label="Drawers" singular="drawer" value={bay.drawerCount} onChange={(drawerCount) => onChange({ drawerCount })} />
      <label className={styles.compactSwitch}>
        <span>Door</span>
        <input type="checkbox" role="switch" checked={bay.hasDoor} onChange={(event) => onChange({ hasDoor: event.target.checked })} />
        <span className={styles.toggleTrack} aria-hidden="true" />
      </label>
    </div>
  );
}

type PartControlsProps = {
  parts: PartOption[];
  selectedPart?: PartOption;
  configuration: WardrobeConfiguration;
  motionTargets: PartMotionTargets;
  onSelectPart: (id: WardrobePartId) => void;
  onChangeFinish: (id: FinishPartId, finish: WardrobeMaterial | undefined) => void;
  onChangeMotion: (id: MovingPartId, open: boolean) => void;
};

export function PartControls({
  parts, selectedPart, configuration, motionTargets, onSelectPart, onChangeFinish, onChangeMotion,
}: PartControlsProps) {
  const id = selectedPart?.id;
  const bayParts = parts.filter((part) => part.kind !== "fixed");
  const cabinetParts = parts.filter((part) => part.kind === "fixed");
  const movingPart = selectedPart?.kind === "door" || selectedPart?.kind === "drawer" ? selectedPart : undefined;
  const isOpen = Boolean(movingPart && motionTargets[movingPart.id]);
  let motionHint: string | undefined;
  let blockingDoor: MovingPartId | undefined;
  if (movingPart) {
    const { bayId, kind } = movingPart;
    const bay = configuration.bays[bayId];
    const doorId = getDoorId(bayId);
    if (kind === "drawer" && !isOpen && bay.hasDoor && !motionTargets[doorId]) {
      blockingDoor = doorId;
      motionHint = "Open this section’s door to access the drawer.";
    } else if (kind === "door" && isOpen && drawerNumbers.slice(0, bay.drawerCount).some((number) => motionTargets[getDrawerId(bayId, number)])) {
      motionHint = "Close this section’s open drawers first.";
    }
  }

  return (
    <section className={styles.partControls} aria-labelledby="selected-part-heading">
      <h3 id="selected-part-heading">Selected part</h3>
      <label className={styles.partSelection}>
        <select
          aria-label="Selected part"
          value={id ?? ""}
          onChange={(event) => {
            const part = parts.find(({ id }) => id === event.target.value);
            if (part) onSelectPart(part.id);
          }}
        >
          <option value="" disabled>Select a part</option>
          {bayParts.length > 0 && (
            <optgroup label="This section">
              {bayParts.map((part) => <option key={part.id} value={part.id}>{part.label}</option>)}
            </optgroup>
          )}
          {cabinetParts.length > 0 && (
            <optgroup label="Closet">
              {cabinetParts.map((part) => <option key={part.id} value={part.id}>{part.label}</option>)}
            </optgroup>
          )}
        </select>
      </label>
      {id && id !== "cabinet" && (
        <div className={styles.partOptions}>
          <MaterialPicker
            key={id}
            label="Part Material"
            value={configuration.finishOverrides[id]}
            inheritedMaterial={configuration.material}
            onChange={(finish) => onChangeFinish(id, finish)}
          />
          {movingPart && (
            <button
              className={styles.partAction}
              type="button"
              disabled={Boolean(motionHint) && !blockingDoor}
              aria-describedby={motionHint ? "motion-hint" : undefined}
              onClick={() => {
                if (blockingDoor) onChangeMotion(blockingDoor, true);
                else onChangeMotion(movingPart.id, !isOpen);
              }}
            >
              {blockingDoor ? "Open door" : `${isOpen ? "Close" : "Open"} ${movingPart.kind}`}
            </button>
          )}
        </div>
      )}
      {motionHint && <p id="motion-hint">{motionHint}</p>}
    </section>
  );
}
