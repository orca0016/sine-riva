"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Expand, Minimize, Pause, Play, RotateCw, X, ZoomIn, ZoomOut } from "lucide-react";
import { localDb } from "@/lib/db";
import { resolveVideoSource } from "@/lib/video-actions";
import { toFa, uid } from "@/lib/utils";

export default function ImageViewer({ videoId, queue, onClose, onChangeVideo }: { videoId: string; queue: string[]; onClose: () => void; onChangeVideo: (id: string) => void }) {
  const image = useLiveQuery(() => localDb.videos.get(videoId), [videoId]);
  const [source, setSource] = useState("");
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [slideshow, setSlideshow] = useState(false);
  const [controls, setControls] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const ids = queue.filter((id) => id);
  const index = ids.indexOf(videoId);
  const next = () => { if (ids.length) onChangeVideo(ids[(index + 1 + ids.length) % ids.length]); };
  const previous = () => { if (ids.length) onChangeVideo(ids[(index - 1 + ids.length) % ids.length]); };
  useEffect(() => {
    let alive = true; let objectUrl = "";
    if (!image) return;
    void resolveVideoSource(image).then((url) => { if (alive) { objectUrl = url.startsWith("blob:") ? url : ""; setSource(url); } });
    setZoom(1); setRotation(0);
    void localDb.history.add({ id: uid(), videoId, titleId: image.titleId, episodeId: image.episodeId, name: image.name, positionSec: 0, durationSec: 0, deltaSec: 0, playedAt: Date.now(), event: "opened" });
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [image?.id]);
  useEffect(() => { if (!slideshow) return; const timer = setInterval(next, 5000); return () => clearInterval(timer); }, [slideshow, index, ids.join(",")]);
  useEffect(() => { const listener = () => setFullscreen(Boolean(document.fullscreenElement)); document.addEventListener("fullscreenchange", listener); return () => document.removeEventListener("fullscreenchange", listener); }, []);
  if (!image) return null;
  return <motion.div className="image-viewer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onDoubleClick={() => setZoom((old) => old > 1 ? 1 : 2)}>
    {source && <motion.img key={source} src={source} alt={image.name} initial={{ opacity: 0, scale: .98 }} animate={{ opacity: 1, scale: zoom, rotate: rotation }} transition={{ duration: .3 }} drag={zoom > 1} dragConstraints={{ left: -300 * zoom, right: 300 * zoom, top: -250 * zoom, bottom: 250 * zoom }} dragElastic={.08} />}
    <AnimatePresence>{controls && <motion.div className="image-ui" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><header><button onClick={onClose}><ArrowLeft /></button><div><h1>{image.name}</h1><p>{toFa(index + 1)} از {toFa(ids.length || 1)} · دابل‌تپ برای زوم</p></div><button onClick={() => setControls(false)}><X /></button></header><footer><div><button onClick={previous} disabled={!ids.length}><ChevronRight /></button><button className="image-play" onClick={() => setSlideshow((old) => !old)}>{slideshow ? <Pause /> : <Play />}</button><button onClick={next} disabled={!ids.length}><ChevronLeft /></button></div><div><button onClick={() => setZoom((old) => Math.max(.5, old - .25))}><ZoomOut /></button><span>{toFa(Math.round(zoom * 100))}٪</span><button onClick={() => setZoom((old) => Math.min(5, old + .25))}><ZoomIn /></button><button onClick={() => setRotation((old) => old + 90)}><RotateCw /></button><button onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.querySelector(".image-viewer")?.requestFullscreen(); }}>{fullscreen ? <Minimize /> : <Expand />}</button></div></footer></motion.div>}</AnimatePresence>{!controls && <button className="image-show-controls" onClick={() => setControls(true)}>نمایش کنترل‌ها</button>}
  </motion.div>;
}
