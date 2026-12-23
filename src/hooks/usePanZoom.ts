import { useCallback, useEffect, useMemo, useState, type RefObject } from 'react';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Transform {
  x: number;
  y: number;
  k: number;
}

type Padding = [top: number, right: number, bottom: number, left: number];

const DRAG_THRESHOLD = 6;

export interface PanZoom {
  transform: Transform;
  attribute: string;
  setTransform: (transform: Transform) => void;
  zoomBy: (factor: number) => void;
  fit: (box: Box, padding: Padding) => Transform;
}

/** Wheel, drag and pinch navigation for an SVG element. */
export function usePanZoom(ref: RefObject<SVGSVGElement | null>, limits: { min: number; max: number }): PanZoom {
  const [transform, setTransform] = useState<Transform>({ x: 0, y: 0, k: 1 });
  const { min, max } = limits;

  const zoomAt = useCallback(
    (factor: number, cx: number, cy: number) =>
      setTransform((t) => {
        const k = Math.min(max, Math.max(min, t.k * factor));
        const ratio = k / t.k;
        return { k, x: cx - (cx - t.x) * ratio, y: cy - (cy - t.y) * ratio };
      }),
    [min, max],
  );

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const pointers = new Map<number, [number, number]>();
    let travelled = 0;

    const locate = (event: MouseEvent): [number, number] => {
      const box = svg.getBoundingClientRect();
      return [event.clientX - box.left, event.clientY - box.top];
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomAt(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0018)), ...locate(event));
    };
    const onDown = (event: PointerEvent) => {
      if (!pointers.size) travelled = 0;
      pointers.set(event.pointerId, locate(event));
    };
    const onMove = (event: PointerEvent) => {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      const current = locate(event);
      const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
      if (other) {
        const before = Math.hypot(previous[0] - other[0], previous[1] - other[1]) || 1;
        const after = Math.hypot(current[0] - other[0], current[1] - other[1]);
        zoomAt(after / before, (current[0] + other[0]) / 2, (current[1] + other[1]) / 2);
        travelled = DRAG_THRESHOLD + 1;
      } else {
        const [dx, dy] = [current[0] - previous[0], current[1] - previous[1]];
        travelled += Math.abs(dx) + Math.abs(dy);
        setTransform((t) => ({ ...t, x: t.x + dx, y: t.y + dy }));
      }
      pointers.set(event.pointerId, current);
    };
    const onUp = (event: PointerEvent) => pointers.delete(event.pointerId);
    // A drag must not open the card under the pointer.
    const onClick = (event: MouseEvent) => {
      if (travelled > DRAG_THRESHOLD) event.stopPropagation();
    };

    svg.addEventListener('wheel', onWheel, { passive: false });
    svg.addEventListener('pointerdown', onDown);
    svg.addEventListener('click', onClick, true);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      svg.removeEventListener('wheel', onWheel);
      svg.removeEventListener('pointerdown', onDown);
      svg.removeEventListener('click', onClick, true);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [ref, zoomAt]);

  const zoomBy = useCallback(
    (factor: number) => {
      const svg = ref.current;
      if (svg) zoomAt(factor, svg.clientWidth / 2, svg.clientHeight / 2);
    },
    [ref, zoomAt],
  );

  const fit = useCallback(
    (box: Box, [top, right, bottom, left]: Padding): Transform => {
      const svg = ref.current;
      if (!svg?.clientWidth || !box.width || !box.height) return { x: 0, y: 0, k: 1 };
      const width = svg.clientWidth - left - right;
      const height = svg.clientHeight - top - bottom;
      const k = Math.min(width / box.width, height / box.height, max);
      return { k, x: left + width / 2 - (box.x + box.width / 2) * k, y: top + height / 2 - (box.y + box.height / 2) * k };
    },
    [ref, max],
  );

  return useMemo(
    () => ({
      transform,
      attribute: `translate(${transform.x} ${transform.y}) scale(${transform.k})`,
      setTransform,
      zoomBy,
      fit,
    }),
    [transform, zoomBy, fit],
  );
}
