import type { EditorState } from './state'
import type { useSequence } from './useSequence'
import type { useHighlight } from './useHighlight'
import type { useSelection } from './useSelection'

export function usePointer(
  state: EditorState,
  { getSelectionSequence }: ReturnType<typeof useSequence>,
  { updateSelectionHighlight, updateRangeHighlight }: ReturnType<typeof useHighlight>,
  { syncSelectedElement }: ReturnType<typeof useSelection>,
) {
  const {
    status,
    assistantStaff,
    clefType,
    clefSelected,
    selectedAnnotationNote,
    selectedAnnotationElement,
    selectedHighlight,
    selectionMode,
    rangeAnchor,
    rangeFocus,
  } = state

  function selectNearestElementFromClick(event: MouseEvent) {
    if (!assistantStaff.value) return

    const svg = document.querySelector('#score-area .score-svg svg')
    if (!svg) return

    const scoreRect = document.getElementById('score-area')?.getBoundingClientRect()
    const measures = Array.from(svg.querySelectorAll('g.measure'))

    for (const measureElement of measures) {
      const staffs = Array.from(measureElement.querySelectorAll('g.staff'))
      const staff = staffs.length > 1 ? staffs[staffs.length - 1] : staffs[0]
      if (!staff) continue

      for (const clef of Array.from(staff.querySelectorAll('g.clef'))) {
        const rect = clef.getBoundingClientRect()
        if (
          event.clientX >= rect.left - 4 && event.clientX <= rect.right + 4 &&
          event.clientY >= rect.top - 4 && event.clientY <= rect.bottom + 4 &&
          scoreRect
        ) {
          clefSelected.value = true
          selectionMode.value = 'single'
          rangeAnchor.value = null
          selectedAnnotationNote.value = null
          selectedAnnotationElement.value = null
          selectedHighlight.value = {
            left: rect.left - scoreRect.left - 4,
            top: rect.top - scoreRect.top - 4,
            width: rect.width + 8,
            height: rect.height + 8,
          }
          status.value = `已选中谱号（当前：${clefType.value === 'treble' ? 'G' : 'F'}）；按 G 或 F 改变谱号`
          return
        }
      }
    }

    for (let measureIndex = 0; measureIndex < measures.length; measureIndex++) {
      const measureElement = measures[measureIndex]
      if (!measureElement) continue
      const staffs = Array.from(measureElement.querySelectorAll('g.staff'))
      const staff = staffs.length > 1 ? staffs[staffs.length - 1] : staffs[0]
      if (!staff) continue

      const staffRect = staff.getBoundingClientRect()
      if (
        event.clientX < staffRect.left ||
        event.clientX > staffRect.right ||
        event.clientY < staffRect.top ||
        event.clientY > staffRect.bottom
      ) continue

      const measureSequence = getSelectionSequence().filter(item => item.measureIndex === measureIndex)
      if (!measureSequence.length) continue

      const renderedObjects = Array.from(staff.querySelectorAll('g.note, g.rest, g.mRest'))
        .map((object) => {
          const symbol = object.querySelector('use')
          const hitObject = symbol ?? object
          const rect = hitObject.getBoundingClientRect()
          return { rect }
        })
        .filter(item => item.rect.width > 0 && item.rect.height > 0)
        .sort((a, b) => a.rect.left - b.rect.left)

      let hitIndex = renderedObjects.findIndex(item =>
        event.clientX >= item.rect.left - 4 &&
        event.clientX <= item.rect.right + 4 &&
        event.clientY >= item.rect.top - 4 &&
        event.clientY <= item.rect.bottom + 4,
      )

      if (hitIndex < 0) {
        const nearestObject = [...renderedObjects].sort((a, b) => {
          const ax = a.rect.left + a.rect.width / 2
          const ay = a.rect.top + a.rect.height / 2
          const bx = b.rect.left + b.rect.width / 2
          const by = b.rect.top + b.rect.height / 2
          return Math.hypot(event.clientX - ax, event.clientY - ay)
            - Math.hypot(event.clientX - bx, event.clientY - by)
        })[0]

        if (!nearestObject) continue
        const xDistance = Math.max(nearestObject.rect.left - event.clientX, 0, event.clientX - nearestObject.rect.right)
        const yDistance = Math.max(nearestObject.rect.top - event.clientY, 0, event.clientY - nearestObject.rect.bottom)
        if (Math.hypot(xDistance, yDistance) > 18) continue
        hitIndex = renderedObjects.indexOf(nearestObject)
      }

      const nearest = measureSequence[hitIndex]
      if (!nearest) continue

      if (event.ctrlKey) {
        if (!rangeAnchor.value || selectionMode.value !== 'single') {
          syncSelectedElement(nearest)
          rangeAnchor.value = nearest
          rangeFocus.value = null
          selectionMode.value = 'single'
          status.value = '请先以普通左键选中第一个元素，再按住 Ctrl选择另一个元素'
          updateSelectionHighlight(nearest)
          return
        }

        selectionMode.value = 'range'
        rangeFocus.value = nearest
        syncSelectedElement(nearest)
        clefSelected.value = false
        void updateRangeHighlight(rangeAnchor.value, nearest)
        status.value = '已全选两个元素之间的区域'
        return
      }

      selectionMode.value = 'single'
      rangeAnchor.value = nearest
      rangeFocus.value = null
      syncSelectedElement(nearest)
      updateSelectionHighlight(nearest)
      status.value = nearest.kind === 'note'
        ? `已选中音符 ${nearest.note?.step}${nearest.note?.octave}`
        : '已选中休止符'
      return
    }
  }

  return { selectNearestElementFromClick }
}
