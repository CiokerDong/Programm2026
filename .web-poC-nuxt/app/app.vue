<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import LyricEditor from './components/LyricEditor.vue'
import type {
  AnnotationElement,
  AnnotationNote,
  NoteDuration,
  SelectionMode,
} from './types/annotation'

const svg = ref('')
const status = ref('')
const rawXml = ref('')
const mode = ref<'note' | null>(null)
const assistantStaff = ref(false)
let toolkit: any = null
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
const lyricInput = ref<{ focus: () => void; select: () => void } | null>(null)

const annotationNotes = ref<AnnotationNote[]>([])
const selectedAnnotationNote = ref<AnnotationNote | null>(null)
const selectedAnnotationElement = ref<AnnotationElement | null>(null)
const selectedHighlight = ref<{ left: number; top: number; width: number; height: number } | null>(null)

const selectionMode = ref<SelectionMode>('none')
const rangeAnchor = ref<AnnotationElement | null>(null)
const rangeFocus = ref<AnnotationElement | null>(null)

function localElements(root: Document | Element, localName: string): Element[] {
  return Array.from(root.getElementsByTagName('*')).filter(
    element => element.localName === localName,
  )
}

function findAnnotationPart(xml: Document): boolean {
  return localElements(xml, 'score-part').some(part => {
    const names = localElements(part, 'part-name')
    return names.some(name => name.textContent?.trim().toLocaleLowerCase() === 'annotation')
  })
}

function createAnnotationStaff(xmlText: string): string {
  const parser = new DOMParser()
  const xml = parser.parseFromString(xmlText, 'application/xml')
  if (xml.querySelector('parsererror')) throw new Error('无效的 MusicXML')
  if (findAnnotationPart(xml)) {
    assistantStaff.value = true
    return xmlText
  }

  const root = xml.documentElement
  const namespace = root.namespaceURI ?? undefined
  const create = (name: string) => namespace
    ? xml.createElementNS(namespace, name)
    : xml.createElement(name)

  let partList = localElements(xml, 'part-list')[0]
  if (!partList) {
    partList = create('part-list')
    root.insertBefore(partList, root.firstElementChild?.nextSibling ?? null)
  }

  const scoreParts = localElements(xml, 'score-part')
  let index = 1
  let annotationId = 'PAnnotation'
  const existingIds = new Set(scoreParts.map(part => part.getAttribute('id') ?? '').filter(Boolean))
  while (existingIds.has(annotationId)) {
    index += 1
    annotationId = `PAnnotation${index}`
  }

  const scorePart = create('score-part')
  scorePart.setAttribute('id', annotationId)
  const partName = create('part-name')
  partName.textContent = 'Annotation'
  scorePart.appendChild(partName)
  partList.appendChild(scorePart)

  const allParts = localElements(xml, 'part')
  const sourcePart = allParts.find(part => part.getAttribute('id') === scoreParts[0]?.getAttribute('id')) ?? allParts[0]
  const measures = sourcePart ? Array.from(sourcePart.children).filter(child => child.localName === 'measure') : []

  const divisionsNodes = localElements(xml, 'divisions')
  const divisions = Number(divisionsNodes[0]?.textContent ?? '1') || 1
  const beatNodes = localElements(xml, 'beats')
  const beatTypeNodes = localElements(xml, 'beat-type')
  const beats = Number(beatNodes[0]?.textContent ?? '4') || 4
  const beatType = Number(beatTypeNodes[0]?.textContent ?? '4') || 4
  const measureDuration = divisions * beats * 4 / beatType

  function restType(duration: number): string {
    const whole = divisions * 4
    if (duration >= whole) return 'whole'
    if (duration >= whole / 2) return 'half'
    if (duration >= whole / 4) return 'quarter'
    if (duration >= whole / 8) return 'eighth'
    return '16th'
  }

  const annotationPart = create('part')
  annotationPart.setAttribute('id', annotationId)

  measures.forEach((sourceMeasure, measureIndex) => {
    const measure = create('measure')
    const number = sourceMeasure.getAttribute('number')
    if (number) measure.setAttribute('number', number)

    const sourceAttributes = localElements(sourceMeasure, 'attributes')[0]
    const copiedAttributeNames = new Set(['divisions', 'key', 'time'])
    const attributesToCopy = sourceAttributes
      ? Array.from(sourceAttributes.children).filter(child => copiedAttributeNames.has(child.localName))
      : []

    if (measureIndex === 0 || attributesToCopy.length) {
      const attributes = create('attributes')

      if (attributesToCopy.length) {
        attributesToCopy.forEach(child => attributes.appendChild(child.cloneNode(true)))
        if (measureIndex === 0 && !attributesToCopy.some(child => child.localName === 'divisions')) {
          const divisionsElement = create('divisions')
          divisionsElement.textContent = String(divisions)
          attributes.insertBefore(divisionsElement, attributes.firstChild)
        }
      } else if (measureIndex === 0) {
        const divisionsElement = create('divisions')
        divisionsElement.textContent = String(divisions)
        attributes.appendChild(divisionsElement)

        const time = create('time')
        const beatsElement = create('beats')
        beatsElement.textContent = String(beats)
        const beatTypeElement = create('beat-type')
        beatTypeElement.textContent = String(beatType)
        time.appendChild(beatsElement)
        time.appendChild(beatTypeElement)
        attributes.appendChild(time)
      }

      if (measureIndex === 0) {
        const clef = create('clef')
        const sign = create('sign')
        sign.textContent = 'F'
        const line = create('line')
        line.textContent = '4'
        clef.appendChild(sign)
        clef.appendChild(line)
        attributes.appendChild(clef)
      }

      if (attributes.children.length) measure.appendChild(attributes)
    }

    const rest = create('note')
    const restElement = create('rest')
    restElement.setAttribute('measure', 'yes')
    rest.appendChild(restElement)
    const durationElement = create('duration')
    durationElement.textContent = String(measureDuration)
    rest.appendChild(durationElement)
    const voice = create('voice')
    voice.textContent = '1'
    rest.appendChild(voice)
    const type = create('type')
    type.textContent = restType(measureDuration)
    rest.appendChild(type)
    measure.appendChild(rest)
    annotationPart.appendChild(measure)
  })

  root.appendChild(annotationPart)
  assistantStaff.value = true
  return new XMLSerializer().serializeToString(xml)
}

