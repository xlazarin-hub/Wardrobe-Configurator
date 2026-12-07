import { useEffect, useRef, useState } from "react";
import { buildNameLimit } from "../lib/savedBuild";
import type { BuildSummary } from "../lib/savedBuild";
import { fetchSavedBuilds } from "../lib/savedBuildClient";
import styles from "../configurator.module.css";

type SavedBuildControlsProps = {
  activeId: string | null;
  name: string;
  busy: boolean;
  canSave: boolean;
  onChangeName: (name: string) => void;
  onSave: () => void;
  onLoad: (id: string) => Promise<boolean>;
};

export default function SavedBuildControls({
  activeId, name, busy, canSave, onChangeName, onSave, onLoad,
}: SavedBuildControlsProps) {
  const [showLibrary, setShowLibrary] = useState(false);
  const controls = useRef<HTMLDivElement>(null);
  const libraryButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!showLibrary) return;
    function closeOnOutsideClick(event: PointerEvent) {
      if (event.target instanceof Node && !controls.current?.contains(event.target)) setShowLibrary(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [showLibrary]);

  function closeLibrary() {
    setShowLibrary(false);
    libraryButton.current?.focus();
  }

  return (
    <div
      ref={controls}
      className={styles.buildControls}
      onKeyDown={(event) => {
        if (showLibrary && event.key === "Escape") closeLibrary();
      }}
    >
        <button ref={libraryButton} type="button" aria-expanded={showLibrary} aria-controls="saved-builds" onClick={() => setShowLibrary(!showLibrary)}>
          Saved builds
        </button>
      <div id="saved-builds" className={styles.buildOverlay} hidden={!showLibrary}>
        {showLibrary && (
          <div className={styles.buildLibrary}>
            <form
              className={styles.actions}
              onSubmit={(event) => {
                event.preventDefault();
                if (canSave && name.trim() && !busy) onSave();
              }}
            >
              <input
                type="text"
                aria-label="Build name"
                placeholder="Build name"
                value={name}
                required
                maxLength={buildNameLimit}
                onChange={(event) => onChangeName(event.target.value)}
              />
              <button type="submit" disabled={!name.trim() || busy || !canSave}>Save build</button>
            </form>
            <BuildLibrary
              key={activeId}
              activeId={activeId}
              busy={busy}
              onLoad={async (id) => {
                if (await onLoad(id)) closeLibrary();
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

type LibraryState = { builds: BuildSummary[] } | { error: string };

function BuildLibrary({ activeId, busy, onLoad }: {
  activeId: string | null;
  busy: boolean;
  onLoad: (id: string) => void;
}) {
  const [library, setLibrary] = useState<LibraryState>();

  useEffect(() => {
    const controller = new AbortController();
    fetchSavedBuilds(controller.signal).then(
      (builds) => setLibrary({ builds }),
      (error: Error) => {
        if (!controller.signal.aborted) setLibrary({ error: error.message });
      },
    );
    return () => controller.abort();
  }, []);

  return (
    <section aria-label="Saved builds">
      {!library && <p role="status">Loading saved builds…</p>}
      {library && "error" in library && <p role="alert">{library.error}</p>}
      {library && "builds" in library && (
        library.builds.length === 0 ? <p>No saved builds yet.</p> : (
          <ul>
            {library.builds.map(({ id, name, dimensions, savedAt }) => (
              <li key={id}>
                <button type="button" aria-current={id === activeId ? "true" : undefined} disabled={busy} onClick={() => onLoad(id)}>
                  <strong>{name}</strong>
                  <span>{dimensions.join(" × ")} cm · {new Date(savedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  );
}
