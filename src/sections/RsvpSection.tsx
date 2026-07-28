import { useState } from "preact/hooks";
import {
  buttonClass,
  copyClass,
  headingClass,
  SectionFrame,
} from "../components/slide/SectionFrame";
import { submitRsvp, type RsvpPayload } from "../services/rsvpClient";
import type { SlideMeta } from "../types/wedding";

const alcoholOptions = ["Шампанское", "Вино", "Водка", "Ликер", "Коньяк", "Виски"];
const RSVP_STORAGE_KEY = "wedding-rsvp-draft-v1";

interface RsvpDraft {
  guestId?: number;
  name: string;
  ceremony: string;
  photoSession: string;
  drinksAlcohol: string;
  alcohol: string[];
  alcoholOther: string;
  comment: string;
}

const emptyDraft: RsvpDraft = {
  name: "",
  ceremony: "",
  photoSession: "",
  drinksAlcohol: "",
  alcohol: [],
  alcoholOther: "",
  comment: "",
};

function readDraft(): RsvpDraft {
  if (typeof window === "undefined") return emptyDraft;
  try {
    const raw = window.localStorage.getItem(RSVP_STORAGE_KEY);
    if (!raw) return emptyDraft;
    const parsed = JSON.parse(raw) as Partial<RsvpDraft>;
    return {
      guestId: typeof parsed.guestId === "number" ? parsed.guestId : undefined,
      name: typeof parsed.name === "string" ? parsed.name : "",
      ceremony: typeof parsed.ceremony === "string" ? parsed.ceremony : "",
      photoSession: typeof parsed.photoSession === "string" ? parsed.photoSession : "",
      drinksAlcohol: typeof parsed.drinksAlcohol === "string" ? parsed.drinksAlcohol : "",
      alcohol: Array.isArray(parsed.alcohol)
        ? parsed.alcohol.filter((value): value is string => typeof value === "string")
        : [],
      alcoholOther: typeof parsed.alcoholOther === "string" ? parsed.alcoholOther : "",
      comment: typeof parsed.comment === "string" ? parsed.comment : "",
    };
  } catch {
    return emptyDraft;
  }
}

function writeDraft(draft: RsvpDraft) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(RSVP_STORAGE_KEY, JSON.stringify(draft));
}

function draftFromForm(form: HTMLFormElement, guestId?: number): RsvpDraft {
  const data = new FormData(form);
  return {
    guestId,
    name: String(data.get("name") ?? ""),
    ceremony: String(data.get("ceremony") ?? ""),
    photoSession: String(data.get("photoSession") ?? ""),
    drinksAlcohol: String(data.get("drinksAlcohol") ?? ""),
    alcohol: data.getAll("alcohol").map(String),
    alcoholOther: String(data.get("alcoholOther") ?? ""),
    comment: String(data.get("comment") ?? ""),
  };
}