async function ensureToolkit() {
  if (toolkit) return toolkit
  const [{ default: createVerovioModule }, { VerovioToolkit }] = await Promise.all([
    import('verovio/wasm'),
    import('verovio/esm'),
  ])
  const module = await createVerovioModule()
  toolkit = new VerovioToolkit(module)
  toolkit.setOptions({
    scale: 45,
    pageHeight: 1400,
    pageWidth: 2100,
    breaks: 'auto',
  })
  return toolkit
}

async function renderMusicXml(xml: string) {
  status.value = '正在渲染…'
  const verovio = await ensureToolkit()
  verovio.loadData(xml)
  svg.value = verovio.renderToSVG(1)
  await nextTick()
  status.value = 'MusicXML 已显示'
}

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

function findAnnotationPartId(xml: Document): string | null {
  for (const scorePart of localElements(xml, 'score-part')) {
    const names = localElements(scorePart, 'part-name')
    const isAnnotation = names.some(name => name.textContent?.trim().toLocaleLowerCase() === 'annotation')
    if (isAnnotation) return scorePart.getAttribute('id')
  }
  return null
}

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
    const parser = new DOMParser()
    const xml = parser.parseFromString(rawXml.value, 'application/xml')
    if (xml.querySelector('parsererror')) throw new Error('无效的 MusicXML')

    const annotationId = findAnnotationPartId(xml)
    if (!annotationId) throw new Error('未找到 Annotation谱表')

    const annotationPart = localElements(xml, 'part')
      .find(part => part.getAttribute('id') === annotationId)
    if (!annotationPart) throw new Error('未找到 Annotation谱表数据')

    const namespace = xml.documentElement.namespaceURI ?? undefined
    const create = (name: string) => namespace
      ? xml.createElementNS(namespace, name)
      : xml.createElement(name)

    const measures = Array.from(annotationPart.children)
      .filter(child => child.localName === 'measure')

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

    const updatedXml = new XMLSerializer().serializeToString(xml)
    rawXml.value = updatedXml
    await renderMusicXml(updatedXml)
    status.value = clefType.value === 'treble'
      ? 'Annotation谱号已设为高音谱号（G谱号）'
      : 'Annotation谱号已设为低音谱号（F谱号）'
  } catch (error) {
    status.value = `更改谱号失败：${error instanceof Error ? error.message : String(error)}`
  }
}

async function changeAnnotationClef(event: Event) {
  const select = event.target as HTMLSelectElement
  await applyAnnotationClef(select.value === 'bass' ? 'bass' : 'treble')
}

function addRestMeasureContent(measure: Element, xml: Document, create: (name: string) => Element, duration: number, divisions = 1, durationType?: typeof noteDuration.value, dotted = false) {
  const rest = create('note')
  const restElement = create('rest')
  rest.appendChild(restElement)
  const durationElement = create('duration')
  durationElement.textContent = String(duration)
  rest.appendChild(durationElement)
  const voice = create('voice')
  voice.textContent = '1'
  rest.appendChild(voice)

  if (!durationType) {
    const candidates: Array<typeof noteDuration.value> = ['whole', 'half', 'quarter', 'eighth']
    const candidateUnits: Record<typeof noteDuration.value, number> = {
      whole: divisions * 4,
      half: divisions * 2,
      quarter: divisions,
      eighth: divisions / 2,
    }

    for (const candidate of candidates) {
      const candidateDuration = candidateUnits[candidate]
      if (candidateDuration > 0 && Math.abs(duration - candidateDuration) < 0.001) {
        durationType = candidate
        dotted = false
        break
      }
      if (candidateDuration > 0 && Math.abs(duration - candidateDuration * 1.5) < 0.001) {
        durationType = candidate
        dotted = true
        break
      }
    }
  }

  const type = create('type')
  type.textContent = durationType ?? (duration >= divisions * 2 ? 'half' : duration >= divisions ? 'quarter' : 'eighth')
  rest.appendChild(type)
  if (dotted) rest.appendChild(create('dot'))
  measure.appendChild(rest)
}

