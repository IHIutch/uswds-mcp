<script setup lang="ts">
import { computed, ref } from 'vue'
import { lookup } from '../../../src/components/index.ts'

const props = defineProps<{ component: string }>()
const record = lookup(props.component)!
const selected = ref('default')
const example = computed(() => record.examples.find(e => e.id === selected.value)!)
const copied = ref(false)
const showCode = ref(false)
const failed = ref(false)
async function copy() {
  try {
    await navigator.clipboard.writeText(example.value.html)
    copied.value = true
    setTimeout(() => copied.value = false, 1800)
  } catch {
    failed.value = true
    showCode.value = true
  }
}
</script>

<template>
  <section class="demo" aria-label="Component example">
    <div class="bar">
      <select v-model="selected" aria-label="Example" @change="copied = failed = false">
        <option v-for="e in record.choices" :key="e.id" :value="e.id">{{ e.id }}</option>
      </select>
      <button :aria-pressed="showCode" @click="showCode = !showCode">{{ showCode ? 'Preview' : 'HTML' }}</button>
      <button @click="copy">{{ copied ? 'Copied' : 'Copy HTML' }}</button>
    </div>
    <pre v-if="showCode" tabindex="0"><code>{{ example.html }}</code></pre>
    <iframe v-else :key="selected" :title="record.spec.title + ' ' + selected"
      :src="'/uswds/' + component + '-' + selected + '.html'"
      :height="['accordion','modal','card'].includes(component) ? 420 : component === 'text-input' ? 170 : 295" />
    <div class="note">
      <span>{{ failed ? 'Select the HTML above to copy it.' : example.description }}</span>
      <a :href="'/playground.html?component=' + component + '&example=' + selected">Check markup →</a>
    </div>
  </section>
</template>
