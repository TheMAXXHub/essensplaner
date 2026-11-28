import type { NextFunction, Request, Response } from 'express';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Async-Handler mit einheitlicher Fehlerbehandlung */
export const h =
  (fn: (req: Request, res: Response) => unknown) => (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve()
      .then(() => fn(req, res))
      .catch(next);
  };

export function str(v: unknown, field: string, { required = false, max = 500 } = {}): string {
  if (v == null || v === '') {
    if (required) throw new HttpError(400, `Feld "${field}" fehlt.`);
    return '';
  }
  if (typeof v !== 'string' && typeof v !== 'number') throw new HttpError(400, `Feld "${field}" ist ungültig.`);
  const s = String(v).trim();
  if (required && !s) throw new HttpError(400, `Feld "${field}" fehlt.`);
  return s.slice(0, max);
}

export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export function int(v: unknown): number | null {
  const n = num(v);
  return n == null ? null : Math.round(n);
}

export function idList(v: unknown): number[] {
  if (!Array.isArray(v)) throw new HttpError(400, 'Liste von IDs erwartet.');
  return v.map((x) => Number(x)).filter((x) => Number.isInteger(x));
}

export function isDate(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
}
