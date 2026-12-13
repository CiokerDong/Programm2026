import { openAnnotation } from '../core/staff'
import { addRestMeasureContent, appendAnnotationNote } from '../core/elements'
import type { EditorState } from './state'
import type { useRenderer } from './useRenderer'

export function useDelete(
  state: EditorState,
  { commitXml }: ReturnType<typeof useRenderer>,
) {
  const {
    status,
    rawXml,
    caretMeasure,
    caretRatio,
    annotationNotes,
    selectedAnnotationNote,
    selectedAnnotationElement,
    selectedHighlight,
  } = state

  async function removeAnnotationNote() {
    if (!rawXml.value) {
      status.value = '请先上传或加载一个 MusicXML 乐谱'
      return
    }

    const candidates = annotationNotes.value
      .filter(note => note.measureIndex === caretMeasure.value)
      .sort((a, b) =>
        Math.abs(a.ratio - caretRatio.value) - Math.abs(b.ratio - caretRatio.value),
      )

    if (!candidates.length) {
      status.value = '当前光标位置没有可移除的音符'
      return
    }

    const target = candidates[0]
    if (!target) return

    annotationNotes.value = annotationNotes.value.filter(note => note !== target)
    selectedAnnotationNote.value = null
    selectedAnnotationElement.value = null
    selectedHighlight.value = null

    try {
      const { xml, measures, create, divisions, measureDuration } = openAnnotation(rawXml.value)
      const measure = measures[caretMeasure.value]
      if (!measure) throw new Error('未找到当前小节')

      Array.from(measure.children).forEach(child => {
        if (['note', 'backup', 'forward'].includes(child.localName)) {
          measure.removeChild(child)
        }
      })

      const remaining = annotationNotes.value
        .filter(note => note.measureIndex === caretMeasure.value)
        .sort((a, b) => a.ratio - b.ratio)

      const targetStart = Math.round(target.ratio * measureDuration)
      const targetEnd = targetStart + target.durationUnits
      let targetRestAdded = false
      let cursor = 0

      for (const noteRecord of remaining) {
        const noteStart = Math.round(noteRecord.ratio * measureDuration)

        if (noteStart > cursor) {
          if (!targetRestAdded && targetStart >= cursor && targetStart < noteStart) {
            if (targetStart > cursor) {
              addRestMeasureContent(measure, create, targetStart - cursor, divisions)
              cursor = targetStart
            }
            addRestMeasureContent(
              measure,
              create,
              target.durationUnits,
              divisions,
              target.durationType,
              target.dotted,
            )
            targetRestAdded = true
            cursor = targetEnd
          }

          if (noteStart > cursor) {
            addRestMeasureContent(measure, create, noteStart - cursor, divisions)
          }
        }

        appendAnnotationNote(measure, noteRecord, create, 'full')
        cursor = noteStart + noteRecord.durationUnits
      }

      if (!targetRestAdded && targetStart >= cursor && targetStart < measureDuration) {
        if (targetStart > cursor) {
          addRestMeasureContent(measure, create, targetStart - cursor, divisions)
        }
        addRestMeasureContent(
          measure,
          create,
          target.durationUnits,
          divisions,
          target.durationType,
          target.dotted,
        )
        targetRestAdded = true
        cursor = targetEnd
      }

      if (cursor < measureDuration) {
        addRestMeasureContent(measure, create, measureDuration - cursor, divisions)
      }

      await commitXml(xml)
      caretRatio.value = target.ratio
      status.value = `已移除第 ${caretMeasure.value + 1} 小节中的 ${target.step}${target.octave}`
    } catch (error) {
      status.value = `移除音符失败：${error instanceof Error ? error.message : String(error)}`
    }
  }

  return { removeAnnotationNote }
}
