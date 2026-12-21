"use client";

import { useActionState, useState, useTransition } from "react";
import { declareConflict, declareNoConflict, saveScores, type ScoreDraft } from "@/app/actions/judging";
import { Field, FormAlert, Select, SubmitButton, Textarea } from "@/components/form";
import { initialFormState, type FormState } from "@/lib/form";

export function ConflictForm({ assignmentId }: { assignmentId: string }) {
  const [noState, noAction, noPending] = useActionState(declareNoConflict, initialFormState);
  const [yesState, yesAction, yesPending] = useActionState(declareConflict, initialFormState);
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Do you know anyone in this entry personally, teach or supervise them, work with them, or have any other reason
        you couldn&apos;t judge them fairly?
      </p>
      <FormAlert error={noState.error || yesState.error} ok={yesState.ok} />
      {!open ? (
        <div className="flex flex-wrap gap-3">
          <form action={noAction}>
            <input type="hidden" name="assignment_id" value={assignmentId} />
            <SubmitButton pending={noPending} pendingLabel="Saving…">
              No conflict, show the entry
            </SubmitButton>
          </form>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-12 items-center rounded-full border border-line bg-surface px-6 text-sm font-semibold hover:border-brand hover:text-brand"
          >
            I have a conflict
          </button>
        </div>
      ) : (
        <form action={yesAction} className="space-y-3">
          <input type="hidden" name="assignment_id" value={assignmentId} />
          <Field label="What is the conflict?" htmlFor="reason" hint="Only the organisers see this.">
            <Textarea id="reason" name="reason" rows={2} minLength={5} maxLength={500} required placeholder="e.g. I teach one of the team members" />
          </Field>
          <div className="flex flex-wrap gap-3">
            <SubmitButton pending={yesPending} pendingLabel="Saving…">
              Declare conflict
            </SubmitButton>
            <button type="button" onClick={() => setOpen(false)} className="min-h-12 px-4 text-sm font-semibold text-muted">
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

type Criterion = { id: number; name: string; description: string; max_points: number };

const flagOptions = [
  { value: "", label: "No concerns" },
  { value: "plagiarism", label: "Looks copied from someone else" },
  { value: "misrepresentation", label: "Claims don't match the evidence" },
  { value: "safety", label: "Safety or wellbeing concern" },
  { value: "other", label: "Something else" },
];

export function ScoreForm({
  assignmentId,
  criteria,
  initial,
  finished,
  locked,
}: {
  assignmentId: string;
  criteria: Criterion[];
  initial: ScoreDraft;
  finished: boolean;
  locked: boolean;
}) {
  const [points, setPoints] = useState<Record<number, string>>(() =>
    Object.fromEntries(initial.scores.map((s) => [s.criterion_id, s.points])),
  );
  const [feedback, setFeedback] = useState(initial.feedback);
  const [flag, setFlag] = useState(initial.flag);
  const [flagNote, setFlagNote] = useState(initial.flagNote);
  const [state, setState] = useState<FormState>({});
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<"save" | "finish" | null>(null);

  const maxTotal = criteria.reduce((n, k) => n + k.max_points, 0);
  const total = criteria.reduce((n, k) => n + (Number(points[k.id]) || 0), 0);
  const left = criteria.filter((k) => (points[k.id] ?? "") === "").length;

  const run = (finish: boolean) => {
    const draft: ScoreDraft = {
      scores: criteria.map((k) => ({ criterion_id: k.id, points: points[k.id] ?? "" })),
      feedback,
      flag,
      flagNote,
    };
    setBusy(finish ? "finish" : "save");
    start(async () => {
      const res = await saveScores(assignmentId, draft, finish);
      setState(res);
      setBusy(null);
    });
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(true);
      }}
    >
      <fieldset disabled={locked} className="space-y-5">
        <ul className="space-y-4">
          {criteria.map((k) => {
            const v = points[k.id] ?? "";
            const over = v !== "" && Number(v) > k.max_points;
            return (
              <li key={k.id} className="space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <label htmlFor={`c-${k.id}`} className="text-sm font-semibold">
                    {k.name}
                    {k.description ? <span className="block text-xs font-normal text-muted">{k.description}</span> : null}
                  </label>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <input
                      id={`c-${k.id}`}
                      inputMode="numeric"
                      type="number"
                      min={0}
                      max={k.max_points}
                      step={1}
                      value={v}
                      aria-invalid={over || undefined}
                      onChange={(e) => setPoints((p) => ({ ...p, [k.id]: e.target.value.replace(/[^\d]/g, "").slice(0, 3) }))}
                      className="h-12 w-20 rounded-xl border border-line bg-surface px-3 text-right text-base font-semibold focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 aria-[invalid=true]:border-red-600"
                    />
                    <span className="w-10 text-sm text-muted">/ {k.max_points}</span>
                  </span>
                </div>
                {over ? <p className="text-xs text-red-700">The most is {k.max_points} points.</p> : null}
              </li>
            );
          })}
        </ul>
        <p className="flex justify-between border-t border-line pt-3 font-display text-lg font-bold">
          <span>Total</span>
          <span>
            {total} <span className="text-sm font-normal text-muted">/ {maxTotal}</span>
          </span>
        </p>

        <Field
          label="Feedback for the participant"
          htmlFor="feedback"
          hint={`They will read this after results are released, without your name. Say what worked and one or two things to improve. ${feedback.trim().length}/4000, at least 30 to finish.`}
        >
          <Textarea id="feedback" rows={5} maxLength={4000} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
        </Field>

        <Field label="Anything the league team should check?" htmlFor="flag" hint="Only the organisers see this. It doesn't change the score.">
          <Select id="flag" value={flag} onChange={(e) => setFlag(e.target.value)}>
            {flagOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        {flag ? (
          <Field label="Explain the concern" htmlFor="flag_note" hint="10 to 1,000 characters.">
            <Textarea id="flag_note" rows={3} maxLength={1000} value={flagNote} onChange={(e) => setFlagNote(e.target.value)} />
          </Field>
        ) : null}
      </fieldset>

      {!locked && (
        <div className="sticky bottom-16 z-10 -mx-5 space-y-2 border-t border-line bg-surface/95 px-5 py-3 backdrop-blur md:bottom-0">
          <FormAlert error={state.error} ok={state.ok} />
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton pending={pending} pendingLabel={busy === "finish" ? "Finishing…" : "Please wait…"}>
              {finished ? "Update scores" : "Finish scoring"}
            </SubmitButton>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(false)}
              className="inline-flex min-h-12 items-center rounded-full border border-line bg-surface px-6 text-sm font-semibold hover:border-brand hover:text-brand disabled:opacity-60"
            >
              {busy === "save" ? "Saving…" : finished ? "Back to draft" : "Save draft"}
            </button>
            <span className="text-xs text-muted">{left ? `${left} criteri${left === 1 ? "on" : "a"} left` : "All scored"}</span>
          </div>
        </div>
      )}
    </form>
  );
}
