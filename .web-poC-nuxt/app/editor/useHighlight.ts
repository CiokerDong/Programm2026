import type { AnnotationElement } from '../types/annotation'
import { nextTick } from 'vue'
import { getMeasureDuration } from '../core/elements'
import type { EditorState } from './state'
import type { useSequence } from './useSequence'

export function useHighlight(
  state: EditorState,
  { getSelectionSequence }: ReturnType<typeof useSequence>,
) {
  const { rawXml, selectedHighlight } = state

  async function updateSelectionHighlight(element: AnnotationElement) {
    await nextTick()
    const score = document.getElementById('score-area')
    const svg = document.querySelector('#score-area .score-svg svg')
    if (!score || !svg) {
      selectedHighlight.value = null
      return
    }

    const measures = Array.from(svg.querySelectorAll('g.measure'))
    const measureElement = measures[element.measureIndex]
    if (!measureElement) {
      selectedHighlight.value = null
      return
    }

    const staffs = Array.from(measureElement.querySelectorAll('g.staff'))
    const staff = staffs.length > 1 ? staffs[staffs.length - 1] : staffs[0]
    if (!staff) {
      selectedHighlight.value = null
      return
    }

    const staffRect = staff.getBoundingClientRect()
    const scoreRect = score.getBoundingClientRect()
    const renderedObjects = Array.from(staff.querySelectorAll('g.note, g.rest'))
      .filter(object => {
        const rect = object.getBoundingClientRect()
        return rect.width > 0 && rect.height > 0
      })
      .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)

    const sequence = getSelectionSequence()
      .filter(item => item.measureIndex === element.measureIndex)
    const sequenceIndex = sequence.findIndex(item =>
      item.kind === element.kind &&
      Math.abs(item.ratio - element.ratio) < 0.001,
    )

    const renderedObject = sequenceIndex >= 0
      ? renderedObjects[sequenceIndex]
      : null

    if (renderedObject) {
      const objectRect = renderedObject.getBoundingClientRect()
      const paddingX = 5
      const paddingY = 4
      selectedHighlight.value = {
        left: objectRect.left - scoreRect.left - paddingX,
        top: objectRect.top - scoreRect.top - paddingY,
        width: objectRect.width + paddingX * 2,
        height: objectRect.height + paddingY * 2,
      }
      return
    }

    const measureDuration = getMeasureDuration(rawXml.value)
    const widthRatio = Math.max(0.03, element.durationUnits / measureDuration)

    selectedHighlight.value = {
      left: staffRect.left - scoreRect.left + staffRect.width * element.ratio,
      top: staffRect.top - scoreRect.top,
      width: Math.max(18, staffRect.width * widthRatio),
      height: staffRect.height,
    }
  }

  async function updateRangeHighlight(anchor: AnnotationElement, focus: AnnotationElement) {
    await nextTick()
    const score = document.getElementById('score-area')
    const svg = document.querySelector('#score-area .score-svg svg')
    if (!score || !svg) {
      selectedHighlight.value = null
      return
    }

    const sequence = getSelectionSequence()
    const anchorIndex = sequence.findIndex(item =>
      item.kind === anchor.kind && item.measureIndex === anchor.measureIndex &&
      Math.abs(item.ratio - anchor.ratio) < 0.001,
    )
    const focusIndex = sequence.findIndex(item =>
      item.kind === focus.kind && item.measureIndex === focus.measureIndex &&
      Math.abs(item.ratio - focus.ratio) < 0.001,
    )
    if (anchorIndex < 0 || focusIndex < 0) {
      selectedHighlight.value = null
      return
    }

    const [fromIndex, toIndex] = anchorIndex <= focusIndex
      ? [anchorIndex, focusIndex]
      : [focusIndex, anchorIndex]
    const selectedSequence = sequence.slice(fromIndex, toIndex + 1)

    const scoreRect = score.getBoundingClientRect()
    const measures = Array.from(svg.querySelectorAll('g.measure'))
    let left = Number.POSITIVE_INFINITY
    let right = Number.NEGATIVE_INFINITY
    let top = Number.POSITIVE_INFINITY
    let bottom = Number.NEGATIVE_INFINITY
    let foundObject = false

    for (let measureIndex = selectedSequence[0]?.measureIndex ?? 0;
         measureIndex <= (selectedSequence[selectedSequence.length - 1]?.measureIndex ?? 0);
         measureIndex++) {
      const measureElement = measures[measureIndex]
      if (!measureElement) continue

      const staffs = Array.from(measureElement.querySelectorAll('g.staff'))
      const staff = staffs.length > 1 ? staffs[staffs.length - 1] : staffs[0]
      if (!staff) continue

      const staffRect = staff.getBoundingClientRect()
      const measureSelected = selectedSequence.filter(item => item.measureIndex === measureIndex)
      const renderedObjects = Array.from(staff.querySelectorAll('g.note, g.rest, g.mRest'))
        .filter(object => {
          const rect = object.getBoundingClientRect()
          return rect.width > 0 && rect.height > 0
        })
        .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)

      if (measureSelected.length && renderedObjects.length) {
        const measureSequence = getSelectionSequence()
          .filter(item => item.measureIndex === measureIndex)

        const firstElement = measureSelected[0]
        const lastElement = measureSelected[measureSelected.length - 1]
        if (!firstElement || !lastElement) continue

        const firstIndex = measureSequence.findIndex(item =>
          item.kind === firstElement.kind &&
          Math.abs(item.ratio - firstElement.ratio) < 0.001,
        )
        const lastIndex = measureSequence.findIndex(item =>
          item.kind === lastElement.kind &&
          Math.abs(item.ratio - lastElement.ratio) < 0.001,
        )

        const available = renderedObjects.slice(
          Math.max(0, firstIndex),
          Math.max(1, lastIndex + 1),
        )

        for (const object of available) {
          const rect = object.getBoundingClientRect()
          left = Math.min(left, rect.left)
          right = Math.max(right, rect.right)
          top = Math.min(top, staffRect.top)
          bottom = Math.max(bottom, staffRect.bottom)
          foundObject = true
        }
      }

      if (!foundObject) {
        const from = measureSelected[0]
        const to = measureSelected[measureSelected.length - 1]
        if (from && to) {
          const measureDuration = getMeasureDuration(rawXml.value)
          left = Math.min(left, staffRect.left + staffRect.width * from.ratio)
          right = Math.max(right, staffRect.left + staffRect.width *
            Math.min(1, to.ratio + to.durationUnits / measureDuration))
          top = Math.min(top, staffRect.top)
          bottom = Math.max(bottom, staffRect.bottom)
        }
      }
    }

    if (!foundObject || !Number.isFinite(left) || !Number.isFinite(right)) {
      selectedHighlight.value = null
      return
    }

    const padding = 3
    selectedHighlight.value = {
      left: left - scoreRect.left - padding,
      top: top - scoreRect.top - padding,
      width: right - left + padding * 2,
      height: bottom - top + padding * 2,
    }
  }

  return { updateSelectionHighlight, updateRangeHighlight }
}
