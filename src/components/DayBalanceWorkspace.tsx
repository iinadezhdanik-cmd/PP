"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Droplets,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { MealStatus, MealType, PlateCategory } from "@/db/schema";
import { pluralizeGlasses } from "@/lib/date";
import {
  CATEGORY_META,
  formatEntryPortionText,
  formatPortionMultiplier,
  MEAL_META,
  type DailyTargets,
  type DaySummary,
  type MealEntryWithFood,
  type SmartRecommendationPayload,
  type SmartSuggestion,
} from "@/lib/nutrition";
import { useAppShell } from "./AppShell";
import { FoodPickerModal } from "./FoodPickerModal";
import { HarvardPlateChart, MiniPlateRing } from "./HarvardPlateChart";

export interface DayPayload {
  date: string;
  targets: DailyTargets;
  entries: MealEntryWithFood[];
  summaryAll: DaySummary;
  summaryEaten: DaySummary;
  recommendations: SmartRecommendationPayload;
  hydration: {
    glasses: number;
    target: number;
  };
}

interface DayBalanceWorkspaceProps {
  entryDate: string;
  defaultStatusForNew?: MealStatus;
  showHydration?: boolean;
  onDayMutated?: () => void;
  externalAddTrigger?: { seq: number; mealType?: MealType; category?: PlateCategory | "all" };
}

const PORTION_CYCLE = [0.5, 1, 1.5, 2];

