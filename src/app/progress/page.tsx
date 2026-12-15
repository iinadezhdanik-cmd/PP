"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Pencil,
  Plus,
  Scale,
  Trash2,
  TrendingDown,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BodyMeasurementRow } from "@/db/schema";
import { AppShell, useAppShell } from "@/components/AppShell";
import {
  formatRussianDate,
  formatShortChartDate,
  pluralizeDays,
} from "@/lib/date";

type MetricKey =
  | "weightKg"
  | "waistCm"
  | "hipsCm"
  | "chestCm"
  | "armCm"
  | "thighCm";

interface MetricStat {
  start: number | null;
  current: number | null;
  target?: number | null;
  totalDelta: number | null;
  weekDelta: number | null;
}

interface MeasurementsPayload {
  items: BodyMeasurementRow[];
  metrics: Record<MetricKey, MetricStat>;
}

const METRIC_META: Record<
  MetricKey,
  { label: string; unit: string; color: string; gradientId: string }
> = {
  weightKg: {
    label: "Вес",
    unit: "кг",
    color: "#3E6B48",
    gradientId: "gradWeight",
  },
  waistCm: {
    label: "Талия",
    unit: "см",
    color: "#C46347",
    gradientId: "gradWaist",
  },
  hipsCm: {
    label: "Бёдра",
    unit: "см",
    color: "#C9922E",
    gradientId: "gradHips",
  },
  chestCm: {
    label: "Грудь",
    unit: "см",
    color: "#4A7B9D",
    gradientId: "gradChest",
  },
  armCm: {
    label: "Рука",
    unit: "см",
    color: "#6D7A32",
    gradientId: "gradArm",
  },
  thighCm: {
    label: "Бедро",
    unit: "см",
    color: "#7E6752",
    gradientId: "gradThigh",
  },
};

const METRIC_KEYS: MetricKey[] = [
  "weightKg",
  "waistCm",
  "hipsCm",
  "chestCm",
  "armCm",
  "thighCm",
];

function formatDeltaLabel(delta: number | null, unit: string): string {
  if (delta === null) return "—";
  if (delta === 0) return `0 ${unit}`;
  return `${delta > 0 ? "+" : "−"}${Math.abs(delta)} ${unit}`;
}

