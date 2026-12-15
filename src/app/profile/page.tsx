"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellRing,
  Check,
  LogOut,
  RotateCcw,
  Sparkles,
  UserPlus,
} from "lucide-react";
import type { ActivityLevel, Gender, GoalType } from "@/db/schema";
import { AppShell, useAppShell } from "@/components/AppShell";
import { formatRussianDate, WEEKDAYS_FULL } from "@/lib/date";
import { ACTIVITY_META, calculateDailyTargets, GOAL_META } from "@/lib/nutrition";

const toNum = (v: string, fallback: number) => {
  const n = Number(v.replace(",", ".").trim());
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const toOpt = (v: string) => {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null;
};

function ProfilePageContent() {
  const router = useRouter();
  const { user, reminderStatus, refreshShell, showToast } = useAppShell();

  const [name, setName] = useState("");
  const [gender, setGender] = useState<Gender>("female");
  const [age, setAge] = useState("31");
  const [heightCm, setHeightCm] = useState("168");
  const [startWeightKg, setStartWeightKg] = useState("68.4");
  const [currentWeightKg, setCurrentWeightKg] = useState("65.8");
  const [targetWeightKg, setTargetWeightKg] = useState("62");
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("moderate");
  const [goal, setGoal] = useState<GoalType>("lose");
  const [targetWaterGlasses, setTargetWaterGlasses] = useState("8");
  const [savingProfile, setSavingProfile] = useState(false);

  // Reminder settings
  const [remEnabled, setRemEnabled] = useState(true);
  const [remDay, setRemDay] = useState(1);
  const [remTime, setRemTime] = useState("09:00");
  const [browserPush, setBrowserPush] = useState(false);
  const [browserPerm, setBrowserPerm] = useState<string>("default");
  const [savingRem, setSavingRem] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setGender(user.gender);
    setAge(String(user.age));
    setHeightCm(String(user.heightCm));
    setStartWeightKg(String(user.startWeightKg));
    setCurrentWeightKg(String(user.currentWeightKg));
    setTargetWeightKg(user.targetWeightKg != null ? String(user.targetWeightKg) : "");
    setActivityLevel(user.activityLevel);
    setGoal(user.goal);
    setTargetWaterGlasses(String(user.targetWaterGlasses));
  }, [user]);

  useEffect(() => {
    if (!reminderStatus) return;
    setRemEnabled(reminderStatus.settings.enabled);
    setRemDay(reminderStatus.settings.dayOfWeek);
    setRemTime(reminderStatus.settings.timeOfDay);
    setBrowserPush(reminderStatus.settings.browserPushEnabled);
  }, [reminderStatus]);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setBrowserPerm(Notification.permission);
    }
  }, []);

  const liveTargets = useMemo(
    () =>
      calculateDailyTargets({
        gender,
        age: Math.round(toNum(age, 30)),
        heightCm: toNum(heightCm, 168),
        currentWeightKg: toNum(currentWeightKg, 65),
        activityLevel,
        goal,
      }),
    [gender, age, heightCm, currentWeightKg, activityLevel, goal]
  );

  const bmi = useMemo(() => {
    const h = toNum(heightCm, 168) / 100;
    const w = toNum(currentWeightKg, 65);
    return Math.round((w / (h * h)) * 10) / 10;
  }, [heightCm, currentWeightKg]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || "Пользователь",
          gender,
          age: Math.round(toNum(age, 30)),
          heightCm: toNum(heightCm, 168),
          startWeightKg: toNum(startWeightKg, 65),
          currentWeightKg: toNum(currentWeightKg, 65),
          targetWeightKg: toOpt(targetWeightKg),
          activityLevel,
          goal,
          targetWaterGlasses: Math.max(
            3,
            Math.min(16, Math.round(toNum(targetWaterGlasses, 8)))
          ),
        }),
      });
      if (res.ok) {
        await refreshShell();
        showToast(
          `Исходные данные сохранены · новая норма ~${liveTargets.kcal} ккал`
        );
      } else {
        const d = await res.json();
        showToast(d.error || "Проверьте значения");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveReminders = async (extra?: {
    sendTestNotification?: boolean;
    clearSnooze?: boolean;
  }) => {
    setSavingRem(true);
    try {
      const res = await fetch("/api/reminders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: remEnabled,
          dayOfWeek: remDay,
          timeOfDay: remTime,
          browserPushEnabled: browserPush,
          ...extra,
        }),
      });
      if (res.ok) {
        await refreshShell();
        if (extra?.sendTestNotification) {
          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            new Notification("Тарелка — пора сделать замер", {
              body: `Еженедельное напоминание: ${WEEKDAYS_FULL[remDay].toLowerCase()}, ${remTime}`,
            });
          }
          showToast("Тестовое уведомление отправлено в колокольчик");
        } else {
          showToast(
            remEnabled
              ? `Напоминание сохранено: ${WEEKDAYS_FULL[remDay].toLowerCase()}, ${remTime}`
              : "Еженедельные напоминания выключены"
          );
        }
      }
    } finally {
      setSavingRem(false);
    }
  };

  const handleEnableBrowserNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      showToast("Этот браузер не поддерживает системные push-уведомления");
      return;
    }
    const perm = await Notification.requestPermission();
    setBrowserPerm(perm);
    if (perm === "granted") {
      setBrowserPush(true);
      await fetch("/api/reminders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ browserPushEnabled: true }),
      });
      await refreshShell();
      showToast("Уведомления в браузере разрешены");
    } else {
      showToast("Доступ к уведомлениям закрыт — останутся напоминания внутри приложения");
    }
  };

  const handleResetDemo = async () => {
    setResettingDemo(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset: true }),
      });
      if (res.ok) {
        await refreshShell();
        showToast("Демо-профиль восстановлен в исходное состояние");
      }
    } finally {
      setResettingDemo(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/auth");
  };

  return (
    <div className="space-y-7">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#3E6B48]">
          Личные настройки
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-[-0.02em] text-[#23201C] sm:text-4xl">
          Профиль и оповещения
        </h1>
        <p className="mt-1 text-sm text-[#6B655B]">
          Укажите вес, рост, возраст и ритм жизни — мы пересчитаем норму КБЖУ и количество визуальных порций тарелки.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left main column */}
        <div className="space-y-6 lg:col-span-7">
          {/* Baseline parameters form */}
          <form
            onSubmit={handleSaveProfile}
            className="ceramic-card space-y-5 rounded-[28px] p-6 sm:p-7"
          >
            <h2 className="font-display text-2xl font-semibold text-[#23201C]">
              Исходные данные
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#23201C]">
                  Имя
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-2xl border border-[#E2DBCE] bg-[#FAF8F4] px-4 py-2.5 text-sm font-medium outline-none transition focus:border-[#3E6B48] focus:bg-white"
                />
              </label>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-[#23201C]">
                  Пол
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: "female" as const, label: "Женский" },
                    { value: "male" as const, label: "Мужской" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setGender(opt.value)}
                      className={`rounded-2xl border py-2.5 text-xs font-semibold transition ${
                        gender === opt.value
                          ? "border-[#3E6B48] bg-[#EAF2EC] text-[#2D5235]"
                          : "border-[#EAE5DC] bg-[#FAF8F4] text-[#6B655B]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
              {[
                { label: "Возраст, лет", val: age, set: setAge },
                { label: "Рост, см", val: heightCm, set: setHeightCm },
                { label: "Норма воды, стак.", val: targetWaterGlasses, set: setTargetWaterGlasses },
                { label: "Начальный вес, кг", val: startWeightKg, set: setStartWeightKg },
                { label: "Текущий вес, кг", val: currentWeightKg, set: setCurrentWeightKg },
                { label: "Целевой вес, кг", val: targetWeightKg, set: setTargetWeightKg },
              ].map((f) => (
                <label key={f.label} className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#6B655B]">
                    {f.label}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={f.val}
                    onChange={(e) => f.set(e.target.value)}
                    className="w-full rounded-2xl border border-[#E2DBCE] bg-[#FAF8F4] px-3.5 py-2.5 tabular-nums text-sm font-semibold text-[#23201C] outline-none transition focus:border-[#3E6B48] focus:bg-white"
                  />
                </label>
              ))}
            </div>

            <div>
              <span className="mb-2 block text-xs font-semibold text-[#23201C]">
                Цель питания
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(Object.keys(GOAL_META) as GoalType[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGoal(g)}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      goal === g
                        ? "border-[#3E6B48] bg-[#EAF2EC]"
                        : "border-[#EAE5DC] bg-[#FAF8F4]/70 hover:bg-white"
                    }`}
                  >
                    <p className="text-xs font-bold text-[#23201C]">
                      {GOAL_META[g].label}
                    </p>
                    <p className="mt-1 text-[11px] leading-snug text-[#6B655B]">
                      {GOAL_META[g].subtitle}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#23201C]">
                Физическая активность
              </span>
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                className="w-full rounded-2xl border border-[#E2DBCE] bg-[#FAF8F4] px-4 py-3 text-sm font-medium text-[#23201C] outline-none focus:border-[#3E6B48] focus:bg-white"
              >
                {(Object.keys(ACTIVITY_META) as ActivityLevel[]).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {ACTIVITY_META[lvl].label} — {ACTIVITY_META[lvl].description}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-full bg-[#3E6B48] px-6 py-3 text-sm font-semibold text-[#FAF8F4] shadow-sm transition hover:bg-[#315639] disabled:opacity-60"
              >
                <Check className="h-4 w-4" />
                {savingProfile ? "Сохраняю…" : "Сохранить и пересчитать норму"}
              </button>
            </div>
          </form>

          {/* Weekly Measurement Reminders Card */}
          <section
            id="reminders"
            className="ceramic-card space-y-5 scroll-mt-24 rounded-[28px] p-6 sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-[#C46347]" />
                  <h2 className="font-display text-2xl font-semibold text-[#23201C]">
                    Оповещения о замерах
                  </h2>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#6B655B]">
                  Раз в неделю приложение напомнит спокойно обновить вес и объёмы тела, чтобы видеть реальную динамику.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={remEnabled}
                onClick={() => setRemEnabled((v) => !v)}
                className={`relative mt-1 h-7 w-12 shrink-0 rounded-full transition-colors ${
                  remEnabled ? "bg-[#3E6B48]" : "bg-[#D8D1C4]"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                    remEnabled ? "left-[22px]" : "left-0.5"
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#6B655B]">
                  День недели
                </span>
                <select
                  value={remDay}
                  disabled={!remEnabled}
                  onChange={(e) => setRemDay(Number(e.target.value))}
                  className="w-full rounded-2xl border border-[#E2DBCE] bg-[#FAF8F4] px-4 py-2.5 text-sm font-semibold text-[#23201C] outline-none disabled:opacity-50"
                >
                  {WEEKDAYS_FULL.map((day, idx) => (
                    <option key={day} value={idx}>
                      {day}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#6B655B]">
                  Удобное время
                </span>
                <input
                  type="time"
                  disabled={!remEnabled}
                  value={remTime}
                  onChange={(e) => setRemTime(e.target.value)}
                  className="w-full rounded-2xl border border-[#E2DBCE] bg-[#FAF8F4] px-4 py-2.5 tabular-nums text-sm font-semibold text-[#23201C] outline-none disabled:opacity-50"
                />
              </label>
            </div>

            {reminderStatus?.isSnoozed && reminderStatus.settings.snoozedUntil && (
              <div className="flex items-center justify-between rounded-2xl bg-[#FBF4E4] px-4 py-3 text-xs text-[#8F6519]">
                <span>
                  Активное напоминание отложено до{" "}
                  {formatRussianDate(reminderStatus.settings.snoozedUntil, false)}
                </span>
                <button
                  type="button"
                  onClick={() => handleSaveReminders({ clearSnooze: true })}
                  className="font-semibold underline"
                >
                  Вернуть сейчас
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAE5DC] bg-[#FAF8F4] px-4 py-3.5">
              <div>
                <p className="text-xs font-semibold text-[#23201C]">
                  Системные уведомления браузера
                </p>
                <p className="text-[11px] text-[#6B655B]">
                  {browserPerm === "granted"
                    ? "Разрешены — вы получите мягкое всплывающее уведомление"
                    : "Внутренние баннеры и колокольчик работают всегда"}
                </p>
              </div>
              <button
                type="button"
                onClick={handleEnableBrowserNotifications}
                className="rounded-full border border-[#E2DBCE] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#23201C] transition hover:border-[#3E6B48]"
              >
                {browserPerm === "granted" ? "Включено" : "Разрешить"}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <button
                type="button"
                disabled={savingRem}
                onClick={() => handleSaveReminders({ sendTestNotification: true })}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E2DBCE] bg-white px-4 py-2.5 text-xs font-semibold text-[#23201C] transition hover:border-[#C46347] hover:text-[#97432B]"
              >
                <BellRing className="h-3.5 w-3.5" />
                Проверить оповещение
              </button>

              <button
                type="button"
                disabled={savingRem}
                onClick={() => handleSaveReminders()}
                className="inline-flex items-center gap-2 rounded-full bg-[#23201C] px-6 py-2.5 text-xs font-semibold text-[#FAF8F4] transition hover:bg-[#3A352E] disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" />
                {savingRem ? "Сохраняю…" : "Сохранить расписание"}
              </button>
            </div>
          </section>
        </div>

        {/* Right sticky sidebar: Live Mifflin-St Jeor calculation + Account */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
          <div className="ceramic-card rounded-[28px] bg-gradient-to-b from-white to-[#F7F4ED] p-6 sm:p-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF2EC] px-3 py-1 text-[11px] font-semibold text-[#2D5235]">
              <Sparkles className="h-3.5 w-3.5" />
              Формула Миффлина — Сан-Жеора
            </span>

            <p className="mt-4 text-xs text-[#6B655B]">Рекомендуемый ориентир</p>
            <p className="mt-0.5 font-display tabular-nums text-5xl font-semibold text-[#23201C]">
              ~{liveTargets.kcal}
              <span className="ml-1.5 font-sans text-base font-normal text-[#6B655B]">
                ккал / день
              </span>
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2.5 tabular-nums">
              <div className="rounded-2xl bg-[#FAEEEA] p-3 text-center">
                <p className="text-lg font-bold text-[#97432B]">
                  {liveTargets.proteinG} г
                </p>
                <p className="text-[11px] font-medium text-[#97432B]/80">Белки</p>
              </div>
              <div className="rounded-2xl bg-[#F1F3E6] p-3 text-center">
                <p className="text-lg font-bold text-[#4F5A20]">
                  {liveTargets.fatG} г
                </p>
                <p className="text-[11px] font-medium text-[#4F5A20]/80">Жиры</p>
              </div>
              <div className="rounded-2xl bg-[#FBF4E4] p-3 text-center">
                <p className="text-lg font-bold text-[#8F6519]">
                  {liveTargets.carbsG} г
                </p>
                <p className="text-[11px] font-medium text-[#8F6519]/80">Углеводы</p>
              </div>
            </div>

            <div className="mt-5 space-y-2 border-t border-[#EAE5DC] pt-4 text-xs tabular-nums">
              <p className="font-semibold text-[#23201C]">
                В визуальных порциях без весов:
              </p>
              <div className="flex justify-between text-[#5E584E]">
                <span>Овощи и зелень (кулаки)</span>
                <span className="font-semibold text-[#2D5235]">
                  {liveTargets.portionTargets.vegetables_fruits} порц. / день
                </span>
              </div>
              <div className="flex justify-between text-[#5E584E]">
                <span>Белки (ладони)</span>
                <span className="font-semibold text-[#97432B]">
                  {liveTargets.portionTargets.proteins} порц. / день
                </span>
              </div>
              <div className="flex justify-between text-[#5E584E]">
                <span>Сложные углеводы (горсти)</span>
                <span className="font-semibold text-[#8F6519]">
                  {liveTargets.portionTargets.complex_carbs} порц. / день
                </span>
              </div>
              <div className="flex justify-between text-[#5E584E]">
                <span>Полезные жиры (большие пальцы)</span>
                <span className="font-semibold text-[#4F5A20]">
                  {liveTargets.portionTargets.healthy_fats} порц. / день
                </span>
              </div>
            </div>

            <div className="mt-4 flex justify-between border-t border-[#EAE5DC] pt-3.5 tabular-nums text-[11.5px] text-[#9A9285]">
              <span>Базовый обмен: {liveTargets.bmr} ккал</span>
              <span>Поддержание: {liveTargets.tdee}</span>
              <span>ИМТ: {bmi}</span>
            </div>
          </div>

          {/* Account management card */}
          <div className="ceramic-card space-y-3.5 rounded-[28px] p-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9A9285]">
                Аккаунт
              </p>
              <p className="mt-1 text-sm font-semibold text-[#23201C]">
                {user?.name} {user?.isDemo && <span className="ml-1 rounded-full bg-[#F3EFE8] px-2 py-0.5 text-[10px] font-semibold text-[#6B655B]">демо-режим</span>}
              </p>
              <p className="text-xs text-[#6B655B]">{user?.email}</p>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              {user?.isDemo && (
                <>
                  <Link
                    href="/auth?mode=register"
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#EAF2EC] px-4 py-2.5 text-xs font-semibold text-[#2D5235] transition hover:bg-[#DCEADB]"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Создать личный аккаунт с нуля
                  </Link>
                  <button
                    type="button"
                    disabled={resettingDemo}
                    onClick={handleResetDemo}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-[#E2DBCE] bg-white px-4 py-2.5 text-xs font-semibold text-[#6B655B] transition hover:text-[#23201C]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {resettingDemo ? "Сбрасываю…" : "Сбросить демо-данные"}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#EAE5DC] bg-[#FAF8F4] px-4 py-2.5 text-xs font-semibold text-[#6B655B] transition hover:border-[#EFCFC3] hover:bg-[#FDF4F0] hover:text-[#B84A39]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Выйти или сменить аккаунт
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <AppShell>
      <ProfilePageContent />
    </AppShell>
  );
}
