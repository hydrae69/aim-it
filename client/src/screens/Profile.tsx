import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Camera, Moon, Sun, Sliders, Crown, LifeBuoy, ShieldCheck, Flame, Dumbbell, Scale, Trash2, ArrowLeft, X } from "lucide-react";
import { calcNutritionTargets } from "@shared/nutrition";
import { T, G, CARD, C2, MUTED, MUTED2, BLUE, ORANGE, RED, calcBMI, bmiInfo, initials, today } from "../constants";
import { apiJson } from "../lib/api";
import { queryClient } from "../lib/queryClient";
import { useTheme } from "../App";
import { GoalTimelineFields } from "../components/GoalTimelineFields";

function compressAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function Profile({ profile, setProfile, log, subscription, setScreen }: any) {
  const { theme, toggle } = useTheme();
  const [tab, setTab] = useState<"overview" | "settings">("overview");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<any>({ ...profile });
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);

  const [customCalInput, setCustomCalInput] = useState<string>(
    profile.customCalories ? String(profile.customCalories) : ""
  );
  const [calBusy, setCalBusy] = useState(false);
  const [calMsg, setCalMsg] = useState<string | null>(null);

  const [authEmail, setAuthEmail] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [supCategory, setSupCategory] = useState<"bug" | "feedback" | "billing" | "other">("bug");
  const [supSubject, setSupSubject] = useState("");
  const [supMessage, setSupMessage] = useState("");
  const [supBusy, setSupBusy] = useState(false);
  const [supMsg, setSupMsg] = useState<string | null>(null);
  const [supErr, setSupErr] = useState<string | null>(null);

  const { data: authMe } = useQuery<{ authenticated: boolean; email: string | null }>({ queryKey: ["/api/auth/me"] });
  const { data: supportTickets = [] } = useQuery<any[]>({ queryKey: ["/api/support"] });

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

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarBusy(true);
    try {
      const dataUrl = await compressAvatar(file);
      const updated = await apiJson("PATCH", "/api/profile", { avatarUrl: dataUrl });
      if (updated) queryClient.setQueryData(["/api/profile"], updated);
      await queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
    } finally {
      setAvatarBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const removeAvatar = async () => {
    setAvatarBusy(true);
    try {
      const updated = await apiJson("PATCH", "/api/profile", { avatarUrl: null });
      if (updated) queryClient.setQueryData(["/api/profile"], updated);
      await queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
    } finally {
      setAvatarBusy(false);
    }
  };

  const saveCustomCalories = async (val: number | null) => {
    setCalBusy(true);
    setCalMsg(null);
    try {
      const updated = await apiJson("PATCH", "/api/profile", { customCalories: val });
      if (updated) queryClient.setQueryData(["/api/profile"], updated);
      await queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      setCustomCalInput(val ? String(val) : "");
      setCalMsg(val ? `Custom daily target set to ${val.toLocaleString()} kcal` : "Reset to FitBharat adaptive target");
    } finally {
      setCalBusy(false);
    }
  };

  const { calTarget, proteinTarget, bmr, tdee, targetWeight, targetWeeks, currentWeek, weeklyKgPace, isCustomCalories, warning } = calcNutritionTargets(profile);
  const autoPreview = calcNutritionTargets({ ...profile, customCalories: null });

  const actLabel: Record<string, string> = {
    sedentary: "Desk job",
    light: "Lightly active",
    moderate: "Moderately active",
    active: "Very active",
  };
  const goalTitle = profile.goal === "lose" ? "Lose Weight" : profile.goal === "gain" ? "Build Muscle" : "Maintain";
  const planTitle =
    subscription?.plan === "trial"
      ? "2-Day Free Trial"
      : subscription?.plan === "daily"
        ? "Daily · ₹10/day"
        : "Monthly · ₹300/month";

  return (
    <div style={{ padding: "16px 20px 28px" }}>
      <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleAvatarChange} />

      {/* Top Navigation Bar with Back & Close */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <button
          type="button"
          data-testid="button-profile-back"
          onClick={() => setScreen("home")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            background: "var(--fb-card)",
            border: "1px solid var(--fb-border)",
            borderRadius: 10,
            padding: "7px 11px",
            color: "var(--fb-text)",
            fontSize: 13,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          <ArrowLeft size={15} /> Back
        </button>
        <div style={{ fontSize: 15, fontWeight: 800, color: "var(--fb-text)" }}>Profile & Settings</div>
        <button
          type="button"
          data-testid="button-profile-close"
          aria-label="Close profile"
          onClick={() => setScreen("home")}
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            background: "var(--fb-card)",
            border: "1px solid var(--fb-border)",
            color: "var(--fb-text-2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <X size={16} />
        </button>
      </div>

      {/* Aesthetic Member Hero Card */}
      <div
        style={{
          background: "linear-gradient(135deg, color-mix(in srgb, var(--fb-primary) 13%, var(--fb-card)) 0%, var(--fb-card) 75%)",
          border: "1px solid var(--fb-border)",
          borderRadius: 22,
          padding: 18,
          marginBottom: 14,
          boxShadow: "var(--fb-shadow)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ position: "relative", flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={avatarBusy}
              title="Change profile photo"
              style={{
                width: 68,
                height: 68,
                borderRadius: 20,
                border: "2px solid var(--fb-primary)",
                background: G,
                color: "var(--fb-on-primary)",
                fontWeight: 800,
                fontSize: 22,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                padding: 0,
                cursor: "pointer",
                opacity: avatarBusy ? 0.6 : 1,
              }}
            >
              {profile.avatarUrl ? (
                <img src={profile.avatarUrl} alt={profile.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                initials(profile.name).toUpperCase()
              )}
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Upload profile photo"
              style={{
                position: "absolute",
                bottom: -4,
                right: -4,
                width: 24,
                height: 24,
                borderRadius: 99,
                background: "var(--fb-card)",
                border: "1px solid var(--fb-border)",
                color: "var(--fb-primary)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                boxShadow: "var(--fb-shadow-sm)",
              }}
            >
              <Camera size={12} />
            </button>
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <div style={{ fontSize: 19, fontWeight: 800, color: "var(--fb-text)", letterSpacing: "-0.3px" }}>
                {profile.name}
              </div>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: "3px 8px",
                  borderRadius: 99,
                  background: "var(--fb-primary-soft)",
                  color: "var(--fb-primary)",
                }}
              >
                {goalTitle}
              </span>
            </div>
            <div style={{ fontSize: 12, color: MUTED2, marginTop: 3 }}>
              {authMe?.authenticated && authMe.email ? authMe.email : `Member since ${profile.joinedAt || today()}`}
            </div>
            {profile.avatarUrl && (
              <button
                type="button"
                onClick={removeAvatar}
                style={{
                  marginTop: 5,
                  background: "none",
                  border: "none",
                  padding: 0,
                  fontSize: 11,
                  color: MUTED2,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  cursor: "pointer",
                }}
              >
                <Trash2 size={11} /> Remove photo
              </button>
            )}
          </div>
        </div>

        {/* 3 Compact Athlete Pills */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 14 }}>
          {[
            { icon: Flame, label: "Streak", value: `${profile.streak || 0}d`, color: "var(--fb-secondary)" },
            { icon: Dumbbell, label: "Workouts", value: String(log.length), color: "var(--fb-primary)" },
            { icon: Scale, label: "Weight", value: `${profile.weight} kg`, color: BLUE },
          ].map((s) => (
            <div key={s.label} style={{ background: "var(--fb-card-soft)", borderRadius: 12, padding: "8px 10px", textAlign: "center" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10.5, color: MUTED2, fontWeight: 700 }}>
                <s.icon size={12} color={s.color} /> {s.label}
              </div>
              <div className="fb-num" style={{ fontSize: 14, fontWeight: 800, color: "var(--fb-text)", marginTop: 2 }}>{s.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Segmented Switch: Overview | Settings */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 6,
          background: CARD,
          border: "1px solid var(--fb-border)",
          borderRadius: 14,
          padding: 4,
          marginBottom: 14,
        }}
      >
        {([
          ["overview", "Overview"],
          ["settings", "Settings"],
        ] as const).map(([id, label]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              style={{
                border: "none",
                borderRadius: 10,
                padding: "9px 0",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
                background: active ? G : "transparent",
                color: active ? "#fff" : MUTED2,
                transition: "all 0.15s",
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {tab === "overview" ? (
        <>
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
            {([
              [BLUE, "Protein Target", proteinTarget + "g / day", `Week ${currentWeek}/${targetWeeks} · ${weeklyKgPace === 0 ? "Maintain" : `${weeklyKgPace > 0 ? "+" : ""}${weeklyKgPace} kg/wk`}`],
              [ORANGE, "Calorie Target", calTarget + " kcal / day", isCustomCalories ? `Custom target · TDEE ${tdee}` : `BMR ${bmr} · TDEE ${tdee}`],
            ] as const).map(([c, l, v, sub]) => (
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
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em" }}>EDIT STATS</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => { setForm({ ...profile }); setEditing(false); }}
                    style={{ background: C2, color: MUTED2, border: "none", borderRadius: 10, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-testid="button-save-profile"
                    onClick={save}
                    style={{ background: G, color: "var(--fb-on-primary)", border: "none", borderRadius: 10, padding: "6px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                  >
                    Save
                  </button>
                </div>
              </div>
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
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em" }}>MY STATS</div>
                <button
                  type="button"
                  data-testid="button-edit-profile"
                  onClick={() => { setForm({ ...profile }); setEditing(true); }}
                  style={{ background: "var(--fb-primary-soft)", border: "none", borderRadius: 10, padding: "6px 12px", color: G, fontWeight: 700, cursor: "pointer", fontSize: 12 }}
                >
                  Edit Stats
                </button>
              </div>
              {([
                ["Age", profile.age + " years"],
                ["Gender", (profile.gender || "male").charAt(0).toUpperCase() + (profile.gender || "male").slice(1)],
                ["Activity", actLabel[profile.activityLevel || "moderate"] || "Moderately active"],
                ["Weight", profile.weight + " kg"],
                ["Height", profile.height + " cm"],
                ["Goal", goalTitle],
                ["Target Weight", `${targetWeight} kg in ${targetWeeks} weeks (Wk ${currentWeek})`],
              ] as const).map(([l, v]) => (
                <div key={l} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "11px 0", borderBottom: "1px solid var(--fb-border)" }}>
                  <span style={{ color: MUTED2, fontSize: 14 }}>{l}</span>
                  <span style={{ fontWeight: 700, fontSize: 14, color: "var(--fb-text)" }}>{v}</span>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {/* Appearance (Dark Mode) */}
          <div style={{ background: CARD, border: "1px solid var(--fb-border)", borderRadius: 20, padding: 18, boxShadow: "var(--fb-shadow-sm)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ width: 38, height: 38, borderRadius: 12, background: "var(--fb-card-soft)", display: "flex", alignItems: "center", justifyContent: "center", color: G }}>
                {theme === "dark" ? <Moon size={18} /> : <Sun size={18} />}
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "var(--fb-text)" }}>Dark Mode</div>
                <div style={{ fontSize: 12, color: MUTED2 }}>{theme === "dark" ? "On · Easy on the eyes" : "Off · Crisp daylight theme"}</div>
              </div>
            </div>
            <button
              type="button"
              data-testid="button-theme-toggle"
              onClick={toggle}
              aria-label="Toggle dark mode"
              style={{
                width: 50,
                height: 28,
                borderRadius: 99,
                border: "none",
                background: theme === "dark" ? G : C2,
                padding: 3,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: theme === "dark" ? "flex-end" : "flex-start",
                transition: "all 0.2s",
              }}
            >
              <span style={{ width: 22, height: 22, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 4px rgba(0,0,0,0.25)" }} />
            </button>
          </div>

          {/* Custom Calorie Override */}
          <div style={{ background: CARD, border: "1px solid var(--fb-border)", borderRadius: 20, padding: 18, boxShadow: "var(--fb-shadow-sm)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
              <div style={{ width: 34, height: 34, borderRadius: 10, background: "var(--fb-primary-soft)", display: "flex", alignItems: "center", justifyContent: "center", color: G }}>
                <Sliders size={16} />
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "var(--fb-text)" }}>Custom Daily Calories</div>
                <div style={{ fontSize: 11.5, color: MUTED2 }}>
                  Already on a deficit or surplus? Override the auto target ({autoPreview.calTarget.toLocaleString()} kcal).
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <input
                type="number"
                min={1200}
                max={6000}
                step={50}
                placeholder={`Auto: ${autoPreview.calTarget} kcal (min 1200)`}
                value={customCalInput}
                onChange={(e) => setCustomCalInput(e.target.value)}
                style={{ ...T.input, flex: 1 }}
              />
              <button
                type="button"
                disabled={calBusy || !customCalInput || Number(customCalInput) < 1200}
                onClick={() => saveCustomCalories(Math.round(Number(customCalInput)))}
                style={{
                  ...T.btn,
                  width: "auto",
                  padding: "0 16px",
                  fontSize: 13,
                  opacity: (calBusy || !customCalInput || Number(customCalInput) < 1200) ? 0.55 : 1,
                }}
              >
                Apply
              </button>
            </div>
            {warning && (
              <div style={{ fontSize: 11.5, color: "var(--fb-warn)", fontWeight: 700, marginTop: 8, lineHeight: 1.4 }}>
                {warning}
              </div>
            )}
            {isCustomCalories && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
                <span style={{ fontSize: 11.5, color: G, fontWeight: 700 }}>
                  Active custom target: {calTarget.toLocaleString()} kcal/day
                </span>
                <button
                  type="button"
                  disabled={calBusy}
                  onClick={() => saveCustomCalories(null)}
                  style={{ background: "none", border: "none", color: MUTED2, fontSize: 11.5, fontWeight: 700, textDecoration: "underline", cursor: "pointer" }}
                >
                  Reset to Auto
                </button>
              </div>
            )}
            {calMsg && <div style={{ fontSize: 11.5, color: G, fontWeight: 700, marginTop: 6 }}>{calMsg}</div>}
          </div>

          {/* Membership */}
          <div style={{ background: CARD, border: "1px solid var(--fb-border)", borderRadius: 20, padding: 18, boxShadow: "var(--fb-shadow-sm)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ width: 38, height: 38, borderRadius: 12, background: "var(--fb-secondary-soft)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--fb-secondary)" }}>
                <Crown size={18} />
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "var(--fb-text)" }}>Membership</div>
                <div style={{ fontSize: 12, color: MUTED2 }}>
                  {planTitle}
                  {subscription?.expiresAt && (
                    <> · Valid until {new Date(subscription.expiresAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setScreen("subscription")}
              style={{ background: "var(--fb-primary-soft)", color: G, border: "none", borderRadius: 10, padding: "8px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
            >
              Manage
            </button>
          </div>

          {/* Customer Support & Bug Report */}
          <div style={{ background: CARD, border: "1px solid var(--fb-border)", borderRadius: 20, padding: 18, boxShadow: "var(--fb-shadow-sm)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
              <div style={{ width: 34, height: 34, borderRadius: 10, background: "var(--fb-card-soft)", display: "flex", alignItems: "center", justifyContent: "center", color: BLUE }}>
                <LifeBuoy size={16} />
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "var(--fb-text)" }}>Customer Support</div>
                <div style={{ fontSize: 11.5, color: MUTED2 }}>Report a bug, macro issue, or share feedback</div>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginBottom: 10 }}>
              {([
                ["bug", "Bug"],
                ["feedback", "Idea"],
                ["billing", "Billing"],
                ["other", "Other"],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSupCategory(id)}
                  style={{
                    background: supCategory === id ? G : C2,
                    color: supCategory === id ? "#fff" : MUTED2,
                    border: "none",
                    borderRadius: 10,
                    padding: "8px 4px",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Short subject (e.g. Camera not opening on Android)"
              value={supSubject}
              onChange={(e) => setSupSubject(e.target.value)}
              style={{ ...T.input, marginBottom: 8 }}
            />
            <textarea
              rows={3}
              placeholder="Describe what happened or what you'd like improved..."
              value={supMessage}
              onChange={(e) => setSupMessage(e.target.value)}
              style={{ ...T.input, resize: "vertical", marginBottom: 10, fontFamily: "inherit" }}
            />
            {supErr && <div style={{ color: RED, fontSize: 12, marginBottom: 8 }}>{supErr}</div>}
            {supMsg && <div style={{ color: G, fontSize: 12, fontWeight: 700, marginBottom: 8 }}>{supMsg}</div>}
            <button
              type="button"
              disabled={supBusy || !supSubject.trim() || !supMessage.trim()}
              onClick={async () => {
                setSupBusy(true); setSupErr(null); setSupMsg(null);
                try {
                  await apiJson("POST", "/api/support", {
                    category: supCategory,
                    subject: supSubject.trim(),
                    message: supMessage.trim(),
                  });
                  setSupSubject("");
                  setSupMessage("");
                  setSupMsg("Report received! Thank you for helping improve FitBharat.");
                  await queryClient.invalidateQueries({ queryKey: ["/api/support"] });
                } catch (e: any) {
                  setSupErr(e?.message || "Could not submit report");
                } finally {
                  setSupBusy(false);
                }
              }}
              style={{ ...T.btn, padding: "11px 14px", fontSize: 13.5, opacity: (supBusy || !supSubject.trim() || !supMessage.trim()) ? 0.6 : 1 }}
            >
              {supBusy ? "Submitting…" : "Submit Report"}
            </button>

            {supportTickets.length > 0 && (
              <div style={{ marginTop: 14, borderTop: "1px solid var(--fb-border)", paddingTop: 12 }}>
                <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.05em", marginBottom: 8 }}>
                  MY SUBMITTED REPORTS ({supportTickets.length})
                </div>
                <div style={{ display: "grid", gap: 8 }}>
                  {supportTickets.slice(0, 5).map((t: any) => (
                    <div key={t.id} style={{ background: C2, borderRadius: 12, padding: "10px 12px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 3 }}>
                        <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--fb-text)" }}>{t.subject}</span>
                        <span style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase", color: t.status === "resolved" ? G : ORANGE }}>
                          {t.status}
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: MUTED2, lineHeight: 1.4 }}>{t.message}</div>
                      <div style={{ fontSize: 10, color: MUTED, marginTop: 4 }}>{t.category} · {t.createdAt}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Account & Sync */}
          <div style={{ background: CARD, border: "1px solid var(--fb-border)", borderRadius: 20, padding: 18, boxShadow: "var(--fb-shadow-sm)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
              <div style={{ width: 34, height: 34, borderRadius: 10, background: "var(--fb-card-soft)", display: "flex", alignItems: "center", justifyContent: "center", color: G }}>
                <ShieldCheck size={16} />
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "var(--fb-text)" }}>Account & Sync</div>
                <div style={{ fontSize: 11.5, color: MUTED2 }}>Save progress across devices or switch accounts</div>
              </div>
            </div>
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
      )}
    </div>
  );
}
