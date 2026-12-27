import { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  SkipForward,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/Popover";
import { useAuth } from "../context/AuthContext";
import { useActivity } from "../hooks/useActivity";
import { HF_EASE } from "./ui/MotionPrimitives";

export default function NotificationsPopover({
  triggerClassName = "",
  align = "end",
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("notifications");

  const { data, isLoading } = useActivity({ enabled: Boolean(user) });

  const notifications = Array.isArray(data?.notifications) ? data.notifications : [];
  const activities = Array.isArray(data?.activities) ? data.activities : [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Notifications"
          title="Notifications & Activity"
          className={`hf-control relative min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-ink hover:bg-surface-elevated cursor-pointer ${triggerClassName}`}
        >
          <Bell className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          {notifications.length > 0 && (
            <span
              aria-hidden="true"
              className="absolute top-2 right-2 w-2 h-2 rounded-full bg-accent"
            />
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        align={align}
        className="w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl p-3 space-y-3 bg-surface border border-line text-ink"
      >
        <div
          role="tablist"
          aria-label="Notifications and recent activities"
          className="grid grid-cols-2 rounded-lg p-1 bg-surface-elevated border border-border-subtle"
        >
          {[
            {
              id: "notifications",
              label: `Notifications${notifications.length > 0 ? ` (${notifications.length})` : ""}`,
            },
            { id: "activities", label: "Activities" },
          ].map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`hf-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`hf-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`relative min-h-[32px] py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  selected ? "text-ink" : "text-ink-muted hover:text-ink"
                }`}
              >
                {selected && (
                  <motion.span
                    layoutId="notif-tab-pill"
                    transition={{ duration: 0.18, ease: HF_EASE }}
                    className="absolute inset-0 rounded-md bg-surface border border-line"
                  />
                )}
                <span className="relative z-10 tabular-nums">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === "notifications" ? (
          <div
            role="tabpanel"
            id="hf-panel-notifications"
            aria-labelledby="hf-tab-notifications"
            className="space-y-2 max-h-72 overflow-y-auto text-xs"
          >
            {isLoading ? (
              <p className="py-4 text-center text-ink-muted">Loading notifications…</p>
            ) : notifications.length === 0 ? (
              <p className="py-4 text-center text-ink-muted">
                All caught up. No reminders right now.
              </p>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-surface-elevated border border-border-subtle flex items-start gap-2.5"
                >
                  <span
                    className={`mt-0.5 shrink-0 ${
                      item.type === "comeback" ? "text-warning" : "text-accent-text"
                    }`}
                  >
                    {item.type === "comeback" ? (
                      <AlertTriangle className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <Clock className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-ink truncate">
                      {item.habitName}
                    </div>
                    <div className="text-ink-muted mt-0.5">{item.message}</div>
                    {item.time && (
                      <div className="text-accent-text font-medium mt-0.5 tabular-nums">
                        {item.time}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div
            role="tabpanel"
            id="hf-panel-activities"
            aria-labelledby="hf-tab-activities"
            className="space-y-2 max-h-72 overflow-y-auto text-xs"
          >
            {isLoading ? (
              <p className="py-4 text-center text-ink-muted">Loading activities…</p>
            ) : activities.length === 0 ? (
              <p className="py-4 text-center text-ink-muted">
                No recent check-in activity yet
              </p>
            ) : (
              activities.map((act) => (
                <div
                  key={act.id}
                  className="p-2.5 rounded-xl bg-surface-elevated border border-border-subtle flex items-start gap-2.5"
                >
                  <span
                    className={`mt-0.5 shrink-0 ${
                      act.status === "skipped" ? "text-ink-muted" : "text-success"
                    }`}
                  >
                    {act.status === "skipped" ? (
                      <SkipForward className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink truncate">
                        {act.habitName}
                      </span>
                      <span className="text-xs text-ink-subtle shrink-0 tabular-nums">
                        {act.dateKey}
                      </span>
                    </div>
                    <div className="text-ink-muted mt-0.5">
                      {act.status === "skipped" ? "Skipped" : "Completed"}
                      {act.note ? ` · ${act.note}` : ""}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
