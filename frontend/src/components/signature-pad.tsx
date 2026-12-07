"use client";

import { Eraser } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { cn } from "@/lib/cn";

const INK = "#090015";

/** Draw-to-sign box for mouse, pen or finger. Reports a PNG data URL, or null once cleared. */
export function SignaturePad({
  onChange,
  onStart,
  label,
  className,
}: {
  onChange: (dataUrl: string | null) => void;
  /** Called when a stroke begins on an empty pad. */
  onStart?: () => void;
  label: string;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current!;
    // Cap the pixel ratio so the saved image stays small.
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const context = canvas.getContext("2d")!;
    context.scale(ratio, ratio);
    context.lineWidth = 2.2;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = INK;
    context.fillStyle = INK;
  }, []);

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top] as const;
  };

  function start(event: PointerEvent<HTMLCanvasElement>) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    if (empty) onStart?.();
    const context = event.currentTarget.getContext("2d")!;
    const [x, y] = point(event);
    context.beginPath();
    context.arc(x, y, 1.1, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(x, y);
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const context = event.currentTarget.getContext("2d")!;
    for (const sample of event.nativeEvent.getCoalescedEvents?.() ?? [event.nativeEvent]) {
      const rect = event.currentTarget.getBoundingClientRect();
      context.lineTo(sample.clientX - rect.left, sample.clientY - rect.top);
    }
    context.stroke();
  }

  function end(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    drawing.current = false;
    setEmpty(false);
    onChange(event.currentTarget.toDataURL("image/png"));
  }

  function clear() {
    const canvas = canvasRef.current!;
    canvas.getContext("2d")!.clearRect(0, 0, canvas.width, canvas.height);
    setEmpty(true);
    onChange(null);
  }

  return (
    <div className={cn("relative", className)}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={label}
        className="block h-44 w-full cursor-crosshair touch-none rounded-lg border border-line-strong bg-white"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      />
      <div aria-hidden className="pointer-events-none absolute inset-x-6 bottom-10 border-b border-dashed border-line-strong" />
      {empty ? (
        <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-ink-subtle">
          Sign here with a mouse or finger
        </p>
      ) : (
        <button
          type="button"
          onClick={clear}
          className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-bold text-ink-muted hover:text-ink"
        >
          <Eraser className="size-3.5" aria-hidden />
          Clear
        </button>
      )}
    </div>
  );
}
