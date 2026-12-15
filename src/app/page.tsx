"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  Scale,
  SlidersHorizontal,
} from "lucide-react";
import type { MealType, PlateCategory } from "@/db/schema";
import { AppShell, useAppShell } from "@/components/AppShell";
import { DayBalanceWorkspace } from "@/components/DayBalanceWorkspace";
import {
  addDaysISO,
  formatRussianDate,
  getRelativeDayLabel,
  getTodayISO,
} from "@/lib/date";

interface QuickMetrics {
  weightKg: {
    start: number | null;
    current: number | null;
    target: number | null;
    totalDelta: number | null;
  };
  waistCm: {
    current: number | null;
    totalDelta: number | null;
  };
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Доброе утро";
  if (hour < 18) return "Добрый день";
  return "Добрый вечер";
}

function TodayPageContent() {
  const { user, openMeasurementModal, openOnboardingWizard, reminderStatus, subscribeDataChange } =
    useAppShell();
  const todayISO = getTodayISO();
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [addTrigger, setAddTrigger] = useState<{
    seq: number;
    mealType?: MealType;
    category?: PlateCategory | "all";
  }>({ seq: 0 });
  const [metrics, setMetrics] = useState<QuickMetrics | null>(null);

  const loadMetrics = useCallback(async () => {
    const res = await fetch("/api/measurements", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setMetrics(json.metrics);
    }
  }, []);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  useEffect(() => {
    return subscribeDataChange(() => {
      loadMetrics();
    });
  }, [subscribeDataChange, loadMetrics]);

  const firstName = user?.name?.split(" ")[0];
  const quickDates = [
    { label: "Вчера", iso: addDaysISO(todayISO, -1) },
    { label: "Сегодня", iso: todayISO },
    { label: "Завтра", iso: addDaysISO(todayISO, 1) },
  ];

  const formatDelta = (d: number | null, unit: string) => {
    if (d === null) return null;
    if (d === 0) return `0 ${unit}`;
    return `${d > 0 ? "+" : "−"}${Math.abs(d)} ${unit}`;
  };

  return (
    <div className="space-y-8">
      {/* Editorial Greeting & Clean Day Switcher */}
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9A9285]">
            {getRelativeDayLabel(selectedDate, todayISO)} ·{" "}
            {formatRussianDate(selectedDate, true)}
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-[-0.02em] text-[#23201C] sm:text-[42px] sm:leading-[1.12]">
            {firstName ? `${getGreeting()}, ${firstName}` : "Ваша тарелка сегодня"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-full border border-[#EAE5DC] bg-white p-1">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => addDaysISO(d, -1))}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B655B] transition hover:bg-[#F3EFE8] hover:text-[#23201C]"
              aria-label="Предыдущий день"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            {quickDates.map((qd) => (
              <button
                key={qd.iso}
                type="button"
                onClick={() => setSelectedDate(qd.iso)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  selectedDate === qd.iso
                    ? "bg-[#F3EFE8] text-[#23201C]"
                    : "text-[#6B655B] hover:text-[#23201C]"
                }`}
              >
                {qd.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSelectedDate((d) => addDaysISO(d, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B655B] transition hover:bg-[#F3EFE8] hover:text-[#23201C]"
              aria-label="Следующий день"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={openOnboardingWizard}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E2DBCE] bg-white px-3.5 text-xs font-semibold text-[#6B655B] transition hover:border-[#23201C]/30 hover:text-[#23201C] whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Мои данные
          </button>

          <button
            type="button"
            onClick={() =>
              setAddTrigger((prev) => ({ seq: prev.seq + 1, mealType: "dinner", category: "all" }))
            }
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#3E6B48] px-5 text-xs font-semibold text-[#FAF8F4] shadow-sm transition hover:bg-[#315639] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            На тарелку
          </button>
        </div>
      </div>

      {/* Main Plate, Remaining КБЖУ, Smart Assistant & 4-Slot Timeline */}
      <DayBalanceWorkspace
        entryDate={selectedDate}
        defaultStatusForNew={selectedDate > todayISO ? "planned" : "eaten"}
        externalAddTrigger={addTrigger}
      />

      {/* Editorial Footer Strip: Progress Snapshot + Visual Harvard Hand-Measure Guide */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Progress Teaser */}
        <div className="ceramic-card flex flex-col justify-between rounded-[28px] p-6 sm:p-7 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9A9285]">
                Динамика тела
              </span>
              <Link
                href="/progress"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#3E6B48] hover:underline"
              >
                Графики
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#FAF8F4] p-4">
                <p className="text-xs text-[#6B655B]">Текущий вес</p>
                <p className="mt-1 font-display tabular-nums text-3xl font-semibold text-[#23201C]">
                  {metrics?.weightKg.current ?? user?.currentWeightKg ?? "—"}
                  <span className="ml-1 font-sans text-sm font-normal text-[#6B655B]">кг</span>
                </p>
                {metrics?.weightKg.totalDelta != null && (
                  <p className="mt-1 tabular-nums text-xs font-semibold text-[#3E6B48]">
                    {formatDelta(metrics.weightKg.totalDelta, "кг")} от старта
                  </p>
                )}
              </div>

              <div className="rounded-2xl bg-[#FAF8F4] p-4">
                <p className="text-xs text-[#6B655B]">Талия</p>
                <p className="mt-1 font-display tabular-nums text-3xl font-semibold text-[#23201C]">
                  {metrics?.waistCm.current ?? "—"}
                  <span className="ml-1 font-sans text-sm font-normal text-[#6B655B]">см</span>
                </p>
                {metrics?.waistCm.totalDelta != null && (
                  <p className="mt-1 tabular-nums text-xs font-semibold text-[#3E6B48]">
                    {formatDelta(metrics.waistCm.totalDelta, "см")} от старта
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#F1ECE3] pt-4">
            <p className="text-xs text-[#6B655B]">
              {reminderStatus?.settings.enabled
                ? `Напоминание: ${reminderStatus.scheduleSummaryRu.toLowerCase()}`
                : "Еженедельные напоминания выключены"}
            </p>
            <button
              type="button"
              onClick={() => openMeasurementModal(null)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E2DBCE] bg-white px-4 py-2 text-xs font-semibold text-[#23201C] transition hover:border-[#3E6B48] hover:text-[#3E6B48]"
            >
              <Scale className="h-3.5 w-3.5" />
              Записать замер
            </button>
          </div>
        </div>

        {/* Bespoke Overhead Harvard Plate Visual Guide */}
        <div className="ceramic-card overflow-hidden rounded-[28px] lg:col-span-7">
          <div className="grid h-full grid-cols-1 sm:grid-cols-12">
            <div className="relative min-h-[210px] bg-[#F5F1E9] sm:col-span-5">
              <img
                src="/images/harvard-plate-hero.png"
                alt="Пример сбалансированной гарвардской тарелки: половина овощей и зелени, четверть рыбы, четверть киноа и авокадо"
                className="h-full w-full object-cover object-center"
              />
            </div>
            <div className="flex flex-col justify-center p-6 sm:col-span-7 sm:p-7">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#3E6B48]">
                Памятка без кухонных весов
              </span>
              <h3 className="mt-1.5 font-display text-2xl font-semibold text-[#23201C]">
                Правило гарвардской тарелки
              </h3>
              <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#575148]">
                <li className="flex items-start gap-2.5">
                  <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#3E6B48]" />
                  <span>
                    <strong className="text-[#23201C]">½ тарелки — овощи, зелень и ягоды.</strong>{" "}
                    Ориентируйтесь на 1–2 ваших сжатых кулака в каждый основной приём пищи.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#C46347]" />
                  <span>
                    <strong className="text-[#23201C]">¼ тарелки — полезные белки.</strong>{" "}
                    Порция рыбы, птицы, яиц, творога или бобовых размером с вашу ладонь.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#C9922E]" />
                  <span>
                    <strong className="text-[#23201C]">¼ тарелки — сложные углеводы.</strong>{" "}
                    Горсть готовой гречки, киноа, бурого риса, батата или цельнозерновой хлеб.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#6D7A32]" />
                  <span>
                    <strong className="text-[#23201C]">Акцент — полезные жиры и вода.</strong>{" "}
                    1 большой палец оливкового масла, ½ авокадо или малая щепоть орехов.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function HomePage() {
  return (
    <AppShell>
      <TodayPageContent />
    </AppShell>
  );
}
