<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { components, lookup } from '../../../src/components/index.ts'
import { validateComponent } from '../../../src/validate.ts'

const id = ref('accordion')
const variant = ref('default')
const entry = computed(() => lookup(id.value)!)
const scope = ref<'fragment' | 'document'>('fragment')
const html = ref('')
const result = ref<ReturnType<typeof validateComponent>>()
function check() {
  result.value = validateComponent(entry.value.spec, html.value, scope.value)
}
function load() {
  html.value = entry.value.examples.find(e => e.id === variant.value)!.html
  check()
}
watch([id, html, scope], () => result.value = undefined, { flush: 'sync' })
onMounted(() => {
  const query = new URLSearchParams(location.search)
  const component = query.get('component')
  if (component && lookup(component)) id.value = component
  const example = query.get('example')
  if (example && entry.value.choices.some(e => e.id === example)) {
    variant.value = example
    load()
  }
})
</script>

<template>
  <div class="lab">
    <div class="bar">
      <label>Component<select v-model="id" @change="variant = 'default'">
        <option v-for="c in components" :key="c.id" :value="c.id">{{ lookup(c.id)!.spec.title }}</option>
      </select></label>
      <label>Scope<select v-model="scope"><option value="fragment">Fragment</option><option value="document">Document</option></select></label>
    </div>
    <label for="markup">Rendered HTML</label>
    <textarea id="markup" v-model="html" autocomplete="off" spellcheck="false" autocorrect="off" rows="11" placeholder="Paste HTML here, or load an example below." />
    <div class="bar">
      <button class="primary" @click="check">Check HTML</button>
      <select v-model="variant" aria-label="Example">
        <option v-for="e in entry.choices" :key="e.id" :value="e.id">{{ e.id }}</option>
      </select>
      <button @click="load">Load example</button>
    </div>
    <div aria-live="polite">
      <p v-if="result?.error">{{ result.error }}</p>
      <template v-else-if="result && 'findings' in result">
        <h2>{{ result.valid === null ? 'More context needed' : result.valid ? 'Static checks passed' : 'Corrections needed' }}</h2>
        <p>{{ result.instances }} instances · {{ result.findings.length }} findings{{ result.truncated ? ' (truncated)' : '' }}</p>
        <div v-for="(f, i) in result.findings" :key="i" class="finding">
          <strong>{{ f.severity }} · Line {{ f.location.line }}, column {{ f.location.column }}</strong>
          <p>{{ f.message }} {{ f.fix }}</p><code>{{ f.rule }}</code>
        </div>
        <h3>Manual checks</h3>
        <ul><li v-for="check in result.manualChecks" :key="check">{{ check }}</li></ul>
      </template>
    </div>
  </div>
</template>
