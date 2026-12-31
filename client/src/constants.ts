// =========================================================
// FitBharat tokens — wired to CSS custom properties for theme.
// Light is default; .dark on <html> flips the palette.
// All existing screens consume these via inline style values.
// =========================================================

// Brand
export const G = "var(--fb-primary)";
export const G2 = "var(--fb-primary-dark)";
export const G_SOFT = "var(--fb-primary-soft)";
export const SECONDARY = "var(--fb-secondary)";
export const SECONDARY_SOFT = "var(--fb-secondary-soft)";

// Surfaces
export const BG = "var(--fb-bg)";
export const BG_SOFT = "var(--fb-bg-soft)";
export const CARD = "var(--fb-card)";
export const CARD_SOFT = "var(--fb-card-soft)";
export const C2 = "var(--fb-card-soft)";
export const C3 = "var(--fb-bg-soft)";
export const BORDER = "var(--fb-border)";
export const BORDER_STRONG = "var(--fb-border-strong)";

// Text
export const TEXT = "var(--fb-text)";
export const TEXT2 = "var(--fb-text-2)";
export const MUTED = "var(--fb-muted-2)";
export const MUTED2 = "var(--fb-muted)";

// Semantic
export const BLUE = "var(--fb-secondary)";
export const ORANGE = "var(--fb-warn)";
export const PURPLE = "var(--fb-protein)";
export const GOLD = "var(--fb-warn)";
export const RED = "var(--fb-danger)";
export const INFO = "var(--fb-info)";
export const SUCCESS = "var(--fb-success)";

// Macros
export const M_PROTEIN = "var(--fb-protein)";
export const M_CARBS = "var(--fb-carbs)";
export const M_FAT = "var(--fb-fat)";

// Shadows
export const SHADOW = "var(--fb-shadow)";
export const SHADOW_SM = "var(--fb-shadow-sm)";
export const SHADOW_LG = "var(--fb-shadow-lg)";
export const SHADOW_PRIMARY = "var(--fb-shadow-primary)";

export const APP = "FitBharat";

