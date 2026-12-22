import { Capacitor } from "@capacitor/core";
import { Health } from "@capgo/capacitor-health";
import { today } from "../constants";
import { apiJson } from "./api";

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getNativePlatform(): "ios" | "android" | "web" {
  try {
    const p = Capacitor.getPlatform();
    if (p === "ios" || p === "android") return p;
    return "web";
  } catch {
    return "web";
  }
}

/**
 * Request Apple HealthKit (iOS) / Google Health Connect (Android) step permission
 * and sync today's aggregated steps into FitBharat's backend.
 */
export async function syncNativeStepsToday(promptIfNeeded = true): Promise<{ ok: boolean; steps?: number; reason?: string }> {
  if (!isNativeApp()) return { ok: false, reason: "web" };
  try {
    const avail = await Health.isAvailable();
    if (!avail?.available) {
      return { ok: false, reason: avail?.reason || "Health service unavailable on this device" };
    }

    const check = await Health.checkAuthorization({ read: ["steps"], write: [] });
    let granted = Array.isArray(check?.readAuthorized) && check.readAuthorized.includes("steps");

    if (!granted && promptIfNeeded) {
      const req = await Health.requestAuthorization({ read: ["steps"], write: [] });
      granted = Array.isArray(req?.readAuthorized) && req.readAuthorized.includes("steps");
    }

    if (!granted) {
      return { ok: false, reason: "Permission not granted" };
    }

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();

    const agg = await Health.queryAggregated({
      dataType: "steps",
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      bucket: "day",
      aggregation: "sum",
    });

    const total = Math.max(
      0,
      Math.round(
        (agg?.samples || []).reduce((sum, s) => sum + (Number(s?.value) || 0), 0)
      )
    );

    await apiJson("POST", "/api/steps", { date: today(), steps: total });
    return { ok: true, steps: total };
  } catch (e: any) {
    return { ok: false, reason: e?.message || "Sync failed" };
  }
}
