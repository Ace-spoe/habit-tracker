import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBell,
  faCircleCheck,
  faClock,
  faForwardStep,
  faTriangleExclamation,
} from "@fortawesome/free-solid-svg-icons";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/Popover";
import { useAuth } from "../context/AuthContext";
import { useActivity } from "../hooks/useActivity";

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
          className={`hf-btn-lively relative min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl hf-nested-card text-ink-muted hover:text-ink cursor-pointer ${triggerClassName}`}
        >
          <FontAwesomeIcon icon={faBell} className="w-4 h-4" aria-hidden="true" />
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
        className="w-80 max-w-[calc(100vw-1.5rem)] rounded-3xl p-4 space-y-3 hf-glass-strong text-ink"
      >
        <div
          role="tablist"
          aria-label="Notifications and recent activities"
          className="grid grid-cols-2 rounded-xl p-1 hf-nested-card"
        >
          <button
            type="button"
            role="tab"
            id="hf-tab-notifications"
            aria-selected={activeTab === "notifications"}
            aria-controls="hf-panel-notifications"
            onClick={() => setActiveTab("notifications")}
            className={`min-h-[36px] py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              activeTab === "notifications"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Notifications
            {notifications.length > 0 ? ` (${notifications.length})` : ""}
          </button>
          <button
            type="button"
            role="tab"
            id="hf-tab-activities"
            aria-selected={activeTab === "activities"}
            aria-controls="hf-panel-activities"
            onClick={() => setActiveTab("activities")}
            className={`min-h-[36px] py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              activeTab === "activities"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Activities
          </button>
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
                All caught up! No reminders or comeback alerts right now.
              </p>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl hf-nested-card flex items-start gap-2.5"
                >
                  <span
                    className={`mt-0.5 shrink-0 ${
                      item.type === "comeback" ? "text-warning" : "text-accent-text"
                    }`}
                  >
                    <FontAwesomeIcon
                      icon={item.type === "comeback" ? faTriangleExclamation : faClock}
                      className="w-3.5 h-3.5"
                      aria-hidden="true"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-ink truncate">
                      {item.habitName}
                    </div>
                    <div className="text-ink-muted mt-0.5">{item.message}</div>
                    {item.time && (
                      <div className="text-accent-text font-medium mt-0.5">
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
                No recent check-in activity yet.
              </p>
            ) : (
              activities.map((act) => (
                <div
                  key={act.id}
                  className="p-2.5 rounded-xl hf-nested-card flex items-start gap-2.5"
                >
                  <span
                    className={`mt-0.5 shrink-0 ${
                      act.status === "skipped" ? "text-ink-muted" : "text-success"
                    }`}
                  >
                    <FontAwesomeIcon
                      icon={act.status === "skipped" ? faForwardStep : faCircleCheck}
                      className="w-3.5 h-3.5"
                      aria-hidden="true"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink truncate">
                        {act.habitName}
                      </span>
                      <span className="text-[11px] text-ink-muted shrink-0">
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