export const PLANS = [
  { id: "push", split: "ppl", name: "Push Day", emoji: "💪", tag: "Chest · Shoulders · Triceps", dur: "35 min", level: "Intermediate", grad: ["#5B7CFA", "#7C3AED"], exercises: [
    { name: "Push-ups", sets: 3, reps: "15-20", rest: 60, tip: "Keep core tight, full range of motion" },
    { name: "Pike Push-ups", sets: 3, reps: "12-15", rest: 60, tip: "Hips high — targets your shoulders" },
    { name: "Diamond Push-ups", sets: 3, reps: "10-12", rest: 60, tip: "Hands form a diamond under chest" },
    { name: "Wide Push-ups", sets: 3, reps: "15", rest: 60, tip: "Hands wider than shoulder width" },
    { name: "Tricep Dips (Chair)", sets: 3, reps: "12-15", rest: 60, tip: "Lower slowly for maximum burn" },
    { name: "Shoulder Tap Plank", sets: 3, reps: "20 each side", rest: 45, tip: "Minimise hip rotation throughout" },
  ]},
  { id: "pull", split: "ppl", name: "Pull Day", emoji: "🏋️", tag: "Back · Biceps", dur: "35 min", level: "Intermediate", grad: ["#7C3AED", "#EC4899"], exercises: [
    { name: "Pull-ups", sets: 3, reps: "Max reps", rest: 90, tip: "Full hang at bottom, chin over bar" },
    { name: "Inverted Rows", sets: 3, reps: "12-15", rest: 60, tip: "Use a sturdy table or low bar" },
    { name: "Superman Hold", sets: 3, reps: "15 reps", rest: 45, tip: "Squeeze glutes and back at top" },
    { name: "Doorframe Rows", sets: 3, reps: "12", rest: 60, tip: "Lean back, pull chest to door frame" },
    { name: "Towel Bicep Curls", sets: 3, reps: "15", rest: 45, tip: "Loop towel under foot, curl up" },
    { name: "Face Pulls (Towel)", sets: 3, reps: "15", rest: 45, tip: "Pull to eye level, elbows flared wide" },
  ]},
  { id: "legs", split: "ppl", name: "Leg Day", emoji: "🦵", tag: "Quads · Hamstrings · Glutes", dur: "40 min", level: "Beginner", grad: ["#00B884", "#0EA5E9"], exercises: [
    { name: "Squats", sets: 4, reps: "20", rest: 60, tip: "Knees track over toes, chest up tall" },
    { name: "Reverse Lunges", sets: 3, reps: "15 each", rest: 60, tip: "Front knee at 90 deg, back knee near floor" },
    { name: "Glute Bridges", sets: 3, reps: "20", rest: 45, tip: "Squeeze glutes hard at the top" },
    { name: "Wall Sit", sets: 3, reps: "45s hold", rest: 60, tip: "Thighs parallel to floor, back flat" },
    { name: "Calf Raises", sets: 3, reps: "25", rest: 45, tip: "Pause at top, lower slowly" },
    { name: "Jump Squats", sets: 3, reps: "15", rest: 60, tip: "Land softly, absorb with your knees" },
  ]},
  { id: "upper", split: "upper_lower", name: "Upper Body", emoji: "💥", tag: "Chest · Back · Shoulders · Arms", dur: "40 min", level: "Intermediate", grad: ["#5B7CFA", "#00B884"], exercises: [
    { name: "Push-ups", sets: 3, reps: "12-15", rest: 60, tip: "Controlled descent, elbows at 45 deg" },
    { name: "Inverted Rows", sets: 3, reps: "12", rest: 60, tip: "Pull chest to bar/table, squeeze shoulder blades" },
    { name: "Pike Push-ups", sets: 3, reps: "10-12", rest: 60, tip: "Hips high to load front delts" },
    { name: "Pull-ups", sets: 3, reps: "Max reps", rest: 90, tip: "Full range of motion" },
    { name: "Tricep Dips (Chair)", sets: 3, reps: "12", rest: 45, tip: "Keep back close to bench" },
  ]},
  { id: "lower", split: "upper_lower", name: "Lower Body", emoji: "🦵", tag: "Quads · Glutes · Hamstrings · Core", dur: "35 min", level: "Beginner", grad: ["#00B884", "#0EA5E9"], exercises: [
    { name: "Squats", sets: 4, reps: "15-20", rest: 60, tip: "Depth below parallel, chest tall" },
    { name: "Reverse Lunges", sets: 3, reps: "12 each", rest: 60, tip: "Drive through front heel" },
    { name: "Glute Bridges", sets: 3, reps: "20", rest: 45, tip: "2-second squeeze at top" },
    { name: "Calf Raises", sets: 3, reps: "25", rest: 30, tip: "Full stretch at bottom" },
    { name: "Plank", sets: 3, reps: "45s hold", rest: 30, tip: "Brace core tight" },
  ]},
  { id: "chest_tri", split: "bro", name: "Chest & Triceps", emoji: "🔥", tag: "Bro Split · Day 1", dur: "35 min", level: "Intermediate", grad: ["#F97066", "#F59E0B"], exercises: [
    { name: "Push-ups", sets: 4, reps: "15", rest: 60, tip: "Full chest stretch at bottom" },
    { name: "Wide Push-ups", sets: 3, reps: "15", rest: 60, tip: "Focus on outer chest squeeze" },
    { name: "Diamond Push-ups", sets: 3, reps: "10-12", rest: 60, tip: "Keep elbows tucked for triceps" },
    { name: "Tricep Dips (Chair)", sets: 3, reps: "15", rest: 45, tip: "Lock out at the top" },
  ]},
  { id: "back_bi", split: "bro", name: "Back & Biceps", emoji: "💪", tag: "Bro Split · Day 2", dur: "35 min", level: "Intermediate", grad: ["#7C3AED", "#5B7CFA"], exercises: [
    { name: "Pull-ups", sets: 4, reps: "Max reps", rest: 90, tip: "Lead with chest to the bar" },
    { name: "Inverted Rows", sets: 3, reps: "12", rest: 60, tip: "Pause 1s at the top" },
    { name: "Doorframe Rows", sets: 3, reps: "12", rest: 45, tip: "Control the negative" },
    { name: "Towel Bicep Curls", sets: 3, reps: "15", rest: 45, tip: "Keep elbows pinned to sides" },
  ]},
  { id: "shoulders_arms", split: "bro", name: "Shoulders & Arms", emoji: "⚡", tag: "Bro Split · Day 3", dur: "30 min", level: "Intermediate", grad: ["#EC4899", "#F59E0B"], exercises: [
    { name: "Pike Push-ups", sets: 4, reps: "12", rest: 60, tip: "Press overhead with control" },
    { name: "Shoulder Tap Plank", sets: 3, reps: "20 each", rest: 45, tip: "Keep hips square" },
    { name: "Diamond Push-ups", sets: 3, reps: "12", rest: 45, tip: "Tricep focus" },
    { name: "Towel Bicep Curls", sets: 3, reps: "15", rest: 45, tip: "Slow 3-second lower" },
  ]},
  { id: "core", split: "full", name: "Core Day", emoji: "🔥", tag: "Abs · Obliques · Lower Back", dur: "25 min", level: "Beginner", grad: ["#F59E0B", "#F97066"], exercises: [
    { name: "Plank", sets: 3, reps: "45s hold", rest: 30, tip: "Straight line from head to heels" },
    { name: "Crunches", sets: 3, reps: "25", rest: 30, tip: "Exhale at top, do not pull your neck" },
    { name: "Bicycle Crunches", sets: 3, reps: "20 each", rest: 30, tip: "Slow and controlled rotation" },
    { name: "Leg Raises", sets: 3, reps: "15", rest: 45, tip: "Lower legs slowly, do not touch floor" },
    { name: "Mountain Climbers", sets: 3, reps: "30s", rest: 30, tip: "Hips level, drive knees fast" },
    { name: "Russian Twists", sets: 3, reps: "20 each", rest: 30, tip: "Lift feet off ground for harder version" },
  ]},
  { id: "fullbody", split: "full", name: "Full Body", emoji: "⚡", tag: "All Muscle Groups · 3x/wk", dur: "45 min", level: "Beginner", grad: ["#EC4899", "#5B7CFA"], exercises: [
    { name: "Burpees", sets: 3, reps: "10", rest: 60, tip: "Chest to floor, explosive jump at top" },
    { name: "Push-ups", sets: 3, reps: "15", rest: 45, tip: "Maintain form throughout every rep" },
    { name: "Squats", sets: 3, reps: "20", rest: 45, tip: "Deep squat, full range of motion" },
    { name: "Mountain Climbers", sets: 3, reps: "30s", rest: 30, tip: "Core tight, do not let hips rise" },
    { name: "Jumping Jacks", sets: 3, reps: "30", rest: 30, tip: "Arms fully overhead on every rep" },
    { name: "Plank", sets: 3, reps: "45s", rest: 30, tip: "Breathe steadily, body locked in" },
  ]},
];

