"use client";

import { useEffect, useRef } from "react";
import { Color, Scene } from "three";
import type { WardrobeConfiguration, WardrobePartId } from "../lib/wardrobeConfiguration";
import type { PartMotionTargets } from "../lib/wardrobeParts";
import type { ViewportSettings } from "../lib/viewportSettings";
import { bindPartPicking } from "./wardrobe-preview/partInteraction";
import { addShowroomLighting } from "./wardrobe-preview/lighting";
import { createViewport } from "./wardrobe-preview/renderer";
import { createShowroom } from "./wardrobe-preview/room";
import { createWardrobe } from "./wardrobe-preview/wardrobe";
import styles from "../configurator.module.css";

function createWardrobePreview(host: HTMLDivElement, onSelectPart: (id: WardrobePartId | null) => void) {
  const scene = new Scene();
  scene.background = new Color("#eee9e1");

  const wardrobe = createWardrobe();
  const viewport = createViewport(host, scene, wardrobe.advanceMotion);
  const showroom = createShowroom();
  scene.add(wardrobe.group, showroom.group);
  const lighting = addShowroomLighting(scene, viewport.renderer);
  const disposePicking = bindPartPicking(viewport.renderer.domElement, viewport.camera, wardrobe.group, onSelectPart);

  return {
    updateSettings(settings: ViewportSettings) {
      showroom.group.visible = settings.room;
      lighting.update(settings);
      viewport.updateSettings(settings);
    },
    update(config: WardrobeConfiguration) {
      const dimensions = wardrobe.update(config);
      showroom.positionAroundWardrobe(dimensions);
      viewport.requestRender({ updateShadows: true });
    },
    setSelectedPart(id: WardrobePartId) {
      wardrobe.setSelectedPart(id);
      viewport.requestRender();
    },
    setMotionTargets(targets: PartMotionTargets) {
      wardrobe.setMotionTargets(targets);
      viewport.requestRender();
    },
    dispose() {
      disposePicking();
      wardrobe.dispose();
      showroom.dispose();
      lighting.dispose();
      viewport.dispose();
    },
  };
}

type WardrobeSceneProps = {
  configuration: WardrobeConfiguration;
  settings: ViewportSettings;
  selectedPart: WardrobePartId;
  motionTargets: PartMotionTargets;
  onSelectPart: (id: WardrobePartId | null) => void;
};

export default function WardrobeScene({ configuration, settings, selectedPart, motionTargets, onSelectPart }: WardrobeSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<ReturnType<typeof createWardrobePreview> | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const preview = createWardrobePreview(host, onSelectPart);
    previewRef.current = preview;

    return () => {
      previewRef.current = null;
      preview.dispose();
    };
  }, [onSelectPart]);

  useEffect(() => {
    previewRef.current?.update(configuration);
  }, [configuration, onSelectPart]);

  useEffect(() => {
    previewRef.current?.setSelectedPart(selectedPart);
  }, [selectedPart, onSelectPart]);

  useEffect(() => {
    previewRef.current?.setMotionTargets(motionTargets);
  }, [motionTargets, onSelectPart]);

  useEffect(() => {
    previewRef.current?.updateSettings(settings);
  }, [settings, onSelectPart]);

  return (
    <figure className={styles.sceneFigure}>
      <div
        ref={hostRef}
        role="region"
        aria-label="Interactive 3D wardrobe preview"
        className={styles.scene}
      />
      <figcaption>
        Drag to rotate · Scroll to zoom · Click to select a part
      </figcaption>
    </figure>
  );
}
