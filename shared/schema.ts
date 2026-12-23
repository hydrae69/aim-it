import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Single-user app: userId is always "default"

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id").notNull(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: text("created_at").notNull(),
});

export const profile = sqliteTable("profile", {
  userId: text("user_id").primaryKey(),
  name: text("name").notNull(),
  age: integer("age").notNull(),
  weight: real("weight").notNull(),
  height: real("height").notNull(),
  goal: text("goal").notNull(), // lose | gain | fit
  targetWeight: real("target_weight"),
  targetWeeks: integer("target_weeks").notNull().default(12),
  gender: text("gender").notNull().default("male"), // male | female | other
  activityLevel: text("activity_level").notNull().default("moderate"), // sedentary | light | moderate | active
  joinedAt: text("joined_at").notNull(),
  streak: integer("streak").notNull().default(0),
  workouts: integer("workouts").notNull().default(0),
  stepGoal: integer("step_goal").notNull().default(10000),
  avatarUrl: text("avatar_url"),
  customCalories: integer("custom_calories"),
});

export const subscription = sqliteTable("subscription", {
  userId: text("user_id").primaryKey(),
  plan: text("plan").notNull(), // daily | monthly
  startedAt: text("started_at").notNull(),
  expiresAt: text("expires_at").notNull(),
  razorpayPaymentId: text("razorpay_payment_id"),
});

export const weightEntries = sqliteTable("weight_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id").notNull(),
  date: text("date").notNull(),
  weightKg: real("weight_kg").notNull(),
});

export const stepEntries = sqliteTable("step_entries", {
  userId: text("user_id").notNull(),
  date: text("date").notNull(),
  steps: integer("steps").notNull().default(0),
});

export const workoutLog = sqliteTable("workout_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id").notNull(),
  date: text("date").notNull(),
  planId: text("plan_id").notNull(),
  planName: text("plan_name").notNull(),
  timestamp: integer("timestamp").notNull(),
});

export const dietEntries = sqliteTable("diet_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id").notNull(),
  date: text("date").notNull(),
  name: text("name").notNull(),
  emoji: text("emoji").notNull(),
  grams: real("grams").notNull(),
  meal: text("meal").notNull(),
  cal: real("cal").notNull(),
  protein: real("protein").notNull(),
  carbs: real("carbs").notNull(),
  fat: real("fat").notNull(),
  time: text("time"),
});

export const waterEntries = sqliteTable("water_entries", {
  userId: text("user_id").notNull(),
  date: text("date").notNull(),
  glasses: integer("glasses").notNull().default(0),
});

export const customPlans = sqliteTable("custom_plans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  emoji: text("emoji").notNull().default("🏋️"),
  // JSON-encoded array of exercise objects: [{name, sets, reps, restSec, tips}]
  exercises: text("exercises").notNull(),
  // JSON-encoded AI analysis: {muscles:[{name,pct}], balanceScore, suggestions:[]}
  analysis: text("analysis"),
  duration: integer("duration").notNull().default(30),
  createdAt: integer("created_at").notNull(),
});

export const bodyMeasurements = sqliteTable("body_measurements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id").notNull(),
  date: text("date").notNull(),
  waist: real("waist"),
  chest: real("chest"),
  arms: real("arms"),
});

export const workoutSets = sqliteTable("workout_sets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id").notNull(),
  date: text("date").notNull(),
  exerciseName: text("exercise_name").notNull(),
  setNumber: integer("set_number").notNull(),
  weightKg: real("weight_kg").notNull().default(0),
  reps: integer("reps").notNull().default(0),
  timestamp: integer("timestamp").notNull(),
});

export const supportTickets = sqliteTable("support_tickets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id").notNull(),
  category: text("category").notNull().default("bug"),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("open"),
  createdAt: text("created_at").notNull(),
});

export const friendships = sqliteTable("friendships", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id").notNull(),
  friendId: text("friend_id").notNull(),
  createdAt: text("created_at").notNull(),
});

// Insert schemas
export const insertProfileSchema = createInsertSchema(profile);
export const insertSubscriptionSchema = createInsertSchema(subscription);
export const insertWeightEntrySchema = createInsertSchema(weightEntries).omit({ id: true });
export const insertStepEntrySchema = createInsertSchema(stepEntries);
export const insertWorkoutLogSchema = createInsertSchema(workoutLog).omit({ id: true });
export const insertDietEntrySchema = createInsertSchema(dietEntries).omit({ id: true });
export const insertWaterEntrySchema = createInsertSchema(waterEntries);
export const insertBodyMeasurementSchema = createInsertSchema(bodyMeasurements).omit({ id: true });
export const insertCustomPlanSchema = createInsertSchema(customPlans).omit({ id: true });
export const insertWorkoutSetSchema = createInsertSchema(workoutSets).omit({ id: true });
export const insertSupportTicketSchema = createInsertSchema(supportTickets).omit({ id: true });

// Types
export type Profile = typeof profile.$inferSelect;
export type InsertProfile = z.infer<typeof insertProfileSchema>;
export type Subscription = typeof subscription.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type WeightEntry = typeof weightEntries.$inferSelect;
export type InsertWeightEntry = z.infer<typeof insertWeightEntrySchema>;
export type StepEntry = typeof stepEntries.$inferSelect;
export type InsertStepEntry = z.infer<typeof insertStepEntrySchema>;
export type WorkoutLog = typeof workoutLog.$inferSelect;
export type InsertWorkoutLog = z.infer<typeof insertWorkoutLogSchema>;
export type DietEntry = typeof dietEntries.$inferSelect;
export type InsertDietEntry = z.infer<typeof insertDietEntrySchema>;
export type WaterEntry = typeof waterEntries.$inferSelect;
export type InsertWaterEntry = z.infer<typeof insertWaterEntrySchema>;
export type BodyMeasurement = typeof bodyMeasurements.$inferSelect;
export type InsertBodyMeasurement = z.infer<typeof insertBodyMeasurementSchema>;
export type CustomPlan = typeof customPlans.$inferSelect;
export type InsertCustomPlan = z.infer<typeof insertCustomPlanSchema>;
export type WorkoutSet = typeof workoutSets.$inferSelect;
export type InsertWorkoutSet = z.infer<typeof insertWorkoutSetSchema>;
export type SupportTicket = typeof supportTickets.$inferSelect;
export type InsertSupportTicket = z.infer<typeof insertSupportTicketSchema>;
export type UserAccount = typeof users.$inferSelect;
