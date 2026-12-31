import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ChevronRight, Clock, Plus, Sparkles, Trash2, X, Loader2, Upload, FileText, ImageIcon, Dumbbell, Flame, Activity, Target, Zap } from "lucide-react";
import { T, CARD, C2, MUTED2, PLANS, LEVEL_COLOR, G, G_SOFT, SECONDARY, BORDER, TEXT, BG } from "../constants";
import { apiRequest, queryClient } from "../lib/queryClient";

// Gym exercise library — equipment-based, organized by muscle group.
const EXERCISE_LIBRARY: Record<string, { name: string; emoji: string }[]> = {
  Chest: [
    { name: "Barbell Bench Press", emoji: "🏋️" },
    { name: "Incline Bench Press", emoji: "📈" },
    { name: "Decline Bench Press", emoji: "📉" },
    { name: "Dumbbell Bench Press", emoji: "💪" },
    { name: "Incline Dumbbell Press", emoji: "📈" },
    { name: "Dumbbell Flyes", emoji: "🦋" },
    { name: "Cable Crossover", emoji: "🔀" },
    { name: "Pec Deck Machine", emoji: "🟦" },
    { name: "Chest Dips", emoji: "🪑" },
  ],
  Back: [
    { name: "Deadlift", emoji: "🏋️" },
    { name: "Pull-ups", emoji: "🆙" },
    { name: "Lat Pulldown", emoji: "⬇️" },
    { name: "Barbell Row", emoji: "🚣" },
    { name: "Seated Cable Row", emoji: "🪑" },
    { name: "T-Bar Row", emoji: "🔠" },
    { name: "Dumbbell Row", emoji: "💪" },
    { name: "Face Pulls", emoji: "🎯" },
  ],
  Shoulders: [
    { name: "Overhead Press", emoji: "🏋️" },
    { name: "Seated Dumbbell Press", emoji: "💺" },
    { name: "Arnold Press", emoji: "🅰️" },
    { name: "Lateral Raises", emoji: "↔️" },
    { name: "Front Raises", emoji: "⬆️" },
    { name: "Rear Delt Flyes", emoji: "🦋" },
    { name: "Cable Lateral Raise", emoji: "🔗" },
    { name: "Upright Row", emoji: "⬆️" },
    { name: "Shrugs", emoji: "🤷" },
  ],
  Biceps: [
    { name: "Barbell Curl", emoji: "🏋️" },
    { name: "Dumbbell Curl", emoji: "💪" },
    { name: "Hammer Curl", emoji: "🔨" },
    { name: "Preacher Curl", emoji: "🙏" },
    { name: "Cable Curl", emoji: "🔗" },
    { name: "Concentration Curl", emoji: "🎯" },
    { name: "Incline Dumbbell Curl", emoji: "📈" },
  ],
  Triceps: [
    { name: "Tricep Pushdown", emoji: "⬇️" },
    { name: "Skull Crushers", emoji: "💀" },
    { name: "Overhead Tricep Extension", emoji: "🆙" },
    { name: "Close-grip Bench Press", emoji: "🤝" },
    { name: "Tricep Dips", emoji: "🪑" },
    { name: "Cable Kickback", emoji: "🦵" },
    { name: "Rope Pushdown", emoji: "🪢" },
  ],
  Core: [
    { name: "Cable Crunches", emoji: "🔗" },
    { name: "Hanging Leg Raises", emoji: "🦵" },
    { name: "Ab Rollout", emoji: "🎯" },
    { name: "Weighted Plank", emoji: "📏" },
    { name: "Russian Twists", emoji: "🌀" },
    { name: "Decline Sit-ups", emoji: "📉" },
    { name: "Machine Crunch", emoji: "🟦" },
    { name: "Wood Choppers", emoji: "🪓" },
  ],
  Legs: [
    { name: "Barbell Back Squat", emoji: "🏋️" },
    { name: "Front Squat", emoji: "⏩" },
    { name: "Leg Press", emoji: "🟦" },
    { name: "Romanian Deadlift", emoji: "🇷🇴" },
    { name: "Bulgarian Split Squat", emoji: "🇧🇬" },
    { name: "Walking Lunges", emoji: "🚶" },
    { name: "Leg Extension", emoji: "📐" },
    { name: "Leg Curl", emoji: "💪" },
    { name: "Hip Thrust", emoji: "🍑" },
    { name: "Calf Raises", emoji: "📐" },
    { name: "Hack Squat", emoji: "🟪" },
  ],
  Cardio: [
    { name: "Treadmill Run", emoji: "🏃" },
    { name: "Stationary Bike", emoji: "🚴" },
    { name: "Rowing Machine", emoji: "🚣" },
    { name: "Elliptical", emoji: "🌀" },
    { name: "Stair Climber", emoji: "🪜" },
    { name: "Battle Ropes", emoji: "🪢" },
    { name: "Box Jumps", emoji: "📦" },
  ],
};

