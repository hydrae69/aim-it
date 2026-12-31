import { useState } from "react";
import { ArrowLeft, Clock, Repeat, Timer, Play, Dumbbell, Sparkles, Loader2 } from "lucide-react";
import { T, G, CARD, C2, MUTED2, LEVEL_COLOR, BORDER, TEXT, getPlanForLevel, type PlanLevel } from "../constants";
import { ExerciseAnimation } from "../components/ExerciseAnimation";
import { apiJson } from "../lib/api";
import { queryClient } from "../lib/queryClient";

export function PlanDetail({ plan, setScreen, onStart }: any) {
  const initialLevel: PlanLevel =
    plan?.level === "Beginner" || plan?.level === "Advanced" ? plan.level : "Intermediate";
  const [level, setLevel] = useState<PlanLevel>(initialLevel);
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const isCustom = String(plan?.id || "").startsWith("custom-");
  const activePlan = isCustom ? plan : getPlanForLevel(plan, level);
  const [customAnalysis, setCustomAnalysis] = useState<any>(plan?.analysis || null);
  const [analyzing, setAnalyzing] = useState(false);

  const runCustomAnalysis = async () => {
    if (!isCustom || !activePlan?.exercises?.length) return;
    setAnalyzing(true);
    try {
      const data = await apiJson<any>("POST", "/api/ai/analyze-workout", {
        exercises: activePlan.exercises,
        planName: activePlan.name,
      });
      setCustomAnalysis(data);
      if (activePlan.customId) {
        await apiJson("PATCH", `/api/custom-plans/${activePlan.customId}`, { analysis: data });
        queryClient.invalidateQueries({ queryKey: ["/api/custom-plans"] });
      }
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div style={{ padding: "24px 20px" }}>
      <button onClick={() => setScreen("workouts")} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "none", border: "none", color: MUTED2, cursor: "pointer", fontSize: 14, marginBottom: 20, padding: 0, fontWeight: 600 }}>
        <ArrowLeft size={16} /> Back
      </button>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.4px", color: TEXT }}>{activePlan.name}</h2>
          <div style={{ fontSize: 13.5, color: MUTED2, marginBottom: 12 }}>{activePlan.tag}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <span style={{ ...T.tag, display: "inline-flex", alignItems: "center", gap: 5 }}><Clock size={12} /> {activePlan.dur}</span>
            <span style={{ ...T.tag, color: LEVEL_COLOR[activePlan.level] || MUTED2, background: C2 }}>{activePlan.level}</span>
          </div>
        </div>
        <div style={{ width: 52, height: 52, borderRadius: 14, background: "var(--fb-primary-soft)", color: G, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Dumbbell size={24} />
        </div>
      </div>

      {!isCustom && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, background: "var(--fb-card-soft)", padding: 4, borderRadius: 12, border: `1px solid ${BORDER}`, marginBottom: 16 }}>
          {(["Beginner", "Intermediate", "Advanced"] as const).map((lv) => {
            const active = level === lv;
            return (
              <button
                key={lv}
                type="button"
                onClick={() => setLevel(lv)}
                style={{
                  background: active ? "var(--fb-primary)" : "transparent",
                  color: active ? "#fff" : "var(--fb-text-2)",
                  border: "none",
                  borderRadius: 9,
                  padding: "8px 6px",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {lv}
              </button>
            );
          })}
        </div>
      )}

      {isCustom && (
        <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, padding: 14, marginBottom: 14 }}>
          {customAnalysis ? (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 800, color: G, letterSpacing: "0.05em" }}>
                  <Sparkles size={13} /> AI BALANCE SCORE
                </div>
                <div className="fb-num" style={{ fontSize: 15, fontWeight: 800, color: G }}>
                  {customAnalysis.balanceScore}/10
                </div>
              </div>
              {customAnalysis.summary && (
                <div style={{ fontSize: 12.5, color: "var(--fb-text-2)", lineHeight: 1.45, marginBottom: 8 }}>{customAnalysis.summary}</div>
              )}
              {Array.isArray(customAnalysis.muscles) && customAnalysis.muscles.length > 0 && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {customAnalysis.muscles.slice(0, 4).map((m: any) => (
                    <span key={m.name} style={{ background: C2, color: TEXT, fontSize: 11, fontWeight: 700, padding: "4px 9px", borderRadius: 99 }}>
                      {m.name} {m.pct}%
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <div style={{ fontSize: 12.5, color: MUTED2 }}>Want AI to score this workout's muscle balance?</div>
              <button
                type="button"
                disabled={analyzing}
                onClick={runCustomAnalysis}
                style={{ background: G, color: "var(--fb-on-primary)", border: "none", borderRadius: 10, padding: "8px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5, flexShrink: 0, opacity: analyzing ? 0.6 : 1 }}
              >
                {analyzing ? <><Loader2 size={13} className="spin" /> Analyzing…</> : <><Sparkles size={13} /> Analyze</>}
              </button>
            </div>
          )}
        </div>
      )}

      <div style={{ height: 1, background: BORDER, marginBottom: 16 }} />
      {activePlan.exercises.map((ex: any, i: number) => (
        <div key={i} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, padding: "14px 16px", marginBottom: 10, boxShadow: "var(--fb-shadow-sm)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 15, flex: 1, paddingRight: 10, color: TEXT }}>{ex.name}</div>
            <span style={{ background: "var(--fb-primary-soft)", color: G, borderRadius: 8, padding: "3px 10px", fontSize: 11, fontWeight: 700, flexShrink: 0 }}>{ex.sets} sets</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: ex.tip || openIdx === i ? 8 : 0 }}>
            <div style={{ display: "flex", gap: 14 }}>
              <span style={{ fontSize: 12, color: MUTED2, display: "inline-flex", alignItems: "center", gap: 4 }}><Repeat size={12} /> {ex.reps}</span>
              <span style={{ fontSize: 12, color: MUTED2, display: "inline-flex", alignItems: "center", gap: 4 }}><Timer size={12} /> {ex.rest}s rest</span>
            </div>
            <button
              type="button"
              onClick={() => setOpenIdx(openIdx === i ? null : i)}
              style={{ background: "none", border: "none", color: G, fontSize: 11.5, fontWeight: 700, cursor: "pointer", padding: 0 }}
            >
              {openIdx === i ? "Hide form" : "Form demo"}
            </button>
          </div>
          {openIdx === i && (
            <div style={{ marginBottom: ex.tip ? 8 : 0 }}>
              <ExerciseAnimation name={ex.name} height={68} />
            </div>
          )}
          {ex.tip && (
            <div style={{ background: C2, borderRadius: 10, padding: "8px 12px", fontSize: 12, color: "var(--fb-text-2)", lineHeight: 1.5 }}>{ex.tip}</div>
          )}
        </div>
      ))}
      <button data-testid="button-start-plan" style={{ ...T.btn, marginTop: 8, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }} onClick={() => onStart(activePlan)}>
        <Play size={16} fill="currentColor" /> Start {level} Workout
      </button>
    </div>
  );
}