function appendLyric(note: Element, lyricText: string | undefined, create: (name: string) => Element) {
  if (!lyricText) return
  const lyric = create('lyric')
  const text = create('text')
  text.textContent = lyricText
  lyric.appendChild(text)
  note.appendChild(lyric)
}

async function addRealAnnotationNote(measureIndex: number, positionRatio: number) {
  if (!rawXml.value) {
    status.value = '请先上传或加载一个 MusicXML 乐谱'
    return
  }

  try {
    const parser = new DOMParser()
    const xml = parser.parseFromString(rawXml.value, 'application/xml')
    if (xml.querySelector('parsererror')) throw new Error('无效的 MusicXML')

    const annotationId = findAnnotationPartId(xml)
    if (!annotationId) throw new Error('未找到 Annotation谱表')

    const annotationPart = localElements(xml, 'part')
      .find(part => part.getAttribute('id') === annotationId)
    if (!annotationPart) throw new Error('未找到 Annotation谱表数据')

    const measures = Array.from(annotationPart.children)
      .filter(child => child.localName === 'measure')
    const measure = measures[measureIndex]
    if (!measure) throw new Error('未找到点击的小节')

    const divisions = Number(localElements(xml, 'divisions')[0]?.textContent ?? '1') || 1
    const beats = Number(localElements(xml, 'beats')[0]?.textContent ?? '4') || 4
    const beatType = Number(localElements(xml, 'beat-type')[0]?.textContent ?? '4') || 4
    const measureDuration = divisions * beats * 4 / beatType

    const durationUnits: Record<typeof noteDuration.value, number> = {
      whole: measureDuration,
      half: Math.round(measureDuration / 2),
      quarter: divisions,
      eighth: Math.max(1, Math.round(divisions / 2)),
    }

    let noteDurationUnits = durationUnits[noteDuration.value]
    if (dotted.value) noteDurationUnits = Math.round(noteDurationUnits * 1.5)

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

    const namespace = xml.documentElement.namespaceURI ?? undefined
    const create = (name: string) => namespace
      ? xml.createElementNS(namespace, name)
      : xml.createElement(name)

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

      const note = create('note')
      const pitch = create('pitch')
      const step = create('step')
      step.textContent = noteRecord.step
      pitch.appendChild(step)
      const octave = create('octave')
      octave.textContent = String(noteRecord.octave)
      if (noteRecord.alter !== 0) {
        const alter = create('alter')
        alter.textContent = String(noteRecord.alter)
        pitch.appendChild(alter)
      }
      pitch.appendChild(octave)
      note.appendChild(pitch)

      const duration = create('duration')
      duration.textContent = String(noteRecord.durationUnits)
      note.appendChild(duration)
      const voice = create('voice')
      voice.textContent = '1'
      note.appendChild(voice)
      const type = create('type')
      type.textContent = noteRecord.durationType
      note.appendChild(type)
      if (noteRecord.dotted) note.appendChild(create('dot'))

      if (noteRecord.naturalSign) {
        const accidentalElement = create('accidental')
        accidentalElement.textContent = 'natural'
        note.appendChild(accidentalElement)
      } else if (noteRecord.alter === 2) {
        const accidentalElement = create('accidental')
        accidentalElement.textContent = 'double-sharp'
        note.appendChild(accidentalElement)
      } else if (noteRecord.alter === 1) {
        const accidentalElement = create('accidental')
        accidentalElement.textContent = 'sharp'
        note.appendChild(accidentalElement)
      } else if (noteRecord.alter === -1) {
        const accidentalElement = create('accidental')
        accidentalElement.textContent = 'flat'
        note.appendChild(accidentalElement)
      } else if (noteRecord.alter === -2) {
        const accidentalElement = create('accidental')
        accidentalElement.textContent = 'flat-flat'
        note.appendChild(accidentalElement)
      }

      if (noteRecord.tieStart || noteRecord.tieStop) {
        const tieNotations = create('notations')
        if (noteRecord.tieStart) {
          const tie = create('tie')
          tie.setAttribute('type', 'start')
          note.appendChild(tie)
        }
        if (noteRecord.tieStop) {
          const tie = create('tie')
          tie.setAttribute('type', 'stop')
          note.appendChild(tie)
        }
        if (noteRecord.tieStart) {
          const tied = create('tied')
          tied.setAttribute('type', 'start')
          tieNotations.appendChild(tied)
        }
        if (noteRecord.tieStop) {
          const tied = create('tied')
          tied.setAttribute('type', 'stop')
          tieNotations.appendChild(tied)
        }
        note.appendChild(tieNotations)
      }

      appendLyric(note, noteRecord.lyricText, create)
      measure.appendChild(note)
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
    status.value = `已在Annotation谱表第 ${measureIndex + 1} 小节写入 ${formatPitchWithAccidental()}${dotted.value ? '（附点）' : ''}`
  } catch (error) {
    status.value = `写入音符失败：${error instanceof Error ? error.message : String(error)}`
  }
}

