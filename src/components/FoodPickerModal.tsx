"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Hand, Plus, Search, Sparkles, X } from "lucide-react";
import type { FoodItemRow, MealStatus, MealType, PlateCategory } from "@/db/schema";
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  formatEntryPortionText,
  MEAL_META,
  MEAL_ORDER,
  PORTION_OPTIONS,
} from "@/lib/nutrition";

interface FoodPickerModalProps {
  open: boolean;
  onClose: () => void;
  entryDate: string;
  initialMealType: MealType;
  initialCategory?: PlateCategory | "all";
  initialStatus?: MealStatus;
  onAdded: (dayPayload: unknown, message: string) => void;
}

export function FoodPickerModal({
  open,
  onClose,
  entryDate,
  initialMealType,
  initialCategory = "all",
  initialStatus = "planned",
  onAdded,
}: FoodPickerModalProps) {
  const [catalog, setCatalog] = useState<FoodItemRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<PlateCategory | "all">(initialCategory);
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [status, setStatus] = useState<MealStatus>(initialStatus);
  const [selectedFood, setSelectedFood] = useState<FoodItemRow | null>(null);
  const [multiplier, setMultiplier] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);

  // Custom food creation mode
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState<PlateCategory>("vegetables_fruits");
  const [customUnit, setCustomUnit] = useState("");
  const [customKcal, setCustomKcal] = useState("");
  const [customProtein, setCustomProtein] = useState("");
  const [customFat, setCustomFat] = useState("");
  const [customCarbs, setCustomCarbs] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMealType(initialMealType);
    setCategory(initialCategory);
    setStatus(initialStatus);
    setSearch("");
    setSelectedFood(null);
    setMultiplier(1);
    setCreatingCustom(false);
    setError(null);
    if (initialCategory !== "all") {
      setCustomCategory(initialCategory);
    }

    let cancelled = false;
    setLoading(true);
    fetch("/api/foods")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data.items)) {
          setCatalog(data.items);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Не удалось загрузить список продуктов");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, initialMealType, initialCategory, initialStatus]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (q) {
        return (
          item.nameRu.toLowerCase().includes(q) ||
          item.portionUnitRu.toLowerCase().includes(q) ||
          item.portionHintRu.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalog, category, search]);

  if (!open) return null;

  const handleAddSelected = async () => {
    if (!selectedFood) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryDate,
          mealType,
          foodItemId: selectedFood.id,
          portionMultiplier: multiplier,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Не удалось добавить продукт");
        setSubmitting(false);
        return;
      }
      onAdded(
        data.day,
        `${selectedFood.nameRu} (${formatEntryPortionText(multiplier, selectedFood.portionUnitRu)}) — добавлено ${MEAL_META[mealType].dative}`
      );
      onClose();
    } catch {
      setError("Ошибка сети. Попробуйте ещё раз.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCustomFood = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (customName.trim().length < 2) {
      setError("Введите название блюда (минимум 2 символа).");
      return;
    }

    const toNum = (v: string) => {
      const n = Number(v.replace(",", ".").trim());
      return v.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : undefined;
    };

    setSubmitting(true);
    try {
      const createRes = await fetch("/api/foods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameRu: customName.trim(),
          category: customCategory,
          portionUnitRu: customUnit.trim() || undefined,
          kcalPerPortion: toNum(customKcal) !== undefined ? Math.round(toNum(customKcal)!) : undefined,
          proteinG: toNum(customProtein),
          fatG: toNum(customFat),
          carbsG: toNum(customCarbs),
        }),
      });
      const createdData = await createRes.json();
      if (!createRes.ok) {
        setError(createdData.error || "Не удалось сохранить продукт");
        setSubmitting(false);
        return;
      }

      const newFood: FoodItemRow = createdData.item;
      setCatalog((prev) => [newFood, ...prev]);

      // Also immediately add to the selected meal slot
      const mealRes = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryDate,
          mealType,
          foodItemId: newFood.id,
          portionMultiplier: 1,
          status,
        }),
      });
      const mealData = await mealRes.json();
      if (mealRes.ok) {
        onAdded(
          mealData.day,
          `Свой продукт «${newFood.nameRu}» сохранён и добавлен ${MEAL_META[mealType].dative}`
        );
        onClose();
      } else {
        setCreatingCustom(false);
        setSelectedFood(newFood);
      }
    } catch {
      setError("Ошибка сети при сохранении");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#23201C]/40 backdrop-blur-[3px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-fade-up flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#EAE5DC] bg-[#FAF8F4] shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="food-picker-title"
      >
        {/* Top header */}
        <div className="border-b border-[#EAE5DC] bg-white px-5 pb-4 pt-5 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EFE8] px-2.5 py-0.5 text-[11px] font-semibold text-[#6B655B]">
                  <Hand className="h-3 w-3 text-[#3E6B48]" />
                  Мера рукой · без весов
                </span>
              </div>
              <h2
                id="food-picker-title"
                className="mt-1.5 font-display text-2xl font-semibold text-[#23201C]"
              >
                Добавить на тарелку
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EAE5DC] bg-[#FAF8F4] text-[#6B655B] transition hover:text-[#23201C]"
              aria-label="Закрыть"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Meal slot & status selector row */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1 rounded-full bg-[#F3EFE8] p-1">
              {MEAL_ORDER.map((mt) => (
                <button
                  key={mt}
                  type="button"
                  onClick={() => setMealType(mt)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                    mealType === mt
                      ? "bg-white text-[#23201C] shadow-xs"
                      : "text-[#6B655B] hover:text-[#23201C]"
                  }`}
                >
                  {MEAL_META[mt].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-full border border-[#EAE5DC] bg-white p-1">
              <button
                type="button"
                onClick={() => setStatus("planned")}
                className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition ${
                  status === "planned"
                    ? "bg-[#23201C] text-[#FAF8F4]"
                    : "text-[#6B655B] hover:text-[#23201C]"
                }`}
              >
                В план
              </button>
              <button
                type="button"
                onClick={() => setStatus("eaten")}
                className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition ${
                  status === "eaten"
                    ? "bg-[#3E6B48] text-[#FAF8F4]"
                    : "text-[#6B655B] hover:text-[#23201C]"
                }`}
              >
                Съедено
              </button>
            </div>
          </div>
        </div>

        {creatingCustom ? (
          <form
            onSubmit={handleCreateCustomFood}
            className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#23201C]">
                Свой продукт или блюдо
              </h3>
              <button
                type="button"
                onClick={() => setCreatingCustom(false)}
                className="text-xs font-semibold text-[#3E6B48] hover:underline"
              >
                ← Вернуться к каталогу
              </button>
            </div>
            <p className="text-xs text-[#6B655B]">
              Достаточно указать название и сектор тарелки — примерные КБЖУ на одну визуальную порцию мы подставим автоматически.
            </p>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#23201C]">
                Название *
              </span>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Например: Сырники в духовке или запечённая тыква"
                className="w-full rounded-2xl border border-[#E2DBCE] bg-white px-4 py-3 text-sm text-[#23201C] outline-none focus:border-[#3E6B48]"
              />
            </label>

            <div>
              <span className="mb-2 block text-xs font-semibold text-[#23201C]">
                Сектор гарвардской тарелки
              </span>
              <div className="grid grid-cols-2 gap-2">
                {CATEGORY_ORDER.map((cat) => {
                  const meta = CATEGORY_META[cat];
                  const active = customCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCustomCategory(cat)}
                      className="flex items-center gap-2.5 rounded-2xl border p-3 text-left transition"
                      style={{
                        borderColor: active ? meta.color : "#EAE5DC",
                        backgroundColor: active ? meta.bgTint : "#FFFFFF",
                      }}
                    >
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-[#23201C]">
                          {meta.shortLabel}
                        </span>
                        <span className="block truncate text-[10.5px] text-[#6B655B]">
                          {meta.handGuide}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#23201C]">
                Визуальная порция (по желанию)
              </span>
              <input
                type="text"
                value={customUnit}
                onChange={(e) => setCustomUnit(e.target.value)}
                placeholder="Например: 1 ладонь, 2 шт., 1 пиала"
                className="w-full rounded-2xl border border-[#E2DBCE] bg-white px-4 py-2.5 text-sm text-[#23201C] outline-none focus:border-[#3E6B48]"
              />
            </label>

            <div className="rounded-2xl border border-[#EAE5DC] bg-white p-4">
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9A9285]">
                Примерные КБЖУ за 1 порцию (необязательно)
              </p>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: "Ккал", val: customKcal, set: setCustomKcal, ph: "авто" },
                  { label: "Белки, г", val: customProtein, set: setCustomProtein, ph: "авто" },
                  { label: "Жиры, г", val: customFat, set: setCustomFat, ph: "авто" },
                  { label: "Углев., г", val: customCarbs, set: setCustomCarbs, ph: "авто" },
                ].map((f) => (
                  <label key={f.label} className="block">
                    <span className="mb-1 block text-[11px] text-[#6B655B]">{f.label}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      placeholder={f.ph}
                      className="w-full rounded-xl border border-[#EAE5DC] bg-[#FAF8F4] px-2.5 py-2 tabular-nums text-xs font-medium text-[#23201C] outline-none focus:border-[#3E6B48] focus:bg-white"
                    />
                  </label>
                ))}
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-[#EFCFC3] bg-[#FDF4F0] px-3.5 py-2 text-xs text-[#B84A39]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#3E6B48] py-3 text-sm font-semibold text-[#FAF8F4] transition hover:bg-[#32583A] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {submitting ? "Сохраняю…" : "Сохранить и добавить на тарелку"}
            </button>
          </form>
        ) : (
          <>
            {/* Search & visual category selector */}
            <div className="space-y-3 px-5 pt-4 sm:px-6">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A9285]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Найти продукт: лосось, гречка, брокколи, творог…"
                    className="w-full rounded-full border border-[#E2DBCE] bg-white py-2.5 pl-10 pr-4 text-sm text-[#23201C] outline-none transition focus:border-[#3E6B48]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setCreatingCustom(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E2DBCE] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#23201C] transition hover:border-[#3E6B48] hover:text-[#3E6B48] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Свой продукт
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCategory("all")}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    category === "all"
                      ? "border-[#23201C] bg-[#23201C] text-[#FAF8F4]"
                      : "border-[#EAE5DC] bg-white text-[#6B655B] hover:text-[#23201C]"
                  }`}
                >
                  Все сектора
                </button>
                {CATEGORY_ORDER.map((cat) => {
                  const meta = CATEGORY_META[cat];
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className="inline-flex shrink-0 items-center gap-2 rounded-full border py-1 pl-1.5 pr-3.5 text-xs font-semibold transition"
                      style={{
                        borderColor: active ? meta.color : "#EAE5DC",
                        backgroundColor: active ? meta.bgTint : "#FFFFFF",
                        color: active ? meta.textColor : "#6B655B",
                      }}
                    >
                      {meta.image ? (
                        <img
                          src={meta.image}
                          alt=""
                          className="h-5 w-5 rounded-full object-cover"
                        />
                      ) : (
                        <span
                          className="ml-1.5 h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                      )}
                      {meta.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Food catalog scrollable list */}
            <div className="mt-3 flex-1 overflow-y-auto px-5 pb-4 sm:px-6">
              {loading ? (
                <div className="space-y-2.5 py-4">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className="h-16 animate-pulse rounded-2xl bg-[#EFEAE1]"
                    />
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DCD4C6] bg-white/70 p-8 text-center">
                  <Sparkles className="mx-auto h-6 w-6 text-[#9A9285]" />
                  <p className="mt-2 text-sm font-medium text-[#23201C]">
                    Ничего не найдено по запросу «{search}»
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomName(search);
                      setCreatingCustom(true);
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#3E6B48] px-4 py-2 text-xs font-semibold text-[#FAF8F4]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Добавить «{search || "свой продукт"}»
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {filtered.map((food) => {
                    const meta = CATEGORY_META[food.category];
                    const isSelected = selectedFood?.id === food.id;
                    return (
                      <button
                        key={food.id}
                        type="button"
                        onClick={() => {
                          setSelectedFood(food);
                          setMultiplier(1);
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left transition"
                        style={{
                          borderColor: isSelected ? meta.color : "#EAE5DC",
                          backgroundColor: isSelected ? meta.bgTint : "#FFFFFF",
                        }}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
                            style={{ backgroundColor: isSelected ? "#FFFFFF" : meta.bgTint }}
                          >
                            {food.icon}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#23201C]">
                              {food.nameRu}
                            </p>
                            <p className="truncate text-xs text-[#6B655B]">
                              <span style={{ color: meta.textColor }} className="font-medium">
                                {food.portionUnitRu}
                              </span>{" "}
                              · {food.portionHintRu}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <p className="text-xs font-semibold text-[#23201C]">
                            ~{food.kcalPerPortion} ккал
                          </p>
                          <p className="text-[11px] text-[#9A9285]">
                            Б {food.proteinG} · Ж {food.fatG} · У {food.carbsG}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom sticky hand-portion confirmation bar */}
            {selectedFood && (
              <div className="border-t border-[#EAE5DC] bg-white px-5 py-4 shadow-[0_-8px_24px_rgba(35,32,28,0.06)] sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#23201C]">
                      {selectedFood.icon} {selectedFood.nameRu}
                    </p>
                    <p className="tabular-nums text-xs text-[#6B655B]">
                      {formatEntryPortionText(multiplier, selectedFood.portionUnitRu)} · ~
                      {Math.round(selectedFood.kcalPerPortion * multiplier)} ккал (Б{" "}
                      {Math.round(selectedFood.proteinG * multiplier * 10) / 10} · Ж{" "}
                      {Math.round(selectedFood.fatG * multiplier * 10) / 10} · У{" "}
                      {Math.round(selectedFood.carbsG * multiplier * 10) / 10})
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="grid grid-cols-4 gap-1.5 sm:flex">
                    {PORTION_OPTIONS.map((opt) => {
                      const active = multiplier === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setMultiplier(opt.value)}
                          className={`rounded-xl border px-3 py-2 text-center transition ${
                            active
                              ? "border-[#23201C] bg-[#23201C] text-[#FAF8F4]"
                              : "border-[#E2DBCE] bg-[#FAF8F4] text-[#23201C] hover:border-[#23201C]/40"
                          }`}
                        >
                          <span className="block tabular-nums text-xs font-bold">
                            {opt.label}×
                          </span>
                          <span
                            className={`block text-[9.5px] ${
                              active ? "text-[#EAE5DC]" : "text-[#9A9285]"
                            }`}
                          >
                            {opt.hint.split(" ")[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleAddSelected}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#3E6B48] px-6 py-3 text-sm font-semibold text-[#FAF8F4] shadow-sm transition hover:bg-[#32583A] disabled:opacity-60 whitespace-nowrap"
                  >
                    <Check className="h-4 w-4" />
                    {submitting
                      ? "Добавляю…"
                      : status === "eaten"
                        ? "Отметить съеденным"
                        : `В план · ${MEAL_META[mealType].label.toLowerCase()}`}
                  </button>
                </div>

                {error && (
                  <p className="mt-2 text-xs font-medium text-[#B84A39]">{error}</p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
