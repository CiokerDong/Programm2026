export function localElements(root: Document | Element, localName: string): Element[] {
  return Array.from(root.getElementsByTagName('*')).filter(
    element => element.localName === localName,
  )
}

export function findAnnotationPart(xml: Document): boolean {
  return localElements(xml, 'score-part').some(part => {
    const names = localElements(part, 'part-name')
    return names.some(name => name.textContent?.trim().toLocaleLowerCase() === 'annotation')
  })
}

export function createAnnotationStaff(xmlText: string): string {
  const parser = new DOMParser()
  const xml = parser.parseFromString(xmlText, 'application/xml')
  if (xml.querySelector('parsererror')) throw new Error('无效的 MusicXML')
  if (findAnnotationPart(xml)) {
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
  return new XMLSerializer().serializeToString(xml)
}

export function findAnnotationPartId(xml: Document): string | null {
  for (const scorePart of localElements(xml, 'score-part')) {
    const names = localElements(scorePart, 'part-name')
    const isAnnotation = names.some(name => name.textContent?.trim().toLocaleLowerCase() === 'annotation')
    if (isAnnotation) return scorePart.getAttribute('id')
  }
  return null
}

/** Parse an isolated working copy. Throws for invalid XML or missing Annotation. */
export function openAnnotation(xmlText: string) {
  const parser = new DOMParser()
  const xml = parser.parseFromString(xmlText, 'application/xml')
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

  return { xml, measures, divisions, measureDuration, create }
}
