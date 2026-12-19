import React from "react";

type MoveType = "pushup" | "pull" | "squat" | "hinge" | "core" | "arm" | "cardio";

function classifyExercise(name: string): MoveType {
  const n = name.toLowerCase();
  if (/plank|crunch|sit-up|situp|ab |abs|bicycle|twist|rollout|leg raise|wood chopper|core/.test(n)) return "core";
  if (/squat|lunge|leg press|leg extension|leg curl|calf|wall sit|step/.test(n)) return "squat";
  if (/deadlift|bridge|hip thrust|superman|good morning|rdl/.test(n)) return "hinge";
  if (/pull-up|pullup|chin|row|lat |pulldown|face pull/.test(n)) return "pull";
  if (/push-up|pushup|bench|chest|dip|fly|pec/.test(n)) return "pushup";
  if (/curl|tricep|skull|kickback|press|raise|shrug|shoulder|arnold/.test(n)) return "arm";
  if (/run|bike|jump|cardio|burpee|mountain|rope|elliptical|stair/.test(n)) return "cardio";
  return "pushup";
}

const MOVE_LABEL: Record<MoveType, string> = {
  pushup: "Controlled lower · Explosive press",
  pull: "Full stretch · Squeeze shoulder blades",
  squat: "Knees over toes · Chest tall",
  hinge: "Neutral spine · Drive through hips",
  core: "Brace core · Controlled breathing",
  arm: "Elbows steady · Full range",
  cardio: "Steady rhythm · Light landing",
};

