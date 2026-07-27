import { useEffect, useState } from "preact/hooks";
import { headingClass, SectionFrame } from "../components/slide/SectionFrame";
import { ScheduleIcon } from "../components/schedule/ScheduleIcon";
import { schedule } from "../data/schedule";
import { weddingApi } from "../services/weddingApi";
import type { SlideMeta } from "../types/wedding";

export function ScheduleSection({ slide }: { slide: SlideMeta }) {
  const [events, setEvents] = useState(schedule);

  useEffect(() => {
    weddingApi
      .schedule()
      .then((result) => setEvents(result.schedule))
      .catch(() => undefined);
  }, []);

  return (
    <SectionFrame slide={slide} compact>
      <h2 id="slide-title-schedule" class={headingClass}>
        Наш день
      </h2>
      <ol class="reveal-item mx-auto mt-5 grid w-full max-w-[44rem] list-none gap-0 p-0 text-left">
        {events.map((event) => (
          <li
            class="relative grid min-h-24 grid-cols-[3.5rem_6.5rem_1fr] items-center gap-4 not-last:after:absolute not-last:after:top-[calc(50%+1.75rem)] not-last:after:bottom-[calc(-50%+1.75rem)] not-last:after:left-[1.75rem] not-last:after:w-px not-last:after:bg-gold-deep/40 not-last:after:content-[''] sm:grid-cols-[3.75rem_7.25rem_1fr] sm:gap-5 sm:not-last:after:left-[1.875rem]"
            key={event.id}
          >
            <span
              class="grid size-14 place-items-center rounded-full bg-white/75 text-gold-deep shadow-soft sm:size-15"
              aria-hidden="true"
            >
              <ScheduleIcon eventId={event.id} class="size-9 sm:size-10" />
            </span>
            <time
              class="text-[clamp(1.7rem,2.25vw,2.15rem)] leading-[1.1] font-semibold text-gold-deep tabular-nums"
              dateTime={`2026-08-15T${event.time}:00+05:00`}
            >
              {event.time}
            </time>
            <span class="grid gap-1">
              <span class="text-[clamp(1.7rem,2.5vw,2.35rem)] leading-[1.1]">{event.title}</span>
              {event.detail ? (
                <span class="text-[clamp(1.05rem,1.45vw,1.35rem)] leading-snug text-ink-soft">{event.detail}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ol>
    </SectionFrame>
  );
}