export type Plan = (typeof PLANS)[number];
export type Exercise = Plan["exercises"][number];
export type PlanLevel = "Beginner" | "Intermediate" | "Advanced";

const BEGINNER_SWAP: Record<string, { name: string; tip: string }> = {
  "Push-ups": { name: "Incline Push-ups", tip: "Hands on a sturdy bench or wall, keep body straight" },
  "Pike Push-ups": { name: "Knee Pike Push-ups", tip: "Knees on floor, hips high — builds shoulder strength" },
  "Diamond Push-ups": { name: "Close-grip Knee Push-ups", tip: "Hands close together on knees, control the descent" },
  "Pull-ups": { name: "Negative Pull-ups", tip: "Jump to top of bar, lower slowly for 4 seconds" },
  "Jump Squats": { name: "Bodyweight Squats", tip: "Sit back onto heels, keep chest tall" },
  "Burpees": { name: "Step-Back Burpees", tip: "Step feet back one by one instead of jumping" },
  "Leg Raises": { name: "Bent-Knee Leg Raises", tip: "Keep knees slightly bent to protect lower back" },
};

const ADVANCED_SWAP: Record<string, { name: string; tip: string }> = {
  "Push-ups": { name: "Decline Push-ups", tip: "Feet elevated on a chair for extra upper-chest load" },
  "Wide Push-ups": { name: "Archer Push-ups", tip: "Shift weight to one arm while extending the other" },
  "Squats": { name: "Bulgarian Split Squats", tip: "Rear foot elevated on chair, drive through front heel" },
  "Reverse Lunges": { name: "Jumping Lunges", tip: "Explode up and switch legs mid-air, land softly" },
  "Plank": { name: "Plank Shoulder Taps", tip: "Hold plank and alternate tapping shoulders without swaying" },
  "Crunches": { name: "V-Ups", tip: "Lift torso and straight legs together to touch toes" },
};

