"use client";

import { useEffect, useState } from "react";
import { Calendar, Check, Scale, X } from "lucide-react";
import type { BodyMeasurementRow } from "@/db/schema";
import { getTodayISO } from "@/lib/date";

interface MeasurementModalProps {
  open: boolean;
  onClose: () => void;
  latest?: BodyMeasurementRow | null;
  editing?: BodyMeasurementRow | null;
  onSaved: (message: string) => void;
}

function parseOptionalNumber(val: string): number | null {
  const cleaned = val.replace(",", ".").trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function MeasurementModal({
  open,
  onClose,
  latest,
  editing,
  onSaved,
}: MeasurementModalProps) {
  const [measuredAt, setMeasuredAt] = useState(getTodayISO());
  const [weightKg, setWeightKg] = useState("");
  const [waistCm, setWaistCm] = useState("");
  const [hipsCm, setHipsCm] = useState("");
  const [chestCm, setChestCm] = useState("");
  const [armCm, setArmCm] = useState("");
  const [thighCm, setThighCm] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setMeasuredAt(editing.measuredAt);
      setWeightKg(String(editing.weightKg));
      setWaistCm(editing.waistCm != null ? String(editing.waistCm) : "");
      setHipsCm(editing.hipsCm != null ? String(editing.hipsCm) : "");
      setChestCm(editing.chestCm != null ? String(editing.chestCm) : "");
      setArmCm(editing.armCm != null ? String(editing.armCm) : "");
      setThighCm(editing.thighCm != null ? String(editing.thighCm) : "");
      setNote(editing.note ?? "");
    } else {
      setMeasuredAt(getTodayISO());
      setWeightKg(latest ? String(latest.weightKg) : "");
      setWaistCm(latest?.waistCm != null ? String(latest.waistCm) : "");
      setHipsCm(latest?.hipsCm != null ? String(latest.hipsCm) : "");
      setChestCm(latest?.chestCm != null ? String(latest.chestCm) : "");
      setArmCm(latest?.armCm != null ? String(latest.armCm) : "");
      setThighCm(latest?.thighCm != null ? String(latest.thighCm) : "");
      setNote("");
    }
  }, [open, editing, latest]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedWeight = parseOptionalNumber(weightKg);
    if (!parsedWeight || parsedWeight < 30 || parsedWeight > 260) {
      setError("Укажите корректный вес в килограммах (от 30 до 260).");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        measuredAt,
        weightKg: parsedWeight,
        waistCm: parseOptionalNumber(waistCm),
        hipsCm: parseOptionalNumber(hipsCm),
        chestCm: parseOptionalNumber(chestCm),
        armCm: parseOptionalNumber(armCm),
        thighCm: parseOptionalNumber(thighCm),
        note: note.trim(),
      };

      const res = await fetch(
        editing ? `/api/measurements/${editing.id}` : "/api/measurements",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Не удалось сохранить замер");
        setSaving(false);
        return;
      }

      onSaved(
        editing
          ? "Замер успешно обновлён"
          : data.summaryNote || "Еженедельный замер сохранён"
      );
      onClose();
    } catch {
      setError("Ошибка сети. Попробуйте ещё раз.");
    } finally {
      setSaving(false);
    }
  };

  const fields = [
    {
      id: "waist",
      label: "Талия, см",
      value: waistCm,
      setter: setWaistCm,
      prev: latest?.waistCm,
      placeholder: "72.0",
    },
    {
      id: "hips",
      label: "Бёдра, см",
      value: hipsCm,
      setter: setHipsCm,
      prev: latest?.hipsCm,
      placeholder: "98.0",
    },
    {
      id: "chest",
      label: "Грудь, см",
      value: chestCm,
      setter: setChestCm,
      prev: latest?.chestCm,
      placeholder: "92.0",
    },
    {
      id: "arm",
      label: "Рука (бицепс), см",
      value: armCm,
      setter: setArmCm,
      prev: latest?.armCm,
      placeholder: "28.5",
    },
    {
      id: "thigh",
      label: "Бедро (верх), см",
      value: thighCm,
      setter: setThighCm,
      prev: latest?.thighCm,
      placeholder: "56.5",
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#23201C]/40 p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-fade-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#EAE5DC] bg-[#FAF8F4] p-6 shadow-2xl sm:rounded-3xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="measurement-modal-title"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF2EC] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#3E6B48]">
              <Scale className="h-3.5 w-3.5" />
              Еженедельный чек-ин
            </span>
            <h2
              id="measurement-modal-title"
              className="mt-2 font-display text-2xl font-semibold text-[#23201C]"
            >
              {editing ? "Редактировать замер" : "Новые замеры тела"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#6B655B]">
              Лучше делать замеры утром натощак в спокойном состоянии — так динамика на графиках максимально честная.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EAE5DC] bg-white text-[#6B655B] transition hover:text-[#23201C]"
            aria-label="Закрыть"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#23201C]">
                <span>Вес, кг *</span>
                {!editing && latest && (
                  <span className="tabular-nums font-normal text-[#9A9285]">
                    было {latest.weightKg}
                  </span>
                )}
              </span>
              <input
                type="text"
                inputMode="decimal"
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                placeholder="65.2"
                className="w-full rounded-2xl border border-[#E2DBCE] bg-white px-4 py-3 tabular-nums text-base font-semibold text-[#23201C] outline-none transition focus:border-[#3E6B48] focus:ring-2 focus:ring-[#3E6B48]/15"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#23201C]">
                <Calendar className="h-3.5 w-3.5 text-[#6B655B]" />
                Дата замера
              </span>
              <input
                type="date"
                required
                value={measuredAt}
                onChange={(e) => setMeasuredAt(e.target.value)}
                className="w-full rounded-2xl border border-[#E2DBCE] bg-white px-4 py-3 text-sm font-medium text-[#23201C] outline-none transition focus:border-[#3E6B48] focus:ring-2 focus:ring-[#3E6B48]/15"
              />
            </label>
          </div>

          <div className="rounded-2xl border border-[#EAE5DC] bg-white p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-[#9A9285]">
              Обхваты тела (по желанию)
            </p>
            <div className="grid grid-cols-2 gap-3">
              {fields.map((f) => (
                <label key={f.id} className="block">
                  <span className="mb-1 flex items-center justify-between text-xs font-medium text-[#6B655B]">
                    <span>{f.label}</span>
                    {!editing && f.prev != null && (
                      <span className="tabular-nums text-[11px] text-[#9A9285]">
                        {f.prev}
                      </span>
                    )}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={f.value}
                    onChange={(e) => f.setter(e.target.value)}
                    placeholder={f.placeholder}
                    className="w-full rounded-xl border border-[#EAE5DC] bg-[#FAF8F4] px-3 py-2.5 tabular-nums text-sm font-medium text-[#23201C] outline-none transition focus:border-[#3E6B48] focus:bg-white"
                  />
                </label>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#23201C]">
              Короткая заметка
            </span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Например: спокойная неделя, много овощей и прогулок"
              className="w-full resize-none rounded-2xl border border-[#E2DBCE] bg-white px-4 py-2.5 text-sm text-[#23201C] outline-none transition focus:border-[#3E6B48]"
            />
          </label>

          {error && (
            <p className="rounded-xl border border-[#EFCFC3] bg-[#FDF4F0] px-3.5 py-2.5 text-xs font-medium text-[#B84A39]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#E2DBCE] bg-white px-5 py-2.5 text-sm font-medium text-[#6B655B] transition hover:text-[#23201C]"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-[#3E6B48] px-6 py-2.5 text-sm font-semibold text-[#FAF8F4] shadow-sm transition hover:bg-[#32583A] disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              {saving ? "Сохраняю…" : "Сохранить замеры"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
