import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, Footprints, ChevronRight, Sparkles, Trophy, UserPlus, Copy, Check, Flame } from "lucide-react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { calcNutritionTargets } from "@shared/nutrition";
import { T, G, C2, MUTED, MUTED2, BLUE, ORANGE, today, localIso, r1, initials } from "../constants";
import { apiJson } from "../lib/api";
import { queryClient } from "../lib/queryClient";

function fmtDateShort(d: string) {
  const dt = new Date(d);
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

function daysAgoIso(daysAgo: number) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return localIso(d);
}

export function Progress({ profile, log, weightEntries, stepEntries, reloadWeight, setScreen }: any) {
  const [showAdd, setShowAdd] = useState(false);
  const [wInput, setWInput] = useState<string>(String(profile?.weight || ""));
  const [dateInput, setDateInput] = useState<string>(today());
  const [saving, setSaving] = useState(false);
  const [adjustBusy, setAdjustBusy] = useState(false);
  const [adjustDone, setAdjustDone] = useState<string | null>(null);
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [friendCode, setFriendCode] = useState("");
  const [friendMsg, setFriendMsg] = useState<string | null>(null);
  const [friendErr, setFriendErr] = useState<string | null>(null);
  const [friendBusy, setFriendBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const todayStr = today();
  const { data: leaderboard } = useQuery<{ myCode: string; entries: any[] }>({
    queryKey: ["/api/friends/leaderboard", todayStr],
    queryFn: async () => apiJson("GET", `/api/friends/leaderboard?date=${todayStr}`),
  });

  const addFriend = async () => {
    if (!friendCode.trim()) return;
    setFriendBusy(true); setFriendErr(null); setFriendMsg(null);
    try {
      const res = await apiJson<{ ok: boolean; friendName?: string }>("POST", "/api/friends/add", { code: friendCode.trim() });
      setFriendCode("");
      setFriendMsg(`Added ${res.friendName || "friend"} to your leaderboard!`);
      await queryClient.invalidateQueries({ queryKey: ["/api/friends/leaderboard", todayStr] });
    } catch (e: any) {
      const raw = String(e?.message || "Could not add friend").replace(/^\d+:\s*/, "");
      try { setFriendErr(JSON.parse(raw).message || raw); } catch { setFriendErr(raw); }
    } finally {
      setFriendBusy(false);
    }
  };

  const sorted = useMemo(() => [...(weightEntries || [])].sort((a: any, b: any) => a.date.localeCompare(b.date)), [weightEntries]);
  const chartData = sorted.map((w: any) => ({ date: fmtDateShort(w.date), kg: w.weightKg, full: w.date }));
  const latest = sorted.length ? sorted[sorted.length - 1] : null;
  const first = sorted.length ? sorted[0] : null;
  const delta = latest && first ? r1(latest.weightKg - first.weightKg) : 0;

  // Heatmap of workouts last 14 days
  const heatmap = useMemo(() => {
    const arr: { date: string; count: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = daysAgoIso(i);
      const count = (log || []).filter((w: any) => w.date === d).length;
      arr.push({ date: d, count });
    }
    return arr;
  }, [log]);

  // Weekly stats: this week (Mon-Sun) and last week
  const stats = useMemo(() => {
    const now = new Date();
    const day = (now.getDay() + 6) % 7; // 0=Mon
    const startThis = new Date(now);
    startThis.setDate(now.getDate() - day);
    startThis.setHours(0, 0, 0, 0);
    const endThis = new Date(startThis);
    endThis.setDate(startThis.getDate() + 7);
    const startLast = new Date(startThis);
    startLast.setDate(startThis.getDate() - 7);

    const inRange = (iso: string, start: Date, end: Date) => {
      const dt = new Date(iso);
      return dt >= start && dt < end;
    };
    const thisW = (log || []).filter((w: any) => inRange(w.date, startThis, endThis));
    const lastW = (log || []).filter((w: any) => inRange(w.date, startLast, startThis));
    const thisSteps = (stepEntries || []).filter((s: any) => inRange(s.date, startThis, endThis));
    const lastSteps = (stepEntries || []).filter((s: any) => inRange(s.date, startLast, startThis));
    const stepsAvg = (arr: any[]) => arr.length ? Math.round(arr.reduce((a: number, s: any) => a + s.steps, 0) / 7) : 0;
    return {
      thisWorkouts: thisW.length,
      lastWorkouts: lastW.length,
      thisStepsAvg: stepsAvg(thisSteps),
      lastStepsAvg: stepsAvg(lastSteps),
    };
  }, [log, stepEntries]);

  const addWeight = async () => {
    const kg = parseFloat(wInput);
    if (!kg || kg <= 0) return;
    setSaving(true);
    try {
      await apiJson("POST", "/api/weight", { date: dateInput || today(), weightKg: kg });
      setShowAdd(false);
      setWInput(String(kg));
      reloadWeight?.();
    } finally { setSaving(false); }
  };

  const maxCount = Math.max(1, ...heatmap.map((h) => h.count));

  const stepsChartData = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of stepEntries || []) map.set(s.date, Number(s.steps) || 0);
    const arr: { day: string; steps: number; date: string }[] = [];
    for (let i = 6; i >= 0; i--) {
      const iso = daysAgoIso(i);
      const dt = new Date(iso + "T00:00:00");
      arr.push({
        day: dt.toLocaleDateString("en-IN", { weekday: "short" }),
        steps: map.get(iso) ?? 0,
        date: iso,
      });
    }
    return arr;
  }, [stepEntries]);

  const { calTarget } = calcNutritionTargets(profile);
  const weekCutoff = daysAgoIso(7);
  const prevRefWeight = sorted.filter((w: any) => w.date <= weekCutoff).slice(-1)[0] || (sorted.length >= 2 ? sorted[0] : null);
  const weekWeightDelta = latest && prevRefWeight && latest.id !== prevRefWeight.id ? r1(latest.weightKg - prevRefWeight.weightKg) : 0;

  const weeklyCheck = useMemo(() => {
    const goal = profile?.goal || "fit";
    if (goal === "lose" && sorted.length >= 2 && weekWeightDelta >= 0 && calTarget > 1350) {
      return {
        status: "plateau",
        headline: "Weight plateau detected",
        summary: `Scale stayed at ${weekWeightDelta >= 0 ? "+" : ""}${weekWeightDelta} kg over the last week. Lowering by 150 kcal/day can restart steady fat loss.`,
        suggestedCal: Math.max(1300, calTarget - 150),
      };
    }
    if (goal === "lose" && weekWeightDelta < -1.2) {
      return {
        status: "too_fast",
        headline: "Losing a bit too fast",
        summary: `You dropped ${Math.abs(weekWeightDelta)} kg recently. Adding +150 kcal/day helps protect muscle & energy.`,
        suggestedCal: calTarget + 150,
      };
    }
    if (goal === "gain" && sorted.length >= 2 && weekWeightDelta <= 0) {
      return {
        status: "stalled_gain",
        headline: "Muscle gain stalled",
        summary: `Weight stayed flat (${weekWeightDelta} kg). Adding +150 kcal/day fuels lean mass gains.`,
        suggestedCal: calTarget + 150,
      };
    }
    return {
      status: "on_track",
      headline: "On track this week",
      summary: `${stats.thisWorkouts} workouts & ${stats.thisStepsAvg.toLocaleString()} avg steps/day. Keep your daily target at ${calTarget.toLocaleString()} kcal.`,
      suggestedCal: null as number | null,
    };
  }, [profile?.goal, sorted.length, weekWeightDelta, calTarget, stats.thisWorkouts, stats.thisStepsAvg]);

  const applyCalorieAdjust = async (newCal: number) => {
    setAdjustBusy(true);
    try {
      const updated = await apiJson("PATCH", "/api/profile", { customCalories: newCal });
      if (updated) queryClient.setQueryData(["/api/profile"], updated);
      await queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      setAdjustDone(`Updated daily target to ${newCal.toLocaleString()} kcal`);
    } finally {
      setAdjustBusy(false);
    }
  };

  const fetchWeeklyAi = async () => {
    setAiBusy(true);
    try {
      const res = await apiJson<{ insight: string }>("POST", "/api/ai/weekly-review", {
        profile,
        weightDelta: weekWeightDelta,
        workoutsThisWeek: stats.thisWorkouts,
        avgSteps: stats.thisStepsAvg,
        status: weeklyCheck.status,
      });
      if (res?.insight) setAiInsight(res.insight);
    } catch {
      setAiInsight("Stay consistent with your protein target and daily steps — check back after your next weight log.");
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div style={{ padding: "24px 20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 2px", letterSpacing: "-0.3px", color: "var(--fb-text)" }}>Progress</h2>
          <p style={{ color: MUTED2, fontSize: 13, margin: 0 }}>Your journey, charted</p>
        </div>
        <div style={{ width: 40, height: 40, borderRadius: 12, background: "var(--fb-primary-soft)", color: G, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <TrendingUp size={18} />
        </div>
      </div>

      {/* Weekly Check-in & Plateau Adjuster */}
      <div style={{ ...T.card, padding: 18, border: "1.5px solid color-mix(in srgb, var(--fb-primary) 35%, var(--fb-border))" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: G, fontWeight: 800, letterSpacing: "0.06em" }}>
            <Sparkles size={13} /> WEEKLY CHECK-IN & ADJUSTER
          </div>
          <button
            type="button"
            disabled={aiBusy}
            onClick={fetchWeeklyAi}
            style={{ background: "var(--fb-primary-soft)", color: G, border: "none", borderRadius: 8, padding: "4px 9px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
          >
            {aiBusy ? "Thinking…" : "AI Tip"}
          </button>
        </div>
        <div style={{ fontSize: 15, fontWeight: 800, color: "var(--fb-text)", marginBottom: 4 }}>{weeklyCheck.headline}</div>
        <div style={{ fontSize: 12.5, color: MUTED2, lineHeight: 1.45 }}>{weeklyCheck.summary}</div>
        {aiInsight && (
          <div style={{ marginTop: 10, padding: "9px 11px", background: C2, borderRadius: 10, fontSize: 12, color: "var(--fb-text)", lineHeight: 1.45 }}>
            {aiInsight}
          </div>
        )}
        {weeklyCheck.suggestedCal && !adjustDone && (
          <button
            type="button"
            disabled={adjustBusy}
            onClick={() => applyCalorieAdjust(weeklyCheck.suggestedCal!)}
            style={{ ...T.btn, marginTop: 10, padding: "10px 14px", fontSize: 12.5, opacity: adjustBusy ? 0.6 : 1 }}
          >
            {adjustBusy ? "Updating…" : `Apply ${weeklyCheck.suggestedCal.toLocaleString()} kcal/day`}
          </button>
        )}
        {adjustDone && <div style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: G }}>{adjustDone}</div>}
      </div>

      {/* Weight card */}
      <div style={{ ...T.card, padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em" }}>WEIGHT LOG</div>
          <button data-testid="button-log-weight" onClick={() => setShowAdd((s) => !s)} style={{ background: C2, color: G, border: "none", borderRadius: 10, padding: "7px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{showAdd ? "Cancel" : "+ Log Weight"}</button>
        </div>

        {showAdd && (
          <div style={{ background: C2, borderRadius: 12, padding: 12, marginBottom: 12, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <input data-testid="input-weight" style={{ ...T.input, background: "var(--fb-bg)" }} placeholder="kg" type="number" step="0.1" value={wInput} onChange={(e) => setWInput(e.target.value)} />
            <input data-testid="input-weight-date" style={{ ...T.input, background: "var(--fb-bg)" }} type="date" value={dateInput} onChange={(e) => setDateInput(e.target.value)} />
            <button data-testid="button-save-weight" style={{ ...T.btn, gridColumn: "span 2", padding: "11px 16px", opacity: saving ? 0.6 : 1 }} onClick={addWeight} disabled={saving}>{saving ? "Saving..." : "Save"}</button>
          </div>
        )}

        {latest ? (
          <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 12 }}>
            <div style={{ fontSize: 36, fontWeight: 800, color: G, lineHeight: 1 }}>{r1(latest.weightKg)}<span style={{ fontSize: 14, color: MUTED2, fontWeight: 500, marginLeft: 4 }}>kg</span></div>
            {delta !== 0 && (
              <div style={{ fontSize: 13, color: delta < 0 ? G : ORANGE, fontWeight: 700 }}>
                {delta > 0 ? "+" : ""}{delta} kg <span style={{ color: MUTED2, fontWeight: 500 }}>since start</span>
              </div>
            )}
          </div>
        ) : (
          <div style={{ padding: "16px 0", textAlign: "center", color: MUTED2, fontSize: 13 }}>No entries yet. Log your first weight!</div>
        )}

        {chartData.length >= 2 ? (
          <div style={{ width: "100%", height: 180, marginTop: 6 }}>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={chartData} margin={{ top: 5, right: 10, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--fb-border)" />
                <XAxis dataKey="date" stroke="var(--fb-muted-2)" fontSize={11} />
                <YAxis stroke="var(--fb-muted-2)" fontSize={11} domain={["dataMin-1", "dataMax+1"]} />
                <Tooltip contentStyle={{ background: "var(--fb-card)", border: "1px solid var(--fb-border)", borderRadius: 10, fontSize: 12, color: "var(--fb-text)" }} labelStyle={{ color: "var(--fb-muted)" }} />
                <Line type="monotone" dataKey="kg" stroke="#00B884" strokeWidth={2.5} dot={{ fill: "#00B884", r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div style={{ background: C2, borderRadius: 12, padding: "14px 12px", textAlign: "center", fontSize: 12, color: MUTED2, marginTop: 6 }}>
            {chartData.length === 1
              ? "Log 1 more weight entry to draw your weight trend graph."
              : "Log at least 2 weight entries to chart your weight trend."}
          </div>
        )}

        {sorted.length > 0 && (
          <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--fb-border)" }}>
            <div style={{ fontSize: 10, color: MUTED, fontWeight: 700, letterSpacing: "0.06em", marginBottom: 8 }}>RECENT ENTRIES</div>
            <div style={{ maxHeight: 120, overflowY: "auto" }}>
              {[...sorted].reverse().slice(0, 6).map((w: any) => (
                <div key={w.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: MUTED2, padding: "5px 0" }}>
                  <span>{fmtDateShort(w.date)}</span>
                  <span style={{ color: "var(--fb-text)", fontWeight: 600 }}>{r1(w.weightKg)} kg</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 7-Day Steps Bar Graph */}
      <div style={{ ...T.card, padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em" }}>LAST 7 DAYS · STEPS GRAPH</div>
          <span style={{ fontSize: 11, color: BLUE, fontWeight: 700 }}>Daily Goal: {(profile?.stepGoal || 8000).toLocaleString()}</span>
        </div>
        <div style={{ width: "100%", height: 170 }}>
          <ResponsiveContainer width="100%" height={170}>
            <BarChart data={stepsChartData} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--fb-border)" vertical={false} />
              <XAxis dataKey="day" stroke="var(--fb-muted-2)" fontSize={11} />
              <YAxis stroke="var(--fb-muted-2)" fontSize={10} />
              <Tooltip contentStyle={{ background: "var(--fb-card)", border: "1px solid var(--fb-border)", borderRadius: 10, fontSize: 12, color: "var(--fb-text)" }} labelStyle={{ color: "var(--fb-muted)" }} />
              <Bar dataKey="steps" fill="#00B884" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Heatmap */}
      <div style={{ ...T.card, padding: 18 }}>
        <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em", marginBottom: 12 }}>LAST 14 DAYS · WORKOUTS</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
          {heatmap.map((h) => {
            const intensity = h.count === 0 ? 0 : Math.min(1, h.count / Math.max(1, maxCount));
            const bg = h.count === 0 ? C2 : `rgba(0,184,132,${0.25 + intensity * 0.65})`;
            return (
              <div key={h.date} title={`${h.date}: ${h.count} workout(s)`} style={{ aspectRatio: "1", borderRadius: 6, background: bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: h.count ? "#000" : MUTED, fontWeight: 700 }}>
                {h.count || ""}
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 10, fontSize: 11, color: MUTED2, display: "flex", justifyContent: "space-between" }}>
          <span>14 days ago</span><span>Today</span>
        </div>
      </div>

      {/* Weekly stats */}
      <div style={{ ...T.card, padding: 18 }}>
        <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700, letterSpacing: "0.06em", marginBottom: 12 }}>THIS WEEK VS LAST</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div style={{ background: C2, borderRadius: 12, padding: 12 }}>
            <div style={{ fontSize: 10, color: MUTED2, fontWeight: 700, marginBottom: 6 }}>WORKOUTS</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: G }}>{stats.thisWorkouts}</div>
            <div style={{ fontSize: 11, color: MUTED2, marginTop: 4 }}>Last: <span style={{ color: "var(--fb-text)", fontWeight: 600 }}>{stats.lastWorkouts}</span></div>
          </div>
          <div style={{ background: C2, borderRadius: 12, padding: 12 }}>
            <div style={{ fontSize: 10, color: MUTED2, fontWeight: 700, marginBottom: 6 }}>STEPS / DAY</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: BLUE }}>{stats.thisStepsAvg.toLocaleString()}</div>
            <div style={{ fontSize: 11, color: MUTED2, marginTop: 4 }}>Last: <span style={{ color: "var(--fb-text)", fontWeight: 600 }}>{stats.lastStepsAvg.toLocaleString()}</span></div>
          </div>
        </div>
      </div>

      {/* Friends Leaderboard & Daily Challenge */}
      <div style={{ ...T.card, padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: ORANGE, fontWeight: 800, letterSpacing: "0.06em" }}>
            <Trophy size={13} /> FRIENDS LEADERBOARD & CHALLENGE
          </div>
          {leaderboard?.myCode && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(leaderboard.myCode);
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 1600);
                } catch {}
              }}
              style={{ display: "inline-flex", alignItems: "center", gap: 4, background: C2, border: "1px solid var(--fb-border)", borderRadius: 8, padding: "4px 8px", fontSize: 11, fontWeight: 700, color: "var(--fb-text)", cursor: "pointer" }}
            >
              {copiedCode ? <><Check size={11} color={G} /> Copied</> : <><Copy size={11} /> {leaderboard.myCode}</>}
            </button>
          )}
        </div>
        <div style={{ fontSize: 12, color: MUTED2, marginBottom: 10 }}>
          Share your code with gym friends to compare daily steps, calories burned, protein & streaks.
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <input
            type="text"
            placeholder="Enter friend code (e.g. FB-1BEA98)"
            value={friendCode}
            onChange={(e) => setFriendCode(e.target.value.toUpperCase())}
            style={{ ...T.input, flex: 1, padding: "9px 11px", fontSize: 12.5 }}
          />
          <button
            type="button"
            disabled={friendBusy || !friendCode.trim()}
            onClick={addFriend}
            style={{ background: G, color: "var(--fb-on-primary)", border: "none", borderRadius: 10, padding: "0 13px", fontSize: 12, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4, opacity: (friendBusy || !friendCode.trim()) ? 0.55 : 1 }}
          >
            <UserPlus size={13} /> Add
          </button>
        </div>
        {friendErr && <div style={{ color: "var(--fb-danger)", fontSize: 11.5, marginBottom: 8 }}>{friendErr}</div>}
        {friendMsg && <div style={{ color: G, fontSize: 11.5, fontWeight: 700, marginBottom: 8 }}>{friendMsg}</div>}

        <div style={{ display: "grid", gap: 8 }}>
          {(leaderboard?.entries || []).map((f: any, idx: number) => (
            <div
              key={f.userId}
              style={{
                background: f.isMe ? "var(--fb-primary-soft)" : C2,
                border: f.isMe ? "1px solid var(--fb-primary)" : "1px solid transparent",
                borderRadius: 12,
                padding: "10px 12px",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div className="fb-num" style={{ width: 20, fontSize: 13, fontWeight: 800, color: idx === 0 ? ORANGE : MUTED2, textAlign: "center" }}>
                #{idx + 1}
              </div>
              <div style={{ width: 34, height: 34, borderRadius: 10, background: G, color: "var(--fb-on-primary)", fontWeight: 800, fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0 }}>
                {f.avatarUrl ? <img src={f.avatarUrl} alt={f.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(f.name).toUpperCase()}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: "var(--fb-text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {f.name}{f.isMe ? " (You)" : ""}
                  </span>
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: ORANGE, display: "inline-flex", alignItems: "center", gap: 2 }}>
                    <Flame size={10} /> {f.streak}d
                  </span>
                </div>
                <div className="fb-num" style={{ fontSize: 11, color: MUTED2 }}>
                  {f.eatenCal} kcal · {f.protein}g protein · ~{f.burnedCal} burned
                </div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div className="fb-num" style={{ fontSize: 13.5, fontWeight: 800, color: G }}>{Number(f.steps).toLocaleString()}</div>
                <div style={{ fontSize: 9.5, color: MUTED2, fontWeight: 700 }}>STEPS</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <button data-testid="button-go-steps" onClick={() => setScreen("steps")} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", background: "var(--fb-card)", border: "1px solid var(--fb-border)", borderRadius: 16, padding: "14px 18px", marginBottom: 12, cursor: "pointer", color: "var(--fb-text)", boxShadow: "var(--fb-shadow-sm)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: "var(--fb-primary-soft)", color: G, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Footprints size={18} />
          </div>
          <div style={{ textAlign: "left" }}>
            <div style={{ fontSize: 14, fontWeight: 800 }}>Steps Tracker</div>
            <div style={{ fontSize: 11, color: MUTED2, fontWeight: 600 }}>Phone motion · Health Connect · Apple Health</div>
          </div>
        </div>
        <ChevronRight size={18} color={MUTED2} />
      </button>
    </div>
  );
}