function ProgressPageContent() {
  const {
    openMeasurementModal,
    reminderStatus,
    refreshShell,
    showToast,
    subscribeDataChange,
  } = useAppShell();
  const [data, setData] = useState<MeasurementsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeMetric, setActiveMetric] = useState<MetricKey>("weightKg");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/measurements", { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    return subscribeDataChange(() => {
      loadData();
    });
  }, [subscribeDataChange, loadData]);

  const handleDelete = async (row: BodyMeasurementRow) => {
    setDeletingId(row.id);
    try {
      const res = await fetch(`/api/measurements/${row.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast(
          `Замер от ${formatRussianDate(row.measuredAt, false)} удалён`
        );
        await Promise.all([loadData(), refreshShell()]);
      }
    } finally {
      setDeletingId(null);
    }
  };

  const chartSeries = useMemo(() => {
    if (!data) return [];
    return data.items
      .filter((row) => typeof row[activeMetric] === "number")
      .map((row) => ({
        date: row.measuredAt,
        label: formatShortChartDate(row.measuredAt),
        value: row[activeMetric] as number,
        note: row.note,
      }));
  }, [data, activeMetric]);

  const activeMeta = METRIC_META[activeMetric];
  const activeStat = data?.metrics[activeMetric];

  const yDomain = useMemo<[number, number]>(() => {
    if (chartSeries.length === 0) return [50, 80];
    const values = chartSeries.map((p) => p.value);
    if (activeMetric === "weightKg" && typeof activeStat?.target === "number") {
      values.push(activeStat.target);
    }
    const min = Math.min(...values);
    const max = Math.max(...values);
    const pad = Math.max(1.2, (max - min) * 0.25);
    return [Math.floor((min - pad) * 10) / 10, Math.ceil((max + pad) * 10) / 10];
  }, [chartSeries, activeMetric, activeStat]);

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#3E6B48]">
            Бережное отслеживание результата
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-[-0.02em] text-[#23201C] sm:text-4xl">
            Динамика веса и замеров
          </h1>
          <p className="mt-1 text-sm text-[#6B655B]">
            Один спокойный еженедельный замер даёт куда более точную картину, чем ежедневные взвешивания.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openMeasurementModal(null)}
          className="inline-flex h-11 items-center gap-2 self-start rounded-full bg-[#3E6B48] px-6 text-sm font-semibold text-[#FAF8F4] shadow-sm transition hover:bg-[#315639] md:self-auto whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Внести замеры
        </button>
      </div>

      {/* KPI Delta Strip */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {(["weightKg", "waistCm", "hipsCm", "chestCm"] as MetricKey[]).map((key) => {
          const meta = METRIC_META[key];
          const stat = data?.metrics[key];
          const selected = activeMetric === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveMetric(key)}
              className={`rounded-[24px] border p-5 text-left transition ${
                selected
                  ? "border-[#23201C] bg-white shadow-sm"
                  : "border-[#EAE5DC] bg-white/85 hover:border-[#D4CCBE]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#6B655B]">
                  {meta.label}
                </span>
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
              </div>
              <p className="mt-2.5 font-display tabular-nums text-3xl font-semibold text-[#23201C]">
                {stat?.current != null ? stat.current : "—"}
                <span className="ml-1 font-sans text-sm font-normal text-[#9A9285]">
                  {meta.unit}
                </span>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 text-[11.5px] tabular-nums">
                <span
                  className="font-semibold"
                  style={{
                    color:
                      stat?.totalDelta != null && stat.totalDelta < 0
                        ? "#3E6B48"
                        : "#6B655B",
                  }}
                >
                  {stat?.totalDelta != null
                    ? `${formatDeltaLabel(stat.totalDelta, meta.unit)} всего`
                    : "нет сравнения"}
                </span>
                {stat?.start != null && (
                  <span className="text-[#9A9285]">· старт {stat.start}</span>
                )}
              </div>
            </button>
          );
        })}
      </section>

      {/* Main Curved Recharts Visualization */}
      <section className="ceramic-card rounded-[32px] p-5 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#23201C]">
              График: {activeMeta.label.toLowerCase()} ({activeMeta.unit})
            </h2>
            <p className="mt-0.5 tabular-nums text-xs text-[#6B655B]">
              {activeStat?.start != null && activeStat?.current != null
                ? `Старт: ${activeStat.start} ${activeMeta.unit} → Сейчас: ${activeStat.current} ${activeMeta.unit} (${formatDeltaLabel(activeStat.totalDelta, activeMeta.unit)})`
                : "Добавьте минимум два замера, чтобы увидеть линию тренда"}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {METRIC_KEYS.map((key) => {
              const meta = METRIC_META[key];
              const active = activeMetric === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveMetric(key)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#23201C] bg-[#23201C] text-[#FAF8F4]"
                      : "border-[#EAE5DC] bg-[#FAF8F4] text-[#6B655B] hover:text-[#23201C]"
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 h-[300px] w-full">
          {loading ? (
            <div className="h-full w-full animate-pulse rounded-2xl bg-[#F3EFE8]" />
          ) : chartSeries.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#DFD8CA] bg-[#FAF8F4] text-center">
              <TrendingDown className="h-7 w-7 text-[#9A9285]" />
              <p className="mt-2 text-sm font-medium text-[#23201C]">
                По параметру «{activeMeta.label}» пока нет записей
              </p>
              <button
                type="button"
                onClick={() => openMeasurementModal(null)}
                className="mt-3 rounded-full bg-[#3E6B48] px-4 py-2 text-xs font-semibold text-[#FAF8F4]"
              >
                Добавить первый замер
              </button>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartSeries}
                margin={{ top: 14, right: 18, left: -10, bottom: 4 }}
              >
                <defs>
                  <linearGradient
                    id={activeMeta.gradientId}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor={activeMeta.color}
                      stopOpacity={0.22}
                    />
                    <stop
                      offset="95%"
                      stopColor={activeMeta.color}
                      stopOpacity={0.0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#EFEAE0"
                  strokeDasharray="4 4"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#8C8477", fontSize: 12 }}
                  dy={8}
                />
                <YAxis
                  domain={yDomain}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#8C8477", fontSize: 12 }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const point = payload[0].payload as {
                      date: string;
                      value: number;
                      note: string | null;
                    };
                    return (
                      <div className="max-w-[230px] rounded-2xl border border-[#EAE5DC] bg-white px-4 py-3 shadow-lg">
                        <p className="text-[11px] font-medium text-[#9A9285]">
                          {formatRussianDate(point.date, false)}
                        </p>
                        <p className="mt-0.5 font-display tabular-nums text-xl font-semibold text-[#23201C]">
                          {point.value} {activeMeta.unit}
                        </p>
                        {point.note && (
                          <p className="mt-1 text-[11px] leading-snug text-[#6B655B]">
                            {point.note}
                          </p>
                        )}
                      </div>
                    );
                  }}
                />
                {activeMetric === "weightKg" &&
                  typeof activeStat?.target === "number" && (
                    <ReferenceLine
                      y={activeStat.target}
                      stroke="#9A9285"
                      strokeDasharray="5 5"
                      label={{
                        value: `Цель ${activeStat.target} кг`,
                        position: "insideTopRight",
                        fill: "#6B655B",
                        fontSize: 11,
                      }}
                    />
                  )}
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={activeMeta.color}
                  strokeWidth={2.8}
                  fill={`url(#${activeMeta.gradientId})`}
                  dot={{
                    r: 4.5,
                    fill: "#FFFFFF",
                    stroke: activeMeta.color,
                    strokeWidth: 2.5,
                  }}
                  activeDot={{
                    r: 6.5,
                    fill: activeMeta.color,
                    stroke: "#FFFFFF",
                    strokeWidth: 2.5,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Weekly Reminder Status Strip */}
      <section className="flex flex-col gap-3 rounded-[24px] border border-[#EAE5DC] bg-[#F5F1E9] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-[#3E6B48]">
            <Bell className="h-[18px] w-[18px]" />
          </span>
          <div>
            <p className="text-sm font-semibold text-[#23201C]">
              {reminderStatus?.settings.enabled
                ? `Еженедельное напоминание: ${reminderStatus.scheduleSummaryRu.toLowerCase()}`
                : "Еженедельное напоминание отключено"}
            </p>
            <p className="text-xs text-[#6B655B]">
              {reminderStatus?.daysSinceLast != null
                ? `Последний замер был ${pluralizeDays(reminderStatus.daysSinceLast)} назад`
                : "Вы ещё не вносили замеры"}
              {reminderStatus?.settings.enabled &&
                ` · следующий: ${formatRussianDate(reminderStatus.nextScheduledDate, false)}`}
            </p>
          </div>
        </div>
        <Link
          href="/profile#reminders"
          className="self-start rounded-full border border-[#DCD4C6] bg-white px-4 py-2 text-xs font-semibold text-[#23201C] transition hover:border-[#3E6B48] sm:self-auto whitespace-nowrap"
        >
          Изменить расписание
        </Link>
      </section>

      {/* Chronological Measurement Log Table */}
      <section className="ceramic-card overflow-hidden rounded-[28px]">
        <div className="flex items-center justify-between border-b border-[#F1ECE3] px-6 py-5">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#23201C]">
              История замеров
            </h2>
            <p className="text-xs text-[#9A9285]">
              Всего записей: {data?.items.length ?? 0}
            </p>
          </div>
          <Scale className="h-5 w-5 text-[#9A9285]" strokeWidth={1.6} />
        </div>

        {!data || data.items.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#6B655B]">
            История пока пуста. Запишите первый замер, чтобы зафиксировать точку старта.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left">
              <thead>
                <tr className="border-b border-[#F1ECE3] bg-[#FAF8F4] text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9A9285]">
                  <th className="px-6 py-3.5">Дата</th>
                  <th className="px-4 py-3.5">Вес</th>
                  <th className="px-4 py-3.5">Талия</th>
                  <th className="px-4 py-3.5">Бёдра</th>
                  <th className="px-4 py-3.5">Грудь</th>
                  <th className="px-4 py-3.5">Рука / Бедро</th>
                  <th className="px-4 py-3.5">Заметка</th>
                  <th className="px-5 py-3.5 text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EDE4] text-sm">
                {[...data.items].reverse().map((row) => (
                  <tr
                    key={row.id}
                    className={`transition hover:bg-[#FAF8F4]/70 ${
                      deletingId === row.id ? "opacity-50" : ""
                    }`}
                  >
                    <td className="whitespace-nowrap px-6 py-4 font-semibold text-[#23201C]">
                      {formatRussianDate(row.measuredAt, false)}
                      <span className="block text-[11px] font-normal text-[#9A9285]">
                        {row.measuredAt}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 tabular-nums font-semibold text-[#23201C]">
                      {row.weightKg} кг
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 tabular-nums text-[#5A544B]">
                      {row.waistCm != null ? `${row.waistCm} см` : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 tabular-nums text-[#5A544B]">
                      {row.hipsCm != null ? `${row.hipsCm} см` : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 tabular-nums text-[#5A544B]">
                      {row.chestCm != null ? `${row.chestCm} см` : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 tabular-nums text-xs text-[#6B655B]">
                      {row.armCm != null ? `${row.armCm}` : "—"} /{" "}
                      {row.thighCm != null ? `${row.thighCm} см` : "—"}
                    </td>
                    <td className="max-w-[210px] truncate px-4 py-4 text-xs text-[#6B655B]">
                      {row.note || "—"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => openMeasurementModal(row)}
                        className="mr-1 rounded-full p-2 text-[#8C8477] transition hover:bg-[#F3EFE8] hover:text-[#23201C]"
                        aria-label="Редактировать замер"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === row.id}
                        onClick={() => handleDelete(row)}
                        className="rounded-full p-2 text-[#B2AA9D] transition hover:bg-[#FDF4F0] hover:text-[#B84A39]"
                        aria-label="Удалить замер"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function ProgressPage() {
  return (
    <AppShell>
      <ProgressPageContent />
    </AppShell>
  );
}