function formatPitchWithAccidental(): string {
  const match = notePitch.value.match(/^([A-G])(\d+)$/)
  if (!match) return notePitch.value
  const [, step, octave] = match
  const accidentalText = accidental.value === 2
    ? '##'
    : accidental.value === 1
      ? '#'
      : accidental.value === -1
        ? 'b'
        : accidental.value === -2
          ? 'bb'
          : ''
  return `${step}${accidentalText}${octave}`
}

function moveStep(direction: 1 | -1) {
  const match = notePitch.value.match(/^([A-G])(\d+)$/)
  if (!match) return
  const steps = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
  const step = match[1]
  const octave = Number(match[2])
  if (!step) return
  let index = steps.indexOf(step)
  let nextOctave = octave
  index += direction
  while (index < 0) {
    index += 7
    nextOctave -= 1
  }
  while (index >= 7) {
    index -= 7
    nextOctave += 1
  }
  nextOctave = Math.max(1, Math.min(7, nextOctave))
  const nextStep = steps[index]
  if (!nextStep) return
  notePitch.value = `${nextStep}${nextOctave}`
  status.value = `音高已移到 ${direction === 1 ? '上' : '下'}一个音名：${formatPitchWithAccidental()}`
  void updateSelectedAnnotationNote()
}

function moveOctave(direction: 1 | -1) {
  const match = notePitch.value.match(/^([A-G])(\d+)$/)
  if (!match) return
  const step = match[1]
  const octave = Number(match[2])
  if (!step) return
  const nextOctave = Math.max(1, Math.min(7, octave + direction))
  notePitch.value = `${step}${nextOctave}`
  status.value = `音高已移到 ${direction === 1 ? '高' : '低'}八度：${formatPitchWithAccidental()}`
  void updateSelectedAnnotationNote()
}

function updateOctave(direction: 1 | -1) {
  const match = notePitch.value.match(/^([A-G])(\d+)$/)
  if (!match) return
  const step = match[1]
  const octave = Number(match[2])
  const nextOctave = Math.max(1, Math.min(7, octave + direction))
  notePitch.value = `${step}${nextOctave}`
  status.value = `音高已移到 ${direction === 1 ? '高' : '低'}八度：${formatPitchWithAccidental()}`
  void updateSelectedAnnotationNote()
}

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
    status.value = `变音：${formatPitchWithAccidental()}`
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
    status.value = `变音：${formatPitchWithAccidental()}`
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

function pitchFromStaffPosition(rect: DOMRect, clientY: number): string {
  const naturalNotes: Array<[string, number]> = [
    ['C3', 48], ['D3', 50], ['E3', 52], ['F3', 53], ['G3', 55], ['A3', 57], ['B3', 59],
    ['C4', 60], ['D4', 62], ['E4', 64], ['F4', 65], ['G4', 67], ['A4', 69], ['B4', 71],
    ['C5', 72], ['D5', 74], ['E5', 76], ['F5', 77], ['G5', 79], ['A5', 81], ['B5', 83],
    ['C6', 84], ['D6', 86], ['E6', 88], ['F6', 89], ['G6', 91], ['A6', 93], ['B6', 95],
  ] as const

  const diatonicIndex = (pitch: string) => {
    const match = pitch.match(/^([A-G])(\d)$/)
    if (!match) return 0
    const letter = match[1]
    if (!letter) return 0
    const letters: Record<string, number> = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 }
    const letterIndex = letters[letter]
    if (letterIndex === undefined) return 0
    const octaveText = match[2]
    if (!octaveText) return 0
    return Number(octaveText) * 7 + letterIndex
  }

  const topPitch = clefType.value === 'treble' ? 'F5' : 'A3'
  const topIndex = diatonicIndex(topPitch)
  const stepHeight = rect.height / 8
  const relativeStep = Math.round((clientY - rect.top) / stepHeight)

  let nearestPitch = 'C3'
  let nearestDistance = Number.POSITIVE_INFINITY
  for (const [pitch] of naturalNotes) {
    const yOffset = (topIndex - diatonicIndex(pitch)) * stepHeight
    const distance = Math.abs(clientY - (rect.top + yOffset))
    if (distance < nearestDistance) {
      nearestPitch = pitch
      nearestDistance = distance
    }
  }

  return nearestPitch
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))

