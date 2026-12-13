import type { AnnotationElement, AnnotationNote } from '../types/annotation'
import { nextTick } from 'vue'
import { localElements, findAnnotationPartId } from '../core/staff'
import type { EditorState } from './state'
import type { useRenderer } from './useRenderer'
import type { useSequence } from './useSequence'
import type { useHighlight } from './useHighlight'
import type { useSelection } from './useSelection'

export function useLyrics(
  state: EditorState,
  { renderMusicXml }: ReturnType<typeof useRenderer>,
  { getSelectionSequence }: ReturnType<typeof useSequence>,
  { updateSelectionHighlight }: ReturnType<typeof useHighlight>,
  { syncSelectedElement }: ReturnType<typeof useSelection>,
) {
  const {
    status,
    rawXml,
    lyricEditing,
    lyricDraft,
    lyricInput,
    annotationNotes,
    selectedAnnotationNote,
    selectionMode,
    rangeAnchor,
    rangeFocus,
  } = state

  async function startLyricEditing() {
    if (selectionMode.value !== 'single' || !selectedAnnotationNote.value) {
      status.value = '请先单独选中一个音符，再按 Ctrl+L 添加文本标注'
      return
    }

    lyricEditing.value = true
    lyricDraft.value = selectedAnnotationNote.value.lyricText ?? ''
    status.value = '文本标注状态：输入内容；按空格保存并移动到下一个音符'
    await nextTick()
    lyricInput.value?.focus()
    lyricInput.value?.select()
  }

  function stopLyricEditing(statusText = '已退出文本标注状态') {
    lyricEditing.value = false
    lyricDraft.value = ''
    status.value = statusText
  }

  function nextAnnotationNote(current: AnnotationNote): AnnotationNote | null {
    const notes = getSelectionSequence()
      .filter((element): element is AnnotationElement & { note: AnnotationNote } =>
        element.kind === 'note' && Boolean(element.note),
      )
      .map(element => element.note)
    const currentIndex = notes.findIndex(note => note === current || (
      note.measureIndex === current.measureIndex &&
      Math.abs(note.ratio - current.ratio) < 0.001
    ))
    return currentIndex >= 0 ? notes[currentIndex + 1] ?? null : null
  }

  async function saveLyric(advance: boolean) {
    const selected = selectedAnnotationNote.value
    if (!selected || !rawXml.value) return

    try {
      const xml = new DOMParser().parseFromString(rawXml.value, 'application/xml')
      if (xml.querySelector('parsererror')) throw new Error('无效的 MusicXML')

      const annotationId = findAnnotationPartId(xml)
      const annotationPart = localElements(xml, 'part')
        .find(part => part.getAttribute('id') === annotationId)
      if (!annotationPart) throw new Error('未找到 Annotation谱表数据')

      const measure = Array.from(annotationPart.children)
        .filter(child => child.localName === 'measure')[selected.measureIndex]
      if (!measure) throw new Error('未找到当前音符所在小节')

      const measureNotes = annotationNotes.value
        .filter(note => note.measureIndex === selected.measureIndex)
        .sort((a, b) => a.ratio - b.ratio)
      const noteIndex = measureNotes.findIndex(note => note === selected || Math.abs(note.ratio - selected.ratio) < 0.001)
      const xmlNotes = Array.from(measure.children)
        .filter(child => child.localName === 'note' && !Array.from(child.children).some(item => item.localName === 'rest'))
      const xmlNote = xmlNotes[noteIndex]
      if (!xmlNote) throw new Error('MusicXML 中未找到选中的音符')

      const existingLyric = Array.from(xmlNote.children).find(child => child.localName === 'lyric')
      const text = lyricDraft.value
      selected.lyricText = text || undefined

      if (!text) {
        if (existingLyric) xmlNote.removeChild(existingLyric)
      } else {
        const namespace = xml.documentElement.namespaceURI ?? undefined
        const create = (name: string) => namespace
          ? xml.createElementNS(namespace, name)
          : xml.createElement(name)
        const lyric = existingLyric ?? create('lyric')
        let textElement = Array.from(lyric.children).find(child => child.localName === 'text')
        if (!textElement) {
          textElement = create('text')
          lyric.appendChild(textElement)
        }
        textElement.textContent = text
        if (!existingLyric) xmlNote.appendChild(lyric)
      }

      rawXml.value = new XMLSerializer().serializeToString(xml)
      const nextNote = advance ? nextAnnotationNote(selected) : null
      await renderMusicXml(rawXml.value)

      if (nextNote) {
        const nextElement: AnnotationElement = {
          kind: 'note',
          measureIndex: nextNote.measureIndex,
          ratio: nextNote.ratio,
          durationUnits: nextNote.durationUnits,
          note: nextNote,
        }
        selectionMode.value = 'single'
        rangeAnchor.value = nextElement
        rangeFocus.value = null
        syncSelectedElement(nextElement)
        lyricDraft.value = nextNote.lyricText ?? ''
        await updateSelectionHighlight(nextElement)
        status.value = `文本“${text}”已保存；请输入下一个音符的标注`
        await nextTick()
        lyricInput.value?.focus()
        lyricInput.value?.select()
        return
      }

      const currentElement: AnnotationElement = {
        kind: 'note',
        measureIndex: selected.measureIndex,
        ratio: selected.ratio,
        durationUnits: selected.durationUnits,
        note: selected,
      }
      syncSelectedElement(currentElement)
      await updateSelectionHighlight(currentElement)
      if (advance) {
        stopLyricEditing(`文本“${text}”已保存；已到最后一个音符`)
      } else {
        status.value = `文本“${text}”已保存`
        await nextTick()
        lyricInput.value?.focus()
      }
    } catch (error) {
      status.value = `保存文本标注失败：${error instanceof Error ? error.message : String(error)}`
    }
  }

  return { startLyricEditing, stopLyricEditing, saveLyric }
}
