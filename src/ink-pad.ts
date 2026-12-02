import { addPoint, plane } from "./brush";
import type { Ink, Point, Stroke } from "./brush";

export function paintInk(canvas: HTMLCanvasElement, ink: Ink): void {
  const context = canvas.getContext("2d")!;
  context.setTransform(canvas.width / plane, 0, 0, canvas.height / plane, 0, 0);
  context.clearRect(0, 0, plane, plane);
  drawInk(context, ink, "#292623", 9);
}

export function drawInk(context: CanvasRenderingContext2D, ink: Ink, color: string, width: number): void {
  context.lineWidth = width;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = color;
  context.fillStyle = color;

  for (const stroke of ink) {
    const [start] = stroke;
    context.beginPath();
    if (stroke.length === 1) {
      context.arc(start.x, start.y, width / 2, 0, Math.PI * 2);
      context.fill();
    } else {
      context.moveTo(start.x, start.y);
      for (const point of stroke) context.lineTo(point.x, point.y);
      context.stroke();
    }
  }
}

/** Pointer-to-ink input for a sheet canvas. The sheet needs `touch-action: none` in CSS. */
export function attachInkInput(canvas: HTMLCanvasElement, options: {
  canDraw: () => boolean;
  onStroke: (stroke: Stroke) => void;
  onRedraw: (active: Stroke | null) => void;
  onBlocked?: () => void;
}): { cancel(): void } {
  let active: { pointer: number; stroke: Stroke } | undefined;

  function point(event: PointerEvent): Point {
    const rect = canvas.getBoundingClientRect();
    const coordinate = (ratio: number) => Math.round(Math.min(1, Math.max(0, ratio)) * plane);
    return { x: coordinate((event.clientX - rect.left) / rect.width),
      y: coordinate((event.clientY - rect.top) / rect.height) };
  }

  function extendStroke(event: PointerEvent): void {
    if (active?.pointer !== event.pointerId) return;
    const next = point(event);
    const last = active.stroke.at(-1)!;
    if (Math.hypot(next.x - last.x, next.y - last.y) >= 2) addPoint(active.stroke, next);
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (active || event.button !== 0) return;
    if (!options.canDraw()) {
      options.onBlocked?.();
      return;
    }
    active = { pointer: event.pointerId, stroke: [point(event)] };
    canvas.setPointerCapture(event.pointerId);
    options.onRedraw(active.stroke);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (active?.pointer !== event.pointerId) return;
    extendStroke(event);
    options.onRedraw(active.stroke);
  });
  canvas.addEventListener("pointerup", (event) => {
    if (active?.pointer !== event.pointerId) return;
    extendStroke(event);
    const stroke = active.stroke;
    active = undefined;
    options.onStroke(stroke);
  });
  function cancelStroke(event: PointerEvent): void {
    if (active?.pointer !== event.pointerId) return;
    active = undefined;
    options.onRedraw(null);
  }
  canvas.addEventListener("pointercancel", cancelStroke);
  canvas.addEventListener("lostpointercapture", cancelStroke);

  return { cancel(): void { active = undefined; } };
}
