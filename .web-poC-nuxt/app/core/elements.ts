import type { AnnotationNote, NoteDuration } from '../types/annotation'
import { inferRestDuration } from '../utils/duration'
import { localElements } from './staff'

export function addRestMeasureContent(measure: Element, create: (name: string) => Element, duration: number, divisions = 1, durationType?: NoteDuration, dotted = false) {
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
    const inferred = inferRestDuration(duration, divisions)
    if (inferred) {
      durationType = inferred.durationType
      dotted = inferred.dotted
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

export function getMeasureDuration(xmlText: string): number {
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

/** Append one note. Range deletion historically writes only pitch, duration and lyrics. */
export function appendAnnotationNote(
  measure: Element,
  noteRecord: AnnotationNote,
  create: (name: string) => Element,
  notation: 'full' | 'basic',
) {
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

  if (notation === 'full') {
    const signs: Record<number, string> = {
      2: 'double-sharp', 1: 'sharp', [-1]: 'flat', [-2]: 'flat-flat',
    }
    const sign = noteRecord.naturalSign ? 'natural' : signs[noteRecord.alter]
    if (sign) {
      const accidental = create('accidental')
      accidental.textContent = sign
      note.appendChild(accidental)
    }

    if (noteRecord.tieStart || noteRecord.tieStop) {
      const notations = create('notations')
      for (const type of ['start', 'stop'] as const) {
        if (!(type === 'start' ? noteRecord.tieStart : noteRecord.tieStop)) continue
        const tie = create('tie')
        tie.setAttribute('type', type)
        note.appendChild(tie)
        const tied = create('tied')
        tied.setAttribute('type', type)
        notations.appendChild(tied)
      }
      note.appendChild(notations)
    }
  }

  appendLyric(note, noteRecord.lyricText, create)
  measure.appendChild(note)
}
