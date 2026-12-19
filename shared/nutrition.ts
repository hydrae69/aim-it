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
}

export interface NutritionTargets {
  bmr: number;
  tdee: number;
  calTarget: number;
  proteinTarget: number;
  carbTarget: number;
  fatTarget: number;
}

const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

/**
 * Compute personalized daily calorie and macro targets using Mifflin-St Jeor BMR
 * scaled by activity level and goal adjustment.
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

  const genderOffset = gender === "female" ? -161 : gender === "other" ? -78 : 5;
  const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + genderOffset);
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIER[activity]);

  const rawCal =
    goal === "lose"
      ? Math.max(1300, tdee - 450)
      : goal === "gain"
        ? tdee + 350
        : tdee;
  const calTarget = Math.round(rawCal / 10) * 10;

  const proteinPerKg = goal === "gain" ? 2.0 : goal === "lose" ? 1.9 : 1.8;
  const proteinTarget = Math.round(weight * proteinPerKg);
  const fatTarget = Math.round((calTarget * 0.25) / 9);
  const remainingForCarbs = Math.max(calTarget * 0.2, calTarget - proteinTarget * 4 - fatTarget * 9);
  const carbTarget = Math.round(remainingForCarbs / 4);

  return { bmr, tdee, calTarget, proteinTarget, carbTarget, fatTarget };
}
