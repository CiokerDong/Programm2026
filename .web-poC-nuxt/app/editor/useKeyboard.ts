import { onBeforeUnmount, onMounted } from 'vue'
import { formatPitchWithAccidental } from '../core/pitch'
import type { EditorState } from './state'
import type { useClef } from './useClef'
import type { useInsert } from './useInsert'
import type { usePitch } from './usePitch'
import type { useSelection } from './useSelection'
import type { useLyrics } from './useLyrics'
import type { useDelete } from './useDelete'
import type { useRangeDelete } from './useRangeDelete'

export function useKeyboard(
  state: EditorState,
  { applyAnnotationClef }: ReturnType<typeof useClef>,
  { addRealAnnotationNote, updateSelectedAnnotationNote }: ReturnType<typeof useInsert>,
  { moveStep, moveOctave }: ReturnType<typeof usePitch>,
  { navigateSelection, clearSelection }: ReturnType<typeof useSelection>,
  { startLyricEditing }: ReturnType<typeof useLyrics>,
  { removeAnnotationNote }: ReturnType<typeof useDelete>,
  { removeSelectedRangeNotes }: ReturnType<typeof useRangeDelete>,
) {
  const {
    status,
    assistantStaff,
    notePitch,
    noteDuration,
    accidental,
    dotted,
    tiePending,
    caretMeasure,
    caretRatio,
    naturalSign,
    clefSelected,
    selectionMode,
  } = state

  function handleKeydown(event: KeyboardEvent) {
    const target = event.target as HTMLElement | null
    if (target?.matches('input, select, textarea')) return
    if (!assistantStaff.value) return

    if (event.ctrlKey && event.code === 'KeyL') {
      event.preventDefault()
      void startLyricEditing()
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      clearSelection('已退出选中状态')
      return
    }

    if (clefSelected.value) {
      const clefKey = event.key.toUpperCase()
      if (clefKey === 'G' || clefKey === 'F') {
        event.preventDefault()
        void applyAnnotationClef(clefKey === 'G' ? 'treble' : 'bass')
        return
      }
    }

    if (event.ctrlKey && event.code === 'ArrowRight') {
      event.preventDefault()
      if (naturalSign.value) {
        naturalSign.value = false
        accidental.value = 1
      } else if (accidental.value < 0) {
        naturalSign.value = true
        accidental.value = 0
      } else if (accidental.value === 0) {
        accidental.value = 1
        naturalSign.value = false
      } else if (accidental.value === 1) {
        accidental.value = 2
        naturalSign.value = false
      }
      status.value = `变音：${formatPitchWithAccidental(notePitch.value, accidental.value)}`
      void updateSelectedAnnotationNote()
      return
    }

    if (event.ctrlKey && event.code === 'ArrowLeft') {
      event.preventDefault()
      if (accidental.value === -1) {
        accidental.value = -2
        naturalSign.value = false
      } else if (accidental.value === -2) {
        accidental.value = -2
        naturalSign.value = false
      } else if (accidental.value > 0) {
        accidental.value = 0
        naturalSign.value = true
      } else {
        accidental.value = -1
        naturalSign.value = false
      }
      status.value = `变音：${formatPitchWithAccidental(notePitch.value, accidental.value)}`
      void updateSelectedAnnotationNote()
      return
    }

    if (event.ctrlKey && event.code === 'ArrowUp') {
      event.preventDefault()
      moveOctave(1)
      return
    }
    if (event.ctrlKey && event.code === 'ArrowDown') {
      event.preventDefault()
      moveOctave(-1)
      return
    }
    if (event.ctrlKey) return
    if (event.code === 'ArrowLeft') {
      event.preventDefault()
      navigateSelection(-1)
      return
    }
    if (event.code === 'ArrowRight') {
      event.preventDefault()
      navigateSelection(1)
      return
    }

    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      if (selectionMode.value === 'range') {
        void removeSelectedRangeNotes()
      } else {
        void removeAnnotationNote()
      }
      return
    }

    if (event.code === 'ArrowUp') {
      event.preventDefault()
      moveStep(1)
      return
    }
    if (event.code === 'ArrowDown') {
      event.preventDefault()
      moveStep(-1)
      return
    }

    if (event.code === 'Numpad0') {
      event.preventDefault()
      noteDuration.value = 'whole'
      status.value = '时值已设为全音符'
      void updateSelectedAnnotationNote()
      return
    }
    if (event.code === 'Numpad2') {
      event.preventDefault()
      noteDuration.value = 'half'
      status.value = '时值已设为二分音符'
      void updateSelectedAnnotationNote()
      return
    }
    if (event.code === 'Numpad4') {
      event.preventDefault()
      noteDuration.value = 'quarter'
      status.value = '时值已设为四分音符'
      void updateSelectedAnnotationNote()
      return
    }
    if (event.code === 'Numpad8') {
      event.preventDefault()
      noteDuration.value = 'eighth'
      status.value = '时值已设为八分音符'
      void updateSelectedAnnotationNote()
      return
    }

    if (event.key === '.') {
      event.preventDefault()
      dotted.value = !dotted.value
      status.value = dotted.value ? '附点已开启' : '附点已关闭'
      void updateSelectedAnnotationNote()
      return
    }
    if (event.key === '+') {
      event.preventDefault()
      tiePending.value = !tiePending.value
      status.value = tiePending.value ? '连线待用于下一个音符' : '连线已取消'
      return
    }

    const letter = event.key.toUpperCase()
    if (!['A', 'B', 'C', 'D', 'E', 'F', 'G'].includes(letter)) return

    event.preventDefault()
    const match = notePitch.value.match(/^([A-G])(\d+)$/)
    const octave = match ? Number(match[2]) : 4
    notePitch.value = `${letter}${octave}`

    void addRealAnnotationNote(caretMeasure.value, caretRatio.value)
    naturalSign.value = false
    accidental.value = 0
  }

  onMounted(() => window.addEventListener('keydown', handleKeydown))
  onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
}
