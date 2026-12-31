import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Trash2, Plus, X, Sparkles, Loader2, Camera, UtensilsCrossed, RotateCcw, Drumstick, Wheat, Coffee, Apple, Milk, Flame } from "lucide-react";
import { calcNutritionTargets } from "@shared/nutrition";
import { T, G, CARD, C2, MUTED, MUTED2, BLUE, ORANGE, PURPLE, RED, FOOD_DB, MEALS, MEAL_ICONS, M_PROTEIN, M_CARBS, M_FAT, r1, clamp, timeNow } from "../constants";
import { apiJson } from "../lib/api";

function getPortionOptions(foodName: string): { unit: string; sizes: { id: "small" | "medium" | "large"; label: string; grams: number }[] } {
  const n = foodName.toLowerCase();
  if (n.includes("egg")) {
    return { unit: "egg", sizes: [{ id: "small", label: "Small (42g)", grams: 42 }, { id: "medium", label: "Medium (50g)", grams: 50 }, { id: "large", label: "Large (60g)", grams: 60 }] };
  }
  if (n.includes("roti") || n.includes("chapati") || n.includes("paratha") || n.includes("naan") || n.includes("bhakri")) {
    return { unit: "piece", sizes: [{ id: "small", label: "Small (30g)", grams: 30 }, { id: "medium", label: "Medium (40g)", grams: 40 }, { id: "large", label: "Large (55g)", grams: 55 }] };
  }
  if (n.includes("bread")) {
    return { unit: "slice", sizes: [{ id: "small", label: "Small (25g)", grams: 25 }, { id: "medium", label: "Medium (30g)", grams: 30 }, { id: "large", label: "Thick (40g)", grams: 40 }] };
  }
  if (n.includes("banana") || n.includes("apple") || n.includes("orange") || n.includes("mango") || n.includes("idli") || n.includes("dosa") || n.includes("samosa")) {
    return { unit: "piece", sizes: [{ id: "small", label: "Small (80g)", grams: 80 }, { id: "medium", label: "Medium (120g)", grams: 120 }, { id: "large", label: "Large (160g)", grams: 160 }] };
  }
  if (n.includes("milk") || n.includes("lassi") || n.includes("chai") || n.includes("tea") || n.includes("coffee") || n.includes("juice") || n.includes("shake")) {
    return { unit: "glass", sizes: [{ id: "small", label: "Small (150ml)", grams: 150 }, { id: "medium", label: "Medium (250ml)", grams: 250 }, { id: "large", label: "Large (350ml)", grams: 350 }] };
  }
  if (n.includes("whey") || n.includes("protein powder") || n.includes("peanut butter") || n.includes("ghee") || n.includes("honey")) {
    return { unit: "scoop/tbsp", sizes: [{ id: "small", label: "1 Tbsp (15g)", grams: 15 }, { id: "medium", label: "1 Scoop (30g)", grams: 30 }, { id: "large", label: "Heaped (45g)", grams: 45 }] };
  }
  if (n.includes("dal") || n.includes("rice") || n.includes("poha") || n.includes("upma") || n.includes("curd") || n.includes("oats") || n.includes("khichdi") || n.includes("sabzi") || n.includes("paneer") || n.includes("biryani")) {
    return { unit: "katori", sizes: [{ id: "small", label: "Small (100g)", grams: 100 }, { id: "medium", label: "Medium (150g)", grams: 150 }, { id: "large", label: "Large (220g)", grams: 220 }] };
  }
  return { unit: "serving", sizes: [{ id: "small", label: "Small (75g)", grams: 75 }, { id: "medium", label: "Medium (100g)", grams: 100 }, { id: "large", label: "Large (150g)", grams: 150 }] };
}

