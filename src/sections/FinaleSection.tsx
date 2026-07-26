import {
  eyebrowClass,
  Ornament,
  SectionFrame,
} from "../components/slide/SectionFrame";
import type { SlideMeta } from "../types/wedding";

export function FinaleSection({ slide }: { slide: SlideMeta; onRestart: () => void }) {
  return (
    <SectionFrame slide={slide}>
      <p class={eyebrowClass}>С любовью</p>
      <h2
        id="slide-title-finale"
        class="reveal-item m-0 max-w-[18ch] font-script text-[clamp(3.5rem,10vw,7rem)] leading-none font-normal text-balance text-white [text-shadow:0_4px_24px_rgb(0_0_0/0.42)]"
      >
        До встречи
        <br />
        15 августа!
      </h2>
      <Ornament />
    </SectionFrame>
  );
}