/**
 * Adapt any built-in workout plan to Beginner, Intermediate, or Advanced difficulty.
 */
export function getPlanForLevel(plan: any, level: PlanLevel) {
  if (!plan || !Array.isArray(plan.exercises)) return plan;
  const baseMins = parseInt(String(plan.dur || "35"), 10) || 35;
  if (level === "Beginner") {
    return {
      ...plan,
      level: "Beginner",
      dur: `${Math.max(15, baseMins - 10)} min`,
      exercises: plan.exercises.map((ex: any) => {
        const swap = BEGINNER_SWAP[ex.name];
        return {
          ...ex,
          name: swap ? swap.name : ex.name,
          tip: swap ? swap.tip : ex.tip,
          sets: Math.max(2, (ex.sets || 3) - 1),
          rest: Math.min(90, (ex.rest || 60) + 15),
        };
      }),
    };
  }
  if (level === "Advanced") {
    return {
      ...plan,
      level: "Advanced",
      dur: `${baseMins + 10} min`,
      exercises: plan.exercises.map((ex: any) => {
        const swap = ADVANCED_SWAP[ex.name];
        return {
          ...ex,
          name: swap ? swap.name : ex.name,
          tip: swap ? swap.tip : ex.tip,
          sets: Math.min(5, (ex.sets || 3) + 1),
          rest: Math.max(25, (ex.rest || 60) - 15),
        };
      }),
    };
  }
  return { ...plan, level: "Intermediate" };
}

