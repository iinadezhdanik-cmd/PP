"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  Clock,
  Scale,
  TrendingDown,
  User,
  UtensilsCrossed,
} from "lucide-react";
import type { BodyMeasurementRow } from "@/db/schema";
import { formatRussianDate } from "@/lib/date";
import type { DailyTargets } from "@/lib/nutrition";
import type { ReminderStatusPayload } from "@/lib/reminders";
import { MeasurementModal } from "./MeasurementModal";
import { OnboardingWizardModal, type PublicUser } from "./OnboardingWizardModal";

interface ToastItem {
  id: number;
  message: string;
}

interface AppShellContextValue {
  user: PublicUser | null;
  targets: DailyTargets | null;
  latestMeasurement: BodyMeasurementRow | null;
  reminderStatus: ReminderStatusPayload | null;
  loadingShell: boolean;
  refreshShell: () => Promise<void>;
  openMeasurementModal: (editing?: BodyMeasurementRow | null) => void;
  openOnboardingWizard: () => void;
  showToast: (message: string) => void;
  subscribeDataChange: (cb: () => void) => () => void;
}

const AppShellContext = createContext<AppShellContextValue | null>(null);

export function useAppShell() {
  const ctx = useContext(AppShellContext);
  if (!ctx) {
    throw new Error("useAppShell must be used inside AppShell");
  }
  return ctx;
}

const NAV_ITEMS = [
  { href: "/", label: "Сегодня", icon: UtensilsCrossed },
  { href: "/planner", label: "Меню", icon: CalendarDays },
  { href: "/progress", label: "Динамика", icon: TrendingDown },
  { href: "/profile", label: "Профиль", icon: User },
];

