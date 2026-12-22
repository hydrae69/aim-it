import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Footprints, Play, Pause, Watch, Smartphone, ChevronDown, ChevronUp, Flame, MapPin } from "lucide-react";
import { T, G, CARD, C2, MUTED, MUTED2, BLUE, today, clamp } from "../constants";
import { apiJson } from "../lib/api";
import { isNativeApp, getNativePlatform, syncNativeStepsToday } from "../lib/nativeHealth";

// Simple peak-detection accelerometer step counter.
function useStepCounter() {
  const [running, setRunning] = useState(false);
  const [sessionSteps, setSessionSteps] = useState(0);
  const [permState, setPermState] = useState<"unknown" | "granted" | "denied" | "unsupported">("unknown");

  const stateRef = useRef({
    lastPeakTs: 0,
    smoothMag: 0,
    rising: false,
    peakValue: 0,
    handler: null as ((e: DeviceMotionEvent) => void) | null,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("DeviceMotionEvent" in window)) {
      setPermState("unsupported");
    }
  }, []);

  const start = async () => {
    if (typeof window === "undefined" || !("DeviceMotionEvent" in window)) {
      setPermState("unsupported");
      return;
    }
    const DM: any = (window as any).DeviceMotionEvent;
    if (typeof DM.requestPermission === "function") {
      try {
        const r = await DM.requestPermission();
        if (r !== "granted") { setPermState("denied"); return; }
      } catch { setPermState("denied"); return; }
    }
    setPermState("granted");

    const THRESHOLD = 1.2;
    const MIN_INTERVAL_MS = 280;

    const handler = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity || e.acceleration;
      if (!a || a.x == null) return;
      const x = a.x || 0, y = a.y || 0, z = a.z || 0;
      const mag = Math.sqrt(x * x + y * y + z * z);
      const s = stateRef.current;
      s.smoothMag = s.smoothMag === 0 ? mag : s.smoothMag * 0.9 + mag * 0.1;
      const hp = mag - s.smoothMag;

      const now = Date.now();
      if (hp > THRESHOLD && !s.rising) {
        s.rising = true;
        s.peakValue = hp;
      } else if (s.rising) {
        if (hp > s.peakValue) s.peakValue = hp;
        if (hp < s.peakValue * 0.5) {
          if (now - s.lastPeakTs > MIN_INTERVAL_MS && s.peakValue > THRESHOLD) {
            s.lastPeakTs = now;
            setSessionSteps((c) => c + 1);
          }
          s.rising = false;
          s.peakValue = 0;
        }
      }
    };
    stateRef.current.handler = handler;
    window.addEventListener("devicemotion", handler);
    setRunning(true);
  };

  const stop = () => {
    const h = stateRef.current.handler;
    if (h) window.removeEventListener("devicemotion", h);
    stateRef.current.handler = null;
    setRunning(false);
  };

  const reset = () => setSessionSteps(0);
  useEffect(() => () => stop(), []);

  return { running, sessionSteps, start, stop, reset, permState };
}

/**
 * Parse Apple Health export.xml or Google Fit / Samsung / Garmin CSV into daily step totals.
 */
function parseStepExportText(text: string): { date: string; steps: number }[] {
  const byDate = new Map<string, number>();

  // 1. Apple Health export.xml: <Record type="HKQuantityTypeIdentifierStepCount" ... startDate="2026-12-20 ..." value="432">
  if (text.includes("HKQuantityTypeIdentifierStepCount")) {
    const re = /HKQuantityTypeIdentifierStepCount[^>]*startDate="(\d{4}-\d{2}-\d{2})[^"]*"[^>]*value="(\d+(?:\.\d+)?)"/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const date = m[1];
      const val = Math.round(Number(m[2]) || 0);
      if (val > 0) byDate.set(date, (byDate.get(date) || 0) + val);
    }
  } else {
    // 2. CSV (Google Fit Daily activity metrics, Samsung Health, Zepp, Garmin)
    const lines = text.split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      const dateMatch = line.match(/(\d{4}-\d{2}-\d{2})/);
      if (!dateMatch) continue;
      const date = dateMatch[1];
      const cols = line.split(",").map((c) => c.replace(/"/g, "").trim());
      // Find a plausible integer step count column (100..150000)
      for (const c of cols) {
        if (/^\d{2,6}$/.test(c)) {
          const val = Number(c);
          if (val >= 50 && val <= 150000) {
            byDate.set(date, Math.max(byDate.get(date) || 0, val));
            break;
          }
        }
      }
    }
  }

  return Array.from(byDate.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 90)
    .map(([date, steps]) => ({ date, steps }));
}