export function DayBalanceWorkspace({
  entryDate,
  defaultStatusForNew = "planned",
  showHydration = true,
  onDayMutated,
  externalAddTrigger,
}: DayBalanceWorkspaceProps) {
  const { showToast, subscribeDataChange } = useAppShell();
  const [data, setData] = useState<DayPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"all" | "eaten">("all");
  const [addingSuggestionId, setAddingSuggestionId] = useState<string | null>(null);
  const [busyEntryId, setBusyEntryId] = useState<number | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMealType, setPickerMealType] = useState<MealType>("dinner");
  const [pickerCategory, setPickerCategory] = useState<PlateCategory | "all">("all");

  const loadDay = useCallback(async () => {
    try {
      const res = await fetch(`/api/meals?date=${entryDate}`, { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as DayPayload;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [entryDate]);

  useEffect(() => {
    setLoading(true);
    loadDay();
  }, [loadDay]);

  useEffect(() => {
    return subscribeDataChange(() => {
      loadDay();
    });
  }, [subscribeDataChange, loadDay]);

  useEffect(() => {
    if (externalAddTrigger && externalAddTrigger.seq > 0) {
      setPickerMealType(externalAddTrigger.mealType ?? "dinner");
      setPickerCategory(externalAddTrigger.category ?? "all");
      setPickerOpen(true);
    }
  }, [externalAddTrigger]);

  const openPicker = (mealType: MealType, category: PlateCategory | "all" = "all") => {
    setPickerMealType(mealType);
    setPickerCategory(category);
    setPickerOpen(true);
  };

  const pickSmartSlotForCategory = (cat: PlateCategory): MealType => {
    if (!data) return "dinner";
    const rec = data.recommendations.suggestions.find((s) => s.category === cat);
    if (rec) return rec.targetMealType;
    const emptyDinner = data.summaryAll.mealSlots.find(
      (s) => s.mealType === "dinner" && s.entries.length === 0
    );
    if (emptyDinner) return "dinner";
    const emptyLunch = data.summaryAll.mealSlots.find(
      (s) => s.mealType === "lunch" && s.entries.length === 0
    );
    if (emptyLunch) return "lunch";
    const emptyBreakfast = data.summaryAll.mealSlots.find(
      (s) => s.mealType === "breakfast" && s.entries.length === 0
    );
    if (emptyBreakfast) return "breakfast";
    return "snack";
  };

  const handleToggleStatus = async (entry: MealEntryWithFood) => {
    setBusyEntryId(entry.id);
    const nextStatus: MealStatus = entry.status === "eaten" ? "planned" : "eaten";
    try {
      const res = await fetch(`/api/meals/${entry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        const json = await res.json();
        setData(json.day);
        onDayMutated?.();
      }
    } finally {
      setBusyEntryId(null);
    }
  };

  const handleCyclePortion = async (entry: MealEntryWithFood) => {
    setBusyEntryId(entry.id);
    const idx = PORTION_CYCLE.indexOf(entry.portionMultiplier);
    const nextMultiplier = PORTION_CYCLE[(idx + 1) % PORTION_CYCLE.length];
    try {
      const res = await fetch(`/api/meals/${entry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portionMultiplier: nextMultiplier }),
      });
      if (res.ok) {
        const json = await res.json();
        setData(json.day);
        onDayMutated?.();
      }
    } finally {
      setBusyEntryId(null);
    }
  };

  const handleDeleteEntry = async (entry: MealEntryWithFood) => {
    setBusyEntryId(entry.id);
    try {
      const res = await fetch(`/api/meals/${entry.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        const json = await res.json();
        setData(json.day);
        showToast(`Убрали «${entry.food.nameRu}» из рациона`);
        onDayMutated?.();
      }
    } finally {
      setBusyEntryId(null);
    }
  };

  const handleAcceptSuggestion = async (suggestion: SmartSuggestion) => {
    setAddingSuggestionId(suggestion.id);
    try {
      const res = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryDate,
          mealType: suggestion.targetMealType,
          foodItemId: suggestion.food.id,
          portionMultiplier: suggestion.portionMultiplier,
          status: "planned",
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setData(json.day);
        showToast(
          `Добавили «${suggestion.food.nameRu}» ${MEAL_META[suggestion.targetMealType].dative}`
        );
        onDayMutated?.();
      }
    } finally {
      setAddingSuggestionId(null);
    }
  };

  const handleSetHydration = async (targetGlass: number) => {
    if (!data) return;
    const next = data.hydration.glasses === targetGlass ? targetGlass - 1 : targetGlass;
    const clamped = Math.max(0, Math.min(16, next));
    setData((prev) =>
      prev ? { ...prev, hydration: { ...prev.hydration, glasses: clamped } } : prev
    );
    await fetch("/api/hydration", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entryDate, glasses: clamped }),
    });
  };

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="ceramic-card h-[390px] animate-pulse rounded-[32px] bg-white/80" />
        <div className="h-44 animate-pulse rounded-[28px] bg-[#EFEAE0]" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-[28px] bg-white/80" />
          ))}
        </div>
      </div>
    );
  }

  const summary = mode === "eaten" ? data.summaryEaten : data.summaryAll;
  const { targets, recommendations } = data;

  const macroRows = [
    {
      key: "protein",
      label: "Белки",
      current: summary.totals.proteinG,
      target: targets.proteinG,
      remaining: summary.remaining.proteinG,
      over: summary.overBy.proteinG,
      color: "#C46347",
      track: "#FAEEEA",
    },
    {
      key: "fat",
      label: "Жиры",
      current: summary.totals.fatG,
      target: targets.fatG,
      remaining: summary.remaining.fatG,
      over: summary.overBy.fatG,
      color: "#6D7A32",
      track: "#F1F3E6",
    },
    {
      key: "carbs",
      label: "Углеводы",
      current: summary.totals.carbsG,
      target: targets.carbsG,
      remaining: summary.remaining.carbsG,
      over: summary.overBy.carbsG,
      color: "#C9922E",
      track: "#FBF4E4",
    },
  ];

  const vegShare = summary.sectors.vegetables_fruits.sharePct;
  const protShare = summary.sectors.proteins.sharePct;
  const carbShare = summary.sectors.complex_carbs.sharePct;

  return (
    <div className="space-y-6">
      {/* HERO TWO-COLUMN HARVARD PLATE & REMAINING КБЖУ CARD */}
      <section className="ceramic-card animate-fade-up rounded-[32px] p-6 sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left: Ceramic Harvard Plate SVG */}
          <div className="flex flex-col items-center lg:col-span-5">
            <HarvardPlateChart
              sectors={summary.sectors}
              balanceScore={summary.balanceScore}
              onSelectCategory={(cat) => openPicker(pickSmartSlotForCategory(cat), cat)}
            />
          </div>

          {/* Right: Remaining КБЖУ & Proportions */}
          <div className="flex flex-col justify-between space-y-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9A9285]">
                Ориентир на день без взвешивания
              </span>
              <div className="inline-flex rounded-full bg-[#F3EFE8] p-1">
                <button
                  type="button"
                  onClick={() => setMode("all")}
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold transition whitespace-nowrap ${
                    mode === "all"
                      ? "bg-white text-[#23201C] shadow-xs"
                      : "text-[#6B655B] hover:text-[#23201C]"
                  }`}
                >
                  План + съедено
                </button>
                <button
                  type="button"
                  onClick={() => setMode("eaten")}
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold transition whitespace-nowrap ${
                    mode === "eaten"
                      ? "bg-white text-[#23201C] shadow-xs"
                      : "text-[#6B655B] hover:text-[#23201C]"
                  }`}
                >
                  Только съедено
                </button>
              </div>
            </div>

            {/* Calm editorial hero calorie figure */}
            <div>
              {summary.overBy.kcal > 90 ? (
                <>
                  <p className="text-xs font-semibold text-[#8F6519]">
                    Слегка выше ориентира
                  </p>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-display tabular-nums text-4xl font-semibold tracking-[-0.02em] text-[#23201C] sm:text-5xl">
                      +{summary.overBy.kcal}
                    </span>
                    <span className="text-base font-medium text-[#6B655B]">
                      ккал сверх плана
                    </span>
                  </div>
                </>
              ) : summary.remaining.kcal <= 80 && summary.totals.kcal > 0 ? (
                <>
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3E6B48]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Дневной ориентир закрыт
                  </p>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-display tabular-nums text-4xl font-semibold tracking-[-0.02em] text-[#23201C] sm:text-5xl">
                      ~{summary.totals.kcal}
                    </span>
                    <span className="text-base font-medium text-[#6B655B]">
                      из {targets.kcal} ккал
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold text-[#6B655B]">
                    Нужно добрать до конца дня
                  </p>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-display tabular-nums text-4xl font-semibold tracking-[-0.02em] text-[#23201C] sm:text-5xl">
                      ~{summary.remaining.kcal}
                    </span>
                    <span className="text-base font-medium text-[#6B655B]">
                      ккал из {targets.kcal}
                    </span>
                  </div>
                </>
              )}
              <p className="mt-1.5 tabular-nums text-xs text-[#9A9285]">
                Сейчас в {mode === "eaten" ? "съеденном" : "рационе"}: ~{summary.totals.kcal} ккал · клетчатка {summary.totals.fiberG} из {targets.fiberG} г
              </p>
            </div>

            {/* Slender КБЖУ bars */}
            <div className="space-y-4">
              {macroRows.map((m) => {
                const pct = Math.min(100, Math.round((m.current / Math.max(1, m.target)) * 100));
                return (
                  <div key={m.key}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: m.color }}
                        />
                        <span className="font-semibold text-[#23201C]">{m.label}</span>
                        <span className="tabular-nums text-[#9A9285]">
                          ~{m.current} / {m.target} г
                        </span>
                      </div>
                      <span className="tabular-nums font-semibold" style={{ color: m.remaining <= 5 ? "#3E6B48" : "#6B655B" }}>
                        {m.remaining > 5
                          ? `добрать ${m.remaining} г`
                          : m.over > 12
                            ? `+${m.over} г`
                            : "в норме"}
                      </span>
                    </div>
                    <div
                      className="h-2.5 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: m.track }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{ width: `${pct}%`, backgroundColor: m.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Plate ratio comparison line */}
            <div className="rounded-2xl border border-[#EAE5DC] bg-[#FAF8F4] px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                <span className="font-semibold text-[#23201C]">
                  Фактическая доля на тарелке
                </span>
                <span className="tabular-nums text-[#6B655B]">
                  {summary.totalCoreUnits > 0
                    ? `Овощи ${vegShare}% · Белки ${protShare}% · Углеводы ${carbShare}%`
                    : "Пока пусто — идеал 50% · 25% · 25%"}
                </span>
              </div>
              <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-[#EAE5DC]">
                {summary.totalCoreUnits > 0 && (
                  <>
                    <div
                      className="h-full bg-[#3E6B48] transition-all duration-500"
                      style={{ width: `${vegShare}%` }}
                    />
                    <div
                      className="h-full bg-[#C46347] transition-all duration-500"
                      style={{ width: `${protShare}%` }}
                    />
                    <div
                      className="h-full bg-[#C9922E] transition-all duration-500"
                      style={{ width: `${carbShare}%` }}
                    />
                  </>
                )}
              </div>
            </div>

            {/* Subtle hydration tracker */}
            {showHydration && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <Droplets className="h-4 w-4 text-[#4A7B9D]" strokeWidth={1.9} />
                  <span className="text-xs font-semibold text-[#23201C]">
                    Вода
                  </span>
                  <span className="tabular-nums text-xs text-[#6B655B]">
                    {data.hydration.glasses} из {pluralizeGlasses(data.hydration.target)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: data.hydration.target }, (_, i) => {
                    const glassNum = i + 1;
                    const filled = glassNum <= data.hydration.glasses;
                    return (
                      <button
                        key={glassNum}
                        type="button"
                        onClick={() => handleSetHydration(glassNum)}
                        aria-label={`Отметить ${glassNum} стакан воды`}
                        className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                          filled
                            ? "border-[#4A7B9D] bg-[#4A7B9D] text-white"
                            : "border-[#D9E5EE] bg-[#EAF2F7]/65 text-[#4A7B9D]/45 hover:border-[#4A7B9D]"
                        }`}
                      >
                        <Droplets className="h-3.5 w-3.5" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* QUICK HARVARD SECTOR STRIP (50 / 25 / 25 WITH CERAMIC IMAGERY) */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Сектора гарвардской тарелки">
        {(["vegetables_fruits", "proteins", "complex_carbs"] as PlateCategory[]).map((cat) => {
          const meta = CATEGORY_META[cat];
          const sec = summary.sectors[cat];
          const unitWord =
            cat === "vegetables_fruits"
              ? "кулаков"
              : cat === "proteins"
                ? "ладоней"
                : "горстей";
          const pct = Math.min(100, sec.fillPct);
          return (
            <button
              key={cat}
              type="button"
              onClick={() => openPicker(pickSmartSlotForCategory(cat), cat)}
              className="ceramic-card group flex items-center gap-3.5 rounded-[24px] p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#D5CEC1]"
            >
              {meta.image && (
                <img
                  src={meta.image}
                  alt={meta.label}
                  className="h-14 w-14 shrink-0 rounded-2xl object-cover ring-1 ring-[#EAE5DC]"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-bold text-[#23201C]">
                    {meta.shortLabel}
                  </p>
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 tabular-nums text-[10.5px] font-semibold"
                    style={{ backgroundColor: meta.bgTint, color: meta.textColor }}
                  >
                    {meta.targetSharePct}%
                  </span>
                </div>
                <p className="mt-0.5 tabular-nums text-xs text-[#6B655B]">
                  {String(sec.units).replace(".", ",")} из{" "}
                  {String(sec.targetUnits).replace(".", ",")} {unitWord}
                </p>
                <div
                  className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: meta.bgTint }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: meta.color }}
                  />
                </div>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#EAE5DC] bg-[#FAF8F4] text-[#6B655B] transition group-hover:border-[#3E6B48] group-hover:bg-[#3E6B48] group-hover:text-white">
                <Plus className="h-3.5 w-3.5" />
              </span>
            </button>
          );
        })}
      </section>

      {/* SMART RECOMMENDATION ASSISTANT PANEL */}
      <section className="animate-fade-up rounded-[28px] border border-[#DCE6DD] bg-gradient-to-br from-[#F4F8F4] via-[#FAF8F4] to-[#F9F4EA] p-5 sm:p-7">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#2D5235] shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-[#3E6B48]" />
              Умный помощник тарелки
            </span>
            <h2 className="mt-2.5 font-display text-xl font-semibold text-[#23201C] sm:text-2xl">
              {recommendations.headline}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#6B655B] sm:text-[13px]">
              {recommendations.subline}
            </p>
          </div>
        </div>

        {/* Concise per-meal observations */}
        {recommendations.mealTips.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-2">
            {recommendations.mealTips.map((tip) => (
              <span
                key={tip.mealType}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DFD3] bg-white/80 px-3 py-1 text-[11.5px] font-medium text-[#5A544B]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#C9922E]" />
                {tip.message}
              </span>
            ))}
          </div>
        )}

        {/* Actionable one-click suggestion cards */}
        {recommendations.suggestions.length > 0 && (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recommendations.suggestions.map((sug) => {
              const meta = CATEGORY_META[sug.category];
              const isAdding = addingSuggestionId === sug.id;
              return (
                <div
                  key={sug.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#EAE5DC] bg-white/95 p-4 transition hover:border-[#D5CEC1] hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold"
                        style={{
                          backgroundColor: meta.bgTint,
                          color: meta.textColor,
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                        {meta.shortLabel}
                      </span>
                      <span className="text-base">{sug.food.icon}</span>
                    </div>
                    <h3 className="mt-2.5 text-sm font-semibold leading-snug text-[#23201C]">
                      {sug.food.nameRu}
                    </h3>
                    <p className="mt-1 text-xs font-medium" style={{ color: meta.textColor }}>
                      {formatEntryPortionText(sug.portionMultiplier, sug.food.portionUnitRu)}
                    </p>
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#6B655B]">
                      {sug.reason}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#F1ECE3] pt-3">
                    <span className="tabular-nums text-[11px] font-medium text-[#9A9285]">
                      ~{sug.estimatedKcal} ккал · Б {sug.estimatedProteinG}
                    </span>
                    <button
                      type="button"
                      disabled={isAdding}
                      onClick={() => handleAcceptSuggestion(sug)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#3E6B48] px-3 py-1.5 text-[11.5px] font-semibold text-[#FAF8F4] transition hover:bg-[#315639] disabled:opacity-60 whitespace-nowrap"
                    >
                      <Plus className="h-3 w-3" />
                      {isAdding ? "…" : MEAL_META[sug.targetMealType].label}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4-SLOT INTERACTIVE MEAL TIMELINE */}
      <section aria-label="Приёмы пищи">
        <div className="mb-3.5 flex items-baseline justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-[#23201C]">
            Рацион по приёмам пищи
          </h2>
          <p className="text-xs text-[#9A9285]">
            Нажмите на кружок, чтобы отметить съеденным · на «1×», чтобы изменить размер порции
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {data.summaryAll.mealSlots.map((slot) => {
            const meta = MEAL_META[slot.mealType];
            return (
              <div
                key={slot.mealType}
                className="ceramic-card flex flex-col justify-between rounded-[28px] p-5 sm:p-6"
              >
                <div>
                  {/* Slot card header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <MiniPlateRing
                        hasVeggies={slot.unitsByCategory.vegetables_fruits > 0}
                        hasProteins={slot.unitsByCategory.proteins > 0}
                        hasCarbs={slot.unitsByCategory.complex_carbs > 0}
                        size={38}
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-xl font-semibold text-[#23201C]">
                            {meta.label}
                          </h3>
                          {slot.totals.kcal > 0 && (
                            <span className="tabular-nums text-xs font-medium text-[#9A9285]">
                              ~{slot.totals.kcal} ккал
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#6B655B]">{slot.balanceLabel}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openPicker(slot.mealType, "all")}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E2DBCE] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#23201C] transition hover:border-[#3E6B48] hover:bg-[#EAF2EC] hover:text-[#2D5235] whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Добавить
                    </button>
                  </div>

                  {/* Missing quick pills for main meals with partial plan */}
                  {slot.entries.length > 0 &&
                    slot.mealType !== "snack" &&
                    slot.missingCategories.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        {slot.missingCategories.map((cat) => {
                          const cMeta = CATEGORY_META[cat];
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => openPicker(slot.mealType, cat)}
                              className="inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-0.5 text-[11px] font-medium transition hover:opacity-85"
                              style={{
                                borderColor: cMeta.color,
                                color: cMeta.textColor,
                                backgroundColor: `${cMeta.bgTint}90`,
                              }}
                            >
                              <Plus className="h-2.5 w-2.5" />
                              {cMeta.shortLabel.toLowerCase()}
                            </button>
                          );
                        })}
                      </div>
                    )}

                  {/* Food entries list */}
                  <div className="mt-4">
                    {slot.entries.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => openPicker(slot.mealType, "all")}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#DFD8CA] bg-[#FAF8F4]/70 py-7 text-xs font-medium text-[#8C8477] transition hover:border-[#3E6B48]/60 hover:bg-[#EAF2EC]/40 hover:text-[#2D5235]"
                      >
                        <Plus className="h-4 w-4" />
                        Запланировать {meta.label.toLowerCase()} ({meta.timeHint})
                      </button>
                    ) : (
                      <ul className="divide-y divide-[#F2EDE4]">
                        {slot.entries.map((entry) => {
                          const cMeta = CATEGORY_META[entry.food.category];
                          const isEaten = entry.status === "eaten";
                          const isBusy = busyEntryId === entry.id;
                          const estKcal = Math.round(
                            entry.food.kcalPerPortion * entry.portionMultiplier
                          );

                          return (
                            <li
                              key={entry.id}
                              className={`group flex items-center justify-between gap-2.5 py-2.5 transition ${
                                isBusy ? "opacity-55" : ""
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleToggleStatus(entry)}
                                  aria-label={
                                    isEaten
                                      ? `Вернуть «${entry.food.nameRu}» в план`
                                      : `Отметить «${entry.food.nameRu}» съеденным`
                                  }
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                                    isEaten
                                      ? "border-[#3E6B48] bg-[#3E6B48] text-white"
                                      : "border-[#CEC6B8] bg-white text-transparent hover:border-[#3E6B48]"
                                  }`}
                                >
                                  <Check className="h-3 w-3" strokeWidth={2.8} />
                                </button>

                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: cMeta.color }}
                                  title={cMeta.label}
                                />

                                <div className="min-w-0">
                                  <p
                                    className={`truncate text-sm font-medium ${
                                      isEaten ? "text-[#23201C]" : "text-[#4D473F]"
                                    }`}
                                  >
                                    <span className="mr-1.5">{entry.food.icon}</span>
                                    {entry.food.nameRu}
                                  </p>
                                  <p className="truncate text-[11.5px] text-[#8C8477]">
                                    {formatEntryPortionText(
                                      entry.portionMultiplier,
                                      entry.food.portionUnitRu
                                    )}
                                    {!isEaten && (
                                      <span className="ml-1.5 rounded-full bg-[#F3EFE8] px-1.5 py-0.2 text-[10px] font-semibold text-[#7A7368]">
                                        план
                                      </span>
                                    )}
                                  </p>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleCyclePortion(entry)}
                                  title="Нажмите, чтобы изменить размер порции"
                                  className="rounded-lg border border-[#EAE5DC] bg-[#FAF8F4] px-2 py-0.5 tabular-nums text-[11px] font-semibold text-[#5E584E] transition hover:border-[#23201C]/40 hover:text-[#23201C]"
                                >
                                  {formatPortionMultiplier(entry.portionMultiplier)}×
                                </button>
                                <span className="w-14 text-right tabular-nums text-xs text-[#6B655B]">
                                  ~{estKcal}
                                </span>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDeleteEntry(entry)}
                                  aria-label={`Удалить «${entry.food.nameRu}»`}
                                  className="rounded-full p-1 text-[#B5ADA0] transition hover:bg-[#FDF4F0] hover:text-[#B84A39]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>

                {slot.entries.length > 0 && (
                  <div className="mt-3 flex items-center justify-between border-t border-[#F2EDE4] pt-2.5 tabular-nums text-[11px] text-[#9A9285]">
                    <span>
                      Б {slot.totals.proteinG} г · Ж {slot.totals.fatG} г · У{" "}
                      {slot.totals.carbsG} г
                    </span>
                    <span>
                      {slot.entries.filter((e) => e.status === "eaten").length} из{" "}
                      {slot.entries.length} съедено
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <FoodPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        entryDate={entryDate}
        initialMealType={pickerMealType}
        initialCategory={pickerCategory}
        initialStatus={defaultStatusForNew}
        onAdded={(updatedDay, message) => {
          setData(updatedDay as DayPayload);
          showToast(message);
          onDayMutated?.();
        }}
      />
    </div>
  );
}
