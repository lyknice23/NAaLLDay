import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "float" | "line" | "out";

/** The calendar bobs for a few seconds, then the line arrives and the scene closes. */
const FULL_TIMING = { line: 2800, out: 5800, done: 6300 } as const;
const REDUCED_TIMING = { line: 300, out: 2400, done: 2700 } as const;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * A one-time welcome scene for the moment a member accepts the terms: a 3D
 * calendar with today's date floats, then "Take it a Day at a Time" sweeps in
 * from the right. The parent owns navigation and runs it from `onDone`.
 */
export function DayAtATimeIntro({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<Phase>("float");
  const [reduced] = useState(prefersReducedMotion);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const finished = useRef(false);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    onDoneRef.current();
  }, []);

  useEffect(() => {
    const timing = reduced ? REDUCED_TIMING : FULL_TIMING;
    const line = window.setTimeout(() => setPhase("line"), timing.line);
    const out = window.setTimeout(() => setPhase("out"), timing.out);
    const done = window.setTimeout(finish, timing.done);
    return () => {
      window.clearTimeout(line);
      window.clearTimeout(out);
      window.clearTimeout(done);
    };
  }, [reduced, finish]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") finish();
    }
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [finish]);

  const today = new Date();
  const day = today.getDate();
  const month = today.toLocaleDateString(undefined, { month: "long" });
  const weekday = today.toLocaleDateString(undefined, { weekday: "long" });
  const year = today.getFullYear();

  return (
    <div
      className="day-intro"
      data-phase={phase}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to ALL DAY NA"
    >
      <div className="day-intro-glow" aria-hidden="true" />
      <button type="button" className="day-intro-skip" onClick={finish}>
        Skip
      </button>

      <div className="day-intro-stage" aria-hidden="true">
        <div className="day-intro-rise">
          <div className="day-intro-calendar">
            <div className="day-intro-page day-intro-page-2" />
            <div className="day-intro-page day-intro-page-1" />
            <div className="day-intro-card">
              <div className="day-intro-head">
                <span className="day-intro-ring" />
                <span className="day-intro-ring" />
                <span className="day-intro-month">
                  {month} {year}
                </span>
              </div>
              <div className="day-intro-body">
                <p className="day-intro-day">{day}</p>
                <p className="day-intro-weekday">{weekday}</p>
                <p className="day-intro-today">Today</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="sr-only">
        Today is {weekday}, {month} {day}, {year}.
      </p>
      <p className={`day-intro-line${phase === "float" ? "" : " is-in"}`}>
        Take it a <span className="day-intro-word">Day</span> at a Time
      </p>
    </div>
  );
}
