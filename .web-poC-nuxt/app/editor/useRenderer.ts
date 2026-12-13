import { nextTick } from 'vue'
import type { EditorState } from './state'

export function useRenderer(state: EditorState) {
  const { svg, status, rawXml } = state

  let toolkit: InstanceType<typeof import('verovio/esm').VerovioToolkit> | null = null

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

  async function commitXml(xml: Document) {
    rawXml.value = new XMLSerializer().serializeToString(xml)
    await renderMusicXml(rawXml.value)
  }

  return { renderMusicXml, commitXml }
}
