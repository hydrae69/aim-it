import { useEffect, useState } from "react";
import { X, Scale, Flame, Droplet, Footprints, Dumbbell, Utensils, CheckCheck, Sparkles, BellRing } from "lucide-react";

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  ctaLabel?: string;
  onAction?: () => void;
  tone: "primary" | "secondary" | "warn" | "info";
  icon: "weight" | "diet" | "water" | "steps" | "workout" | "streak" | "goal";
}

interface NotificationPanelProps {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  readIds: string[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
}

function NotifIcon({ kind, color }: { kind: AppNotification["icon"]; color: string }) {
  const props = { size: 16, strokeWidth: 2.2, color };
  switch (kind) {
    case "weight":
      return <Scale {...props} />;
    case "diet":
      return <Utensils {...props} />;
    case "water":
      return <Droplet {...props} />;
    case "steps":
      return <Footprints {...props} />;
    case "workout":
      return <Dumbbell {...props} />;
    case "streak":
      return <Flame {...props} />;
    default:
      return <Sparkles {...props} />;
  }
}

export function NotificationToast({
  notification,
  onDismiss,
}: {
  notification: AppNotification | null;
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!notification) return;
    const t = setTimeout(onDismiss, 6000);
    return () => clearTimeout(t);
  }, [notification, onDismiss]);

  if (!notification) return null;

  return (
    <div
      className="fb-fade-up"
      style={{
        position: "fixed",
        top: 14,
        left: 14,
        right: 14,
        margin: "0 auto",
        maxWidth: 420,
        zIndex: 70,
        background: "var(--fb-card)",
        border: "1.5px solid var(--fb-primary)",
        borderRadius: 16,
        padding: "12px 14px",
        boxShadow: "0 14px 34px rgba(0,0,0,0.24)",
        display: "flex",
        alignItems: "center",
        gap: 11,
      }}
    >
      <div
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          background: "var(--fb-primary-soft)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <NotifIcon kind={notification.icon} color="var(--fb-primary)" />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12.5, fontWeight: 800, color: "var(--fb-text)" }}>{notification.title}</div>
        <div style={{ fontSize: 11.5, color: "var(--fb-text-2)", lineHeight: 1.35, marginTop: 1 }}>{notification.body}</div>
      </div>
      {notification.ctaLabel && notification.onAction && (
        <button
          type="button"
          onClick={() => {
            notification.onAction?.();
            onDismiss();
          }}
          style={{
            background: "var(--fb-primary)",
            color: "var(--fb-on-primary)",
            border: "none",
            borderRadius: 8,
            padding: "6px 10px",
            fontSize: 11,
            fontWeight: 700,
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          {notification.ctaLabel}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        style={{
          background: "none",
          border: "none",
          color: "var(--fb-muted)",
          padding: 2,
          cursor: "pointer",
          flexShrink: 0,
        }}
      >
        <X size={15} />
      </button>
    </div>
  );
}

export function NotificationPanel({
  open,
  onClose,
  notifications,
  readIds,
  onMarkRead,
  onMarkAllRead,
}: NotificationPanelProps) {
  const supportsPush = typeof window !== "undefined" && "Notification" in window;
  const [perm, setPerm] = useState<NotificationPermission>(
    supportsPush ? window.Notification.permission : "denied"
  );

  if (!open) return null;

  const requestPush = async () => {
    if (!supportsPush) return;
    const res = await window.Notification.requestPermission();
    setPerm(res);
    if (res === "granted" && notifications[0]) {
      try {
        new window.Notification(notifications[0].title, {
          body: notifications[0].body,
          icon: "/logo.svg",
        });
      } catch {}
    }
  };

  const sendTestPush = () => {
    if (!supportsPush || perm !== "granted" || !notifications[0]) return;
    try {
      new window.Notification(notifications[0].title, {
        body: notifications[0].body,
        icon: "/logo.svg",
      });
    } catch {}
  };

  const toneColor = (tone: AppNotification["tone"]) => {
    if (tone === "secondary") return "var(--fb-secondary)";
    if (tone === "warn") return "var(--fb-warn)";
    if (tone === "info") return "var(--fb-info)";
    return "var(--fb-primary)";
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        background: "rgba(0,0,0,0.45)",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        padding: "64px 14px 14px",
      }}
      onClick={onClose}
    >
      <div
        className="fb-fade-up"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 440,
          maxHeight: "78vh",
          overflowY: "auto",
          background: "var(--fb-card)",
          border: "1px solid var(--fb-border)",
          borderRadius: 20,
          boxShadow: "0 18px 40px rgba(0,0,0,0.28)",
          padding: 16,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: "var(--fb-text)" }}>Notifications</div>
            <div style={{ fontSize: 11.5, color: "var(--fb-muted)" }}>
              Daily check-ins & personalized reminders
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {notifications.some((n) => !readIds.includes(n.id)) && (
              <button
                type="button"
                onClick={onMarkAllRead}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  background: "var(--fb-card-soft)",
                  border: "1px solid var(--fb-border)",
                  color: "var(--fb-text-2)",
                  borderRadius: 8,
                  padding: "5px 9px",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <CheckCheck size={13} /> Mark read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                background: "var(--fb-card-soft)",
                border: "1px solid var(--fb-border)",
                color: "var(--fb-text-2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {supportsPush && (
          <div
            style={{
              background: "var(--fb-card-soft)",
              border: "1px solid var(--fb-border)",
              borderRadius: 12,
              padding: "9px 12px",
              marginBottom: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
              <BellRing size={15} color="var(--fb-primary)" style={{ flexShrink: 0 }} />
              <div style={{ fontSize: 11.5, color: "var(--fb-text-2)", lineHeight: 1.3 }}>
                {perm === "granted"
                  ? "Device pop-up reminders are enabled"
                  : perm === "denied"
                    ? "Pop-up alerts blocked in browser settings"
                    : "Get daily pop-up reminders on your device"}
              </div>
            </div>
            {perm === "default" && (
              <button
                type="button"
                onClick={requestPush}
                style={{
                  background: "var(--fb-primary)",
                  color: "var(--fb-on-primary)",
                  border: "none",
                  borderRadius: 8,
                  padding: "5px 10px",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                Enable
              </button>
            )}
            {perm === "granted" && (
              <button
                type="button"
                onClick={sendTestPush}
                style={{
                  background: "var(--fb-primary-soft)",
                  color: "var(--fb-primary)",
                  border: "none",
                  borderRadius: 8,
                  padding: "5px 10px",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                Test Pop-up
              </button>
            )}
          </div>
        )}

        <div style={{ display: "grid", gap: 9 }}>
          {notifications.map((n) => {
            const isRead = readIds.includes(n.id);
            const c = toneColor(n.tone);
            return (
              <div
                key={n.id}
                onClick={() => onMarkRead(n.id)}
                style={{
                  background: isRead ? "var(--fb-card)" : "var(--fb-card-soft)",
                  border: `1px solid ${isRead ? "var(--fb-border)" : `color-mix(in srgb, ${c} 35%, var(--fb-border))`}`,
                  borderRadius: 14,
                  padding: "12px 13px",
                  display: "flex",
                  gap: 11,
                  alignItems: "flex-start",
                  opacity: isRead ? 0.72 : 1,
                }}
              >
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: `color-mix(in srgb, ${c} 14%, transparent)`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    marginTop: 1,
                  }}
                >
                  <NotifIcon kind={n.icon} color={c} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: "var(--fb-text)" }}>{n.title}</span>
                    {!isRead && (
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: "50%",
                          background: c,
                          flexShrink: 0,
                        }}
                      />
                    )}
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--fb-text-2)", lineHeight: 1.45 }}>{n.body}</div>
                  {n.ctaLabel && n.onAction && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkRead(n.id);
                        n.onAction?.();
                        onClose();
                      }}
                      style={{
                        marginTop: 8,
                        background: c,
                        color: "var(--fb-on-primary)",
                        border: "none",
                        borderRadius: 8,
                        padding: "6px 11px",
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {n.ctaLabel}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
