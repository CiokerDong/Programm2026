<script setup lang="ts">
import { ref } from 'vue'

defineProps<{
  modelValue: string
  left: number
  top: number
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  escape: []
  advance: []
  save: []
}>()

const input = ref<HTMLInputElement | null>(null)

function handleInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('escape')
  } else if (event.code === 'Space') {
    event.preventDefault()
    emit('advance')
  }
}

function handleEnter(event: KeyboardEvent) {
  event.preventDefault()
  emit('save')
}

function focus() {
  input.value?.focus()
}

function select() {
  input.value?.select()
}

defineExpose({ focus, select })
</script>

<template>
  <input
    ref="input"
    :value="modelValue"
    class="lyric-editor"
    type="text"
    aria-label="音符文本标注"
    :style="{ left: `${left}px`, top: `${top}px` }"
    @input="handleInput"
    @keydown="handleKeydown"
    @keydown.enter="handleEnter"
  />
</template>

<style scoped>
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
