import type { AnnotationNote } from '../types/annotation'
import { getDurationUnits } from '../utils/duration'
import { openAnnotation } from '../core/staff'
import { appendAnnotationNote } from '../core/elements'
import { formatPitchWithAccidental } from '../core/pitch'
import type { EditorState } from './state'
import type { useRenderer } from './useRenderer'

export function useInsert(
  state: EditorState,
  { renderMusicXml }: ReturnType<typeof useRenderer>,
) {
  const {
    status,
    rawXml,
    notePitch,
    noteDuration,
    accidental,
    dotted,
    tiePending,
    caretMeasure,
    caretRatio,
    naturalSign,
    annotationNotes,
    selectedAnnotationNote,
  } = state

  async function addRealAnnotationNote(measureIndex: number, positionRatio: number) {
    if (!rawXml.value) {
      status.value = '请先上传或加载一个 MusicXML 乐谱'
      return
    }

    try {
      const { xml, measures, create, divisions, measureDuration } = openAnnotation(rawXml.value)
      const measure = measures[measureIndex]
      if (!measure) throw new Error('未找到点击的小节')

      const noteDurationUnits = getDurationUnits(noteDuration.value, measureDuration, divisions, dotted.value)

      const startUnits = Math.max(
        0,
        Math.min(measureDuration - noteDurationUnits, Math.round(measureDuration * positionRatio)),
      )

      const pitchName = notePitch.value.match(/^([A-G])(\d+)$/)
      if (!pitchName) throw new Error('音高格式无效')
      const [, step, octaveText] = pitchName
      if (!step || !octaveText) throw new Error('音高格式无效')
      const octave = Number(octaveText)

      const existingRecord = annotationNotes.value.find(note =>
        note.measureIndex === measureIndex &&
        Math.abs(note.ratio - startUnits / measureDuration) < 0.001,
      )
      const record: AnnotationNote = {
        measureIndex,
        ratio: startUnits / measureDuration,
        step,
        octave,
        alter: accidental.value,
        durationUnits: noteDurationUnits,
        durationType: noteDuration.value,
        dotted: dotted.value,
        naturalSign: naturalSign.value,
        lyricText: existingRecord?.lyricText,
      }

      if (tiePending.value) {
        const previous = [...annotationNotes.value].reverse().find(note => note.measureIndex === measureIndex)
        if (previous) {
          previous.tieStart = true
          record.tieStop = true
        } else {
          record.tieStart = true
        }
        tiePending.value = false
      }

      annotationNotes.value = [
        ...annotationNotes.value.filter(note => !(
          note.measureIndex === record.measureIndex &&
          Math.abs(note.ratio - record.ratio) < 0.001
        )),
        record,
      ]

      selectedAnnotationNote.value = record

      Array.from(measure.children).forEach(child => {
        if (['note', 'backup', 'forward'].includes(child.localName)) {
          measure.removeChild(child)
        }
      })

      const measureNotes = annotationNotes.value
        .filter(note => note.measureIndex === measureIndex)
        .sort((a, b) => a.ratio - b.ratio)

      let cursor = 0
      for (const noteRecord of measureNotes) {
        const noteStart = Math.round(noteRecord.ratio * measureDuration)
        if (noteStart > cursor) {
          const rest = create('note')
          rest.appendChild(create('rest'))
          const restDuration = create('duration')
          restDuration.textContent = String(noteStart - cursor)
          rest.appendChild(restDuration)
          const restVoice = create('voice')
          restVoice.textContent = '1'
          rest.appendChild(restVoice)
          const restType = create('type')
          restType.textContent = noteStart - cursor >= divisions * 2
            ? 'half'
            : noteStart - cursor >= divisions
              ? 'quarter'
              : 'eighth'
          rest.appendChild(restType)
          measure.appendChild(rest)
        }

        appendAnnotationNote(measure, noteRecord, create, 'full')
        cursor = noteStart + noteRecord.durationUnits
      }

      if (cursor < measureDuration) {
        const rest = create('note')
        rest.appendChild(create('rest'))
        const restDuration = create('duration')
        restDuration.textContent = String(measureDuration - cursor)
        rest.appendChild(restDuration)
        const restVoice = create('voice')
        restVoice.textContent = '1'
        rest.appendChild(restVoice)
        const restType = create('type')
        restType.textContent = measureDuration - cursor >= divisions * 2
          ? 'half'
          : measureDuration - cursor >= divisions
            ? 'quarter'
            : 'eighth'
        rest.appendChild(restType)
        measure.appendChild(rest)
      }

      const updatedXml = new XMLSerializer().serializeToString(xml)
      rawXml.value = updatedXml
      caretMeasure.value = measureIndex
      caretRatio.value = Math.min(1, (startUnits + noteDurationUnits) / measureDuration)
      await renderMusicXml(updatedXml)
      status.value = `已在Annotation谱表第 ${measureIndex + 1} 小节写入 ${formatPitchWithAccidental(notePitch.value, accidental.value)}${dotted.value ? '（附点）' : ''}`
    } catch (error) {
      status.value = `写入音符失败：${error instanceof Error ? error.message : String(error)}`
    }
  }

  async function updateSelectedAnnotationNote() {
    if (!selectedAnnotationNote.value) {
      status.value = '请先用音名键写入一个音符，再调整其属性'
      return
    }
    const selected = selectedAnnotationNote.value
    await addRealAnnotationNote(selected.measureIndex, selected.ratio)
  }

  return { addRealAnnotationNote, updateSelectedAnnotationNote }
}
