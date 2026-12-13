import type { AnnotationElement, AnnotationNote, NoteDuration, SelectionMode } from '../types/annotation'
import { ref, useTemplateRef } from 'vue'

/** Each mounted editor owns its refs, including selection and text input. */
export function createEditorState() {
  const svg = ref('')
  const status = ref('')
  const rawXml = ref('')
  const assistantStaff = ref(false)
  const clefType = ref<'treble' | 'bass'>('bass')
  const notePitch = ref('C4')
  const noteDuration = ref<NoteDuration>('quarter')
  const accidental = ref<-2 | -1 | 0 | 1 | 2>(0)
  const dotted = ref(false)
  const tiePending = ref(false)
  const caretMeasure = ref(0)
  const caretRatio = ref(0)
  const naturalSign = ref(false)
  const clefSelected = ref(false)
  const lyricEditing = ref(false)
  const lyricDraft = ref('')
  const lyricInput = useTemplateRef<{ focus: () => void; select: () => void }>('lyricInput')

  const annotationNotes = ref<AnnotationNote[]>([])
  const selectedAnnotationNote = ref<AnnotationNote | null>(null)
  const selectedAnnotationElement = ref<AnnotationElement | null>(null)
  const selectedHighlight = ref<{ left: number; top: number; width: number; height: number } | null>(null)

  const selectionMode = ref<SelectionMode>('none')
  const rangeAnchor = ref<AnnotationElement | null>(null)
  const rangeFocus = ref<AnnotationElement | null>(null)

  return {
    svg,
    status,
    rawXml,
    assistantStaff,
    clefType,
    notePitch,
    noteDuration,
    accidental,
    dotted,
    tiePending,
    caretMeasure,
    caretRatio,
    naturalSign,
    clefSelected,
    lyricEditing,
    lyricDraft,
    lyricInput,
    annotationNotes,
    selectedAnnotationNote,
    selectedAnnotationElement,
    selectedHighlight,
    selectionMode,
    rangeAnchor,
    rangeFocus,
  }
}

export type EditorState = ReturnType<typeof createEditorState>
