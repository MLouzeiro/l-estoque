import React, { useRef, useState, useEffect } from "react";
import { Trash2 } from "lucide-react";

export default function SignaturePad({ onSave, initialData }) {
  const canvasRef = useRef(null);
  const [ drawing, setDrawing ] = useState(false);
  const [ hasContent, setHasContent ] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (initialData) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        setHasContent(true);
      };
      img.src = initialData;
    }
  }, [initialData]);

  function getPos(e) {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches ? e.touches[0] : e;
    return {
      x: (touch.clientX - rect.left) * (canvas.width / rect.width),
      y: (touch.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function startDraw(e) {
    e.preventDefault();
    const pos = getPos(e);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setDrawing(true);
  }

  function draw(e) {
    e.preventDefault();
    if (!drawing) return;
    const pos = getPos(e);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  }

  function endDraw(e) {
    e.preventDefault();
    if (drawing) {
      setDrawing(false);
      const canvas = canvasRef.current;
      setHasContent(true);
      if (onSave) onSave(canvas.toDataURL("image/png"));
    }
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasContent(false);
    if (onSave) onSave(null);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-slate-500 uppercase">Assinatura</p>
        {hasContent && (
          <button type="button" onClick={clearCanvas}
            className="text-xs font-bold text-red-500 hover:text-red-700 flex items-center gap-1">
            <Trash2 size={14} /> Limpar
          </button>
        )}
      </div>
      <canvas
        ref={canvasRef}
        width={600}
        height={200}
        onMouseDown={startDraw}
        onMouseMove={draw}
        onMouseUp={endDraw}
        onMouseLeave={endDraw}
        onTouchStart={startDraw}
        onTouchMove={draw}
        onTouchEnd={endDraw}
        className="w-full h-32 bg-white dark:bg-slate-700 border-2 border-dashed border-slate-300 dark:border-slate-500 rounded-xl cursor-crosshair touch-none"
      />
      <p className="text-[10px] text-slate-400">Assine com o mouse, dedo ou caneta</p>
    </div>
  );
}
