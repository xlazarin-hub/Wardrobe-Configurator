"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import SavedBuildControls from "./components/SavedBuildControls";
import { ViewportControls, ViewportSettingsPanel } from "./components/ViewportControls";
import { BayControls, CabinetControls, PartControls } from "./components/WardrobeInspector";
import BaySchematic from "./components/BaySchematic";
import { calculateWardrobeLayout } from "./lib/wardrobeLayout";
import WardrobeScene from "./components/WardrobeScene";
import {
  defaultWardrobeConfiguration,
  bayIds,
  drawerNumbers,
  getBayLabel,
  getDoorId,
  getDrawerId,
  getPartBay,
  validateWardrobeConfiguration,
} from "./lib/wardrobeConfiguration";
import type {
  BayConfiguration, BayCount, BayId, DimensionKey, FinishPartId, WardrobeConfiguration, WardrobeMaterial, WardrobePartId,
} from "./lib/wardrobeConfiguration";
import { listWardrobeParts } from "./lib/wardrobeParts";
import type { PartMotionTargets } from "./lib/wardrobeParts";
import type { SavedBuild } from "./lib/savedBuild";
import { createSavedBuild, fetchSavedBuild } from "./lib/savedBuildClient";
import { defaultViewportSettings } from "./lib/viewportSettings";
import type { ViewportSettings } from "./lib/viewportSettings";
import styles from "./configurator.module.css";

type ConfigurationDraft = Omit<WardrobeConfiguration, DimensionKey> & Record<DimensionKey, string>;

type FormState = {
  draft: ConfigurationDraft;
  configuration: WardrobeConfiguration;
  validationError?: string;
  invalidDimension?: DimensionKey;
};

function createFormState(configuration: WardrobeConfiguration): FormState {
  return {
    draft: {
      ...configuration,
      widthCm: String(configuration.widthCm),
      heightCm: String(configuration.heightCm),
      depthCm: String(configuration.depthCm),
    },
    configuration,
  };
}

function linkBuild(id: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("config", id);
  window.history.replaceState(null, "", url);
}

