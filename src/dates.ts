/** Datumshilfen, immer als YYYY-MM-DD in lokaler Zeit */
export function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromIso(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(s: string, n: number): string {
  const d = fromIso(s);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

/** Montag der Woche */
export function weekStart(s: string): string {
  const d = fromIso(s);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return toIso(d);
}

export function today(): string {
  return toIso(new Date());
}

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WD_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

export function weekdayShort(s: string) {
  return WD[fromIso(s).getDay()];
}
export function weekdayLong(s: string) {
  return WD_LONG[fromIso(s).getDay()];
}
export function dayMonth(s: string) {
  const d = fromIso(s);
  return `${d.getDate()}.${d.getMonth() + 1}.`;
}
export function weekNumber(s: string): number {
  const d = fromIso(s);
  const target = new Date(d.valueOf());
  const dayNr = (d.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNr + 3);
  const firstThursday = new Date(target.getFullYear(), 0, 4);
  return 1 + Math.round(((target.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getDay() + 6) % 7)) / 7);
}
