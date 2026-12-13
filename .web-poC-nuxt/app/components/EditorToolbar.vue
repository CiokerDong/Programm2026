<script setup lang="ts">
defineEmits<{
  upload: [event: Event]
  add: []
  download: []
}>()
</script>

<template>
  <header>
    <div>
      <strong>Dissonanzanalyser</strong>
      <span>Verovio 技术验证</span>
    </div>
    <div class="toolbar">
      <label class="button">
        上传 MusicXML
        <input type="file" accept=".musicxml,.xml,text/xml" @change="$emit('upload', $event)" />
      </label>
      <button @click="$emit('add')">添加标注</button>
      <button @click="$emit('download')">导出编辑数据</button>
    </div>
  </header>
</template>

<style scoped>
header { height: 72px; display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 0 24px; background: #17324d; color: white; }
header > div:first-child { display: flex; flex-direction: column; }
header span { font-size: 12px; opacity: .75; }
.toolbar { display: flex; gap: 8px; align-items: center; }
button, .button { border: 1px solid #c7d1dc; border-radius: 6px; background: white; color: #17324d; padding: 8px 10px; font: inherit; cursor: pointer; }
.button input { display: none; }
</style>
