import { createPortal } from "preact/compat";
import { useEffect, useState } from "preact/hooks";
import { SeatingCanvas } from "../components/seating/SeatingCanvas";
import { buttonClass } from "../components/slide/SectionFrame";
import {
  weddingApi,
  type AdminGuest,
  type GuestTag,
  type RsvpResponse,
} from "../services/weddingApi";
import type { ScheduleEvent } from "../types/wedding";

const eyebrowClass = "text-base font-semibold uppercase tracking-[0.18em] text-gold-deep/90";
const pageTitleClass =
  "text-balance font-script text-[3.7rem] leading-[0.92] font-normal sm:text-[4.5rem]";
const sectionTitleClass = "text-[2.45rem] leading-[1.02] font-semibold text-ink text-balance";
const sectionTextClass = "text-base leading-relaxed text-ink-soft text-pretty";
const labelClass = "text-base font-semibold text-ink";
const fieldClass =
  "min-h-12 rounded-xl border border-ink/16 bg-white px-3 text-base font-normal shadow-[0_1px_2px_rgb(67_58_51/0.04)]";
const badgeClass =
  "rounded-full bg-paper-deep px-3 py-1.5 text-base font-semibold tabular-nums text-ink-soft";
const alcoholOptions = ["Шампанское", "Вино", "Водка", "Ликер", "Коньяк", "Виски"];

function findFirstFreeSeat(guests: readonly AdminGuest[], table: number, excludeGuestId?: number) {
  for (let seat = 1; seat <= 6; seat += 1) {
    const occupied = guests.some(
      (guest) =>
        guest.id !== excludeGuestId && guest.tableNumber === table && guest.seatNumber === seat,
    );
    if (!occupied) return seat;
  }
  return null;
}

function displaySeatNumber(table: number, seat: number) {
  return (table - 1) * 6 + seat;
}

function isSeatOccupied(
  guests: readonly AdminGuest[],
  table: number,
  seat: number,
  excludeGuestId?: number,
) {
  return guests.some(
    (guest) =>
      guest.id !== excludeGuestId && guest.tableNumber === table && guest.seatNumber === seat,
  );
}

function hasGuestWishes(guest: RsvpResponse) {
  return Boolean(
    guest.ceremony ||
    guest.photoSession ||
    guest.drinksAlcohol ||
    guest.alcohol.length ||
    guest.alcoholOther.trim() ||
    guest.comment.trim(),
  );
}

function formatYesNo(value: string) {
  if (value === "yes") return "Да";
  if (value === "no") return "Нет";
  return "—";
}

function formatAlcohol(guest: Pick<RsvpResponse, "drinksAlcohol" | "alcohol" | "alcoholOther">) {
  if (guest.drinksAlcohol === "no") return "Нет";
  if (guest.drinksAlcohol !== "yes") return "—";
  const parts = [...guest.alcohol];
  if (guest.alcoholOther.trim()) parts.push(guest.alcoholOther.trim());
  return parts.join(", ") || "Да";
}

