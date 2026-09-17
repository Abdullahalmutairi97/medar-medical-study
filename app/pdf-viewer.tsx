"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

export function PdfViewer({ url, language, onText }: { url: string; language: "ar" | "en"; onText: (text: string) => void }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(300);
  const [error, setError] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const textCallback = useRef(onText);
  useEffect(() => { textCallback.current = onText; }, [onText]);
  const ar = language === "ar";

  useEffect(() => {
    let disposed = false;
    let task: import("pdfjs-dist").PDFDocumentLoadingTask | undefined;
    import("pdfjs-dist/legacy/build/pdf.mjs").then(async (pdfjs) => {
      if (disposed) return;
      pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      task = pdfjs.getDocument({ url });
      const document = await task.promise;
      if (!disposed) setDoc(document);
    }).catch(() => { if (!disposed) setError(true); });
    return () => { disposed = true; void task?.destroy(); };
  }, [url]);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(100, entry.contentRect.width - 24)));
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!doc) return;
    let disposed = false;
    let render: RenderTask | undefined;
    textCallback.current("");
    doc.getPage(page).then(async (pdfPage) => {
      if (disposed || !canvas.current) return;
      const base = pdfPage.getViewport({ scale: 1 });
      const viewport = pdfPage.getViewport({ scale: width / base.width * zoom });
      const target = canvas.current;
      const ratio = Math.min(window.devicePixelRatio || 1, 2, 4096 / Math.max(viewport.width, viewport.height));
      target.width = Math.floor(viewport.width * ratio);
      target.height = Math.floor(viewport.height * ratio);
      target.style.width = `${viewport.width}px`;
      target.style.height = `${viewport.height}px`;
      render = pdfPage.render({ canvas: target, viewport, transform: [ratio, 0, 0, ratio, 0, 0] });
      await render.promise;
      const text = await pdfPage.getTextContent();
      if (!disposed) textCallback.current(`Page ${page}:\n` + text.items.map(item => "str" in item ? item.str : "").join(" "));
    }).catch((e) => { if (!disposed && e?.name !== "RenderingCancelledException") setError(true); });
    return () => { disposed = true; render?.cancel(); };
  }, [doc, page, width, zoom]);

  return <div className="touch-pdf">
    <div className="touch-pdf-controls" dir="ltr">
      <button disabled={!doc || page === 1} onClick={() => setPage(p => p - 1)}>{ar ? "السابق" : "Previous"}</button>
      <span aria-live="polite">{page} / {doc?.numPages || "…"}</span>
      <button disabled={!doc || page === doc.numPages} onClick={() => setPage(p => p + 1)}>{ar ? "التالي" : "Next"}</button>
      <button aria-label={ar ? "تصغير" : "Zoom out"} onClick={() => setZoom(z => Math.max(1, z - .25))}>−</button>
      <button onClick={() => setZoom(1)}>{ar ? "ملاءمة العرض" : "Fit width"}</button>
      <button aria-label={ar ? "تكبير" : "Zoom in"} onClick={() => setZoom(z => Math.min(3, z + .25))}>+</button>
      <a href={url} target="_blank" rel="noreferrer">{ar ? "فتح PDF" : "Open PDF"}</a>
    </div>
    <div ref={container} className="touch-pdf-pages" dir="ltr">
      {error ? <p role="alert">{ar ? "تعذر عرض الملف. استخدم رابط فتح PDF." : "Could not display this file. Use Open PDF."}</p> : !doc ? <p role="status">{ar ? "جارٍ تحميل الملف…" : "Loading PDF…"}</p> : null}
      <canvas ref={canvas} aria-label={ar ? `الصفحة ${page}` : `Page ${page}`} />
    </div>
  </div>;
}
