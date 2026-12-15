"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { AppShell, useAppShell } from "@/components/AppShell";
import { DayBalanceWorkspace } from "@/components/DayBalanceWorkspace";
import { MiniPlateRing } from "@/components/HarvardPlateChart";
import { DAY_MEAL_TEMPLATES } from "@/lib/catalog-data";
import {
  addDaysISO,
  formatRussianDate,
  getRelativeDayLabel,
  getTodayISO,
  parseDateISO,
  WEEKDAYS_SHORT,
} from "@/lib/date";

interface WeekDaySummary {
  date: string;
  entriesCount: number;
  plannedCount: number;
  eatenCount: number;
  kcal: number;
  targetKcal: number;
  remainingKcal: number;
  balanceScore: number;
  hasVeggies: boolean;
  hasProteins: boolean;
  hasCarbs: boolean;
}

function PlannerPageContent() {
  const { showToast } = useAppShell();
  const todayISO = getTodayISO();
  const tomorrowISO = addDaysISO(todayISO, 1);

  const [selectedDate, setSelectedDate] = useState(tomorrowISO);
  const [weekAnchor, setWeekAnchor] = useState(tomorrowISO);
  const [days, setDays] = useState<WeekDaySummary[]>([]);
  const [loadingWeek, setLoadingWeek] = useState(true);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [addTrigger, setAddTrigger] = useState<{ seq: number }>({ seq: 0 });

  const loadWeek = useCallback(async (anchor: string) => {
    try {
      const res = await fetch(`/api/meals/week?anchor=${anchor}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setDays(json.days ?? []);
      }
    } finally {
      setLoadingWeek(false);
    }
  }, []);

  useEffect(() => {
    setLoadingWeek(true);
    loadWeek(weekAnchor);
  }, [weekAnchor, loadWeek]);

  const handleShiftWeek = (deltaDays: number) => {
    const next = addDaysISO(weekAnchor, deltaDays);
    setWeekAnchor(next);
    setSelectedDate(addDaysISO(selectedDate, deltaDays));
  };

  const handleApplyTemplate = async (templateId: string, replaceExisting: boolean) => {
    setApplyingId(templateId);
    try {
      const res = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryDate: selectedDate,
          templateId,
          replaceExisting,
        }),
      });
      if (res.ok) {
        const tpl = DAY_MEAL_TEMPLATES.find((t) => t.id === templateId);
        showToast(
          `Шаблон «${tpl?.title || "Баланс"}» добавлен на ${formatRussianDate(selectedDate, false)}`
        );
        setTemplatesOpen(false);
        setRefreshKey((k) => k + 1);
        loadWeek(weekAnchor);
      }
    } finally {
      setApplyingId(null);
    }
  };

  const handleCopyFromPreviousDay = async () => {
    const sourceDate = addDaysISO(selectedDate, -1);
    setCopying(true);
    try {
      const res = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryDate: selectedDate,
          copyFromDate: sourceDate,
          replaceExisting: false,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "В предыдущем дне пока нет блюд");
        return;
      }
      showToast(
        `Скопировано ${json.added} поз. с ${formatRussianDate(sourceDate, false)}`
      );
      setRefreshKey((k) => k + 1);
      loadWeek(weekAnchor);
    } finally {
      setCopying(false);
    }
  };

  const weekRangeLabel =
    days.length === 7
      ? `${formatRussianDate(days[0].date, false)} — ${formatRussianDate(days[6].date, false)}`
      : "";

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#3E6B48]">
            Предварительное планирование
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-[-0.02em] text-[#23201C] sm:text-4xl">
            Меню на неделю
          </h1>
          <p className="mt-1 text-sm text-[#6B655B]">
            Набросайте рацион заранее — приложение покажет дисбаланс и подскажет, что добавить к тарелке.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={copying}
            onClick={handleCopyFromPreviousDay}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E2DBCE] bg-white px-4 text-xs font-semibold text-[#23201C] transition hover:border-[#3E6B48]/50 whitespace-nowrap"
          >
            <Copy className="h-3.5 w-3.5 text-[#6B655B]" />
            {copying ? "Копирую…" : "Повторить прошлый день"}
          </button>

          <button
            type="button"
            onClick={() => setTemplatesOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#C8DEC9] bg-[#EAF2EC] px-4 text-xs font-semibold text-[#2D5235] transition hover:bg-[#DCEADB] whitespace-nowrap"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Готовый день
          </button>

          <button
            type="button"
            onClick={() => setAddTrigger((t) => ({ seq: t.seq + 1 }))}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#3E6B48] px-5 text-xs font-semibold text-[#FAF8F4] shadow-sm transition hover:bg-[#315639] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            В план
          </button>
        </div>
      </div>

      {/* 7-day Week Strip */}
      <section className="ceramic-card rounded-[28px] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => handleShiftWeek(-7)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE5DC] bg-[#FAF8F4] text-[#6B655B] transition hover:text-[#23201C]"
            aria-label="Предыдущая неделя"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#6B655B]">
            {weekRangeLabel || "Текущая неделя"}
          </p>
          <button
            type="button"
            onClick={() => handleShiftWeek(7)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE5DC] bg-[#FAF8F4] text-[#6B655B] transition hover:text-[#23201C]"
            aria-label="Следующая неделя"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {loadingWeek && days.length === 0
            ? Array.from({ length: 7 }, (_, i) => (
                <div
                  key={i}
                  className="h-24 animate-pulse rounded-2xl bg-[#F3EFE8]"
                />
              ))
            : days.map((d) => {
                const dt = parseDateISO(d.date);
                const weekday = WEEKDAYS_SHORT[dt.getUTCDay()];
                const dayNum = dt.getUTCDate();
                const isSelected = d.date === selectedDate;
                const isToday = d.date === todayISO;

                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setSelectedDate(d.date)}
                    className={`flex flex-col items-center justify-between rounded-2xl border px-1.5 py-3 transition sm:px-3 ${
                      isSelected
                        ? "border-[#23201C] bg-[#23201C] text-[#FAF8F4] shadow-sm"
                        : isToday
                          ? "border-[#3E6B48]/45 bg-[#EAF2EC]/55 text-[#23201C] hover:border-[#3E6B48]"
                          : "border-[#EAE5DC] bg-[#FAF8F4]/70 text-[#23201C] hover:border-[#D4CCBE] hover:bg-white"
                    }`}
                  >
                    <span
                      className={`text-[10.5px] font-semibold uppercase ${
                        isSelected ? "text-[#D5CEC2]" : "text-[#9A9285]"
                      }`}
                    >
                      {weekday}
                    </span>
                    <span className="mt-0.5 tabular-nums text-sm font-bold sm:text-base">
                      {dayNum}
                    </span>
                    <div className="my-1.5">
                      <MiniPlateRing
                        hasVeggies={d.hasVeggies}
                        hasProteins={d.hasProteins}
                        hasCarbs={d.hasCarbs}
                        size={26}
                      />
                    </div>
                    <span
                      className={`hidden tabular-nums text-[10.5px] font-medium sm:inline ${
                        isSelected ? "text-[#E6E0D6]" : "text-[#6B655B]"
                      }`}
                    >
                      {d.entriesCount > 0 ? `~${d.kcal}` : "пусто"}
                    </span>
                  </button>
                );
              })}
        </div>
      </section>

      {/* Selected Day Heading */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#23201C]">
            {getRelativeDayLabel(selectedDate, todayISO)} ·{" "}
            <span className="font-normal text-[#6B655B]">
              {formatRussianDate(selectedDate, true)}
            </span>
          </h2>
        </div>
      </div>

      {/* Live Day Balance + Smart Assistant + Slots */}
      <DayBalanceWorkspace
        key={`${selectedDate}-${refreshKey}`}
        entryDate={selectedDate}
        defaultStatusForNew="planned"
        showHydration={false}
        onDayMutated={() => loadWeek(weekAnchor)}
        externalAddTrigger={addTrigger}
      />

      {/* Curated Balanced Harvard Day Templates Modal */}
      {templatesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#23201C]/40 backdrop-blur-[3px] sm:items-center sm:p-4"
          onClick={() => setTemplatesOpen(false)}
        >
          <div
            className="animate-fade-up w-full max-w-xl rounded-t-3xl border border-[#EAE5DC] bg-[#FAF8F4] p-6 shadow-2xl sm:rounded-3xl sm:p-7"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF2EC] px-2.5 py-1 text-[11px] font-semibold text-[#2D5235]">
                  <Sparkles className="h-3.5 w-3.5" />
                  50 · 25 · 25 готово за секунду
                </span>
                <h3 className="mt-2 font-display text-2xl font-semibold text-[#23201C]">
                  Готовые рационы на{" "}
                  {formatRussianDate(selectedDate, false)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTemplatesOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EAE5DC] bg-white text-[#6B655B]"
                aria-label="Закрыть"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {DAY_MEAL_TEMPLATES.map((tpl) => {
                const busy = applyingId === tpl.id;
                return (
                  <div
                    key={tpl.id}
                    className="rounded-2xl border border-[#EAE5DC] bg-white p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-lg font-semibold text-[#23201C]">
                          {tpl.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6B655B]">
                          {tpl.subtitle}
                        </p>
                      </div>
                      <MiniPlateRing hasVeggies hasProteins hasCarbs size={32} />
                    </div>
                    <div className="mt-3.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleApplyTemplate(tpl.id, true)}
                        className="rounded-full bg-[#3E6B48] px-4 py-1.5 text-xs font-semibold text-[#FAF8F4] transition hover:bg-[#315639] disabled:opacity-60"
                      >
                        {busy ? "Добавляю…" : "Поставить на этот день"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleApplyTemplate(tpl.id, false)}
                        className="rounded-full border border-[#E2DBCE] bg-[#FAF8F4] px-3.5 py-1.5 text-xs font-semibold text-[#6B655B] transition hover:text-[#23201C]"
                      >
                        Добавить к текущему
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PlannerPage() {
  return (
    <AppShell>
      <PlannerPageContent />
    </AppShell>
  );
}
