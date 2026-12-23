export type Gender = "male" | "female" | "other";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active";
export type FitnessGoal = "lose" | "gain" | "fit";

export interface NutritionProfileInput {
  weight?: number | string | null;
  height?: number | string | null;
  age?: number | string | null;
  goal?: string | null;
  gender?: string | null;
  activityLevel?: string | null;
  targetWeight?: number | string | null;
  targetWeeks?: number | string | null;
  customCalories?: number | string | null;
  joinedAt?: string | null;
}

export interface NutritionTargets {
  bmr: number;
  tdee: number;
  calTarget: number;
  proteinTarget: number;
  carbTarget: number;
  fatTarget: number;
  targetWeight: number;
  targetWeeks: number;
  currentWeek: number;
  weeklyKgPace: number;
  dailyDelta: number;
  isCustomCalories: boolean;
  warning: string | null;
}

const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

/**
 * Compute personalized, weekly-adaptive daily calorie and macro targets using Mifflin-St Jeor BMR,
 * activity multiplier, and the user's target body weight + timeline (in weeks).
 */
export function calcNutritionTargets(p: NutritionProfileInput | null | undefined): NutritionTargets {
  const weight = Math.max(30, Math.min(250, Number(p?.weight) || 70));
  const height = Math.max(120, Math.min(230, Number(p?.height) || 170));
  const age = Math.max(13, Math.min(90, Number(p?.age) || 26));
  const gender: Gender = p?.gender === "female" ? "female" : p?.gender === "other" ? "other" : "male";
  const activity: ActivityLevel =
    p?.activityLevel === "sedentary" ||
    p?.activityLevel === "light" ||
    p?.activityLevel === "moderate" ||
    p?.activityLevel === "active"
      ? p.activityLevel
      : "moderate";
  const goal: FitnessGoal = p?.goal === "lose" ? "lose" : p?.goal === "gain" ? "gain" : "fit";

  const targetWeeks = Math.max(2, Math.min(52, Math.round(Number(p?.targetWeeks) || 12)));
  const defaultTargetW = goal === "lose" ? Math.max(40, weight - 5) : goal === "gain" ? weight + 4 : weight;
  const parsedTargetW = Number(p?.targetWeight);
  const targetWeight = parsedTargetW > 30 && parsedTargetW <= 250 ? parsedTargetW : defaultTargetW;

  let currentWeek = 1;
  if (p?.joinedAt) {
    const startMs = new Date(p.joinedAt).getTime();
    if (!Number.isNaN(startMs)) {
      const daysElapsed = Math.max(0, Math.floor((Date.now() - startMs) / 86_400_000));
      currentWeek = Math.min(targetWeeks, Math.floor(daysElapsed / 7) + 1);
    }
  }
  const weeksRemaining = Math.max(1, targetWeeks - currentWeek + 1);

  const genderOffset = gender === "female" ? -161 : gender === "other" ? -78 : 5;
  const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + genderOffset);
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIER[activity]);

  const rawDelta = ((targetWeight - weight) * 7700) / (weeksRemaining * 7);
  let dailyDelta = 0;
  if (goal === "lose") {
    dailyDelta = Math.round(Math.max(-850, Math.min(-200, rawDelta < 0 ? rawDelta : -450)));
  } else if (goal === "gain") {
    dailyDelta = Math.round(Math.min(600, Math.max(150, rawDelta > 0 ? rawDelta : 350)));
  }

  const rawCal = Math.max(1300, tdee + dailyDelta);
  const autoCalTarget = Math.round(rawCal / 10) * 10;
  const parsedCustom = Number(p?.customCalories);
  const isCustomCalories = Number.isFinite(parsedCustom) && parsedCustom >= 1200 && parsedCustom <= 6000;
  const calTarget = isCustomCalories ? Math.round(parsedCustom) : autoCalTarget;
  const effectiveDelta = isCustomCalories ? calTarget - tdee : dailyDelta;
  const weeklyKgPace = Math.round(((effectiveDelta * 7) / 7700) * 100) / 100;

  const proteinPerKg = goal === "gain" ? 2.0 : goal === "lose" ? 1.9 : 1.8;
  const proteinTarget = Math.round(weight * proteinPerKg);
  const fatTarget = Math.round((calTarget * 0.25) / 9);
  const remainingForCarbs = Math.max(calTarget * 0.2, calTarget - proteinTarget * 4 - fatTarget * 9);
  const carbTarget = Math.round(remainingForCarbs / 4);

  let warning: string | null = null;
  if (goal === "gain" && calTarget < tdee) {
    warning = `Set to Build Muscle, but ${calTarget.toLocaleString()} kcal is below your ${tdee.toLocaleString()} kcal maintenance — aim for ${(tdee + 250).toLocaleString()}+ kcal to gain muscle.`;
  } else if (isCustomCalories && calTarget < 1300) {
    warning = `Very low calorie target (${calTarget.toLocaleString()} kcal) — prioritize hitting ${proteinTarget}g protein.`;
  }

  return {
    bmr,
    tdee,
    calTarget,
    proteinTarget,
    carbTarget,
    fatTarget,
    targetWeight,
    targetWeeks,
    currentWeek,
    weeklyKgPace,
    dailyDelta: effectiveDelta,
    isCustomCalories,
    warning,
  };
}
