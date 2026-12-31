import { useState } from "react";
import { ArrowRight, Check, Target, Scale, Calendar, Dumbbell, Flame, Zap } from "lucide-react";
import { T, APP, G, MUTED2, TEXT, today } from "../constants";
import { apiJson } from "../lib/api";
import { queryClient } from "../lib/queryClient";
import { GoalTimelineFields } from "../components/GoalTimelineFields";

export function Onboard({ onDone }: { onDone: (form: any) => void }) {
  const [step, setStep] = useState(0);
  const [loginMode, setLoginMode] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [form, setForm] = useState({ name: "", age: "", weight: "", height: "", gender: "male", activityLevel: "moderate", goal: "lose", targetWeight: "", targetWeeks: 12, customCalories: "" });
  const sf = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));
  const goals = [
    { id: "lose", emoji: "🔥", title: "Lose weight", desc: "Burn fat, get lean" },
    { id: "gain", emoji: "💪", title: "Build muscle", desc: "Get stronger and bigger" },
    { id: "fit", emoji: "⚡", title: "Stay fit", desc: "Overall health and stamina" },
  ];

  const PrimaryButton = ({ onClick, disabled, children, testid }: any) => (
    <button
      data-testid={testid}
      disabled={disabled}
      onClick={onClick}
      style={{
        ...T.btn,
        opacity: disabled ? 0.55 : 1,
        marginTop: 16,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
      }}
    >
      {children} <ArrowRight size={16} strokeWidth={2.5} />
    </button>
  );

  const steps = [
    <div key="s0" className="fb-fade-up">
      <div style={{ textAlign: "center", marginBottom: 28 }}>
        <img
          src="./logo.svg"
          alt="FitBharat"
          style={{ width: 72, height: 72, borderRadius: 20, margin: "0 auto 18px", display: "block" }}
        />
        <h1 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 6px", letterSpacing: "-0.5px", color: "var(--fb-text)" }}>{APP}</h1>
        <p style={{ color: "var(--fb-primary)", fontSize: 13, fontWeight: 700, margin: "0 0 12px" }}>India's most affordable fitness coach</p>
        <p style={{ color: "var(--fb-muted)", fontSize: 14, margin: 0, lineHeight: 1.6, textWrap: "balance" }}>
          Weight loss, muscle gain, or staying fit — all in one app. Just ₹10 a day.
        </p>
      </div>
      {loginMode ? (
        <div>
          <label style={T.label}>Email</label>
          <input
            type="email"
            style={{ ...T.input, marginBottom: 12 }}
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <label style={T.label}>Password</label>
          <input
            type="password"
            style={T.input}
            placeholder="Your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {authErr && <div style={{ color: "var(--fb-danger)", fontSize: 12.5, marginTop: 8 }}>{authErr}</div>}
          <PrimaryButton
            testid="button-login-submit"
            disabled={authLoading || !email.trim() || password.length < 6}
            onClick={async () => {
              setAuthLoading(true);
              setAuthErr(null);
              try {
                await apiJson("POST", "/api/auth/login", { email: email.trim(), password });
                await queryClient.invalidateQueries();
              } catch (e: any) {
                const raw = String(e?.message || "Invalid email or password").replace(/^\d+:\s*/, "");
                try { setAuthErr(JSON.parse(raw).message || raw); } catch { setAuthErr(raw); }
              } finally {
                setAuthLoading(false);
              }
            }}
          >
            {authLoading ? "Logging in..." : "Log in"}
          </PrimaryButton>
          <button
            type="button"
            onClick={() => { setLoginMode(false); setAuthErr(null); }}
            style={{ width: "100%", marginTop: 12, background: "none", border: "none", color: "var(--fb-primary)", fontSize: 13, fontWeight: 700, cursor: "pointer" }}
          >
            New to FitBharat? Create profile
          </button>
        </div>
      ) : (
        <div>
          <label style={T.label}>Your name</label>
          <input
            data-testid="input-name"
            style={T.input}
            placeholder="Enter your name"
            value={form.name}
            onChange={(e) => sf("name", e.target.value)}
          />
          <PrimaryButton testid="button-onboard-next-0" disabled={!form.name.trim()} onClick={() => form.name.trim() && setStep(1)}>
            Get started
          </PrimaryButton>
          <button
            type="button"
            onClick={() => { setLoginMode(true); setAuthErr(null); }}
            style={{ width: "100%", marginTop: 12, background: "none", border: "none", color: "var(--fb-primary)", fontSize: 13, fontWeight: 700, cursor: "pointer" }}
          >
            Already have an account? Log in
          </button>
        </div>
      )}
    </div>,

    <div key="s1" className="fb-fade-up">
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 18,
            background: "var(--fb-primary-soft)",
            color: "var(--fb-primary)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 16,
          }}
        >
          <Scale size={26} strokeWidth={2} />
        </div>
        <h2 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.3px" }}>Your body stats</h2>
        <p style={{ color: "var(--fb-muted)", margin: 0, fontSize: 14 }}>Used to calculate BMI and calorie targets.</p>
      </div>
      {([["Age", "age", "25", "years"], ["Weight", "weight", "70", "kg"], ["Height", "height", "170", "cm"]] as const).map(([l, k, ph, u]) => (
        <div key={k} style={{ marginBottom: 16 }}>
          <label style={T.label}>{l}</label>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <input
              data-testid={`input-${k}`}
              style={T.input}
              type="number"
              placeholder={ph}
              value={(form as any)[k]}
              onChange={(e) => sf(k, e.target.value)}
            />
            <span style={{ color: "var(--fb-muted)", fontSize: 14, minWidth: 28, flexShrink: 0, fontWeight: 600 }}>{u}</span>
          </div>
        </div>
      ))}
      <div style={{ marginBottom: 16 }}>
        <label style={T.label}>Gender (for accurate BMR)</label>
        <div style={{ display: "flex", gap: 8 }}>
          {([["male", "Male"], ["female", "Female"], ["other", "Other"]] as const).map(([id, label]) => {
            const sel = form.gender === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => sf("gender", id)}
                style={{
                  flex: 1,
                  padding: "10px 8px",
                  borderRadius: 12,
                  border: `1.5px solid ${sel ? "var(--fb-primary)" : "var(--fb-border)"}`,
                  background: sel ? "var(--fb-primary-soft)" : "var(--fb-card)",
                  color: sel ? "var(--fb-primary)" : "var(--fb-text-2)",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
      <div style={{ marginBottom: 16 }}>
        <label style={T.label}>Daily Activity Level</label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {([
            ["sedentary", "Desk job", "Little exercise"],
            ["light", "Lightly active", "1-3 days/wk"],
            ["moderate", "Moderately active", "3-5 days/wk"],
            ["active", "Very active", "6-7 days/wk"],
          ] as const).map(([id, label, sub]) => {
            const sel = form.activityLevel === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => sf("activityLevel", id)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 12,
                  textAlign: "left",
                  border: `1.5px solid ${sel ? "var(--fb-primary)" : "var(--fb-border)"}`,
                  background: sel ? "var(--fb-primary-soft)" : "var(--fb-card)",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 12.5, color: sel ? "var(--fb-primary)" : "var(--fb-text)" }}>{label}</div>
                <div style={{ fontSize: 11, color: "var(--fb-muted)" }}>{sub}</div>
              </button>
            );
          })}
        </div>
      </div>
      <PrimaryButton
        testid="button-onboard-next-1"
        disabled={!form.age || !form.weight || !form.height}
        onClick={() => form.age && form.weight && form.height && setStep(2)}
      >
        Continue
      </PrimaryButton>
    </div>,

    <div key="s2" className="fb-fade-up">
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 18,
            background: "var(--fb-secondary-soft)",
            color: "var(--fb-secondary)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 16,
          }}
        >
          <Target size={26} strokeWidth={2} />
        </div>
        <h2 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.3px" }}>What's your goal?</h2>
        <p style={{ color: "var(--fb-muted)", margin: 0, fontSize: 14 }}>We'll personalise your plan for this.</p>
      </div>
      {goals.map((g) => {
        const sel = form.goal === g.id;
        return (
          <div
            key={g.id}
            data-testid={`goal-${g.id}`}
            onClick={() => sf("goal", g.id)}
            style={{
              background: sel ? "var(--fb-primary-soft)" : "var(--fb-card)",
              border: sel ? "1.5px solid var(--fb-primary)" : "1px solid var(--fb-border)",
              borderRadius: 16,
              padding: 16,
              cursor: "pointer",
              marginBottom: 10,
              transition: "all 0.2s",
              boxShadow: sel ? "var(--fb-shadow-primary)" : "var(--fb-shadow-sm)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  background: sel ? "var(--fb-primary)" : "var(--fb-card-soft)",
                  color: sel ? "var(--fb-on-primary)" : "var(--fb-primary)",
                  borderRadius: 12,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {g.id === "lose" ? <Flame size={20} /> : g.id === "gain" ? <Dumbbell size={20} /> : <Zap size={20} />}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 16, color: "var(--fb-text)", marginBottom: 2 }}>{g.title}</div>
                <div style={{ fontSize: 13, color: "var(--fb-muted)" }}>{g.desc}</div>
              </div>
              {sel && (
                <div
                  style={{
                    width: 22,
                    height: 22,
                    background: "var(--fb-primary)",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    color: "var(--fb-on-primary)",
                  }}
                >
                  <Check size={13} strokeWidth={3} />
                </div>
              )}
            </div>
          </div>
        );
      })}
      <div style={{ marginTop: 12, marginBottom: 4 }}>
        <GoalTimelineFields
          currentWeight={Number(form.weight) || 70}
          goal={form.goal}
          targetWeight={form.targetWeight}
          targetWeeks={form.targetWeeks}
          onTargetWeightChange={(v) => sf("targetWeight", v)}
          onTargetWeeksChange={(w) => sf("targetWeeks", w)}
        />
      </div>
      <div style={{ marginTop: 12, marginBottom: 4 }}>
        <label style={T.label}>Already on a custom calorie target? (Optional)</label>
        <input
          type="number"
          min={900}
          max={6000}
          step={50}
          style={T.input}
          placeholder="Leave blank for auto-calculated (e.g. 1800 kcal)"
          value={form.customCalories}
          onChange={(e) => sf("customCalories", e.target.value)}
        />
      </div>
      <PrimaryButton
        testid="button-onboard-finish"
        onClick={() =>
          onDone({
            ...form,
            age: Number(form.age),
            weight: Number(form.weight),
            height: Number(form.height),
            targetWeight: form.targetWeight ? Number(form.targetWeight) : null,
            targetWeeks: Number(form.targetWeeks) || 12,
            customCalories: form.customCalories && Number(form.customCalories) >= 900 ? Math.round(Number(form.customCalories)) : null,
            joinedAt: today(),
            workouts: 0,
            streak: 0,
          })
        }
      >
        Continue
      </PrimaryButton>
    </div>,
  ];

  return (
    <div
      style={{
        background: "var(--fb-bg)",
        minHeight: "100vh",
        color: "var(--fb-text)",
        maxWidth: 480,
        margin: "0 auto",
        padding: "32px 24px 40px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      {!loginMode && (
        <div style={{ display: "flex", gap: 6, marginBottom: 36 }}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                height: 4,
                flex: 1,
                background: i <= step ? "var(--fb-primary)" : "var(--fb-border)",
                borderRadius: 999,
                transition: "background 0.3s",
              }}
            />
          ))}
        </div>
      )}
      {steps[step]}
    </div>
  );
}
