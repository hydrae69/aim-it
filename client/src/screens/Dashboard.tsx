import { useEffect, useState } from "react";
import { Bell, Flame, Play, ChevronRight, Droplet, Footprints, Plus, Minus, TrendingUp, TrendingDown, Activity, Sparkles, RefreshCw } from "lucide-react";
import { LineChart, Line, ResponsiveContainer } from "recharts";
import { calcNutritionTargets } from "@shared/nutrition";
import { apiJson } from "../lib/api";
import { queryClient } from "../lib/queryClient";
import { GoalTimelineFields } from "../components/GoalTimelineFields";
import { NotificationPanel, NotificationToast, AppNotification } from "../components/NotificationPanel";
import {
  T,
  G,
  CARD,
  C2,
  MUTED,
  MUTED2,
  BLUE,
  ORANGE,
  PURPLE,
  RED,
  SECONDARY,
  LEVEL_COLOR,
  DAY_PLAN,
  PLANS,
  calcBMI,
  bmiInfo,
  r1,
  clamp,
  dayGreet,
  initials,
  today,
  localIso,
} from "../constants";

function Ring({ size = 132, stroke = 12, pct, color = "var(--fb-primary)", track = "var(--fb-card-soft)", children }: any) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c - (Math.min(100, pct) / 100) * c;
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} style={{ stroke: track }} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={off}
          className="fb-ring-anim"
          style={{
            stroke: color,
            ["--fb-ring-len" as any]: c,
            ["--fb-ring-offset" as any]: off,
            transition: "stroke-dashoffset 600ms cubic-bezier(.22,.61,.36,1)",
          }}
        />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        {children}
      </div>
    </div>
  );
}

function MacroBar({ label, val, target, color }: any) {
  const pct = clamp(val, target || 1);
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--fb-text)", letterSpacing: "-0.1px" }}>{label}</span>
        <span className="fb-num" style={{ fontSize: 11, color: "var(--fb-muted)", fontWeight: 600 }}>
          <span style={{ color, fontWeight: 700 }}>{Math.round(val)}g</span> / {target}g
        </span>
      </div>
      <div style={{ height: 6, background: "var(--fb-card-soft)", borderRadius: 999, overflow: "hidden" }}>
        <div
          style={{
            height: "100%",
            background: color,
            borderRadius: 999,
            width: pct + "%",
            transition: "width 0.6s cubic-bezier(.22,.61,.36,1)",
          }}
        />
      </div>
    </div>
  );
}

