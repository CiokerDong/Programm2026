import { localElements, openAnnotation } from '../core/staff'
import type { EditorState } from './state'
import type { useRenderer } from './useRenderer'

export function useClef(
  state: EditorState,
  { commitXml }: ReturnType<typeof useRenderer>,
) {
  const { status, rawXml, assistantStaff, clefType } = state

  async function applyAnnotationClef(nextType: 'treble' | 'bass') {
    if (!rawXml.value) {
      status.value = '请先上传或加载一个 MusicXML 乐谱'
      return
    }
    if (!assistantStaff.value) {
      status.value = '请先添加 Annotation谱表'
      return
    }

    clefType.value = nextType

    try {
      const { xml, measures, create } = openAnnotation(rawXml.value)

      if (!measures.length) throw new Error('Annotation谱表没有小节')

      const updateClefs = (clefs: Element[]) => {
        for (const clef of clefs) {
          let sign = localElements(clef, 'sign')[0]
          let line = localElements(clef, 'line')[0]
          if (!sign) {
            sign = create('sign')
            clef.appendChild(sign)
          }
          if (!line) {
            line = create('line')
            clef.appendChild(line)
          }
          sign.textContent = clefType.value === 'treble' ? 'G' : 'F'
          line.textContent = clefType.value === 'treble' ? '2' : '4'
          const octaveChanges = localElements(clef, 'clef-octave-change')
          octaveChanges.forEach(element => clef.removeChild(element))
        }
      }

      for (const measure of measures) {
        const existingClefs = localElements(measure, 'clef')
        if (existingClefs.length) updateClefs(existingClefs)
      }

      const firstMeasure = measures[0]
      if (!firstMeasure) throw new Error('Annotation谱表没有小节')

      if (!localElements(firstMeasure, 'clef').length) {
        let attributes = Array.from(firstMeasure.children)
          .find(child => child.localName === 'attributes')
        if (!attributes) {
          attributes = create('attributes')
          firstMeasure.insertBefore(attributes, firstMeasure.firstChild)
        }
        const clef = create('clef')
        const sign = create('sign')
        sign.textContent = clefType.value === 'treble' ? 'G' : 'F'
        const line = create('line')
        line.textContent = clefType.value === 'treble' ? '2' : '4'
        clef.appendChild(sign)
        clef.appendChild(line)
        attributes.appendChild(clef)
      }

      await commitXml(xml)
      status.value = clefType.value === 'treble'
        ? 'Annotation谱号已设为高音谱号（G谱号）'
        : 'Annotation谱号已设为低音谱号（F谱号）'
    } catch (error) {
      status.value = `更改谱号失败：${error instanceof Error ? error.message : String(error)}`
    }
  }

  return { applyAnnotationClef }
}
