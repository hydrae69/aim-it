import { useState } from "react";
import { T } from "../constants";

interface GoalTimelineFieldsProps {
  currentWeight: number;
  goal: string;
  targetWeight: string | number;
  targetWeeks: number;
  onTargetWeightChange: (val: string) => void;
  onTargetWeeksChange: (weeks: number) => void;
}

/**
 * Shared target-weight + custom weeks/months timeline selector used in Onboarding, Dashboard, and Profile.
 */
export function GoalTimelineFields({
  currentWeight,
  goal,
  targetWeight,
  targetWeeks,
  onTargetWeightChange,
  onTargetWeeksChange,
}: GoalTimelineFieldsProps) {
  const [unit, setUnit] = useState<"weeks" | "months">(targetWeeks >= 8 && targetWeeks % 4 === 0 ? "months" : "weeks");
  const w = Number(currentWeight) || 70;
  const placeholderWeight =
    goal === "lose" ? String(Math.max(40, w - 5)) : goal === "gain" ? String(w + 4) : String(w);

  const displayDuration = unit === "months" ? Math.max(1, Math.round((targetWeeks || 12) / 4)) : Math.max(1, targetWeeks || 12);

  const handleDurationChange = (raw: string) => {
    const n = Math.max(1, Math.min(unit === "months" ? 12 : 52, Math.round(Number(raw) || 1)));
    onTargetWeeksChange(unit === "months" ? n * 4 : n);
  };

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div>
          <label style={T.label}>Target Weight (kg)</label>
          <input
            type="number"
            step="0.5"
            style={T.input}
            placeholder={placeholderWeight}
            value={targetWeight ?? ""}
            onChange={(e) => onTargetWeightChange(e.target.value)}
          />
        </div>
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <label style={{ ...T.label, marginBottom: 0 }}>Duration</label>
            <div style={{ display: "inline-flex", background: "var(--fb-card-soft)", borderRadius: 8, padding: 2, border: "1px solid var(--fb-border)" }}>
              {(["weeks", "months"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  style={{
                    border: "none",
                    borderRadius: 6,
                    padding: "2px 7px",
                    fontSize: 10,
                    fontWeight: 700,
                    cursor: "pointer",
                    background: unit === u ? "var(--fb-primary)" : "transparent",
                    color: unit === u ? "var(--fb-on-primary)" : "var(--fb-muted)",
                  }}
                >
                  {u === "weeks" ? "Wks" : "Mos"}
                </button>
              ))}
            </div>
          </div>
          <input
            type="number"
            min={1}
            max={unit === "months" ? 12 : 52}
            style={T.input}
            value={displayDuration}
            onChange={(e) => handleDurationChange(e.target.value)}
          />
        </div>
      </div>

      <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
        {[
          { label: "4 wks", weeks: 4 },
          { label: "8 wks", weeks: 8 },
          { label: "3 mos", weeks: 12 },
          { label: "4 mos", weeks: 16 },
          { label: "6 mos", weeks: 24 },
        ].map((p) => {
          const active = targetWeeks === p.weeks;
          return (
            <button
              key={p.weeks}
              type="button"
              onClick={() => {
                setUnit(p.weeks >= 12 ? "months" : "weeks");
                onTargetWeeksChange(p.weeks);
              }}
              style={{
                border: `1px solid ${active ? "var(--fb-primary)" : "var(--fb-border)"}`,
                background: active ? "var(--fb-primary-soft)" : "var(--fb-card-soft)",
                color: active ? "var(--fb-primary)" : "var(--fb-muted)",
                borderRadius: 99,
                padding: "4px 10px",
                fontSize: 11,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {p.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