const MUSCLE_COLOR: Record<string, string> = {
  Chest: "#5B7CFA", Back: "#7C3AED", Shoulders: "#0EA5E9",
  Biceps: "#EC4899", Triceps: "#F472B6",
  Core: "#F59E0B", Quads: "#00B884", Hamstrings: "#10B981",
  Glutes: "#F97066", Calves: "#8B5CF6",
};

type Exercise = { name: string; emoji: string; sets: number; reps: string; rest: number; tip?: string };
type AnalysisAdd = { name: string; sets?: number; reps?: string; rest?: number; emoji?: string; reason: string };
type AnalysisRemove = { name: string; reason: string };
type Analysis = {
  muscles: { name: string; pct: number }[];
  balanceScore: number;
  summary: string;
  good?: string[];
  add?: AnalysisAdd[];
  remove?: AnalysisRemove[];
  efficiencyTips?: string[];
  suggestions: string[];
};
type CustomPlanRow = { id: number; name: string; emoji: string; exercises: string; analysis: string | null; duration: number };

export function Workouts({ setScreen, setViewPlan }: any) {
  const [builderOpen, setBuilderOpen] = useState(false);
  const [splitFilter, setSplitFilter] = useState<"all" | "ppl" | "upper_lower" | "bro" | "full">("all");
  const { data: customPlans = [] } = useQuery<CustomPlanRow[]>({ queryKey: ["/api/custom-plans"] });

  const deletePlan = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/custom-plans/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/custom-plans"] }),
  });

  // Convert a saved custom plan row into the standard plan shape used by PlanDetail/LogWorkout.
  function openCustomPlan(row: CustomPlanRow, target: "plan" | "log") {
    let exercises: Exercise[] = [];
    let analysis: Analysis | null = null;
    try { exercises = JSON.parse(row.exercises); } catch {}
    try { analysis = row.analysis ? JSON.parse(row.analysis) : null; } catch {}
    const plan = {
      id: `custom-${row.id}`,
      customId: row.id,
      name: row.name,
      emoji: row.emoji,
      tag: "Custom workout",
      dur: `${row.duration} min`,
      level: "Custom",
      grad: ["#00B884", "#5B7CFA"],
      exercises: exercises.map(e => ({ name: e.name, sets: e.sets, reps: e.reps, rest: e.rest, tip: e.tip || "" })),
      analysis,
    };
    setViewPlan(plan);
    setScreen(target);
  }

  return (
    <div style={{ padding: "24px 20px", paddingBottom: 80 }}>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.3px", color: TEXT }}>Workout plans</h2>
        <p style={{ color: MUTED2, fontSize: 13, margin: 0 }}>All bodyweight. No gym. No equipment needed.</p>
      </div>

      {/* My Plans section */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: MUTED2, textTransform: "uppercase", letterSpacing: 0.6 }}>My Plans</div>
        <button
          data-testid="button-open-builder"
          onClick={() => setBuilderOpen(true)}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, background: G, color: "var(--fb-on-primary)", border: "none", borderRadius: 999, padding: "8px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer" }}
        >
          <Plus size={14} /> Create
        </button>
      </div>

      {customPlans.length === 0 && (
        <div style={{ background: CARD, border: `1px dashed ${BORDER}`, borderRadius: 16, padding: 18, marginBottom: 18, textAlign: "center" }}>
          <Sparkles size={20} color={G} style={{ margin: "0 auto 6px", display: "block" }} />
          <div style={{ fontWeight: 700, fontSize: 14, color: TEXT, marginBottom: 4 }}>Build your own workout</div>
          <div style={{ fontSize: 12, color: MUTED2, lineHeight: 1.4 }}>Pick exercises, let AI tell you which muscles you’re training and how balanced it is.</div>
        </div>
      )}

      {customPlans.map((row) => {
        let analysis: Analysis | null = null;
        try { analysis = row.analysis ? JSON.parse(row.analysis) : null; } catch {}
        let exCount = 0;
        try { exCount = JSON.parse(row.exercises).length; } catch {}
        return (
          <div
            key={row.id}
            data-testid={`custom-plan-${row.id}`}
            style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, marginBottom: 10, overflow: "hidden", boxShadow: "var(--fb-shadow-sm)" }}
          >
            <div onClick={() => openCustomPlan(row, "plan")} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", cursor: "pointer" }}>
              <div style={{ width: 44, height: 44, background: G_SOFT, color: G, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Dumbbell size={20} strokeWidth={2.2} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 3, letterSpacing: "-0.2px", color: TEXT }}>{row.name}</div>
                <div style={{ fontSize: 12, color: MUTED2, marginBottom: 5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {analysis?.summary ? analysis.summary : "Custom workout"}
                </div>
                <div className="fb-num" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11.5, color: MUTED2, fontWeight: 600 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}><Clock size={11} /> {row.duration}m</span>
                  <span>·</span>
                  <span>{exCount} exercises</span>
                  {analysis && <><span>·</span><span style={{ color: G, fontWeight: 700 }}>Score {analysis.balanceScore}/10</span></>}
                </div>
              </div>
              <button
                data-testid={`button-delete-plan-${row.id}`}
                onClick={(e) => { e.stopPropagation(); if (confirm("Delete this workout?")) deletePlan.mutate(row.id); }}
                style={{ background: "transparent", border: "none", color: MUTED2, padding: 6, borderRadius: 8, cursor: "pointer", flexShrink: 0 }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        );
      })}

      {/* Built-in plans */}
      <div style={{ fontSize: 12, fontWeight: 700, color: MUTED2, textTransform: "uppercase", letterSpacing: 0.6, marginTop: 22, marginBottom: 10 }}>Recommended Splits</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        {([
          ["all", "All Splits"],
          ["ppl", "Push-Pull-Legs"],
          ["upper_lower", "Upper / Lower"],
          ["bro", "Body-Part"],
          ["full", "Full & Core"],
        ] as const).map(([id, label]) => {
          const active = splitFilter === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSplitFilter(id)}
              style={{
                border: `1px solid ${active ? G : BORDER}`,
                background: active ? G_SOFT : CARD,
                color: active ? G : MUTED2,
                borderRadius: 99,
                padding: "6px 11px",
                fontSize: 11.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {label}
            </button>
          );
        })}
      </div>
      {PLANS.filter((p: any) => splitFilter === "all" || p.split === splitFilter).map((p: any) => {
        const PlanIcon = p.id === "push" ? Dumbbell : p.id === "pull" ? Activity : p.id === "legs" ? Zap : p.id === "core" ? Flame : Target;
        return (
          <div
            key={p.id}
            data-testid={`plan-card-${p.id}`}
            onClick={() => { setViewPlan(p); setScreen("plan"); }}
            style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, marginBottom: 10, cursor: "pointer", overflow: "hidden", boxShadow: "var(--fb-shadow-sm)" }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px" }}>
              <div style={{ width: 44, height: 44, background: C2, color: G, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, border: `1px solid ${BORDER}` }}>
                <PlanIcon size={20} strokeWidth={2.2} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 3 }}>
                  <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: "-0.2px", color: TEXT }}>{p.name}</div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: LEVEL_COLOR[p.level] || MUTED2 }}>{p.level}</span>
                </div>
                <div style={{ fontSize: 12, color: MUTED2, marginBottom: 5 }}>{p.tag}</div>
                <div className="fb-num" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11.5, color: MUTED2, fontWeight: 600 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}><Clock size={11} /> {p.dur}</span>
                  <span>·</span>
                  <span>{p.exercises.length} exercises</span>
                </div>
              </div>
              <ChevronRight size={16} color={MUTED2} style={{ flexShrink: 0 }} />
            </div>
          </div>
        );
      })}

      {builderOpen && <Builder onClose={() => setBuilderOpen(false)} onSaved={(plan) => { setBuilderOpen(false); openCustomPlan(plan, "plan"); }} />}
    </div>
  );
}

