/** Encode the short booking reference locally and draw only the QR symbol. */
import { create } from "qrcode";
import { useEffect, useRef } from "react";
export function QrBlock({ value }: { value: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { modules } = create(value, { errorCorrectionLevel: "M" });
    const quiet = 4,
      scale = 6;
    canvas.width = canvas.height = (modules.size + quiet * 2) * scale;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#101520";
    for (let y = 0; y < modules.size; y++)
      for (let x = 0; x < modules.size; x++)
        if (modules.get(y, x))
          ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
  }, [value]);
  return (
    <canvas
      ref={ref}
      width={200}
      height={200}
      role="img"
      aria-label="Booking reference QR code"
      className="w-[200px] rounded-xl border"
    />
  );
}
