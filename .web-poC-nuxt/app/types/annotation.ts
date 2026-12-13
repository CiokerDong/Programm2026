export type NoteDuration = 'whole' | 'half' | 'quarter' | 'eighth'

export interface AnnotationNote {
  measureIndex: number
  ratio: number
  step: string
  octave: number
  alter: number
  durationUnits: number
  durationType: NoteDuration
  dotted: boolean
  tieStart?: boolean
  tieStop?: boolean
  naturalSign?: boolean
  lyricText?: string
}

export interface AnnotationElement {
  kind: 'note' | 'rest'
  measureIndex: number
  ratio: number
  durationUnits: number
  note?: AnnotationNote
}

export type SelectionMode = 'none' | 'single' | 'range'
