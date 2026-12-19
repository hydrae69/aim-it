import { useEffect, useRef, useState } from "react";
import { T, G, CARD, C2, MUTED, MUTED2, BLUE, ORANGE, today, clamp } from "../constants";
import { apiJson } from "../lib/api";

// Simple peak-detection accelerometer step counter.
// We compute magnitude of acceleration, low-pass + high-pass, detect peaks above threshold separated by min interval.
function useStepCounter() {
  const [running, setRunning] = useState(false);
  const [sessionSteps, setSessionSteps] = useState(0);
  const [permState, setPermState] = useState<"unknown" | "granted" | "denied" | "unsupported">("unknown");
  const [lastMag, setLastMag] = useState(0);

  const stateRef = useRef({
    lastPeakTs: 0,
    smoothMag: 0,
    lastMag: 0,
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

    const THRESHOLD = 1.2; // m/s^2 above gravity-removed baseline
    const MIN_INTERVAL_MS = 280; // ~210 steps/min max

    const handler = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity || e.acceleration;
      if (!a || a.x == null) return;
      const x = a.x || 0, y = a.y || 0, z = a.z || 0;
      const mag = Math.sqrt(x * x + y * y + z * z);
      const s = stateRef.current;
      // Low-pass smoothing to estimate gravity baseline
      s.smoothMag = s.smoothMag === 0 ? mag : s.smoothMag * 0.9 + mag * 0.1;
      const hp = mag - s.smoothMag; // high-passed
      setLastMag(hp);

      const now = Date.now();
      if (hp > THRESHOLD && !s.rising) {
        s.rising = true;
        s.peakValue = hp;
      } else if (s.rising) {
        if (hp > s.peakValue) s.peakValue = hp;
        if (hp < s.peakValue * 0.5) {
          // peak ended
          if (now - s.lastPeakTs > MIN_INTERVAL_MS && s.peakValue > THRESHOLD) {
            s.lastPeakTs = now;
            setSessionSteps((c) => c + 1);
          }
          s.rising = false;
          s.peakValue = 0;
        }
      }
      s.lastMag = hp;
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

  useEffect(() => () => stop(), []); // cleanup on unmount

  return { running, sessionSteps, start, stop, reset, permState, lastMag };
}

export function Steps({ setScreen, todaySteps, stepGoal, refreshSteps }: any) {
  const counter = useStepCounter();
  const [committed, setCommitted] = useState(false);
  const [manualVal, setManualVal] = useState<string>("");
  const [savingManual, setSavingManual] = useState(false);
  const [showConnect, setShowConnect] = useState(false);

  const target = stepGoal || 10000;
  const totalToday = todaySteps + (committed ? 0 : counter.sessionSteps);
  const pct = clamp(totalToday, target);
  const circ = (pct / 100) * 314;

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

  const submitManual = async () => {
    const n = parseInt(manualVal, 10);
    if (!Number.isFinite(n) || n < 0) return;
    setSavingManual(true);
    try {
      await apiJson("POST", "/api/steps", { date: today(), steps: n });
      setManualVal("");
      refreshSteps?.();
    } finally { setSavingManual(false); }
  };

  return (
    <div style={{ padding: "24px 20px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <button onClick={() => setScreen?.("progress")} style={{ background: "none", border: "none", color: MUTED2, cursor: "pointer", fontSize: 14, padding: 0, fontWeight: 600 }}>← Back</button>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 2px", letterSpacing: "-0.3px" }}>Steps</h2>
          <p style={{ color: MUTED2, fontSize: 13, margin: 0 }}>Walk more. Live longer.</p>
        </div>
        <span style={{ fontSize: 24 }}>👣</span>
      </div>

      {/* Main ring */}
      <div style={{ background: "linear-gradient(135deg,#0A1820,#070F14)", border: "1px solid #1A3040", borderRadius: 20, padding: 24, marginBottom: 12, textAlign: "center" }}>
        <div style={{ position: "relative", width: 200, height: 200, margin: "0 auto 14px" }}>
          <svg width="200" height="200" style={{ transform: "rotate(-90deg)" }}>
            <circle cx="100" cy="100" r="86" fill="none" stroke={C2} strokeWidth="14" />
            <circle cx="100" cy="100" r="86" fill="none" stroke={BLUE} strokeWidth="14" strokeDasharray={`${(circ / 314) * 540} 540`} strokeLinecap="round" style={{ transition: "stroke-dasharray 0.4s" }} />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div data-testid="text-step-count" style={{ fontSize: 40, fontWeight: 800, color: BLUE, lineHeight: 1 }}>{totalToday.toLocaleString()}</div>
            <div style={{ fontSize: 12, color: MUTED2, marginTop: 4 }}>of {target.toLocaleString()}</div>
          </div>
        </div>
        <div style={{ fontSize: 13, color: pct >= 100 ? G : MUTED2, fontWeight: 700 }}>
          {pct >= 100 ? "🏆 Goal smashed! Shabash!" : `${Math.round(target - totalToday)} steps to go`}
        </div>
      </div>

      {/* Live counter */}
      <div style={{ ...T.card, padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em", marginBottom: 4 }}>LIVE COUNTER</div>
            <div style={{ fontSize: 12, color: MUTED2 }}>Uses phone motion sensor</div>
          </div>
          <div style={{ fontSize: 28, opacity: counter.running ? 1 : 0.4 }}>{counter.running ? "🟢" : "⚫"}</div>
        </div>

        {counter.permState === "unsupported" && (
          <div style={{ background: "#1F1408", border: "1px solid #3A2410", color: "#F59E0B", borderRadius: 10, padding: "10px 12px", fontSize: 12, marginBottom: 10 }}>
            Motion sensor not available on this device.
          </div>
        )}
        {counter.permState === "denied" && (
          <div style={{ background: "#2A1010", border: "1px solid #4A1515", color: "#F87171", borderRadius: 10, padding: "10px 12px", fontSize: 12, marginBottom: 10 }}>
            Motion permission denied. Enable in your browser settings.
          </div>
        )}

        <div style={{ background: C2, borderRadius: 12, padding: 14, marginBottom: 12, textAlign: "center" }}>
          <div style={{ fontSize: 32, fontWeight: 800, color: counter.running ? BLUE : MUTED2, lineHeight: 1 }} data-testid="text-session-steps">{counter.sessionSteps}</div>
          <div style={{ fontSize: 11, color: MUTED2, fontWeight: 600, marginTop: 4 }}>STEPS THIS SESSION</div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: counter.running ? "1fr 1fr" : "1fr", gap: 8 }}>
          {!counter.running ? (
            <button data-testid="button-start-counter" onClick={counter.start} style={{ ...T.btn, padding: "12px 18px" }} disabled={counter.permState === "unsupported"}>
              {counter.permState === "unsupported" ? "Sensor unavailable" : "Start counting 🚶"}
            </button>
          ) : (
            <>
              <button data-testid="button-stop-counter" onClick={() => { counter.stop(); }} style={{ ...T.ghost, padding: "11px 14px" }}>Pause</button>
              <button data-testid="button-commit-counter" onClick={commitSession} style={{ ...T.btn, padding: "12px 14px" }}>Save +{counter.sessionSteps}</button>
            </>
          )}
        </div>
        {counter.running && (
          <div style={{ marginTop: 10, fontSize: 11, color: MUTED, textAlign: "center" }}>Put phone in pocket and walk. Tip: holding phone steady won't count.</div>
        )}
      </div>

      {/* Manual entry */}
      <div style={{ ...T.card, padding: 18 }}>
        <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em", marginBottom: 12 }}>MANUAL ENTRY</div>
        <div style={{ display: "flex", gap: 8 }}>
          <input data-testid="input-manual-steps" style={{ ...T.input, flex: 1 }} placeholder="Total steps today (e.g. 8500)" type="number" value={manualVal} onChange={(e) => setManualVal(e.target.value)} />
          <button data-testid="button-save-manual" onClick={submitManual} style={{ background: G, color: "#000", border: "none", borderRadius: 12, padding: "0 18px", fontWeight: 800, cursor: "pointer", opacity: savingManual ? 0.6 : 1 }} disabled={savingManual}>{savingManual ? "..." : "Save"}</button>
        </div>
        <div style={{ fontSize: 11, color: MUTED, marginTop: 8 }}>This sets the total for today, overwriting the current count.</div>
      </div>

      {/* Connect device */}
      <div style={{ ...T.card, padding: 18 }}>
        <button data-testid="button-connect-device" onClick={() => setShowConnect((s) => !s)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 0 }}>
          <div style={{ textAlign: "left" }}>
            <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 2 }}>Connect a device 📱⌚</div>
            <div style={{ fontSize: 12, color: MUTED2 }}>Health Connect · Apple Health · smartwatches</div>
          </div>
          <div style={{ fontSize: 18, color: MUTED2, transform: showConnect ? "rotate(90deg)" : "none", transition: "transform 0.2s" }}>›</div>
        </button>

        {showConnect && (
          <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ background: C2, borderRadius: 12, padding: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <div style={{ fontSize: 22 }}>🤖</div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Google Fit / Health Connect</div>
              </div>
              <div style={{ fontSize: 12, color: MUTED2, lineHeight: 1.5, marginBottom: 10 }}>For seamless Android Health Connect sync we need the native FitBharat Android app — Health Connect APIs don't work in mobile browsers. Coming soon.</div>
              <button onClick={() => alert("Android app launching soon — we'll notify you 🙏")} style={{ ...T.ghost, padding: "9px 14px", fontSize: 12 }}>Notify me — Android app</button>
            </div>
            <div style={{ background: C2, borderRadius: 12, padding: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <div style={{ fontSize: 22 }}>🍎</div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Apple Health</div>
              </div>
              <div style={{ fontSize: 12, color: MUTED2, lineHeight: 1.5, marginBottom: 10 }}>Apple Health needs an iOS app to bridge HealthKit data. Coming soon — for now use the live counter or manual entry.</div>
              <button onClick={() => alert("iOS app launching soon — we'll notify you 🙏")} style={{ ...T.ghost, padding: "9px 14px", fontSize: 12 }}>Notify me — iOS app</button>
            </div>
            <div style={{ background: C2, borderRadius: 12, padding: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <div style={{ fontSize: 22 }}>⌚</div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Smartwatches</div>
              </div>
              <div style={{ fontSize: 12, color: MUTED2, lineHeight: 1.5 }}>Watches sync through Health Connect (Android) or Apple Health (iOS). Same as above — needs the native app.</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
