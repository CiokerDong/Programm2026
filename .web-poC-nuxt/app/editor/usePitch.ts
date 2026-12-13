import { formatPitchWithAccidental } from '../core/pitch'
import type { EditorState } from './state'
import type { useInsert } from './useInsert'

export function usePitch(
  state: EditorState,
  { updateSelectedAnnotationNote }: ReturnType<typeof useInsert>,
) {
  const { status, notePitch, accidental } = state

  function moveStep(direction: 1 | -1) {
    const match = notePitch.value.match(/^([A-G])(\d+)$/)
    if (!match) return
    const steps = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
    const step = match[1]
    const octave = Number(match[2])
    if (!step) return
    let index = steps.indexOf(step)
    let nextOctave = octave
    index += direction
    while (index < 0) {
      index += 7
      nextOctave -= 1
    }
    while (index >= 7) {
      index -= 7
      nextOctave += 1
    }
    nextOctave = Math.max(1, Math.min(7, nextOctave))
    const nextStep = steps[index]
    if (!nextStep) return
    notePitch.value = `${nextStep}${nextOctave}`
    status.value = `音高已移到 ${direction === 1 ? '上' : '下'}一个音名：${formatPitchWithAccidental(notePitch.value, accidental.value)}`
    void updateSelectedAnnotationNote()
  }

  function moveOctave(direction: 1 | -1) {
    const match = notePitch.value.match(/^([A-G])(\d+)$/)
    if (!match) return
    const step = match[1]
    const octave = Number(match[2])
    if (!step) return
    const nextOctave = Math.max(1, Math.min(7, octave + direction))
    notePitch.value = `${step}${nextOctave}`
    status.value = `音高已移到 ${direction === 1 ? '高' : '低'}八度：${formatPitchWithAccidental(notePitch.value, accidental.value)}`
    void updateSelectedAnnotationNote()
  }

  return { moveStep, moveOctave }
}
