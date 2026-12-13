import type { AnnotationNote } from '../types/annotation'
import { openAnnotation } from '../core/staff'
import { addRestMeasureContent, appendAnnotationNote } from '../core/elements'
import type { EditorState } from './state'
import type { useRenderer } from './useRenderer'
import type { useSequence } from './useSequence'
import type { useSelection } from './useSelection'

export function useRangeDelete(
  state: EditorState,
  { commitXml }: ReturnType<typeof useRenderer>,
  { getSelectionSequence }: ReturnType<typeof useSequence>,
  { clearSelection }: ReturnType<typeof useSelection>,
) {
  const { status, rawXml, annotationNotes, rangeAnchor, rangeFocus } = state

  async function removeSelectedRangeNotes() {
    if (!rangeAnchor.value || !rangeFocus.value) {
      clearSelection('未找到全选区域')
      return
    }

    const sequence = getSelectionSequence()
    const anchorIndex = sequence.findIndex(item =>
      item.kind === rangeAnchor.value?.kind &&
      item.measureIndex === rangeAnchor.value.measureIndex &&
      Math.abs(item.ratio - rangeAnchor.value.ratio) < 0.001,
    )
    const focusIndex = sequence.findIndex(item =>
      item.kind === rangeFocus.value?.kind &&
      item.measureIndex === rangeFocus.value.measureIndex &&
      Math.abs(item.ratio - rangeFocus.value.ratio) < 0.001,
    )

    if (anchorIndex < 0 || focusIndex < 0) {
      clearSelection('未找到全选区域')
      return
    }

    const [fromIndex, toIndex] = anchorIndex <= focusIndex
      ? [anchorIndex, focusIndex]
      : [focusIndex, anchorIndex]
    const selectedElements = sequence.slice(fromIndex, toIndex + 1)
    const selectedNotes = new Set(
      selectedElements
        .filter(item => item.kind === 'note' && item.note)
        .map(item => item.note as AnnotationNote),
    )

    if (!selectedNotes.size) {
      clearSelection('全选区域内没有可删除的音符')
      return
    }

    annotationNotes.value = annotationNotes.value.filter(note => !selectedNotes.has(note))

    try {
      const { xml, measures, create, divisions, measureDuration } = openAnnotation(rawXml.value)

      const affectedMeasureIndexes = new Set(selectedElements.map(item => item.measureIndex))

      for (const measureIndex of affectedMeasureIndexes) {
        const measure = measures[measureIndex]
        if (!measure) continue

        Array.from(measure.children).forEach(child => {
          if (['note', 'backup', 'forward'].includes(child.localName)) {
            measure.removeChild(child)
          }
        })

        const remaining = annotationNotes.value
          .filter(note => note.measureIndex === measureIndex)
          .sort((a, b) => a.ratio - b.ratio)

        let cursor = 0
        for (const noteRecord of remaining) {
          const noteStart = Math.round(noteRecord.ratio * measureDuration)
          if (noteStart > cursor) {
            addRestMeasureContent(measure, create, noteStart - cursor, divisions)
          }

          appendAnnotationNote(measure, noteRecord, create, 'basic')
          cursor = noteStart + noteRecord.durationUnits
        }

        if (cursor < measureDuration) {
          addRestMeasureContent(measure, create, measureDuration - cursor, divisions)
        }
        if (!remaining.length) {
          addRestMeasureContent(measure, create, measureDuration, divisions)
        }
      }

      await commitXml(xml)
      clearSelection(`已删除全选区域内的 ${selectedNotes.size} 个音符`)
    } catch (error) {
      status.value = `删除全选区域音符失败：${error instanceof Error ? error.message : String(error)}`
    }
  }

  return { removeSelectedRangeNotes }
}
