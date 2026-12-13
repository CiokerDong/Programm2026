export function formatPitchWithAccidental(pitch: string, alter: number): string {
  const match = pitch.match(/^([A-G])(\d+)$/)
  if (!match) return pitch
  const [, step, octave] = match
  const accidentalText = alter === 2
    ? '##'
    : alter === 1
      ? '#'
      : alter === -1
        ? 'b'
        : alter === -2
          ? 'bb'
          : ''
  return `${step}${accidentalText}${octave}`
}
