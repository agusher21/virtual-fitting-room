"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import BeforeAfter from "@/components/BeforeAfter";
import { DEMO_PERSON, GARMENTS, type Garment } from "@/lib/catalog";

const AvatarViewer = dynamic(() => import("@/components/AvatarViewer"), {
  ssr: false,
  loading: () => (
    <div className="avatar-wrap" style={{ height: 300, display: "flex", alignItems: "center", justifyContent: "center", color: "#6b6b72", fontSize: 13 }}>
      Loading 3D preview…
    </div>
  ),
});

type TryonResult = {
  key: string;
  garmentId: string;
  garmentName: string;
  resultUrl: string;
  demo: boolean;
  tryonId: string;
};

const MAX_COMPARE = 3;
const POLL_INTERVAL_MS = 2500;
const POLL_TIMEOUT_MS = 120000;

export default function Home() {
  const [live, setLive] = useState<boolean | null>(null);
  const [personMode, setPersonMode] = useState<"demo" | "upload">("demo");
  const [personFile, setPersonFile] = useState<File | null>(null);
  const [personPreview, setPersonPreview] = useState<string>(DEMO_PERSON);
  const [selectedId, setSelectedId] = useState<string>(GARMENTS[0].id);
  const [customGarment, setCustomGarment] = useState<{ file: File; preview: string; name: string } | null>(null);
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<{ kind: "idle" | "busy" | "done" | "error"; text: string }>({
    kind: "idle",
    text: "Pick a garment, then tap Try it on.",
  });
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<TryonResult[]>([]);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const progressTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((d) => setLive(Boolean(d.live)))
      .catch(() => setLive(false));
    return () => {
      if (pollTimer.current) clearInterval(pollTimer.current);
      if (progressTimer.current) clearInterval(progressTimer.current);
    };
  }, []);

  const selectedGarment: Garment | null =
    customGarment && selectedId === "custom"
      ? {
          id: "custom",
          name: customGarment.name,
          detail: "Your upload",
          price: "—",
          image: customGarment.preview,
          demoResult: "",
          tryonId: "",
          top: "#8a8f98",
          topSecondary: "#6f747d",
          sleeves: "#8a8f98",
          trousers: "#17181c",
          jacket: false,
        }
      : GARMENTS.find((g) => g.id === selectedId) || null;

  const activeResult = results.find((r) => r.key === activeKey) || null;

  const stopTimers = useCallback(() => {
    if (pollTimer.current) clearInterval(pollTimer.current);
    if (progressTimer.current) clearInterval(progressTimer.current);
    pollTimer.current = null;
    progressTimer.current = null;
  }, []);

  const pushResult = useCallback((r: TryonResult) => {
    setResults((prev) => {
      const next = [...prev, r];
      return next.length > MAX_COMPARE ? next.slice(next.length - MAX_COMPARE) : next;
    });
    setActiveKey(r.key);
  }, []);

  const onPersonUpload = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) {
      setStatus({ kind: "error", text: "That photo is over 4 MB — pick a smaller one." });
      return;
    }
    if (!/^image\/(jpeg|png)$/.test(f.type)) {
      setStatus({ kind: "error", text: "Please upload a JPEG or PNG photo." });
      return;
    }
    setPersonFile(f);
    setPersonPreview(URL.createObjectURL(f));
    setPersonMode("upload");
    setStatus({ kind: "idle", text: "Photo ready. Pick a garment, then tap Try it on." });
  };

  const onGarmentUpload = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) {
      setStatus({ kind: "error", text: "That garment photo is over 4 MB — pick a smaller one." });
      return;
    }
    if (!/^image\/(jpeg|png)$/.test(f.type)) {
      setStatus({ kind: "error", text: "Please upload a JPEG or PNG garment photo." });
      return;
    }
    setCustomGarment({ file: f, preview: URL.createObjectURL(f), name: f.name.replace(/\.[^.]+$/, "") || "Your garment" });
    setSelectedId("custom");
  };

  const tryOn = async () => {
    const garment = selectedGarment;
    if (!garment || !consent) return;
    stopTimers();
    setStatus({ kind: "busy", text: "Starting your try-on…" });
    setProgress(4);

    const startedAt = Date.now();
    progressTimer.current = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      setProgress(Math.min(92, 4 + (elapsed / 60000) * 88));
    }, 500);

    try {
      const form = new FormData();
      if (personMode === "demo") form.append("personDemo", "1");
      else if (personFile) form.append("person", personFile);
      if (selectedId === "custom" && customGarment) form.append("garment", customGarment.file);
      else form.append("garmentId", garment.id);

      const res = await fetch("/api/tryon", { method: "POST", body: form });
      const data = await res.json();

      if (!res.ok) {
        stopTimers();
        setProgress(0);
        setStatus({ kind: "error", text: data.error || "Try-on failed. Please try again." });
        return;
      }

      if (data.demo) {
        stopTimers();
        setProgress(100);
        pushResult({
          key: `${garment.id}-${Date.now()}`,
          garmentId: garment.id,
          garmentName: garment.name,
          resultUrl: data.resultUrl,
          demo: true,
          tryonId: data.tryonId,
        });
        setStatus({
          kind: "done",
          text: `Done — ${garment.name} on the demo photo. This is a real Clothsy result generated earlier.`,
        });
        return;
      }

      const tryonId = String(data.tryonId);
      setStatus({ kind: "busy", text: "Clothsy is dressing you… usually about 30 seconds." });
      const deadline = Date.now() + POLL_TIMEOUT_MS;
      pollTimer.current = setInterval(async () => {
        try {
          const r = await fetch(`/api/tryon?id=${encodeURIComponent(tryonId)}`);
          const d = await r.json();
          if (!r.ok) {
            stopTimers();
            setProgress(0);
            setStatus({ kind: "error", text: d.error || "Status check failed." });
            return;
          }
          if (d.status === "success" && d.resultUrl) {
            stopTimers();
            setProgress(100);
            pushResult({
              key: `${garment.id}-${Date.now()}`,
              garmentId: garment.id,
              garmentName: garment.name,
              resultUrl: d.resultUrl,
              demo: false,
              tryonId,
            });
            setStatus({ kind: "done", text: `Done — ${garment.name}. Drag the slider to compare before and after.` });
          } else if (d.status === "failed") {
            stopTimers();
            setProgress(0);
            setStatus({
              kind: "error",
              text: "Clothsy could not finish this try-on. Try a clearer photo or another garment — a failed try-on is not charged.",
            });
          } else if (Date.now() > deadline) {
            stopTimers();
            setProgress(0);
            setStatus({ kind: "error", text: "The try-on is taking too long. Please try again." });
          }
        } catch {
          stopTimers();
          setProgress(0);
          setStatus({ kind: "error", text: "Lost connection while waiting for the result." });
        }
      }, POLL_INTERVAL_MS);
    } catch {
      stopTimers();
      setProgress(0);
      setStatus({ kind: "error", text: "Could not reach the try-on service. Please try again." });
    }
  };

  const canTry = Boolean(selectedGarment) && consent && status.kind !== "busy";

  return (
    <main className="page">
      <header className="topbar">
        <div>
          <div className="brand">
            Virtual <span>Fitting Room</span>
          </div>
          <div className="tagline">AI virtual try-on · HackTheFashion Global&apos;26 · Try-On Commerce</div>
        </div>
        {live === null ? null : live ? (
          <span className="badge">● Live try-on</span>
        ) : (
          <span className="badge demo">Demo mode — live try-on needs the Clothsy key</span>
        )}
      </header>

      <section className="hero">
        <h1>See yourself in it before you buy it.</h1>
        <p>
          Upload your photo, pick an outfit, tap Try it on — Virtual Fitting Room shows you wearing it in under 30 seconds,
          powered by the Clothsy AI try-on API. Compare up to three outfits side by side, then spin the 3D
          preview to see the look from every angle.
        </p>
      </section>

      <section className="grid">
        {/* 1 · Photo */}
        <div className="card">
          <h2>
            <b>1 ·</b> Your photo
          </h2>
          <div className="photo-box">
            <img src={personPreview} alt="Your photo for try-on" />
            <span className="cap">{personMode === "demo" ? "Demo photo" : "Your upload"}</span>
          </div>
          <div className="upload-row">
            <label className="btn" style={{ flex: 1, textAlign: "center" }}>
              Upload my photo
              <input
                type="file"
                accept="image/jpeg,image/png"
                hidden
                onChange={(e) => onPersonUpload(e.target.files?.[0])}
              />
            </label>
            <button
              className="btn ghost"
              onClick={() => {
                setPersonMode("demo");
                setPersonFile(null);
                setPersonPreview(DEMO_PERSON);
              }}
            >
              Use demo photo
            </button>
          </div>
          <p className="hint">
            Best results: one person, face clearly visible, good light, full body. Bystanders in the background
            are blurred for privacy before the photo is sent to Clothsy.
          </p>
          <label className="consent">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>
              I confirm this photo shows a consenting adult (18+) and I have the right to use it for a virtual
              try-on.
            </span>
          </label>
        </div>

        {/* Result viewer */}
        <div className="card viewer-col">
          <h2>
            <b>2 ·</b> Try it on
          </h2>
          <div className="stage">
            {activeResult ? (
              <BeforeAfter before={personPreview} after={activeResult.resultUrl} />
            ) : (
              <div className="placeholder">
                <div className="big">👕</div>
                <div>
                  Your try-on will appear here.
                  <br />
                  Pick a garment on the right and tap Try it on.
                </div>
              </div>
            )}
          </div>
          <div className={`status ${status.kind}`}>
            <span className="dot" />
            <span>
              {status.text}
              {activeResult?.demo ? <span className="ai-label">AI try-on · Clothsy</span> : null}
            </span>
          </div>
          {status.kind === "busy" ? (
            <div className="progress">
              <i style={{ width: `${progress}%` }} />
            </div>
          ) : null}
          <div style={{ marginTop: 14 }}>
            <button className="btn primary" onClick={tryOn} disabled={!canTry}>
              {status.kind === "busy" ? "Trying on…" : `Try on ${selectedGarment ? `— ${selectedGarment.name}` : ""}`}
            </button>
            {!consent ? (
              <p className="hint">Tick the consent box above to enable Try it on.</p>
            ) : null}
          </div>

          <div className="compare">
            <h3>Compare up to 3 outfits</h3>
            <div className="compare-row">
              {[0, 1, 2].map((i) => {
                const r = results[i];
                if (!r) {
                  return (
                    <div key={i} className="compare-slot empty">
                      Slot {i + 1}
                      <br />
                      empty
                    </div>
                  );
                }
                return (
                  <div
                    key={r.key}
                    className={`compare-slot ${activeKey === r.key ? "active" : ""}`}
                    onClick={() => setActiveKey(r.key)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && setActiveKey(r.key)}
                  >
                    <img src={r.resultUrl} alt={r.garmentName} />
                    <span className="lbl">{r.garmentName}</span>
                    <button
                      className="x"
                      aria-label={`Remove ${r.garmentName}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setResults((prev) => prev.filter((x) => x.key !== r.key));
                        if (activeKey === r.key) setActiveKey(null);
                      }}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3 · Garments + 3D */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div className="card">
            <h2>
              <b>3 ·</b> Pick a garment
            </h2>
            <div className="garment-list">
              {GARMENTS.map((g) => (
                <button
                  key={g.id}
                  className={`garment ${selectedId === g.id ? "selected" : ""}`}
                  onClick={() => setSelectedId(g.id)}
                >
                  <img src={g.image} alt={g.name} />
                  <span>
                    <span className="gname">{g.name}</span>
                    <span className="gdetail" style={{ display: "block" }}>{g.detail}</span>
                    <span className="gprice" style={{ display: "block" }}>{g.price}</span>
                  </span>
                </button>
              ))}
              {customGarment ? (
                <button
                  className={`garment ${selectedId === "custom" ? "selected" : ""}`}
                  onClick={() => setSelectedId("custom")}
                >
                  <img src={customGarment.preview} alt={customGarment.name} />
                  <span>
                    <span className="gname">{customGarment.name}</span>
                    <span className="gdetail" style={{ display: "block" }}>Your upload</span>
                  </span>
                </button>
              ) : null}
            </div>
            <div className="upload-row">
              <label className="btn" style={{ flex: 1, textAlign: "center" }}>
                Upload my own garment
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  hidden
                  onChange={(e) => onGarmentUpload(e.target.files?.[0])}
                />
              </label>
            </div>
            <p className="hint">Flat product photos work best. No swimwear, underwear, kids&apos; items or jewellery.</p>
          </div>

          <div className="card">
            <h2>
              <b>4 ·</b> 3D outfit preview
            </h2>
            {selectedGarment ? (
              <AvatarViewer
                outfit={{
                  top: selectedGarment.top,
                  topSecondary: selectedGarment.topSecondary,
                  sleeves: selectedGarment.sleeves,
                  trousers: selectedGarment.trousers,
                  jacket: selectedGarment.jacket,
                }}
              />
            ) : null}
            <p className="avatar-note">
              A turntable mannequin in the {selectedGarment?.name || "selected outfit"} colourway — drag to spin.
              The true fit is the Clothsy try-on photo; the mannequin shows the look in 3D.
            </p>
          </div>
        </div>
      </section>

      <section className="info">
        <div className="card">
          <h3>How it works</h3>
          <ol>
            <li>Your photo and the garment photo are uploaded to the Clothsy API (key stays server-side).</li>
            <li>Clothsy renders you wearing the garment — usually in about 30 seconds.</li>
            <li>Compare up to three outfits with the before/after slider, then spin the 3D preview.</li>
          </ol>
        </div>
        <div className="card">
          <h3>More than a wrapper</h3>
          <p>
            Virtual Fitting Room adds what a raw API call does not: a one-screen flow with no sign-up, a before/after
            comparison, a 3-outfit compare tray, a 3D outfit preview, a consent gate, and privacy blurring for
            bystanders — built for shoppers deciding before they buy.
          </p>
        </div>
        <div className="card">
          <h3>About this demo</h3>
          <p>
            The three demo outfits show real Clothsy try-ons generated on 8 Dec 2026 (try-on IDs in the catalog).
            Live try-on for your own photo unlocks once the Clothsy API key is set in the server environment —
            about 10 credits are reserved for the judges&apos; own try-ons.
          </p>
        </div>
      </section>

      <footer className="footer">
        Virtual Fitting Room · HackTheFashion Global&apos;26 · Try-On Commerce track · Built with the Clothsy AI virtual
        try-on API · All try-on images are AI-generated · Garment photos: catalogue samples for demonstration ·
        Photos are of consenting adults only.
      </footer>
    </main>
  );
}