export function BrandLogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <circle cx="16" cy="16" r="15" fill="#FFFFFF" stroke="#D8D0C2" strokeWidth="1.3" />
      <path d="M 15.2 4.8 A 11.2 11.2 0 0 0 15.2 27.2 Z" fill="#3E6B48" />
      <path d="M 16.8 4.8 A 11.2 11.2 0 0 1 27.2 15.2 L 16.8 15.2 Z" fill="#C46347" />
      <path d="M 16.8 16.8 L 27.2 16.8 A 11.2 11.2 0 0 1 16.8 27.2 Z" fill="#C9922E" />
      <circle cx="16" cy="16" r="2.7" fill="#FAF8F4" />
    </svg>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [targets, setTargets] = useState<DailyTargets | null>(null);
  const [latestMeasurement, setLatestMeasurement] = useState<BodyMeasurementRow | null>(null);
  const [reminderStatus, setReminderStatus] = useState<ReminderStatusPayload | null>(null);
  const [loadingShell, setLoadingShell] = useState(true);

  const [bellOpen, setBellOpen] = useState(false);
  const [measurementOpen, setMeasurementOpen] = useState(false);
  const [editingMeasurement, setEditingMeasurement] = useState<BodyMeasurementRow | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [snoozing, setSnoozing] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const bellRef = useRef<HTMLDivElement>(null);
  const listenersRef = useRef<Set<() => void>>(new Set());

  const showToast = useCallback((message: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const notifyListeners = useCallback(() => {
    listenersRef.current.forEach((cb) => cb());
  }, []);

  const subscribeDataChange = useCallback((cb: () => void) => {
    listenersRef.current.add(cb);
    return () => {
      listenersRef.current.delete(cb);
    };
  }, []);

  const refreshShell = useCallback(async () => {
    try {
      const [profileRes, remRes] = await Promise.all([
        fetch("/api/profile", { cache: "no-store" }),
        fetch("/api/reminders", { cache: "no-store" }),
      ]);

      if (profileRes.status === 401) {
        router.replace("/auth");
        return;
      }

      if (profileRes.ok) {
        const pData = await profileRes.json();
        setUser(pData.user);
        setTargets(pData.targets);
        setLatestMeasurement(pData.latestMeasurement);
      }

      if (remRes.ok) {
        const rData = await remRes.json();
        setReminderStatus(rData);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoadingShell(false);
    }
  }, [router]);

  useEffect(() => {
    refreshShell();
  }, [refreshShell]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const openMeasurementModal = useCallback((editing?: BodyMeasurementRow | null) => {
    setEditingMeasurement(editing ?? null);
    setMeasurementOpen(true);
    setBellOpen(false);
  }, []);

  const openOnboardingWizard = useCallback(() => {
    setWizardOpen(true);
  }, []);

  const handleSnooze = async () => {
    setSnoozing(true);
    try {
      const res = await fetch("/api/reminders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ snoozeDays: 1 }),
      });
      if (res.ok) {
        const data = await res.json();
        setReminderStatus(data);
        showToast("Напоминание о замерах отложено до завтра");
      }
    } finally {
      setSnoozing(false);
    }
  };

  const handleMarkAllRead = async () => {
    await fetch("/api/notifications/all/read", { method: "PATCH" });
    await refreshShell();
  };

  const handleMarkOneRead = async (id: number) => {
    await fetch(`/api/notifications/${id}/read`, { method: "PATCH" });
    await refreshShell();
  };

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "Т";

  const unreadCount = reminderStatus?.unreadCount ?? 0;

  return (
    <AppShellContext.Provider
      value={{
        user,
        targets,
        latestMeasurement,
        reminderStatus,
        loadingShell,
        refreshShell,
        openMeasurementModal,
        openOnboardingWizard,
        showToast,
        subscribeDataChange,
      }}
    >
      <div className="min-h-screen bg-[#FAF8F4] pb-24 md:pb-14">
        {/* Sticky minimalist editorial header */}
        <header className="sticky top-0 z-40 border-b border-[#EAE5DC]/90 bg-[#FAF8F4]/88 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <Link
              href="/"
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 transition opacity-95 hover:opacity-100"
            >
              <BrandLogoMark size={30} />
              <span className="font-display text-[22px] font-semibold tracking-[-0.015em] text-[#23201C]">
                Тарелка
              </span>
            </Link>

            <nav
              className="hidden items-center gap-1 rounded-full border border-[#EAE5DC] bg-white/80 p-1 md:flex"
              aria-label="Основная навигация"
            >
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-full px-4 py-1.5 text-[13.5px] font-semibold transition whitespace-nowrap shrink-0 ${
                      active
                        ? "bg-[#23201C] text-[#FAF8F4] shadow-xs"
                        : "text-[#6B655B] hover:text-[#23201C]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              {/* Notification Bell */}
              <div className="relative" ref={bellRef}>
                <button
                  type="button"
                  onClick={() => setBellOpen((o) => !o)}
                  className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#EAE5DC] bg-white text-[#23201C] transition hover:border-[#D3CBBF]"
                  aria-label="Уведомления о замерах"
                >
                  <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
                  {(unreadCount > 0 || reminderStatus?.isDue) && (
                    <span className="absolute right-2 top-2 flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C46347] opacity-60" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#B84A39]" />
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="animate-fade-up absolute right-0 mt-2.5 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border border-[#EAE5DC] bg-white shadow-[0_20px_50px_rgba(35,32,28,0.12)]">
                    <div className="flex items-center justify-between border-b border-[#EAE5DC] bg-[#FAF8F4] px-4 py-3.5">
                      <div>
                        <p className="text-sm font-semibold text-[#23201C]">
                          Оповещения
                        </p>
                        {reminderStatus && (
                          <p className="text-[11px] text-[#6B655B]">
                            Следующий замер:{" "}
                            {formatRussianDate(reminderStatus.nextScheduledDate, false)} ·{" "}
                            {reminderStatus.settings.timeOfDay}
                          </p>
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#3E6B48] transition hover:bg-[#EAF2EC]"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Прочитать
                        </button>
                      )}
                    </div>

                    {reminderStatus?.isDue && (
                      <div className="border-b border-[#EFCFC3] bg-[#FDF4F0] p-3.5">
                        <p className="text-xs font-semibold text-[#97432B]">
                          Пора сделать еженедельный замер
                        </p>
                        <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#6B4A3E]">
                          {reminderStatus.dueMessage}
                        </p>
                        <button
                          type="button"
                          onClick={() => openMeasurementModal(null)}
                          className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#B84A39] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#9D3D2E]"
                        >
                          <Scale className="h-3.5 w-3.5" />
                          Внести замеры
                        </button>
                      </div>
                    )}

                    <div className="max-h-72 divide-y divide-[#F1ECE3] overflow-y-auto">
                      {!reminderStatus || reminderStatus.notifications.length === 0 ? (
                        <p className="p-6 text-center text-xs text-[#9A9285]">
                          Пока всё спокойно — новых уведомлений нет.
                        </p>
                      ) : (
                        reminderStatus.notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`flex items-start justify-between gap-3 px-4 py-3 text-left ${
                              n.isRead ? "bg-white" : "bg-[#FAF8F4]/90"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                {!n.isRead && (
                                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C46347]" />
                                )}
                                <p className="truncate text-xs font-semibold text-[#23201C]">
                                  {n.title}
                                </p>
                              </div>
                              <p className="mt-1 text-[11.5px] leading-relaxed text-[#6B655B]">
                                {n.body}
                              </p>
                            </div>
                            {!n.isRead && (
                              <button
                                type="button"
                                onClick={() => handleMarkOneRead(n.id)}
                                className="mt-0.5 shrink-0 rounded-full p-1 text-[#9A9285] hover:bg-[#EFEAE1] hover:text-[#23201C]"
                                aria-label="Отметить прочитанным"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>

                    <div className="border-t border-[#EAE5DC] bg-[#FAF8F4] px-4 py-2.5 text-center">
                      <Link
                        href="/profile#reminders"
                        onClick={() => setBellOpen(false)}
                        className="text-xs font-semibold text-[#3E6B48] hover:underline"
                      >
                        Настроить расписание замеров →
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Profile avatar chip */}
              <Link
                href="/profile"
                className="flex h-10 items-center gap-2 rounded-full border border-[#EAE5DC] bg-white pl-1.5 pr-3 transition hover:border-[#D3CBBF] whitespace-nowrap shrink-0"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EAF2EC] text-xs font-bold text-[#2D5235]">
                  {initials}
                </span>
                <span className="hidden max-w-[110px] truncate text-xs font-semibold text-[#23201C] sm:inline">
                  {user?.name?.split(" ")[0] || "Профиль"}
                </span>
              </Link>
            </div>
          </div>
        </header>

        {/* Weekly measurement due alert banner */}
        {reminderStatus?.isDue && (
          <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 lg:px-8">
            <div className="animate-fade-up flex flex-col gap-3 rounded-3xl border border-[#EFCFC3] bg-[#FDF4F0] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#F7DFD6] text-[#B84A39]">
                  <Scale className="h-[18px] w-[18px]" strokeWidth={1.8} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#6F2D22]">
                    {reminderStatus.daysSinceLast === null
                      ? "Внесите исходные замеры тела"
                      : "Пора сделать еженедельный замер"}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#824B40]">
                    {reminderStatus.dueMessage}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 pl-12 sm:shrink-0 sm:pl-0">
                <button
                  type="button"
                  disabled={snoozing}
                  onClick={handleSnooze}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C4B6] bg-white/80 px-3.5 py-2 text-xs font-semibold text-[#7A3B30] transition hover:bg-white whitespace-nowrap"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Завтра
                </button>
                <button
                  type="button"
                  onClick={() => openMeasurementModal(null)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#B84A39] px-4 py-2 text-xs font-semibold text-[#FAF8F4] shadow-xs transition hover:bg-[#9C3C2D] whitespace-nowrap"
                >
                  Внести замеры
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Active route content */}
        <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
          {children}
        </main>

        {/* Mobile bottom tab navigation */}
        <nav
          className="fixed inset-x-0 bottom-0 z-40 border-t border-[#EAE5DC] bg-[#FAF8F4]/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md md:hidden"
          aria-label="Мобильная навигация"
        >
          <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center gap-1 rounded-2xl py-1.5 text-[11px] font-semibold transition ${
                    active ? "bg-[#EAF2EC] text-[#2D5235]" : "text-[#6B655B]"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.1 : 1.7} />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Global Measurement Modal */}
        <MeasurementModal
          open={measurementOpen}
          onClose={() => {
            setMeasurementOpen(false);
            setEditingMeasurement(null);
          }}
          latest={latestMeasurement}
          editing={editingMeasurement}
          onSaved={async (msg) => {
            showToast(msg);
            await refreshShell();
            notifyListeners();
          }}
        />

        {/* Global Personalization Wizard */}
        <OnboardingWizardModal
          open={wizardOpen}
          onClose={() => setWizardOpen(false)}
          user={user}
          onCompleted={async (msg) => {
            showToast(msg);
            await refreshShell();
            notifyListeners();
          }}
        />

        {/* Toast stack */}
        {toasts.length > 0 && (
          <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 flex w-full max-w-md -translate-x-1/2 flex-col items-center gap-2 px-4 md:bottom-6">
            {toasts.map((t) => (
              <div
                key={t.id}
                className="animate-fade-up pointer-events-auto flex items-center gap-2.5 rounded-full bg-[#23201C] px-5 py-3 text-xs font-medium text-[#FAF8F4] shadow-xl"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#3E6B48] text-white">
                  <Check className="h-3 w-3" />
                </span>
                <span>{t.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShellContext.Provider>
  );
}
