"use client";

function unixToLocalInputValue(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000);
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function localInputValueToUnix(value: string): number {
  return Math.floor(new Date(value).getTime() / 1000);
}

interface ScheduleInputProps {
  startTime: number;
  cliffTime: number | null;
  endTime: number;
  onStartTimeChange: (value: number) => void;
  onCliffTimeChange: (value: number | null) => void;
  onEndTimeChange: (value: number) => void;
}

export function ScheduleInput({
  startTime,
  cliffTime,
  endTime,
  onStartTimeChange,
  onCliffTimeChange,
  onEndTimeChange,
}: ScheduleInputProps) {
  const hasCliff = cliffTime !== null;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="start-time" className="mb-1.5 block text-sm font-medium text-foreground">
          Start date
        </label>
        <input
          id="start-time"
          type="datetime-local"
          value={unixToLocalInputValue(startTime)}
          onChange={(e) => e.target.value && onStartTimeChange(localInputValueToUnix(e.target.value))}
          className="w-full rounded-xl border border-border bg-surface-raised px-3.5 py-3 text-sm text-foreground outline-none transition focus:border-accent [color-scheme:dark]"
        />
      </div>

      <div>
        <label htmlFor="end-time" className="mb-1.5 block text-sm font-medium text-foreground">
          End date
        </label>
        <input
          id="end-time"
          type="datetime-local"
          value={unixToLocalInputValue(endTime)}
          onChange={(e) => e.target.value && onEndTimeChange(localInputValueToUnix(e.target.value))}
          className="w-full rounded-xl border border-border bg-surface-raised px-3.5 py-3 text-sm text-foreground outline-none transition focus:border-accent [color-scheme:dark]"
        />
      </div>

      <div className="sm:col-span-2">
        <div className="flex items-center justify-between">
          <label htmlFor="cliff-time" className="text-sm font-medium text-foreground">
            Cliff date
          </label>
          <button
            type="button"
            onClick={() => onCliffTimeChange(hasCliff ? null : startTime)}
            className="text-xs font-medium text-accent hover:underline"
          >
            {hasCliff ? "Remove cliff" : "Add cliff"}
          </button>
        </div>
        {hasCliff ? (
          <>
            <input
              id="cliff-time"
              type="datetime-local"
              value={unixToLocalInputValue(cliffTime)}
              onChange={(e) => e.target.value && onCliffTimeChange(localInputValueToUnix(e.target.value))}
              className="mt-1.5 w-full rounded-xl border border-border bg-surface-raised px-3.5 py-3 text-sm text-foreground outline-none transition focus:border-accent [color-scheme:dark]"
            />
            <p className="mt-1.5 text-xs text-muted">No funds can be withdrawn until this date, even though they&apos;re still vesting.</p>
          </>
        ) : (
          <p className="mt-1.5 text-xs text-muted">No cliff — the recipient can withdraw as soon as the stream starts.</p>
        )}
      </div>
    </div>
  );
}
