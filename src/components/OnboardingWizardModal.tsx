"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Bell, Check, Sparkles, X } from "lucide-react";
import type { ActivityLevel, Gender, GoalType } from "@/db/schema";
import { WEEKDAYS_FULL } from "@/lib/date";
import { ACTIVITY_META, calculateDailyTargets, GOAL_META } from "@/lib/nutrition";

export interface PublicUser {
  id: number;
  email: string;
  name: string;
  isDemo: boolean;
  gender: Gender;
  age: number;
  heightCm: number;
  startWeightKg: number;
  currentWeightKg: number;
  targetWeightKg: number | null;
  activityLevel: ActivityLevel;
  goal: GoalType;
  targetWaterGlasses: number;
  onboardingCompleted: boolean;
}

interface OnboardingWizardModalProps {
  open: boolean;
  onClose: () => void;
  user: PublicUser | null;
  onCompleted: (message: string) => void;
}

const parseNum = (v: string, fallback: number) => {
  const n = Number(v.replace(",", ".").trim());
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const parseOpt = (v: string) => {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null;
};

export function OnboardingWizardModal({
  open,
  onClose,
  user,
  onCompleted,
}: OnboardingWizardModalProps) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [gender, setGender] = useState<Gender>("female");
  const [age, setAge] = useState("30");
  const [heightCm, setHeightCm] = useState("168");
  const [weightKg, setWeightKg] = useState("65");
  const [targetWeightKg, setTargetWeightKg] = useState("");
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("moderate");
  const [goal, setGoal] = useState<GoalType>("lose");
  const [waistCm, setWaistCm] = useState("");
  const [hipsCm, setHipsCm] = useState("");
  const [chestCm, setChestCm] = useState("");
  const [armCm, setArmCm] = useState("");
  const [thighCm, setThighCm] = useState("");
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [timeOfDay, setTimeOfDay] = useState("09:00");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    setStep(1);
    setError(null);
    setName(user.name);
    setGender(user.gender);
    setAge(String(user.age));
    setHeightCm(String(user.heightCm));
    setWeightKg(String(user.currentWeightKg));
    setTargetWeightKg(user.targetWeightKg ? String(user.targetWeightKg) : "");
    setActivityLevel(user.activityLevel);
    setGoal(user.goal);
  }, [open, user]);

  const previewTargets = useMemo(
    () =>
      calculateDailyTargets({
        gender,
        age: Math.round(parseNum(age, 30)),
        heightCm: parseNum(heightCm, 168),
        currentWeightKg: parseNum(weightKg, 65),
        activityLevel,
        goal,
      }),
    [gender, age, heightCm, weightKg, activityLevel, goal]
  );

  if (!open) return null;

  const handleFinish = async () => {
    setSaving(true);
    setError(null);
    try {
      const currentWeight = parseNum(weightKg, 65);
      const hasAnyCm = Boolean(waistCm || hipsCm || chestCm || armCm || thighCm);

      const profileRes = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || "Мой профиль",
          gender,
          age: Math.round(parseNum(age, 30)),
          heightCm: parseNum(heightCm, 168),
          currentWeightKg: currentWeight,
          targetWeightKg: parseOpt(targetWeightKg),
          activityLevel,
          goal,
          targetWaterGlasses: user?.targetWaterGlasses ?? 8,
          recordInitialMeasurement: hasAnyCm || currentWeight !== user?.currentWeightKg,
          waistCm: parseOpt(waistCm),
          hipsCm: parseOpt(hipsCm),
          chestCm: parseOpt(chestCm),
          armCm: parseOpt(armCm),
          thighCm: parseOpt(thighCm),
        }),
      });
      if (!profileRes.ok) {
        const d = await profileRes.json();
        throw new Error(d.error || "Ошибка сохранения");
      }

      await fetch("/api/reminders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: true,
          dayOfWeek,
          timeOfDay,
        }),
      });

      onCompleted(
        `Профиль обновлён! Ваш новый ориентир: ~${previewTargets.kcal} ккал (${previewTargets.proteinG} Б · ${previewTargets.fatG} Ж · ${previewTargets.carbsG} У).`
      );
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить параметры");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#23201C]/45 backdrop-blur-[3px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-fade-up max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[#EAE5DC] bg-[#FAF8F4] p-6 shadow-2xl sm:rounded-3xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#3E6B48]">
              Шаг {step} из 3 · Персональная настройка
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-[#23201C]">
              {step === 1 && "Исходные параметры"}
              {step === 2 && "Ритм жизни и цель"}
              {step === 3 && "Замеры тела и напоминания"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EAE5DC] bg-white text-[#6B655B]"
            aria-label="Закрыть"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-1.5 flex-1 rounded-full transition-colors"
              style={{ backgroundColor: i <= step ? "#3E6B48" : "#E5DFD3" }}
            />
          ))}
        </div>

        <div className="mt-6 space-y-4">
          {step === 1 && (
            <>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold">Как к вам обращаться?</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-2xl border border-[#E2DBCE] bg-white px-4 py-3 text-sm outline-none focus:border-[#3E6B48]"
                />
              </label>

              <div>
                <span className="mb-1.5 block text-xs font-semibold">Пол (для формулы обмена)</span>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { value: "female" as const, label: "Женский" },
                    { value: "male" as const, label: "Мужской" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setGender(opt.value)}
                      className={`rounded-2xl border py-3 text-sm font-semibold transition ${
                        gender === opt.value
                          ? "border-[#3E6B48] bg-[#EAF2EC] text-[#2D5235]"
                          : "border-[#EAE5DC] bg-white text-[#6B655B]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Возраст", value: age, set: setAge, suffix: "лет" },
                  { label: "Рост", value: heightCm, set: setHeightCm, suffix: "см" },
                  { label: "Вес сейчас", value: weightKg, set: setWeightKg, suffix: "кг" },
                  { label: "Желаемый", value: targetWeightKg, set: setTargetWeightKg, suffix: "кг" },
                ].map((f) => (
                  <label key={f.label} className="block">
                    <span className="mb-1 block text-xs font-semibold text-[#6B655B]">
                      {f.label}
                    </span>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={f.value}
                        onChange={(e) => f.set(e.target.value)}
                        className="w-full rounded-2xl border border-[#E2DBCE] bg-white py-2.5 pl-3.5 pr-9 tabular-nums text-sm font-semibold outline-none focus:border-[#3E6B48]"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-[#9A9285]">
                        {f.suffix}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <span className="mb-2 block text-xs font-semibold">Ваша цель</span>
                <div className="space-y-2">
                  {(Object.keys(GOAL_META) as GoalType[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGoal(g)}
                      className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${
                        goal === g
                          ? "border-[#3E6B48] bg-[#EAF2EC]"
                          : "border-[#EAE5DC] bg-white"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#23201C]">
                          {GOAL_META[g].label}
                        </p>
                        <p className="text-xs text-[#6B655B]">{GOAL_META[g].subtitle}</p>
                      </div>
                      {goal === g && <Check className="h-4 w-4 text-[#3E6B48]" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-2 block text-xs font-semibold">Уровень активности</span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(Object.keys(ACTIVITY_META) as ActivityLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setActivityLevel(lvl)}
                      className={`rounded-2xl border p-3 text-left transition ${
                        activityLevel === lvl
                          ? "border-[#3E6B48] bg-[#EAF2EC]"
                          : "border-[#EAE5DC] bg-white"
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#23201C]">
                        {ACTIVITY_META[lvl].label}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#6B655B]">
                        {ACTIVITY_META[lvl].description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="rounded-2xl border border-[#C8DEC9] bg-[#EAF2EC]/70 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#2D5235]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Ваш персональный ориентир в день
                </p>
                <div className="mt-2.5 grid grid-cols-4 gap-2 text-center tabular-nums">
                  {[
                    { k: "Ккал", v: `~${previewTargets.kcal}` },
                    { k: "Белки", v: `${previewTargets.proteinG} г` },
                    { k: "Жиры", v: `${previewTargets.fatG} г` },
                    { k: "Углеводы", v: `${previewTargets.carbsG} г` },
                  ].map((item) => (
                    <div key={item.k} className="rounded-xl bg-white/90 px-2 py-2">
                      <p className="text-sm font-bold text-[#23201C]">{item.v}</p>
                      <p className="text-[10.5px] text-[#6B655B]">{item.k}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#EAE5DC] bg-white p-4">
                <p className="mb-2.5 text-xs font-semibold text-[#23201C]">
                  Исходные замеры, см (можно пропустить и добавить позже)
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { label: "Талия", val: waistCm, set: setWaistCm },
                    { label: "Бёдра", val: hipsCm, set: setHipsCm },
                    { label: "Грудь", val: chestCm, set: setChestCm },
                    { label: "Рука", val: armCm, set: setArmCm },
                    { label: "Бедро", val: thighCm, set: setThighCm },
                  ].map((f) => (
                    <label key={f.label} className="block">
                      <span className="mb-1 block text-[11px] text-[#6B655B]">{f.label}</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={f.val}
                        onChange={(e) => f.set(e.target.value)}
                        placeholder="см"
                        className="w-full rounded-xl border border-[#EAE5DC] bg-[#FAF8F4] px-3 py-2 tabular-nums text-xs outline-none focus:border-[#3E6B48] focus:bg-white"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#EAE5DC] bg-white p-4">
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#23201C]">
                  <Bell className="h-3.5 w-3.5 text-[#C46347]" />
                  Когда напоминать о еженедельных замерах?
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(Number(e.target.value))}
                    className="rounded-xl border border-[#E2DBCE] bg-[#FAF8F4] px-3 py-2.5 text-xs font-semibold outline-none"
                  >
                    {WEEKDAYS_FULL.map((day, idx) => (
                      <option key={day} value={idx}>
                        {day}
                      </option>
                    ))}
                  </select>
                  <input
                    type="time"
                    value={timeOfDay}
                    onChange={(e) => setTimeOfDay(e.target.value)}
                    className="rounded-xl border border-[#E2DBCE] bg-[#FAF8F4] px-3 py-2.5 tabular-nums text-xs font-semibold outline-none"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {error && (
          <p className="mt-4 rounded-xl bg-[#FDF4F0] px-3.5 py-2 text-xs text-[#B84A39]">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-between">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E2DBCE] bg-white px-4 py-2.5 text-xs font-semibold text-[#6B655B]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Назад
            </button>
          ) : (
            <span />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#23201C] px-6 py-2.5 text-sm font-semibold text-[#FAF8F4] transition hover:bg-[#3A352E]"
            >
              Далее
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleFinish}
              className="inline-flex items-center gap-2 rounded-full bg-[#3E6B48] px-6 py-2.5 text-sm font-semibold text-[#FAF8F4] transition hover:bg-[#32583A] disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              {saving ? "Сохраняю…" : "Готово, рассчитать тарелку"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
