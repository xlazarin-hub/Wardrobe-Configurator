import { getBayLabel, getDoorId } from "../lib/wardrobeConfiguration";
import type { BayId } from "../lib/wardrobeConfiguration";
import type { BayLayout } from "../lib/wardrobeLayout";
import type { PartMotionTargets } from "../lib/wardrobeParts";
import styles from "../configurator.module.css";

function BayDrawing({ bay, doorOpen }: { bay: BayLayout; doorOpen: boolean }) {
  const projectY = (y: number) => (bay.max[1] - y) / (bay.max[1] - bay.min[1]) * 100;
  const leftHinge = Boolean(bay.door && bay.door.openAngle < 0);

  return (
    <svg className={styles.bayDrawing} viewBox="0 0 64 100" preserveAspectRatio="none" aria-hidden="true">
      {bay.door && !doorOpen ? (
        <>
          <rect x="5" y="5" width="54" height="90" />
          <path d={leftHinge ? "M53 42v16" : "M11 42v16"} />
        </>
      ) : (
        <>
          {bay.shelves.map(({ id, placement }) => (
            <line key={id} x1="1" x2="63" y1={projectY(placement.position[1])} y2={projectY(placement.position[1])} />
          ))}
          {bay.drawers.map(({ id, origin, boards }) => {
            const top = projectY(origin[1] + boards.front.size[1]);
            const bottom = projectY(origin[1]);
            const handle = (top + bottom) / 2;
            return (
              <g key={id}>
                <rect x="2" y={top} width="60" height={bottom - top} />
                <line x1="23" x2="41" y1={handle} y2={handle} />
              </g>
            );
          })}
        </>
      )}
    </svg>
  );
}

export default function BaySchematic({ bays, activeBay, motionTargets, onSelectBay }: {
  bays: BayLayout[];
  activeBay: BayId;
  motionTargets: PartMotionTargets;
  onSelectBay: (id: BayId) => void;
}) {
  return (
    <div className={styles.baySchematic} role="group" aria-label="Wardrobe section diagram">
      {bays.map((bay, index) => {
        const doorOpen = Boolean(motionTargets[getDoorId(bay.id)]);
        return (
          <button
            type="button"
            key={bay.id}
            aria-label={getBayLabel(bay.id)}
            aria-pressed={bay.id === activeBay}
            onClick={() => onSelectBay(bay.id)}
          >
            <BayDrawing bay={bay} doorOpen={doorOpen} />
            <span aria-hidden="true">{index + 1}</span>
          </button>
        );
      })}
    </div>
  );
}