export function Dashboard({ profile, log, water, setWater, setScreen, setViewPlan, dietEntries, steps, stepGoal, subscription, weightEntries, selectedDate, setSelectedDate }: any) {
  const bmiVal = calcBMI(profile.weight, profile.height);
  const bmi = bmiInfo(bmiVal);
  const dayIdx = new Date().getDay();
  const suggested = DAY_PLAN[dayIdx] ? PLANS.find((p) => p.id === DAY_PLAN[dayIdx]) : null;
  const { calTarget, proteinTarget, carbTarget, fatTarget, targetWeight, targetWeeks, currentWeek, weeklyKgPace, isCustomCalories, warning } = calcNutritionTargets(profile);
  const totCal = r1(dietEntries.reduce((a: number, e: any) => a + e.cal, 0));
  const totP = r1(dietEntries.reduce((a: number, e: any) => a + e.protein, 0));
  const totC = r1(dietEntries.reduce((a: number, e: any) => a + e.carbs, 0));
  const totF = r1(dietEntries.reduce((a: number, e: any) => a + e.fat, 0));
  const calPct = clamp(totCal, calTarget);
  const calLeft = Math.max(0, calTarget - Math.round(totCal));
  const over = totCal > calTarget;
  const calColor = over ? "var(--fb-danger)" : "var(--fb-primary)";

  const stepPct = clamp(steps, stepGoal || 10000);
  const planText = subscription?.plan === "daily" ? "Daily plan · ₹10/day" : "Premium · Monthly";
  const streak = profile.streak || 0;

  const sortedW = [...(weightEntries || [])].sort((a: any, b: any) => a.date.localeCompare(b.date));
  const latestW = sortedW[sortedW.length - 1];
  const weekAgoW = sortedW.length >= 2 ? sortedW[Math.max(0, sortedW.length - 7)] : null;
  const wDelta = latestW && weekAgoW ? r1(latestW.weightKg - weekAgoW.weightKg) : 0;
  const sparkData = sortedW.slice(-10).map((w: any) => ({ kg: w.weightKg }));

  const [nudge, setNudge] = useState<{ headline: string; tip: string; ctaLabel: string; ctaScreen: string } | null>(null);
  const [nudgeLoading, setNudgeLoading] = useState(false);
  const [claimingReward, setClaimingReward] = useState(false);
  const [rewardMsg, setRewardMsg] = useState<string | null>(null);
  const needsGoalSetup = profile.targetWeight == null;
  const [goalWeightInput, setGoalWeightInput] = useState<string>(profile.targetWeight != null ? String(profile.targetWeight) : String(targetWeight));
  const [goalWeeksInput, setGoalWeeksInput] = useState<number>(profile.targetWeeks || 12);
  const [savingGoal, setSavingGoal] = useState(false);
  const [editingCal, setEditingCal] = useState(false);
  const [customCalDraft, setCustomCalDraft] = useState<string>(profile.customCalories ? String(profile.customCalories) : String(calTarget));
  const [savingCal, setSavingCal] = useState(false);

  const saveQuickCal = async (val: number | null) => {
    setSavingCal(true);
    try {
      const updated = await apiJson("PATCH", "/api/profile", { customCalories: val });
      if (updated) queryClient.setQueryData(["/api/profile"], updated);
      await queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      setEditingCal(false);
    } finally {
      setSavingCal(false);
    }
  };
  const todayStr = today();
  const workoutsToday = (log || []).filter((w: any) => w.date === todayStr).length;

  const [notifOpen, setNotifOpen] = useState(false);
  const notifStorageKey = `fb_notif_read_${todayStr}`;
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(notifStorageKey) || "[]");
    } catch {
      return [];
    }
  });
  const markNotifRead = (id: string) => {
    setReadNotifIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try { localStorage.setItem(notifStorageKey, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const notifications: AppNotification[] = (() => {
    const list: AppNotification[] = [];
    const loggedWeightToday = sortedW.some((w: any) => w.date === todayStr);
    const prevW = sortedW.filter((w: any) => w.date < todayStr).slice(-1)[0];

    if (!loggedWeightToday) {
      if (prevW) {
        const yesterdayDate = new Date();
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        const yIso = localIso(yesterdayDate);
        const whenLabel = prevW.date === yIso ? "Yesterday" : "Last check-in";
        list.push({
          id: "weight-checkin",
          title: "Daily Weight Check-in",
          body: `${whenLabel} you were ${prevW.weightKg} kg — what about today?`,
          ctaLabel: "Log Today's Weight",
          onAction: () => setScreen("progress"),
          tone: "primary",
          icon: "weight",
        });
      } else {
        list.push({
          id: "weight-checkin",
          title: "Log Your Weight",
          body: `You're currently listed at ${profile.weight} kg. Log today's weight to start tracking weekly progress.`,
          ctaLabel: "Log Weight",
          onAction: () => setScreen("progress"),
          tone: "primary",
          icon: "weight",
        });
      }
    } else if (latestW && prevW) {
      const diff = r1(latestW.weightKg - prevW.weightKg);
      if (diff !== 0) {
        list.push({
          id: "weight-logged-today",
          title: "Weight Updated",
          body: `Today: ${latestW.weightKg} kg (${diff > 0 ? "+" : ""}${diff} kg vs last log). Your daily calories adapted automatically.`,
          tone: "info",
          icon: "weight",
        });
      }
    }

    if (totCal === 0) {
      list.push({
        id: "meal-reminder",
        title: "No Meals Logged Yet",
        body: "Snap a photo of your plate or log your first meal in 5 seconds.",
        ctaLabel: "Log Food",
        onAction: () => setScreen("diet"),
        tone: "secondary",
        icon: "diet",
      });
    } else if (totP < proteinTarget * 0.7) {
      list.push({
        id: "protein-reminder",
        title: "Protein Check",
        body: `You're at ${Math.round(totP)}g / ${proteinTarget}g protein today. Add eggs, paneer, chicken, or dal to stay on track.`,
        ctaLabel: "Add Food",
        onAction: () => setScreen("diet"),
        tone: "warn",
        icon: "diet",
      });
    }

    if ((water || 0) < 6) {
      list.push({
        id: "water-reminder",
        title: "Hydration Reminder",
        body: `You've logged ${water || 0}/8 glasses of water today. Take a quick sip!`,
        ctaLabel: "+1 Glass",
        onAction: () => setWater((water || 0) + 1),
        tone: "info",
        icon: "water",
      });
    }

    if (workoutsToday === 0 && suggested) {
      list.push({
        id: "workout-reminder",
        title: "Today's Workout Split",
        body: `${suggested.name} (${suggested.dur}) is lined up for today.`,
        ctaLabel: "Start Workout",
        onAction: () => setScreen("train"),
        tone: "primary",
        icon: "workout",
      });
    }

    if ((steps || 0) < (stepGoal || 10000) * 0.5) {
      list.push({
        id: "steps-reminder",
        title: "Keep Moving",
        body: `${(steps || 0).toLocaleString()} / ${(stepGoal || 10000).toLocaleString()} steps today. A 15-min walk adds ~1,500 steps.`,
        ctaLabel: "Update Steps",
        onAction: () => setScreen("steps"),
        tone: "secondary",
        icon: "steps",
      });
    }

    list.push({
      id: "weekly-goal-info",
      title: `Week ${currentWeek} of ${targetWeeks}`,
      body: `Target: ${calTarget.toLocaleString()} kcal/day & ${proteinTarget}g protein toward ${targetWeight} kg.`,
      tone: "primary",
      icon: "goal",
    });

    if (streak > 0 && streak < 30) {
      list.push({
        id: "streak-milestone",
        title: `${streak}-Day Streak`,
        body: `${30 - streak} more days to unlock 1 free month of FitBharat Pro!`,
        tone: "warn",
        icon: "streak",
      });
    }

    return list;
  })();

  const unreadCount = notifications.filter((n) => !readNotifIds.includes(n.id)).length;
  const markAllNotifsRead = () => {
    const allIds = notifications.map((n) => n.id);
    setReadNotifIds(allIds);
    try { localStorage.setItem(notifStorageKey, JSON.stringify(allIds)); } catch {}
  };

  const [activeToast, setActiveToast] = useState<AppNotification | null>(null);
  useEffect(() => {
    const top = notifications.find((n) => !readNotifIds.includes(n.id));
    if (!top) return;
    try {
      const toastKey = `fb_toast_shown_${todayStr}`;
      if (!localStorage.getItem(toastKey)) {
        localStorage.setItem(toastKey, "1");
        setActiveToast(top);
      }
      const osKey = `fb_os_notif_${todayStr}`;
      if (typeof window !== "undefined" && "Notification" in window && window.Notification.permission === "granted" && !localStorage.getItem(osKey)) {
        localStorage.setItem(osKey, "1");
        new window.Notification(top.title, { body: top.body, icon: "/logo.svg" });
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const previewTarget = calcNutritionTargets({
    ...profile,
    targetWeight: Number(goalWeightInput) || targetWeight,
    targetWeeks: goalWeeksInput,
  });

  const saveGoalTimeline = async () => {
    setSavingGoal(true);
    try {
      const updated = await apiJson("PATCH", "/api/profile", {
        targetWeight: Number(goalWeightInput) || targetWeight,
        targetWeeks: Math.max(1, Math.min(52, Math.round(Number(goalWeeksInput) || 12))),
      });
      if (updated) queryClient.setQueryData(["/api/profile"], updated);
      await queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
    } finally {
      setSavingGoal(false);
    }
  };

  const claimStreakReward = async () => {
    setClaimingReward(true);
    setRewardMsg(null);
    try {
      await apiJson("POST", "/api/subscription/claim-streak-reward");
      queryClient.invalidateQueries({ queryKey: ["/api/subscription"] });
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      setRewardMsg("1 free month of FitBharat Pro added to your account!");
    } catch (e: any) {
      setRewardMsg(e?.message || "Keep building your 30-day streak!");
    } finally {
      setClaimingReward(false);
    }
  };

  const fetchNudge = async () => {
    setNudgeLoading(true);
    try {
      const data = await apiJson<any>("POST", "/api/ai/nudge", {
        profile,
        dietSummary: { cal: Math.round(totCal), protein: Math.round(totP) },
        workoutsToday,
        steps: steps || 0,
        hour: new Date().getHours(),
      });
      if (data?.headline) setNudge(data);
    } catch {
      // Keep local fallback quietly if offline/unconfigured
    } finally {
      setNudgeLoading(false);
    }
  };

  useEffect(() => {
    fetchNudge();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div style={{ paddingBottom: 8, background: "var(--fb-bg)" }}>
      <NotificationToast
        notification={activeToast}
        onDismiss={() => setActiveToast(null)}
      />
      <NotificationPanel
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        readIds={readNotifIds}
        onMarkRead={markNotifRead}
        onMarkAllRead={markAllNotifsRead}
      />
      {/* ---------- Top bar ---------- */}
      {/* ---------- Top Brand & Week Strip ---------- */}
      <div style={{ padding: "18px 20px 14px", borderBottom: "1px solid var(--fb-border)", background: "var(--fb-card)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <button
            data-testid="button-open-profile"
            onClick={() => setScreen("profile")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 11,
              background: "transparent",
              border: "none",
              padding: 0,
              cursor: "pointer",
              color: "var(--fb-text)",
              textAlign: "left",
            }}
          >
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: "var(--fb-primary)",
                color: "var(--fb-on-primary)",
                fontWeight: 800,
                fontSize: 15,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                letterSpacing: 0.4,
                overflow: "hidden",
              }}
            >
              {profile.avatarUrl ? (
                <img src={profile.avatarUrl} alt={profile.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                initials(profile.name).toUpperCase()
              )}
            </div>
            <div>
              <div style={{ fontSize: 11, color: "var(--fb-muted)", fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase" }}>
                {dayGreet()}
              </div>
              <div data-testid="text-greeting-name" style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-0.3px", color: "var(--fb-text)" }}>
                {profile.name.split(" ")[0]}
              </div>
            </div>
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              onClick={() => document.getElementById("streak-reward-card")?.scrollIntoView({ behavior: "smooth", block: "center" })}
              title="30-day streak unlocks 1 month free"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "6px 10px",
                borderRadius: 10,
                border: "none",
                background: "var(--fb-secondary-soft)",
                color: "var(--fb-secondary)",
                fontSize: 12,
                fontWeight: 800,
                cursor: "pointer",
                userSelect: "none",
              }}
            >
              <Flame size={14} strokeWidth={2.5} />
              <span className="fb-num">{streak}d</span>
            </button>
            <button
              type="button"
              data-testid="button-notifications"
              aria-label="Open notifications"
              onClick={() => setNotifOpen(true)}
              style={{
                position: "relative",
                width: 36,
                height: 36,
                borderRadius: 10,
                background: "var(--fb-card-soft)",
                border: "1px solid var(--fb-border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                color: "var(--fb-text-2)",
              }}
            >
              <Bell size={16} strokeWidth={2} />
              {unreadCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: -4,
                    right: -4,
                    minWidth: 16,
                    height: 16,
                    padding: "0 4px",
                    borderRadius: 99,
                    background: "var(--fb-danger)",
                    color: "var(--fb-on-primary)",
                    fontSize: 10,
                    fontWeight: 800,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    lineHeight: 1,
                  }}
                >
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 7-day week calendar strip (clickable to inspect any day's logs) */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
          {Array.from({ length: 7 }, (_, i) => {
            const now = new Date();
            const mondayOffset = (now.getDay() + 6) % 7;
            const d = new Date(now);
            d.setDate(now.getDate() - mondayOffset + i);
            const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
            const isToday = d.toDateString() === now.toDateString();
            const isSelected = (selectedDate || todayStr) === iso;
            const hasWorkout = (log || []).some((w: any) => w.date === iso);
            const dayName = d.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 2);
            return (
              <button
                key={i}
                type="button"
                onClick={() => setSelectedDate?.(iso)}
                style={{
                  textAlign: "center",
                  padding: "7px 0 5px",
                  borderRadius: 10,
                  border: isToday && !isSelected ? "1px solid var(--fb-primary)" : "1px solid transparent",
                  background: isSelected ? "var(--fb-primary)" : "transparent",
                  color: isSelected ? "var(--fb-on-primary)" : "var(--fb-muted)",
                  cursor: "pointer",
                  userSelect: "none",
                }}
              >
                <div style={{ fontSize: 10, fontWeight: 700, opacity: isSelected ? 0.9 : 0.75 }}>{dayName}</div>
                <div className="fb-num" style={{ fontSize: 13, fontWeight: 800, marginTop: 2, color: isSelected ? "var(--fb-on-primary)" : "var(--fb-text)" }}>
                  {d.getDate()}
                </div>
                <div style={{ width: 4, height: 4, borderRadius: 99, margin: "3px auto 0", background: hasWorkout ? (isSelected ? "var(--fb-on-primary)" : "var(--fb-primary)") : "transparent" }} />
              </button>
            );
          })}
        </div>
        {selectedDate && selectedDate !== todayStr && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 10, padding: "7px 10px", borderRadius: 10, background: "var(--fb-primary-soft)", fontSize: 12 }}>
            <span style={{ fontWeight: 700, color: "var(--fb-primary)" }}>Viewing {new Date(selectedDate + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</span>
            <button type="button" onClick={() => setSelectedDate?.(todayStr)} style={{ background: "var(--fb-primary)", color: "var(--fb-on-primary)", border: "none", borderRadius: 8, padding: "4px 10px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>Back to Today</button>
          </div>
        )}
      </div>

      <div style={{ padding: "16px 20px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
        {/* ---------- Quick Action Strip ---------- */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          {[
            { label: "Log Meal", sub: "Track kcal", color: "var(--fb-primary)", bg: "var(--fb-primary-soft)", screen: "diet" },
            { label: "Workouts", sub: "Start train", color: "var(--fb-secondary)", bg: "var(--fb-secondary-soft)", screen: "workouts" },
            { label: "AI Coach", sub: "Ask anything", color: "var(--fb-info)", bg: "var(--fb-card-soft)", screen: "coach" },
          ].map((q) => (
            <button
              key={q.label}
              className="fb-card-interactive"
              onClick={() => setScreen(q.screen)}
              style={{
                background: "var(--fb-card)",
                border: "1px solid var(--fb-border)",
                borderRadius: 14,
                padding: "11px 10px",
                textAlign: "left",
                cursor: "pointer",
                boxShadow: "var(--fb-shadow-sm)",
              }}
            >
              <div style={{ width: 8, height: 8, borderRadius: 99, background: q.color, marginBottom: 7 }} />
              <div style={{ fontSize: 13, fontWeight: 800, color: "var(--fb-text)", letterSpacing: "-0.1px" }}>{q.label}</div>
              <div style={{ fontSize: 11, color: "var(--fb-muted)", fontWeight: 500 }}>{q.sub}</div>
            </button>
          ))}
        </div>

        {/* ---------- Proactive Coach Check-in ---------- */}
        <div
          className="fb-card-interactive"
          style={{
            background: "var(--fb-card)",
            border: "1px solid var(--fb-border)",
            borderLeft: "3px solid var(--fb-primary)",
            borderRadius: 14,
            padding: "13px 14px",
            boxShadow: "var(--fb-shadow-sm)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 800, color: "var(--fb-primary)", letterSpacing: "0.05em", textTransform: "uppercase" }}>
              <Sparkles size={13} /> Coach Check-in
            </div>
            <button
              onClick={fetchNudge}
              disabled={nudgeLoading}
              aria-label="Refresh coach nudge"
              style={{ background: "transparent", border: "none", color: "var(--fb-muted)", cursor: "pointer", padding: 2, display: "flex", alignItems: "center" }}
            >
              <RefreshCw size={13} className={nudgeLoading ? "spin" : ""} />
            </button>
          </div>
          <div style={{ fontSize: 14, fontWeight: 800, color: "var(--fb-text)", marginBottom: 3 }}>
            {nudge?.headline || `${Math.max(0, proteinTarget - Math.round(totP))}g protein left for today`}
          </div>
          <div style={{ fontSize: 12.5, color: "var(--fb-text-2)", lineHeight: 1.45, marginBottom: 10 }}>
            {nudge?.tip || `You have ${calLeft.toLocaleString()} kcal left. Add paneer, soya chunks, or eggs to stay on track for your goal.`}
          </div>
          <button
            onClick={() => setScreen(nudge?.ctaScreen || "diet")}
            style={{
              background: "var(--fb-primary-soft)",
              color: "var(--fb-primary)",
              border: "none",
              borderRadius: 8,
              padding: "6px 12px",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {nudge?.ctaLabel || "Log Meal"} →
          </button>
        </div>

        {/* ---------- 30-Day Streak = Free Month Challenge ---------- */}
        <div
          id="streak-reward-card"
          style={{
            background: "var(--fb-card)",
            border: "1px solid var(--fb-border)",
            borderRadius: 14,
            padding: "12px 14px",
            boxShadow: "var(--fb-shadow-sm)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "var(--fb-text)" }}>30-Day Streak = 1 Month Free</div>
            <div className="fb-num" style={{ fontSize: 11.5, fontWeight: 800, color: streak >= 30 ? "var(--fb-primary)" : "var(--fb-secondary)" }}>
              {Math.min(streak, 30)} / 30 days
            </div>
          </div>
          <div style={{ height: 6, background: "var(--fb-card-soft)", borderRadius: 99, overflow: "hidden", marginBottom: streak >= 30 || rewardMsg ? 8 : 0 }}>
            <div style={{ height: "100%", width: `${Math.min(100, (streak / 30) * 100)}%`, background: streak >= 30 ? "var(--fb-primary)" : "var(--fb-secondary)", borderRadius: 99, transition: "width 0.4s" }} />
          </div>
          {streak >= 30 && (
            <button
              onClick={claimStreakReward}
              disabled={claimingReward}
              style={{ width: "100%", background: "var(--fb-primary)", color: "var(--fb-on-primary)", border: "none", borderRadius: 10, padding: "9px 12px", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
            >
              {claimingReward ? "Claiming..." : "Claim 1 Free Month of Pro"}
            </button>
          )}
          {rewardMsg && <div style={{ fontSize: 11.5, color: "var(--fb-primary)", fontWeight: 600, marginTop: 4 }}>{rewardMsg}</div>}
        </div>

        {/* ---------- Goal Timeline Setup (shown once if targetWeight not yet set) ---------- */}
        {needsGoalSetup && (
          <div
            className="fb-fade-up"
            style={{
              background: "var(--fb-card)",
              border: "1.5px solid var(--fb-primary)",
              borderRadius: 18,
              padding: 16,
              boxShadow: "var(--fb-shadow-sm)",
            }}
          >
            <div style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 11, color: "var(--fb-primary)", fontWeight: 800, letterSpacing: "0.06em" }}>
                SET YOUR GOAL TIMELINE
              </div>
              <div style={{ fontSize: 12.5, color: "var(--fb-muted)", marginTop: 2 }}>
                Choose your target weight and how many weeks or months you want to take. You can update this anytime in Profile.
              </div>
            </div>
            <GoalTimelineFields
              currentWeight={Number(profile.weight) || 70}
              goal={profile.goal || "lose"}
              targetWeight={goalWeightInput}
              targetWeeks={goalWeeksInput}
              onTargetWeightChange={setGoalWeightInput}
              onTargetWeeksChange={setGoalWeeksInput}
            />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, gap: 10 }}>
              <div style={{ fontSize: 11.5, color: "var(--fb-text-2)", fontWeight: 600 }}>
                {previewTarget.weeklyKgPace === 0 ? "Maintain weight" : `${previewTarget.weeklyKgPace > 0 ? "+" : ""}${previewTarget.weeklyKgPace} kg/wk`} ·{" "}
                <span style={{ color: "var(--fb-primary)", fontWeight: 800 }}>{previewTarget.calTarget.toLocaleString()} kcal/day</span>
              </div>
              <button
                type="button"
                disabled={savingGoal}
                onClick={saveGoalTimeline}
                style={{
                  background: "var(--fb-primary)",
                  color: "var(--fb-on-primary)",
                  border: "none",
                  borderRadius: 10,
                  padding: "8px 14px",
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  flexShrink: 0,
                  opacity: savingGoal ? 0.6 : 1,
                }}
              >
                {savingGoal ? "Saving..." : "Save Timeline"}
              </button>
            </div>
          </div>
        )}

        {/* ---------- Hero Nutrition Card ---------- */}
        <div
          className="fb-fade-up fb-card-interactive"
          style={{
            background: "var(--fb-card)",
            border: "1px solid var(--fb-border)",
            borderRadius: 18,
            padding: 18,
            boxShadow: "var(--fb-shadow-sm)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 11, color: "var(--fb-muted)", fontWeight: 700, letterSpacing: "0.06em" }}>
                DAILY NUTRITION · WEEK {currentWeek}/{targetWeeks}
              </div>
              <div style={{ fontSize: 13, color: "var(--fb-text-2)", marginTop: 2 }}>
                Goal <span className="fb-num" style={{ color: "var(--fb-text)", fontWeight: 800 }}>{calTarget.toLocaleString()}</span> kcal
                <button
                  type="button"
                  onClick={() => {
                    setCustomCalDraft(profile.customCalories ? String(profile.customCalories) : String(calTarget));
                    setEditingCal((v) => !v);
                  }}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    marginLeft: 6,
                    fontSize: 11.5,
                    color: "var(--fb-primary)",
                    fontWeight: 700,
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  {isCustomCalories ? "Custom · Edit" : "Customize"}
                </button>
              </div>
              {editingCal && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                  <input
                    type="number"
                    min={1200}
                    max={6000}
                    step={50}
                    value={customCalDraft}
                    onChange={(e) => setCustomCalDraft(e.target.value)}
                    style={{
                      width: 96,
                      padding: "5px 8px",
                      borderRadius: 8,
                      border: "1px solid var(--fb-border)",
                      background: "var(--fb-card-soft)",
                      color: "var(--fb-text)",
                      fontSize: 12.5,
                      fontWeight: 700,
                    }}
                  />
                  <button
                    type="button"
                    disabled={savingCal || !customCalDraft || Number(customCalDraft) < 1200}
                    onClick={() => saveQuickCal(Math.round(Number(customCalDraft)))}
                    style={{
                      background: "var(--fb-primary)",
                      color: "var(--fb-on-primary)",
                      border: "none",
                      borderRadius: 8,
                      padding: "6px 10px",
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      opacity: savingCal ? 0.6 : 1,
                    }}
                  >
                    Apply
                  </button>
                  {isCustomCalories && (
                    <button
                      type="button"
                      disabled={savingCal}
                      onClick={() => saveQuickCal(null)}
                      style={{
                        background: "var(--fb-card-soft)",
                        color: "var(--fb-muted)",
                        border: "1px solid var(--fb-border)",
                        borderRadius: 8,
                        padding: "6px 9px",
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Auto
                    </button>
                  )}
                </div>
              )}
              {warning && (
                <div style={{ fontSize: 11, color: "var(--fb-warn)", fontWeight: 700, marginTop: 6, lineHeight: 1.35 }}>
                  {warning}
                </div>
              )}
            </div>
            <button
              data-testid="button-add-food"
              onClick={() => setScreen("diet")}
              style={{
                background: "var(--fb-primary)",
                color: "var(--fb-on-primary)",
                border: "none",
                borderRadius: 10,
                padding: "8px 12px",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <Plus size={14} strokeWidth={2.5} /> Log Food
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 16 }}>
            <Ring size={118} stroke={10} pct={calPct} color={calColor}>
              <div className="fb-num" style={{ fontSize: 26, fontWeight: 800, color: "var(--fb-text)", lineHeight: 1, letterSpacing: "-0.5px" }}>
                {over ? Math.round(totCal - calTarget).toLocaleString() : calLeft.toLocaleString()}
              </div>
              <div style={{ fontSize: 10.5, color: "var(--fb-muted)", fontWeight: 700, marginTop: 4 }}>
                {over ? "OVER" : "LEFT"}
              </div>
            </Ring>
            <div style={{ flex: 1, display: "grid", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", paddingBottom: 6, borderBottom: "1px solid var(--fb-border)" }}>
                <span style={{ fontSize: 12, color: "var(--fb-muted)", fontWeight: 600 }}>Eaten</span>
                <span className="fb-num" style={{ fontSize: 16, fontWeight: 800, color: "var(--fb-text)" }}>{Math.round(totCal).toLocaleString()} kcal</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", paddingBottom: 6, borderBottom: "1px solid var(--fb-border)" }}>
                <span style={{ fontSize: 12, color: "var(--fb-muted)", fontWeight: 600 }}>Burned</span>
                <span className="fb-num" style={{ fontSize: 16, fontWeight: 800, color: "var(--fb-secondary)" }}>~{Math.round((steps || 0) * 0.04).toLocaleString()} kcal</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontSize: 12, color: "var(--fb-muted)", fontWeight: 600 }}>Steps</span>
                <span className="fb-num" style={{ fontSize: 14, fontWeight: 700, color: "var(--fb-primary)" }}>{(steps || 0).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* 3-column compact macro grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
            {[
              { label: "Protein", val: totP, target: proteinTarget, color: "var(--fb-protein)" },
              { label: "Carbs", val: totC, target: carbTarget, color: "var(--fb-carbs)" },
              { label: "Fat", val: totF, target: fatTarget, color: "var(--fb-fat)" },
            ].map((m) => (
              <div key={m.label} style={{ background: "var(--fb-card-soft)", borderRadius: 12, padding: "9px 10px" }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: "var(--fb-muted)", marginBottom: 3 }}>{m.label}</div>
                <div className="fb-num" style={{ fontSize: 12.5, fontWeight: 800, color: "var(--fb-text)", marginBottom: 6 }}>
                  {Math.round(m.val)}<span style={{ fontSize: 10.5, color: "var(--fb-muted)", fontWeight: 600 }}>/{m.target}g</span>
                </div>
                <div style={{ height: 4, background: "var(--fb-border)", borderRadius: 99, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: clamp(m.val, m.target || 1) + "%", background: m.color, borderRadius: 99 }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ---------- Streak banner ---------- */}
        {streak > 0 && (
          <div
            style={{
              background: "linear-gradient(120deg, color-mix(in srgb, var(--fb-warn) 14%, var(--fb-card)) 0%, var(--fb-card) 70%)",
              border: "1px solid var(--fb-border)",
              borderRadius: 16,
              padding: "12px 16px",
              display: "flex",
              alignItems: "center",
              gap: 12,
              boxShadow: "var(--fb-shadow-sm)",
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                background: "color-mix(in srgb, var(--fb-warn) 22%, transparent)",
                color: "var(--fb-warn)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Flame size={18} strokeWidth={2.4} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "var(--fb-text)", letterSpacing: "-0.2px" }}>
                <span className="fb-num">{streak}</span>-day streak
              </div>
              <div style={{ fontSize: 12, color: "var(--fb-muted)", fontWeight: 500 }}>Keep it going — consistency wins.</div>
            </div>
          </div>
        )}

        {/* ---------- Quick stats: Steps + Water ---------- */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <button
            data-testid="card-steps"
            className="fb-card-interactive"
            onClick={() => setScreen("steps")}
            style={{
              background: "var(--fb-card)",
              border: "1px solid var(--fb-border)",
              borderRadius: 20,
              padding: 16,
              cursor: "pointer",
              textAlign: "left",
              boxShadow: "var(--fb-shadow-sm)",
              display: "flex",
              flexDirection: "column",
              gap: 10,
              color: "var(--fb-text)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  background: "var(--fb-secondary-soft)",
                  color: "var(--fb-secondary)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Footprints size={16} strokeWidth={2.4} />
              </div>
              <span className="fb-num" style={{ fontSize: 11, color: "var(--fb-muted)", fontWeight: 600 }}>
                {Math.round(stepPct)}%
              </span>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "var(--fb-muted)", fontWeight: 700, letterSpacing: "0.06em" }}>STEPS</div>
              <div className="fb-num" style={{ fontSize: 22, fontWeight: 800, color: "var(--fb-text)", letterSpacing: "-0.3px", marginTop: 2 }}>
                {steps.toLocaleString()}
              </div>
              <div className="fb-num" style={{ fontSize: 12, color: "var(--fb-muted)" }}>of {(stepGoal || 10000).toLocaleString()}</div>
            </div>
            <div style={{ height: 5, background: "var(--fb-card-soft)", borderRadius: 999, overflow: "hidden" }}>
              <div
                style={{
                  height: "100%",
                  background: "var(--fb-secondary)",
                  borderRadius: 999,
                  width: stepPct + "%",
                  transition: "width 0.6s cubic-bezier(.22,.61,.36,1)",
                }}
              />
            </div>
          </button>

          <div
            style={{
              background: "var(--fb-card)",
              border: "1px solid var(--fb-border)",
              borderRadius: 20,
              padding: 16,
              boxShadow: "var(--fb-shadow-sm)",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  background: "color-mix(in srgb, var(--fb-info) 14%, transparent)",
                  color: "var(--fb-info)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Droplet size={16} strokeWidth={2.4} />
              </div>
              <div style={{ display: "flex", gap: 4 }}>
                <button
                  data-testid="button-water-minus"
                  onClick={() => setWater(Math.max(0, water - 1))}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 999,
                    background: "var(--fb-card-soft)",
                    color: "var(--fb-text-2)",
                    border: "1px solid var(--fb-border)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <Minus size={12} strokeWidth={2.5} />
                </button>
                <button
                  data-testid="button-water-plus"
                  onClick={() => setWater(Math.min(12, water + 1))}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 999,
                    background: "var(--fb-primary)",
                    color: "var(--fb-on-primary)",
                    border: "none",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <Plus size={12} strokeWidth={2.5} />
                </button>
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "var(--fb-muted)", fontWeight: 700, letterSpacing: "0.06em" }}>WATER</div>
              <div className="fb-num" style={{ fontSize: 22, fontWeight: 800, color: "var(--fb-text)", letterSpacing: "-0.3px", marginTop: 2 }}>
                {water}
                <span style={{ fontSize: 13, color: "var(--fb-muted)", fontWeight: 600 }}> / 8</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--fb-muted)" }}>glasses</div>
            </div>
            <div style={{ display: "flex", gap: 3 }}>
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    height: 5,
                    borderRadius: 999,
                    background: i < water ? "var(--fb-info)" : "var(--fb-card-soft)",
                    transition: "background 0.2s",
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* ---------- Today's workout ---------- */}
        {suggested ? (
          <div
            style={{
              background: "var(--fb-card)",
              border: "1px solid var(--fb-border)",
              borderRadius: 20,
              overflow: "hidden",
              boxShadow: "var(--fb-shadow)",
            }}
          >
            <div
              style={{
                background: `linear-gradient(120deg, ${suggested.grad?.[0] || "#00B884"} 0%, ${suggested.grad?.[1] || "#5B7CFA"} 100%)`,
                padding: "16px 18px 14px",
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div
                aria-hidden
                style={{
                  position: "absolute",
                  right: -10,
                  top: -10,
                  fontSize: 88,
                  opacity: 0.18,
                  filter: "saturate(0.9)",
                  lineHeight: 1,
                }}
              >
                {suggested.emoji}
              </div>
              <div style={{ position: "relative" }}>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.85)", fontWeight: 700, letterSpacing: "0.08em", marginBottom: 6 }}>TODAY'S WORKOUT</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: "#fff", letterSpacing: "-0.3px", marginBottom: 4 }}>{suggested.name}</div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.85)", fontWeight: 500 }}>{suggested.tag}</div>
              </div>
            </div>
            <div style={{ padding: "14px 18px 16px" }}>
              <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
                <span style={T.tag}>⏱ {suggested.dur}</span>
                <span style={{ ...T.tag, color: LEVEL_COLOR[suggested.level] || "var(--fb-muted)", background: "var(--fb-card-soft)" }}>{suggested.level}</span>
                <span style={T.tag}>{suggested.exercises.length} exercises</span>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  data-testid="button-start-today"
                  onClick={() => { setViewPlan(suggested); setScreen("log"); }}
                  style={{
                    ...T.btn,
                    flex: 1,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                  }}
                >
                  <Play size={16} strokeWidth={2.5} fill="currentColor" /> Start workout
                </button>
                <button
                  onClick={() => { setViewPlan(suggested); setScreen("plan"); }}
                  style={{
                    background: "var(--fb-primary-soft)",
                    color: "var(--fb-primary)",
                    border: "none",
                    borderRadius: 999,
                    padding: "13px 22px",
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: "pointer",
                  }}
                >
                  View
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            style={{
              background: "var(--fb-card)",
              border: "1px solid var(--fb-border)",
              borderRadius: 20,
              padding: 24,
              textAlign: "center",
              boxShadow: "var(--fb-shadow-sm)",
            }}
          >
            <div style={{ fontSize: 36, marginBottom: 10 }}>😴</div>
            <div style={{ fontWeight: 800, fontSize: 17, marginBottom: 4 }}>Rest day</div>
            <div style={{ color: "var(--fb-muted)", fontSize: 13, lineHeight: 1.5 }}>Muscles grow during rest. Eat well and sleep right.</div>
          </div>
        )}

        {/* ---------- Weight trend + BMI ---------- */}
        <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 12 }}>
          <button
            onClick={() => setScreen("progress")}
            style={{
              background: "var(--fb-card)",
              border: "1px solid var(--fb-border)",
              borderRadius: 20,
              padding: 16,
              boxShadow: "var(--fb-shadow-sm)",
              cursor: "pointer",
              textAlign: "left",
              color: "var(--fb-text)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontSize: 11, color: "var(--fb-muted)", fontWeight: 700, letterSpacing: "0.06em" }}>WEIGHT</div>
              {wDelta !== 0 && (
                <div
                  className="fb-num"
                  style={{
                    fontSize: 11,
                    color: wDelta < 0 ? "var(--fb-success)" : "var(--fb-warn)",
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 2,
                  }}
                >
                  {wDelta < 0 ? <TrendingDown size={12} /> : <TrendingUp size={12} />}
                  {wDelta > 0 ? "+" : ""}{wDelta} kg
                </div>
              )}
            </div>
            <div>
              <span className="fb-num" style={{ fontSize: 26, fontWeight: 800, color: "var(--fb-text)", letterSpacing: "-0.5px" }}>
                {latestW ? r1(latestW.weightKg) : profile.weight}
              </span>
              <span style={{ fontSize: 13, color: "var(--fb-muted)", fontWeight: 600, marginLeft: 4 }}>kg</span>
            </div>
            <div style={{ height: 32, marginTop: -4 }}>
              {sparkData.length >= 2 ? (
                <ResponsiveContainer>
                  <LineChart data={sparkData}>
                    <Line type="monotone" dataKey="kg" stroke="#00B884" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ fontSize: 11, color: "var(--fb-muted)" }}>Log weight to see trend</div>
              )}
            </div>
          </button>

          <div
            style={{
              background: "var(--fb-card)",
              border: "1px solid var(--fb-border)",
              borderRadius: 20,
              padding: 16,
              boxShadow: "var(--fb-shadow-sm)",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ fontSize: 11, color: "var(--fb-muted)", fontWeight: 700, letterSpacing: "0.06em" }}>BMI</div>
              <Activity size={14} color="var(--fb-muted)" />
            </div>
            <div className="fb-num" style={{ fontSize: 26, fontWeight: 800, color: bmi.color, lineHeight: 1, letterSpacing: "-0.5px" }}>
              {bmiVal}
            </div>
            <div style={{ fontSize: 12, color: bmi.color, fontWeight: 700 }}>{bmi.label}</div>
            <div style={{ fontSize: 11, color: "var(--fb-muted)", lineHeight: 1.4 }}>{bmi.desc}</div>
          </div>
        </div>

        {/* ---------- View progress link ---------- */}
        <button
          data-testid="button-view-progress"
          className="fb-card-interactive"
          onClick={() => setScreen("progress")}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            background: "var(--fb-card)",
            border: "1px solid var(--fb-border)",
            borderRadius: 16,
            padding: "14px 16px",
            cursor: "pointer",
            color: "var(--fb-text)",
            boxShadow: "var(--fb-shadow-sm)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: "var(--fb-primary-soft)",
                color: "var(--fb-primary)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <TrendingUp size={18} strokeWidth={2.4} />
            </div>
            <div style={{ textAlign: "left" }}>
              <div style={{ fontSize: 14, fontWeight: 800, letterSpacing: "-0.2px" }}>View full progress</div>
              <div style={{ fontSize: 12, color: "var(--fb-muted)", fontWeight: 500 }}>Weight, workouts, weekly stats</div>
            </div>
          </div>
          <ChevronRight size={20} color="var(--fb-muted)" />
        </button>

        {/* ---------- Plan badge ---------- */}
        <div
          style={{
            display: "inline-flex",
            alignSelf: "center",
            alignItems: "center",
            gap: 6,
            background: "var(--fb-card-soft)",
            border: "1px solid var(--fb-border)",
            borderRadius: 999,
            padding: "6px 12px",
            color: "var(--fb-text-2)",
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          <div style={{ width: 6, height: 6, background: "var(--fb-primary)", borderRadius: "50%" }} />
          {planText}
        </div>
      </div>
    </div>
  );
}
