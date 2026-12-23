import { createContext, useContext, useEffect, useState, useMemo } from "react";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { apiJson } from "./lib/api";
import { isNativeApp, syncNativeStepsToday } from "./lib/nativeHealth";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Home, Dumbbell, UtensilsCrossed, TrendingUp, Sparkles } from "lucide-react";

import { today } from "./constants";
import { Onboard } from "./screens/Onboarding";
import { SubScreen } from "./screens/Subscription";
import { Dashboard } from "./screens/Dashboard";
import { Workouts } from "./screens/Workouts";
import { PlanDetail } from "./screens/PlanDetail";
import { LogWorkout } from "./screens/LogWorkout";
import { Diet } from "./screens/Diet";
import { AICoach } from "./screens/AICoach";
import { Profile } from "./screens/Profile";
import { Progress } from "./screens/Progress";
import { Steps } from "./screens/Steps";

// ------- Theme context -------

type ThemeMode = "light" | "dark";
type ThemeCtx = { theme: ThemeMode; toggle: () => void; setTheme: (t: ThemeMode) => void };
const ThemeContext = createContext<ThemeCtx>({ theme: "light", toggle: () => {}, setTheme: () => {} });
export const useTheme = () => useContext(ThemeContext);

function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");

  useEffect(() => {
    const el = document.documentElement;
    if (theme === "dark") el.classList.add("dark");
    else el.classList.remove("dark");
    el.style.colorScheme = theme;
  }, [theme]);

  const ctx = useMemo<ThemeCtx>(() => ({
    theme,
    toggle: () => setThemeState((t) => (t === "dark" ? "light" : "dark")),
    setTheme: setThemeState,
  }), [theme]);

  return <ThemeContext.Provider value={ctx}>{children}</ThemeContext.Provider>;
}

// ------- Bottom nav -------

type ScreenName =
  | "home"
  | "workouts"
  | "plan"
  | "log"
  | "diet"
  | "coach"
  | "profile"
  | "progress"
  | "steps";

