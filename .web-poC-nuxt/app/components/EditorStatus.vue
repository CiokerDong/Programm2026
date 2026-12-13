<script setup lang="ts">
import type { AnnotationNote, SelectionMode } from '../types/annotation'

defineProps<{
  assistantStaff: boolean
  selectedAnnotationNote: AnnotationNote | null
  selectionMode: SelectionMode
  lyricEditing: boolean
  status: string
}>()
defineEmits<{ sample: [] }>()
</script>

<template>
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
    <button class="secondary" @click="$emit('sample')">加载乐谱</button>
    <p>{{ status }}</p>
  </aside>
</template>

<style scoped>
button { border: 1px solid #c7d1dc; border-radius: 6px; background: white; color: #17324d; padding: 8px 10px; font: inherit; cursor: pointer; }
aside { padding: 20px; border-right: 1px solid #ccd5df; background: #f8fafc; }
aside h2 { margin: 0 0 16px; font-size: 16px; }
dl { display: grid; grid-template-columns: 1fr auto; gap: 8px; margin-bottom: 20px; }
dt, dd { margin: 0; }
dd { font-weight: 700; }
.secondary { width: 100%; }
aside p { font-size: 13px; color: #59677a; }
</style>
