import type { NoteDuration } from '../types/annotation'

export function getDurationUnits(
  duration: NoteDuration,
  measureDuration: number,
  divisions: number,
  dotted: boolean,
): number {
  const durationUnits: Record<NoteDuration, number> = {
    whole: measureDuration,
    half: Math.round(measureDuration / 2),
    quarter: divisions,
    eighth: Math.max(1, Math.round(divisions / 2)),
  }

  const units = durationUnits[duration]
  return dotted ? Math.round(units * 1.5) : units
}

export function inferRestDuration(
  duration: number,
  divisions: number,
): { durationType: NoteDuration; dotted: boolean } | null {
  const candidates: NoteDuration[] = ['whole', 'half', 'quarter', 'eighth']
  const candidateUnits: Record<NoteDuration, number> = {
    whole: divisions * 4,
    half: divisions * 2,
    quarter: divisions,
    eighth: divisions / 2,
  }

  for (const candidate of candidates) {
    const base = candidateUnits[candidate]
    if (base > 0 && Math.abs(duration - base) < 0.001) {
      return { durationType: candidate, dotted: false }
    }
    if (base > 0 && Math.abs(duration - base * 1.5) < 0.001) {
      return { durationType: candidate, dotted: true }
    }
  }

  return null
}