// ─────────────────────────── Builder Modal ───────────────────────────
function Builder({ onClose, onSaved }: { onClose: () => void; onSaved: (row: CustomPlanRow) => void }) {
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🏋️");
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [customName, setCustomName] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  function addExercise(name: string, emj: string) {
    if (exercises.some(e => e.name.toLowerCase() === name.toLowerCase())) return;
    setExercises(prev => [...prev, { name, emoji: emj, sets: 3, reps: "10-12", rest: 60 }]);
    setAnalysis(null);
  }
  function addCustom() {
    const n = customName.trim();
    if (!n) return;
    addExercise(n, "💫");
    setCustomName("");
  }
  function removeExercise(i: number) {
    setExercises(prev => prev.filter((_, idx) => idx !== i));
    setAnalysis(null);
  }
  function updateField(i: number, key: keyof Exercise, value: any) {
    setExercises(prev => prev.map((e, idx) => idx === i ? { ...e, [key]: value } : e));
    setAnalysis(null);
  }

  async function compressWorkoutImage(file: File): Promise<{ base64: string; mimeType: string }> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read file"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Unsupported image format"));
        img.onload = () => {
          const maxSide = 1200;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) return reject(new Error("Canvas unavailable"));
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
          resolve({ base64: dataUrl.split(",")[1] || "", mimeType: "image/jpeg" });
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  async function importFromImage(file: File) {
    setImporting(true); setImportError(null);
    try {
      const { base64: b64, mimeType } = await compressWorkoutImage(file);
      const r = await apiRequest("POST", "/api/ai/extract-workout", { imageBase64: b64, mimeType, text: importText });
      const data = await r.json();
      applyExtracted(data);
      setImportOpen(false);
      setImportText("");
    } catch (e: any) {
      setImportError("Couldn't read that image. Try a clearer photo or paste the text instead.");
    } finally { setImporting(false); }
  }
  async function importFromText() {
    if (!importText.trim()) return;
    setImporting(true); setImportError(null);
    try {
      const r = await apiRequest("POST", "/api/ai/extract-workout", { text: importText });
      const data = await r.json();
      applyExtracted(data);
      setImportOpen(false);
      setImportText("");
    } catch (e: any) {
      setImportError("Couldn't parse that. Try rewording it.");
    } finally { setImporting(false); }
  }
  function applyExtracted(data: any) {
    if (data?.name && !name) setName(String(data.name).slice(0, 40));
    if (data?.emoji) setEmoji(String(data.emoji).slice(0, 4));
    const incoming = Array.isArray(data?.exercises) ? data.exercises : [];
    setExercises(prev => {
      const map = new Map(prev.map(e => [e.name.toLowerCase(), e]));
      for (const e of incoming) {
        const key = String(e.name || "").toLowerCase();
        if (!key) continue;
        if (!map.has(key)) {
          map.set(key, { name: e.name, emoji: e.emoji || "💫", sets: e.sets || 3, reps: e.reps || "10", rest: e.rest || 60 });
        }
      }
      return Array.from(map.values());
    });
    setAnalysis(null);
  }

  async function runAnalyze() {
    if (exercises.length === 0) return;
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const r = await apiRequest("POST", "/api/ai/analyze-workout", { exercises, planName: name });
      const data = await r.json();
      setAnalysis(data);
    } catch (e: any) {
      const msg = String(e?.message || "");
      setAnalyzeError(
        msg.includes("503") || msg.toLowerCase().includes("configured")
          ? "AI not configured — add GEMINI_API_KEY in .env to enable AI workout analysis."
          : "Couldn't analyze. Try again or save without analysis."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function save() {
    if (exercises.length === 0) return;
    let finalAnalysis = analysis;
    if (!finalAnalysis) {
      try {
        setAnalyzing(true);
        const ar = await apiRequest("POST", "/api/ai/analyze-workout", { exercises, planName: name.trim() || "My Workout" });
        if (ar.ok) finalAnalysis = await ar.json();
      } catch {
        // Save cleanly even if AI is offline
      } finally {
        setAnalyzing(false);
      }
    }
    const payload = {
      name: name.trim() || "My Workout",
      emoji,
      exercises,
      analysis: finalAnalysis,
      duration: Math.max(15, exercises.length * 5),
    };
    const r = await apiRequest("POST", "/api/custom-plans", payload);
    const saved = await r.json();
    queryClient.invalidateQueries({ queryKey: ["/api/custom-plans"] });
    onSaved(saved);
  }

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 100, display: "flex", justifyContent: "center", alignItems: "stretch" }}>
      <div style={{ background: BG, width: "100%", maxWidth: 480, height: "100%", overflowY: "auto", display: "flex", flexDirection: "column" }}>
        <div style={{ position: "sticky", top: 0, zIndex: 2, background: BG, padding: "16px 20px", borderBottom: `1px solid ${BORDER}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, color: TEXT, letterSpacing: "-0.3px" }}>Create workout</div>
            <div style={{ fontSize: 12, color: MUTED2 }}>Pick exercises • AI checks your balance</div>
          </div>
          <button data-testid="button-close-builder" onClick={onClose} style={{ background: C2, border: "none", borderRadius: 999, width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: TEXT }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: "16px 20px", flex: 1 }}>
          {/* Name + emoji */}
          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            <input
              data-testid="input-emoji"
              value={emoji}
              onChange={(e) => setEmoji(e.target.value.slice(0, 4))}
              style={{ width: 56, fontSize: 26, textAlign: "center", background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, color: TEXT, padding: 8 }}
            />
            <input
              data-testid="input-plan-name"
              placeholder="Name your workout"
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 40))}
              style={{ flex: 1, background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: "12px 14px", fontSize: 15, color: TEXT, fontWeight: 600 }}
            />
          </div>

          {/* Import from notes/image */}
          <button
            data-testid="button-open-import"
            onClick={() => setImportOpen(true)}
            style={{ width: "100%", marginBottom: 16, background: G_SOFT, color: G, border: `1px dashed ${G}`, borderRadius: 12, padding: "12px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
          >
            <Upload size={15} /> Import from notes or photo
          </button>

          {importOpen && (
            <div style={{ marginBottom: 18, background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, padding: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: TEXT }}>Import workout</div>
                <button data-testid="button-close-import" onClick={() => { setImportOpen(false); setImportError(null); }} style={{ background: "transparent", border: "none", color: MUTED2, cursor: "pointer", padding: 2 }}><X size={16} /></button>
              </div>
              <div style={{ fontSize: 12, color: MUTED2, marginBottom: 10, lineHeight: 1.5 }}>Paste from your notes app, or upload a photo of your written plan — AI reads it and adds the exercises.</div>

              <textarea
                data-testid="input-import-text"
                placeholder={"e.g.\nDay 1 - Chest\nBench Press 4x8\nIncline DB Press 3x10\nFlyes 3x12"}
                value={importText}
                onChange={(e) => setImportText(e.target.value.slice(0, 4000))}
                rows={5}
                style={{ width: "100%", background: C2, border: `1px solid ${BORDER}`, borderRadius: 10, padding: "10px 12px", fontSize: 13, color: TEXT, fontFamily: "inherit", resize: "vertical", marginBottom: 10, boxSizing: "border-box" }}
              />

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  data-testid="button-import-text"
                  onClick={importFromText}
                  disabled={importing || !importText.trim()}
                  style={{ flex: 1, background: G, color: "var(--fb-on-primary)", border: "none", borderRadius: 10, padding: "10px 12px", fontWeight: 700, fontSize: 13, cursor: (importing || !importText.trim()) ? "not-allowed" : "pointer", opacity: (importing || !importText.trim()) ? 0.6 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
                >
                  {importing ? <><Loader2 size={14} className="spin" /> Reading…</> : <><FileText size={14} /> Import text</>}
                </button>
                <label data-testid="button-import-image" style={{ flex: 1, background: SECONDARY, color: "#fff", border: "none", borderRadius: 10, padding: "10px 12px", fontWeight: 700, fontSize: 13, cursor: importing ? "not-allowed" : "pointer", opacity: importing ? 0.6 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                  <ImageIcon size={14} /> Upload photo
                  <input type="file" accept="image/*" disabled={importing} onChange={(ev) => { const f = ev.target.files?.[0]; if (f) importFromImage(f); ev.target.value = ""; }} style={{ display: "none" }} />
                </label>
              </div>
              {importError && <div style={{ color: "#F97066", fontSize: 12, marginTop: 8 }}>{importError}</div>}
            </div>
          )}

          {/* Selected exercises */}
          {exercises.length > 0 && (
            <div style={{ marginBottom: 18 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: MUTED2, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 8 }}>Your exercises ({exercises.length})</div>
              {exercises.map((e, i) => (
                <div key={i} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, padding: 12, marginBottom: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                    <div style={{ fontSize: 22 }}>{e.emoji}</div>
                    <div style={{ flex: 1, fontWeight: 700, fontSize: 14, color: TEXT }}>{e.name}</div>
                    <button onClick={() => removeExercise(i)} data-testid={`button-remove-ex-${i}`} style={{ background: "transparent", border: "none", color: MUTED2, cursor: "pointer", padding: 4 }}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <label style={{ flex: 1, display: "flex", flexDirection: "column", gap: 3 }}>
                      <span style={{ fontSize: 11, color: MUTED2, fontWeight: 600 }}>Sets</span>
                      <input type="number" min={1} max={10} value={e.sets} onChange={(ev) => updateField(i, "sets", Math.max(1, Math.min(10, Number(ev.target.value) || 1)))}
                        style={{ background: C2, border: `1px solid ${BORDER}`, borderRadius: 8, padding: "6px 10px", fontSize: 13, color: TEXT, width: "100%" }} />
                    </label>
                    <label style={{ flex: 1, display: "flex", flexDirection: "column", gap: 3 }}>
                      <span style={{ fontSize: 11, color: MUTED2, fontWeight: 600 }}>Reps</span>
                      <input value={e.reps} onChange={(ev) => updateField(i, "reps", ev.target.value.slice(0, 14))}
                        style={{ background: C2, border: `1px solid ${BORDER}`, borderRadius: 8, padding: "6px 10px", fontSize: 13, color: TEXT, width: "100%" }} />
                    </label>
                    <label style={{ flex: 1, display: "flex", flexDirection: "column", gap: 3 }}>
                      <span style={{ fontSize: 11, color: MUTED2, fontWeight: 600 }}>Rest (s)</span>
                      <input type="number" min={0} max={300} value={e.rest} onChange={(ev) => updateField(i, "rest", Math.max(0, Math.min(300, Number(ev.target.value) || 0)))}
                        style={{ background: C2, border: `1px solid ${BORDER}`, borderRadius: 8, padding: "6px 10px", fontSize: 13, color: TEXT, width: "100%" }} />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* AI Analyze */}
          {exercises.length > 0 && (
            <div style={{ marginBottom: 18 }}>
              <button
                data-testid="button-analyze"
                onClick={runAnalyze}
                disabled={analyzing}
                style={{ width: "100%", background: analysis ? C2 : G, color: analysis ? TEXT : "var(--fb-on-primary)", border: "none", borderRadius: 12, padding: "12px 14px", fontWeight: 700, fontSize: 14, cursor: analyzing ? "wait" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
              >
                {analyzing ? <><Loader2 size={16} className="spin" /> Analyzing…</> : <><Sparkles size={15} /> {analysis ? "Re-analyze with AI" : "Analyze with AI"}</>}
              </button>
              {analyzeError && <div style={{ color: "#F97066", fontSize: 12, marginTop: 6 }}>{analyzeError}</div>}

              {analysis && (
                <AnalysisCard
                  a={analysis}
                  exercises={exercises}
                  onAddSuggested={(item) => {
                    if (exercises.some(e => e.name.toLowerCase() === item.name.toLowerCase())) return;
                    setExercises(prev => [...prev, {
                      name: item.name,
                      emoji: item.emoji || "💪",
                      sets: item.sets || 3,
                      reps: item.reps || "10-12",
                      rest: item.rest || 60,
                    }]);
                  }}
                  onRemoveSuggested={(exName) => {
                    setExercises(prev => prev.filter(e => e.name.toLowerCase() !== exName.toLowerCase()));
                  }}
                />
              )}
            </div>
          )}

          {/* Exercise library */}
          <div style={{ fontSize: 12, fontWeight: 700, color: MUTED2, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 8 }}>Add exercises</div>
          {Object.entries(EXERCISE_LIBRARY).map(([group, items]) => (
            <div key={group} style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: TEXT, marginBottom: 6 }}>{group}</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {items.map((it) => {
                  const added = exercises.some(e => e.name.toLowerCase() === it.name.toLowerCase());
                  return (
                    <button
                      key={it.name}
                      data-testid={`button-add-${it.name}`}
                      onClick={() => addExercise(it.name, it.emoji)}
                      disabled={added}
                      style={{
                        background: added ? G_SOFT : CARD,
                        color: added ? G : TEXT,
                        border: `1px solid ${added ? G : BORDER}`,
                        borderRadius: 999,
                        padding: "7px 12px",
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: added ? "default" : "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      <span style={{ fontSize: 13 }}>{it.emoji}</span> {it.name} {added && "✓"}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Custom exercise */}
          <div style={{ marginTop: 16, marginBottom: 24, display: "flex", gap: 8 }}>
            <input
              data-testid="input-custom-ex"
              placeholder="Or type your own exercise…"
              value={customName}
              onChange={(e) => setCustomName(e.target.value.slice(0, 40))}
              onKeyDown={(e) => { if (e.key === "Enter") addCustom(); }}
              style={{ flex: 1, background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: "11px 14px", fontSize: 14, color: TEXT }}
            />
            <button onClick={addCustom} data-testid="button-add-custom" style={{ background: SECONDARY, color: "#fff", border: "none", borderRadius: 12, padding: "0 16px", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>Add</button>
          </div>
        </div>

        {/* Sticky save bar */}
        <div style={{ position: "sticky", bottom: 0, background: BG, borderTop: `1px solid ${BORDER}`, padding: "12px 20px", display: "flex", gap: 10 }}>
          <button onClick={onClose} data-testid="button-cancel-builder" style={{ flex: 1, background: C2, color: TEXT, border: "none", borderRadius: 12, padding: "13px 16px", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>Cancel</button>
          <button onClick={save} disabled={exercises.length === 0} data-testid="button-save-plan"
            style={{ flex: 2, background: exercises.length === 0 ? C2 : G, color: exercises.length === 0 ? MUTED2 : "var(--fb-on-primary)", border: "none", borderRadius: 12, padding: "13px 16px", fontWeight: 700, fontSize: 14, cursor: exercises.length === 0 ? "not-allowed" : "pointer" }}>
            Save workout
          </button>
        </div>
      </div>
    </div>
  );
}

function AnalysisCard({
  a,
  exercises,
  onAddSuggested,
  onRemoveSuggested,
}: {
  a: Analysis;
  exercises?: Exercise[];
  onAddSuggested?: (item: AnalysisAdd) => void;
  onRemoveSuggested?: (name: string) => void;
}) {
  const sorted = [...a.muscles].sort((x, y) => y.pct - x.pct);
  const score = Math.max(1, Math.min(10, Math.round(a.balanceScore)));
  const scoreColor = score >= 8 ? "#10B981" : score >= 5 ? "#F59E0B" : "#F97066";
  const goodList = Array.isArray(a.good) ? a.good : [];
  const addList = Array.isArray(a.add) ? a.add : [];
  const removeList = Array.isArray(a.remove) ? a.remove : [];
  const effList = Array.isArray(a.efficiencyTips) ? a.efficiencyTips : [];
  const hasStructured = goodList.length > 0 || addList.length > 0 || removeList.length > 0 || effList.length > 0;

  return (
    <div style={{ marginTop: 12, background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, padding: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Sparkles size={15} color={G} />
          <div style={{ fontWeight: 700, fontSize: 13, color: TEXT }}>AI analysis</div>
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: scoreColor + "22", color: scoreColor, padding: "4px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700 }}>
          Balance {score}/10
        </div>
      </div>
      {a.summary && <div style={{ fontSize: 13, color: TEXT, lineHeight: 1.5, marginBottom: 12 }}>{a.summary}</div>}

      <div style={{ fontSize: 11, fontWeight: 700, color: MUTED2, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>Muscles trained</div>
      {sorted.map(m => (
        <div key={m.name} style={{ marginBottom: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: TEXT }}>{m.name}</span>
            <span style={{ fontSize: 12, color: MUTED2, fontWeight: 600 }}>{m.pct}%</span>
          </div>
          <div style={{ height: 6, background: C2, borderRadius: 999, overflow: "hidden" }}>
            <div style={{ width: `${Math.min(100, m.pct)}%`, height: "100%", background: MUSCLE_COLOR[m.name] || G, borderRadius: 999, transition: "width 400ms ease-out" }} />
          </div>
        </div>
      ))}

      {goodList.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#10B981", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>What's good</div>
          {goodList.map((gItem, i) => (
            <div key={i} style={{ display: "flex", gap: 8, fontSize: 12.5, color: TEXT, lineHeight: 1.5, marginBottom: 4 }}>
              <span style={{ color: "#10B981", fontWeight: 800 }}>✓</span>
              <span>{gItem}</span>
            </div>
          ))}
        </div>
      )}

      {addList.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: G, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>Suggested to add</div>
          {addList.map((item, i) => {
            const alreadyAdded = exercises?.some(e => e.name.toLowerCase() === item.name.toLowerCase());
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, background: C2, borderRadius: 10, padding: "8px 10px", marginBottom: 6 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: TEXT }}>
                    {item.emoji || "💪"} {item.name} <span style={{ color: MUTED2, fontWeight: 600 }}>({item.sets || 3}x{item.reps || "10-12"})</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: MUTED2, lineHeight: 1.4 }}>{item.reason}</div>
                </div>
                {onAddSuggested && (
                  <button
                    onClick={() => onAddSuggested(item)}
                    disabled={alreadyAdded}
                    style={{ background: alreadyAdded ? G_SOFT : G, color: alreadyAdded ? G : "var(--fb-on-primary)", border: "none", borderRadius: 8, padding: "6px 10px", fontSize: 11.5, fontWeight: 700, cursor: alreadyAdded ? "default" : "pointer", flexShrink: 0 }}
                  >
                    {alreadyAdded ? "Added ✓" : "+ Add"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {removeList.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#F97066", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>Consider removing</div>
          {removeList.map((item, i) => {
            const stillInList = exercises?.some(e => e.name.toLowerCase() === item.name.toLowerCase());
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, background: C2, borderRadius: 10, padding: "8px 10px", marginBottom: 6 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: TEXT }}>{item.name}</div>
                  <div style={{ fontSize: 11.5, color: MUTED2, lineHeight: 1.4 }}>{item.reason}</div>
                </div>
                {onRemoveSuggested && stillInList && (
                  <button
                    onClick={() => onRemoveSuggested(item.name)}
                    style={{ background: "#F9706622", color: "#F97066", border: "none", borderRadius: 8, padding: "6px 10px", fontSize: 11.5, fontWeight: 700, cursor: "pointer", flexShrink: 0 }}
                  >
                    Remove
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {effList.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#F59E0B", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>Efficiency tips</div>
          {effList.map((tip, i) => (
            <div key={i} style={{ display: "flex", gap: 8, fontSize: 12.5, color: TEXT, lineHeight: 1.5, marginBottom: 4 }}>
              <span style={{ color: "#F59E0B", fontWeight: 800 }}>⚡</span>
              <span>{tip}</span>
            </div>
          ))}
        </div>
      )}

      {!hasStructured && a.suggestions.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: MUTED2, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>Suggestions</div>
          {a.suggestions.map((s, i) => (
            <div key={i} style={{ display: "flex", gap: 8, fontSize: 12.5, color: TEXT, lineHeight: 1.5, marginBottom: 5 }}>
              <span style={{ color: G, fontWeight: 800 }}>•</span>
              <span>{s}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
