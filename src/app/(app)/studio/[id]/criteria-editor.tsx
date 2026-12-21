"use client";

import { useActionState, useState, startTransition } from "react";
import { saveCriteria } from "@/app/actions/challenges";
import { FormAlert, Input, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/form";

type Row = { key: number; name: string; description: string; max_points: number | "" };

export function CriteriaEditor({
  challengeId,
  initial,
}: {
  challengeId: string;
  initial: { name: string; description: string; max_points: number }[];
}) {
  const [state, action, pending] = useActionState(saveCriteria, initialFormState);
  const [rows, setRows] = useState<Row[]>(() => initial.map((c, i) => ({ ...c, key: i })));
  const total = rows.reduce((s, r) => s + (Number(r.max_points) || 0), 0);

  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <form
      className="space-y-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        const data = new FormData();
        data.set("id", challengeId);
        data.set("criteria", JSON.stringify(rows.map(({ name, description, max_points }) => ({ name, description, max_points: Number(max_points) }))));
        startTransition(() => action(data));
      }}
    >
      <ol className="space-y-3">
        {rows.map((r, i) => (
          <li key={r.key} className="space-y-2 rounded-xl border border-line p-3">
            <div className="flex items-start gap-2">
              <span className="mt-3 w-5 shrink-0 text-sm font-semibold text-muted">{i + 1}.</span>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex gap-2">
                  <div className="min-w-0 flex-1">
                    <Input
                      aria-label={`Criterion ${i + 1} name`}
                      value={r.name}
                      maxLength={80}
                      placeholder="What judges score"
                      onChange={(e) => update(r.key, { name: e.target.value })}
                    />
                  </div>
                  <div className="w-20 shrink-0">
                    <Input
                      aria-label={`Criterion ${i + 1} points`}
                      type="number"
                      min={1}
                      max={100}
                      value={r.max_points}
                      onChange={(e) => update(r.key, { max_points: e.target.value === "" ? "" : Number(e.target.value) })}
                    />
                  </div>
                </div>
                <Input
                  aria-label={`Criterion ${i + 1} description`}
                  value={r.description}
                  maxLength={400}
                  placeholder="What a strong entry looks like (optional)"
                  onChange={(e) => update(r.key, { description: e.target.value })}
                  className="text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                disabled={rows.length <= 1}
                className="mt-2 rounded-full px-2 py-1 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-30"
                aria-label={`Remove criterion ${i + 1}`}
              >
                ✕
              </button>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          disabled={rows.length >= 12}
          onClick={() => setRows((rs) => [...rs, { key: Math.max(-1, ...rs.map((x) => x.key)) + 1, name: "", description: "", max_points: 5 }])}
          className="text-sm font-semibold text-brand disabled:opacity-40"
        >
          + Add criterion
        </button>
        <p className={`text-sm font-semibold ${total === 100 ? "text-brand-strong" : "text-red-700"}`}>
          Total: {total} / 100
        </p>
      </div>
      <FormAlert error={state.error} ok={state.ok} />
      <SubmitButton pending={pending} pendingLabel="Saving…" variant="secondary">Save criteria</SubmitButton>
    </form>
  );
}
