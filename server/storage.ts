import {
  users, profile, subscription, weightEntries, stepEntries, workoutLog, dietEntries, waterEntries, bodyMeasurements, customPlans, workoutSets, supportTickets, friendships,
} from "../shared/schema.js";
import type {
  Profile, InsertProfile, Subscription, InsertSubscription,
  WeightEntry, InsertWeightEntry, StepEntry,
  WorkoutLog, InsertWorkoutLog, DietEntry, InsertDietEntry,
  WaterEntry, BodyMeasurement, InsertBodyMeasurement,
  CustomPlan, InsertCustomPlan, WorkoutSet, InsertWorkoutSet,
  SupportTicket, InsertSupportTicket,
} from "../shared/schema.js";
import { eq, and, desc } from "drizzle-orm";
import { createPgStorage } from "./pgStorage.js";

export type StorageBackend = ReturnType<typeof createPgStorage>;

async function createSqliteStorage(): Promise<StorageBackend> {
  const [{ drizzle }, { default: Database }] = await Promise.all([
    import("drizzle-orm/better-sqlite3"),
    import("better-sqlite3"),
  ]);

  const sqlite = new Database("data.db");
  sqlite.pragma("journal_mode = WAL");

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS profile (
      user_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      age INTEGER NOT NULL,
      weight REAL NOT NULL,
      height REAL NOT NULL,
      goal TEXT NOT NULL,
      target_weight REAL,
      target_weeks INTEGER NOT NULL DEFAULT 12,
      gender TEXT NOT NULL DEFAULT 'male',
      activity_level TEXT NOT NULL DEFAULT 'moderate',
      joined_at TEXT NOT NULL,
      streak INTEGER NOT NULL DEFAULT 0,
      workouts INTEGER NOT NULL DEFAULT 0,
      step_goal INTEGER NOT NULL DEFAULT 10000,
      avatar_url TEXT,
      custom_calories INTEGER
    );
    CREATE TABLE IF NOT EXISTS subscription (
      user_id TEXT PRIMARY KEY,
      plan TEXT NOT NULL,
      started_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      razorpay_payment_id TEXT
    );
    CREATE TABLE IF NOT EXISTS weight_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL DEFAULT 'default',
      date TEXT NOT NULL,
      weight_kg REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS step_entries (
      user_id TEXT NOT NULL DEFAULT 'default',
      date TEXT NOT NULL,
      steps INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, date)
    );
    CREATE TABLE IF NOT EXISTS workout_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL DEFAULT 'default',
      date TEXT NOT NULL,
      plan_id TEXT NOT NULL,
      plan_name TEXT NOT NULL,
      timestamp INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS diet_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL DEFAULT 'default',
      date TEXT NOT NULL,
      name TEXT NOT NULL,
      emoji TEXT NOT NULL,
      grams REAL NOT NULL,
      meal TEXT NOT NULL,
      cal REAL NOT NULL,
      protein REAL NOT NULL,
      carbs REAL NOT NULL,
      fat REAL NOT NULL,
      time TEXT
    );
    CREATE TABLE IF NOT EXISTS water_entries (
      user_id TEXT NOT NULL DEFAULT 'default',
      date TEXT NOT NULL,
      glasses INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, date)
    );
    CREATE TABLE IF NOT EXISTS body_measurements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL DEFAULT 'default',
      date TEXT NOT NULL,
      waist REAL,
      chest REAL,
      arms REAL
    );
    CREATE TABLE IF NOT EXISTS custom_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      emoji TEXT NOT NULL DEFAULT '🏋️',
      exercises TEXT NOT NULL,
      analysis TEXT,
      duration INTEGER NOT NULL DEFAULT 30,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS workout_sets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL DEFAULT 'default',
      date TEXT NOT NULL,
      exercise_name TEXT NOT NULL,
      set_number INTEGER NOT NULL,
      weight_kg REAL NOT NULL DEFAULT 0,
      reps INTEGER NOT NULL DEFAULT 0,
      timestamp INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS support_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'bug',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS friendships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      friend_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  function ensureUserIdColumn(table: string) {
    const cols: any[] = sqlite.prepare(`PRAGMA table_info(${table})`).all() as any[];
    if (!cols.some((c) => c.name === "user_id")) {
      sqlite.exec(`ALTER TABLE ${table} ADD COLUMN user_id TEXT NOT NULL DEFAULT 'default'`);
    }
  }
  ["weight_entries", "step_entries", "workout_log", "diet_entries", "water_entries", "body_measurements"].forEach(ensureUserIdColumn);

  const profCols: any[] = sqlite.prepare(`PRAGMA table_info(profile)`).all() as any[];
  if (!profCols.some((c) => c.name === "gender")) {
    sqlite.exec(`ALTER TABLE profile ADD COLUMN gender TEXT NOT NULL DEFAULT 'male'`);
  }
  if (!profCols.some((c) => c.name === "activity_level")) {
    sqlite.exec(`ALTER TABLE profile ADD COLUMN activity_level TEXT NOT NULL DEFAULT 'moderate'`);
  }
  if (!profCols.some((c) => c.name === "target_weight")) {
    sqlite.exec(`ALTER TABLE profile ADD COLUMN target_weight REAL`);
  }
  if (!profCols.some((c) => c.name === "target_weeks")) {
    sqlite.exec(`ALTER TABLE profile ADD COLUMN target_weeks INTEGER NOT NULL DEFAULT 12`);
  }
  if (!profCols.some((c) => c.name === "avatar_url")) {
    sqlite.exec(`ALTER TABLE profile ADD COLUMN avatar_url TEXT`);
  }
  if (!profCols.some((c) => c.name === "custom_calories")) {
    sqlite.exec(`ALTER TABLE profile ADD COLUMN custom_calories INTEGER`);
  }

  const db = drizzle(sqlite);

  const api: StorageBackend = {
    async getUserByEmail(email: string) {
      const row = db.select().from(users).all().find((u) => u.email.toLowerCase() === email.toLowerCase());
      return row ? { userId: row.userId, email: row.email, passwordHash: row.passwordHash } : undefined;
    },

    async getUserByUserId(userId: string) {
      const row = db.select().from(users).where(eq(users.userId, userId)).get();
      return row ? { userId: row.userId, email: row.email } : undefined;
    },

    async createUser(u: { userId: string; email: string; passwordHash: string; createdAt: string }) {
      db.insert(users).values({ ...u, email: u.email.toLowerCase() }).run();
      return { userId: u.userId, email: u.email.toLowerCase() };
    },

    async computeActiveStreak(userId: string): Promise<number> {
      const activeDates = new Set<string>();
      for (const r of db.select({ d: workoutLog.date }).from(workoutLog).where(eq(workoutLog.userId, userId)).all()) activeDates.add(r.d);
      for (const r of db.select({ d: dietEntries.date }).from(dietEntries).where(eq(dietEntries.userId, userId)).all()) activeDates.add(r.d);
      for (const r of db.select({ d: stepEntries.date, s: stepEntries.steps }).from(stepEntries).where(eq(stepEntries.userId, userId)).all()) {
        if ((r.s || 0) > 0) activeDates.add(r.d);
      }
      for (const r of db.select({ d: waterEntries.date, g: waterEntries.glasses }).from(waterEntries).where(eq(waterEntries.userId, userId)).all()) {
        if ((r.g || 0) > 0) activeDates.add(r.d);
      }
      for (const r of db.select({ d: weightEntries.date }).from(weightEntries).where(eq(weightEntries.userId, userId)).all()) activeDates.add(r.d);
      const prof = db.select().from(profile).where(eq(profile.userId, userId)).get();
      if (prof?.joinedAt) activeDates.add(prof.joinedAt);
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
      const p = db.select().from(profile).where(eq(profile.userId, userId)).get();
      if (!p) return undefined;
      const computed = await api.computeActiveStreak(userId);
      if (computed > (p.streak || 0)) {
        db.update(profile).set({ streak: computed }).where(eq(profile.userId, userId)).run();
        return { ...p, streak: computed };
      }
      return p;
    },

    async upsertProfile(userId: string, p: Omit<InsertProfile, "userId">): Promise<Profile> {
      const existing = db.select().from(profile).where(eq(profile.userId, userId)).get();
      if (existing) {
        db.update(profile).set(p as any).where(eq(profile.userId, userId)).run();
      } else {
        db.insert(profile).values({ ...p, userId } as InsertProfile).run();
      }
      return (await api.getProfile(userId))!;
    },

    async getSubscription(userId: string): Promise<Subscription | undefined> {
      return db.select().from(subscription).where(eq(subscription.userId, userId)).get();
    },

    async upsertSubscription(userId: string, s: Omit<InsertSubscription, "userId">): Promise<Subscription> {
      const existing = await api.getSubscription(userId);
      if (existing) {
        db.update(subscription).set(s).where(eq(subscription.userId, userId)).run();
      } else {
        db.insert(subscription).values({ ...s, userId }).run();
      }
      return (await api.getSubscription(userId))!;
    },

    async getWeightEntries(userId: string): Promise<WeightEntry[]> {
      return db.select().from(weightEntries).where(eq(weightEntries.userId, userId)).orderBy(weightEntries.date).all();
    },

    async addWeightEntry(userId: string, w: Omit<InsertWeightEntry, "userId">): Promise<WeightEntry> {
      return db.insert(weightEntries).values({ ...w, userId } as InsertWeightEntry).returning().get();
    },

    async deleteWeightEntry(userId: string, id: number): Promise<void> {
      db.delete(weightEntries).where(and(eq(weightEntries.id, id), eq(weightEntries.userId, userId))).run();
    },

    async getStepEntries(userId: string): Promise<StepEntry[]> {
      return db.select().from(stepEntries).where(eq(stepEntries.userId, userId)).orderBy(stepEntries.date).all();
    },

    async getStepEntry(userId: string, date: string): Promise<StepEntry | undefined> {
      return db.select().from(stepEntries).where(and(eq(stepEntries.userId, userId), eq(stepEntries.date, date))).get();
    },

    async upsertStepEntry(userId: string, date: string, steps: number): Promise<StepEntry> {
      const existing = await api.getStepEntry(userId, date);
      if (existing) {
        db.update(stepEntries).set({ steps }).where(and(eq(stepEntries.userId, userId), eq(stepEntries.date, date))).run();
      } else {
        db.insert(stepEntries).values({ userId, date, steps }).run();
      }
      return (await api.getStepEntry(userId, date))!;
    },

    async getWorkoutLog(userId: string): Promise<WorkoutLog[]> {
      return db.select().from(workoutLog).where(eq(workoutLog.userId, userId)).orderBy(desc(workoutLog.timestamp)).all();
    },

    async addWorkoutLog(userId: string, w: Omit<InsertWorkoutLog, "userId">): Promise<WorkoutLog> {
      return db.insert(workoutLog).values({ ...w, userId } as InsertWorkoutLog).returning().get();
    },

    async getDietEntriesForDate(userId: string, date: string): Promise<DietEntry[]> {
      return db.select().from(dietEntries).where(and(eq(dietEntries.userId, userId), eq(dietEntries.date, date))).all();
    },

    async getRecentDietEntries(userId: string): Promise<DietEntry[]> {
      const rows = db.select().from(dietEntries).where(eq(dietEntries.userId, userId)).orderBy(desc(dietEntries.id)).limit(60).all();
      const seen = new Set<string>();
      const out: DietEntry[] = [];
      for (const r of rows) {
        const key = `${r.name.toLowerCase()}|${r.grams}|${r.meal}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(r);
        if (out.length >= 12) break;
      }
      return out;
    },

    async addDietEntry(userId: string, d: Omit<InsertDietEntry, "userId">): Promise<DietEntry> {
      return db.insert(dietEntries).values({ ...d, userId } as InsertDietEntry).returning().get();
    },

    async deleteDietEntry(userId: string, id: number): Promise<void> {
      db.delete(dietEntries).where(and(eq(dietEntries.id, id), eq(dietEntries.userId, userId))).run();
    },

    async getWaterForDate(userId: string, date: string): Promise<WaterEntry | undefined> {
      return db.select().from(waterEntries).where(and(eq(waterEntries.userId, userId), eq(waterEntries.date, date))).get();
    },

    async upsertWater(userId: string, date: string, glasses: number): Promise<WaterEntry> {
      const existing = await api.getWaterForDate(userId, date);
      if (existing) {
        db.update(waterEntries).set({ glasses }).where(and(eq(waterEntries.userId, userId), eq(waterEntries.date, date))).run();
      } else {
        db.insert(waterEntries).values({ userId, date, glasses }).run();
      }
      return (await api.getWaterForDate(userId, date))!;
    },

    async getCustomPlans(userId: string): Promise<CustomPlan[]> {
      return db.select().from(customPlans).where(eq(customPlans.userId, userId)).orderBy(desc(customPlans.createdAt)).all();
    },

    async getCustomPlan(userId: string, id: number): Promise<CustomPlan | undefined> {
      return db.select().from(customPlans).where(and(eq(customPlans.userId, userId), eq(customPlans.id, id))).get();
    },

    async addCustomPlan(userId: string, p: Omit<InsertCustomPlan, "userId">): Promise<CustomPlan> {
      return db.insert(customPlans).values({ ...p, userId } as InsertCustomPlan).returning().get();
    },

    async deleteCustomPlan(userId: string, id: number): Promise<void> {
      db.delete(customPlans).where(and(eq(customPlans.id, id), eq(customPlans.userId, userId))).run();
    },

    async updateCustomPlanAnalysis(userId: string, id: number, analysisJson: string): Promise<void> {
      db.update(customPlans).set({ analysis: analysisJson }).where(and(eq(customPlans.id, id), eq(customPlans.userId, userId))).run();
    },

    async getBodyMeasurements(userId: string): Promise<BodyMeasurement[]> {
      return db.select().from(bodyMeasurements).where(eq(bodyMeasurements.userId, userId)).orderBy(bodyMeasurements.date).all();
    },

    async addBodyMeasurement(userId: string, b: Omit<InsertBodyMeasurement, "userId">): Promise<BodyMeasurement> {
      return db.insert(bodyMeasurements).values({ ...b, userId } as InsertBodyMeasurement).returning().get();
    },

    async getWorkoutSets(userId: string): Promise<WorkoutSet[]> {
      return db.select().from(workoutSets).where(eq(workoutSets.userId, userId)).orderBy(desc(workoutSets.timestamp)).all();
    },

    async addWorkoutSet(userId: string, s: Omit<InsertWorkoutSet, "userId">): Promise<{ saved: WorkoutSet; isNewPR: boolean; prevBestKg: number }> {
      const weightKg = s.weightKg ?? 0;
      const reps = s.reps ?? 0;
      const existing = db.select().from(workoutSets)
        .where(and(eq(workoutSets.userId, userId), eq(workoutSets.exerciseName, s.exerciseName)))
        .all();
      const prevBestKg = existing.reduce((max, row) => Math.max(max, row.weightKg || 0), 0);
      const prevBestReps = existing.reduce((max, row) => (row.weightKg === prevBestKg ? Math.max(max, row.reps || 0) : max), 0);
      const isNewPR = (weightKg > 0 && weightKg > prevBestKg) || (weightKg === prevBestKg && reps > prevBestReps && reps > 0);
      const saved = db.insert(workoutSets).values({ ...s, weightKg, reps, userId } as InsertWorkoutSet).returning().get();
      return { saved, isNewPR, prevBestKg };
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
      return db.select().from(supportTickets).where(eq(supportTickets.userId, userId)).orderBy(desc(supportTickets.id)).all();
    },

    async addSupportTicket(userId: string, t: Omit<InsertSupportTicket, "userId">): Promise<SupportTicket> {
      return db.insert(supportTickets).values({ ...t, userId } as InsertSupportTicket).returning().get();
    },

    async addFriendByCode(userId: string, rawCode: string, createdAt: string): Promise<{ ok: boolean; message?: string; friendName?: string }> {
      const code = rawCode.trim().replace(/^fb-/i, "").toLowerCase();
      if (code.length < 4) return { ok: false, message: "Enter your friend's 6-character code" };
      const allProfs = db.select().from(profile).all();
      const match = allProfs.find((p) => p.userId.toLowerCase().startsWith(`u_${code}`) || p.userId.toLowerCase().startsWith(code));
      if (!match) return { ok: false, message: "No user found with that code" };
      if (match.userId === userId) return { ok: false, message: "That's your own code!" };
      const dup = db.select().from(friendships).where(and(eq(friendships.userId, userId), eq(friendships.friendId, match.userId))).get();
      if (!dup) {
        db.insert(friendships).values({ userId, friendId: match.userId, createdAt }).run();
      }
      return { ok: true, friendName: match.name };
    },

    async removeFriend(userId: string, friendId: string): Promise<void> {
      db.delete(friendships).where(and(eq(friendships.userId, userId), eq(friendships.friendId, friendId))).run();
    },

    async getFriendLeaderboard(userId: string, date: string) {
      const fRows = db.select().from(friendships).where(eq(friendships.userId, userId)).all();
      const ids = Array.from(new Set([userId, ...fRows.map((r) => r.friendId)]));
      const entries = ids.map((id) => {
        const p = db.select().from(profile).where(eq(profile.userId, id)).get();
        if (!p) return null;
        const st = db.select().from(stepEntries).where(and(eq(stepEntries.userId, id), eq(stepEntries.date, date))).get();
        const dRows = db.select().from(dietEntries).where(and(eq(dietEntries.userId, id), eq(dietEntries.date, date))).all();
        const steps = st?.steps || 0;
        const eatenCal = Math.round(dRows.reduce((s, r) => s + (r.cal || 0), 0));
        const protein = Math.round(dRows.reduce((s, r) => s + (r.protein || 0), 0));
        return {
          userId: p.userId,
          name: p.name,
          avatarUrl: p.avatarUrl || null,
          streak: p.streak || 0,
          steps,
          burnedCal: Math.round(steps * 0.04),
          eatenCal,
          protein,
          isMe: p.userId === userId,
        };
      }).filter(Boolean) as any[];
      entries.sort((a, b) => b.steps - a.steps || b.eatenCal - a.eatenCal);
      const myCode = userId.startsWith("u_") ? userId.slice(2, 8).toUpperCase() : userId.slice(0, 6).toUpperCase();
      return { myCode: `FB-${myCode}`, entries };
    },
  };

  return api;
}

let backendPromise: Promise<StorageBackend> | null = null;
function getBackend(): Promise<StorageBackend> {
  if (!backendPromise) {
    const dbUrl = (process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL)?.trim();
    backendPromise = dbUrl ? Promise.resolve(createPgStorage(dbUrl)) : createSqliteStorage();
  }
  return backendPromise;
}

export const storage: StorageBackend = {
  getUserByEmail: async (email) => (await getBackend()).getUserByEmail(email),
  getUserByUserId: async (userId) => (await getBackend()).getUserByUserId(userId),
  createUser: async (u) => (await getBackend()).createUser(u),
  computeActiveStreak: async (userId) => (await getBackend()).computeActiveStreak(userId),
  getProfile: async (userId) => (await getBackend()).getProfile(userId),
  upsertProfile: async (userId, p) => (await getBackend()).upsertProfile(userId, p),
  getSubscription: async (userId) => (await getBackend()).getSubscription(userId),
  upsertSubscription: async (userId, s) => (await getBackend()).upsertSubscription(userId, s),
  getWeightEntries: async (userId) => (await getBackend()).getWeightEntries(userId),
  addWeightEntry: async (userId, w) => (await getBackend()).addWeightEntry(userId, w),
  deleteWeightEntry: async (userId, id) => (await getBackend()).deleteWeightEntry(userId, id),
  getStepEntries: async (userId) => (await getBackend()).getStepEntries(userId),
  getStepEntry: async (userId, date) => (await getBackend()).getStepEntry(userId, date),
  upsertStepEntry: async (userId, date, steps) => (await getBackend()).upsertStepEntry(userId, date, steps),
  getWorkoutLog: async (userId) => (await getBackend()).getWorkoutLog(userId),
  addWorkoutLog: async (userId, w) => (await getBackend()).addWorkoutLog(userId, w),
  getDietEntriesForDate: async (userId, date) => (await getBackend()).getDietEntriesForDate(userId, date),
  getRecentDietEntries: async (userId) => (await getBackend()).getRecentDietEntries(userId),
  addDietEntry: async (userId, d) => (await getBackend()).addDietEntry(userId, d),
  deleteDietEntry: async (userId, id) => (await getBackend()).deleteDietEntry(userId, id),
  getWaterForDate: async (userId, date) => (await getBackend()).getWaterForDate(userId, date),
  upsertWater: async (userId, date, glasses) => (await getBackend()).upsertWater(userId, date, glasses),
  getCustomPlans: async (userId) => (await getBackend()).getCustomPlans(userId),
  getCustomPlan: async (userId, id) => (await getBackend()).getCustomPlan(userId, id),
  addCustomPlan: async (userId, p) => (await getBackend()).addCustomPlan(userId, p),
  deleteCustomPlan: async (userId, id) => (await getBackend()).deleteCustomPlan(userId, id),
  updateCustomPlanAnalysis: async (userId, id, analysisJson) => (await getBackend()).updateCustomPlanAnalysis(userId, id, analysisJson),
  getBodyMeasurements: async (userId) => (await getBackend()).getBodyMeasurements(userId),
  addBodyMeasurement: async (userId, b) => (await getBackend()).addBodyMeasurement(userId, b),
  getWorkoutSets: async (userId) => (await getBackend()).getWorkoutSets(userId),
  addWorkoutSet: async (userId, s) => (await getBackend()).addWorkoutSet(userId, s),
  getExercisePRs: async (userId) => (await getBackend()).getExercisePRs(userId),
  getSupportTickets: async (userId) => (await getBackend()).getSupportTickets(userId),
  addSupportTicket: async (userId, t) => (await getBackend()).addSupportTicket(userId, t),
  addFriendByCode: async (userId, code, createdAt) => (await getBackend()).addFriendByCode(userId, code, createdAt),
  removeFriend: async (userId, friendId) => (await getBackend()).removeFriend(userId, friendId),
  getFriendLeaderboard: async (userId, date) => (await getBackend()).getFriendLeaderboard(userId, date),
};