export function ExerciseAnimation({ name, height = 96 }: { name: string; height?: number }) {
  const move = classifyExercise(name);

  return (
    <div
      style={{
        background: "var(--fb-card-soft)",
        border: "1px solid var(--fb-border)",
        borderRadius: 12,
        padding: "8px 12px",
        display: "flex",
        alignItems: "center",
        gap: 12,
      }}
    >
      <svg
        viewBox="0 0 120 76"
        style={{ width: Math.round(height * 1.35), height, flexShrink: 0, overflow: "visible" }}
        aria-label={`${name} form animation`}
      >
        {/* Ground / floor line */}
        <line x1="10" y1="66" x2="110" y2="66" stroke="var(--fb-border-strong)" strokeWidth="2" strokeLinecap="round" />

        {move === "pushup" && (
          <g className="fb-anim-pushup">
            {/* Hands on floor */}
            <circle cx="84" cy="64" r="3" fill="var(--fb-primary)" />
            {/* Feet */}
            <circle cx="22" cy="64" r="3" fill="var(--fb-muted)" />
            {/* Body + arms */}
            <g className="fb-anim-push-body">
              <line x1="22" y1="64" x2="82" y2="42" stroke="var(--fb-text)" strokeWidth="4.5" strokeLinecap="round" />
              <line x1="82" y1="42" x2="84" y2="64" stroke="var(--fb-primary)" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="91" cy="37" r="6" fill="var(--fb-secondary)" />
            </g>
          </g>
        )}

        {move === "squat" && (
          <g>
            {/* Feet */}
            <circle cx="52" cy="64" r="3" fill="var(--fb-muted)" />
            <circle cx="68" cy="64" r="3" fill="var(--fb-muted)" />
            <g className="fb-anim-squat">
              {/* Shins & thighs */}
              <polyline points="54,64 64,48 48,38" fill="none" stroke="var(--fb-primary)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              {/* Torso */}
              <line x1="48" y1="38" x2="60" y2="18" stroke="var(--fb-text)" strokeWidth="4.5" strokeLinecap="round" />
              {/* Arm */}
              <line x1="58" y1="22" x2="78" y2="24" stroke="var(--fb-primary)" strokeWidth="3.2" strokeLinecap="round" />
              {/* Head */}
              <circle cx="62" cy="11" r="5.5" fill="var(--fb-secondary)" />
            </g>
          </g>
        )}

        {move === "pull" && (
          <g>
            {/* Pull-up bar */}
            <line x1="26" y1="10" x2="94" y2="10" stroke="var(--fb-muted)" strokeWidth="3" strokeLinecap="round" />
            <g className="fb-anim-pull">
              <line x1="48" y1="10" x2="54" y2="26" stroke="var(--fb-primary)" strokeWidth="3.2" strokeLinecap="round" />
              <line x1="72" y1="10" x2="66" y2="26" stroke="var(--fb-primary)" strokeWidth="3.2" strokeLinecap="round" />
              <line x1="60" y1="24" x2="60" y2="46" stroke="var(--fb-text)" strokeWidth="4.5" strokeLinecap="round" />
              <polyline points="60,46 54,60 56,64" fill="none" stroke="var(--fb-muted)" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="60" cy="17" r="5.5" fill="var(--fb-secondary)" />
            </g>
          </g>
        )}

        {move === "hinge" && (
          <g>
            {/* Feet */}
            <circle cx="52" cy="64" r="3" fill="var(--fb-muted)" />
            <g className="fb-anim-hinge">
              {/* Legs */}
              <line x1="52" y1="64" x2="48" y2="40" stroke="var(--fb-primary)" strokeWidth="4" strokeLinecap="round" />
              {/* Torso */}
              <line x1="48" y1="40" x2="72" y2="22" stroke="var(--fb-text)" strokeWidth="4.5" strokeLinecap="round" />
              {/* Barbell / arms */}
              <line x1="68" y1="26" x2="68" y2="48" stroke="var(--fb-muted)" strokeWidth="3" strokeLinecap="round" />
              <circle cx="68" cy="51" r="4.5" fill="var(--fb-primary)" />
              <circle cx="78" cy="17" r="5.5" fill="var(--fb-secondary)" />
            </g>
          </g>
        )}

        {move === "core" && (
          <g>
            {/* Mat */}
            <line x1="18" y1="64" x2="102" y2="64" stroke="var(--fb-primary)" strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
            <g className="fb-anim-core">
              <polyline points="28,62 56,62 72,44" fill="none" stroke="var(--fb-text)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points="72,44 86,62 96,62" fill="none" stroke="var(--fb-primary)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="24" cy="54" r="5.5" fill="var(--fb-secondary)" />
            </g>
          </g>
        )}

        {move === "arm" && (
          <g>
            {/* Standing legs & torso */}
            <line x1="56" y1="64" x2="56" y2="24" stroke="var(--fb-text)" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="56" cy="16" r="5.5" fill="var(--fb-secondary)" />
            {/* Upper arm */}
            <line x1="56" y1="28" x2="62" y2="42" stroke="var(--fb-primary)" strokeWidth="3.5" strokeLinecap="round" />
            {/* Animated forearm + dumbbell */}
            <g className="fb-anim-arm" style={{ transformOrigin: "62px 42px" }}>
              <line x1="62" y1="42" x2="78" y2="34" stroke="var(--fb-primary)" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="81" cy="32" r="4" fill="var(--fb-secondary)" />
            </g>
          </g>
        )}

        {move === "cardio" && (
          <g className="fb-anim-cardio">
            <line x1="58" y1="42" x2="62" y2="22" stroke="var(--fb-text)" strokeWidth="4.5" strokeLinecap="round" />
            <polyline points="58,42 46,54 38,63" fill="none" stroke="var(--fb-primary)" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="58,42 70,52 78,63" fill="none" stroke="var(--fb-primary)" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="62,25 48,32 42,26" fill="none" stroke="var(--fb-muted)" strokeWidth="3" strokeLinecap="round" />
            <polyline points="62,25 74,30 80,22" fill="none" stroke="var(--fb-muted)" strokeWidth="3" strokeLinecap="round" />
            <circle cx="63" cy="15" r="5.5" fill="var(--fb-secondary)" />
          </g>
        )}
      </svg>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 10.5, fontWeight: 800, color: "var(--fb-primary)", letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 2 }}>
          Form Guide
        </div>
        <div style={{ fontSize: 12, fontWeight: 600, color: "var(--fb-text-2)", lineHeight: 1.4 }}>
          {MOVE_LABEL[move]}
        </div>
      </div>
    </div>
  );
}
