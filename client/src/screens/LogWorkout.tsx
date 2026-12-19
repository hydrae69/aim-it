import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Trophy, Check } from "lucide-react";
import { T, G, BG, CARD, C2, MUTED, MUTED2, BORDER, TEXT } from "../constants";
import { apiJson } from "../lib/api";
import { queryClient } from "../lib/queryClient";
import { ExerciseAnimation } from "../components/ExerciseAnimation";

export function LogWorkout({ plan, setScreen, onComplete }: any) {
  const [exIdx, setExIdx] = useState(0);
  const [setsDone, setSetsDone] = useState(0);
  const [resting, setResting] = useState(false);
  const [restTime, setRestTime] = useState(0);
  const [done, setDone] = useState(false);
  const [weightKg, setWeightKg] = useState("");
  const [repsDone, setRepsDone] = useState("");
  const [prBanner, setPrBanner] = useState<string | null>(null);
  const [prsHit, setPrsHit] = useState<string[]>([]);
  const timerRef = useRef<any>(null);

  const { data: prs = {} } = useQuery<Record<string, { weightKg: number; reps: number; date: string }>>({
    queryKey: ["/api/workout-prs"],
  });

  const ex = plan.exercises[exIdx];
  const currentPR = prs[String(ex?.name || "").toLowerCase()];
  const progress = ((exIdx * ex.sets + setsDone) / (plan.exercises.length * ex.sets)) * 100;

  useEffect(() => {
    // Pre-fill reps from target if numeric, or keep blank
    const m = String(ex?.reps || "").match(/\d+/);
    setRepsDone(m ? m[0] : "10");
    setWeightKg(currentPR?.weightKg ? String(currentPR.weightKg) : "");
  }, [exIdx, ex?.name]);

  const finishSet = async () => {
    const w = parseFloat(weightKg) || 0;
    const r = parseInt(repsDone, 10) || 0;
    if (w > 0 || r > 0) {
      try {
        const res = await apiJson<any>("POST", "/api/workout-sets", {
          exerciseName: ex.name,
          setNumber: setsDone + 1,
          weightKg: w,
          reps: r,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/workout-prs"] });
        if (res?.isNewPR) {
          const msg = `${ex.name}: ${w > 0 ? `${w}kg × ` : ""}${r} reps`;
          setPrBanner(msg);
          setPrsHit((prev) => (prev.includes(msg) ? prev : [...prev, msg]));
        } else {
          setPrBanner(null);
        }
      } catch {}
    }

    const ns = setsDone + 1;
    if (ns >= ex.sets) {
      if (exIdx + 1 >= plan.exercises.length) { setDone(true); onComplete(plan); return; }
      setSetsDone(0); setExIdx((i) => i + 1);
    } else { setSetsDone(ns); }
    setResting(true); setRestTime(ex.rest);
    timerRef.current = setInterval(() => {
      setRestTime((t) => { if (t <= 1) { clearInterval(timerRef.current); setResting(false); return 0; } return t - 1; });
    }, 1000);
  };
  useEffect(() => () => clearInterval(timerRef.current), []);

  if (done) return (
    <div style={{ background: BG, minHeight: "80vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, textAlign: "center" }}>
      <div style={{ width: 72, height: 72, background: G, color: "#fff", borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}>
        <Trophy size={34} />
      </div>
      <h2 style={{ fontSize: 26, fontWeight: 800, marginBottom: 8, letterSpacing: "-0.4px", color: TEXT }}>Workout Complete</h2>
      <p style={{ color: MUTED2, marginBottom: 20, lineHeight: 1.6 }}>{plan.name} logged.<br />Consistency builds strength.</p>
      {prsHit.length > 0 && (
        <div style={{ background: "var(--fb-secondary-soft)", border: `1px solid ${BORDER}`, borderRadius: 14, padding: 14, marginBottom: 24, width: "100%", maxWidth: 300, textAlign: "left" }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "var(--fb-secondary)", textTransform: "uppercase", marginBottom: 6 }}>New Personal Records</div>
          {prsHit.map((p, i) => <div key={i} style={{ fontSize: 13, fontWeight: 700, color: TEXT, marginBottom: 2 }}>{p}</div>)}
        </div>
      )}
      <button style={{ ...T.btn, maxWidth: 260, margin: "0 auto" }} onClick={() => setScreen("home")}>Back to Home</button>
    </div>
  );

  return (
    <div style={{ padding: "24px 20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <button onClick={() => setScreen("workouts")} style={{ background: C2, border: `1px solid ${BORDER}`, color: MUTED2, cursor: "pointer", fontSize: 13, padding: "8px 14px", borderRadius: 10, fontWeight: 600 }}>✕ Stop</button>
        <div style={{ fontSize: 13, color: MUTED2, fontWeight: 600 }}>Exercise {exIdx + 1} of {plan.exercises.length}</div>
      </div>
      <div style={{ height: 4, background: C2, borderRadius: 4, marginBottom: 24 }}>
        <div style={{ height: "100%", background: G, borderRadius: 4, width: progress + "%", transition: "width 0.4s" }} />
      </div>

      {prBanner && (
        <div style={{ background: "var(--fb-secondary-soft)", border: "1px solid var(--fb-secondary)", borderRadius: 12, padding: "10px 14px", marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
          <Trophy size={16} color="var(--fb-secondary)" />
          <div style={{ fontSize: 12.5, fontWeight: 700, color: TEXT }}>New PR: {prBanner}</div>
        </div>
      )}

      {resting ? (
        <div style={{ textAlign: "center", padding: "40px 0" }}>
          <div style={{ fontSize: 13, color: MUTED2, marginBottom: 10, fontWeight: 700, letterSpacing: "0.06em" }}>REST TIME</div>
          <div className="fb-num" style={{ fontSize: 76, fontWeight: 800, color: G, lineHeight: 1, marginBottom: 8 }}>{restTime}</div>
          <div style={{ fontSize: 14, color: MUTED2 }}>seconds remaining</div>
          <button style={{ ...T.ghost, width: "auto", padding: "12px 28px", marginTop: 28 }} onClick={() => { clearInterval(timerRef.current); setResting(false); }}>Skip Rest</button>
        </div>
      ) : (
        <div>
          <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 18, padding: 22, marginBottom: 14, textAlign: "center", boxShadow: "var(--fb-shadow-sm)" }}>
            <div style={{ fontSize: 11, color: G, fontWeight: 700, letterSpacing: "0.06em", marginBottom: 8 }}>{plan.name.toUpperCase()}</div>
            <div style={{ fontSize: 26, fontWeight: 800, marginBottom: 4, letterSpacing: "-0.4px", color: TEXT }}>{ex.name}</div>
            <div style={{ fontSize: 14, color: MUTED2, marginBottom: 10 }}>Target: {ex.reps}</div>
            {currentPR && (
              <div style={{ display: "inline-flex", alignItems: "center", gap: 5, background: "var(--fb-primary-soft)", color: G, borderRadius: 999, padding: "4px 12px", fontSize: 11.5, fontWeight: 700, marginBottom: 16 }}>
                <Trophy size={12} /> Best: {currentPR.weightKg > 0 ? `${currentPR.weightKg}kg × ` : ""}{currentPR.reps} reps
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 12 }}>
              {Array.from({ length: ex.sets }).map((_, i) => (
                <div key={i} style={{ width: 34, height: 34, borderRadius: 10, background: i < setsDone ? G : C2, border: i === setsDone ? `2px solid ${G}` : `1px solid ${BORDER}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800, color: i < setsDone ? "#fff" : i === setsDone ? G : MUTED }}>
                  {i < setsDone ? <Check size={15} strokeWidth={3} /> : i + 1}
                </div>
              ))}
            </div>
            <div style={{ fontSize: 12, color: MUTED2, marginBottom: 14 }}>Set {setsDone + 1} of {ex.sets}</div>

            <div style={{ marginBottom: 14, textAlign: "left" }}>
              <ExerciseAnimation name={ex.name} height={66} />
            </div>

            {/* Progressive overload weight + reps inputs */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, textAlign: "left" }}>
              <div>
                <label style={T.label}>Weight (kg)</label>
                <input
                  type="number"
                  placeholder="0 (bodyweight)"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  style={{ ...T.input, padding: "10px 12px", fontSize: 14 }}
                />
              </div>
              <div>
                <label style={T.label}>Reps done</label>
                <input
                  type="number"
                  placeholder="10"
                  value={repsDone}
                  onChange={(e) => setRepsDone(e.target.value)}
                  style={{ ...T.input, padding: "10px 12px", fontSize: 14 }}
                />
              </div>
            </div>
          </div>

          {ex.tip && (
            <div style={{ background: C2, border: `1px solid ${BORDER}`, borderRadius: 14, padding: "12px 16px", marginBottom: 16 }}>
              <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, marginBottom: 4 }}>FORM TIP</div>
              <div style={{ fontSize: 13, color: "var(--fb-text-2)", lineHeight: 1.5 }}>{ex.tip}</div>
            </div>
          )}
          <button data-testid="button-finish-set" style={T.btn} onClick={finishSet}>Done — Set {setsDone + 1} / {ex.sets}</button>
        </div>
      )}
    </div>
  );
}
