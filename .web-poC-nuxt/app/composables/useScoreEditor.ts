import { createEditorState } from '../editor/state'
import { useRenderer } from '../editor/useRenderer'
import { useFiles } from '../editor/useFiles'
import { useClef } from '../editor/useClef'
import { useInsert } from '../editor/useInsert'
import { usePitch } from '../editor/usePitch'
import { useSequence } from '../editor/useSequence'
import { useHighlight } from '../editor/useHighlight'
import { useSelection } from '../editor/useSelection'
import { useLyrics } from '../editor/useLyrics'
import { usePointer } from '../editor/usePointer'
import { useDelete } from '../editor/useDelete'
import { useRangeDelete } from '../editor/useRangeDelete'
import { useKeyboard } from '../editor/useKeyboard'

export function useScoreEditor() {
  const state = createEditorState()
  const renderer = useRenderer(state)
  const files = useFiles(state, renderer)
  const clef = useClef(state, renderer)
  const insert = useInsert(state, renderer)
  const pitch = usePitch(state, insert)
  const sequence = useSequence(state)
  const highlight = useHighlight(state, sequence)
  const selection = useSelection(state, sequence, highlight)
  const lyrics = useLyrics(state, renderer, sequence, highlight, selection)
  const pointer = usePointer(state, sequence, highlight, selection)
  const remove = useDelete(state, renderer)
  const removeRange = useRangeDelete(state, renderer, sequence, selection)
  useKeyboard(state, clef, insert, pitch, selection, lyrics, remove, removeRange)

  return {
    ...state,
    ...files,
    ...pointer,
    ...lyrics,
  }
}
