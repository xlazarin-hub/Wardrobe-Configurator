import { Raycaster, Vector2 } from "three";
import type { Camera, Group, Object3D } from "three";
import type { WardrobePartId } from "../../lib/wardrobeConfiguration";

export function isVisibleInHierarchy(object: Object3D) {
  for (let current: Object3D | null = object; current; current = current.parent) {
    if (!current.visible) return false;
  }
  return true;
}

export function bindPartPicking(
  canvas: HTMLCanvasElement,
  camera: Camera,
  wardrobe: Group,
  onSelect: (id: WardrobePartId | null) => void,
) {
  const pointer = new Vector2();
  const raycaster = new Raycaster();
  let clickStart: { id: number; x: number; y: number } | undefined;

  function start(event: PointerEvent) {
    clickStart = event.isPrimary && event.button === 0
      ? { id: event.pointerId, x: event.clientX, y: event.clientY }
      : undefined;
  }

  function move(event: PointerEvent) {
    if (!clickStart || clickStart.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - clickStart.x, event.clientY - clickStart.y) > 5) clickStart = undefined;
  }

  function cancel() {
    clickStart = undefined;
  }

  function select(event: PointerEvent) {
    move(event);
    if (clickStart?.id !== event.pointerId) return;
    cancel();
    const { left, top, width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    pointer.set((event.clientX - left) / width * 2 - 1, 1 - (event.clientY - top) / height * 2);
    if (Math.abs(pointer.x) > 1 || Math.abs(pointer.y) > 1) return;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(wardrobe, true).find(({ object }) =>
      object.userData.partId && isVisibleInHierarchy(object),
    );
    onSelect(hit ? hit.object.userData.partId : null);
  }

  canvas.addEventListener("pointerdown", start);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", select);
  canvas.addEventListener("pointercancel", cancel);
  return () => {
    canvas.removeEventListener("pointerdown", start);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", select);
    canvas.removeEventListener("pointercancel", cancel);
  };
}
