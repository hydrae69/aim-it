import { ArrowLeft, Clock, Repeat, Timer, Play, Dumbbell } from "lucide-react";
import { T, G, CARD, C2, MUTED2, LEVEL_COLOR, BORDER, TEXT } from "../constants";

export function PlanDetail({ plan, setScreen, onStart }: any) {
  return (
    <div style={{ padding: "24px 20px" }}>
      <button onClick={() => setScreen("workouts")} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "none", border: "none", color: MUTED2, cursor: "pointer", fontSize: 14, marginBottom: 20, padding: 0, fontWeight: 600 }}>
        <ArrowLeft size={16} /> Back
      </button>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.4px", color: TEXT }}>{plan.name}</h2>
          <div style={{ fontSize: 13.5, color: MUTED2, marginBottom: 12 }}>{plan.tag}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <span style={{ ...T.tag, display: "inline-flex", alignItems: "center", gap: 5 }}><Clock size={12} /> {plan.dur}</span>
            <span style={{ ...T.tag, color: LEVEL_COLOR[plan.level] || MUTED2, background: C2 }}>{plan.level}</span>
          </div>
        </div>
        <div style={{ width: 52, height: 52, borderRadius: 14, background: "var(--fb-primary-soft)", color: G, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Dumbbell size={24} />
        </div>
      </div>
      <div style={{ height: 1, background: BORDER, marginBottom: 16 }} />
      {plan.exercises.map((ex: any, i: number) => (
        <div key={i} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, padding: "14px 16px", marginBottom: 10, boxShadow: "var(--fb-shadow-sm)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 15, flex: 1, paddingRight: 10, color: TEXT }}>{ex.name}</div>
            <span style={{ background: "var(--fb-primary-soft)", color: G, borderRadius: 8, padding: "3px 10px", fontSize: 11, fontWeight: 700, flexShrink: 0 }}>{ex.sets} sets</span>
          </div>
          <div style={{ display: "flex", gap: 14, marginBottom: ex.tip ? 8 : 0 }}>
            <span style={{ fontSize: 12, color: MUTED2, display: "inline-flex", alignItems: "center", gap: 4 }}><Repeat size={12} /> {ex.reps}</span>
            <span style={{ fontSize: 12, color: MUTED2, display: "inline-flex", alignItems: "center", gap: 4 }}><Timer size={12} /> {ex.rest}s rest</span>
          </div>
          {ex.tip && (
            <div style={{ background: C2, borderRadius: 10, padding: "8px 12px", fontSize: 12, color: "var(--fb-text-2)", lineHeight: 1.5 }}>{ex.tip}</div>
          )}
        </div>
      ))}
      <button data-testid="button-start-plan" style={{ ...T.btn, marginTop: 8, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }} onClick={onStart}>
        <Play size={16} fill="currentColor" /> Start Workout
      </button>
    </div>
  );
}