function BottomNav({ active, setScreen }: { active: ScreenName; setScreen: (s: ScreenName) => void }) {
  const tabs: { id: ScreenName; label: string; Icon: typeof Home }[] = [
    { id: "home", label: "Home", Icon: Home },
    { id: "workouts", label: "Train", Icon: Dumbbell },
    { id: "diet", label: "Diet", Icon: UtensilsCrossed },
    { id: "progress", label: "Progress", Icon: TrendingUp },
    { id: "coach", label: "Coach", Icon: Sparkles },
  ];
  return (
    <div
      style={{
        position: "fixed",
        bottom: 0,
        left: "50%",
        transform: "translateX(-50%)",
        width: "100%",
        maxWidth: 480,
        background: "var(--fb-card)",
        borderTop: "1px solid var(--fb-border)",
        display: "flex",
        justifyContent: "space-around",
        padding: "4px 6px calc(env(safe-area-inset-bottom, 0px) + 8px)",
        zIndex: 50,
      }}
    >
      {tabs.map((t) => {
        const isActive = active === t.id;
        return (
          <button
            key={t.id}
            data-testid={`tab-${t.id}`}
            onClick={() => setScreen(t.id)}
            style={{
              flex: 1,
              background: "transparent",
              border: "none",
              padding: "4px 0 2px",
              cursor: "pointer",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 4,
              color: isActive ? "var(--fb-primary)" : "var(--fb-muted)",
              transition: "color 0.15s",
            }}
          >
            <div
              style={{
                width: 22,
                height: 3,
                borderRadius: 99,
                background: isActive ? "var(--fb-primary)" : "transparent",
                marginBottom: 2,
              }}
            />
            <t.Icon size={20} strokeWidth={isActive ? 2.4 : 1.9} />
            <span style={{ fontSize: 11, fontWeight: isActive ? 700 : 600, letterSpacing: 0.1 }}>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Loading() {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--fb-bg)",
        color: "var(--fb-text)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div style={{ textAlign: "center" }}>
        <img
          src="./logo.svg"
          alt="FitBharat"
          style={{ width: 56, height: 56, borderRadius: 16, margin: "0 auto 14px", display: "block" }}
        />
        <div style={{ color: "var(--fb-text)", fontWeight: 700, fontSize: 16, letterSpacing: "-0.2px" }}>FitBharat</div>
        <div style={{ marginTop: 6, fontSize: 13, color: "var(--fb-muted)" }}>Loading your dashboard…</div>
      </div>
    </div>
  );
}

function AppInner() {
  const [screen, setScreenState] = useState<ScreenName>("home");
  const [viewPlan, setViewPlan] = useState<any>(null);
  const [selectedDate, setSelectedDate] = useState<string>(today());

  // Bootstrap data: fetch profile first so a new browser establishes one single session cookie before parallel queries fire
  const profileQ = useQuery<any>({ queryKey: ["/api/profile"] });
  const hasSession = profileQ.isFetched;
  const hasProfile = Boolean(profileQ.data?.name);
  const subQ = useQuery<any>({ queryKey: ["/api/subscription"], enabled: hasSession });
  const workoutsQ = useQuery<any[]>({ queryKey: ["/api/workouts"], enabled: hasProfile });
  const weightQ = useQuery<any[]>({ queryKey: ["/api/weight"], enabled: hasProfile });
  const stepsListQ = useQuery<any[]>({ queryKey: ["/api/steps"], enabled: hasProfile });
  const dietQ = useQuery<any[]>({ queryKey: ["/api/diet", selectedDate], enabled: hasProfile });
  const waterQ = useQuery<any>({ queryKey: ["/api/water", selectedDate], enabled: hasProfile });

  const profile = profileQ.data;
  const subscription = subQ.data;
  const log = workoutsQ.data || [];
  const weightEntries = weightQ.data || [];
  const stepEntries = stepsListQ.data || [];
  const dietEntries = dietQ.data || [];
  const waterCount: number = waterQ.data?.glasses ?? 0;

  const todaySteps = useMemo(() => {
    return stepEntries.find((e: any) => e.date === selectedDate)?.steps ?? 0;
  }, [stepEntries, selectedDate]);
  const stepGoal = 8000;

  const setScreen = (s: ScreenName) => {
    setScreenState((prev) => {
      if (prev !== s) {
        try {
          window.history.pushState({ fbScreen: s }, "");
        } catch {}
      }
      return s;
    });
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };

  useEffect(() => {
    try {
      window.history.replaceState({ fbScreen: "home" }, "");
    } catch {}
    const onPop = (e: PopStateEvent) => {
      const target = (e.state?.fbScreen as ScreenName) || "home";
      setScreenState(target);
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (!isNativeApp()) return;
    const runSync = async () => {
      const res = await syncNativeStepsToday(false);
      if (res.ok) {
        queryClient.invalidateQueries({ queryKey: ["/api/steps"] });
      }
    };
    runSync();
    const onVisible = () => {
      if (document.visibilityState === "visible") runSync();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const handleOnboard = async (form: any) => {
    await apiJson("POST", "/api/profile", form);
    await queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
  };
  const handleSubscribed = async (_sub: any) => {
    await queryClient.invalidateQueries({ queryKey: ["/api/subscription"] });
  };
  const setProfile = async (next: any) => {
    await apiJson("PATCH", "/api/profile", next);
    await queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
  };
  const setWater = async (n: number) => {
    await apiJson("POST", "/api/water", { date: selectedDate, glasses: n });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["/api/water", selectedDate] }),
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] }),
    ]);
  };
  const addDietEntry = async (entry: any) => {
    await apiJson("POST", "/api/diet", { ...entry, date: selectedDate });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["/api/diet", selectedDate] }),
      queryClient.invalidateQueries({ queryKey: ["/api/diet/recent"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] }),
    ]);
  };
  const removeDietEntry = async (id: number) => {
    await apiJson("DELETE", `/api/diet/${id}`);
    await queryClient.invalidateQueries({ queryKey: ["/api/diet", selectedDate] });
  };
  const handleWorkoutComplete = async (entry: any) => {
    await apiJson("POST", "/api/workouts", entry);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["/api/workouts"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] }),
    ]);
    setScreen("home");
  };
  const reloadWeight = async () => {
    await queryClient.invalidateQueries({ queryKey: ["/api/weight"] });
  };
  const refreshSteps = async () => {
    await queryClient.invalidateQueries({ queryKey: ["/api/steps"] });
  };

  if (profileQ.isLoading || subQ.isLoading) return <Loading />;

  if (!profile || !profile.name) {
    return <Onboard onDone={handleOnboard} />;
  }

  const subActive = !!(subscription && subscription.expiresAt && !subscription.expired && new Date(subscription.expiresAt) > new Date());
  if (!subActive) {
    return <SubScreen name={profile.name} onSubscribed={handleSubscribed} />;
  }

  let content: JSX.Element;
  switch (screen) {
    case "home":
      content = (
        <Dashboard
          profile={profile}
          log={log}
          water={waterCount}
          setWater={setWater}
          setScreen={setScreen}
          setViewPlan={setViewPlan}
          dietEntries={dietEntries}
          steps={todaySteps}
          stepGoal={stepGoal}
          subscription={subscription}
          weightEntries={weightEntries}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
        />
      );
      break;
    case "workouts":
      content = <Workouts setScreen={setScreen as any} setViewPlan={setViewPlan} />;
      break;
    case "plan":
      content = viewPlan ? (
        <PlanDetail
          plan={viewPlan}
          setScreen={setScreen as any}
          onStart={(activePlan: any) => {
            if (activePlan) setViewPlan(activePlan);
            setScreen("log");
          }}
        />
      ) : (
        <Workouts setScreen={setScreen as any} setViewPlan={setViewPlan} />
      );
      break;
    case "log":
      content = viewPlan ? (
        <LogWorkout plan={viewPlan} setScreen={setScreen as any} onComplete={handleWorkoutComplete} />
      ) : (
        <Workouts setScreen={setScreen as any} setViewPlan={setViewPlan} />
      );
      break;
    case "diet":
      content = <Diet profile={profile} dietEntries={dietEntries} addEntry={addDietEntry} removeEntry={removeDietEntry} />;
      break;
    case "coach":
      content = <AICoach profile={profile} dietEntries={dietEntries} />;
      break;
    case "profile":
      content = <Profile profile={profile} setProfile={setProfile} log={log} subscription={subscription} setScreen={setScreen as any} />;
      break;
    case "progress":
      content = (
        <Progress
          profile={profile}
          log={log}
          weightEntries={weightEntries}
          stepEntries={stepEntries}
          reloadWeight={reloadWeight}
          setScreen={setScreen as any}
        />
      );
      break;
    case "steps":
      content = <Steps setScreen={setScreen as any} todaySteps={todaySteps} stepGoal={stepGoal} refreshSteps={refreshSteps} />;
      break;
    default:
      content = <Dashboard profile={profile} log={log} water={waterCount} setWater={setWater} setScreen={setScreen} setViewPlan={setViewPlan} dietEntries={dietEntries} steps={todaySteps} stepGoal={stepGoal} subscription={subscription} weightEntries={weightEntries} />;
  }

  const showNav = ["home", "workouts", "diet", "progress", "coach"].includes(screen);
  const navActive: ScreenName = (["home", "workouts", "diet", "progress", "coach"].includes(screen) ? screen : "home") as ScreenName;

  return (
    <div
      style={{
        background: "var(--fb-bg)",
        color: "var(--fb-text)",
        minHeight: "100vh",
        fontFamily: "'Plus Jakarta Sans', Inter, system-ui, -apple-system, sans-serif",
        WebkitFontSmoothing: "antialiased",
      }}
    >
      <div
        style={{
          maxWidth: 480,
          margin: "0 auto",
          minHeight: "100vh",
          paddingBottom: showNav ? 88 : 0,
          position: "relative",
          background: "var(--fb-bg)",
        }}
      >
        {content}
        {showNav && <BottomNav active={navActive} setScreen={setScreen} />}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <AppInner />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
