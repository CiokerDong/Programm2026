import {
  localElements,
  findAnnotationPart,
  createAnnotationStaff,
  findAnnotationPartId,
} from '../core/staff'
import type { EditorState } from './state'
import type { useRenderer } from './useRenderer'

export function useFiles(
  state: EditorState,
  { renderMusicXml }: ReturnType<typeof useRenderer>,
) {
  const {
    status,
    rawXml,
    assistantStaff,
    clefType,
    accidental,
    dotted,
    tiePending,
    caretMeasure,
    caretRatio,
    annotationNotes,
    selectedAnnotationNote,
    selectedAnnotationElement,
    selectedHighlight,
  } = state

  async function loadFile(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    const fileName = file?.name ?? ''
    if (!file) return
    try {
      const xml = await file.text()
      rawXml.value = xml
      accidental.value = 0
      dotted.value = false
      tiePending.value = false
      caretMeasure.value = 0
      caretRatio.value = 0
      const parser = new DOMParser()
      const parsed = parser.parseFromString(xml, 'application/xml')
      assistantStaff.value = findAnnotationPart(parsed)

      if (assistantStaff.value) {
        const annotationId = findAnnotationPartId(parsed)
        const annotationPart = localElements(parsed, 'part')
          .find(part => part.getAttribute('id') === annotationId)
        const clefSign = annotationPart
          ? localElements(annotationPart, 'sign')[0]?.textContent?.trim()
          : null
        clefType.value = clefSign?.toUpperCase() === 'F' ? 'bass' : 'treble'
      } else {
        clefType.value = 'treble'
      }

      await renderMusicXml(xml)
      status.value = `已显示：${fileName}`
    } catch (error) {
      status.value = `无法显示：${error instanceof Error ? error.message : String(error)}`
    }
  }

  async function addAssistantStaff() {
    if (!rawXml.value) {
      status.value = '请先上传或加载一个 MusicXML 乐谱'
      return
    }
    try {
      const updatedXml = createAnnotationStaff(rawXml.value)
      assistantStaff.value = true
      rawXml.value = updatedXml
      annotationNotes.value = []
      selectedAnnotationNote.value = null
      selectedAnnotationElement.value = null
      selectedHighlight.value = null
      caretMeasure.value = 0
      caretRatio.value = 0
      clefType.value = 'bass'
      await renderMusicXml(updatedXml)
      status.value = '已在乐谱下方添加谱表 Annotation'
    } catch (error) {
      status.value = `添加谱表失败：${error instanceof Error ? error.message : String(error)}`
    }
  }

  function exportData() {
    const data = {
      assistantStaff: assistantStaff.value ? 'Annotation' : null,
      musicXml: rawXml.value,
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'edited-score-data.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 100)
    status.value = '已导出编辑数据 JSON'
  }

  async function loadSample() {
    try {
      const response = await fetch('/sample.musicxml')
      const xml = await response.text()
      rawXml.value = xml
      assistantStaff.value = false
      clefType.value = 'treble'
      await renderMusicXml(xml)
    } catch (error) {
      status.value = `无法加载示例：${error instanceof Error ? error.message : String(error)}`
    }
  }

  return { loadFile, addAssistantStaff, exportData, loadSample }
}
