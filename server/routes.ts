import type { Express } from "express";
import type { Server } from "node:http";
import crypto from "node:crypto";
import { storage } from "./storage.js";
import {
  insertProfileSchema,
  insertWeightEntrySchema,
  insertWorkoutLogSchema,
  insertDietEntrySchema,
  insertBodyMeasurementSchema,
} from "../shared/schema.js";
import { calcNutritionTargets } from "../shared/nutrition.js";
import { z } from "zod";

function today() {
  return new Date().toISOString().split("T")[0];
}

const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const AI_KEY = GEMINI_KEY || ANTHROPIC_KEY;
const AI_PROVIDER: "gemini" | "anthropic" | null = GEMINI_KEY ? "gemini" : ANTHROPIC_KEY ? "anthropic" : null;
const RZ_KEY_ID = process.env.RAZORPAY_KEY_ID;
const RZ_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

// Lazily load Razorpay SDK only if configured
let Razorpay: any = null;
async function getRazorpay() {
  if (!RZ_KEY_ID || !RZ_KEY_SECRET) return null;
  if (!Razorpay) {
    try {
      const mod = await import("razorpay");
      Razorpay = (mod as any).default || mod;
    } catch (e) {
      console.error("razorpay SDK load failed", e);
      return null;
    }
  }
  return new Razorpay({ key_id: RZ_KEY_ID, key_secret: RZ_KEY_SECRET });
}

// Parse a single cookie value out of the Cookie header.
function parseCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  const parts = header.split(/;\s*/);
  for (const p of parts) {
    const eq = p.indexOf("=");
    if (eq < 0) continue;
    if (p.slice(0, eq).trim() === name) return decodeURIComponent(p.slice(eq + 1));
  }
  return null;
}

function newUid(): string {
  return "u_" + crypto.randomBytes(12).toString("hex");
}

const SESSION_SECRET = process.env.SESSION_SECRET || process.env.DATABASE_URL || process.env.POSTGRES_URL || "fitbharat_local_secret";

function signUid(uid: string): string {
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(uid).digest("hex").slice(0, 24);
  return `${uid}.${sig}`;
}

