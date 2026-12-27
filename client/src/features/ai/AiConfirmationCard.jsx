import { useState } from "react";
import { useCheckInHabit, useCreateHabit } from "../../hooks/useHabits";
import { formatScheduleLabel } from "../habits/scheduleUtils";

function describeProposal(proposal) {
  const { tool, args = {}, habit } = proposal || {};
  const habitLabel = args.habitName || habit?.name || "this habit";

  if (tool === "completeHabit") {
    return {
      title: `Mark "${habitLabel}" as done`,
      badge: "Complete habit",
      details: [
        args.dateKey ? `Date: ${args.dateKey}` : null,
        args.note ? `Note: ${args.note}` : null,
      ].filter(Boolean),
    };
  }

  if (tool === "skipHabit") {
    return {
      title: `Skip "${habitLabel}"`,
      badge: "Skip habit",
      details: [
        args.dateKey ? `Date: ${args.dateKey}` : null,
        args.note ? `Note: ${args.note}` : null,
      ].filter(Boolean),
    };
  }

  if (tool === "createHabit") {
    return {
      title: `Create habit "${args.name}"`,
      badge: "New habit",
      details: [
        args.schedule ? `Schedule: ${formatScheduleLabel(args.schedule)}` : null,
        args.minVersion ? `2-min version: ${args.minVersion}` : null,
        args.category ? `Category: ${args.category}` : null,
      ].filter(Boolean),
    };
  }

  return {
    title: "Proposed action",
    badge: "Action",
    details: [],
  };
}

export default function AiConfirmationCard({ proposal, onConfirmed, onCancel }) {
  const [errorMessage, setErrorMessage] = useState("");
  const checkInHabit = useCheckInHabit();
  const createHabit = useCreateHabit();

  if (!proposal || !proposal.tool) {
    return null;
  }

  const { tool, args = {} } = proposal;
  const isSupportedTool =
    tool === "completeHabit" || tool === "skipHabit" || tool === "createHabit";

  if (!isSupportedTool) {
    return null;
  }

  const summary = describeProposal(proposal);
  const isPending = checkInHabit.isPending || createHabit.isPending;

  async function handleConfirm() {
    setErrorMessage("");
    try {
      if (tool === "completeHabit") {
        await checkInHabit.mutateAsync({
          habitId: args.habitId,
          dateKey: args.dateKey,
          completed: true,
          status: "done",
          note: args.note,
        });
      } else if (tool === "skipHabit") {
        await checkInHabit.mutateAsync({
          habitId: args.habitId,
          dateKey: args.dateKey,
          completed: true,
          status: "skipped",
          note: args.note,
        });
      } else if (tool === "createHabit") {
        await createHabit.mutateAsync({
          name: args.name,
          schedule: args.schedule,
          minVersion: args.minVersion,
          category: args.category,
        });
      }
      onConfirmed?.(proposal);
    } catch (error) {
      setErrorMessage(error?.message || "Could not apply this action.");
    }
  }

  return (
    <div
      role="region"
      aria-label="Confirm AI action"
      className="rounded-2xl border border-accent-line bg-accent-soft p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center rounded-full border border-accent-line bg-surface px-2.5 py-0.5 text-xs font-semibold text-accent-text">
          {summary.badge}
        </span>
        <span className="text-xs text-ink-muted">Requires confirmation</span>
      </div>

      <p className="mt-2 text-sm font-semibold text-ink">{summary.title}</p>

      {summary.details.length > 0 && (
        <ul className="mt-1.5 space-y-0.5 text-xs text-ink-muted">
          {summary.details.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}

      {errorMessage && (
        <p role="alert" className="mt-2 text-xs font-medium text-danger">
          {errorMessage}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={isPending}
          className="hf-control inline-flex min-h-[40px] items-center justify-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
        >
          {isPending ? "Applying…" : "Confirm"}
        </button>
        <button
          type="button"
          onClick={() => onCancel?.()}
          disabled={isPending}
          className="hf-control inline-flex min-h-[40px] items-center justify-center rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted disabled:opacity-50 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