export function AdminApp() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [activeTab, setActiveTab] = useState<"guests" | "page">("guests");
  const [guests, setGuests] = useState<AdminGuest[]>([]);
  const [tags, setTags] = useState<GuestTag[]>([]);
  const [responses, setResponses] = useState<RsvpResponse[]>([]);
  const [schedule, setSchedule] = useState<ScheduleEvent[]>([]);
  const [selectedGuest, setSelectedGuest] = useState<number | null>(null);
  const [status, setStatus] = useState("");

  const loadGuests = async () => {
    const result = await weddingApi.guests();
    setGuests(result.guests);
  };
  const loadResponses = async () => {
    const result = await weddingApi.responses();
    setResponses(result.responses);
  };
  const loadSchedule = async () => {
    const result = await weddingApi.adminSchedule();
    setSchedule(result.schedule);
  };
  const loadTags = async () => {
    const result = await weddingApi.tags();
    setTags(result.tags);
  };

  useEffect(() => {
    weddingApi
      .session()
      .then(async ({ authenticated: active }) => {
        setAuthenticated(active);
        if (active) await Promise.all([loadGuests(), loadResponses(), loadSchedule(), loadTags()]);
      })
      .catch(() => setAuthenticated(false));
  }, []);

  if (authenticated === null)
    return (
      <AdminShell>
        <p>Проверяем сессию…</p>
      </AdminShell>
    );
  if (!authenticated)
    return (
      <Login
        onSuccess={async () => {
          setAuthenticated(true);
          await Promise.all([loadGuests(), loadResponses(), loadSchedule(), loadTags()]);
        }}
      />
    );

  return (
    <AdminShell>
      <header class="flex flex-wrap items-start justify-between gap-3 rounded-[1.75rem] bg-white/70 px-4 py-4 shadow-soft sm:px-5">
        <div class="min-w-0">
          <p class={`m-0 ${eyebrowClass}`}>Админка</p>
          <h1 class={`m-0 mt-1 max-w-[16ch] ${pageTitleClass}`}>
            {activeTab === "guests" ? "Рассадка гостей" : "Редактирование страницы"}
          </h1>
        </div>
        <div class="flex gap-2">
          <button
            class="min-h-12 rounded-xl bg-ink px-4 text-base font-semibold text-white shadow-[0_8px_20px_rgb(67_58_51/0.16)] transition-transform active:scale-[0.96]"
            onClick={async () => {
              await weddingApi.logout();
              setAuthenticated(false);
            }}
          >
            Выйти
          </button>
        </div>
      </header>

      <nav
        class="mt-4 flex w-fit gap-1 rounded-2xl bg-white/72 p-1.5 shadow-soft"
        aria-label="Разделы админки"
      >
        {[
          { id: "guests" as const, label: "Гости" },
          { id: "page" as const, label: "Страница" },
        ].map((tab) => (
          <button
            type="button"
            class={`min-h-11 rounded-xl px-4 text-base font-semibold transition-[transform,background-color,color,box-shadow] active:scale-[0.96] ${
              activeTab === tab.id
                ? "bg-gold-deep text-white shadow-[0_8px_18px_rgb(156_108_38/0.2)]"
                : "text-ink hover:bg-paper"
            }`}
            aria-current={activeTab === tab.id ? "page" : undefined}
            onClick={() => {
              setActiveTab(tab.id);
              setStatus("");
            }}
            key={tab.id}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === "guests" ? (
        <>
          <div class="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(21.5rem,0.65fr)] xl:items-start">
            <section class="rounded-[1.75rem] bg-white/72 p-3 shadow-soft sm:p-4">
              <SeatingCanvas
                admin
                guests={guests.map((guest) => ({
                  id: guest.id,
                  name: guest.publicName,
                  tag: guest.tag,
                  tableNumber: guest.tableNumber,
                  seatNumber: guest.seatNumber,
                }))}
              />
              <div
                class="mt-3 flex min-h-12 items-center justify-center rounded-2xl bg-paper/95 px-4 text-center text-base text-ink-soft shadow-[inset_0_0_0_1px_rgb(67_58_51/0.06)]"
                role="status"
              >
                <p class="m-0 text-pretty leading-relaxed">
                  {status || "Наведите на стол, чтобы посмотреть, кто за ним сидит."}
                </p>
              </div>
            </section>

            <GuestPanel
              guests={guests}
              tags={tags}
              selectedGuest={selectedGuest}
              onSelect={setSelectedGuest}
              onChanged={loadGuests}
              onTagsChanged={async () => {
                await Promise.all([loadTags(), loadGuests()]);
              }}
              onStatus={setStatus}
            />
          </div>

          <WishesTable responses={responses} onChanged={loadResponses} onStatus={setStatus} />
        </>
      ) : (
        <ScheduleEditor
          initialSchedule={schedule}
          onSaved={(value) => {
            setSchedule(value);
            setStatus("Расписание сохранено и опубликовано.");
          }}
          status={status}
        />
      )}
    </AdminShell>
  );
}

function ScheduleEditor({
  initialSchedule,
  onSaved,
  status,
}: {
  initialSchedule: ScheduleEvent[];
  onSaved: (schedule: ScheduleEvent[]) => void;
  status: string;
}) {
  const [items, setItems] = useState<ScheduleEvent[]>(initialSchedule);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setItems(initialSchedule);
  }, [initialSchedule]);

  const updateItem = (id: string, update: Partial<Pick<ScheduleEvent, "time" | "title">>) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...update } : item)));
    setMessage("");
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    setItems((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setMessage("");
  };

  return (
    <section class="mt-4 max-w-4xl rounded-[1.75rem] bg-white/82 p-4 shadow-soft sm:p-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div class="min-w-0">
          <h2 class={`m-0 ${sectionTitleClass}`}>Расписание</h2>
          <p class={`mt-1 mb-0 ${sectionTextClass}`}>
            Меняйте время и название, добавляйте пункты и настраивайте порядок.
          </p>
        </div>
        <span class={badgeClass}>{items.length}</span>
      </div>

      <form
        class="mt-4 grid gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!items.length) {
            setMessage("Добавьте хотя бы один пункт.");
            return;
          }
          setSaving(true);
          setMessage("");
          try {
            const result = await weddingApi.saveSchedule(
              items.map((item) => ({ ...item, title: item.title.trim() })),
            );
            setItems(result.schedule);
            onSaved(result.schedule);
          } catch (error) {
            setMessage(error instanceof Error ? error.message : "Не удалось сохранить расписание.");
          } finally {
            setSaving(false);
          }
        }}
      >
        <ol class="m-0 grid list-none gap-2.5 p-0">
          {items.map((item, index) => (
            <li
              class="grid gap-2 rounded-2xl bg-paper p-3 shadow-[inset_0_0_0_1px_rgb(67_58_51/0.05)] sm:grid-cols-[7.5rem_minmax(0,1fr)_auto] sm:items-end"
              key={item.id}
            >
              <label class={`grid gap-1 ${labelClass}`}>
                Время
                <input
                  class={`${fieldClass} w-full tabular-nums`}
                  type="time"
                  name={`time-${item.id}`}
                  value={item.time}
                  required
                  onInput={(event) => updateItem(item.id, { time: event.currentTarget.value })}
                />
              </label>
              <label class={`grid min-w-0 gap-1 ${labelClass}`}>
                Название
                <input
                  class={`${fieldClass} min-w-0 w-full`}
                  name={`title-${item.id}`}
                  value={item.title}
                  maxLength={120}
                  required
                  onInput={(event) => updateItem(item.id, { title: event.currentTarget.value })}
                />
              </label>
              <div class="grid grid-cols-3 gap-1.5" aria-label={`Действия: ${item.title}`}>
                <button
                  type="button"
                  class="grid size-12 place-items-center rounded-xl bg-white text-xl font-semibold text-ink shadow-[0_1px_2px_rgb(67_58_51/0.08)] transition-transform active:scale-[0.96] disabled:opacity-35"
                  disabled={index === 0}
                  aria-label="Переместить выше"
                  onClick={() => moveItem(index, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  class="grid size-12 place-items-center rounded-xl bg-white text-xl font-semibold text-ink shadow-[0_1px_2px_rgb(67_58_51/0.08)] transition-transform active:scale-[0.96] disabled:opacity-35"
                  disabled={index === items.length - 1}
                  aria-label="Переместить ниже"
                  onClick={() => moveItem(index, 1)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  class="grid size-12 place-items-center rounded-xl bg-[#8c3f35] text-xl font-semibold text-white shadow-[0_6px_14px_rgb(140_63_53/0.18)] transition-transform active:scale-[0.96]"
                  aria-label="Удалить пункт"
                  onClick={() => {
                    setItems((current) =>
                      current.filter((currentItem) => currentItem.id !== item.id),
                    );
                    setMessage("");
                  }}
                >
                  ×
                </button>
              </div>
            </li>
          ))}
        </ol>

        <button
          type="button"
          class="min-h-12 rounded-xl bg-paper px-4 text-base font-semibold text-gold-deep shadow-[inset_0_0_0_1px_rgb(156_108_38/0.16)] transition-transform active:scale-[0.96]"
          onClick={() => {
            setItems((current) => [
              ...current,
              {
                id: `custom-${crypto.randomUUID()}`,
                time: current.at(-1)?.time ?? "12:00",
                title: "Новый пункт",
              },
            ]);
            setMessage("");
          }}
        >
          + Добавить пункт
        </button>

        <div class="sticky bottom-0 flex flex-wrap items-center gap-3 rounded-2xl bg-white/92 p-3 shadow-[0_-8px_24px_rgb(67_58_51/0.08)] backdrop-blur-md">
          <button
            type="submit"
            class={`${buttonClass} min-h-12 px-5 text-base transition-transform active:scale-[0.96] disabled:opacity-60`}
            disabled={saving}
          >
            {saving ? "Сохраняем…" : "Сохранить расписание"}
          </button>
          <p
            class={`m-0 min-h-6 flex-1 text-base ${message ? "text-[#8c3f35]" : "text-ink-soft"}`}
            role="status"
            aria-live="polite"
          >
            {message || status || "Изменения появятся на странице после сохранения."}
          </p>
        </div>
      </form>
    </section>
  );
}

function GuestPanel({
  guests,
  tags,
  selectedGuest,
  onSelect,
  onChanged,
  onTagsChanged,
  onStatus,
}: {
  guests: AdminGuest[];
  tags: GuestTag[];
  selectedGuest: number | null;
  onSelect: (id: number | null) => void;
  onChanged: () => Promise<void>;
  onTagsChanged: () => Promise<void>;
  onStatus: (value: string) => void;
}) {
  const [name, setName] = useState("");
  const [newGuestTable, setNewGuestTable] = useState("1");
  const [newGuestTag, setNewGuestTag] = useState("");
  const [openTool, setOpenTool] = useState<"tags" | "guest" | null>(null);
  const [activeGuestName, setActiveGuestName] = useState("");
  const [activeGuestTag, setActiveGuestTag] = useState("");
  const [activeGuestTable, setActiveGuestTable] = useState("1");
  const [activeGuestSeat, setActiveGuestSeat] = useState("1");
  const [editorHost, setEditorHost] = useState<HTMLDivElement | null>(null);
  const active = guests.find((guest) => guest.id === selectedGuest);
  const visible = guests
    .filter((guest) => guest.tableNumber != null)
    .slice()
    .sort((left, right) => {
      const leftTable = left.tableNumber ?? 99;
      const rightTable = right.tableNumber ?? 99;
      if (leftTable !== rightTable) return leftTable - rightTable;
      return left.name.localeCompare(right.name, "ru");
    });

  const groupedVisible = [1, 2, 3, 4]
    .map((table) => ({
      table,
      guests: visible.filter((guest) => guest.tableNumber === table),
    }))
    .filter((group) => group.guests.length);

  useEffect(() => {
    const table = active?.tableNumber ?? 1;
    const seat = active?.seatNumber ?? findFirstFreeSeat(guests, table, active?.id) ?? 1;
    setActiveGuestTable(String(table));
    setActiveGuestSeat(String(seat));
    setActiveGuestName(active?.name ?? "");
    setActiveGuestTag(active?.tagId ? String(active.tagId) : "");
  }, [active?.id, active?.name, active?.tagId, active?.tableNumber, active?.seatNumber]);

  return (
    <aside class="flex min-h-0 flex-col self-start rounded-[1.75rem] bg-white/82 p-4 shadow-soft sm:p-4">
      <div class="mb-2.5 flex items-end justify-between gap-3">
        <div class="min-w-0">
          <h2 class={`m-0 ${sectionTitleClass}`}>Гости для рассадки</h2>
          <p class={`mt-1 mb-0 ${sectionTextClass}`}>
            Добавляйте гостей, назначайте стол и редактируйте рассадку.
          </p>
        </div>
        <span class={`shrink-0 ${badgeClass}`}>{visible.length}</span>
      </div>

      <div class="mt-2 grid grid-cols-2 gap-2">
        {[
          { id: "tags" as const, label: "Теги", note: "" },
          { id: "guest" as const, label: "Добавить гостя", note: "" },
        ].map((tool) => (
          <button
            type="button"
            class={`flex min-h-12 items-center justify-between gap-2 rounded-xl px-3 text-left shadow-[inset_0_0_0_1px_rgb(67_58_51/0.05)] transition-[transform,background-color] active:scale-[0.96] ${
              openTool === tool.id ? "bg-paper-deep" : "bg-paper"
            }`}
            aria-expanded={openTool === tool.id}
            aria-controls={`guest-tool-${tool.id}`}
            onClick={() => setOpenTool((current) => (current === tool.id ? null : tool.id))}
            key={tool.id}
          >
            <span class="min-w-0">
              <strong class="text-[1.25rem] leading-tight font-semibold text-ink">
                {tool.label}
              </strong>
              {tool.note ? (
                <span class="ml-2 text-sm whitespace-nowrap text-ink-soft">{tool.note}</span>
              ) : null}
            </span>
            <span
              class={`shrink-0 text-lg text-gold-deep transition-transform ${
                openTool === tool.id ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            >
              ▾
            </span>
          </button>
        ))}
      </div>

      {openTool === "tags" ? (
        <div id="guest-tool-tags" class="mt-2">
          <TagManager tags={tags} onChanged={onTagsChanged} onStatus={onStatus} />
        </div>
      ) : null}

      {openTool === "guest" ? (
        <form
          id="guest-tool-guest"
          class="mt-2 grid gap-2.5 rounded-2xl bg-paper p-3 shadow-[inset_0_0_0_1px_rgb(67_58_51/0.05)] sm:grid-cols-[minmax(0,1fr)_8rem_10rem] sm:items-end"
          onSubmit={async (event) => {
            event.preventDefault();
            if (name.trim().length < 2) return;
            const table = Number(newGuestTable);
            const seat = findFirstFreeSeat(guests, table);
            if (!seat) {
              onStatus(`Стол ${table} уже заполнен.`);
              return;
            }
            try {
              const result = await weddingApi.addGuest(
                name.trim(),
                newGuestTag ? Number(newGuestTag) : null,
              );
              await weddingApi.assignSeat(table, seat, result.id);
              setName("");
              onStatus(`Гость добавлен: стол ${table}.`);
              await onChanged();
            } catch (error) {
              onStatus(error instanceof Error ? error.message : "Не удалось добавить гостя.");
            }
          }}
        >
          <label class={`grid min-w-0 gap-1 ${labelClass}`}>
            Имя
            <input
              class={`${fieldClass} min-w-0`}
              value={name}
              maxLength={120}
              required
              onInput={(event) => setName(event.currentTarget.value)}
              placeholder="Имя и фамилия гостя"
            />
          </label>
          <label class={`grid gap-1 ${labelClass}`}>
            Стол
            <select
              class={fieldClass}
              value={newGuestTable}
              onChange={(event) => setNewGuestTable(event.currentTarget.value)}
            >
              {[1, 2, 3, 4].map((table) => (
                <option value={String(table)} key={table}>
                  Стол {table}
                </option>
              ))}
            </select>
          </label>
          <label class={`grid gap-1 ${labelClass}`}>
            Тег
            <select
              class={fieldClass}
              value={newGuestTag}
              onChange={(event) => setNewGuestTag(event.currentTarget.value)}
            >
              <option value="">Без тега</option>
              {tags.map((tag) => (
                <option value={String(tag.id)} key={tag.id}>
                  {tag.name}
                </option>
              ))}
            </select>
          </label>
          <button
            class={`${buttonClass} min-h-12 px-4 py-2 text-base shadow-[0_10px_20px_rgb(156_108_38/0.18)] transition-transform active:scale-[0.96] sm:col-span-3`}
          >
            Добавить гостя
          </button>
        </form>
      ) : null}
      <div class="mt-2.5 max-h-[30rem] space-y-3 overflow-y-auto pr-1 scrollbar-gutter-stable">
        {groupedVisible.map((group) => (
          <section key={group.table} class="space-y-1.5">
            <div class="sticky top-0 z-[1] rounded-xl bg-paper/95 px-3 py-2 text-base font-semibold uppercase tracking-[0.08em] text-gold-deep shadow-[0_1px_2px_rgb(67_58_51/0.04)] backdrop-blur-sm">
              Стол {group.table}
            </div>
            {group.guests.map((guest) => (
              <div class="space-y-1.5" key={guest.id}>
                <button
                  type="button"
                  class={`w-full rounded-xl px-3 py-2.5 text-left shadow-[0_1px_2px_rgb(67_58_51/0.05)] transition-[transform,background-color,box-shadow] active:scale-[0.99] ${selectedGuest === guest.id ? "bg-gold-deep text-white shadow-[0_10px_24px_rgb(156_108_38/0.22)]" : "bg-white hover:bg-gold-pale/35 hover:shadow-[0_8px_16px_rgb(67_58_51/0.06)]"}`}
                  aria-expanded={selectedGuest === guest.id}
                  aria-controls={`guest-editor-${guest.id}`}
                  onClick={() => onSelect(selectedGuest === guest.id ? null : guest.id)}
                >
                  <span class="flex items-start justify-between gap-3">
                    <span class="min-w-0 flex-1">
                      <strong
                        class="block overflow-hidden text-[1.34rem] leading-[1.18] text-pretty"
                        style={{
                          display: "-webkit-box",
                          WebkitLineClamp: "2",
                          WebkitBoxOrient: "vertical",
                        }}
                      >
                        {guest.name}
                      </strong>
                      {guest.tag ? (
                        <span
                          class="mt-1.5 inline-flex rounded-full px-2.5 py-1 text-sm leading-none font-semibold text-white shadow-[0_1px_2px_rgb(0_0_0/0.12)]"
                          style={{ backgroundColor: guest.tag.color }}
                        >
                          {guest.tag.name}
                        </span>
                      ) : null}
                    </span>
                    <span class="shrink-0 rounded-full bg-paper/90 px-2 py-1 text-base font-semibold tabular-nums text-ink-soft">
                      {guest.tableNumber && guest.seatNumber
                        ? `${displaySeatNumber(guest.tableNumber, guest.seatNumber)} место`
                        : "—"}
                    </span>
                  </span>
                </button>
                {selectedGuest === guest.id ? (
                  <div
                    id={`guest-editor-${guest.id}`}
                    data-guest-id={guest.id}
                    ref={setEditorHost}
                  />
                ) : null}
              </div>
            ))}
          </section>
        ))}
      </div>
      {active && editorHost && editorHost.dataset.guestId === String(active.id)
        ? createPortal(
            <div class="relative mt-2.5 rounded-2xl bg-paper p-3.5 text-base shadow-[inset_0_0_0_1px_rgb(67_58_51/0.05)]">
              <button
                type="button"
                class="absolute top-3 right-3 z-[1] grid size-10 place-items-center rounded-full bg-white text-[1.1rem] font-semibold text-ink-soft shadow-[0_1px_2px_rgb(67_58_51/0.05)] transition-transform active:scale-[0.96]"
                onClick={() => onSelect(null)}
                aria-label="Скрыть панель редактирования"
              >
                ×
              </button>
              <form
                class="grid gap-2 pt-11 sm:grid-cols-[minmax(0,1fr)_10rem_auto] sm:items-end sm:pt-0 sm:pr-13"
                onSubmit={async (event) => {
                  event.preventDefault();
                  if (activeGuestName.trim().length < 2) return;
                  try {
                    await weddingApi.updateGuest(active.id, {
                      name: activeGuestName.trim(),
                      tagId: activeGuestTag ? Number(activeGuestTag) : null,
                    });
                    onStatus("Гость сохранён.");
                    await onChanged();
                  } catch (error) {
                    onStatus(
                      error instanceof Error ? error.message : "Не удалось сохранить гостя.",
                    );
                  }
                }}
              >
                <label class={`grid min-w-0 gap-1 ${labelClass}`}>
                  Имя
                  <input
                    class={`${fieldClass} min-w-0 w-full`}
                    value={activeGuestName}
                    maxLength={120}
                    required
                    onInput={(event) => setActiveGuestName(event.currentTarget.value)}
                  />
                </label>
                <label class={`grid gap-1 ${labelClass}`}>
                  Тег
                  <select
                    class={fieldClass}
                    value={activeGuestTag}
                    onChange={(event) => setActiveGuestTag(event.currentTarget.value)}
                  >
                    <option value="">Без тега</option>
                    {tags.map((tag) => (
                      <option value={String(tag.id)} key={tag.id}>
                        {tag.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  class={`${buttonClass} min-h-12 px-4 text-base transition-transform active:scale-[0.96]`}
                >
                  Сохранить
                </button>
              </form>
              <div class="mt-3 grid gap-2 sm:grid-cols-2">
                <label class={`grid gap-1 ${labelClass}`}>
                  Стол
                  <select
                    class={fieldClass}
                    value={activeGuestTable}
                    onChange={(event) => {
                      const table = Number(event.currentTarget.value);
                      const seat = findFirstFreeSeat(guests, table, active.id) ?? 1;
                      setActiveGuestTable(String(table));
                      setActiveGuestSeat(String(seat));
                    }}
                  >
                    {[1, 2, 3, 4].map((table) => (
                      <option value={String(table)} key={table}>
                        Стол {table}
                      </option>
                    ))}
                  </select>
                </label>
                <label class={`grid gap-1 ${labelClass}`}>
                  Место
                  <select
                    class={fieldClass}
                    value={activeGuestSeat}
                    onChange={(event) => setActiveGuestSeat(event.currentTarget.value)}
                  >
                    {[1, 2, 3, 4, 5, 6].map((seat) => {
                      const table = Number(activeGuestTable);
                      const occupied = isSeatOccupied(guests, table, seat, active.id);
                      return (
                        <option value={String(seat)} disabled={occupied} key={seat}>
                          Место {displaySeatNumber(table, seat)}
                          {occupied ? " — занято" : ""}
                        </option>
                      );
                    })}
                  </select>
                </label>
              </div>
              <div class="mt-3 grid gap-2 sm:grid-cols-3">
                <button
                  class="min-h-11 rounded-xl bg-white px-3 text-base font-semibold shadow-[0_1px_2px_rgb(67_58_51/0.05)] transition-transform active:scale-[0.96]"
                  onClick={async () => {
                    const table = Number(activeGuestTable);
                    const seat = Number(activeGuestSeat);
                    if (isSeatOccupied(guests, table, seat, active.id)) {
                      onStatus(`Место ${displaySeatNumber(table, seat)} уже занято.`);
                      return;
                    }
                    try {
                      await weddingApi.assignSeat(table, seat, active.id);
                      onStatus(
                        `${active.name}: стол ${table}, место ${displaySeatNumber(table, seat)}.`,
                      );
                      onSelect(null);
                      await onChanged();
                    } catch (error) {
                      onStatus(
                        error instanceof Error ? error.message : "Не удалось пересадить гостя.",
                      );
                    }
                  }}
                >
                  Сохранить место
                </button>
                {active.tableNumber != null && active.seatNumber != null ? (
                  <button
                    class="min-h-11 rounded-xl bg-white px-3 text-base font-semibold shadow-[0_1px_2px_rgb(67_58_51/0.05)] transition-transform active:scale-[0.96]"
                    onClick={async () => {
                      await weddingApi.clearSeat(active.tableNumber!, active.seatNumber!);
                      onStatus(`${active.name} убран из рассадки.`);
                      onSelect(null);
                      await onChanged();
                    }}
                  >
                    Убрать со стола
                  </button>
                ) : null}
                <button
                  class="min-h-11 rounded-xl bg-[#8c3f35] px-3 text-base font-semibold text-white shadow-[0_10px_20px_rgb(140_63_53/0.22)] transition-transform active:scale-[0.96]"
                  onClick={async () => {
                    if (confirm(`Удалить ${active.name}?`)) {
                      await weddingApi.deleteGuest(active.id);
                      onSelect(null);
                      onStatus(`${active.name} удалён.`);
                      await onChanged();
                    }
                  }}
                >
                  Удалить
                </button>
              </div>
            </div>,
            editorHost,
          )
        : null}
    </aside>
  );
}

function TagManager({
  tags,
  onChanged,
  onStatus,
}: {
  tags: GuestTag[];
  onChanged: () => Promise<void>;
  onStatus: (value: string) => void;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#c784a4");

  return (
    <section class="rounded-xl bg-paper p-2 shadow-[inset_0_0_0_1px_rgb(67_58_51/0.05)]">
      <form
        class="grid grid-cols-[minmax(0,1fr)_2.75rem_auto] items-end gap-1.5"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!name.trim()) return;
          try {
            await weddingApi.addTag(name.trim(), color);
            setName("");
            onStatus("Тег добавлен.");
            await onChanged();
          } catch (error) {
            onStatus(error instanceof Error ? error.message : "Не удалось добавить тег.");
          }
        }}
      >
        <label class="grid min-w-0 gap-0.5 text-sm font-semibold text-ink">
          Название
          <input
            class="min-h-11 min-w-0 w-full rounded-lg border border-ink/16 bg-white px-2.5 text-base shadow-[0_1px_2px_rgb(67_58_51/0.04)]"
            value={name}
            maxLength={50}
            required
            onInput={(event) => setName(event.currentTarget.value)}
          />
        </label>
        <label class="grid gap-0.5 text-sm font-semibold text-ink">
          Цвет
          <input
            class="size-11 cursor-pointer rounded-lg border border-ink/16 bg-white p-1"
            type="color"
            value={color}
            onInput={(event) => setColor(event.currentTarget.value)}
          />
        </label>
        <button
          type="submit"
          class="min-h-11 rounded-lg bg-white px-3 text-sm font-semibold text-ink shadow-[0_1px_2px_rgb(67_58_51/0.08)] transition-transform active:scale-[0.96]"
        >
          Добавить
        </button>
      </form>

      {tags.length ? (
        <div class="mt-2 grid gap-1.5">
          {tags.map((tag) => (
            <TagEditor tag={tag} onChanged={onChanged} onStatus={onStatus} key={tag.id} />
          ))}
        </div>
      ) : (
        <p class="mt-2 mb-0 rounded-lg bg-white px-2.5 py-2 text-sm text-ink-soft">
          Тегов пока нет.
        </p>
      )}
    </section>
  );
}

function TagEditor({
  tag,
  onChanged,
  onStatus,
}: {
  tag: GuestTag;
  onChanged: () => Promise<void>;
  onStatus: (value: string) => void;
}) {
  const [name, setName] = useState(tag.name);
  const [color, setColor] = useState(tag.color);

  useEffect(() => {
    setName(tag.name);
    setColor(tag.color);
  }, [tag.name, tag.color]);

  return (
    <form
      class="grid grid-cols-[minmax(0,1fr)_2.75rem_2.75rem_2.75rem] items-center gap-1.5 rounded-lg bg-white p-1.5 shadow-[0_1px_2px_rgb(67_58_51/0.05)]"
      onSubmit={async (event) => {
        event.preventDefault();
        try {
          await weddingApi.updateTag(tag.id, { name: name.trim(), color });
          onStatus("Тег сохранён.");
          await onChanged();
        } catch (error) {
          onStatus(error instanceof Error ? error.message : "Не удалось сохранить тег.");
        }
      }}
    >
      <input
        class="min-h-11 min-w-0 w-full rounded-lg border border-ink/16 bg-white px-2.5 text-base shadow-[0_1px_2px_rgb(67_58_51/0.04)]"
        value={name}
        aria-label={`Название тега ${tag.name}`}
        maxLength={50}
        required
        onInput={(event) => setName(event.currentTarget.value)}
      />
      <input
        class="size-11 cursor-pointer rounded-lg border border-ink/16 bg-white p-1"
        type="color"
        value={color}
        aria-label={`Цвет тега ${tag.name}`}
        onInput={(event) => setColor(event.currentTarget.value)}
      />
      <button
        type="submit"
        class="grid size-11 place-items-center rounded-lg bg-paper text-lg font-semibold text-ink transition-transform active:scale-[0.96]"
        aria-label={`Сохранить тег ${tag.name}`}
        title="Сохранить"
      >
        ✓
      </button>
      <button
        type="button"
        class="grid size-11 place-items-center rounded-lg bg-[#8c3f35] text-xl font-semibold text-white transition-transform active:scale-[0.96]"
        aria-label={`Удалить тег ${tag.name}`}
        title="Удалить"
        onClick={async () => {
          if (!confirm(`Удалить тег «${tag.name}»? У гостей он будет снят.`)) return;
          try {
            await weddingApi.deleteTag(tag.id);
            onStatus("Тег удалён.");
            await onChanged();
          } catch (error) {
            onStatus(error instanceof Error ? error.message : "Не удалось удалить тег.");
          }
        }}
      >
        ×
      </button>
    </form>
  );
}

function WishesTable({
  responses,
  onChanged,
  onStatus,
}: {
  responses: RsvpResponse[];
  onChanged: () => Promise<void>;
  onStatus: (value: string) => void;
}) {
  const [editingGuestId, setEditingGuestId] = useState<number | null>(null);
  const wishGuests = responses
    .filter(hasGuestWishes)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt) || right.id - left.id);

  return (
    <section class="mt-4 rounded-[1.75rem] bg-white/82 p-4 shadow-soft sm:p-4">
      <div class="mb-3 flex items-end justify-between gap-3">
        <div class="min-w-0">
          <h2 class={`m-0 ${sectionTitleClass}`}>Пожелания гостей</h2>
          <p class={`mt-1 mb-0 ${sectionTextClass}`}>
            Только ответы, которые гости оставили через сайт.
          </p>
        </div>
        <span class={`shrink-0 ${badgeClass}`}>{wishGuests.length}</span>
      </div>

      {wishGuests.length ? (
        <div class="overflow-x-auto rounded-2xl bg-paper shadow-[inset_0_0_0_1px_rgb(67_58_51/0.05)]">
          <table class="min-w-full border-separate border-spacing-0 text-left text-base leading-relaxed">
            <thead>
              <tr class="text-ink-soft">
                <th class="border-b border-ink/10 bg-paper px-4 py-4 font-semibold">Имя</th>
                <th class="border-b border-ink/10 bg-paper px-4 py-4 font-semibold">Регистрация</th>
                <th class="border-b border-ink/10 bg-paper px-4 py-4 font-semibold">Фотосессия</th>
                <th class="border-b border-ink/10 bg-paper px-4 py-4 font-semibold">Алкоголь</th>
                <th class="border-b border-ink/10 bg-paper px-4 py-4 font-semibold">Комментарий</th>
                <th class="border-b border-ink/10 bg-paper px-4 py-4 font-semibold">Действия</th>
              </tr>
            </thead>
            <tbody>
              {wishGuests.map((guest) => (
                <WishGuestRows
                  response={guest}
                  editing={editingGuestId === guest.id}
                  onEdit={() => setEditingGuestId(guest.id)}
                  onCancel={() => setEditingGuestId(null)}
                  onSaved={async () => {
                    setEditingGuestId(null);
                    onStatus(`Ответы ${guest.name} сохранены.`);
                    await onChanged();
                  }}
                  onDeleted={async () => {
                    setEditingGuestId(null);
                    onStatus(`Запись ${guest.name} удалена.`);
                    await onChanged();
                  }}
                  onStatus={onStatus}
                  key={guest.id}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div class="rounded-2xl bg-paper px-4 py-5 text-base text-ink-soft">
          Пока никто не оставил пожелания через сайт.
        </div>
      )}
    </section>
  );
}

function WishGuestRows({
  response,
  editing,
  onEdit,
  onCancel,
  onSaved,
  onDeleted,
  onStatus,
}: {
  response: RsvpResponse;
  editing: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSaved: () => Promise<void>;
  onDeleted: () => Promise<void>;
  onStatus: (value: string) => void;
}) {
  return (
    <>
      <tr class="align-top">
        <th scope="row" class="border-b border-ink/10 px-4 py-4 text-left font-semibold text-ink">
          <div class="max-w-[12rem] text-pretty">{response.name}</div>
          <time class="mt-1 block text-sm font-normal text-ink-soft" dateTime={response.createdAt}>
            {new Date(`${response.createdAt.replace(" ", "T")}Z`).toLocaleString("ru-RU")}
          </time>
        </th>
        <td class="border-b border-ink/10 px-4 py-4 tabular-nums">
          {formatYesNo(response.ceremony)}
        </td>
        <td class="border-b border-ink/10 px-4 py-4 tabular-nums">
          {formatYesNo(response.photoSession)}
        </td>
        <td class="border-b border-ink/10 px-4 py-4">
          <div class="max-w-[14rem] text-pretty text-ink-soft">{formatAlcohol(response)}</div>
        </td>
        <td class="border-b border-ink/10 px-4 py-4 text-ink-soft">
          <div class="max-w-[20rem] text-pretty break-words">{response.comment.trim() || "—"}</div>
        </td>
        <td class="border-b border-ink/10 px-4 py-4">
          <div class="flex flex-col gap-2">
            <button
              type="button"
              class="min-h-11 rounded-xl bg-white px-3 text-base font-semibold text-gold-deep shadow-[0_1px_2px_rgb(67_58_51/0.08)] transition-transform active:scale-[0.96]"
              aria-expanded={editing}
              aria-controls={`wish-editor-${response.id}`}
              onClick={editing ? onCancel : onEdit}
            >
              {editing ? "Закрыть" : "Редактировать"}
            </button>
            <button
              type="button"
              class="min-h-11 rounded-xl bg-[#8c3f35] px-3 text-base font-semibold text-white shadow-[0_1px_2px_rgb(67_58_51/0.08)] transition-transform active:scale-[0.96]"
              onClick={async () => {
                if (!confirm(`Удалить эту запись от ${response.name}?`)) return;
                try {
                  await weddingApi.deleteResponse(response.id);
                  await onDeleted();
                } catch (error) {
                  onStatus(error instanceof Error ? error.message : "Не удалось удалить запись.");
                }
              }}
            >
              Удалить запись
            </button>
          </div>
        </td>
      </tr>
      {editing ? (
        <tr>
          <td class="border-b border-ink/10 p-0" colSpan={6}>
            <WishEditor
              response={response}
              onCancel={onCancel}
              onSaved={onSaved}
              onStatus={onStatus}
            />
          </td>
        </tr>
      ) : null}
    </>
  );
}

function WishEditor({
  response,
  onCancel,
  onSaved,
  onStatus,
}: {
  response: RsvpResponse;
  onCancel: () => void;
  onSaved: () => Promise<void>;
  onStatus: (value: string) => void;
}) {
  const [drinksAlcohol, setDrinksAlcohol] = useState(response.drinksAlcohol);
  const [saving, setSaving] = useState(false);

  return (
    <form
      id={`wish-editor-${response.id}`}
      class="grid min-w-[42rem] gap-4 bg-white/65 p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const drinks = String(data.get("drinksAlcohol") ?? "");
        setSaving(true);
        try {
          await weddingApi.updateResponse(response.id, {
            ceremony: String(data.get("ceremony") ?? ""),
            photoSession: String(data.get("photoSession") ?? ""),
            drinksAlcohol: drinks,
            alcohol: drinks === "yes" ? data.getAll("alcohol").map(String) : [],
            alcoholOther: drinks === "yes" ? String(data.get("alcoholOther") ?? "") : "",
            comment: String(data.get("comment") ?? ""),
          });
          await onSaved();
        } catch (error) {
          onStatus(error instanceof Error ? error.message : "Не удалось сохранить ответы.");
        } finally {
          setSaving(false);
        }
      }}
    >
      <div class="grid gap-3 sm:grid-cols-3">
        <label class={`grid gap-1 ${labelClass}`}>
          Регистрация
          <select class={fieldClass} name="ceremony" defaultValue={response.ceremony}>
            <option value="">Не указано</option>
            <option value="yes">Да</option>
            <option value="no">Нет</option>
          </select>
        </label>
        <label class={`grid gap-1 ${labelClass}`}>
          Фотосессия
          <select class={fieldClass} name="photoSession" defaultValue={response.photoSession}>
            <option value="">Не указано</option>
            <option value="yes">Да</option>
            <option value="no">Нет</option>
          </select>
        </label>
        <label class={`grid gap-1 ${labelClass}`}>
          Алкоголь
          <select
            class={fieldClass}
            name="drinksAlcohol"
            value={drinksAlcohol}
            onChange={(event) => setDrinksAlcohol(event.currentTarget.value)}
          >
            <option value="">Не указано</option>
            <option value="yes">Да</option>
            <option value="no">Нет</option>
          </select>
        </label>
      </div>

      {drinksAlcohol === "yes" ? (
        <fieldset class="grid gap-2 rounded-2xl border border-ink/12 bg-white/70 p-3">
          <legend class="px-1 text-base font-semibold text-ink">Предпочтения по алкоголю</legend>
          <div class="grid gap-2 sm:grid-cols-3">
            {alcoholOptions.map((option) => (
              <label class="inline-flex min-h-11 items-center gap-2 text-base" key={option}>
                <input
                  class="size-5 accent-gold-deep"
                  type="checkbox"
                  name="alcohol"
                  value={option}
                  defaultChecked={response.alcohol.includes(option)}
                />
                {option}
              </label>
            ))}
          </div>
          <label class={`grid gap-1 ${labelClass}`}>
            Другой вариант
            <input
              class={fieldClass}
              name="alcoholOther"
              maxLength={120}
              defaultValue={response.alcoholOther}
            />
          </label>
        </fieldset>
      ) : null}

      <label class={`grid gap-1 ${labelClass}`}>
        Пожелание или комментарий
        <textarea
          class="min-h-28 w-full resize-y rounded-xl border border-ink/16 bg-white px-3 py-2 text-base shadow-[0_1px_2px_rgb(67_58_51/0.04)]"
          name="comment"
          maxLength={1000}
          defaultValue={response.comment}
        />
      </label>

      <div class="flex flex-wrap gap-2">
        <button type="submit" class={`${buttonClass} min-h-12 px-4 text-base`} disabled={saving}>
          {saving ? "Сохраняем…" : "Сохранить ответы"}
        </button>
        <button
          type="button"
          class="min-h-12 rounded-xl bg-white px-4 text-base font-semibold text-ink shadow-[0_1px_2px_rgb(67_58_51/0.08)]"
          onClick={onCancel}
        >
          Отмена
        </button>
      </div>
    </form>
  );
}

function Login({ onSuccess }: { onSuccess: () => void | Promise<void> }) {
  const [status, setStatus] = useState("");
  return (
    <AdminShell>
      <form
        class="mx-auto mt-[12dvh] grid w-full max-w-sm gap-3 rounded-[1.75rem] bg-white/88 p-5 shadow-soft"
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          try {
            await weddingApi.login(String(data.get("username")), String(data.get("password")));
            await onSuccess();
          } catch (error) {
            setStatus(error instanceof Error ? error.message : "Не удалось войти.");
          }
        }}
      >
        <p class={`m-0 ${eyebrowClass}`}></p>
        <h1 class="m-0 text-balance font-script text-[2rem] leading-none font-normal">
          Вход в админку
        </h1>
        <label class={`grid gap-1 ${labelClass}`}>
          Логин
          <input class={fieldClass} name="username" autocomplete="username" required />
        </label>
        <label class={`grid gap-1 ${labelClass}`}>
          Пароль
          <input
            class={fieldClass}
            name="password"
            type="password"
            autocomplete="current-password"
            required
          />
        </label>
        <button
          class={`${buttonClass} min-h-12 text-base shadow-[0_10px_20px_rgb(156_108_38/0.18)] transition-transform active:scale-[0.96]`}
        >
          Войти
        </button>
        <p class="m-0 min-h-5 text-base text-[#8c3f35]" role="status">
          {status}
        </p>
      </form>
    </AdminShell>
  );
}

function AdminShell({ children }: { children: preact.ComponentChildren }) {
  return (
    <main class="h-dvh overflow-y-auto overscroll-contain bg-[radial-gradient(circle_at_top,#fffdf8,#efe3d1)] p-4 pb-8 text-base text-ink antialiased [scrollbar-gutter:stable] sm:p-6 sm:pb-10">
      {children}
    </main>
  );
}