function verifyCookieUid(raw: string | null): string | null {
  if (!raw) return null;
  if (/^u_[a-f0-9]{24}$/.test(raw)) return raw;
  const dot = raw.indexOf(".");
  if (dot < 0) return null;
  const uid = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  if (!/^u_[a-f0-9]{24}$/.test(uid)) return null;
  const expected = crypto.createHmac("sha256", SESSION_SECRET).update(uid).digest("hex").slice(0, 24);
  if (sig.length !== expected.length) return null;
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)) ? uid : null;
  } catch {
    return null;
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hex, "hex");
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  // ─── CORS for Capacitor native Android & iOS apps ───
  const ALLOWED_ORIGINS = new Set(["capacitor://localhost", "http://localhost", "https://localhost"]);
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && ALLOWED_ORIGINS.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-sync-token");
    }
    if (req.method === "OPTIONS") return res.status(204).end();
    next();
  });

  // ─── Per-device / authenticated user ID middleware ───
  const IS_PROD = process.env.NODE_ENV === "production";
  const COOKIE_NAME = IS_PROD ? "__Host-fb_uid" : "fb_uid";
  const cookieAttrs = IS_PROD
    ? `Max-Age=63072000; Path=/; HttpOnly; Secure; SameSite=None`
    : `Max-Age=63072000; Path=/; HttpOnly; SameSite=Lax`;

  function setAuthCookie(res: any, uid: string, signed = false) {
    const val = signed ? signUid(uid) : uid;
    res.setHeader("Set-Cookie", `${COOKIE_NAME}=${val}; ${cookieAttrs}`);
  }

  app.use((req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Pragma", "no-cache");
    let uid = verifyCookieUid(parseCookie(req.headers.cookie, COOKIE_NAME));
    if (!uid) {
      uid = newUid();
      setAuthCookie(res, uid, false);
    }
    (req as any).userId = uid;
    res.setHeader("x-fb-uid", uid);
    next();
  });

  // ─── Auth (Email + Password) ───
  app.get("/api/auth/me", async (req, res) => {
    const uid = (req as any).userId;
    const acc = await storage.getUserByUserId(uid);
    res.json({ authenticated: Boolean(acc), email: acc?.email || null, userId: uid });
  });

  app.post("/api/auth/signup", async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Please enter a valid email address" });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }
    const existing = await storage.getUserByEmail(email);
    if (existing) {
      return res.status(409).json({ message: "Email already registered — please log in" });
    }
    const currentUid = (req as any).userId;
    const currentOwner = await storage.getUserByUserId(currentUid);
    const targetUid = currentOwner ? newUid() : currentUid;
    await storage.createUser({
      userId: targetUid,
      email,
      passwordHash: hashPassword(password),
      createdAt: today(),
    });
    setAuthCookie(res, targetUid, true);
    res.json({ ok: true, email, userId: targetUid });
  });

  app.post("/api/auth/login", async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password required" });
    }
    const user = await storage.getUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    setAuthCookie(res, user.userId, true);
    res.json({ ok: true, email: user.email, userId: user.userId });
  });

  app.post("/api/auth/logout", (_req, res) => {
    const freshUid = newUid();
    setAuthCookie(res, freshUid, false);
    res.json({ ok: true });
  });

  // ─── Health check ───
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(AI_PROVIDER), timestamp: new Date().toISOString() });
  });

  // ─── Lightweight AI rate limiter (25 requests / min / user) ───
  const aiHits = new Map<string, number[]>();
  app.use("/api/ai", (req, res, next) => {
    const key = String((req as any).userId || req.ip || "anon");
    const now = Date.now();
    const recent = (aiHits.get(key) || []).filter((ts) => now - ts < 60_000);
    if (recent.length >= 25) {
      return res.status(429).json({ message: "Too many AI requests. Please wait a minute and try again." });
    }
    recent.push(now);
    aiHits.set(key, recent);
    next();
  });

  // ─── Profile ───
  app.get("/api/profile", async (req, res) => {
    res.json((await storage.getProfile((req as any).userId)) || null);
  });
  app.post("/api/profile", async (req, res) => {
    const data = (insertProfileSchema.omit({ userId: true } as any) as any).partial({ joinedAt: true, streak: true, workouts: true, stepGoal: true, gender: true, activityLevel: true, targetWeight: true, targetWeeks: true, avatarUrl: true, customCalories: true }).parse({
      ...req.body,
      joinedAt: req.body.joinedAt || today(),
    });
    const saved = await storage.upsertProfile((req as any).userId, data as any);
    res.json(saved);
  });
  app.patch("/api/profile", async (req, res) => {
    const uid = (req as any).userId;
    const existing = await storage.getProfile(uid);
    if (!existing) return res.status(404).json({ message: "No profile" });
    const merged = { ...existing, ...req.body };
    delete (merged as any).userId;
    res.json(await storage.upsertProfile(uid, merged));
  });

  // ─── Subscription ───
  app.get("/api/subscription", async (req, res) => {
    const sub = await storage.getSubscription((req as any).userId);
    if (!sub) return res.json(null);
    // Check expiry
    const expired = new Date(sub.expiresAt).getTime() < Date.now();
    res.json({ ...sub, expired });
  });
  app.post("/api/subscription/demo", async (req, res) => {
    const { plan } = req.body as { plan: "daily" | "monthly" };
    const now = new Date();
    const expires = new Date(now);
    if (plan === "daily") expires.setDate(expires.getDate() + 1);
    else expires.setDate(expires.getDate() + 30);
    res.json(await storage.upsertSubscription((req as any).userId, {
      plan, startedAt: now.toISOString(), expiresAt: expires.toISOString(), razorpayPaymentId: null,
    }));
  });

  // 2-Day Free Trial (once per user)
  app.post("/api/subscription/trial", async (req, res) => {
    const uid = (req as any).userId;
    const existing = await storage.getSubscription(uid);
    if (existing) {
      return res.status(400).json({ message: "Free trial already used on this account" });
    }
    const now = new Date();
    const expires = new Date(now);
    expires.setDate(expires.getDate() + 2);
    const saved = await storage.upsertSubscription(uid, {
      plan: "trial",
      startedAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      razorpayPaymentId: "trial_2d",
    });
    res.json(saved);
  });

  // 30-Day Streak Free Membership Reward
  app.post("/api/subscription/claim-streak-reward", async (req, res) => {
    const uid = (req as any).userId;
    const prof = await storage.getProfile(uid);
    if (!prof) return res.status(404).json({ message: "Profile not found" });
    const streak = prof.streak || 0;
    if (streak < 30) {
      return res.status(400).json({ message: `Need 30-day streak (${30 - streak} days left)` });
    }
    const existing = await storage.getSubscription(uid);
    const nowMs = Date.now();
    const baseMs = existing ? Math.max(nowMs, new Date(existing.expiresAt).getTime()) : nowMs;
    const expires = new Date(baseMs);
    expires.setDate(expires.getDate() + 30);
    const saved = await storage.upsertSubscription(uid, {
      plan: "monthly",
      startedAt: existing?.startedAt || new Date(nowMs).toISOString(),
      expiresAt: expires.toISOString(),
      razorpayPaymentId: "streak_reward_30d",
    });
    // Deduct 30 days from streak cycle so they can earn another free month on the next 30-day run
    const merged: any = { ...prof, streak: Math.max(0, streak - 30) };
    delete merged.userId;
    await storage.upsertProfile(uid, merged);
    res.json({ success: true, subscription: saved, remainingStreak: merged.streak });
  });

  // ─── Razorpay ───
  app.get("/api/razorpay/config", (_req, res) => {
    res.json({
      configured: Boolean(RZ_KEY_ID && RZ_KEY_SECRET),
      keyId: RZ_KEY_ID || null,
    });
  });
  app.post("/api/razorpay/create-order", async (req, res) => {
    const { plan } = req.body as { plan: "daily" | "monthly" };
    if (plan !== "daily" && plan !== "monthly") return res.status(400).json({ message: "invalid plan" });
    const amount = plan === "daily" ? 1000 : 30000; // paise
    const rz = await getRazorpay();
    if (!rz) return res.status(503).json({ message: "Razorpay not configured", demo: true });
    try {
      const order = await rz.orders.create({
        amount, currency: "INR",
        receipt: `fb_${plan}_${Date.now()}`,
        notes: { plan },
      });
      res.json({ orderId: order.id, amount, currency: "INR", keyId: RZ_KEY_ID, plan });
    } catch (e: any) {
      console.error("razorpay create-order", e);
      res.status(500).json({ message: e?.message || "order failed" });
    }
  });
  app.post("/api/razorpay/verify", async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, plan } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !plan) {
      return res.status(400).json({ message: "missing fields" });
    }
    if (!RZ_KEY_SECRET) return res.status(503).json({ message: "not configured" });
    const expected = crypto
      .createHmac("sha256", RZ_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");
    if (expected !== razorpay_signature) return res.status(400).json({ message: "invalid signature" });
    const now = new Date();
    const expires = new Date(now);
    if (plan === "daily") expires.setDate(expires.getDate() + 1);
    else expires.setDate(expires.getDate() + 30);
    const saved = await storage.upsertSubscription((req as any).userId, {
      plan, startedAt: now.toISOString(), expiresAt: expires.toISOString(), razorpayPaymentId: razorpay_payment_id,
    });
    res.json({ success: true, expiresAt: saved.expiresAt, subscription: saved });
  });

  // ─── Weight ───
  app.get("/api/weight", async (req, res) => res.json(await storage.getWeightEntries((req as any).userId)));
  app.post("/api/weight", async (req, res) => {
    const uid = (req as any).userId;
    const data = insertWeightEntrySchema
      .omit({ userId: true } as any)
      .parse({ date: req.body.date || today(), weightKg: Number(req.body.weightKg) }) as { date: string; weightKg: number };
    const saved = await storage.addWeightEntry(uid, data as any);
    const prof = await storage.getProfile(uid);
    if (prof && data.weightKg > 0) {
      const merged: any = { ...prof, weight: data.weightKg };
      delete merged.userId;
      await storage.upsertProfile(uid, merged);
    }
    res.json(saved);
  });
  app.delete("/api/weight/:id", async (req, res) => {
    await storage.deleteWeightEntry((req as any).userId, Number(req.params.id));
    res.json({ ok: true });
  });

  // ─── Steps ───
  app.get("/api/steps", async (req, res) => res.json(await storage.getStepEntries((req as any).userId)));
  app.get("/api/steps/sync-token", (req, res) => {
    res.json({ token: signUid((req as any).userId) });
  });
  app.post("/api/steps/sync", async (req, res) => {
    const rawToken = String(req.body?.token || req.headers["x-sync-token"] || "").trim();
    const dot = rawToken.indexOf(".");
    if (dot < 0) return res.status(401).json({ message: "Invalid sync token" });
    const uid = verifyCookieUid(rawToken);
    if (!uid) return res.status(401).json({ message: "Invalid sync token" });
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.date || "")) ? String(req.body.date) : today();
    const steps = Math.max(0, Math.min(200000, Math.floor(Number(req.body?.steps) || 0)));
    const saved = await storage.upsertStepEntry(uid, date, steps);
    res.json({ ok: true, ...saved });
  });
  app.post("/api/steps/import", async (req, res) => {
    const uid = (req as any).userId;
    const entries = Array.isArray(req.body?.entries) ? req.body.entries.slice(0, 90) : [];
    let imported = 0;
    for (const item of entries) {
      const date = String(item?.date || "").slice(0, 10);
      const steps = Math.max(0, Math.min(200000, Math.floor(Number(item?.steps) || 0)));
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && steps > 0) {
        await storage.upsertStepEntry(uid, date, steps);
        imported++;
      }
    }
    res.json({ ok: true, imported });
  });
  app.get("/api/steps/:date", async (req, res) => res.json((await storage.getStepEntry((req as any).userId, req.params.date)) || { date: req.params.date, steps: 0 }));
  app.post("/api/steps", async (req, res) => {
    const date = req.body.date || today();
    const steps = Math.max(0, Math.floor(Number(req.body.steps) || 0));
    res.json(await storage.upsertStepEntry((req as any).userId, date, steps));
  });

  // ─── Workout log ───
  app.get("/api/workouts", async (req, res) => res.json(await storage.getWorkoutLog((req as any).userId)));
  app.post("/api/workouts", async (req, res) => {
    const data = insertWorkoutLogSchema.omit({ userId: true } as any).parse({
      date: req.body.date || today(),
      planId: String(req.body.planId),
      planName: String(req.body.planName),
      timestamp: Number(req.body.timestamp || Date.now()),
    });
    const uid = (req as any).userId;
    const saved = await storage.addWorkoutLog(uid, data as any);
    // Update profile streak/workouts
    const p = await storage.getProfile(uid);
    if (p) {
      const merged: any = { ...p, streak: Math.max((p.streak || 0), 1), workouts: (p.workouts || 0) + 1 };
      delete merged.userId;
      await storage.upsertProfile(uid, merged);
    }
    res.json(saved);
  });

  // ─── Progressive Overload: Sets & PRs ───
  app.get("/api/workout-prs", async (req, res) => {
    res.json(await storage.getExercisePRs((req as any).userId));
  });
  app.post("/api/workout-sets", async (req, res) => {
    const uid = (req as any).userId;
    const result = await storage.addWorkoutSet(uid, {
      date: req.body.date || today(),
      exerciseName: String(req.body.exerciseName || "Exercise").slice(0, 60),
      setNumber: Math.max(1, Math.floor(Number(req.body.setNumber) || 1)),
      weightKg: Math.max(0, Number(req.body.weightKg) || 0),
      reps: Math.max(0, Math.floor(Number(req.body.reps) || 0)),
      timestamp: Date.now(),
    });
    res.json(result);
  });

  // ─── Diet ───
  app.get("/api/diet/recent", async (req, res) => res.json(await storage.getRecentDietEntries((req as any).userId)));
  app.get("/api/diet/:date", async (req, res) => res.json(await storage.getDietEntriesForDate((req as any).userId, req.params.date)));
  app.post("/api/diet", async (req, res) => {
    const data = insertDietEntrySchema.omit({ userId: true } as any).parse({
      date: req.body.date || today(),
      name: String(req.body.name),
      emoji: String(req.body.emoji || "🍽️"),
      grams: Number(req.body.grams),
      meal: String(req.body.meal),
      cal: Number(req.body.cal),
      protein: Number(req.body.protein),
      carbs: Number(req.body.carbs),
      fat: Number(req.body.fat),
      time: req.body.time || null,
    });
    res.json(await storage.addDietEntry((req as any).userId, data as any));
  });
  app.delete("/api/diet/:id", async (req, res) => {
    await storage.deleteDietEntry((req as any).userId, Number(req.params.id));
    res.json({ ok: true });
  });

  // ─── Water ───
  app.get("/api/water/:date", async (req, res) => {
    const w = await storage.getWaterForDate((req as any).userId, req.params.date);
    res.json(w || { date: req.params.date, glasses: 0 });
  });
  app.post("/api/water", async (req, res) => {
    const date = req.body.date || today();
    const glasses = Math.max(0, Math.min(20, Math.floor(Number(req.body.glasses) || 0)));
    res.json(await storage.upsertWater((req as any).userId, date, glasses));
  });

  // ─── Body measurements ───
  app.get("/api/measurements", async (req, res) => res.json(await storage.getBodyMeasurements((req as any).userId)));
  app.post("/api/measurements", async (req, res) => {
    const data = insertBodyMeasurementSchema.parse({
      date: req.body.date || today(),
      waist: req.body.waist !== undefined ? Number(req.body.waist) : null,
      chest: req.body.chest !== undefined ? Number(req.body.chest) : null,
      arms: req.body.arms !== undefined ? Number(req.body.arms) : null,
    });
    res.json(await storage.addBodyMeasurement((req as any).userId, data as any));
  });

  // ─── AI proxy ───
  async function callAnthropic(body: any) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_KEY!,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      const text = await r.text();
      throw new Error(`anthropic ${r.status}: ${text}`);
    }
    return r.json();
  }

  // Call Gemini with a system prompt + chat messages. Returns plain text.
  async function callGemini(opts: { system: string; messages: { role: string; content: string }[]; maxTokens?: number; }) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`;
    const contents = opts.messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));
    const body = {
      systemInstruction: { parts: [{ text: opts.system }] },
      contents,
      generationConfig: { maxOutputTokens: opts.maxTokens || 1000, temperature: 0.7 },
    };
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      const text = await r.text();
      throw new Error(`gemini ${r.status}: ${text}`);
    }
    const data: any = await r.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") || "";
    return text;
  }

  app.post("/api/ai/food-search", async (req, res) => {
    if (!AI_PROVIDER) return res.status(503).json({ message: "AI not configured — set GEMINI_API_KEY or ANTHROPIC_API_KEY", configured: false });
    const { query } = req.body || {};
    if (!query || String(query).trim().length < 2) return res.json([]);
    const sys =
      "You are a nutritional database. Return ONLY a valid JSON array, no explanation, no markdown, no backticks. Nutritional values per 100g or 100ml. For Indian packaged foods use actual product values. Format: [{name,emoji,cal,protein,carbs,fat}]. 1-3 variants if relevant. Empty array [] if food does not exist.";
    try {
      let text = "[]";
      if (AI_PROVIDER === "gemini") {
        text = await callGemini({
          system: sys,
          messages: [{ role: "user", content: "Nutritional info for: " + query }],
          maxTokens: 500,
        });
      } else {
        const data: any = await callAnthropic({
          model: "claude-sonnet-4-20250514",
          max_tokens: 500,
          system: sys,
          messages: [{ role: "user", content: "Nutritional info for: " + query }],
        });
        text = data?.content?.find?.((c: any) => c.type === "text")?.text || "[]";
      }
      const clean = text.replace(/```json|```/g, "").trim();
      let parsed: any[] = [];
      try { parsed = JSON.parse(clean); } catch { parsed = []; }
      if (!Array.isArray(parsed)) parsed = [];
      res.json(parsed);
    } catch (e: any) {
      console.error("food-search", e);
      res.status(500).json({ message: e?.message || "ai error" });
    }
  });

  app.post("/api/ai/coach", async (req, res) => {
    if (!AI_PROVIDER) return res.status(503).json({ message: "AI not configured — set GEMINI_API_KEY or ANTHROPIC_API_KEY", configured: false });
    const { messages, profile: prof, dietSummary, language } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) return res.status(400).json({ message: "messages required" });
    try {
      const bmi = prof?.weight && prof?.height
        ? (Number(prof.weight) / ((Number(prof.height) / 100) ** 2)).toFixed(1)
        : "?";
      const goalText = prof?.goal === "lose" ? "weight loss / fat burn"
        : prof?.goal === "gain" ? "muscle gain / bulking"
        : "general fitness and staying healthy";
      const { calTarget, proteinTarget } = calcNutritionTargets(prof);
      const langRule = language === "hinglish"
        ? "Reply in friendly, natural Indian Hinglish (mix of simple Hindi in Latin script and English, like 'Bhai, aaj 30g protein aur chahiye — 50g soya chunks ya 2 anda bhurji le lo!')."
        : "Use simple, friendly English.";
      const sys = `You are a personal fitness and nutrition coach for Indians. ${langRule} Be practical, motivating, and concise — max 4-5 sentences unless explaining an exercise in detail. User profile: Name=${prof?.name || ""}, Age=${prof?.age || ""}, Gender=${prof?.gender || "male"}, Activity=${prof?.activityLevel || "moderate"}, Weight=${prof?.weight || ""}kg, Height=${prof?.height || ""}cm, BMI=${bmi}, Goal=${goalText}, Daily Target=${calTarget} kcal & ${proteinTarget}g protein. Today's intake: ${dietSummary?.cal ?? 0} kcal, Protein=${dietSummary?.protein ?? 0}g. Always suggest bodyweight exercises and affordable Indian food options (dal, roti, paneer, soya chunks etc).`;
      let text = "Something went wrong.";
      if (AI_PROVIDER === "gemini") {
        text = await callGemini({
          system: sys,
          messages: messages.map((m: any) => ({ role: m.role, content: m.content })),
          maxTokens: 1000,
        }) || text;
      } else {
        const data: any = await callAnthropic({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: sys,
          messages: messages.map((m: any) => ({ role: m.role, content: m.content })),
        });
        text = data?.content?.find?.((c: any) => c.type === "text")?.text || text;
      }
      res.json({ text });
    } catch (e: any) {
      console.error("coach", e);
      res.status(500).json({ message: e?.message || "ai error" });
    }
  });

  // ─── Custom workout plans ───
  app.get("/api/custom-plans", async (req, res) => {
    res.json(await storage.getCustomPlans((req as any).userId));
  });
  app.post("/api/custom-plans", async (req, res) => {
    const uid = (req as any).userId;
    const exercises = Array.isArray(req.body.exercises) ? req.body.exercises : [];
    if (exercises.length === 0) return res.status(400).json({ message: "At least one exercise required" });
    const saved = await storage.addCustomPlan(uid, {
      name: String(req.body.name || "My Workout").slice(0, 50),
      emoji: String(req.body.emoji || "🏋️").slice(0, 4),
      exercises: JSON.stringify(exercises),
      analysis: req.body.analysis ? JSON.stringify(req.body.analysis) : null,
      duration: Math.max(5, Math.min(180, Number(req.body.duration) || 30)),
      createdAt: Date.now(),
    });
    res.json(saved);
  });
  app.patch("/api/custom-plans/:id", async (req, res) => {
    const uid = (req as any).userId;
    const id = Number(req.params.id);
    const analysis = req.body?.analysis ? JSON.stringify(req.body.analysis) : null;
    if (!id || !analysis) return res.status(400).json({ message: "id and analysis required" });
    await storage.updateCustomPlanAnalysis(uid, id, analysis);
    res.json({ ok: true });
  });
  app.delete("/api/custom-plans/:id", async (req, res) => {
    await storage.deleteCustomPlan((req as any).userId, Number(req.params.id));
    res.json({ ok: true });
  });

  // AI workout analyzer
  app.post("/api/ai/analyze-workout", async (req, res) => {
    if (!AI_PROVIDER) return res.status(503).json({ message: "AI not configured — set GEMINI_API_KEY on the server", configured: false });
    const exercises = Array.isArray(req.body.exercises) ? req.body.exercises : [];
    if (exercises.length === 0) return res.status(400).json({ message: "exercises required" });
    const planName = typeof req.body.planName === "string" ? req.body.planName.trim() : "";
    const exList = exercises.map((e: any) => `${e.name} (${e.sets || 3}x${e.reps || 10}, rest ${e.rest ?? 60}s)`).join(", ");
    const sys = `You are a practical Indian strength & fitness coach analyzing a workout day. Return ONLY a valid JSON object, no markdown, no backticks, no explanation. Format strictly:
{"muscles":[{"name":"Chest","pct":35}],"balanceScore":7,"summary":"one sentence","good":["..."],"add":[{"name":"Face Pulls","sets":3,"reps":"12-15","rest":60,"emoji":"🎯","reason":"..."}],"remove":[{"name":"...","reason":"..."}],"efficiencyTips":["..."],"suggestions":["..."]}
Rules:
- Muscle groups: Chest, Back, Shoulders, Biceps, Triceps, Core, Quads, Hamstrings, Glutes, Calves. Include only muscles actually trained. pct values must sum to 100.
- balanceScore is 1-10 (10 = very well structured for that day, 5 = decent, 1 = imbalanced).
- good: 1-3 short bullets on what is already good in this workout (compound lifts, volume, etc.).
- add: 1-3 specific exercises to add to fill gaps or boost efficiency (do not suggest exercises already in the list).
- remove: 0-2 exercises from the user's list that are redundant or low-value (empty array [] if all exercises are good).
- efficiencyTips: 1-2 short tips on exercise order, rest time, or supersets to make this day more efficient.
- suggestions: 2-3 short overall tips.`;
    try {
      let text = "{}";
      const userPrompt = `${planName ? `Workout name: ${planName}. ` : ""}Exercises: ${exList}`;
      if (AI_PROVIDER === "gemini") {
        text = await callGemini({ system: sys, messages: [{ role: "user", content: userPrompt }], maxTokens: 900 });
      } else {
        const data: any = await callAnthropic({ model: "claude-sonnet-4-20250514", max_tokens: 900, system: sys, messages: [{ role: "user", content: userPrompt }] });
        text = data?.content?.find?.((c: any) => c.type === "text")?.text || "{}";
      }
      const clean = text.replace(/```json|```/g, "").trim();
      let parsed: any = {};
      try { parsed = JSON.parse(clean); } catch { parsed = {}; }
      if (!Array.isArray(parsed.muscles)) parsed.muscles = [];
      if (typeof parsed.balanceScore !== "number") parsed.balanceScore = 5;
      if (typeof parsed.summary !== "string") parsed.summary = "";
      if (!Array.isArray(parsed.good)) parsed.good = [];
      if (!Array.isArray(parsed.add)) parsed.add = [];
      if (!Array.isArray(parsed.remove)) parsed.remove = [];
      if (!Array.isArray(parsed.efficiencyTips)) parsed.efficiencyTips = [];
      if (!Array.isArray(parsed.suggestions)) parsed.suggestions = [];
      res.json(parsed);
    } catch (e: any) {
      console.error("analyze-workout", e);
      res.status(500).json({ message: e?.message || "ai error" });
    }
  });

  // AI daily diet suggester (affordable Indian meals tailored to user goals & remaining macros)
  app.post("/api/ai/suggest-diet", async (req, res) => {
    if (!AI_PROVIDER) return res.status(503).json({ message: "AI not configured — set GEMINI_API_KEY on the server", configured: false });
    const { profile: prof, dietSummary, preference, budgetMode } = req.body || {};
    const { calTarget, proteinTarget } = calcNutritionTargets(prof);
    const eatenCal = Math.round(Number(dietSummary?.cal) || 0);
    const eatenProtein = Math.round(Number(dietSummary?.protein) || 0);
    const remainingCal = Math.max(300, calTarget - eatenCal);
    const remainingProtein = Math.max(20, proteinTarget - eatenProtein);
    const prefText = preference === "veg" ? "strictly vegetarian (no eggs/meat)"
      : preference === "eggetarian" ? "eggetarian (veg + eggs, no meat/fish)"
      : "Indian non-veg & veg";
    const modeText = budgetMode === "hostel"
      ? "Hostel / PG friendly: minimal cooking (kettle/no-cook items like oats, sattu, roasted chana, curd, boiled eggs, bread, banana, mess dal-roti)"
      : budgetMode === "under100"
        ? "Ultra-budget Under ₹100/day total: maximize protein per rupee (soya chunks, peanuts, chana, dal, eggs, seasonal sabzi, roti)"
        : budgetMode === "home"
          ? "Home-cooked Indian tiffin/ghar ka khana (dal, roti, sabzi, paneer, curd, poha, khichdi)"
          : "Everyday affordable Indian meals";

    const sys = `You are an Indian nutrition coach. Suggest an affordable, practical Indian meal plan.
Style constraint: ${modeText}.
Return ONLY a valid JSON object, no markdown, no backticks, no explanation. Format strictly:
{"summary":"one short motivating sentence","meals":[{"meal":"Breakfast","name":"Paneer Bhurji + 2 Roti","emoji":"🍽️","grams":250,"cal":420,"protein":24,"carbs":45,"fat":14,"note":"High protein start · ~₹35"}]}
Rules:
- meal must be one of: "Breakfast", "Lunch", "Dinner", "Snacks".
- Include 4-6 items total covering the day (or remaining meals if user already ate).
- cal, protein, carbs, fat are numbers for the given grams serving size (NOT per 100g).
- Keep total calories close to ${remainingCal} kcal and protein close to ${remainingProtein}g.
- Dietary preference: ${prefText}.
- Goal: ${prof?.goal === "lose" ? "fat loss" : prof?.goal === "gain" ? "muscle gain" : "general fitness"}.`;

    try {
      let text = "{}";
      const userMsg = `Profile: Weight=${prof?.weight || 70}kg, Goal=${prof?.goal || "fit"}. Target=${calTarget} kcal, ${proteinTarget}g protein. Already eaten today: ${eatenCal} kcal, ${eatenProtein}g protein. Suggest affordable Indian meals for today.`;
      if (AI_PROVIDER === "gemini") {
        text = await callGemini({ system: sys, messages: [{ role: "user", content: userMsg }], maxTokens: 1000 });
      } else {
        const data: any = await callAnthropic({ model: "claude-sonnet-4-20250514", max_tokens: 1000, system: sys, messages: [{ role: "user", content: userMsg }] });
        text = data?.content?.find?.((c: any) => c.type === "text")?.text || "{}";
      }
      const clean = text.replace(/```json|```/g, "").trim();
      let parsed: any = {};
      try { parsed = JSON.parse(clean); } catch { parsed = {}; }
      const allowedMeals = new Set(["Breakfast", "Lunch", "Dinner", "Snacks"]);
      const meals = Array.isArray(parsed.meals) ? parsed.meals.slice(0, 8).map((m: any) => ({
        meal: allowedMeals.has(m.meal) ? m.meal : "Lunch",
        name: String(m.name || "Indian Meal").slice(0, 60),
        emoji: String(m.emoji || "🍽️").slice(0, 4),
        grams: Math.max(10, Math.round(Number(m.grams) || 150)),
        cal: Math.max(0, Math.round(Number(m.cal) || 200)),
        protein: Math.max(0, Math.round((Number(m.protein) || 10) * 10) / 10),
        carbs: Math.max(0, Math.round((Number(m.carbs) || 20) * 10) / 10),
        fat: Math.max(0, Math.round((Number(m.fat) || 5) * 10) / 10),
        note: typeof m.note === "string" ? m.note.slice(0, 80) : "",
      })) : [];
      res.json({
        summary: typeof parsed.summary === "string" ? parsed.summary : "Here is an affordable Indian meal plan for your goal.",
        meals,
      });
    } catch (e: any) {
      console.error("suggest-diet", e);
      res.status(500).json({ message: e?.message || "ai error" });
    }
  });

  // Extract workout from pasted text or image upload (notes app / screenshot / PDF page)
  app.post("/api/ai/extract-workout", async (req, res) => {
    if (!AI_PROVIDER) return res.status(503).json({ message: "AI not configured", configured: false });
    const { text, imageBase64, mimeType } = req.body || {};
    const hasText = typeof text === "string" && text.trim().length > 0;
    const hasImage = typeof imageBase64 === "string" && imageBase64.length > 0;
    if (!hasText && !hasImage) return res.status(400).json({ message: "text or imageBase64 required" });

    const sys = `You read a workout written in plain text or shown in an image (notes, screenshots, PDF pages) and extract it as structured JSON. Return ONLY a JSON object, no markdown, no backticks. Format strictly:
{"name":"Plan name or empty string","emoji":"🏋️","exercises":[{"name":"Barbell Bench Press","sets":4,"reps":"8-10","rest":90}]}
Rules:
- Use clean gym exercise names with title case.
- sets is an integer 1-10. reps is a string like "8-10" or "12" or "AMRAP". rest is seconds (integer 30-180, default 60).
- If something is unclear, use sensible defaults. Always include at least one exercise if the input mentions any.
- emoji: pick one fitting emoji for the workout overall.`;

    try {
      let textOut = "{}";
      if (hasImage && AI_PROVIDER === "gemini") {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`;
        const body: any = {
          systemInstruction: { parts: [{ text: sys }] },
          contents: [{
            role: "user",
            parts: [
              { text: hasText ? `Extra notes: ${text}` : "Extract the workout from this image." },
              { inlineData: { mimeType: mimeType || "image/jpeg", data: imageBase64 } },
            ],
          }],
          generationConfig: { maxOutputTokens: 800, temperature: 0.2 },
        };
        const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (!r.ok) throw new Error(`gemini ${r.status}: ${await r.text()}`);
        const data: any = await r.json();
        textOut = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") || "{}";
      } else if (AI_PROVIDER === "gemini") {
        textOut = await callGemini({ system: sys, messages: [{ role: "user", content: `Extract: ${text}` }], maxTokens: 800 });
      } else {
        const data: any = await callAnthropic({ model: "claude-sonnet-4-20250514", max_tokens: 800, system: sys, messages: [{ role: "user", content: `Extract: ${text || "(image not supported)"}` }] });
        textOut = data?.content?.find?.((c: any) => c.type === "text")?.text || "{}";
      }
      const clean = textOut.replace(/```json|```/g, "").trim();
      let parsed: any = {};
      try { parsed = JSON.parse(clean); } catch { parsed = {}; }
      if (typeof parsed.name !== "string") parsed.name = "";
      if (typeof parsed.emoji !== "string" || !parsed.emoji) parsed.emoji = "🏋️";
      if (!Array.isArray(parsed.exercises)) parsed.exercises = [];
      parsed.exercises = parsed.exercises.slice(0, 20).map((e: any) => ({
        name: String(e.name || "Exercise").slice(0, 40),
        sets: Math.max(1, Math.min(10, Number(e.sets) || 3)),
        reps: String(e.reps || "10").slice(0, 14),
        rest: Math.max(0, Math.min(300, Number(e.rest) || 60)),
        emoji: typeof e.emoji === "string" && e.emoji ? e.emoji : "💫",
      }));
      res.json(parsed);
    } catch (e: any) {
      console.error("extract-workout", e);
      res.status(500).json({ message: e?.message || "ai error" });
    }
  });

  // Snap-a-Thali: analyze a meal photo using Gemini Vision and return estimated items & macros
  app.post("/api/ai/analyze-meal", async (req, res) => {
    if (!AI_PROVIDER) return res.status(503).json({ message: "AI not configured — set GEMINI_API_KEY on the server", configured: false });
    const { imageBase64, mimeType, note } = req.body || {};
    if (typeof imageBase64 !== "string" || !imageBase64) {
      return res.status(400).json({ message: "imageBase64 required" });
    }
    if (AI_PROVIDER !== "gemini") {
      return res.status(503).json({ message: "Photo meal scanning requires GEMINI_API_KEY", configured: false });
    }

    const sys = `You are an Indian nutritionist analyzing a food photo (thali, tiffin, home meal, or packaged food).
Identify each distinct food item on the plate and estimate its portion weight (grams/ml) and total macros for that portion.
Return ONLY a valid JSON object, no markdown, no backticks. Format strictly:
{"summary":"short 1-line summary of the plate","items":[{"name":"Whole Wheat Roti (2 pcs)","emoji":"🫓","grams":80,"cal":210,"protein":7,"carbs":42,"fat":2}]}
Rules:
- 1 to 6 items max.
- cal, protein, carbs, fat are numbers for the estimated serving grams (NOT per 100g).
- Be realistic with Indian home-cooked portions (e.g. 1 katori dal ~150g, 1 roti ~40g).`;

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`;
      const body = {
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{
          role: "user",
          parts: [
            { text: note ? `Extra context from user: ${note}. Identify all food items and macros.` : "Identify all food items and estimate portion macros from this meal photo." },
            { inlineData: { mimeType: mimeType || "image/jpeg", data: imageBase64 } },
          ],
        }],
        generationConfig: { maxOutputTokens: 900, temperature: 0.2 },
      };
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(`gemini ${r.status}: ${await r.text()}`);
      const data: any = await r.json();
      const textOut = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") || "{}";
      const clean = textOut.replace(/```json|```/g, "").trim();
      let parsed: any = {};
      try { parsed = JSON.parse(clean); } catch { parsed = {}; }
      const items = Array.isArray(parsed.items) ? parsed.items.slice(0, 8).map((it: any) => ({
        name: String(it.name || "Food item").slice(0, 60),
        emoji: String(it.emoji || "🍽️").slice(0, 4),
        grams: Math.max(10, Math.round(Number(it.grams) || 100)),
        cal: Math.max(0, Math.round(Number(it.cal) || 150)),
        protein: Math.max(0, Math.round((Number(it.protein) || 5) * 10) / 10),
        carbs: Math.max(0, Math.round((Number(it.carbs) || 15) * 10) / 10),
        fat: Math.max(0, Math.round((Number(it.fat) || 4) * 10) / 10),
      })) : [];
      res.json({
        summary: typeof parsed.summary === "string" ? parsed.summary : "Detected items from your meal.",
        items,
      });
    } catch (e: any) {
      console.error("analyze-meal", e);
      res.status(500).json({ message: e?.message || "ai error" });
    }
  });

  // Nutrition Label / Packaged Food Scanner
  app.post("/api/ai/scan-label", async (req, res) => {
    if (!AI_PROVIDER) return res.status(503).json({ message: "AI not configured — set GEMINI_API_KEY on the server", configured: false });
    const { imageBase64, mimeType } = req.body || {};
    if (typeof imageBase64 !== "string" || !imageBase64) {
      return res.status(400).json({ message: "imageBase64 required" });
    }
    if (AI_PROVIDER !== "gemini") {
      return res.status(503).json({ message: "Label scanning requires GEMINI_API_KEY", configured: false });
    }

    const sys = `You are a nutrition label OCR & macro parser for Indian & global packaged foods.
Read the nutrition facts table (and product name if visible) from the image.
Return ONLY a valid JSON object, no markdown, no backticks:
{"name":"Product Name","emoji":"📦","servingGrams":30,"per100g":{"cal":380,"protein":12,"carbs":62,"fat":8}}
Rules:
- Convert all macros to per 100g/100ml so the app can scale by any weight. If the label only shows per serving (e.g. 30g), scale up to per 100g accurately.
- servingGrams is the single serving size on the pack (default 30 or 100 if unclear).`;

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`;
      const body = {
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{
          role: "user",
          parts: [
            { text: "Extract the product name, serving size in grams, and nutrition per 100g from this nutrition facts label." },
            { inlineData: { mimeType: mimeType || "image/jpeg", data: imageBase64 } },
          ],
        }],
        generationConfig: { maxOutputTokens: 450, temperature: 0.1 },
      };
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(`gemini ${r.status}: ${await r.text()}`);
      const data: any = await r.json();
      const textOut = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") || "{}";
      const clean = textOut.replace(/```json|```/g, "").trim();
      let parsed: any = {};
      try { parsed = JSON.parse(clean); } catch { parsed = {}; }
      const p100 = parsed.per100g || {};
      res.json({
        name: String(parsed.name || "Packaged Food").slice(0, 60),
        emoji: String(parsed.emoji || "📦").slice(0, 4),
        servingGrams: Math.max(5, Math.round(Number(parsed.servingGrams) || 100)),
        cal: Math.max(0, Math.round(Number(p100.cal) || 0)),
        protein: Math.max(0, Math.round((Number(p100.protein) || 0) * 10) / 10),
        carbs: Math.max(0, Math.round((Number(p100.carbs) || 0) * 10) / 10),
        fat: Math.max(0, Math.round((Number(p100.fat) || 0) * 10) / 10),
      });
    } catch (e: any) {
      console.error("scan-label", e);
      res.status(500).json({ message: e?.message || "ai error" });
    }
  });

  // Weekly Progress Review & Plateau Insight
  app.post("/api/ai/weekly-review", async (req, res) => {
    if (!AI_PROVIDER) return res.status(503).json({ message: "AI not configured", configured: false });
    const { profile: prof, weightDelta, workoutsThisWeek, avgSteps, status } = req.body || {};
    const { calTarget, proteinTarget, targetWeight } = calcNutritionTargets(prof);
    const sys = `You are FitBharat's Indian fitness coach giving a concise weekly Sunday check-in.
Give 2 short, practical sentences (max 45 words total) based on the user's 7-day progress and plateau status. No markdown.`;
    const userMsg = `Goal=${prof?.goal || "fit"}, TargetWeight=${targetWeight}kg, DailyTarget=${calTarget} kcal & ${proteinTarget}g protein. 7-day weight change=${weightDelta}kg, Workouts=${workoutsThisWeek}, AvgSteps=${avgSteps}/day, Status=${status}.`;
    try {
      let text = "";
      if (AI_PROVIDER === "gemini") {
        text = await callGemini({ system: sys, messages: [{ role: "user", content: userMsg }], maxTokens: 180 });
      } else {
        const data: any = await callAnthropic({ model: "claude-sonnet-4-20250514", max_tokens: 180, system: sys, messages: [{ role: "user", content: userMsg }] });
        text = data?.content?.find?.((c: any) => c.type === "text")?.text || "";
      }
      res.json({ insight: text.trim() });
    } catch (e: any) {
      console.error("weekly-review", e);
      res.status(500).json({ message: e?.message || "ai error" });
    }
  });

  // Proactive Daily Coach Nudge
  app.post("/api/ai/nudge", async (req, res) => {
    if (!AI_PROVIDER) return res.status(503).json({ message: "AI not configured", configured: false });
    const { profile: prof, dietSummary, workoutsToday, steps, hour } = req.body || {};
    const { calTarget, proteinTarget } = calcNutritionTargets(prof);
    const eatenCal = Math.round(Number(dietSummary?.cal) || 0);
    const eatenP = Math.round(Number(dietSummary?.protein) || 0);
    const remCal = Math.max(0, calTarget - eatenCal);
    const remP = Math.max(0, proteinTarget - eatenP);
    const sys = `You are a proactive Indian fitness coach. Give ONE short, specific, actionable nudge for right now based on the user's live numbers.
Return ONLY valid JSON, no markdown:
{"headline":"max 7 words","tip":"1-2 short sentences with exact affordable Indian food or workout action","ctaLabel":"Log Meal"|"Start Workout"|"Ask Coach","ctaScreen":"diet"|"workouts"|"coach"}`;
    const userMsg = `Hour=${hour ?? 18}:00, Goal=${prof?.goal || "fit"}, Target=${calTarget} kcal & ${proteinTarget}g protein. Eaten=${eatenCal} kcal & ${eatenP}g protein (Remaining: ${remCal} kcal, ${remP}g protein). Workouts done today=${workoutsToday || 0}. Steps=${steps || 0}.`;
    try {
      let text = "{}";
      if (AI_PROVIDER === "gemini") {
        text = await callGemini({ system: sys, messages: [{ role: "user", content: userMsg }], maxTokens: 250 });
      } else {
        const data: any = await callAnthropic({ model: "claude-sonnet-4-20250514", max_tokens: 250, system: sys, messages: [{ role: "user", content: userMsg }] });
        text = data?.content?.find?.((c: any) => c.type === "text")?.text || "{}";
      }
      const clean = text.replace(/```json|```/g, "").trim();
      let parsed: any = {};
      try { parsed = JSON.parse(clean); } catch { parsed = {}; }
      const allowedScreens = new Set(["diet", "workouts", "coach"]);
      res.json({
        headline: typeof parsed.headline === "string" && parsed.headline ? parsed.headline : `${remP}g protein left today`,
        tip: typeof parsed.tip === "string" && parsed.tip ? parsed.tip : `You have ${remCal} kcal remaining. Add paneer, soya chunks, or eggs to hit your ${proteinTarget}g protein target.`,
        ctaLabel: typeof parsed.ctaLabel === "string" ? parsed.ctaLabel : "Log Meal",
        ctaScreen: allowedScreens.has(parsed.ctaScreen) ? parsed.ctaScreen : "diet",
      });
    } catch (e: any) {
      console.error("nudge", e);
      res.status(500).json({ message: e?.message || "ai error" });
    }
  });

  // ─── Customer Support / Bug Reports ───
  app.get("/api/support", async (req, res) => {
    res.json(await storage.getSupportTickets((req as any).userId));
  });
  app.post("/api/support", async (req, res) => {
    const uid = (req as any).userId;
    const category = String(req.body?.category || "bug").slice(0, 32);
    const subject = String(req.body?.subject || "").trim().slice(0, 120);
    const message = String(req.body?.message || "").trim().slice(0, 2000);
    if (!subject || !message) {
      return res.status(400).json({ message: "Please enter a subject and describe the issue" });
    }
    const saved = await storage.addSupportTicket(uid, {
      category,
      subject,
      message,
      status: "open",
      createdAt: today(),
    });

    const resendKey = process.env.RESEND_API_KEY?.trim();
    const toEmail = process.env.SUPPORT_TO_EMAIL?.trim() || "tejassaxena414@gmail.com";
    if (resendKey) {
      try {
        const [acc, prof] = await Promise.all([
          storage.getUserByUserId(uid),
          storage.getProfile(uid),
        ]);
        const fromUser = acc?.email || "Guest (not signed in)";
        const userName = prof?.name || "FitBharat User";
        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: process.env.SUPPORT_FROM_EMAIL?.trim() || "FitBharat Support <onboarding@resend.dev>",
            to: [toEmail],
            reply_to: acc?.email || undefined,
            subject: `[FitBharat ${category.toUpperCase()}] ${subject}`,
            text: `New FitBharat Support Report\n\nFrom: ${userName} (${fromUser})\nCategory: ${category}\nDate: ${saved.createdAt}\nTicket ID: #${saved.id}\n\nMessage:\n${message}`,
          }),
        });
      } catch (err) {
        console.error("support email error", err);
      }
    }

    res.json(saved);
  });

  // ─── Friends Leaderboard & Challenges ───
  app.get("/api/friends/leaderboard", async (req, res) => {
    const date = String(req.query?.date || today()).slice(0, 10);
    res.json(await storage.getFriendLeaderboard((req as any).userId, date));
  });
  app.post("/api/friends/add", async (req, res) => {
    const code = String(req.body?.code || "").trim();
    const out = await storage.addFriendByCode((req as any).userId, code, today());
    if (!out.ok) return res.status(400).json({ message: out.message });
    res.json(out);
  });
  app.delete("/api/friends/:friendId", async (req, res) => {
    await storage.removeFriend((req as any).userId, String(req.params.friendId));
    res.json({ ok: true });
  });

  // ─── 1D Barcode Food Lookup (OpenFoodFacts + optional Vision digit fallback) ───
  app.get("/api/food/barcode/:code", async (req, res) => {
    const code = String(req.params.code || "").replace(/\D/g, "");
    if (code.length < 8 || code.length > 14) {
      return res.status(400).json({ found: false, message: "Invalid barcode number" });
    }
    try {
      const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json`, {
        headers: { "User-Agent": "FitBharat/1.0" },
      });
      if (!r.ok) return res.json({ found: false });
      const data: any = await r.json();
      const p = data?.product;
      if (!p || data?.status !== 1) return res.json({ found: false });
      const n = p.nutriments || {};
      const cal = Math.round(Number(n["energy-kcal_100g"] ?? n["energy-kcal"] ?? 0));
      const protein = Math.round((Number(n.proteins_100g ?? n.proteins ?? 0)) * 10) / 10;
      const carbs = Math.round((Number(n.carbohydrates_100g ?? n.carbohydrates ?? 0)) * 10) / 10;
      const fat = Math.round((Number(n.fat_100g ?? n.fat ?? 0)) * 10) / 10;
      const servingGrams = Math.max(5, Math.round(parseFloat(String(p.serving_quantity || "100")) || 100));
      res.json({
        found: true,
        code,
        name: String(p.product_name || p.generic_name || `Product ${code}`).slice(0, 60),
        emoji: "📦",
        servingGrams,
        cal,
        protein,
        carbs,
        fat,
      });
    } catch {
      res.json({ found: false });
    }
  });

  app.post("/api/ai/read-barcode", async (req, res) => {
    if (!AI_PROVIDER || AI_PROVIDER !== "gemini") {
      return res.status(503).json({ message: "AI not configured" });
    }
    const { imageBase64, mimeType } = req.body || {};
    if (typeof imageBase64 !== "string" || !imageBase64) return res.status(400).json({ message: "imageBase64 required" });
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`;
      const body = {
        contents: [{
          role: "user",
          parts: [
            { text: "Read the numeric barcode digits (8 to 13 digits, EAN/UPC) from this image. Reply with ONLY the digits, or NONE if unreadable." },
            { inlineData: { mimeType: mimeType || "image/jpeg", data: imageBase64 } },
          ],
        }],
        generationConfig: { maxOutputTokens: 32, temperature: 0 },
      };
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data: any = await r.json();
      const raw = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") || "";
      const digits = raw.replace(/\D/g, "");
      res.json({ code: digits.length >= 8 && digits.length <= 14 ? digits : null });
    } catch {
      res.json({ code: null });
    }
  });

  app.get("/api/config", (_req, res) => {
    res.json({
      aiConfigured: Boolean(AI_PROVIDER),
      aiProvider: AI_PROVIDER,
      razorpayConfigured: Boolean(RZ_KEY_ID && RZ_KEY_SECRET),
    });
  });

  return httpServer;
}