async function removeAnnotationNote() {
  if (!rawXml.value) {
    status.value = '请先上传或加载一个 MusicXML 乐谱'
    return
  }

  const candidates = annotationNotes.value
    .filter(note => note.measureIndex === caretMeasure.value)
    .sort((a, b) =>
      Math.abs(a.ratio - caretRatio.value) - Math.abs(b.ratio - caretRatio.value),
    )

  if (!candidates.length) {
    status.value = '当前光标位置没有可移除的音符'
    return
  }

  const target = candidates[0]
  if (!target) return

  annotationNotes.value = annotationNotes.value.filter(note => note !== target)
  selectedAnnotationNote.value = null
  selectedAnnotationElement.value = null
  selectedHighlight.value = null

  try {
    const parser = new DOMParser()
    const xml = parser.parseFromString(rawXml.value, 'application/xml')
    if (xml.querySelector('parsererror')) throw new Error('无效的 MusicXML')

    const annotationId = findAnnotationPartId(xml)
    if (!annotationId) throw new Error('未找到 Annotation谱表')

    const annotationPart = localElements(xml, 'part')
      .find(part => part.getAttribute('id') === annotationId)
    if (!annotationPart) throw new Error('未找到 Annotation谱表数据')

    const measures = Array.from(annotationPart.children)
      .filter(child => child.localName === 'measure')
    const measure = measures[caretMeasure.value]
    if (!measure) throw new Error('未找到当前小节')

    const divisions = Number(localElements(xml, 'divisions')[0]?.textContent ?? '1') || 1
    const beats = Number(localElements(xml, 'beats')[0]?.textContent ?? '4') || 4
    const beatType = Number(localElements(xml, 'beat-type')[0]?.textContent ?? '4') || 4
    const measureDuration = divisions * beats * 4 / beatType

    const namespace = xml.documentElement.namespaceURI ?? undefined
    const create = (name: string) => namespace
      ? xml.createElementNS(namespace, name)
      : xml.createElement(name)

    Array.from(measure.children).forEach(child => {
      if (['note', 'backup', 'forward'].includes(child.localName)) {
        measure.removeChild(child)
      }
    })

    const remaining = annotationNotes.value
      .filter(note => note.measureIndex === caretMeasure.value)
      .sort((a, b) => a.ratio - b.ratio)

    const targetStart = Math.round(target.ratio * measureDuration)
    const targetEnd = targetStart + target.durationUnits
    let targetRestAdded = false
    let cursor = 0

    for (const noteRecord of remaining) {
      const noteStart = Math.round(noteRecord.ratio * measureDuration)

      if (noteStart > cursor) {
        if (!targetRestAdded && targetStart >= cursor && targetStart < noteStart) {
          if (targetStart > cursor) {
            addRestMeasureContent(measure, xml, create, targetStart - cursor, divisions)
            cursor = targetStart
          }
          addRestMeasureContent(
            measure,
            xml,
            create,
            target.durationUnits,
            divisions,
            target.durationType,
            target.dotted,
          )
          targetRestAdded = true
          cursor = targetEnd
        }

        if (noteStart > cursor) {
          addRestMeasureContent(measure, xml, create, noteStart - cursor, divisions)
        }
      }

      const note = create('note')
      const pitch = create('pitch')
      const step = create('step')
      step.textContent = noteRecord.step
      pitch.appendChild(step)
      const octave = create('octave')
      octave.textContent = String(noteRecord.octave)
      if (noteRecord.alter !== 0) {
        const alter = create('alter')
        alter.textContent = String(noteRecord.alter)
        pitch.appendChild(alter)
      }
      pitch.appendChild(octave)
      note.appendChild(pitch)

      const duration = create('duration')
      duration.textContent = String(noteRecord.durationUnits)
      note.appendChild(duration)
      const voice = create('voice')
      voice.textContent = '1'
      note.appendChild(voice)
      const type = create('type')
      type.textContent = noteRecord.durationType
      note.appendChild(type)
      if (noteRecord.dotted) note.appendChild(create('dot'))

      if (noteRecord.naturalSign) {
        const accidentalElement = create('accidental')
        accidentalElement.textContent = 'natural'
        note.appendChild(accidentalElement)
      } else if (noteRecord.alter === 2) {
        const accidentalElement = create('accidental')
        accidentalElement.textContent = 'double-sharp'
        note.appendChild(accidentalElement)
      } else if (noteRecord.alter === 1) {
        const accidentalElement = create('accidental')
        accidentalElement.textContent = 'sharp'
        note.appendChild(accidentalElement)
      } else if (noteRecord.alter === -1) {
        const accidentalElement = create('accidental')
        accidentalElement.textContent = 'flat'
        note.appendChild(accidentalElement)
      } else if (noteRecord.alter === -2) {
        const accidentalElement = create('accidental')
        accidentalElement.textContent = 'flat-flat'
        note.appendChild(accidentalElement)
      }

      if (noteRecord.tieStart || noteRecord.tieStop) {
        const tieNotations = create('notations')
        if (noteRecord.tieStart) {
          const tie = create('tie')
          tie.setAttribute('type', 'start')
          note.appendChild(tie)
        }
        if (noteRecord.tieStop) {
          const tie = create('tie')
          tie.setAttribute('type', 'stop')
          note.appendChild(tie)
        }
        if (noteRecord.tieStart) {
          const tied = create('tied')
          tied.setAttribute('type', 'start')
          tieNotations.appendChild(tied)
        }
        if (noteRecord.tieStop) {
          const tied = create('tied')
          tied.setAttribute('type', 'stop')
          tieNotations.appendChild(tied)
        }
        note.appendChild(tieNotations)
      }

      appendLyric(note, noteRecord.lyricText, create)
      measure.appendChild(note)
      cursor = noteStart + noteRecord.durationUnits
    }

    if (!targetRestAdded && targetStart >= cursor && targetStart < measureDuration) {
      if (targetStart > cursor) {
        addRestMeasureContent(measure, xml, create, targetStart - cursor, divisions)
      }
      addRestMeasureContent(
        measure,
        xml,
        create,
        target.durationUnits,
        divisions,
        target.durationType,
        target.dotted,
      )
      targetRestAdded = true
      cursor = targetEnd
    }

    if (cursor < measureDuration) {
      addRestMeasureContent(measure, xml, create, measureDuration - cursor, divisions)
    }

    rawXml.value = new XMLSerializer().serializeToString(xml)
    await renderMusicXml(rawXml.value)
    caretRatio.value = target.ratio
    status.value = `已移除第 ${caretMeasure.value + 1} 小节中的 ${target.step}${target.octave}`
  } catch (error) {
    status.value = `移除音符失败：${error instanceof Error ? error.message : String(error)}`
  }
}

