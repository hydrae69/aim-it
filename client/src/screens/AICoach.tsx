import { useEffect, useRef, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { T, G, MUTED2, TEXT } from "../constants";
import { apiJson } from "../lib/api";

export function AICoach({ profile, dietEntries }: any) {
  const [msgs, setMsgs] = useState<any[]>([
    {
      role: "assistant",
      content:
        "Hey " +
        profile.name +
        "! I'm your personal AI fitness coach. Ask me anything — workouts, diet, macros, weight goals. I'm here to help. What's on your mind?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [lang, setLang] = useState<"english" | "hinglish">("english");
  const endRef = useRef<HTMLDivElement>(null);
  const totCal = dietEntries.reduce((a: number, e: any) => a + e.cal, 0).toFixed(0);
  const totP = dietEntries.reduce((a: number, e: any) => a + e.protein, 0).toFixed(1);

  useEffect(() => {
    endRef.current && endRef.current.scrollIntoView({ behavior: "smooth" });
  }, [msgs]);

  const send = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || loading) return;
    const um = { role: "user", content: text };
    const nm = [...msgs, um];
    setMsgs(nm);
    setInput("");
    setLoading(true);
    try {
      const resp = await apiJson<any>("POST", "/api/ai/coach", {
        messages: nm.map((m: any) => ({ role: m.role, content: m.content })),
        profile,
        dietSummary: { cal: totCal, protein: totP },
        language: lang,
      });
      setMsgs((m) => [...m, { role: "assistant", content: resp?.text || "Something went wrong. Try again!" }]);
    } catch (e: any) {
      const msg = String(e?.message || "");
      const reply =
        msg.includes("503") || msg.toLowerCase().includes("configured")
          ? "AI coach not configured — set GEMINI_API_KEY on the server to enable me."
          : "Network error. Please try again!";
      setMsgs((m) => [...m, { role: "assistant", content: reply }]);
    }
    setLoading(false);
  };

  const chips = [
    "Plan today's meals",
    "5-min ab workout",
    "How to lose 2kg?",
    "Best protein under ₹100",
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 88px)", background: "var(--fb-bg)" }}>
      <div
        style={{
          padding: "20px 20px 16px",
          background: "var(--fb-card)",
          borderBottom: "1px solid var(--fb-border)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0, letterSpacing: "-0.3px", color: "var(--fb-text)" }}>Coach</h2>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  background: "var(--fb-secondary-soft)",
                  color: "var(--fb-secondary)",
                  fontSize: 10,
                  fontWeight: 700,
                  padding: "3px 8px",
                  borderRadius: 999,
                  letterSpacing: "0.04em",
                }}
              >
                <Sparkles size={10} strokeWidth={2.5} />
                AI
              </div>
            </div>
            <div style={{ fontSize: 12, color: "var(--fb-muted)", fontWeight: 500, marginTop: 2 }}>Personal AI · Real-time macros & training</div>
          </div>
          <div style={{ display: "inline-flex", background: "var(--fb-card-soft)", border: "1px solid var(--fb-border)", borderRadius: 999, padding: 3 }}>
            {([["english", "EN"], ["hinglish", "Hinglish"]] as const).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setLang(val)}
                style={{
                  background: lang === val ? "var(--fb-primary)" : "transparent",
                  color: lang === val ? "var(--fb-on-primary)" : "var(--fb-text-2)",
                  border: "none",
                  borderRadius: 999,
                  padding: "5px 10px",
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
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px", display: "flex", flexDirection: "column", gap: 10 }}>
        {msgs.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
            <div
              style={{
                maxWidth: "84%",
                background: m.role === "user" ? "var(--fb-primary)" : "var(--fb-card)",
                color: m.role === "user" ? "var(--fb-on-primary)" : "var(--fb-text)",
                borderRadius: m.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                padding: "12px 16px",
                fontSize: 14,
                lineHeight: 1.55,
                border: m.role === "assistant" ? "1px solid var(--fb-border)" : "none",
                boxShadow: m.role === "user" ? "var(--fb-shadow-primary)" : "var(--fb-shadow-sm)",
                whiteSpace: "pre-wrap",
                fontWeight: m.role === "user" ? 600 : 400,
              }}
            >
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div
            style={{
              display: "flex",
              gap: 5,
              padding: "14px 16px",
              background: "var(--fb-card)",
              borderRadius: "18px 18px 18px 4px",
              width: 62,
              border: "1px solid var(--fb-border)",
              boxShadow: "var(--fb-shadow-sm)",
            }}
          >
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                style={{
                  width: 6,
                  height: 6,
                  background: "var(--fb-muted)",
                  borderRadius: "50%",
                  animation: "fb-bounce 1.1s " + i * 0.16 + "s infinite",
                }}
              />
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {msgs.length === 1 && !loading && (
        <div style={{ padding: "0 20px 10px", display: "flex", flexWrap: "wrap", gap: 8 }}>
          {chips.map((c) => (
            <button
              key={c}
              onClick={() => send(c)}
              style={{
                background: "var(--fb-card)",
                border: "1px solid var(--fb-border)",
                color: "var(--fb-text-2)",
                borderRadius: 999,
                padding: "9px 14px",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: "var(--fb-shadow-sm)",
              }}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      <div
        style={{
          padding: "12px 16px 16px",
          borderTop: "1px solid var(--fb-border)",
          background: "var(--fb-card)",
          display: "flex",
          gap: 10,
          alignItems: "center",
        }}
      >
        <input
          data-testid="input-coach"
          style={{
            ...T.input,
            flex: 1,
            borderRadius: 999,
            background: "var(--fb-card-soft)",
            border: "1px solid var(--fb-border)",
          }}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Ask your coach anything…"
        />
        <button
          data-testid="button-send"
          onClick={() => send()}
          disabled={loading || !input.trim()}
          style={{
            background: "var(--fb-primary)",
            color: "var(--fb-on-primary)",
            border: "none",
            borderRadius: 999,
            width: 46,
            height: 46,
            cursor: input.trim() ? "pointer" : "not-allowed",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: input.trim() ? 1 : 0.5,
            boxShadow: input.trim() ? "var(--fb-shadow-primary)" : "none",
            transition: "opacity 0.2s, box-shadow 0.2s",
          }}
        >
          <Send size={18} strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}
