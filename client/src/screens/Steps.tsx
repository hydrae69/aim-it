import { useState } from "react";
import { ArrowLeft, Footprints, Watch, ChevronDown, ChevronUp, Flame, MapPin } from "lucide-react";
import { T, G, CARD, C2, MUTED2, BLUE, today, clamp } from "../constants";
import { apiJson } from "../lib/api";
import { isNativeApp, getNativePlatform, syncNativeStepsToday } from "../lib/nativeHealth";

export function Steps({ setScreen, todaySteps, stepGoal, refreshSteps }: any) {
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
  const totalToday = todaySteps || 0;
  const pct = clamp(totalToday, target);
  const circ = (pct / 100) * 314;
  const kmWalked = (totalToday * 0.00076).toFixed(2);
  const kcalBurned = Math.round(totalToday * 0.04);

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
        <p style={{ color: MUTED2, fontSize: 13, margin: 0 }}>Daily step goal, watch sync, Apple Health & Google Fit</p>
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

      {/* Quick Smartwatch / Manual Entry */}
      <div style={{ ...T.card, padding: 18 }}>
        <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em", marginBottom: 10 }}>QUICK WATCH / MANUAL SYNC</div>
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <input data-testid="input-manual-steps" style={{ ...T.input, flex: 1 }} placeholder="Total steps on watch (e.g. 8500)" type="number" value={manualVal} onChange={(e) => setManualVal(e.target.value)} />
          <button data-testid="button-save-manual" onClick={() => submitManual()} style={{ background: G, color: "var(--fb-on-primary)", border: "none", borderRadius: 12, padding: "0 18px", fontWeight: 700, cursor: "pointer", opacity: savingManual ? 0.6 : 1 }} disabled={savingManual}>{savingManual ? "..." : "Save"}</button>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[1000, 2500, 5000].map((inc) => (
            <button
              key={inc}
              type="button"
              onClick={() => submitManual(totalToday + inc)}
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
              <div style={{ fontSize: 11.5, color: MUTED2 }}>Apple Health · Google Fit · Smartwatches</div>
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
                  <div style={{ fontSize: 12, color: MUTED2, lineHeight: 1.45 }}>Automatic background sync is enabled in the FitBharat iOS app. On the web, enter your watch or Health app steps above.</div>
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