export default function Home() {
  const [form, setForm] = useState(() => createFormState(defaultWardrobeConfiguration));
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [viewportSettings, setViewportSettings] = useState(defaultViewportSettings);
  const [showRenderSettings, setShowRenderSettings] = useState(false);
  const linkedLoad = useRef<AbortController | null>(null);
  const viewportControls = useRef<HTMLDivElement>(null);
  const inspector = useRef<HTMLElement>(null);
  const [requestedBay, setRequestedBay] = useState<BayId>("bay-1");
  const [selectedPartId, setSelectedPartId] = useState<WardrobePartId>("cabinet");
  const [motionTargets, setMotionTargets] = useState<PartMotionTargets>({});
  const { draft, configuration, validationError, invalidDimension } = form;
  const visibleBayIds = bayIds.slice(0, configuration.bayCount);
  const bayId = visibleBayIds.includes(requestedBay) ? requestedBay : visibleBayIds[0];
  const parts = listWardrobeParts(configuration);
  const schematicBays = calculateWardrobeLayout(configuration).bays;
  const editorParts = parts.filter((part) => part.id !== "cabinet" && (!("bayId" in part) || part.bayId === bayId));
  const selectedPart = editorParts.find(({ id }) => id === selectedPartId);
  const status = message || validationError;

  const selectPart = useCallback((partId: WardrobePartId | null) => {
    if (partId === null) {
      setSelectedPartId("cabinet");
      return;
    }
    if (partId === "cabinet") return;
    setSelectedPartId(partId);
    const selectedBay = getPartBay(partId);
    if (selectedBay) setRequestedBay(selectedBay);
    setShowRenderSettings(false);
  }, []);

  const applyBuild = useCallback((id: string, { name, viewport, ...configuration }: SavedBuild) => {
    setForm(createFormState(configuration));
    setName(name);
    setViewportSettings(viewport);
    setRequestedBay("bay-1");
    setSelectedPartId("cabinet");
    setMotionTargets({});
    setActiveId(id);
    setMessage("Build loaded.");
    linkBuild(id);
  }, []);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("config");
    if (!id) return;
    const controller = new AbortController();
    linkedLoad.current = controller;
    fetchSavedBuild(id, controller.signal).then(
      (build) => {
        if (!controller.signal.aborted) applyBuild(id, build);
      },
      (error: Error) => {
        if (!controller.signal.aborted) setMessage(error.message);
      },
    );
    return () => controller.abort();
  }, [applyBuild]);

  useEffect(() => {
    if (inspector.current) inspector.current.scrollTop = 0;
  }, [bayId, showRenderSettings]);

  function updateDraft(changes: Partial<ConfigurationDraft>) {
    linkedLoad.current?.abort();
    setForm((current) => {
      const draft = { ...current.draft, ...changes };
      const result = validateWardrobeConfiguration({
        ...draft,
        widthCm: Number(draft.widthCm),
        heightCm: Number(draft.heightCm),
        depthCm: Number(draft.depthCm),
      });

      if (!result.valid) {
        // Keep showing the last valid configuration while an input is incomplete.
        return { ...current, draft, validationError: result.error, invalidDimension: result.field };
      }
      return { draft, configuration: result.configuration };
    });
    setMessage("");
  }

  function updateViewport(changes: Partial<ViewportSettings>) {
    linkedLoad.current?.abort();
    setViewportSettings((settings) => ({ ...settings, ...changes }));
    setMessage("");
  }

  function changeBayCount(bayCount: BayCount) {
    setMotionTargets({});
    updateDraft({ bayCount });
  }

  function openBay(id: BayId) {
    setRequestedBay(id);
    if (id !== bayId) setSelectedPartId("cabinet");
  }
  function clearBayMotion(id: BayId, door: boolean, drawers: readonly (typeof drawerNumbers)[number][]) {
    setMotionTargets((current) => {
      const targets = { ...current };
      if (door) delete targets[getDoorId(id)];
      for (const number of drawers) delete targets[getDrawerId(id, number)];
      return targets;
    });
  }

  function changeBayContents(changes: Partial<BayConfiguration>) {
    const removedDrawers = changes.drawerCount === undefined ? [] : drawerNumbers.slice(changes.drawerCount);
    if (changes.hasDoor !== undefined || removedDrawers.length > 0) {
      clearBayMotion(bayId, changes.hasDoor === false, changes.hasDoor === true ? drawerNumbers : removedDrawers);
    }
    updateDraft({ bays: { ...draft.bays, [bayId]: { ...draft.bays[bayId], ...changes } } });
  }

  function closeRenderSettings() {
    setShowRenderSettings(false);
    viewportControls.current?.querySelector<HTMLButtonElement>('button[aria-controls="viewport-inspector"]')?.focus();
  }

  function changePartFinish(id: FinishPartId, finish: WardrobeMaterial | undefined) {
    const finishOverrides = { ...draft.finishOverrides };
    if (finish) finishOverrides[id] = finish;
    else delete finishOverrides[id];
    updateDraft({ finishOverrides });
  }

  async function save() {
    if (validationError || busy || !name.trim()) return;
    linkedLoad.current?.abort();
    setBusy(true);
    setMessage("Saving…");

    try {
      const { id } = await createSavedBuild({ ...configuration, name: name.trim(), viewport: viewportSettings });
      setActiveId(id);
      linkBuild(id);
      setMessage("Build saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function load(id: string) {
    if (busy) return false;
    linkedLoad.current?.abort();
    setBusy(true);
    setMessage("Loading…");

    try {
      applyBuild(id, await fetchSavedBuild(id));
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Load failed.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.configurator}>
      <header className={styles.header}>
        <h1>Wardrobe configurator</h1>
        <p className={styles.buildStatus} role="status" title={status}>{status}</p>
        <SavedBuildControls
        activeId={activeId}
        name={name}
        busy={busy}
        canSave={!validationError}
        onChangeName={(value) => {
          linkedLoad.current?.abort();
          setName(value);
          setMessage("");
        }}
        onSave={save}
        onLoad={load}
        />
      </header>
      <div className={styles.workspace}>
        <div className={styles.preview}>
          <div ref={viewportControls}>
            <ViewportControls
              settings={viewportSettings}
              onChange={updateViewport}
              showSettings={showRenderSettings}
              onToggleSettings={() => setShowRenderSettings((shown) => !shown)}
            />
          </div>
          <WardrobeScene
            configuration={configuration}
            settings={viewportSettings}
            selectedPart={selectedPart?.id ?? "cabinet"}
            motionTargets={motionTargets}
            onSelectPart={selectPart}
          />
        </div>
        <aside ref={inspector} id="viewport-inspector" className={styles.inspector} aria-label={showRenderSettings ? "Render settings" : "Wardrobe settings"}>
          {showRenderSettings ? (
            <ViewportSettingsPanel settings={viewportSettings} onChange={updateViewport} onClose={closeRenderSettings} />
          ) : (
            <div className={styles.inspectorContent}>
              <section className={styles.baySection} aria-labelledby="bay-contents-heading">
                <h2 id="bay-contents-heading">Section contents</h2>
                <BaySchematic bays={schematicBays} activeBay={bayId} motionTargets={motionTargets} onSelectBay={openBay} />
                <h3>{getBayLabel(bayId)}</h3>
                <BayControls bay={draft.bays[bayId]} onChange={changeBayContents} />
              </section>
              {editorParts.length > 0 && (
                <PartControls
                  key={bayId}
                  parts={editorParts}
                  selectedPart={selectedPart}
                  configuration={configuration}
                  motionTargets={motionTargets}
                  onSelectPart={selectPart}
                  onChangeFinish={changePartFinish}
                  onChangeMotion={(id, open) => setMotionTargets((current) => ({ ...current, [id]: open }))}
                />
              )}
              <CabinetControls
                draft={draft}
                invalidDimension={invalidDimension}
                error={validationError}
                onChange={updateDraft}
                onChangeBayCount={changeBayCount}
              />
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
