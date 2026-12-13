<script setup lang="ts">
import { useScoreEditor } from '../composables/useScoreEditor'

const {
  svg,
  status,
  assistantStaff,
  lyricEditing,
  lyricDraft,
  selectedAnnotationNote,
  selectedHighlight,
  selectionMode,
  loadFile,
  addAssistantStaff,
  exportData,
  loadSample,
  stopLyricEditing,
  saveLyric,
  selectNearestElementFromClick,
} = useScoreEditor()
</script>

<template>
  <main class="workspace">
    <EditorToolbar @upload="loadFile" @add="addAssistantStaff" @download="exportData" />
    <section class="content">
      <EditorStatus
        :assistant-staff="assistantStaff"
        :selected-annotation-note="selectedAnnotationNote"
        :selection-mode="selectionMode"
        :lyric-editing="lyricEditing"
        :status="status"
        @sample="loadSample"
      />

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
.content { display: grid; grid-template-columns: 220px minmax(0, 1fr); min-height: calc(100vh - 72px); }
.score { position: relative; overflow: auto; margin: 24px; border: 1px solid #ccd5df; background: white; min-height: 520px; }
.score-svg { min-height: 520px; }
.score-svg :deep(svg) { width: 100%; height: auto; display: block; }
.placeholder { display: grid; place-items: center; min-height: 520px; color: #7a8797; }
.selection-highlight {
  position: absolute;
  pointer-events: none;
  border: 2px solid #007bff;
  border-radius: 4px;
  z-index: 20;
  background: rgba(0, 123, 255, 0.08);
  box-shadow: 0 0 0 2px rgba(0, 123, 255, 0.12);
  transition: left 120ms ease, top 120ms ease, width 120ms ease, height 120ms ease;
}
</style>