export function RsvpSection({ slide }: { slide: SlideMeta }) {
  const [draft, setDraft] = useState<RsvpDraft>(() => readDraft());
  const [drinksAlcohol, setDrinksAlcohol] = useState(draft.drinksAlcohol);
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<"idle" | "success" | "error">("idle");

  const syncDraft = (form: HTMLFormElement, guestId = draft.guestId) => {
    const nextDraft = draftFromForm(form, guestId);
    setDraft(nextDraft);
    writeDraft(nextDraft);
  };

  const handleSubmit = async (event: SubmitEvent) => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    if (!form.reportValidity()) return;

    syncDraft(form);
    const data = new FormData(form);
    const payload: RsvpPayload = {
      guestId: draft.guestId,
      name: String(data.get("name") ?? ""),
      attendance: "yes",
      ceremony: String(data.get("ceremony") ?? ""),
      photoSession: String(data.get("photoSession") ?? ""),
      drinksAlcohol: String(data.get("drinksAlcohol") ?? ""),
      alcohol: data.getAll("alcohol").map(String),
      alcoholOther: String(data.get("alcoholOther") ?? ""),
      comment: String(data.get("comment") ?? ""),
      website: String(data.get("website") ?? ""),
    };

    setSubmitting(true);
    setSubmitStatus("idle");
    try {
      const result = await submitRsvp(payload);
      const guestId = result.guestId ?? draft.guestId;
      syncDraft(form, guestId);
      setSubmitStatus("success");
    } catch {
      // Черновик уже сохраняется в localStorage на каждом изменении формы.
      setSubmitStatus("error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SectionFrame slide={slide} compact>
      <h2 id="slide-title-rsvp" class={headingClass}>
        Пожелания
      </h2>
      <p class={copyClass}>Пожалуйста, ответьте до 10 августа 2026 года.</p>

      <div class="reveal-item mt-3 w-[calc(100vw-(var(--page-gutter)*2))] max-w-[56rem] rounded-[1.75rem] bg-white/72 px-5 py-4 text-left shadow-soft md:w-full md:px-6">
        <p class="m-0 text-[clamp(1rem,1.7vw,1.16rem)] leading-relaxed text-ink-soft">
          Здесь можно сразу отметить регистрацию, фотосессию, напитки и оставить свои пожелания для
          нашего праздника.
        </p>
      </div>

      <form
        class="reveal-item swiper-no-swiping mt-3 grid w-[calc(100vw-(var(--page-gutter)*2))] max-w-[56rem] grid-cols-1 gap-x-5 gap-y-3 rounded-[1.75rem] bg-white/90 px-5 py-5 text-left shadow-soft md:w-full md:grid-cols-2 md:px-6 md:py-6 [&_.form-field]:m-0 [&_.form-field]:grid [&_.form-field]:min-w-0 [&_.form-field]:content-start [&_.form-field]:gap-2 [&_.form-field]:border-0 [&_.form-field]:p-0 [&_.form-field>label]:font-bold [&_.form-field>legend]:font-bold [&_.form-field--wide]:md:col-span-2 [&_.choice-row]:flex [&_.choice-row]:flex-wrap [&_.choice-row]:gap-x-4 [&_.choice-row]:gap-y-1.5 [&_.choice-row_label]:inline-flex [&_.choice-row_label]:min-h-11 [&_.choice-row_label]:cursor-pointer [&_.choice-row_label]:items-center [&_.choice-row_label]:gap-2 [&_.choice-row_label]:font-normal [&_.checkbox-grid]:grid [&_.checkbox-grid]:grid-cols-2 [&_.checkbox-grid]:gap-x-3 [&_.checkbox-grid]:gap-y-2 [&_.checkbox-grid_label]:inline-flex [&_.checkbox-grid_label]:min-h-11 [&_.checkbox-grid_label]:cursor-pointer [&_.checkbox-grid_label]:items-center [&_.checkbox-grid_label]:gap-2 [&_.checkbox-grid_label]:font-normal [&_input[type=radio]]:size-5 [&_input[type=radio]]:accent-gold-deep [&_input[type=checkbox]]:size-5 [&_input[type=checkbox]]:accent-gold-deep [&_input:not([type=radio]):not([type=checkbox])]:min-h-11 [&_input:not([type=radio]):not([type=checkbox])]:w-full [&_input:not([type=radio]):not([type=checkbox])]:rounded-lg [&_input:not([type=radio]):not([type=checkbox])]:border [&_input:not([type=radio]):not([type=checkbox])]:border-ink/30 [&_input:not([type=radio]):not([type=checkbox])]:bg-white/85 [&_input:not([type=radio]):not([type=checkbox])]:px-3 [&_input:not([type=radio]):not([type=checkbox])]:py-2 [&_textarea]:w-full [&_textarea]:resize-y [&_textarea]:rounded-lg [&_textarea]:border [&_textarea]:border-ink/30 [&_textarea]:bg-white/85 [&_textarea]:px-3 [&_textarea]:py-2"
        onSubmit={handleSubmit}
        onInput={(event) => {
          syncDraft(event.currentTarget as HTMLFormElement);
          setSubmitStatus("idle");
        }}
        onChange={(event) => {
          syncDraft(event.currentTarget as HTMLFormElement);
          setSubmitStatus("idle");
        }}
      >
        <div class="form-field form-field--wide">
          <label for="rsvp-name">Ваши имя и фамилия *</label>
          <input
            id="rsvp-name"
            name="name"
            autocomplete="name"
            required
            defaultValue={draft.name}
          />
        </div>

        <fieldset class="form-field">
          <legend>Придете ли вы на регистрацию *</legend>
          <div class="choice-row">
            <label>
              <input
                type="radio"
                name="ceremony"
                value="yes"
                required
                defaultChecked={draft.ceremony === "yes"}
              />{" "}
              Да
            </label>
            <label>
              <input
                type="radio"
                name="ceremony"
                value="no"
                defaultChecked={draft.ceremony === "no"}
              />{" "}
              Нет
            </label>
          </div>
        </fieldset>
        <fieldset class="form-field">
          <legend>Желаете быть на фотосессии? *</legend>
          <div class="choice-row">
            <label>
              <input
                type="radio"
                name="photoSession"
                value="yes"
                required
                defaultChecked={draft.photoSession === "yes"}
              />{" "}
              Да
            </label>
            <label>
              <input
                type="radio"
                name="photoSession"
                value="no"
                defaultChecked={draft.photoSession === "no"}
              />{" "}
              Нет
            </label>
          </div>
        </fieldset>
        <fieldset class="form-field form-field--wide">
          <legend>Будете ли пить алкогольные напитки? *</legend>
          <div class="choice-row">
            <label>
              <input
                type="radio"
                name="drinksAlcohol"
                value="yes"
                required
                defaultChecked={draft.drinksAlcohol === "yes"}
                onChange={() => setDrinksAlcohol("yes")}
              />{" "}
              Да
            </label>
            <label>
              <input
                type="radio"
                name="drinksAlcohol"
                value="no"
                defaultChecked={draft.drinksAlcohol === "no"}
                onChange={() => setDrinksAlcohol("no")}
              />{" "}
              Нет
            </label>
          </div>
        </fieldset>
        {drinksAlcohol === "yes" ? (
          <fieldset class="form-field form-field--wide alcohol-field">
            <legend>Какой желаете алкоголь? Можно выбрать несколько вариантов</legend>
            <div class="checkbox-grid">
              {alcoholOptions.map((option) => (
                <label key={option}>
                  <input
                    type="checkbox"
                    name="alcohol"
                    value={option}
                    defaultChecked={draft.alcohol.includes(option)}
                  />{" "}
                  {option}
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
        {drinksAlcohol === "yes" ? (
          <div class="form-field form-field--wide">
            <label for="alcohol-other">Если хотите, укажите свой вариант</label>
            <input
              id="alcohol-other"
              name="alcoholOther"
              placeholder="Например, игристое брют или безалкогольный вариант"
              defaultValue={draft.alcoholOther}
            />
          </div>
        ) : null}
        <div class="form-field form-field--wide">
          <label for="comment">Ваши пожелания или комментарий</label>
          <textarea
            id="comment"
            name="comment"
            rows={2}
            placeholder="Можно написать пожелания, предпочтения или важную для нас информацию"
            defaultValue={draft.comment}
          />
        </div>

        <div class="form-field form-field--wide form-actions">
          <input
            class="pointer-events-none absolute size-px opacity-0"
            name="website"
            tabindex={-1}
            autocomplete="off"
            aria-hidden="true"
          />
          <button type="submit" class={buttonClass} disabled={submitting}>
            {submitting
              ? "Отправляем…"
              : submitStatus === "success"
                ? "Отправлено ✓"
                : "Подтвердить"}
          </button>
          {submitStatus !== "idle" ? (
            <p
              class={`m-0 rounded-xl px-4 py-3 text-center text-base font-semibold ${
                submitStatus === "success"
                  ? "bg-[#edf3e8] text-[#4d6641]"
                  : "bg-[#f8e8e3] text-[#8c3f35]"
              }`}
              role="status"
              aria-live="polite"
            >
              {submitStatus === "success"
                ? "Готово! Ваши пожелания отправлены."
                : "Не удалось отправить пожелания. Попробуйте ещё раз."}
            </p>
          ) : null}
        </div>
      </form>
    </SectionFrame>
  );
}
