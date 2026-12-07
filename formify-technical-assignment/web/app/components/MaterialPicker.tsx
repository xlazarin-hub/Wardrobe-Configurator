import { useId, useRef, useState } from "react";
import { solidFinishColors, wardrobeMaterials } from "../lib/wardrobeConfiguration";
import type { WardrobeMaterial } from "../lib/wardrobeConfiguration";
import styles from "../configurator.module.css";

const materials = Object.keys(wardrobeMaterials) as WardrobeMaterial[];

function Swatch({ material }: { material: WardrobeMaterial }) {
  return (
    <span
      aria-hidden="true"
      className={material === "oak" ? `${styles.swatch} ${styles.oakSwatch}` : styles.swatch}
      style={material === "oak" ? undefined : { backgroundColor: solidFinishColors[material] }}
    />
  );
}

export default function MaterialPicker({ label, value, inheritedMaterial, onChange }: {
  label: string;
  value?: WardrobeMaterial;
  inheritedMaterial?: WardrobeMaterial;
  onChange: (material: WardrobeMaterial | undefined) => void;
}) {
  const id = useId();
  const pickerButton = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const material = value ?? inheritedMaterial ?? "oak";
  const currentName = value || !inheritedMaterial ? wardrobeMaterials[material] : `${wardrobeMaterials[material]} · Closet Material`;

  function close() {
    setExpanded(false);
    pickerButton.current?.focus();
  }

  return (
    <div
      className={styles.materialPicker}
      onKeyDown={(event) => {
        if (expanded && event.key === "Escape") close();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setExpanded(false);
      }}
    >
      <span id={`${id}-label`}>{label}</span>
      <button
        ref={pickerButton}
        type="button"
        className={styles.materialTrigger}
        aria-labelledby={`${id}-label ${id}-value`}
        aria-expanded={expanded}
        aria-controls={`${id}-options`}
        onClick={() => setExpanded(!expanded)}
      >
        <Swatch material={material} />
        <span id={`${id}-value`} title={currentName}>{currentName}</span>
        <span className={styles.downChevron} aria-hidden="true" />
      </button>
      <div id={`${id}-options`} hidden={!expanded}>
        <div className={styles.materialOptions} role="group" aria-labelledby={`${id}-label`}>
          {materials.map((id) => (
            <button key={id} type="button" aria-pressed={value === id} onClick={() => { onChange(id); close(); }}>
              <Swatch material={id} />
              <span>{wardrobeMaterials[id]}</span>
            </button>
          ))}
          {inheritedMaterial && (
            <button className={styles.inheritFinish} type="button" aria-pressed={!value} onClick={() => { onChange(undefined); close(); }}>
              Use Closet Material
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