async function removeSelectedRangeNotes() {
  if (!rangeAnchor.value || !rangeFocus.value) {
    clearSelection('未找到全选区域')
    return
  }

  const sequence = getSelectionSequence()
  const anchorIndex = sequence.findIndex(item =>
    item.kind === rangeAnchor.value?.kind &&
    item.measureIndex === rangeAnchor.value.measureIndex &&
    Math.abs(item.ratio - rangeAnchor.value.ratio) < 0.001,
  )
  const focusIndex = sequence.findIndex(item =>
    item.kind === rangeFocus.value?.kind &&
    item.measureIndex === rangeFocus.value.measureIndex &&
    Math.abs(item.ratio - rangeFocus.value.ratio) < 0.001,
  )

  if (anchorIndex < 0 || focusIndex < 0) {
    clearSelection('未找到全选区域')
    return
  }

  const [fromIndex, toIndex] = anchorIndex <= focusIndex
    ? [anchorIndex, focusIndex]
    : [focusIndex, anchorIndex]
  const selectedElements = sequence.slice(fromIndex, toIndex + 1)
  const selectedNotes = new Set(
    selectedElements
      .filter(item => item.kind === 'note' && item.note)
      .map(item => item.note as AnnotationNote),
  )

  if (!selectedNotes.size) {
    clearSelection('全选区域内没有可删除的音符')
    return
  }

  annotationNotes.value = annotationNotes.value.filter(note => !selectedNotes.has(note))

  try {
    const parser = new DOMParser()
    const xml = parser.parseFromString(rawXml.value, 'application/xml')
    if (xml.querySelector('parsererror')) throw new Error('无效的 MusicXML')

    const annotationId = findAnnotationPartId(xml)
    if (!annotationId) throw new Error('未找到 Annotation谱表')

    const annotationPart = localElements(xml, 'part')
      .find(part => part.getAttribute('id') === annotationId)
    if (!annotationPart) throw new Error('未找到 Annotation谱表数据')

    const measures = Array.from(annotationPart.children)
      .filter(child => child.localName === 'measure')

    const divisions = Number(localElements(xml, 'divisions')[0]?.textContent ?? '1') || 1
    const beats = Number(localElements(xml, 'beats')[0]?.textContent ?? '4') || 4
    const beatType = Number(localElements(xml, 'beat-type')[0]?.textContent ?? '4') || 4
    const measureDuration = divisions * beats * 4 / beatType

    const namespace = xml.documentElement.namespaceURI ?? undefined
    const create = (name: string) => namespace
      ? xml.createElementNS(namespace, name)
      : xml.createElement(name)

    const affectedMeasureIndexes = new Set(selectedElements.map(item => item.measureIndex))

    for (const measureIndex of affectedMeasureIndexes) {
      const measure = measures[measureIndex]
      if (!measure) continue

      Array.from(measure.children).forEach(child => {
        if (['note', 'backup', 'forward'].includes(child.localName)) {
          measure.removeChild(child)
        }
      })

      const remaining = annotationNotes.value
        .filter(note => note.measureIndex === measureIndex)
        .sort((a, b) => a.ratio - b.ratio)

      let cursor = 0
      for (const noteRecord of remaining) {
        const noteStart = Math.round(noteRecord.ratio * measureDuration)
        if (noteStart > cursor) {
          addRestMeasureContent(measure, xml, create, noteStart - cursor, divisions)
        }

        const note = create('note')
        const pitch = create('pitch')
        const step = create('step')
        step.textContent = noteRecord.step
        pitch.appendChild(step)
        const octave = create('octave')
        octave.textContent = String(noteRecord.octave)
        if (noteRecord.alter !== 0) {
          const alter = create('alter')
          alter.textContent = String(noteRecord.alter)
          pitch.appendChild(alter)
        }
        pitch.appendChild(octave)
        note.appendChild(pitch)

        const duration = create('duration')
        duration.textContent = String(noteRecord.durationUnits)
        note.appendChild(duration)
        const voice = create('voice')
        voice.textContent = '1'
        note.appendChild(voice)
        const type = create('type')
        type.textContent = noteRecord.durationType
        note.appendChild(type)
        if (noteRecord.dotted) note.appendChild(create('dot'))

        appendLyric(note, noteRecord.lyricText, create)
        measure.appendChild(note)
        cursor = noteStart + noteRecord.durationUnits
      }

      if (cursor < measureDuration) {
        addRestMeasureContent(measure, xml, create, measureDuration - cursor, divisions)
      }
      if (!remaining.length) {
        addRestMeasureContent(measure, xml, create, measureDuration, divisions)
      }
    }

    rawXml.value = new XMLSerializer().serializeToString(xml)
    await renderMusicXml(rawXml.value)
    clearSelection(`已删除全选区域内的 ${selectedNotes.size} 个音符`)
  } catch (error) {
    status.value = `删除全选区域音符失败：${error instanceof Error ? error.message : String(error)}`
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

function getMeasureDuration(xmlText: string): number {
  try {
    const xml = new DOMParser().parseFromString(xmlText, 'application/xml')
    const divisions = Number(localElements(xml, 'divisions')[0]?.textContent ?? '1') || 1
    const beats = Number(localElements(xml, 'beats')[0]?.textContent ?? '4') || 4
    const beatType = Number(localElements(xml, 'beat-type')[0]?.textContent ?? '4') || 4
    return divisions * beats * 4 / beatType
  } catch {
    return 4
  }
}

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

function inferDurationType(durationUnits: number) {
  const measureDuration = getMeasureDuration(rawXml.value)
  if (durationUnits >= measureDuration) return 'whole' as const
  if (durationUnits >= measureDuration / 2) return 'half' as const
  if (durationUnits >= getMeasureDuration(rawXml.value) / 4) return 'quarter' as const
  return 'eighth' as const
}

function syncSelectedNote(note: AnnotationNote) {
  selectedAnnotationNote.value = note
  notePitch.value = `${note.step}${note.octave}`
  accidental.value = ([-2, -1, 0, 1, 2].includes(note.alter)
    ? note.alter
    : 0) as -2 | -1 | 0 | 1 | 2
  naturalSign.value = Boolean(note.naturalSign)
  dotted.value = note.dotted
  noteDuration.value = inferDurationType(note.durationUnits)
  caretMeasure.value = note.measureIndex
  caretRatio.value = note.ratio
}

function syncSelectedElement(element: AnnotationElement) {
  clefSelected.value = false
  selectedAnnotationElement.value = element
  caretMeasure.value = element.measureIndex
  caretRatio.value = element.ratio

  if (element.kind === 'note' && element.note) {
    syncSelectedNote(element.note)
  } else {
    selectedAnnotationNote.value = null
  }
}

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

function handleLyricKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    stopLyricEditing()
    return
  }
  if (event.code === 'Space') {
    event.preventDefault()
    void saveLyric(true)
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    void saveLyric(false)
  }
}