export function Diet({ profile, dietEntries, addEntry, removeEntry }: any) {
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const [selFood, setSelFood] = useState<any>(null);
  const [grams, setGrams] = useState("100");
  const [unitMode, setUnitMode] = useState<"qty" | "grams">("qty");
  const [qty, setQty] = useState(1);
  const [portionSize, setPortionSize] = useState<"small" | "medium" | "large">("medium");
  const [meal, setMeal] = useState("Breakfast");
  const [catFilter, setCatFilter] = useState("All");
  const [aiResults, setAiResults] = useState<any[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [dietPref, setDietPref] = useState<"veg" | "eggetarian" | "non-veg">("veg");
  const [budgetMode, setBudgetMode] = useState<"standard" | "home" | "hostel" | "under100">("standard");
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [suggestedPlan, setSuggestedPlan] = useState<{ summary: string; meals: any[] } | null>(null);
  const [loggedIdx, setLoggedIdx] = useState<number[]>([]);
  const [snapOpen, setSnapOpen] = useState(false);
  const [snapMode, setSnapMode] = useState<"meal" | "label" | "barcode">("meal");
  const [barcodeInput, setBarcodeInput] = useState("");
  const [snapNote, setSnapNote] = useState("");
  const [snapMeal, setSnapMeal] = useState("Lunch");
  const [snapLoading, setSnapLoading] = useState(false);
  const [snapError, setSnapError] = useState<string | null>(null);
  const [snapResult, setSnapResult] = useState<{ summary: string; items: any[] } | null>(null);
  const [labelResult, setLabelResult] = useState<any | null>(null);
  const [labelGrams, setLabelGrams] = useState<string>("100");
  const [snapLoggedIdx, setSnapLoggedIdx] = useState<number[]>([]);
  const qRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<any>(null);
  const { data: recentFoods = [] } = useQuery<any[]>({ queryKey: ["/api/diet/recent"] });
  const [repeatFlash, setRepeatFlash] = useState<string | null>(null);

  const quickRepeat = (item: any) => {
    addEntry({
      name: item.name,
      emoji: item.emoji || "🍽️",
      grams: item.grams,
      meal: item.meal || "Breakfast",
      cal: item.cal,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      time: timeNow(),
    });
    const key = `${item.name}|${item.grams}|${item.meal}`;
    setRepeatFlash(key);
    setTimeout(() => setRepeatFlash((cur) => (cur === key ? null : cur)), 1500);
  };

  const { calTarget, proteinTarget, carbTarget, fatTarget } = calcNutritionTargets(profile);
  const tots = {
    cal: dietEntries.reduce((a: number, e: any) => a + e.cal, 0),
    protein: dietEntries.reduce((a: number, e: any) => a + e.protein, 0),
    carbs: dietEntries.reduce((a: number, e: any) => a + e.carbs, 0),
    fat: dietEntries.reduce((a: number, e: any) => a + e.fat, 0),
  };
  const cats = ["All", ...Array.from(new Set(FOOD_DB.map((f) => f.cat)))];
  const dbFiltered = FOOD_DB.filter((f) => {
    const matchQ = !query || f.name.toLowerCase().includes(query.toLowerCase());
    const matchC = catFilter === "All" || f.cat === catFilter;
    return matchQ && matchC;
  }).slice(0, 6);

  const searchAI = async (q: string) => {
    if (!q || q.length < 2) return;
    setAiLoading(true); setAiError(null); setAiResults([]);
    try {
      const data = await apiJson<any[]>("POST", "/api/ai/food-search", { query: q });
      if (Array.isArray(data) && data.length > 0) {
        setAiResults(data.map((f, i) => ({ ...f, id: "ai_" + i + "_" + Date.now() })));
      } else if (Array.isArray(data) && data.length === 0) {
        setAiError("not_found");
      }
    } catch (e: any) {
      const msg = String(e?.message || "");
      if (msg.includes("503") || msg.toLowerCase().includes("configured")) {
        setAiError("not_configured");
      } else {
        setAiError("error");
      }
    }
    setAiLoading(false);
  };

  const handleQueryChange = (val: string) => {
    setQuery(val); setAiResults([]); setAiError(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (val.length >= 2) {
      debounceRef.current = setTimeout(() => searchAI(val), 700);
    }
  };

  const allResults = [...dbFiltered, ...aiResults.filter((ai) => !dbFiltered.some((db) => db.name.toLowerCase() === ai.name.toLowerCase()))];

  const submitEntry = () => {
    if (!selFood || !grams || parseFloat(grams) <= 0) return;
    const g = parseFloat(grams);
    addEntry({
      name: selFood.name, emoji: selFood.emoji, grams: g, meal,
      cal: r1(selFood.cal * g / 100), protein: r1(selFood.protein * g / 100),
      carbs: r1(selFood.carbs * g / 100), fat: r1(selFood.fat * g / 100), time: timeNow(),
    });
    setSelFood(null); setGrams("100"); setQuery(""); setAiResults([]); setAdding(false);
  };

  const generateDietPlan = async (
    prefOverride?: "veg" | "eggetarian" | "non-veg",
    modeOverride?: "standard" | "home" | "hostel" | "under100"
  ) => {
    const pref = prefOverride || dietPref;
    const mode = modeOverride || budgetMode;
    setSuggestLoading(true);
    setSuggestError(null);
    setLoggedIdx([]);
    try {
      const data = await apiJson<{ summary: string; meals: any[] }>("POST", "/api/ai/suggest-diet", {
        profile,
        dietSummary: { cal: Math.round(tots.cal), protein: Math.round(tots.protein) },
        preference: pref,
        budgetMode: mode,
      });
      setSuggestedPlan(data);
    } catch (e: any) {
      const msg = String(e?.message || "");
      setSuggestError(
        msg.includes("503") || msg.toLowerCase().includes("configured")
          ? "AI not configured — add GEMINI_API_KEY in .env to enable AI diet suggestions."
          : "Couldn't generate diet plan. Try again!"
      );
    } finally {
      setSuggestLoading(false);
    }
  };

  async function compressImageToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
    try {
      const url = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = url;
      });
      URL.revokeObjectURL(url);
      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
        return { base64: dataUrl.split(",")[1], mimeType: "image/jpeg" };
      }
    } catch {}
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)) as any);
    }
    return { base64: btoa(bin), mimeType: file.type || "image/jpeg" };
  }

  const lookupBarcode = async (rawCode: string) => {
    const clean = rawCode.replace(/\D/g, "");
    if (clean.length < 8) {
      setSnapError("Enter an 8–13 digit barcode number.");
      return;
    }
    setSnapLoading(true);
    setSnapError(null);
    setLabelResult(null);
    try {
      const data = await apiJson<any>("GET", `/api/food/barcode/${clean}`);
      if (data?.found) {
        setLabelResult(data);
        setLabelGrams(String(data.servingGrams || 100));
      } else {
        setSnapError(`Barcode ${clean} not in database — tap "Label" above to scan its Nutrition Facts table instead.`);
      }
    } catch {
      setSnapError("Couldn't look up that barcode right now.");
    } finally {
      setSnapLoading(false);
    }
  };

  const analyzeMealPhoto = async (file: File) => {
    setSnapLoading(true);
    setSnapError(null);
    setSnapResult(null);
    setLabelResult(null);
    setSnapLoggedIdx([]);
    try {
      if (snapMode === "barcode") {
        let code: string | null = null;
        const BD = (window as any).BarcodeDetector;
        if (typeof BD === "function") {
          try {
            const detector = new BD({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"] });
            const bmp = await createImageBitmap(file);
            const hits = await detector.detect(bmp);
            if (hits?.[0]?.rawValue) code = String(hits[0].rawValue).replace(/\D/g, "");
          } catch {}
        }
        if (!code) {
          const { base64: imageBase64, mimeType } = await compressImageToBase64(file);
          const aiRes = await apiJson<{ code: string | null }>("POST", "/api/ai/read-barcode", { imageBase64, mimeType });
          code = aiRes?.code || null;
        }
        if (!code) {
          setSnapError("Couldn't read barcode digits — try typing the number below or switch to Label mode.");
          return;
        }
        setBarcodeInput(code);
        await lookupBarcode(code);
        return;
      }
      const { base64: imageBase64, mimeType } = await compressImageToBase64(file);
      if (snapMode === "label") {
        const data = await apiJson<any>("POST", "/api/ai/scan-label", { imageBase64, mimeType });
        setLabelResult(data);
        setLabelGrams(String(data.servingGrams || 100));
      } else {
        const data = await apiJson<{ summary: string; items: any[] }>("POST", "/api/ai/analyze-meal", {
          imageBase64,
          mimeType,
          note: snapNote.trim(),
        });
        setSnapResult(data);
      }
    } catch (e: any) {
      const msg = String(e?.message || "");
      setSnapError(
        msg.includes("503") || msg.toLowerCase().includes("configured")
          ? "AI not configured — add GEMINI_API_KEY in .env to enable scanning."
          : snapMode === "label"
            ? "Couldn't read that nutrition label. Try a sharper photo of the Nutrition Facts table."
            : "Couldn't read that photo. Try a clearer top-down shot of your plate."
      );
    } finally {
      setSnapLoading(false);
    }
  };

  const logSnapItem = (it: any, idx: number) => {
    if (snapLoggedIdx.includes(idx)) return;
    addEntry({
      name: it.name,
      emoji: it.emoji || "🍽️",
      grams: it.grams || 100,
      meal: snapMeal,
      cal: it.cal || 150,
      protein: it.protein || 5,
      carbs: it.carbs || 15,
      fat: it.fat || 4,
      time: timeNow(),
    });
    setSnapLoggedIdx((prev) => [...prev, idx]);
  };

  const logSuggestedMeal = (m: any, idx: number) => {
    if (loggedIdx.includes(idx)) return;
    addEntry({
      name: m.name,
      emoji: m.emoji || "🍽️",
      grams: m.grams || 150,
      meal: m.meal || "Lunch",
      cal: m.cal || 200,
      protein: m.protein || 10,
      carbs: m.carbs || 20,
      fat: m.fat || 5,
      time: timeNow(),
    });
    setLoggedIdx((prev) => [...prev, idx]);
  };

  const g = parseFloat(grams) || 0;
  const prev = selFood && g > 0 ? { cal: r1(selFood.cal * g / 100), protein: r1(selFood.protein * g / 100), carbs: r1(selFood.carbs * g / 100), fat: r1(selFood.fat * g / 100) } : null;
  const calColor = tots.cal > calTarget ? RED : G;

  const MacroRow = ({ label, val, target, color }: any) => (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--fb-text)" }}>{label}</span>
        <span className="fb-num" style={{ fontSize: 12, fontWeight: 600 }}><span style={{ color, fontWeight: 700 }}>{r1(val)}g</span><span style={{ color: "var(--fb-muted)" }}> / {target}g</span></span>
      </div>
      <div style={{ height: 6, background: "var(--fb-card-soft)", borderRadius: 999, overflow: "hidden" }}>
        <div style={{ height: "100%", background: color, borderRadius: 999, width: clamp(val, target) + "%", transition: "width 0.6s cubic-bezier(.22,.61,.36,1)" }} />
      </div>
    </div>
  );

  const selectFoodItem = (food: any) => {
    setSelFood(food);
    const opts = getPortionOptions(food.name || "");
    const med = opts.sizes.find((s) => s.id === "medium") || opts.sizes[1];
    setUnitMode("qty");
    setQty(1);
    setPortionSize("medium");
    setGrams(String(med.grams));
  };

  const updatePortion = (nextQty: number, nextSize: "small" | "medium" | "large") => {
    if (!selFood) return;
    const clampedQty = Math.max(0.5, Math.min(20, nextQty));
    const opts = getPortionOptions(selFood.name || "");
    const sizeObj = opts.sizes.find((s) => s.id === nextSize) || opts.sizes[1];
    setQty(clampedQty);
    setPortionSize(nextSize);
    setGrams(String(Math.round(clampedQty * sizeObj.grams)));
  };

  const FoodIcon = ({ name, isAi }: { name: string; isAi?: boolean }) => {
    const n = (name || "").toLowerCase();
    const color = isAi ? "var(--fb-secondary)" : "var(--fb-primary)";
    const Icon =
      n.includes("egg") || n.includes("chicken") || n.includes("paneer") || n.includes("fish") || n.includes("whey") || n.includes("soya")
        ? Drumstick
        : n.includes("milk") || n.includes("curd") || n.includes("lassi") || n.includes("yogurt")
          ? Milk
          : n.includes("tea") || n.includes("chai") || n.includes("coffee") || n.includes("shake")
            ? Coffee
            : n.includes("apple") || n.includes("banana") || n.includes("fruit") || n.includes("mango") || n.includes("salad")
              ? Apple
              : n.includes("roti") || n.includes("oats") || n.includes("rice") || n.includes("bread") || n.includes("poha") || n.includes("paratha")
                ? Wheat
                : Flame;
    return <Icon size={17} strokeWidth={2.1} color={color} />;
  };

  const FoodRow = ({ food }: any) => {
    const isAi = food.id && String(food.id).startsWith("ai_");
    const totalMacro = Math.max(1, (food.protein || 0) + (food.carbs || 0) + (food.fat || 0));
    const protPct = Math.min(100, Math.round(((food.protein || 0) / totalMacro) * 100));
    const ringLen = 100.5;
    const protStroke = (protPct / 100) * ringLen;
    return (
      <div onClick={() => selectFoodItem(food)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderBottom: "1px solid var(--fb-border)", cursor: "pointer" }}>
        <div style={{ position: "relative", width: 40, height: 40, flexShrink: 0 }}>
          <svg width="40" height="40" style={{ transform: "rotate(-90deg)" }}>
            <circle cx="20" cy="20" r="16" fill="none" stroke="var(--fb-card-soft)" strokeWidth="4" />
            <circle cx="20" cy="20" r="16" fill="none" stroke={isAi ? "var(--fb-secondary)" : M_PROTEIN} strokeWidth="4" strokeDasharray={`${protStroke} ${ringLen}`} strokeLinecap="round" />
          </svg>
          <div className="fb-num" style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 800, color: "var(--fb-text)" }}>
            {Math.round(food.cal)}
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: "var(--fb-text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginBottom: 3 }}>{food.name}</div>
          <div className="fb-num" style={{ display: "flex", gap: 6, flexWrap: "wrap", fontSize: 10.5, fontWeight: 700 }}>
            <span style={{ color: M_PROTEIN }}>P {food.protein}g</span>
            <span style={{ color: M_CARBS }}>C {food.carbs}g</span>
            <span style={{ color: M_FAT }}>F {food.fat}g</span>
            <span style={{ color: "var(--fb-muted-2)", fontWeight: 500 }}>/ 100g</span>
          </div>
        </div>
        <div style={{ width: 30, height: 30, background: "var(--fb-primary-soft)", borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--fb-primary)", flexShrink: 0 }}><Plus size={16} strokeWidth={2.6} /></div>
      </div>
    );
  };

  return (
    <div style={{ paddingBottom: 16 }}>
      <div style={{ padding: "24px 20px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 2px", letterSpacing: "-0.3px", color: "var(--fb-text)" }}>Diet tracker</h2>
            <p style={{ color: "var(--fb-muted)", fontSize: 13, margin: 0, fontWeight: 500 }}>Any food, anywhere — macros auto-calculated</p>
          </div>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: "var(--fb-primary-soft)", color: G, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <UtensilsCrossed size={18} />
          </div>
        </div>
        <div style={{ background: "var(--fb-card)", border: "1px solid var(--fb-border)", borderRadius: 20, padding: 20, marginBottom: 14, boxShadow: "var(--fb-shadow)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 18 }}>
            <div style={{ position: "relative", width: 88, height: 88, flexShrink: 0 }}>
              <svg width="88" height="88" style={{ transform: "rotate(-90deg)" }}>
                <circle cx="44" cy="44" r="36" fill="none" strokeWidth="8" style={{ stroke: "var(--fb-card-soft)" }} />
                <circle cx="44" cy="44" r="36" fill="none" strokeWidth="8" strokeDasharray={clamp(tots.cal, calTarget) * 2.26 + " 226"} strokeLinecap="round" style={{ stroke: calColor }} />
              </svg>
              <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                <div className="fb-num" style={{ fontSize: 17, fontWeight: 800, color: "var(--fb-text)", lineHeight: 1 }}>{Math.round(tots.cal)}</div>
                <div style={{ fontSize: 9, color: "var(--fb-muted)", fontWeight: 700, marginTop: 2, letterSpacing: "0.04em" }}>EATEN</div>
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 11, color: "var(--fb-muted)", marginBottom: 2, fontWeight: 700, letterSpacing: "0.06em" }}>DAILY TARGET</div>
                <div className="fb-num" style={{ fontSize: 20, fontWeight: 800, color: "var(--fb-text)", letterSpacing: "-0.3px" }}>{calTarget} <span style={{ fontSize: 12, color: "var(--fb-muted)", fontWeight: 500 }}>kcal</span></div>
              </div>
              <div style={{ background: "var(--fb-primary-soft)", borderRadius: 12, padding: "8px 12px" }}>
                <div style={{ fontSize: 11, color: "var(--fb-muted)", marginBottom: 2, fontWeight: 700, letterSpacing: "0.06em" }}>REMAINING</div>
                <div className="fb-num" style={{ fontSize: 16, fontWeight: 800, color: "var(--fb-primary)" }}>{Math.max(0, calTarget - Math.round(tots.cal))} kcal</div>
              </div>
              {tots.cal > calTarget && <div style={{ fontSize: 12, color: "var(--fb-danger)", fontWeight: 700, marginTop: 6 }}>Over by {Math.round(tots.cal - calTarget)} kcal</div>}
            </div>
          </div>
          <MacroRow label="Protein" val={tots.protein} target={proteinTarget} color={M_PROTEIN} />
          <MacroRow label="Carbs" val={tots.carbs} target={carbTarget} color={M_CARBS} />
          <MacroRow label="Fat" val={tots.fat} target={fatTarget} color={M_FAT} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 4 }}>
          <button data-testid="button-log-food" style={{ ...T.btn, padding: "12px 8px", fontSize: 13, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5 }} onClick={() => { setAdding(true); setSuggestOpen(false); setSnapOpen(false); setTimeout(() => qRef.current && qRef.current.focus(), 100); }}><Plus size={15} strokeWidth={2.5} /> Log food</button>
          <button data-testid="button-snap-meal" style={{ ...T.btn, padding: "12px 8px", fontSize: 13, background: "var(--fb-card)", color: "var(--fb-text)", border: "1px solid var(--fb-border)", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5 }} onClick={() => { setSnapOpen(!snapOpen); setAdding(false); setSuggestOpen(false); }}><Camera size={15} color={G} /> Snap meal</button>
          <button data-testid="button-suggest-diet" style={{ ...T.btn, padding: "12px 8px", fontSize: 13, background: "var(--fb-card)", color: G, border: `1px solid ${G}`, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5 }} onClick={() => { const next = !suggestOpen; setSuggestOpen(next); setAdding(false); setSnapOpen(false); if (next && !suggestedPlan && !suggestLoading) generateDietPlan(); }}><Sparkles size={14} /> AI Diet</button>
        </div>

        {recentFoods.length > 0 && !adding && !snapOpen && !suggestOpen && (
          <div style={{ marginTop: 14, background: "var(--fb-card)", border: "1px solid var(--fb-border)", borderRadius: 18, padding: "14px 16px", boxShadow: "var(--fb-shadow-sm)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 800, letterSpacing: "0.06em", color: MUTED2 }}>
                <RotateCcw size={13} color={G} /> QUICK REPEAT · USUAL FOODS
              </div>
              <span style={{ fontSize: 11, color: MUTED }}>1-tap add</span>
            </div>
            <div style={{ display: "grid", gap: 8 }}>
              {recentFoods.slice(0, 6).map((rf: any, idx: number) => {
                const key = `${rf.name}|${rf.grams}|${rf.meal}`;
                const flashed = repeatFlash === key;
                return (
                  <div
                    key={rf.id || idx}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      padding: "8px 10px",
                      background: "var(--fb-card-soft)",
                      borderRadius: 12,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1 }}>
                      <div style={{ width: 32, height: 32, borderRadius: 9, background: "var(--fb-primary-soft)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <FoodIcon name={rf.name} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--fb-text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {rf.name}
                        </div>
                        <div className="fb-num" style={{ fontSize: 11, color: MUTED2 }}>
                          {rf.grams}g · {Math.round(rf.cal)} kcal · P:{rf.protein}g · {rf.meal}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => quickRepeat(rf)}
                      style={{
                        background: flashed ? G : "var(--fb-primary-soft)",
                        color: flashed ? "var(--fb-on-primary)" : G,
                        border: "none",
                        borderRadius: 9,
                        padding: "6px 11px",
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    >
                      {flashed ? "Added ✓" : "+ Add"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {snapOpen && (
        <div style={{ margin: "12px 20px 0", background: "var(--fb-card)", borderRadius: 18, padding: 16, border: "1px solid var(--fb-border)", boxShadow: "var(--fb-shadow-sm)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Camera size={16} color={G} />
              <div style={{ fontWeight: 700, fontSize: 15, color: "var(--fb-text)" }}>
                {snapMode === "label" ? "Nutrition Label Scanner" : snapMode === "barcode" ? "Barcode Scanner" : "Snap-a-Thali"}
              </div>
            </div>
            <button onClick={() => setSnapOpen(false)} style={{ background: "var(--fb-card-soft)", border: "1px solid var(--fb-border)", color: "var(--fb-text-2)", cursor: "pointer", fontSize: 12, padding: "5px 10px", borderRadius: 999, fontWeight: 600 }}>Close</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, background: "var(--fb-card-soft)", padding: 4, borderRadius: 12, marginBottom: 10 }}>
            {([
              ["meal", "🍽️ Meal"],
              ["label", "🏷️ Label"],
              ["barcode", "📶 Barcode"],
            ] as const).map(([mId, mLabel]) => (
              <button
                key={mId}
                type="button"
                onClick={() => { setSnapMode(mId); setSnapError(null); setSnapResult(null); setLabelResult(null); }}
                style={{
                  border: "none",
                  borderRadius: 9,
                  padding: "7px 6px",
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  background: snapMode === mId ? G : "transparent",
                  color: snapMode === mId ? "var(--fb-on-primary)" : MUTED2,
                }}
              >
                {mLabel}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 12, color: MUTED2, marginBottom: 10 }}>
            {snapMode === "barcode"
              ? "Snap any packaged barcode or enter its 8–13 digit number to look up macros."
              : snapMode === "label"
                ? "Snap the Nutrition Facts table on any packet, protein tub, or bottle — macros auto-scale to your serving."
                : "Upload or snap a single photo of your plate — camera closes immediately and photos are never stored."}
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
            {MEALS.map((m) => (
              <button key={m} onClick={() => setSnapMeal(m)} style={{ background: snapMeal === m ? G : "var(--fb-card-soft)", color: snapMeal === m ? "var(--fb-on-primary)" : "var(--fb-text-2)", border: snapMeal === m ? "none" : "1px solid var(--fb-border)", borderRadius: 999, padding: "6px 11px", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}>{m}</button>
            ))}
          </div>
          {snapMode === "barcode" && (
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <input
                type="text"
                inputMode="numeric"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value.replace(/\D/g, "").slice(0, 14))}
                placeholder="Or enter barcode digits (e.g. 8901058851212)"
                style={{ ...T.input, flex: 1, padding: "10px 12px", fontSize: 13 }}
              />
              <button
                type="button"
                disabled={snapLoading || barcodeInput.length < 8}
                onClick={() => lookupBarcode(barcodeInput)}
                style={{ ...T.btn, width: "auto", padding: "0 14px", fontSize: 12.5, opacity: (snapLoading || barcodeInput.length < 8) ? 0.55 : 1 }}
              >
                Lookup
              </button>
            </div>
          )}
          {snapMode === "meal" && (
            <input
              value={snapNote}
              onChange={(e) => setSnapNote(e.target.value.slice(0, 120))}
              placeholder="Optional note (e.g. 2 rotis, 1 bowl dal, ghee)"
              style={{ ...T.input, padding: "10px 12px", fontSize: 13, marginBottom: 10 }}
            />
          )}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <label style={{ ...T.btn, padding: "12px 10px", fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, cursor: snapLoading ? "wait" : "pointer", opacity: snapLoading ? 0.7 : 1 }}>
              {snapLoading ? <><Loader2 size={15} className="spin" /> Analyzing…</> : <><Camera size={15} /> Take Photo</>}
              <input type="file" accept="image/*" capture="environment" disabled={snapLoading} onChange={(ev) => { const f = ev.target.files?.[0]; if (f) analyzeMealPhoto(f); ev.target.value = ""; }} style={{ display: "none" }} />
            </label>
            <label style={{ ...T.btn, padding: "12px 10px", fontSize: 13, background: "var(--fb-card-soft)", color: "var(--fb-text)", border: "1px solid var(--fb-border)", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, cursor: snapLoading ? "wait" : "pointer", opacity: snapLoading ? 0.7 : 1 }}>
              <Plus size={15} /> Gallery
              <input type="file" accept="image/*" disabled={snapLoading} onChange={(ev) => { const f = ev.target.files?.[0]; if (f) analyzeMealPhoto(f); ev.target.value = ""; }} style={{ display: "none" }} />
            </label>
          </div>
          {snapLoading && (
            <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
              <div className="fb-skeleton" style={{ height: 16, width: "65%" }} />
              <div className="fb-skeleton" style={{ height: 52, width: "100%" }} />
              <div className="fb-skeleton" style={{ height: 52, width: "100%" }} />
            </div>
          )}
          {snapError && <div style={{ color: RED, fontSize: 12.5, marginTop: 10 }}>{snapError}</div>}
          {!snapLoading && labelResult && (() => {
            const gVal = Math.max(1, Number(labelGrams) || labelResult.servingGrams || 100);
            const mult = gVal / 100;
            const cCal = Math.round(labelResult.cal * mult);
            const cP = r1(labelResult.protein * mult);
            const cC = r1(labelResult.carbs * mult);
            const cF = r1(labelResult.fat * mult);
            return (
              <div style={{ marginTop: 12, background: "var(--fb-card-soft)", borderRadius: 14, padding: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                  <span style={{ fontSize: 24 }}>{labelResult.emoji || "📦"}</span>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 14, color: "var(--fb-text)" }}>{labelResult.name}</div>
                    <div className="fb-num" style={{ fontSize: 11.5, color: MUTED2 }}>
                      Per 100g: {labelResult.cal} kcal · P:{labelResult.protein}g · C:{labelResult.carbs}g · F:{labelResult.fat}g
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ ...T.label, marginBottom: 4 }}>Serving weight (g/ml)</label>
                    <input
                      type="number"
                      min={1}
                      value={labelGrams}
                      onChange={(e) => setLabelGrams(e.target.value)}
                      style={{ ...T.input, padding: "8px 10px", fontSize: 13 }}
                    />
                  </div>
                  <div style={{ flex: 1, textAlign: "right" }}>
                    <div style={{ fontSize: 11, color: MUTED2, fontWeight: 700 }}>THIS SERVING</div>
                    <div className="fb-num" style={{ fontSize: 16, fontWeight: 800, color: G }}>{cCal} kcal</div>
                    <div className="fb-num" style={{ fontSize: 11, color: MUTED2 }}>P:{cP}g · C:{cC}g · F:{cF}g</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    addEntry({
                      name: labelResult.name,
                      emoji: labelResult.emoji || "📦",
                      grams: gVal,
                      meal: snapMeal,
                      cal: cCal,
                      protein: cP,
                      carbs: cC,
                      fat: cF,
                      time: timeNow(),
                    });
                    setLabelResult(null);
                    setSnapOpen(false);
                  }}
                  style={{ ...T.btn, padding: "11px 14px", fontSize: 13 }}
                >
                  Log to {snapMeal}
                </button>
              </div>
            );
          })()}
          {!snapLoading && snapResult && (
            <div style={{ marginTop: 12 }}>
              {snapResult.summary && <div style={{ fontSize: 12.5, color: "var(--fb-text-2)", marginBottom: 10 }}>{snapResult.summary}</div>}
              {snapResult.items.map((it, idx) => {
                const isLogged = snapLoggedIdx.includes(idx);
                const scaleItem = (mult: number) => {
                  if (isLogged) return;
                  setSnapResult((prev) => {
                    if (!prev) return prev;
                    const nextItems = prev.items.map((item, i) => {
                      if (i !== idx) return item;
                      const base = item._base || { grams: item.grams, cal: item.cal, protein: item.protein, carbs: item.carbs, fat: item.fat };
                      const curScale = item._scale || 1;
                      const nextScale = Math.max(0.5, Math.min(5, Math.round((curScale + mult) * 2) / 2));
                      return {
                        ...item,
                        _base: base,
                        _scale: nextScale,
                        grams: Math.round(base.grams * nextScale),
                        cal: Math.round(base.cal * nextScale),
                        protein: r1(base.protein * nextScale),
                        carbs: r1(base.carbs * nextScale),
                        fat: r1(base.fat * nextScale),
                      };
                    });
                    return { ...prev, items: nextItems };
                  });
                };
                const removeItem = () => {
                  setSnapResult((prev) => prev ? { ...prev, items: prev.items.filter((_, i) => i !== idx) } : prev);
                  setSnapLoggedIdx((prev) => prev.filter((i) => i !== idx).map((i) => (i > idx ? i - 1 : i)));
                };
                return (
                  <div key={idx} style={{ background: "var(--fb-card-soft)", borderRadius: 12, padding: "10px 12px", marginBottom: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ fontSize: 20, flexShrink: 0 }}>{it.emoji}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 13, color: "var(--fb-text)" }}>
                          {it.name} <span style={{ color: MUTED2, fontWeight: 600 }}>({it.grams}g{it._scale && it._scale !== 1 ? ` · ${it._scale}×` : ""})</span>
                        </div>
                        <div className="fb-num" style={{ fontSize: 11, color: "var(--fb-muted)" }}>{it.cal} kcal · P:{it.protein}g · C:{it.carbs}g · F:{it.fat}g</div>
                      </div>
                      <button
                        onClick={() => logSnapItem(it, idx)}
                        disabled={isLogged}
                        style={{ background: isLogged ? "var(--fb-primary-soft)" : G, color: isLogged ? G : "var(--fb-on-primary)", border: "none", borderRadius: 8, padding: "6px 10px", fontSize: 11.5, fontWeight: 700, cursor: isLogged ? "default" : "pointer", flexShrink: 0 }}
                      >
                        {isLogged ? "Logged ✓" : "+ Log"}
                      </button>
                      {!isLogged && (
                        <button
                          type="button"
                          aria-label="Remove item"
                          onClick={removeItem}
                          style={{ background: "transparent", border: "none", color: "var(--fb-muted)", cursor: "pointer", padding: 4, flexShrink: 0 }}
                        >
                          <X size={15} />
                        </button>
                      )}
                    </div>
                    {!isLogged && (
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, paddingLeft: 30 }}>
                        <span style={{ fontSize: 11, color: MUTED2, fontWeight: 600 }}>Adjust portion:</span>
                        <button
                          type="button"
                          onClick={() => scaleItem(-0.5)}
                          style={{ background: "var(--fb-card)", border: "1px solid var(--fb-border)", color: "var(--fb-text)", borderRadius: 6, width: 26, height: 24, fontWeight: 800, cursor: "pointer" }}
                        >
                          −
                        </button>
                        <span className="fb-num" style={{ fontSize: 11.5, fontWeight: 700, color: "var(--fb-text)", minWidth: 28, textAlign: "center" }}>{it._scale || 1}×</span>
                        <button
                          type="button"
                          onClick={() => scaleItem(0.5)}
                          style={{ background: "var(--fb-card)", border: "1px solid var(--fb-border)", color: "var(--fb-text)", borderRadius: 6, width: 26, height: 24, fontWeight: 800, cursor: "pointer" }}
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {snapResult.items.length > 0 && (
                <button
                  onClick={() => {
                    snapResult.items.forEach((it, i) => logSnapItem(it, i));
                    setSnapOpen(false);
                    setSnapResult(null);
                    setSnapNote("");
                    setSnapLoggedIdx([]);
                  }}
                  style={{ ...T.btn, marginTop: 4 }}
                >
                  Log All to {snapMeal}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {suggestOpen && (
        <div style={{ margin: "12px 20px 0", background: "var(--fb-card)", borderRadius: 20, padding: 16, border: "1px solid var(--fb-border)", boxShadow: "var(--fb-shadow)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Sparkles size={16} color={G} />
              <div style={{ fontWeight: 700, fontSize: 15, color: "var(--fb-text)" }}>AI Diet Plan</div>
            </div>
            <button onClick={() => setSuggestOpen(false)} style={{ background: "var(--fb-card-soft)", border: "1px solid var(--fb-border)", color: "var(--fb-text-2)", cursor: "pointer", fontSize: 12, padding: "5px 10px", borderRadius: 999, fontWeight: 600 }}>Close</button>
          </div>
          <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
            {([["veg", "Veg"], ["eggetarian", "Eggetarian"], ["non-veg", "Non-Veg"]] as const).map(([val, label]) => (
              <button
                key={val}
                onClick={() => { setDietPref(val); generateDietPlan(val, budgetMode); }}
                style={{ flex: 1, background: dietPref === val ? G : "var(--fb-card-soft)", color: dietPref === val ? "var(--fb-on-primary)" : "var(--fb-text-2)", border: dietPref === val ? "none" : "1px solid var(--fb-border)", borderRadius: 999, padding: "7px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
              >
                {label}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 6, marginBottom: 12, overflowX: "auto", paddingBottom: 2 }}>
            {([["standard", "Balanced"], ["home", "Home-Cooked"], ["hostel", "Hostel / PG"], ["under100", "Under ₹100/day"]] as const).map(([val, label]) => (
              <button
                key={val}
                onClick={() => { setBudgetMode(val); generateDietPlan(dietPref, val); }}
                style={{ whiteSpace: "nowrap", background: budgetMode === val ? "var(--fb-secondary-soft)" : "var(--fb-card-soft)", color: budgetMode === val ? "var(--fb-secondary)" : "var(--fb-text-2)", border: `1px solid ${budgetMode === val ? "var(--fb-secondary)" : "var(--fb-border)"}`, borderRadius: 999, padding: "5px 10px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
              >
                {label}
              </button>
            ))}
          </div>
          {suggestLoading && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "20px 0", color: MUTED2, fontSize: 13 }}>
              <Loader2 size={16} className="spin" /> Creating your Indian meal plan…
            </div>
          )}
          {suggestError && <div style={{ color: RED, fontSize: 12.5, padding: "8px 0" }}>{suggestError}</div>}
          {!suggestLoading && suggestedPlan && (
            <div>
              {suggestedPlan.summary && <div style={{ fontSize: 12.5, color: "var(--fb-text-2)", lineHeight: 1.5, marginBottom: 12 }}>{suggestedPlan.summary}</div>}
              {suggestedPlan.meals.map((m, idx) => {
                const isLogged = loggedIdx.includes(idx);
                return (
                  <div key={idx} style={{ display: "flex", alignItems: "center", gap: 10, background: "var(--fb-card-soft)", borderRadius: 12, padding: "10px 12px", marginBottom: 8 }}>
                    <div style={{ fontSize: 22, flexShrink: 0 }}>{m.emoji}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 10, fontWeight: 700, color: G, textTransform: "uppercase" }}>{m.meal} · {m.grams}g</div>
                      <div style={{ fontWeight: 700, fontSize: 13, color: "var(--fb-text)" }}>{m.name}</div>
                      <div className="fb-num" style={{ fontSize: 11, color: "var(--fb-muted)" }}>{m.cal} kcal · P:{m.protein}g · C:{m.carbs}g · F:{m.fat}g</div>
                      {m.note && <div style={{ fontSize: 11, color: "var(--fb-muted-2)", marginTop: 2 }}>{m.note}</div>}
                    </div>
                    <button
                      onClick={() => logSuggestedMeal(m, idx)}
                      disabled={isLogged}
                      style={{ background: isLogged ? "var(--fb-primary-soft)" : G, color: isLogged ? G : "#fff", border: "none", borderRadius: 8, padding: "6px 10px", fontSize: 11.5, fontWeight: 700, cursor: isLogged ? "default" : "pointer", flexShrink: 0 }}
                    >
                      {isLogged ? "Logged ✓" : "+ Log"}
                    </button>
                  </div>
                );
              })}
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <button onClick={() => generateDietPlan()} style={{ flex: 1, background: C2, color: "var(--fb-text)", border: "1px solid var(--fb-border)", borderRadius: 10, padding: "9px 12px", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>Regenerate</button>
                <button
                  onClick={() => suggestedPlan.meals.forEach((m, i) => logSuggestedMeal(m, i))}
                  style={{ flex: 1, background: G, color: "var(--fb-on-primary)", border: "none", borderRadius: 10, padding: "9px 12px", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
                >
                  Log All
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {adding && (
        <div style={{ margin: "12px 20px 0", background: "var(--fb-card)", borderRadius: 20, overflow: "hidden", border: "1px solid var(--fb-border)", boxShadow: "var(--fb-shadow)" }}>
          <div style={{ padding: "16px 16px 12px", borderBottom: "1px solid var(--fb-border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{selFood ? "Set Quantity" : "Search Any Food"}</div>
              <button onClick={() => { setAdding(false); setSelFood(null); setQuery(""); setAiResults([]); if (debounceRef.current) clearTimeout(debounceRef.current); }} style={{ background: "var(--fb-card-soft)", border: "1px solid var(--fb-border)", color: "var(--fb-text-2)", cursor: "pointer", fontSize: 12, padding: "6px 12px", borderRadius: 999, fontWeight: 600 }}>Cancel</button>
            </div>
            {!selFood && (
              <div>
                <div style={{ position: "relative" }}>
                  <Search size={16} color="var(--fb-muted)" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
                  <input ref={qRef} data-testid="input-food-search" style={{ ...T.input, paddingLeft: 38, paddingRight: aiLoading ? 44 : 16, borderRadius: 999 }} placeholder="Act II Popcorn, Maggi, biryani, pizza…" value={query} onChange={(e) => handleQueryChange(e.target.value)} />
                  {aiLoading && (
                    <div style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", display: "flex", gap: 3 }}>
                      {[0, 1, 2].map((i) => <div key={i} style={{ width: 5, height: 5, background: G, borderRadius: "50%", animation: "bounce 0.9s " + i * 0.15 + "s infinite" }} />)}
                    </div>
                  )}
                </div>
                {!query && (
                  <div style={{ display: "flex", gap: 6, marginTop: 12, overflowX: "auto", paddingBottom: 4 }}>
                    {cats.map((c) => (
                      <button key={c} onClick={() => setCatFilter(c)} style={{ background: catFilter === c ? "var(--fb-primary)" : "var(--fb-card-soft)", color: catFilter === c ? "#fff" : "var(--fb-text-2)", border: catFilter === c ? "none" : "1px solid var(--fb-border)", borderRadius: 999, padding: "6px 12px", fontSize: 11, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 }}>{c}</button>
                    ))}
                  </div>
                )}
                {query && aiLoading && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, padding: "10px 12px", background: C2, borderRadius: 10 }}>
                    <div style={{ display: "flex", gap: 3 }}>
                      {[0, 1, 2].map((i) => <div key={i} style={{ width: 4, height: 4, background: G, borderRadius: "50%", animation: "bounce 0.9s " + i * 0.15 + "s infinite" }} />)}
                    </div>
                    <span style={{ fontSize: 12, color: MUTED2 }}>Looking up nutrition for "{query}"...</span>
                  </div>
                )}
              </div>
            )}
            {selFood && (
              <div style={{ display: "flex", alignItems: "center", gap: 12, background: "var(--fb-card-soft)", borderRadius: 14, padding: 12, border: "1px solid var(--fb-border)" }}>
                <div style={{ width: 40, height: 40, background: "var(--fb-primary-soft)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>{selFood.emoji}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2, color: "var(--fb-text)" }}>{selFood.name}</div>
                  <div className="fb-num" style={{ fontSize: 11, color: "var(--fb-muted)" }}>Per 100g: {selFood.cal} kcal · P:{selFood.protein}g · C:{selFood.carbs}g · F:{selFood.fat}g</div>
                </div>
                <button onClick={() => setSelFood(null)} style={{ background: "transparent", border: "none", color: "var(--fb-muted)", cursor: "pointer", padding: 4, flexShrink: 0 }}><X size={16} /></button>
              </div>
            )}
          </div>
          {selFood ? (
            <div style={{ padding: 16 }}>
              <div style={{ marginBottom: 14 }}>
                <label style={T.label}>Meal</label>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {MEALS.map((m) => (
                    <button key={m} onClick={() => setMeal(m)} style={{ background: meal === m ? "var(--fb-primary)" : "var(--fb-card-soft)", color: meal === m ? "#fff" : "var(--fb-text-2)", border: meal === m ? "none" : "1px solid var(--fb-border)", borderRadius: 999, padding: "8px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer", marginBottom: 4 }}>{MEAL_ICONS[m]} {m}</button>
                  ))}
                </div>
              </div>
              <div style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <label style={{ ...T.label, marginBottom: 0 }}>Portion</label>
                  <div style={{ display: "inline-flex", background: "var(--fb-card-soft)", borderRadius: 999, padding: 3, border: "1px solid var(--fb-border)" }}>
                    {([["qty", "By Quantity"], ["grams", "Grams / ml"]] as const).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setUnitMode(m)}
                        style={{
                          background: unitMode === m ? "var(--fb-primary)" : "transparent",
                          color: unitMode === m ? "#fff" : "var(--fb-text-2)",
                          border: "none",
                          borderRadius: 999,
                          padding: "4px 10px",
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {unitMode === "qty" ? (() => {
                  const opts = getPortionOptions(selFood.name || "");
                  return (
                    <div>
                      <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
                        {opts.sizes.map((s) => {
                          const active = portionSize === s.id;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => updatePortion(qty, s.id)}
                              style={{
                                flex: 1,
                                background: active ? "var(--fb-primary-soft)" : "var(--fb-card-soft)",
                                color: active ? "var(--fb-primary)" : "var(--fb-text-2)",
                                border: `1.5px solid ${active ? "var(--fb-primary)" : "var(--fb-border)"}`,
                                borderRadius: 10,
                                padding: "8px 6px",
                                fontSize: 11.5,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              {s.label}
                            </button>
                          );
                        })}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => updatePortion(n, portionSize)}
                            style={{
                              flex: 1,
                              background: qty === n ? "var(--fb-primary)" : "var(--fb-card-soft)",
                              color: qty === n ? "#fff" : "var(--fb-text)",
                              border: `1px solid ${qty === n ? "var(--fb-primary)" : "var(--fb-border)"}`,
                              borderRadius: 10,
                              padding: "8px 0",
                              fontSize: 13,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            {n}
                          </button>
                        ))}
                        <input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={qty}
                          onChange={(e) => updatePortion(parseFloat(e.target.value) || 1, portionSize)}
                          style={{ ...T.input, width: 64, padding: "8px 6px", textAlign: "center", fontSize: 13 }}
                        />
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--fb-muted)", fontWeight: 600 }}>
                        {qty} × {portionSize} {opts.unit}{qty > 1 ? "s" : ""} = <strong style={{ color: "var(--fb-text)" }}>{grams}g</strong>
                      </div>
                    </div>
                  );
                })() : (
                  <input data-testid="input-grams" style={T.input} type="number" value={grams} onChange={(e) => setGrams(e.target.value)} placeholder="100" />
                )}
              </div>
              {prev && (
                <div style={{ background: "var(--fb-primary-soft)", border: "1px solid var(--fb-border)", borderRadius: 14, padding: 14, marginBottom: 14 }}>
                  <div style={{ fontSize: 11, color: "var(--fb-primary)", fontWeight: 800, letterSpacing: "0.08em", marginBottom: 10 }}>FOR {grams}g</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8, textAlign: "center" }}>
                    {([["Cal", prev.cal + " kcal", "var(--fb-text)"], ["Protein", prev.protein + "g", M_PROTEIN], ["Carbs", prev.carbs + "g", M_CARBS], ["Fat", prev.fat + "g", M_FAT]] as const).map(([l, v, c]) => (
                      <div key={l}><div className="fb-num" style={{ fontSize: 15, fontWeight: 800, color: c, lineHeight: 1, marginBottom: 3 }}>{v}</div><div style={{ fontSize: 9, color: "var(--fb-muted)", fontWeight: 700 }}>{l.toUpperCase()}</div></div>
                    ))}
                  </div>
                </div>
              )}
              <button data-testid="button-add-to-meal" style={T.btn} onClick={submitEntry}>Add to {meal}</button>
            </div>
          ) : (
            <div style={{ maxHeight: 320, overflowY: "auto" }}>
              {allResults.map((food, i) => <FoodRow key={food.id || i} food={food} />)}
              {query && !aiLoading && allResults.length === 0 && !aiError && (
                <div style={{ padding: 24, textAlign: "center", color: MUTED2, fontSize: 13 }}>Searching...</div>
              )}
              {aiError === "not_configured" && (
                <div style={{ padding: 20, textAlign: "center" }}>
                  <div style={{ fontSize: 13, color: MUTED2, marginBottom: 6 }}>AI search not configured</div>
                  <div style={{ fontSize: 11, color: MUTED }}>Set ANTHROPIC_API_KEY in env to enable AI food lookup</div>
                </div>
              )}
              {aiError === "not_found" && (
                <div style={{ padding: 20, textAlign: "center" }}>
                  <div style={{ fontSize: 13, color: MUTED2, marginBottom: 10 }}>Could not find "{query}"</div>
                  <button onClick={() => searchAI(query)} style={{ background: C2, color: G, border: "none", borderRadius: 10, padding: "8px 16px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Try Again</button>
                </div>
              )}
              {aiError === "error" && (
                <div style={{ padding: 20, textAlign: "center" }}>
                  <div style={{ fontSize: 13, color: MUTED2, marginBottom: 10 }}>Search error. Try again?</div>
                  <button onClick={() => searchAI(query)} style={{ background: C2, color: G, border: "none", borderRadius: 10, padding: "8px 16px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Retry</button>
                </div>
              )}
              {!query && allResults.length === 0 && (
                <div style={{ padding: 24, textAlign: "center", color: MUTED2, fontSize: 13 }}>Type any food to search</div>
              )}
            </div>
          )}
        </div>
      )}

      <div style={{ padding: "16px 20px 0" }}>
        {MEALS.map((m) => {
          const entries = dietEntries.filter((e: any) => e.meal === m);
          if (!entries.length) return null;
          const mCal = Math.round(entries.reduce((a: number, e: any) => a + e.cal, 0));
          return (
            <div key={m} style={{ marginBottom: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, padding: "0 4px" }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: "var(--fb-text)" }}>{MEAL_ICONS[m]} {m}</div>
                <div className="fb-num" style={{ fontSize: 12, color: "var(--fb-muted)", fontWeight: 700 }}>{mCal} kcal</div>
              </div>
              {entries.map((e: any) => (
                <div key={e.id} style={{ background: "var(--fb-card)", border: "1px solid var(--fb-border)", borderRadius: 16, padding: "12px 14px", marginBottom: 8, display: "flex", alignItems: "center", gap: 12, boxShadow: "var(--fb-shadow-sm)" }}>
                  <div style={{ width: 42, height: 42, background: "var(--fb-card-soft)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }}>{e.emoji}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, color: "var(--fb-text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginBottom: 4 }}>{e.name}</div>
                    <div className="fb-num" style={{ display: "flex", gap: 8, fontWeight: 600 }}>
                      <span style={{ fontSize: 11, color: M_PROTEIN }}>P:{e.protein}g</span>
                      <span style={{ fontSize: 11, color: M_CARBS }}>C:{e.carbs}g</span>
                      <span style={{ fontSize: 11, color: M_FAT }}>F:{e.fat}g</span>
                      <span style={{ fontSize: 11, color: "var(--fb-muted)" }}>{e.grams}g</span>
                    </div>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                    <div className="fb-num" style={{ fontWeight: 800, fontSize: 14, color: "var(--fb-primary)" }}>{e.cal} kcal</div>
                    <button aria-label="Remove" onClick={() => removeEntry(e.id)} style={{ background: "transparent", border: "none", color: "var(--fb-muted)", cursor: "pointer", padding: 2 }}><Trash2 size={14} /></button>
                  </div>
                </div>
              ))}
            </div>
          );
        })}
        {!dietEntries.length && !adding && !suggestOpen && !snapOpen && (
          <div style={{ textAlign: "center", padding: "36px 0" }}>
            <div style={{ width: 52, height: 52, borderRadius: 14, background: "var(--fb-card-soft)", color: "var(--fb-muted)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
              <UtensilsCrossed size={24} />
            </div>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6, color: "var(--fb-text)" }}>Nothing logged yet</div>
            <div style={{ fontSize: 13, color: "var(--fb-muted)" }}>Search a food, snap your thali, or tap AI Diet</div>
          </div>
        )}
      </div>
    </div>
  );
}