export function Steps({ setScreen, todaySteps, stepGoal, refreshSteps }: any) {
  const counter = useStepCounter();
  const [committed, setCommitted] = useState(false);
  const [manualVal, setManualVal] = useState<string>("");
  const [savingManual, setSavingManual] = useState(false);
  const [showConnect, setShowConnect] = useState(false);
  const [nativeSyncing, setNativeSyncing] = useState(false);
  const [nativeMsg, setNativeMsg] = useState<string | null>(null);
  const nativeMode = isNativeApp();
  const nativePlatform = getNativePlatform();

  const handleNativeSync = async () => {
    setNativeSyncing(true);
    setNativeMsg(null);
    try {
      const res = await syncNativeStepsToday(true);
      if (res.ok) {
        setNativeMsg(`Synced ${(res.steps || 0).toLocaleString()} steps from ${nativePlatform === "ios" ? "Apple Health" : "Health Connect"}!`);
        refreshSteps?.();
      } else {
        setNativeMsg(res.reason || "Could not sync health data");
      }
    } finally {
      setNativeSyncing(false);
    }
  };

  const target = stepGoal || 8000;
  const totalToday = todaySteps + (committed ? 0 : counter.sessionSteps);
  const pct = clamp(totalToday, target);
  const circ = (pct / 100) * 314;
  const kmWalked = (totalToday * 0.00076).toFixed(2);
  const kcalBurned = Math.round(totalToday * 0.04);

  const commitSession = async () => {
    if (counter.sessionSteps <= 0) return;
    const next = todaySteps + counter.sessionSteps;
    await apiJson("POST", "/api/steps", { date: today(), steps: next });
    counter.stop();
    counter.reset();
    setCommitted(true);
    refreshSteps?.();
    setTimeout(() => setCommitted(false), 800);
  };

  const submitManual = async (overrideTotal?: number) => {
    const n = overrideTotal !== undefined ? overrideTotal : parseInt(manualVal, 10);
    if (!Number.isFinite(n) || n < 0) return;
    setSavingManual(true);
    try {
      await apiJson("POST", "/api/steps", { date: today(), steps: n });
      if (overrideTotal === undefined) setManualVal("");
      refreshSteps?.();
    } finally { setSavingManual(false); }
  };

  return (
    <div style={{ padding: "20px 20px 28px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <button onClick={() => setScreen?.("progress")} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "none", border: "none", color: MUTED2, cursor: "pointer", fontSize: 14, padding: 0, fontWeight: 600 }}>
          <ArrowLeft size={16} /> Back
        </button>
        <div style={{ width: 38, height: 38, borderRadius: 12, background: "var(--fb-primary-soft)", color: G, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Footprints size={18} />
        </div>
      </div>

      <div style={{ marginBottom: 14 }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 2px", letterSpacing: "-0.3px", color: "var(--fb-text)" }}>Steps & Devices</h2>
        <p style={{ color: MUTED2, fontSize: 13, margin: 0 }}>Phone sensor, smartwatch sync, Apple Health & Google Fit</p>
      </div>

      {/* Main ring */}
      <div style={{ background: CARD, border: "1px solid var(--fb-border)", borderRadius: 20, padding: 22, marginBottom: 12, textAlign: "center", boxShadow: "var(--fb-shadow)" }}>
        <div style={{ position: "relative", width: 184, height: 184, margin: "0 auto 14px" }}>
          <svg width="184" height="184" style={{ transform: "rotate(-90deg)" }}>
            <circle cx="92" cy="92" r="78" fill="none" stroke={C2} strokeWidth="13" />
            <circle cx="92" cy="92" r="78" fill="none" stroke={G} strokeWidth="13" strokeDasharray={`${(circ / 314) * 490} 490`} strokeLinecap="round" style={{ transition: "stroke-dasharray 0.4s" }} />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div className="fb-num" data-testid="text-step-count" style={{ fontSize: 36, fontWeight: 800, color: G, lineHeight: 1 }}>{totalToday.toLocaleString()}</div>
            <div style={{ fontSize: 12, color: MUTED2, marginTop: 4 }}>of {target.toLocaleString()} goal</div>
          </div>
        </div>
        <div style={{ fontSize: 13, color: pct >= 100 ? G : MUTED2, fontWeight: 700, marginBottom: 12 }}>
          {pct >= 100 ? "Goal smashed! Great consistency." : `${Math.max(0, Math.round(target - totalToday)).toLocaleString()} steps to go`}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <div style={{ background: C2, borderRadius: 12, padding: "9px 10px", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
            <MapPin size={14} color={BLUE} />
            <span className="fb-num" style={{ fontSize: 13, fontWeight: 800, color: "var(--fb-text)" }}>{kmWalked} km</span>
          </div>
          <div style={{ background: C2, borderRadius: 12, padding: "9px 10px", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
            <Flame size={14} color="var(--fb-secondary)" />
            <span className="fb-num" style={{ fontSize: 13, fontWeight: 800, color: "var(--fb-text)" }}>~{kcalBurned} kcal</span>
          </div>
        </div>
      </div>

      {/* Live counter */}
      <div style={{ ...T.card, padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: "var(--fb-primary-soft)", color: G, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Smartphone size={16} />
            </div>
            <div>
              <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em" }}>LIVE PHONE PEDOMETER</div>
              <div style={{ fontSize: 12, color: MUTED2 }}>Uses phone motion sensor</div>
            </div>
          </div>
          <span style={{ fontSize: 11, fontWeight: 800, color: counter.running ? G : MUTED }}>{counter.running ? "ACTIVE" : "READY"}</span>
        </div>

        {counter.permState === "unsupported" && (
          <div style={{ background: C2, color: "var(--fb-warn)", borderRadius: 10, padding: "10px 12px", fontSize: 12, marginBottom: 10 }}>
            Motion sensor not available on this device/browser.
          </div>
        )}
        {counter.permState === "denied" && (
          <div style={{ background: C2, color: "var(--fb-danger)", borderRadius: 10, padding: "10px 12px", fontSize: 12, marginBottom: 10 }}>
            Motion permission denied. Enable Motion & Orientation access in browser settings.
          </div>
        )}

        <div style={{ background: C2, borderRadius: 12, padding: 12, marginBottom: 12, textAlign: "center" }}>
          <div className="fb-num" style={{ fontSize: 30, fontWeight: 800, color: counter.running ? G : MUTED2, lineHeight: 1 }} data-testid="text-session-steps">{counter.sessionSteps}</div>
          <div style={{ fontSize: 10.5, color: MUTED2, fontWeight: 700, marginTop: 4 }}>STEPS THIS SESSION</div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: counter.running ? "1fr 1fr" : "1fr", gap: 8 }}>
          {!counter.running ? (
            <button data-testid="button-start-counter" onClick={counter.start} style={{ ...T.btn, padding: "12px 18px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }} disabled={counter.permState === "unsupported"}>
              <Play size={15} fill="currentColor" /> {counter.permState === "unsupported" ? "Sensor unavailable" : "Start Counting"}
            </button>
          ) : (
            <>
              <button data-testid="button-stop-counter" onClick={() => counter.stop()} style={{ ...T.ghost, padding: "11px 14px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Pause size={14} /> Pause</button>
              <button data-testid="button-commit-counter" onClick={commitSession} style={{ ...T.btn, padding: "12px 14px" }}>Save +{counter.sessionSteps}</button>
            </>
          )}
        </div>
      </div>

      {/* Quick Smartwatch / Manual Entry */}
      <div style={{ ...T.card, padding: 18 }}>
        <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em", marginBottom: 10 }}>QUICK WATCH / MANUAL SYNC</div>
        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <input data-testid="input-manual-steps" style={{ ...T.input, flex: 1 }} placeholder="Total steps on watch (e.g. 8500)" type="number" value={manualVal} onChange={(e) => setManualVal(e.target.value)} />
          <button data-testid="button-save-manual" onClick={() => submitManual()} style={{ background: G, color: "#fff", border: "none", borderRadius: 12, padding: "0 18px", fontWeight: 700, cursor: "pointer", opacity: savingManual ? 0.6 : 1 }} disabled={savingManual}>{savingManual ? "..." : "Save"}</button>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[1000, 2500, 5000].map((inc) => (
            <button
              key={inc}
              type="button"
              onClick={() => submitManual(todaySteps + inc)}
              style={{ background: C2, color: "var(--fb-text-2)", border: "1px solid var(--fb-border)", borderRadius: 99, padding: "5px 11px", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
            >
              +{inc.toLocaleString()} steps
            </button>
          ))}
        </div>
      </div>

      {/* Connect Apple Health / Google Fit / Health Connect / Smartwatches */}
      <div style={{ ...T.card, padding: 18 }}>
        <button data-testid="button-connect-device" onClick={() => setShowConnect((s) => !s)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", background: "transparent", border: "none", color: "var(--fb-text)", cursor: "pointer", padding: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left" }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: "var(--fb-secondary-soft)", color: "var(--fb-secondary)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Watch size={16} />
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 1 }}>Sync Apple Health, Google Fit & Watches</div>
              <div style={{ fontSize: 11.5, color: MUTED2 }}>iOS Shortcuts · Health Connect · CSV / XML Import</div>
            </div>
          </div>
          {showConnect ? <ChevronUp size={18} color={MUTED2} /> : <ChevronDown size={18} color={MUTED2} />}
        </button>

        {showConnect && (
          <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            {nativeMode ? (
              <div style={{ background: "var(--fb-primary-soft)", border: "1px solid var(--fb-primary)", borderRadius: 14, padding: 14 }}>
                <div style={{ fontWeight: 800, fontSize: 13.5, color: "var(--fb-text)", marginBottom: 4 }}>
                  {nativePlatform === "ios" ? "Apple Health & Apple Watch" : "Google Health Connect"}
                </div>
                <div style={{ fontSize: 12, color: MUTED2, lineHeight: 1.45, marginBottom: 10 }}>
                  Automatically syncs your daily steps whenever you open FitBharat.
                </div>
                <button
                  type="button"
                  disabled={nativeSyncing}
                  onClick={handleNativeSync}
                  style={{ ...T.btn, padding: "10px 14px", fontSize: 12.5, opacity: nativeSyncing ? 0.6 : 1 }}
                >
                  {nativeSyncing ? "Syncing…" : `Sync ${nativePlatform === "ios" ? "Apple Health" : "Health Connect"} Now`}
                </button>
                {nativeMsg && <div style={{ fontSize: 12, fontWeight: 700, color: G, marginTop: 8 }}>{nativeMsg}</div>}
              </div>
            ) : (
              <>
                <div style={{ background: C2, borderRadius: 12, padding: 12 }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5, color: "var(--fb-text)", marginBottom: 3 }}>Apple Health & Apple Watch</div>
                  <div style={{ fontSize: 12, color: MUTED2, lineHeight: 1.45 }}>Automatic background sync is enabled in the FitBharat iOS app. On the web, use the live phone pedometer or enter your watch steps above.</div>
                </div>
                <div style={{ background: C2, borderRadius: 12, padding: 12 }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5, color: "var(--fb-text)", marginBottom: 3 }}>Google Fit, Health Connect & Smartwatches</div>
                  <div style={{ fontSize: 12, color: MUTED2, lineHeight: 1.45 }}>Automatic sync with Samsung, Noise, boAt, Garmin & Google Fit is built into the FitBharat Android app.</div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