function navigateSelection(direction: -1 | 1) {
  const sequence = getSelectionSequence()
  if (!sequence.length) return

  const current = selectedAnnotationElement.value
  let index = current
    ? sequence.findIndex(item =>
        item.kind === current.kind &&
        item.measureIndex === current.measureIndex &&
        Math.abs(item.ratio - current.ratio) < 0.001,
      )
    : -1

  if (index < 0) index = direction === 1 ? -1 : 0
  index = Math.max(0, Math.min(sequence.length - 1, index + direction))

  const element = sequence[index]
  if (!element) return
  syncSelectedElement(element)
  updateSelectionHighlight(element)
  status.value = element.kind === 'note'
    ? `已选中音符 ${element.note?.step}${element.note?.octave}`
    : '已选中休止符'
}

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

function clearSelection(statusText = '已退出选中状态') {
  lyricEditing.value = false
  lyricDraft.value = ''
  selectionMode.value = 'none'
  rangeAnchor.value = null
  rangeFocus.value = null
  clefSelected.value = false
  selectedAnnotationNote.value = null
  selectedAnnotationElement.value = null
  selectedHighlight.value = null
  status.value = statusText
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
</script>

<template>
  <main class="workspace">
    <header>
      <div>
        <strong>Dissonanzanalyser</strong>
        <span>Verovio 技术验证</span>
      </div>
      <div class="toolbar">
        <label class="button">
          上传 MusicXML
          <input type="file" accept=".musicxml,.xml,text/xml" @change="loadFile" />
        </label>
        <button @click="addAssistantStaff">添加标注</button>
        <button @click="exportData">导出编辑数据</button>
      </div>
    </header>

    <section class="content">
      <aside>
        <h2>编辑状态</h2>
        <dl>
          <dt>辅助谱表</dt>
          <dd>{{ assistantStaff ? 'Annotation' : '未添加' }}</dd>
          <dt>当前音符</dt>
          <dd>{{ selectedAnnotationNote ? `${selectedAnnotationNote.step}${selectedAnnotationNote.octave}` : '未选中' }}</dd>
          <dt>选择状态</dt>
          <dd>{{ selectionMode === 'none' ? '未选中' : selectionMode === 'single' ? '选中' : '全选' }}</dd>
          <dt>文本标注</dt>
          <dd>{{ lyricEditing ? '输入中' : '未启用' }}</dd>
        </dl>
        <button class="secondary" @click="loadSample">加载乐谱</button>
        <p>{{ status }}</p>
      </aside>

      <section id="score-area" class="score" @click="selectNearestElementFromClick">
        <div v-if="svg" class="score-svg" v-html="svg" />
        <div v-else class="placeholder">选择或加载一个 MusicXML 乐谱</div>
        <div
          v-if="selectedHighlight"
          class="selection-highlight"
          :style="{
            left: `${selectedHighlight.left}px`,
            top: `${selectedHighlight.top}px`,
            width: `${selectedHighlight.width}px`,
            height: `${selectedHighlight.height}px`,
          }"
        />
        <LyricEditor
          v-if="lyricEditing && selectedHighlight"
          ref="lyricInput"
          v-model="lyricDraft"
          :left="selectedHighlight.left"
          :top="selectedHighlight.top + selectedHighlight.height + 8"
          @escape="stopLyricEditing()"
          @advance="saveLyric(true)"
          @save="saveLyric(false)"
        />
      </section>
    </section>
  </main>
