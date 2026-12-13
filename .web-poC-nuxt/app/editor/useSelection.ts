import type { AnnotationElement, AnnotationNote } from '../types/annotation'
import { getMeasureDuration } from '../core/elements'
import type { EditorState } from './state'
import type { useSequence } from './useSequence'
import type { useHighlight } from './useHighlight'

export function useSelection(
  state: EditorState,
  { getSelectionSequence }: ReturnType<typeof useSequence>,
  { updateSelectionHighlight }: ReturnType<typeof useHighlight>,
) {
  const {
    status,
    rawXml,
    notePitch,
    noteDuration,
    accidental,
    dotted,
    caretMeasure,
    caretRatio,
    naturalSign,
    clefSelected,
    lyricEditing,
    lyricDraft,
    selectedAnnotationNote,
    selectedAnnotationElement,
    selectedHighlight,
    selectionMode,
    rangeAnchor,
    rangeFocus,
  } = state

  function inferDurationType(durationUnits: number) {
    const measureDuration = getMeasureDuration(rawXml.value)
    if (durationUnits >= measureDuration) return 'whole' as const
    if (durationUnits >= measureDuration / 2) return 'half' as const
    if (durationUnits >= getMeasureDuration(rawXml.value) / 4) return 'quarter' as const
    return 'eighth' as const
  }

  function syncSelectedNote(note: AnnotationNote) {
    selectedAnnotationNote.value = note
    notePitch.value = `${note.step}${note.octave}`
    accidental.value = ([-2, -1, 0, 1, 2].includes(note.alter)
      ? note.alter
      : 0) as -2 | -1 | 0 | 1 | 2
    naturalSign.value = Boolean(note.naturalSign)
    dotted.value = note.dotted
    noteDuration.value = inferDurationType(note.durationUnits)
    caretMeasure.value = note.measureIndex
    caretRatio.value = note.ratio
  }

  function syncSelectedElement(element: AnnotationElement) {
    clefSelected.value = false
    selectedAnnotationElement.value = element
    caretMeasure.value = element.measureIndex
    caretRatio.value = element.ratio

    if (element.kind === 'note' && element.note) {
      syncSelectedNote(element.note)
    } else {
      selectedAnnotationNote.value = null
    }
  }

  function navigateSelection(direction: -1 | 1) {
    const sequence = getSelectionSequence()
    if (!sequence.length) return

    const current = selectedAnnotationElement.value
    let index = current
      ? sequence.findIndex(item =>
          item.kind === current.kind &&
          item.measureIndex === current.measureIndex &&
          Math.abs(item.ratio - current.ratio) < 0.001,
        )
      : -1

    if (index < 0) index = direction === 1 ? -1 : 0
    index = Math.max(0, Math.min(sequence.length - 1, index + direction))

    const element = sequence[index]
    if (!element) return
    syncSelectedElement(element)
    updateSelectionHighlight(element)
    status.value = element.kind === 'note'
      ? `已选中音符 ${element.note?.step}${element.note?.octave}`
      : '已选中休止符'
  }

  function clearSelection(statusText = '已退出选中状态') {
    lyricEditing.value = false
    lyricDraft.value = ''
    selectionMode.value = 'none'
    rangeAnchor.value = null
    rangeFocus.value = null
    clefSelected.value = false
    selectedAnnotationNote.value = null
    selectedAnnotationElement.value = null
    selectedHighlight.value = null
    status.value = statusText
  }

  return { syncSelectedElement, navigateSelection, clearSelection }
}
