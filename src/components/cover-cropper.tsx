"use client";

import Cropper, { type Area } from "react-easy-crop";
import { useCallback, useEffect, useState } from "react";
import { RotateCw, ZoomIn } from "lucide-react";
import { Modal } from "./ui";

async function cropImage(source: string, area: Area, rotation: number): Promise<Blob> {
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 900;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable");
  const radians = (rotation * Math.PI) / 180;
  const rotatedWidth = Math.abs(Math.cos(radians) * image.width) + Math.abs(Math.sin(radians) * image.height);
  const rotatedHeight = Math.abs(Math.sin(radians) * image.width) + Math.abs(Math.cos(radians) * image.height);
  const offscreen = document.createElement("canvas");
  offscreen.width = Math.ceil(rotatedWidth);
  offscreen.height = Math.ceil(rotatedHeight);
  const offContext = offscreen.getContext("2d");
  if (!offContext) throw new Error("Canvas is unavailable");
  offContext.translate(offscreen.width / 2, offscreen.height / 2);
  offContext.rotate(radians);
  offContext.drawImage(image, -image.width / 2, -image.height / 2);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(offscreen, area.x, area.y, area.width, area.height, 0, 0, 600, 900);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Crop failed")), "image/webp", 0.88));
}

export default function CoverCropper({ file, onCancel, onSave }: { file: File | Blob; onCancel: () => void; onSave: (blob: Blob) => void }) {
  const [source, setSource] = useState("");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [area, setArea] = useState<Area>();
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSource(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const onCropComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), []);
  const save = async () => {
    if (!area || !source) return;
    setSaving(true);
    try { onSave(await cropImage(source, area, rotation)); } finally { setSaving(false); }
  };
  return (
    <Modal open onClose={onCancel} title="قاب‌بندی کاور" eyebrow="نسبت استاندارد ۲:۳" wide>
      <div className="crop-layout">
        <div className="crop-stage">
          {source && <Cropper image={source} crop={crop} zoom={zoom} rotation={rotation} aspect={2 / 3} onCropChange={setCrop} onZoomChange={setZoom} onRotationChange={setRotation} onCropComplete={onCropComplete} showGrid />}
        </div>
        <div className="crop-controls">
          <p>بخش مهم تصویر را داخل قاب نگه دارید. خروجی با کیفیت ۶۰۰×۹۰۰ و بهینه برای ذخیره‌سازی آفلاین ساخته می‌شود.</p>
          <label><span><ZoomIn size={17} /> بزرگ‌نمایی</span><input type="range" min="1" max="3" step="0.01" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>
          <label><span><RotateCw size={17} /> چرخش</span><input type="range" min="-180" max="180" step="1" value={rotation} onChange={(e) => setRotation(Number(e.target.value))} /></label>
          <div className="button-row"><button className="button ghost" onClick={onCancel}>انصراف</button><button className="button primary" disabled={saving || !area} onClick={save}>{saving ? "در حال پردازش..." : "ذخیره کاور"}</button></div>
        </div>
      </div>
    </Modal>
  );
}
