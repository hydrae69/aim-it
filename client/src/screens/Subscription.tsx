import { useEffect, useState } from "react";
import { Check, Crown, ShieldCheck } from "lucide-react";
import { T, APP, G, FEATURES } from "../constants";
import { apiJson } from "../lib/api";
import { queryClient } from "../lib/queryClient";

declare global {
  interface Window { Razorpay?: any; }
}

function ensureRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const existing = document.getElementById("rz-script") as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(!!window.Razorpay));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const s = document.createElement("script");
    s.id = "rz-script";
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve(!!window.Razorpay);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export function SubScreen({ name, onSubscribed }: { name: string; onSubscribed: (sub: any) => void }) {
  const [sel, setSel] = useState<"daily" | "monthly">("monthly");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rzConfigured, setRzConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    apiJson("GET", "/api/razorpay/config").then((c: any) => setRzConfigured(!!c?.configured)).catch(() => setRzConfigured(false));
  }, []);

  const go = async () => {
    setLoading(true);
    setError(null);
    try {
      if (rzConfigured) {
        const order: any = await apiJson("POST", "/api/razorpay/create-order", { plan: sel });
        const loaded = await ensureRazorpayScript();
        if (!loaded || !window.Razorpay) throw new Error("Razorpay SDK failed to load");
        const rzOptions = {
          key: order.keyId,
          amount: order.amount,
          currency: order.currency,
          name: APP,
          description: sel === "daily" ? "Daily Plan — ₹10/day" : "Monthly Plan — ₹300/month",
          order_id: order.orderId,
          prefill: { name },
          theme: { color: "#00B884" },
          handler: async (response: any) => {
            try {
              const verify: any = await apiJson("POST", "/api/razorpay/verify", {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                plan: sel,
              });
              if (verify.success) onSubscribed(verify.subscription);
              else setError("Payment verification failed");
            } catch (e: any) {
              setError(e?.message || "Verification failed");
            } finally {
              setLoading(false);
            }
          },
          modal: { ondismiss: () => setLoading(false) },
        };
        const rz = new window.Razorpay(rzOptions);
        rz.open();
      } else {
        const sub: any = await apiJson("POST", "/api/subscription/demo", { plan: sel });
        onSubscribed(sub);
      }
    } catch (e: any) {
      setError(e?.message || "Something went wrong");
      setLoading(false);
    }
  };

  const startTrial = async () => {
    setLoading(true);
    setError(null);
    try {
      const sub: any = await apiJson("POST", "/api/subscription/trial");
      onSubscribed(sub);
    } catch (e: any) {
      setError(String(e?.message || "Could not start trial").replace(/^\d+:\s*/, ""));
      setLoading(false);
    }
  };

  return (
    <div style={{ background: "var(--fb-bg)", minHeight: "100vh", color: "var(--fb-text)", maxWidth: 480, margin: "0 auto" }}>
      {/* Clean brand header */}
      <div
        style={{
          background: "linear-gradient(160deg, #161B16 0%, #090B0A 100%)",
          padding: "36px 24px 28px",
          color: "var(--fb-text)",
          borderRadius: "0 0 24px 24px",
          borderBottom: "1px solid var(--fb-border)",
        }}
      >
        <div style={{ position: "relative", textAlign: "center" }}>
          <div
            style={{
              width: 64,
              height: 64,
              background: "var(--fb-primary-soft)",
              backdropFilter: "blur(10px)",
              borderRadius: 20,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
              border: "1px solid var(--fb-primary)",
            }}
          >
            <Crown size={30} color="var(--fb-primary)" strokeWidth={2.2} />
          </div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.2em", opacity: 0.85, marginBottom: 6 }}>FITBHARAT</div>
          <h1 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 8px", letterSpacing: "-0.5px" }}>Premium</h1>
          <p style={{ fontSize: 14, opacity: 0.92, margin: 0 }}>Namaste {name} 👋 Unlock your full plan.</p>
          {rzConfigured === false && (
            <div
              style={{
                display: "inline-block",
                marginTop: 14,
                background: "var(--fb-card-soft)",
                color: "var(--fb-text-2)",
                borderRadius: 999,
                padding: "5px 12px",
                fontSize: 11,
                fontWeight: 700,
                border: "1px solid var(--fb-border)",
              }}
            >
              Demo mode — payments disabled
            </div>
          )}
        </div>
      </div>

      <div style={{ padding: "24px 20px 40px" }}>
        <div style={{ fontSize: 11, color: "var(--fb-muted)", fontWeight: 800, letterSpacing: "0.1em", marginBottom: 12 }}>CHOOSE YOUR PLAN</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 24 }}>
          {([
            { id: "daily", label: "Daily", price: "₹10", sub: "per day", extra: "Pay as you go" },
            { id: "monthly", label: "Monthly", price: "₹300", sub: "per month", badge: "BEST VALUE", extra: "Just ₹10/day" },
          ] as { id: "daily" | "monthly"; label: string; price: string; sub: string; badge?: string; extra: string }[]).map((p) => {
            const isSel = sel === p.id;
            const startTrial = async () => {
    setLoading(true);
    setError(null);
    try {
      const sub: any = await apiJson("POST", "/api/subscription/trial");
      onSubscribed(sub);
    } catch (e: any) {
      setError(String(e?.message || "Could not start trial").replace(/^\d+:\s*/, ""));
      setLoading(false);
    }
  };

  return (
              <div
                key={p.id}
                data-testid={`plan-${p.id}`}
                onClick={() => setSel(p.id as any)}
                style={{
                  background: isSel ? "var(--fb-primary-soft)" : "var(--fb-card)",
                  border: isSel ? "1.5px solid var(--fb-primary)" : "1.5px solid var(--fb-border)",
                  borderRadius: 18,
                  padding: "22px 14px 18px",
                  cursor: "pointer",
                  textAlign: "center",
                  position: "relative",
                  transition: "all 0.2s",
                  boxShadow: isSel ? "var(--fb-shadow-primary)" : "var(--fb-shadow-sm)",
                }}
              >
                {p.badge && (
                  <div
                    style={{
                      position: "absolute",
                      top: -10,
                      left: "50%",
                      transform: "translateX(-50%)",
                      background: "var(--fb-primary)",
                      color: "var(--fb-on-primary)",
                      fontSize: 9,
                      fontWeight: 800,
                      borderRadius: 999,
                      padding: "4px 10px",
                      whiteSpace: "nowrap",
                      letterSpacing: "0.06em",
                    }}
                  >
                    {p.badge}
                  </div>
                )}
                <div style={{ fontSize: 12, color: isSel ? "var(--fb-primary)" : "var(--fb-muted)", fontWeight: 800, marginBottom: 6, letterSpacing: "0.06em" }}>
                  {p.label.toUpperCase()}
                </div>
                <div className="fb-num" style={{ fontSize: 32, fontWeight: 800, color: "var(--fb-text)", lineHeight: 1, letterSpacing: "-0.5px" }}>
                  {p.price}
                </div>
                <div style={{ fontSize: 12, color: "var(--fb-muted)", marginBottom: 12, marginTop: 2 }}>{p.sub}</div>
                <div
                  style={{
                    background: isSel ? "var(--fb-card)" : "var(--fb-card-soft)",
                    borderRadius: 10,
                    padding: "6px 8px",
                    fontSize: 11,
                    color: isSel ? "var(--fb-primary)" : "var(--fb-muted)",
                    fontWeight: 700,
                    border: "1px solid var(--fb-border)",
                  }}
                >
                  {p.extra}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ ...T.card, marginBottom: 20, padding: 20 }}>
          <div style={{ fontSize: 11, color: "var(--fb-muted)", fontWeight: 800, letterSpacing: "0.1em", marginBottom: 14 }}>EVERYTHING INCLUDED</div>
          {FEATURES.map((f, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                marginBottom: i === FEATURES.length - 1 ? 0 : 12,
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  background: "var(--fb-primary-soft)",
                  color: "var(--fb-primary)",
                  borderRadius: 999,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Check size={14} strokeWidth={3} />
              </div>
              <span style={{ fontSize: 14, color: "var(--fb-text-2)", fontWeight: 500 }}>
                <span style={{ marginRight: 6 }}>{f.icon}</span>
                {f.text}
              </span>
            </div>
          ))}
        </div>

        {error && (
          <div
            style={{
              background: "color-mix(in srgb, var(--fb-danger) 14%, transparent)",
              border: "1px solid color-mix(in srgb, var(--fb-danger) 30%, transparent)",
              color: "var(--fb-danger)",
              borderRadius: 12,
              padding: "10px 14px",
              fontSize: 13,
              marginBottom: 12,
            }}
          >
            {error}
          </div>
        )}

        <button
          data-testid="button-free-trial"
          style={{ ...T.btn, padding: "15px 24px", fontSize: 15, opacity: loading ? 0.6 : 1, marginBottom: 10 }}
          onClick={startTrial}
          disabled={loading}
        >
          {loading ? "Starting…" : "Start 2-Day Free Trial (₹0)"}
        </button>
        <button
          data-testid="button-subscribe"
          style={{ ...T.btn, background: "var(--fb-card)", color: "var(--fb-primary)", border: "1.5px solid var(--fb-primary)", padding: "14px 24px", fontSize: 15, opacity: loading ? 0.6 : 1, marginBottom: 12 }}
          onClick={go}
          disabled={loading}
        >
          {loading ? "Processing…" : sel === "daily" ? "Pay ₹10 / day" : "Pay ₹300 / month"}
        </button>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            fontSize: 12,
            color: "var(--fb-muted)",
            marginBottom: 6,
          }}
        >
          <ShieldCheck size={13} /> Cancel anytime · No hidden charges
        </div>
        <p style={{ textAlign: "center", color: "var(--fb-muted-2)", fontSize: 11, margin: "0 0 10px" }}>Made in India 🇮🇳</p>
        <button
          type="button"
          onClick={async () => {
            await apiJson("POST", "/api/auth/logout");
            await queryClient.invalidateQueries();
          }}
          style={{
            display: "block",
            margin: "0 auto",
            background: "none",
            border: "none",
            color: "var(--fb-muted)",
            fontSize: 12,
            fontWeight: 600,
            textDecoration: "underline",
            cursor: "pointer",
          }}
        >
          Not {name}? Switch account / Start fresh
        </button>
      </div>
    </div>
  );
}
