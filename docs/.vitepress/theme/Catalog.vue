<script setup lang="ts">
import { components, lookup } from '../../../src/components/index.ts'
const items = components.map(({ id }) => lookup(id)!).sort((a,b) => a.spec.title.localeCompare(b.spec.title))
const icons: Record<string, string> = {
  accordion: 'M3 4h18v6H3zM3 14h18v6H3zM15 6l2 2 2-2M15 16l2 2 2-2',
  alert: 'M12 3 2 21h20ZM12 10v4m0 3v.3',
  banner: 'M3 20V4m0 1c7-5 10 4 17 0v10c-7 4-10-5-17 0',
  breadcrumb: 'M2 12h4m3-4 4 4-4 4m7-4h6',
  button: 'M19 12V6H3v12h8m2-6 8 3-4 2-1 4Z',
  card: 'M3 4h18v16H3zM3 10h18M7 14h7M7 17h4',
  checkbox: 'M3 3h18v18H3zM7 12l4 4 6-8',
  modal: 'M3 4h18v16H3zM15 8l3 3m0-3-3 3M7 16h6',
  radio: 'M12 3a9 9 0 1 0 .01 0M12 9a3 3 0 1 0 .01 0',
  'text-input': 'M8 6H2v12h6m8 0h6V6h-6m-6-3h4m-2 0v18m-2 0h4',
}
</script>

<template>
  <div class="catalog">
    <a v-for="{spec, choices} in items" :key="spec.name" :href="'/components/' + spec.name + '.html'">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path :d="icons[spec.name]" /></svg>
      <span><strong>{{ spec.title }}</strong><small>{{ choices.length }} examples</small></span>
      <span aria-hidden="true">↗</span>
    </a>
  </div>
</template>
