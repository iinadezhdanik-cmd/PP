const MONTHS_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

const MONTHS_SHORT = [
  "янв",
  "фев",
  "мар",
  "апр",
  "май",
  "июн",
  "июл",
  "авг",
  "сен",
  "окт",
  "ноя",
  "дек",
];

export const WEEKDAYS_FULL = [
  "Воскресенье",
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
];

export const WEEKDAYS_SHORT = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

export const WEEKDAYS_ACCUSATIVE = [
  "воскресенье",
  "понедельник",
  "вторник",
  "среду",
  "четверг",
  "пятницу",
  "субботу",
];

export function formatDateISO(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateISO(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) {
    return new Date(`${getTodayISO()}T12:00:00.000Z`);
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0));
}

export function isValidDateISO(value: string | null | undefined): value is string {
  if (!value) return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function addDaysISO(iso: string, days: number): string {
  const dt = parseDateISO(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatDateISO(dt);
}

export function diffDaysISO(fromISO: string, toISO: string): number {
  const a = parseDateISO(fromISO).getTime();
  const b = parseDateISO(toISO).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function formatRussianDate(iso: string, includeWeekday = true): string {
  const dt = parseDateISO(iso);
  const day = dt.getUTCDate();
  const month = MONTHS_GENITIVE[dt.getUTCMonth()];
  if (!includeWeekday) {
    return `${day} ${month}`;
  }
  const weekday = WEEKDAYS_FULL[dt.getUTCDay()].toLowerCase();
  return `${day} ${month}, ${weekday}`;
}

export function formatShortChartDate(iso: string): string {
  const dt = parseDateISO(iso);
  return `${dt.getUTCDate()} ${MONTHS_SHORT[dt.getUTCMonth()]}`;
}

export function getRelativeDayLabel(iso: string, todayISO = getTodayISO()): string {
  const diff = diffDaysISO(todayISO, iso);
  if (diff === 0) return "Сегодня";
  if (diff === -1) return "Вчера";
  if (diff === 1) return "Завтра";
  if (diff === 2) return "Послезавтра";
  return formatRussianDate(iso, false);
}

export function getWeekDatesFrom(anchorISO: string): string[] {
  const dt = parseDateISO(anchorISO);
  const jsDay = dt.getUTCDay(); // 0=Sun..6=Sat
  const offsetToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const mondayISO = addDaysISO(anchorISO, offsetToMonday);
  return Array.from({ length: 7 }, (_, i) => addDaysISO(mondayISO, i));
}

export function getNextScheduledDate(dayOfWeek: number, fromISO = getTodayISO()): string {
  const dt = parseDateISO(fromISO);
  const currentDay = dt.getUTCDay();
  let delta = (dayOfWeek - currentDay + 7) % 7;
  if (delta === 0) delta = 7;
  return addDaysISO(fromISO, delta);
}

export function pluralizeDays(count: number): string {
  const abs = Math.abs(count) % 100;
  const mod10 = abs % 10;
  if (abs >= 11 && abs <= 19) return `${count} дней`;
  if (mod10 === 1) return `${count} день`;
  if (mod10 >= 2 && mod10 <= 4) return `${count} дня`;
  return `${count} дней`;
}

export function pluralizeGlasses(count: number): string {
  const abs = Math.abs(count) % 100;
  const mod10 = abs % 10;
  if (abs >= 11 && abs <= 19) return `${count} стаканов`;
  if (mod10 === 1) return `${count} стакан`;
  if (mod10 >= 2 && mod10 <= 4) return `${count} стакана`;
  return `${count} стаканов`;
}
