import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { calcNutritionTargets } from "@shared/nutrition";
import { T, G, CARD, C2, MUTED, MUTED2, BLUE, ORANGE, RED, calcBMI, bmiInfo, today } from "../constants";
import { apiJson } from "../lib/api";
import { queryClient } from "../lib/queryClient";
import { GoalTimelineFields } from "../components/GoalTimelineFields";

export function Profile({ profile, setProfile, log, subscription, setScreen }: any) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<any>({ ...profile });
  const [authEmail, setAuthEmail] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const { data: authMe } = useQuery<{ authenticated: boolean; email: string | null }>({ queryKey: ["/api/auth/me"] });
  const w = parseFloat(editing ? form.weight : profile.weight) || 70;
  const h = parseFloat(editing ? form.height : profile.height) || 170;
  const bmiVal = calcBMI(w, h);
  const { label: bmiLabel, color: bmiColor, desc: bmiDesc } = bmiInfo(bmiVal);
  const sf = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const save = async () => {
    await setProfile({
      ...profile,
      ...form,
      age: Number(form.age),
      weight: Number(form.weight),
      height: Number(form.height),
      targetWeight: form.targetWeight ? Number(form.targetWeight) : null,
      targetWeeks: Number(form.targetWeeks) || 12,
    });
    setEditing(false);
  };
  const { calTarget, proteinTarget, bmr, tdee, targetWeight, targetWeeks, currentWeek, weeklyKgPace } = calcNutritionTargets(profile);
  const actLabel: Record<string, string> = {
    sedentary: "Desk job",
    light: "Lightly active",
    moderate: "Moderately active",
    active: "Very active",
  };
  return (
    <div style={{ padding: "24px 20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {setScreen && <button onClick={() => setScreen("home")} style={{ background: "none", border: "none", color: MUTED2, cursor: "pointer", fontSize: 18, padding: 0 }}>←</button>}
          <h2 style={{ fontSize: 22, fontWeight: 800, margin: 0, letterSpacing: "-0.3px", color: "var(--fb-text)" }}>My Profile</h2>
        </div>
        <button data-testid="button-edit-profile" onClick={() => editing ? save() : setEditing(true)} style={{ background: editing ? G : "transparent", color: editing ? "#fff" : G, border: `1.5px solid ${G}`, borderRadius: 12, padding: "9px 20px", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>{editing ? "Save Changes" : "Edit"}</button>
      </div>

      <div style={{ background: "var(--fb-card)", border: "1px solid var(--fb-border)", borderRadius: 20, padding: 20, marginBottom: 12, textAlign: "center", boxShadow: "var(--fb-shadow)" }}>
        <div style={{ width: 64, height: 64, background: "var(--fb-primary)", color: "#fff", borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 800, margin: "0 auto 12px" }}>{String(profile.name || "U").slice(0, 2).toUpperCase()}</div>
        <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 4, letterSpacing: "-0.3px", color: "var(--fb-text)" }}>{profile.name}</div>
        <div style={{ fontSize: 13, color: MUTED2, marginBottom: 12 }}>FitBharat Member</div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "var(--fb-primary-soft)", border: "1px solid var(--fb-border)", borderRadius: 20, padding: "6px 14px" }}>
          <div style={{ width: 6, height: 6, background: G, borderRadius: "50%" }} />
          <span style={{ fontSize: 11, color: G, fontWeight: 700 }}>
            {subscription?.plan === "trial" ? "2-Day Free Trial" : subscription?.plan === "daily" ? "Daily Plan · ₹10/day" : "Monthly Plan · ₹300/month"} — Active
            {subscription?.expiresAt ? ` · Ends ${String(subscription.expiresAt).slice(0, 10)}` : ""}
          </span>
        </div>
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--fb-border)", fontSize: 12, color: MUTED2 }}>
          Streak Reward: <strong className="fb-num" style={{ color: "var(--fb-text)" }}>{Math.min(profile.streak || 0, 30)} / 30 days</strong> to unlock 1 month free
        </div>
      </div>

      <div style={{ background: CARD, border: "1px solid var(--fb-border)", borderRadius: 20, padding: 20, marginBottom: 12, boxShadow: "var(--fb-shadow)" }}>
        <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em", marginBottom: 14 }}>BMI OVERVIEW</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 10 }}>
          <div className="fb-num" style={{ fontSize: 44, fontWeight: 800, color: bmiColor, lineHeight: 1 }}>{bmiVal}</div>
          <div>
            <div style={{ fontSize: 15, color: bmiColor, fontWeight: 700 }}>{bmiLabel}</div>
            <div style={{ fontSize: 12, color: MUTED2 }}>{bmiDesc}</div>
          </div>
        </div>
        <div style={{ height: 6, background: C2, borderRadius: 4, overflow: "hidden" }}>
          <div style={{ height: "100%", width: Math.min(((parseFloat(bmiVal) - 10) / 30) * 100, 100) + "%", background: "linear-gradient(90deg," + BLUE + "," + G + "," + ORANGE + "," + RED + ")", borderRadius: 4 }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: MUTED, marginTop: 5 }}>
          <span>Underweight</span><span>Normal</span><span>Overweight</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
        {([[BLUE, "Protein Target", proteinTarget + "g / day", `Week ${currentWeek}/${targetWeeks} · ${weeklyKgPace === 0 ? "Maintain" : `${weeklyKgPace > 0 ? "+" : ""}${weeklyKgPace} kg/wk`}`], [ORANGE, "Calorie Target", calTarget + " kcal / day", `BMR ${bmr} · TDEE ${tdee}`]] as const).map(([c, l, v, sub]) => (
          <div key={l} style={{ background: CARD, border: "1px solid var(--fb-border)", borderRadius: 16, padding: 14, boxShadow: "var(--fb-shadow-sm)" }}>
            <div style={{ width: 3, height: 20, background: c, borderRadius: 2, marginBottom: 8 }} />
            <div style={{ fontSize: 10, color: MUTED2, fontWeight: 700, letterSpacing: "0.04em", marginBottom: 4 }}>{l.toUpperCase()}</div>
            <div className="fb-num" style={{ fontSize: 14, fontWeight: 800, color: c }}>{v}</div>
            {sub && <div style={{ fontSize: 10, color: MUTED2, marginTop: 2 }}>{sub}</div>}
          </div>
        ))}
      </div>

      {editing ? (
        <div style={{ background: CARD, border: "1px solid var(--fb-border)", borderRadius: 20, padding: 20, boxShadow: "var(--fb-shadow)" }}>
          <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em", marginBottom: 16 }}>EDIT STATS</div>
          {([["Age (years)", "age"], ["Weight (kg)", "weight"], ["Height (cm)", "height"]] as const).map(([l, k]) => (
            <div key={k} style={{ marginBottom: 14 }}>
              <label style={T.label}>{l}</label>
              <input data-testid={`input-edit-${k}`} style={T.input} type="number" value={form[k] || ""} onChange={(e) => sf(k, e.target.value)} />
            </div>
          ))}
          <label style={T.label}>Gender</label>
          <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            {([["male", "Male"], ["female", "Female"], ["other", "Other"]] as const).map(([id, label]) => (
              <button key={id} onClick={() => sf("gender", id)} style={{ flex: 1, background: (form.gender || "male") === id ? G : C2, color: (form.gender || "male") === id ? "#fff" : MUTED2, border: "none", borderRadius: 12, padding: "10px 0", cursor: "pointer", fontSize: 13, fontWeight: 700 }}>{label}</button>
            ))}
          </div>
          <label style={T.label}>Activity Level</label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
            {([["sedentary", "Desk job"], ["light", "Lightly active"], ["moderate", "Moderate"], ["active", "Very active"]] as const).map(([id, label]) => (
              <button key={id} onClick={() => sf("activityLevel", id)} style={{ background: (form.activityLevel || "moderate") === id ? G : C2, color: (form.activityLevel || "moderate") === id ? "#fff" : MUTED2, border: "none", borderRadius: 12, padding: "10px 8px", cursor: "pointer", fontSize: 12.5, fontWeight: 700 }}>{label}</button>
            ))}
          </div>
          <label style={T.label}>Goal</label>
          <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            {([["lose", "Lose"], ["gain", "Gain"], ["fit", "Maintain"]] as const).map(([id, label]) => (
              <button key={id} onClick={() => sf("goal", id)} style={{ flex: 1, background: form.goal === id ? G : C2, color: form.goal === id ? "#fff" : MUTED2, border: "none", borderRadius: 12, padding: "11px 0", cursor: "pointer", fontSize: 13, fontWeight: 700 }}>{label}</button>
            ))}
          </div>
          <GoalTimelineFields
            currentWeight={Number(form.weight) || 70}
            goal={form.goal || "lose"}
            targetWeight={form.targetWeight ?? ""}
            targetWeeks={Number(form.targetWeeks) || 12}
            onTargetWeightChange={(v) => sf("targetWeight", v)}
            onTargetWeeksChange={(w) => sf("targetWeeks", w)}
          />
        </div>
      ) : (
        <div style={{ background: CARD, border: "1px solid var(--fb-border)", borderRadius: 20, padding: 20, boxShadow: "var(--fb-shadow)" }}>
          <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em", marginBottom: 14 }}>MY STATS</div>
          {([
            ["Age", profile.age + " years"],
            ["Gender", (profile.gender || "male").charAt(0).toUpperCase() + (profile.gender || "male").slice(1)],
            ["Activity", actLabel[profile.activityLevel || "moderate"] || "Moderately active"],
            ["Weight", profile.weight + " kg"],
            ["Height", profile.height + " cm"],
            ["Goal", profile.goal === "lose" ? "Lose Weight" : profile.goal === "gain" ? "Build Muscle" : "Stay Fit"],
            ["Target Weight", `${targetWeight} kg in ${targetWeeks} weeks (Wk ${currentWeek})`],
            ["Plan", subscription?.plan === "trial" ? "2-Day Free Trial" : subscription?.plan === "daily" ? "Daily · ₹10/day" : "Monthly · ₹300/month"],
            ["Total Workouts", log.length + " completed"],
            ["Member Since", profile.joinedAt || today()],
          ] as const).map(([l, v]) => (
            <div key={l} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "11px 0", borderBottom: "1px solid var(--fb-border)" }}>
              <span style={{ color: MUTED2, fontSize: 14 }}>{l}</span>
              <span style={{ fontWeight: 700, fontSize: 14, color: "var(--fb-text)" }}>{v}</span>
            </div>
          ))}
        </div>
      )}

      {/* Account & Cross-Device Login */}
      <div style={{ background: CARD, border: "1px solid var(--fb-border)", borderRadius: 20, padding: 20, marginTop: 12, boxShadow: "var(--fb-shadow)" }}>
        <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em", marginBottom: 10 }}>ACCOUNT & SYNC</div>
        {authMe?.authenticated ? (
          <div>
            <div style={{ fontSize: 13.5, color: "var(--fb-text)", marginBottom: 12 }}>
              Signed in as <strong>{authMe.email}</strong>
            </div>
            <button
              type="button"
              onClick={async () => {
                await apiJson("POST", "/api/auth/logout");
                await queryClient.invalidateQueries();
              }}
              style={{ ...T.ghost, borderColor: "var(--fb-border)", color: "var(--fb-danger)" }}
            >
              Log out
            </button>
          </div>
        ) : (
          <div>
            <div style={{ fontSize: 12.5, color: MUTED2, lineHeight: 1.5, marginBottom: 12 }}>
              Save your profile with Email & Password so you can log in from any phone or laptop without losing your progress.
            </div>
            <input
              type="email"
              placeholder="Email (e.g. you@example.com)"
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              style={{ ...T.input, marginBottom: 8 }}
            />
            <input
              type="password"
              placeholder="Password (min 6 characters)"
              value={authPass}
              onChange={(e) => setAuthPass(e.target.value)}
              style={{ ...T.input, marginBottom: 10 }}
            />
            {authErr && <div style={{ color: RED, fontSize: 12, marginBottom: 8 }}>{authErr}</div>}
            {authMsg && <div style={{ color: G, fontSize: 12, fontWeight: 700, marginBottom: 8 }}>{authMsg}</div>}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
              <button
                type="button"
                disabled={authBusy || !authEmail.trim() || authPass.length < 6}
                onClick={async () => {
                  setAuthBusy(true); setAuthErr(null); setAuthMsg(null);
                  try {
                    await apiJson("POST", "/api/auth/signup", { email: authEmail.trim(), password: authPass });
                    setAuthMsg("Account saved! You can now log in from any device.");
                    await queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
                  } catch (e: any) {
                    const raw = String(e?.message || "Could not save account").replace(/^\d+:\s*/, "");
                    try { setAuthErr(JSON.parse(raw).message || raw); } catch { setAuthErr(raw); }
                  } finally {
                    setAuthBusy(false);
                  }
                }}
                style={{ ...T.btn, padding: "12px 10px", fontSize: 13, opacity: (authBusy || !authEmail.trim() || authPass.length < 6) ? 0.6 : 1 }}
              >
                {authBusy ? "Saving…" : "Save Account"}
              </button>
              <button
                type="button"
                disabled={authBusy || !authEmail.trim() || authPass.length < 6}
                onClick={async () => {
                  setAuthBusy(true); setAuthErr(null); setAuthMsg(null);
                  try {
                    await apiJson("POST", "/api/auth/login", { email: authEmail.trim(), password: authPass });
                    await queryClient.invalidateQueries();
                  } catch (e: any) {
                    const raw = String(e?.message || "Invalid email or password").replace(/^\d+:\s*/, "");
                    try { setAuthErr(JSON.parse(raw).message || raw); } catch { setAuthErr(raw); }
                  } finally {
                    setAuthBusy(false);
                  }
                }}
                style={{ ...T.btn, background: "var(--fb-card-soft)", color: "var(--fb-text)", border: "1px solid var(--fb-border)", padding: "12px 10px", fontSize: 13, opacity: (authBusy || !authEmail.trim() || authPass.length < 6) ? 0.6 : 1 }}
              >
                Log in
              </button>
            </div>
            <button
              type="button"
              onClick={async () => {
                await apiJson("POST", "/api/auth/logout");
                await queryClient.invalidateQueries();
              }}
              style={{ ...T.ghost, borderColor: "var(--fb-border)", color: "var(--fb-danger)", padding: "10px 14px", fontSize: 13 }}
            >
              Log out / Switch Account
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