export const FOOD_DB = [
  { id: "rice", name: "White Rice (cooked)", emoji: "🍚", cat: "Grains", cal: 130, protein: 2.7, carbs: 28, fat: 0.3 },
  { id: "brown_rice", name: "Brown Rice (cooked)", emoji: "🍚", cat: "Grains", cal: 111, protein: 2.6, carbs: 23, fat: 0.9 },
  { id: "roti", name: "Roti / Chapati (1 piece)", emoji: "🫓", cat: "Grains", cal: 120, protein: 3.5, carbs: 22, fat: 2.5 },
  { id: "oats", name: "Oats (dry)", emoji: "🥣", cat: "Grains", cal: 389, protein: 17, carbs: 66, fat: 7 },
  { id: "bread", name: "Whole Wheat Bread", emoji: "🍞", cat: "Grains", cal: 247, protein: 9, carbs: 48, fat: 3.3 },
  { id: "poha", name: "Poha (cooked)", emoji: "🥘", cat: "Grains", cal: 120, protein: 2.5, carbs: 25, fat: 1 },
  { id: "upma", name: "Upma (cooked)", emoji: "🥘", cat: "Grains", cal: 145, protein: 3, carbs: 25, fat: 4 },
  { id: "idli", name: "Idli (1 piece)", emoji: "🍥", cat: "Grains", cal: 39, protein: 1.7, carbs: 8, fat: 0.2 },
  { id: "dosa", name: "Plain Dosa (1 medium)", emoji: "🫓", cat: "Grains", cal: 133, protein: 3.4, carbs: 24, fat: 2.7 },
  { id: "khichdi", name: "Khichdi (cooked)", emoji: "🍲", cat: "Grains", cal: 130, protein: 5, carbs: 22, fat: 2.5 },
  { id: "dal", name: "Dal / Toor Dal (cooked)", emoji: "🥣", cat: "Legumes", cal: 116, protein: 9, carbs: 20, fat: 0.4 },
  { id: "moong", name: "Moong Dal (cooked)", emoji: "🥣", cat: "Legumes", cal: 105, protein: 7, carbs: 19, fat: 0.4 },
  { id: "rajma", name: "Rajma / Kidney Beans", emoji: "🫘", cat: "Legumes", cal: 127, protein: 8.7, carbs: 22, fat: 0.5 },
  { id: "chole", name: "Chole / Chickpeas", emoji: "🫘", cat: "Legumes", cal: 164, protein: 8.9, carbs: 27, fat: 2.6 },
  { id: "soya", name: "Soya Chunks (dry)", emoji: "🧱", cat: "Legumes", cal: 336, protein: 52, carbs: 33, fat: 0.5 },
  { id: "soya_c", name: "Soya Chunks (cooked)", emoji: "🧱", cat: "Legumes", cal: 112, protein: 18, carbs: 10, fat: 0.2 },
  { id: "sprouts", name: "Moong Sprouts", emoji: "🌱", cat: "Legumes", cal: 30, protein: 3, carbs: 5.5, fat: 0.2 },
  { id: "milk", name: "Full Fat Milk", emoji: "🥛", cat: "Dairy", cal: 61, protein: 3.2, carbs: 4.8, fat: 3.3 },
  { id: "milk_s", name: "Skimmed Milk", emoji: "🥛", cat: "Dairy", cal: 34, protein: 3.4, carbs: 5, fat: 0.1 },
  { id: "curd", name: "Curd / Dahi (full fat)", emoji: "🥛", cat: "Dairy", cal: 60, protein: 3.5, carbs: 4, fat: 3.3 },
  { id: "curd_l", name: "Low Fat Curd", emoji: "🥛", cat: "Dairy", cal: 45, protein: 4, carbs: 5, fat: 0.5 },
  { id: "paneer", name: "Paneer", emoji: "🧀", cat: "Dairy", cal: 265, protein: 18, carbs: 1.2, fat: 20 },
  { id: "paneer_l", name: "Low Fat Paneer", emoji: "🧀", cat: "Dairy", cal: 170, protein: 19, carbs: 3, fat: 9 },
  { id: "ghee", name: "Ghee", emoji: "🫙", cat: "Dairy", cal: 900, protein: 0, carbs: 0, fat: 100 },
  { id: "whey", name: "Whey Protein (1 scoop ~30g)", emoji: "🥤", cat: "Supplements", cal: 120, protein: 24, carbs: 3, fat: 2 },
  { id: "egg", name: "Whole Egg", emoji: "🥚", cat: "Protein", cal: 155, protein: 13, carbs: 1.1, fat: 11 },
  { id: "egg_w", name: "Egg White only", emoji: "🥚", cat: "Protein", cal: 52, protein: 11, carbs: 0.7, fat: 0.2 },
  { id: "chicken", name: "Chicken Breast (cooked)", emoji: "🍗", cat: "Protein", cal: 165, protein: 31, carbs: 0, fat: 3.6 },
  { id: "chicken_l", name: "Chicken Leg / Thigh", emoji: "🍗", cat: "Protein", cal: 215, protein: 22, carbs: 0, fat: 14 },
  { id: "tuna", name: "Tuna (canned in water)", emoji: "🐟", cat: "Protein", cal: 116, protein: 25.5, carbs: 0, fat: 1 },
  { id: "banana", name: "Banana", emoji: "🍌", cat: "Fruits", cal: 89, protein: 1.1, carbs: 23, fat: 0.3 },
  { id: "apple", name: "Apple", emoji: "🍎", cat: "Fruits", cal: 52, protein: 0.3, carbs: 14, fat: 0.2 },
  { id: "mango", name: "Mango", emoji: "🥭", cat: "Fruits", cal: 60, protein: 0.8, carbs: 15, fat: 0.4 },
  { id: "guava", name: "Guava", emoji: "🍈", cat: "Fruits", cal: 68, protein: 2.6, carbs: 14, fat: 1 },
  { id: "orange", name: "Orange", emoji: "🍊", cat: "Fruits", cal: 47, protein: 0.9, carbs: 12, fat: 0.1 },
  { id: "papaya", name: "Papaya", emoji: "🍈", cat: "Fruits", cal: 43, protein: 0.5, carbs: 11, fat: 0.3 },
  { id: "watermelon", name: "Watermelon", emoji: "🍉", cat: "Fruits", cal: 30, protein: 0.6, carbs: 7.6, fat: 0.2 },
  { id: "potato", name: "Potato (boiled)", emoji: "🥔", cat: "Veggies", cal: 87, protein: 1.9, carbs: 20, fat: 0.1 },
  { id: "sweet_p", name: "Sweet Potato (boiled)", emoji: "🍠", cat: "Veggies", cal: 86, protein: 1.6, carbs: 20, fat: 0.1 },
  { id: "spinach", name: "Palak / Spinach", emoji: "🥬", cat: "Veggies", cal: 23, protein: 2.9, carbs: 3.6, fat: 0.4 },
  { id: "broccoli", name: "Broccoli", emoji: "🥦", cat: "Veggies", cal: 34, protein: 2.8, carbs: 7, fat: 0.4 },
  { id: "tomato", name: "Tomato", emoji: "🍅", cat: "Veggies", cal: 18, protein: 0.9, carbs: 3.9, fat: 0.2 },
  { id: "almonds", name: "Almonds", emoji: "🌰", cat: "Nuts", cal: 579, protein: 21, carbs: 22, fat: 50 },
  { id: "peanuts", name: "Peanuts (roasted)", emoji: "🥜", cat: "Nuts", cal: 585, protein: 26, carbs: 16, fat: 50 },
  { id: "pb", name: "Peanut Butter", emoji: "🥜", cat: "Nuts", cal: 588, protein: 25, carbs: 20, fat: 50 },
  { id: "walnuts", name: "Walnuts", emoji: "🌰", cat: "Nuts", cal: 654, protein: 15, carbs: 14, fat: 65 },
  { id: "cashews", name: "Cashews", emoji: "🌰", cat: "Nuts", cal: 553, protein: 18, carbs: 30, fat: 44 },
  { id: "chai", name: "Chai with Milk (1 cup)", emoji: "☕", cat: "Drinks", cal: 45, protein: 1.5, carbs: 6, fat: 2 },
  { id: "lassi", name: "Sweet Lassi (250ml)", emoji: "🥛", cat: "Drinks", cal: 130, protein: 5, carbs: 22, fat: 3 },
];

