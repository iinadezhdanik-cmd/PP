"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";
import type { ActivityLevel, Gender, GoalType } from "@/db/schema";
import { BrandLogoMark } from "@/components/AppShell";
import { WEEKDAYS_FULL } from "@/lib/date";
import { ACTIVITY_META, GOAL_META } from "@/lib/nutrition";

const parseNum = (v: string, fallback: number) => {
  const n = Number(v.replace(",", ".").trim());
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const parseOpt = (v: string) => {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null;
};

function AuthFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"login" | "register">(
    params.get("mode") === "register" ? "register" : "login"
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [gender, setGender] = useState<Gender>("female");
  const [age, setAge] = useState("29");
  const [heightCm, setHeightCm] = useState("168");
  const [weightKg, setWeightKg] = useState("65");
  const [waistCm, setWaistCm] = useState("");
  const [hipsCm, setHipsCm] = useState("");
  const [goal, setGoal] = useState<GoalType>("lose");
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("moderate");
  const [reminderDay, setReminderDay] = useState(1);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body =
        mode === "login"
          ? { email, password }
          : {
              name,
              email,
              password,
              gender,
              age: Math.round(parseNum(age, 29)),
              heightCm: parseNum(heightCm, 168),
              weightKg: parseNum(weightKg, 65),
              waistCm: parseOpt(waistCm),
              hipsCm: parseOpt(hipsCm),
              goal,
              activityLevel,
              reminderDayOfWeek: reminderDay,
              reminderTimeOfDay: "09:00",
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Проверьте данные");
        setBusy(false);
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Ошибка соединения");
      setBusy(false);
    }
  };

  const handleOpenDemo = async () => {
    setBusy(true);
    await fetch("/api/auth/demo", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#FAF8F4] lg:grid-cols-12">
      {/* Editorial visual half */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#F2EDE3] p-12 lg:col-span-5 lg:flex">
        <div className="flex items-center gap-2.5">
          <BrandLogoMark size={32} />
          <span className="font-display text-2xl font-semibold text-[#23201C]">
            Тарелка
          </span>
        </div>

        <div className="my-8 overflow-hidden rounded-[36px] border border-[#E6DFD2] bg-white shadow-[0_24px_60px_rgba(35,32,28,0.1)]">
          <img
            src="/images/harvard-plate-hero.png"
            alt="Гарвардская тарелка"
            className="aspect-square w-full object-cover"
          />
        </div>

        <div>
          <p className="font-display text-2xl font-medium leading-snug text-[#23201C]">
            Спокойное питание по методу гарвардской тарелки — без весов и лишних цифр.
          </p>
          <p className="mt-2 text-xs text-[#6B655B]">
            ½ овощи и зелень · ¼ белки · ¼ сложные углеводы · умные подсказки на каждый день.
          </p>
        </div>
      </div>

      {/* Form half */}
      <div className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:col-span-7 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <BrandLogoMark size={28} />
            <span className="font-display text-2xl font-semibold">Тарелка</span>
          </div>

          <div className="inline-flex rounded-full border border-[#EAE5DC] bg-white p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-full px-5 py-2 text-xs font-semibold transition ${
                mode === "login"
                  ? "bg-[#23201C] text-[#FAF8F4]"
                  : "text-[#6B655B] hover:text-[#23201C]"
              }`}
            >
              Вход
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-full px-5 py-2 text-xs font-semibold transition ${
                mode === "register"
                  ? "bg-[#23201C] text-[#FAF8F4]"
                  : "text-[#6B655B] hover:text-[#23201C]"
              }`}
            >
              Создать профиль
            </button>
          </div>

          <h1 className="mt-5 font-display text-3xl font-semibold text-[#23201C]">
            {mode === "login" ? "С возвращением" : "Начнём с ваших параметров"}
          </h1>
          <p className="mt-1 text-xs text-[#6B655B]">
            {mode === "login"
              ? "Войдите, чтобы продолжить планировать рацион и следить за динамикой."
              : "Данные нужны для расчёта КБЖУ и старта еженедельных графиков."}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
            {mode === "register" && (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold">Имя *</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Елена"
                  className="w-full rounded-2xl border border-[#E2DBCE] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#3E6B48]"
                />
              </label>
            )}

            <label className="block">
              <span className="mb-1 block text-xs font-semibold">Email *</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-2xl border border-[#E2DBCE] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#3E6B48]"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold">Пароль *</span>
              <input
                type="password"
                required
                minLength={mode === "register" ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Минимум 6 символов"
                className="w-full rounded-2xl border border-[#E2DBCE] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#3E6B48]"
              />
            </label>

            {mode === "register" && (
              <>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {[
                    { value: "female" as const, label: "Женский" },
                    { value: "male" as const, label: "Мужской" },
                  ].map((g) => (
                    <button
                      key={g.value}
                      type="button"
                      onClick={() => setGender(g.value)}
                      className={`rounded-2xl border py-2 text-xs font-semibold transition ${
                        gender === g.value
                          ? "border-[#3E6B48] bg-[#EAF2EC] text-[#2D5235]"
                          : "border-[#EAE5DC] bg-white text-[#6B655B]"
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-[#6B655B]">
                      Возраст
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full rounded-xl border border-[#E2DBCE] bg-white px-3 py-2 tabular-nums text-sm outline-none focus:border-[#3E6B48]"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-[#6B655B]">
                      Рост, см
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      className="w-full rounded-xl border border-[#E2DBCE] bg-white px-3 py-2 tabular-nums text-sm outline-none focus:border-[#3E6B48]"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-[#6B655B]">
                      Вес, кг
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      className="w-full rounded-xl border border-[#E2DBCE] bg-white px-3 py-2 tabular-nums text-sm outline-none focus:border-[#3E6B48]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-[#6B655B]">
                      Талия, см (опц.)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={waistCm}
                      onChange={(e) => setWaistCm(e.target.value)}
                      placeholder="72"
                      className="w-full rounded-xl border border-[#E2DBCE] bg-white px-3 py-2 tabular-nums text-sm outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-[#6B655B]">
                      Бёдра, см (опц.)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={hipsCm}
                      onChange={(e) => setHipsCm(e.target.value)}
                      placeholder="98"
                      className="w-full rounded-xl border border-[#E2DBCE] bg-white px-3 py-2 tabular-nums text-sm outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-[#6B655B]">
                      Цель
                    </span>
                    <select
                      value={goal}
                      onChange={(e) => setGoal(e.target.value as GoalType)}
                      className="w-full rounded-xl border border-[#E2DBCE] bg-white px-3 py-2 text-xs font-semibold outline-none"
                    >
                      {(Object.keys(GOAL_META) as GoalType[]).map((g) => (
                        <option key={g} value={g}>
                          {GOAL_META[g].label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-[#6B655B]">
                      Замер по
                    </span>
                    <select
                      value={reminderDay}
                      onChange={(e) => setReminderDay(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#E2DBCE] bg-white px-3 py-2 text-xs font-semibold outline-none"
                    >
                      {WEEKDAYS_FULL.map((d, i) => (
                        <option key={d} value={i}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold text-[#6B655B]">
                    Активность
                  </span>
                  <select
                    value={activityLevel}
                    onChange={(e) =>
                      setActivityLevel(e.target.value as ActivityLevel)
                    }
                    className="w-full rounded-xl border border-[#E2DBCE] bg-white px-3 py-2 text-xs font-semibold outline-none"
                  >
                    {(Object.keys(ACTIVITY_META) as ActivityLevel[]).map((l) => (
                      <option key={l} value={l}>
                        {ACTIVITY_META[l].label}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {error && (
              <p className="rounded-xl border border-[#EFCFC3] bg-[#FDF4F0] px-3.5 py-2 text-xs font-medium text-[#B84A39]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[#3E6B48] py-3 text-sm font-semibold text-[#FAF8F4] shadow-sm transition hover:bg-[#315639] disabled:opacity-60"
            >
              {busy
                ? "Подождите…"
                : mode === "login"
                  ? "Войти"
                  : "Создать тарелку и рассчитать норму"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 border-t border-[#EAE5DC] pt-5">
            <button
              type="button"
              disabled={busy}
              onClick={handleOpenDemo}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-[#E2DBCE] bg-white py-2.5 text-xs font-semibold text-[#23201C] transition hover:border-[#3E6B48] hover:text-[#2D5235]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#3E6B48]" />
              Открыть демо-профиль Анны
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAF8F4] text-sm text-[#6B655B]">
          Загрузка…
        </div>
      }
    >
      <AuthFormInner />
    </Suspense>
  );
}