</template>

<style scoped>
.workspace { min-height: 100vh; background: #eef2f6; color: #172033; }
header { height: 72px; display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 0 24px; background: #17324d; color: white; }
header > div:first-child { display: flex; flex-direction: column; }
header span { font-size: 12px; opacity: .75; }
.toolbar { display: flex; gap: 8px; align-items: center; }
button, .button { border: 1px solid #c7d1dc; border-radius: 6px; background: white; color: #17324d; padding: 8px 10px; font: inherit; cursor: pointer; }
.button input { display: none; }
button.active { border-color: #72aee7; background: #deefff; }
.content { display: grid; grid-template-columns: 220px minmax(0, 1fr); min-height: calc(100vh - 72px); }
aside { padding: 20px; border-right: 1px solid #ccd5df; background: #f8fafc; }
aside h2 { margin: 0 0 16px; font-size: 16px; }
dl { display: grid; grid-template-columns: 1fr auto; gap: 8px; margin-bottom: 20px; }
dt, dd { margin: 0; }
dd { font-weight: 700; }
.secondary { width: 100%; }
aside p { font-size: 13px; color: #59677a; }
.score { position: relative; overflow: auto; margin: 24px; border: 1px solid #ccd5df; background: white; min-height: 520px; }
.score-svg { min-height: 520px; }
.score-svg :deep(svg) { width: 100%; height: auto; display: block; }
.placeholder { display: grid; place-items: center; min-height: 520px; color: #7a8797; }
clef-control { display: flex; align-items: center; gap: 8px; }
.note-control { display: flex; align-items: center; gap: 8px; }
.selection-highlight {
  position: absolute;
  pointer-events: none;
  border: 2px solid #007bff;
  border-radius: 4px;
  box-shadow: 0 0 0 rgba(0, 123, 255, 0.25);
  z-index: 20;
  background: rgba(0, 123, 255, 0.08);
  box-shadow: 0 0 0 2px rgba(0, 123, 255, 0.12);
  transition: left 120ms ease, top 120ms ease, width 120ms ease, height 120ms ease;
}
.lyric-editor {
  position: absolute;
  z-index: 30;
  width: 64px;
  min-width: 64px;
  max-width: 64px;
  box-sizing: border-box;
  border: 2px solid #007bff;
  border-radius: 4px;
  padding: 5px 7px;
  background: white;
  color: #172033;
  font: inherit;
  box-shadow: 0 4px 12px rgba(23, 50, 77, 0.18);
}
</style>