export type Food = (typeof FOOD_DB)[number];

export const MEALS = ["Breakfast", "Lunch", "Dinner", "Snacks"] as const;
export const MEAL_ICONS: Record<string, string> = { Breakfast: "🌅", Lunch: "☀️", Dinner: "🌙", Snacks: "🍎" };
export const DAY_PLAN: (string | null)[] = [null, "push", "pull", "legs", "core", "fullbody", "push"];
export const LEVEL_COLOR: Record<string, string> = {
  Beginner: "var(--fb-info)",
  Intermediate: "var(--fb-warn)",
  Advanced: "var(--fb-danger)",
};

export const FEATURES = [
  { icon: "🤖", text: "AI coach powered by Gemini" },
  { icon: "💪", text: "5 bodyweight workout plans" },
  { icon: "🥗", text: "Indian food diet tracker (50+ foods)" },
  { icon: "📊", text: "Calorie + macro calculator" },
  { icon: "💧", text: "Water intake & BMI tracker" },
  { icon: "👣", text: "Step counter (uses phone motion)" },
  { icon: "📈", text: "Weight & progress charts" },
  { icon: "🏠", text: "No gym needed — workout anywhere" },
];

// Shared style tokens used across legacy screens.
// Kept inline-style style-object friendly via CSS variable strings.
export const T = {
  card: {
    background: "var(--fb-card)",
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    border: "1px solid var(--fb-border)",
    boxShadow: "var(--fb-shadow)",
  } as React.CSSProperties,
  c2: {
    background: "var(--fb-card-soft)",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    border: "1px solid var(--fb-border)",
  } as React.CSSProperties,
  input: {
    background: "var(--fb-card-soft)",
    border: "1px solid var(--fb-border-strong)",
    borderRadius: 12,
    padding: "13px 16px",
    color: "var(--fb-text)",
    fontSize: 15,
    width: "100%",
    boxSizing: "border-box",
    outline: "none",
    transition: "border-color 0.2s, box-shadow 0.2s",
    fontWeight: 500,
  } as React.CSSProperties,
  label: {
    fontSize: 11,
    color: "var(--fb-muted)",
    marginBottom: 6,
    display: "block",
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
  } as React.CSSProperties,
  btn: {
    background: "var(--fb-primary)",
    color: "var(--fb-on-primary)",
    border: "none",
    borderRadius: 999,
    padding: "14px 24px",
    fontWeight: 700,
    fontSize: 15,
    cursor: "pointer",
    width: "100%",
    display: "block",
    letterSpacing: "0.01em",
    boxShadow: "var(--fb-shadow-primary)",
    transition: "transform 0.15s ease-out, box-shadow 0.2s ease-out, background 0.2s",
  } as React.CSSProperties,
  ghost: {
    background: "var(--fb-primary-soft)",
    color: "var(--fb-primary)",
    border: "1px solid transparent",
    borderRadius: 999,
    padding: "13px 22px",
    fontWeight: 700,
    fontSize: 14,
    cursor: "pointer",
    width: "100%",
  } as React.CSSProperties,
  tag: {
    background: "var(--fb-card-soft)",
    borderRadius: 999,
    padding: "4px 10px",
    fontSize: 12,
    color: "var(--fb-text-2)",
    display: "inline-block",
    fontWeight: 600,
    border: "1px solid var(--fb-border)",
  } as React.CSSProperties,
  page: {
    background: "var(--fb-bg)",
    minHeight: "100vh",
    color: "var(--fb-text)",
    fontFamily: "'Plus Jakarta Sans', Inter, system-ui, sans-serif",
    paddingBottom: 88,
    maxWidth: 480,
    margin: "0 auto",
  } as React.CSSProperties,
};

export function localIso(d: Date = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function today() { return localIso(new Date()); }
export function calcBMI(w: number, h: number) { return (w / ((h / 100) * (h / 100))).toFixed(1); }
export function bmiInfo(b: string | number) {
  const n = parseFloat(String(b));
  if (n < 18.5) return { label: "Underweight", color: "var(--fb-info)", desc: "Gain some healthy weight" };
  if (n < 25) return { label: "Healthy", color: "var(--fb-success)", desc: "Keep it up!" };
  if (n < 30) return { label: "Overweight", color: "var(--fb-warn)", desc: "Focus on fat loss" };
  return { label: "Obese", color: "var(--fb-danger)", desc: "Prioritise weight loss" };
}
export function r1(n: number) { return Math.round(n * 10) / 10; }
export function clamp(v: number, t: number) { return Math.min((v / t) * 100, 100); }
export function timeNow() { return new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }); }
export function dayGreet() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

// Initials helper for avatars
export function initials(name: string) {
  if (!name) return "FB";
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] || "") + (parts[1]?.[0] || "");
}
