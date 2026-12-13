import type { AnnotationElement } from '../types/annotation'
import { localElements, findAnnotationPartId } from '../core/staff'
import { getMeasureDuration } from '../core/elements'
import type { EditorState } from './state'

export function useSequence(state: EditorState) {
  const { rawXml, annotationNotes } = state

  function getSelectionSequence(): AnnotationElement[] {
    const sequence: AnnotationElement[] = []
    if (!rawXml.value) return sequence

    try {
      const xml = new DOMParser().parseFromString(rawXml.value, 'application/xml')
      const annotationId = findAnnotationPartId(xml)
      if (!annotationId) return sequence
      const annotationPart = localElements(xml, 'part')
        .find(part => part.getAttribute('id') === annotationId)
      if (!annotationPart) return sequence

      const measureDuration = getMeasureDuration(rawXml.value)
      const measures = Array.from(annotationPart.children)
        .filter(child => child.localName === 'measure')

      measures.forEach((_, measureIndex) => {
        const notes = annotationNotes.value
          .filter(note => note.measureIndex === measureIndex)
          .sort((a, b) => a.ratio - b.ratio)

        let cursor = 0
        if (!notes.length) {
          sequence.push({
            kind: 'rest',
            measureIndex,
            ratio: 0,
            durationUnits: measureDuration,
          })
          return
        }

        for (const note of notes) {
          const start = note.ratio
          if (start > cursor / measureDuration + 0.0001) {
            sequence.push({
              kind: 'rest',
              measureIndex,
              ratio: cursor / measureDuration,
              durationUnits: Math.round((start - cursor / measureDuration) * measureDuration),
            })
          }
          sequence.push({
            kind: 'note',
            measureIndex,
            ratio: start,
            durationUnits: note.durationUnits,
            note,
          })
          cursor = Math.round(start * measureDuration) + note.durationUnits
        }

        if (cursor < measureDuration) {
          sequence.push({
            kind: 'rest',
            measureIndex,
            ratio: cursor / measureDuration,
            durationUnits: measureDuration - cursor,
          })
        }
      })
    } catch {
      return sequence
    }

    return sequence
  }

  return { getSelectionSequence }
}
