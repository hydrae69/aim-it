import { Pool } from "pg";
import type {
  Profile, InsertProfile, Subscription, InsertSubscription,
  WeightEntry, InsertWeightEntry, StepEntry,
  WorkoutLog, InsertWorkoutLog, DietEntry, InsertDietEntry,
  WaterEntry, BodyMeasurement, InsertBodyMeasurement,
  CustomPlan, InsertCustomPlan, WorkoutSet, InsertWorkoutSet,
  SupportTicket, InsertSupportTicket,
} from "../shared/schema.js";

export function createPgStorage(databaseUrl: string) {
  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1") ? false : { rejectUnauthorized: false },
    max: 5,
  });

  let readyPromise: Promise<void> | null = null;
  async function ensureTables() {
    if (!readyPromise) {
      readyPromise = (async () => {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS profile (
            user_id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            age INTEGER NOT NULL,
            weight DOUBLE PRECISION NOT NULL,
            height DOUBLE PRECISION NOT NULL,
            goal TEXT NOT NULL,
            target_weight DOUBLE PRECISION,
            target_weeks INTEGER NOT NULL DEFAULT 12,
            gender TEXT NOT NULL DEFAULT 'male',
            activity_level TEXT NOT NULL DEFAULT 'moderate',
            joined_at TEXT NOT NULL,
            streak INTEGER NOT NULL DEFAULT 0,
            workouts INTEGER NOT NULL DEFAULT 0,
            step_goal INTEGER NOT NULL DEFAULT 10000
          );
          CREATE TABLE IF NOT EXISTS subscription (
            user_id TEXT PRIMARY KEY,
            plan TEXT NOT NULL,
            started_at TEXT NOT NULL,
            expires_at TEXT NOT NULL,
            razorpay_payment_id TEXT
          );
          CREATE TABLE IF NOT EXISTS weight_entries (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL DEFAULT 'default',
            date TEXT NOT NULL,
            weight_kg DOUBLE PRECISION NOT NULL
          );
          CREATE TABLE IF NOT EXISTS step_entries (
            user_id TEXT NOT NULL DEFAULT 'default',
            date TEXT NOT NULL,
            steps INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (user_id, date)
          );
          CREATE TABLE IF NOT EXISTS workout_log (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL DEFAULT 'default',
            date TEXT NOT NULL,
            plan_id TEXT NOT NULL,
            plan_name TEXT NOT NULL,
            timestamp BIGINT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS diet_entries (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL DEFAULT 'default',
            date TEXT NOT NULL,
            name TEXT NOT NULL,
            emoji TEXT NOT NULL,
            grams DOUBLE PRECISION NOT NULL,
            meal TEXT NOT NULL,
            cal DOUBLE PRECISION NOT NULL,
            protein DOUBLE PRECISION NOT NULL,
            carbs DOUBLE PRECISION NOT NULL,
            fat DOUBLE PRECISION NOT NULL,
            time TEXT
          );
          CREATE TABLE IF NOT EXISTS water_entries (
            user_id TEXT NOT NULL DEFAULT 'default',
            date TEXT NOT NULL,
            glasses INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (user_id, date)
          );
          CREATE TABLE IF NOT EXISTS body_measurements (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL DEFAULT 'default',
            date TEXT NOT NULL,
            waist DOUBLE PRECISION,
            chest DOUBLE PRECISION,
            arms DOUBLE PRECISION
          );
          CREATE TABLE IF NOT EXISTS custom_plans (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL,
            name TEXT NOT NULL,
            emoji TEXT NOT NULL DEFAULT '🏋️',
            exercises TEXT NOT NULL,
            analysis TEXT,
            duration INTEGER NOT NULL DEFAULT 30,
            created_at BIGINT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS workout_sets (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL DEFAULT 'default',
            date TEXT NOT NULL,
            exercise_name TEXT NOT NULL,
            set_number INTEGER NOT NULL,
            weight_kg DOUBLE PRECISION NOT NULL DEFAULT 0,
            reps INTEGER NOT NULL DEFAULT 0,
            timestamp BIGINT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS support_tickets (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'bug',
            subject TEXT NOT NULL,
            message TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'open',
            created_at TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS friendships (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL,
            friend_id TEXT NOT NULL,
            created_at TEXT NOT NULL
          );
        `);
        await pool.query(`
          ALTER TABLE profile ADD COLUMN IF NOT EXISTS target_weight DOUBLE PRECISION;
          ALTER TABLE profile ADD COLUMN IF NOT EXISTS target_weeks INTEGER NOT NULL DEFAULT 12;
          ALTER TABLE profile ADD COLUMN IF NOT EXISTS avatar_url TEXT;
          ALTER TABLE profile ADD COLUMN IF NOT EXISTS custom_calories INTEGER;
        `);
      })();
    }
    await readyPromise;
  }

  const mapProfile = (r: any): Profile => ({
    userId: r.user_id,
    name: r.name,
    age: Number(r.age),
    weight: Number(r.weight),
    height: Number(r.height),
    goal: r.goal,
    targetWeight: r.target_weight !== null && r.target_weight !== undefined ? Number(r.target_weight) : null,
    targetWeeks: Number(r.target_weeks || 12),
    gender: r.gender || "male",
    activityLevel: r.activity_level || "moderate",
    joinedAt: r.joined_at,
    streak: Number(r.streak || 0),
    workouts: Number(r.workouts || 0),
    stepGoal: Number(r.step_goal || 10000),
    avatarUrl: r.avatar_url || null,
    customCalories: r.custom_calories !== null && r.custom_calories !== undefined ? Number(r.custom_calories) : null,
  });

  const api = {
    async getUserByEmail(email: string): Promise<{ userId: string; email: string; passwordHash: string } | undefined> {
      await ensureTables();
      const { rows } = await pool.query("SELECT user_id, email, password_hash FROM users WHERE LOWER(email) = LOWER($1)", [email]);
      if (!rows[0]) return undefined;
      return { userId: rows[0].user_id, email: rows[0].email, passwordHash: rows[0].password_hash };
    },

    async getUserByUserId(userId: string): Promise<{ userId: string; email: string } | undefined> {
      await ensureTables();
      const { rows } = await pool.query("SELECT user_id, email FROM users WHERE user_id = $1", [userId]);
      if (!rows[0]) return undefined;
      return { userId: rows[0].user_id, email: rows[0].email };
    },

    async createUser(u: { userId: string; email: string; passwordHash: string; createdAt: string }): Promise<{ userId: string; email: string }> {
      await ensureTables();
      const { rows } = await pool.query(
        "INSERT INTO users (user_id, email, password_hash, created_at) VALUES ($1, $2, $3, $4) RETURNING user_id, email",
        [u.userId, u.email.toLowerCase(), u.passwordHash, u.createdAt]
      );
      return { userId: rows[0].user_id, email: rows[0].email };
    },

    async computeActiveStreak(userId: string): Promise<number> {
      await ensureTables();
      const activeDates = new Set<string>();
      const [w, d, s, wa, we, p] = await Promise.all([
        pool.query("SELECT date FROM workout_log WHERE user_id = $1", [userId]),
        pool.query("SELECT date FROM diet_entries WHERE user_id = $1", [userId]),
        pool.query("SELECT date, steps FROM step_entries WHERE user_id = $1 AND steps > 0", [userId]),
        pool.query("SELECT date, glasses FROM water_entries WHERE user_id = $1 AND glasses > 0", [userId]),
        pool.query("SELECT date FROM weight_entries WHERE user_id = $1", [userId]),
        pool.query("SELECT joined_at FROM profile WHERE user_id = $1", [userId]),
      ]);
      for (const r of w.rows) activeDates.add(r.date);
      for (const r of d.rows) activeDates.add(r.date);
      for (const r of s.rows) activeDates.add(r.date);
      for (const r of wa.rows) activeDates.add(r.date);
      for (const r of we.rows) activeDates.add(r.date);
      if (p.rows[0]?.joined_at) activeDates.add(p.rows[0].joined_at);
      if (activeDates.size === 0) return 0;

      const toIso = (dt: Date) => dt.toISOString().split("T")[0];
      const cursor = new Date();
      if (!activeDates.has(toIso(cursor))) {
        cursor.setDate(cursor.getDate() - 1);
        if (!activeDates.has(toIso(cursor))) return 0;
      }
      let streak = 0;
      while (activeDates.has(toIso(cursor))) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      }
      return streak;
    },

    async getProfile(userId: string): Promise<Profile | undefined> {
      await ensureTables();
      const { rows } = await pool.query("SELECT * FROM profile WHERE user_id = $1", [userId]);
      if (!rows[0]) return undefined;
      const prof = mapProfile(rows[0]);
      const computed = await api.computeActiveStreak(userId);
      if (computed > (prof.streak || 0)) {
        await pool.query("UPDATE profile SET streak = $1 WHERE user_id = $2", [computed, userId]);
        prof.streak = computed;
      }
      return prof;
    },

    async upsertProfile(userId: string, p: Omit<InsertProfile, "userId">): Promise<Profile> {
      await ensureTables();
      const { rows } = await pool.query(
        `INSERT INTO profile (user_id, name, age, weight, height, goal, target_weight, target_weeks, gender, activity_level, joined_at, streak, workouts, step_goal, avatar_url, custom_calories)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         ON CONFLICT (user_id) DO UPDATE SET
           name = EXCLUDED.name,
           age = EXCLUDED.age,
           weight = EXCLUDED.weight,
           height = EXCLUDED.height,
           goal = EXCLUDED.goal,
           target_weight = EXCLUDED.target_weight,
           target_weeks = EXCLUDED.target_weeks,
           gender = EXCLUDED.gender,
           activity_level = EXCLUDED.activity_level,
           joined_at = EXCLUDED.joined_at,
           streak = EXCLUDED.streak,
           workouts = EXCLUDED.workouts,
           step_goal = EXCLUDED.step_goal,
           avatar_url = EXCLUDED.avatar_url,
           custom_calories = EXCLUDED.custom_calories
         RETURNING *`,
        [
          userId, p.name, p.age, p.weight, p.height, p.goal,
          (p as any).targetWeight ?? null, (p as any).targetWeeks ?? 12,
          (p as any).gender || "male", (p as any).activityLevel || "moderate",
          p.joinedAt, p.streak ?? 0, p.workouts ?? 0, p.stepGoal ?? 10000,
          (p as any).avatarUrl ?? null, (p as any).customCalories ?? null,
        ]
      );
      return mapProfile(rows[0]);
    },

    async getSubscription(userId: string): Promise<Subscription | undefined> {
      await ensureTables();
      const { rows } = await pool.query("SELECT * FROM subscription WHERE user_id = $1", [userId]);
      if (!rows[0]) return undefined;
      const r = rows[0];
      return { userId: r.user_id, plan: r.plan, startedAt: r.started_at, expiresAt: r.expires_at, razorpayPaymentId: r.razorpay_payment_id };
    },

    async upsertSubscription(userId: string, s: Omit<InsertSubscription, "userId">): Promise<Subscription> {
      await ensureTables();
      const { rows } = await pool.query(
        `INSERT INTO subscription (user_id, plan, started_at, expires_at, razorpay_payment_id)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id) DO UPDATE SET
           plan = EXCLUDED.plan,
           started_at = EXCLUDED.started_at,
           expires_at = EXCLUDED.expires_at,
           razorpay_payment_id = EXCLUDED.razorpay_payment_id
         RETURNING *`,
        [userId, s.plan, s.startedAt, s.expiresAt, s.razorpayPaymentId ?? null]
      );
      const r = rows[0];
      return { userId: r.user_id, plan: r.plan, startedAt: r.started_at, expiresAt: r.expires_at, razorpayPaymentId: r.razorpay_payment_id };
    },

    async getWeightEntries(userId: string): Promise<WeightEntry[]> {
      await ensureTables();
      const { rows } = await pool.query("SELECT * FROM weight_entries WHERE user_id = $1 ORDER BY date ASC", [userId]);
      return rows.map((r) => ({ id: r.id, userId: r.user_id, date: r.date, weightKg: Number(r.weight_kg) }));
    },

    async addWeightEntry(userId: string, w: Omit<InsertWeightEntry, "userId">): Promise<WeightEntry> {
      await ensureTables();
      const { rows } = await pool.query(
        "INSERT INTO weight_entries (user_id, date, weight_kg) VALUES ($1, $2, $3) RETURNING *",
        [userId, w.date, w.weightKg]
      );
      const r = rows[0];
      return { id: r.id, userId: r.user_id, date: r.date, weightKg: Number(r.weight_kg) };
    },

    async deleteWeightEntry(userId: string, id: number): Promise<void> {
      await ensureTables();
      await pool.query("DELETE FROM weight_entries WHERE id = $1 AND user_id = $2", [id, userId]);
    },

    async getStepEntries(userId: string): Promise<StepEntry[]> {
      await ensureTables();
      const { rows } = await pool.query("SELECT * FROM step_entries WHERE user_id = $1 ORDER BY date ASC", [userId]);
      return rows.map((r) => ({ userId: r.user_id, date: r.date, steps: Number(r.steps) }));
    },

    async getStepEntry(userId: string, date: string): Promise<StepEntry | undefined> {
      await ensureTables();
      const { rows } = await pool.query("SELECT * FROM step_entries WHERE user_id = $1 AND date = $2", [userId, date]);
      if (!rows[0]) return undefined;
      return { userId: rows[0].user_id, date: rows[0].date, steps: Number(rows[0].steps) };
    },

    async upsertStepEntry(userId: string, date: string, steps: number): Promise<StepEntry> {
      await ensureTables();
      const { rows } = await pool.query(
        `INSERT INTO step_entries (user_id, date, steps) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, date) DO UPDATE SET steps = EXCLUDED.steps RETURNING *`,
        [userId, date, steps]
      );
      return { userId: rows[0].user_id, date: rows[0].date, steps: Number(rows[0].steps) };
    },

    async getWorkoutLog(userId: string): Promise<WorkoutLog[]> {
      await ensureTables();
      const { rows } = await pool.query("SELECT * FROM workout_log WHERE user_id = $1 ORDER BY timestamp DESC", [userId]);
      return rows.map((r) => ({ id: r.id, userId: r.user_id, date: r.date, planId: r.plan_id, planName: r.plan_name, timestamp: Number(r.timestamp) }));
    },

    async addWorkoutLog(userId: string, w: Omit<InsertWorkoutLog, "userId">): Promise<WorkoutLog> {
      await ensureTables();
      const { rows } = await pool.query(
        "INSERT INTO workout_log (user_id, date, plan_id, plan_name, timestamp) VALUES ($1, $2, $3, $4, $5) RETURNING *",
        [userId, w.date, w.planId, w.planName, w.timestamp]
      );
      const r = rows[0];
      return { id: r.id, userId: r.user_id, date: r.date, planId: r.plan_id, planName: r.plan_name, timestamp: Number(r.timestamp) };
    },

    async getDietEntriesForDate(userId: string, date: string): Promise<DietEntry[]> {
      await ensureTables();
      const { rows } = await pool.query("SELECT * FROM diet_entries WHERE user_id = $1 AND date = $2 ORDER BY id ASC", [userId, date]);
      return rows.map((r) => ({
        id: r.id, userId: r.user_id, date: r.date, name: r.name, emoji: r.emoji,
        grams: Number(r.grams), meal: r.meal, cal: Number(r.cal),
        protein: Number(r.protein), carbs: Number(r.carbs), fat: Number(r.fat), time: r.time,
      }));
    },

    async getRecentDietEntries(userId: string): Promise<DietEntry[]> {
      await ensureTables();
      const { rows } = await pool.query("SELECT * FROM diet_entries WHERE user_id = $1 ORDER BY id DESC LIMIT 60", [userId]);
      const seen = new Set<string>();
      const out: DietEntry[] = [];
      for (const r of rows) {
        const key = `${String(r.name).toLowerCase()}|${Number(r.grams)}|${r.meal}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          id: r.id, userId: r.user_id, date: r.date, name: r.name, emoji: r.emoji,
          grams: Number(r.grams), meal: r.meal, cal: Number(r.cal),
          protein: Number(r.protein), carbs: Number(r.carbs), fat: Number(r.fat), time: r.time,
        });
        if (out.length >= 12) break;
      }
      return out;
    },

    async addDietEntry(userId: string, d: Omit<InsertDietEntry, "userId">): Promise<DietEntry> {
      await ensureTables();
      const { rows } = await pool.query(
        `INSERT INTO diet_entries (user_id, date, name, emoji, grams, meal, cal, protein, carbs, fat, time)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
        [userId, d.date, d.name, d.emoji, d.grams, d.meal, d.cal, d.protein, d.carbs, d.fat, d.time ?? null]
      );
      const r = rows[0];
      return {
        id: r.id, userId: r.user_id, date: r.date, name: r.name, emoji: r.emoji,
        grams: Number(r.grams), meal: r.meal, cal: Number(r.cal),
        protein: Number(r.protein), carbs: Number(r.carbs), fat: Number(r.fat), time: r.time,
      };
    },

    async deleteDietEntry(userId: string, id: number): Promise<void> {
      await ensureTables();
      await pool.query("DELETE FROM diet_entries WHERE id = $1 AND user_id = $2", [id, userId]);
    },

    async getWaterForDate(userId: string, date: string): Promise<WaterEntry | undefined> {
      await ensureTables();
      const { rows } = await pool.query("SELECT * FROM water_entries WHERE user_id = $1 AND date = $2", [userId, date]);
      if (!rows[0]) return undefined;
      return { userId: rows[0].user_id, date: rows[0].date, glasses: Number(rows[0].glasses) };
    },

    async upsertWater(userId: string, date: string, glasses: number): Promise<WaterEntry> {
      await ensureTables();
      const { rows } = await pool.query(
        `INSERT INTO water_entries (user_id, date, glasses) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, date) DO UPDATE SET glasses = EXCLUDED.glasses RETURNING *`,
        [userId, date, glasses]
      );
      return { userId: rows[0].user_id, date: rows[0].date, glasses: Number(rows[0].glasses) };
    },

    async getCustomPlans(userId: string): Promise<CustomPlan[]> {
      await ensureTables();
      const { rows } = await pool.query("SELECT * FROM custom_plans WHERE user_id = $1 ORDER BY created_at DESC", [userId]);
      return rows.map((r) => ({
        id: r.id, userId: r.user_id, name: r.name, emoji: r.emoji,
        exercises: r.exercises, analysis: r.analysis, duration: Number(r.duration), createdAt: Number(r.created_at),
      }));
    },

    async getCustomPlan(userId: string, id: number): Promise<CustomPlan | undefined> {
      await ensureTables();
      const { rows } = await pool.query("SELECT * FROM custom_plans WHERE id = $1 AND user_id = $2", [id, userId]);
      if (!rows[0]) return undefined;
      const r = rows[0];
      return {
        id: r.id, userId: r.user_id, name: r.name, emoji: r.emoji,
        exercises: r.exercises, analysis: r.analysis, duration: Number(r.duration), createdAt: Number(r.created_at),
      };
    },

    async addCustomPlan(userId: string, p: Omit<InsertCustomPlan, "userId">): Promise<CustomPlan> {
      await ensureTables();
      const { rows } = await pool.query(
        `INSERT INTO custom_plans (user_id, name, emoji, exercises, analysis, duration, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [userId, p.name, p.emoji || "🏋️", p.exercises, p.analysis ?? null, p.duration ?? 30, p.createdAt]
      );
      const r = rows[0];
      return {
        id: r.id, userId: r.user_id, name: r.name, emoji: r.emoji,
        exercises: r.exercises, analysis: r.analysis, duration: Number(r.duration), createdAt: Number(r.created_at),
      };
    },

    async deleteCustomPlan(userId: string, id: number): Promise<void> {
      await ensureTables();
      await pool.query("DELETE FROM custom_plans WHERE id = $1 AND user_id = $2", [id, userId]);
    },

    async updateCustomPlanAnalysis(userId: string, id: number, analysisJson: string): Promise<void> {
      await ensureTables();
      await pool.query("UPDATE custom_plans SET analysis = $1 WHERE id = $2 AND user_id = $3", [analysisJson, id, userId]);
    },

    async getBodyMeasurements(userId: string): Promise<BodyMeasurement[]> {
      await ensureTables();
      const { rows } = await pool.query("SELECT * FROM body_measurements WHERE user_id = $1 ORDER BY date ASC", [userId]);
      return rows.map((r) => ({
        id: r.id, userId: r.user_id, date: r.date,
        waist: r.waist !== null ? Number(r.waist) : null,
        chest: r.chest !== null ? Number(r.chest) : null,
        arms: r.arms !== null ? Number(r.arms) : null,
      }));
    },

    async addBodyMeasurement(userId: string, b: Omit<InsertBodyMeasurement, "userId">): Promise<BodyMeasurement> {
      await ensureTables();
      const { rows } = await pool.query(
        "INSERT INTO body_measurements (user_id, date, waist, chest, arms) VALUES ($1, $2, $3, $4, $5) RETURNING *",
        [userId, b.date, b.waist ?? null, b.chest ?? null, b.arms ?? null]
      );
      const r = rows[0];
      return {
        id: r.id, userId: r.user_id, date: r.date,
        waist: r.waist !== null ? Number(r.waist) : null,
        chest: r.chest !== null ? Number(r.chest) : null,
        arms: r.arms !== null ? Number(r.arms) : null,
      };
    },

    async getWorkoutSets(userId: string): Promise<WorkoutSet[]> {
      await ensureTables();
      const { rows } = await pool.query("SELECT * FROM workout_sets WHERE user_id = $1 ORDER BY timestamp DESC", [userId]);
      return rows.map((r) => ({
        id: r.id, userId: r.user_id, date: r.date, exerciseName: r.exercise_name,
        setNumber: Number(r.set_number), weightKg: Number(r.weight_kg), reps: Number(r.reps), timestamp: Number(r.timestamp),
      }));
    },

    async addWorkoutSet(userId: string, s: Omit<InsertWorkoutSet, "userId">): Promise<{ saved: WorkoutSet; isNewPR: boolean; prevBestKg: number }> {
      await ensureTables();
      const weightKg = s.weightKg ?? 0;
      const reps = s.reps ?? 0;
      const { rows: existing } = await pool.query(
        "SELECT weight_kg, reps FROM workout_sets WHERE user_id = $1 AND exercise_name = $2",
        [userId, s.exerciseName]
      );
      const prevBestKg = existing.reduce((max, row) => Math.max(max, Number(row.weight_kg) || 0), 0);
      const prevBestReps = existing.reduce((max, row) => (Number(row.weight_kg) === prevBestKg ? Math.max(max, Number(row.reps) || 0) : max), 0);
      const isNewPR = (weightKg > 0 && weightKg > prevBestKg) || (weightKg === prevBestKg && reps > prevBestReps && reps > 0);
      const { rows } = await pool.query(
        `INSERT INTO workout_sets (user_id, date, exercise_name, set_number, weight_kg, reps, timestamp)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [userId, s.date, s.exerciseName, s.setNumber, weightKg, reps, s.timestamp]
      );
      const r = rows[0];
      return {
        saved: {
          id: r.id, userId: r.user_id, date: r.date, exerciseName: r.exercise_name,
          setNumber: Number(r.set_number), weightKg: Number(r.weight_kg), reps: Number(r.reps), timestamp: Number(r.timestamp),
        },
        isNewPR,
        prevBestKg,
      };
    },

    async getExercisePRs(userId: string): Promise<Record<string, { weightKg: number; reps: number; date: string }>> {
      const rows = await api.getWorkoutSets(userId);
      const prs: Record<string, { weightKg: number; reps: number; date: string }> = {};
      for (const r of rows) {
        const key = r.exerciseName.toLowerCase();
        const cur = prs[key];
        if (!cur || r.weightKg > cur.weightKg || (r.weightKg === cur.weightKg && r.reps > cur.reps)) {
          prs[key] = { weightKg: r.weightKg, reps: r.reps, date: r.date };
        }
      }
      return prs;
    },

    async getSupportTickets(userId: string): Promise<SupportTicket[]> {
      await ensureTables();
      const { rows } = await pool.query(
        "SELECT * FROM support_tickets WHERE user_id = $1 ORDER BY id DESC",
        [userId]
      );
      return rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        category: r.category,
        subject: r.subject,
        message: r.message,
        status: r.status,
        createdAt: r.created_at,
      }));
    },

    async addSupportTicket(userId: string, t: Omit<InsertSupportTicket, "userId">): Promise<SupportTicket> {
      await ensureTables();
      const { rows } = await pool.query(
        `INSERT INTO support_tickets (user_id, category, subject, message, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [userId, t.category || "bug", t.subject, t.message, t.status || "open", t.createdAt]
      );
      const r = rows[0];
      return {
        id: r.id,
        userId: r.user_id,
        category: r.category,
        subject: r.subject,
        message: r.message,
        status: r.status,
        createdAt: r.created_at,
      };
    },

    async addFriendByCode(userId: string, rawCode: string, createdAt: string): Promise<{ ok: boolean; message?: string; friendName?: string }> {
      await ensureTables();
      const code = rawCode.trim().replace(/^fb-/i, "").toLowerCase();
      if (code.length < 4) return { ok: false, message: "Enter your friend's 6-character code" };
      const { rows } = await pool.query(
        "SELECT user_id, name FROM profile WHERE LOWER(user_id) LIKE $1 LIMIT 1",
        [`u_${code}%`]
      );
      if (!rows[0]) return { ok: false, message: "No user found with that code" };
      const friendId = rows[0].user_id;
      if (friendId === userId) return { ok: false, message: "That's your own code!" };
      const { rows: dup } = await pool.query(
        "SELECT id FROM friendships WHERE user_id = $1 AND friend_id = $2",
        [userId, friendId]
      );
      if (!dup[0]) {
        await pool.query(
          "INSERT INTO friendships (user_id, friend_id, created_at) VALUES ($1, $2, $3)",
          [userId, friendId, createdAt]
        );
      }
      return { ok: true, friendName: rows[0].name };
    },

    async removeFriend(userId: string, friendId: string): Promise<void> {
      await ensureTables();
      await pool.query("DELETE FROM friendships WHERE user_id = $1 AND friend_id = $2", [userId, friendId]);
    },

    async getFriendLeaderboard(userId: string, date: string) {
      await ensureTables();
      const { rows: fRows } = await pool.query("SELECT friend_id FROM friendships WHERE user_id = $1", [userId]);
      const ids = Array.from(new Set([userId, ...fRows.map((r) => r.friend_id)]));
      const { rows: profiles } = await pool.query("SELECT user_id, name, avatar_url, streak FROM profile WHERE user_id = ANY($1)", [ids]);
      const { rows: stepRows } = await pool.query("SELECT user_id, steps FROM step_entries WHERE user_id = ANY($1) AND date = $2", [ids, date]);
      const { rows: dietRows } = await pool.query(
        "SELECT user_id, COALESCE(SUM(cal),0) AS cal, COALESCE(SUM(protein),0) AS protein FROM diet_entries WHERE user_id = ANY($1) AND date = $2 GROUP BY user_id",
        [ids, date]
      );
      const stepMap = new Map(stepRows.map((r) => [r.user_id, Number(r.steps) || 0]));
      const dietMap = new Map(dietRows.map((r) => [r.user_id, { cal: Math.round(Number(r.cal) || 0), protein: Math.round(Number(r.protein) || 0) }]));
      const entries = profiles.map((p) => {
        const steps = stepMap.get(p.user_id) || 0;
        const d = dietMap.get(p.user_id) || { cal: 0, protein: 0 };
        return {
          userId: p.user_id,
          name: p.name,
          avatarUrl: p.avatar_url || null,
          streak: Number(p.streak || 0),
          steps,
          burnedCal: Math.round(steps * 0.04),
          eatenCal: d.cal,
          protein: d.protein,
          isMe: p.user_id === userId,
        };
      });
      entries.sort((a, b) => b.steps - a.steps || b.eatenCal - a.eatenCal);
      const myCode = userId.startsWith("u_") ? userId.slice(2, 8).toUpperCase() : userId.slice(0, 6).toUpperCase();
      return { myCode: `FB-${myCode}`, entries };
    },
  };

  return api;
}
