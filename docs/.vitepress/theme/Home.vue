<script setup lang="ts">
import { ref, computed } from 'vue'
import { components, lookup, version } from '../../../src/components/index.ts'
import { validateComponent } from '../../../src/validate.ts'
import Catalog from './Catalog.vue'

const fixed = ref(false)
const markup = computed(() => '<button class="usa-button"' + (fixed.value ? ' type="button"' : '') + '>\n  Save\n</button>')
const result = computed(() => validateComponent(lookup('button')!.spec, markup.value, 'document'))
const count = components.reduce((n, c) => n + lookup(c.id)!.choices.length, 0)
</script>

<template>
  <main class="home">
    <div class="hero">
      <div>
        <div class="eyebrow"><span></span> USWDS v{{ version }} · Independent project</div>
        <h1>USWDS for<br><em>coding agents.</em></h1>
        <p>Give your agent working U.S. Web Design System examples and check your markup against the same component rules.</p>
        <div class="actions">
          <a class="primary" href="/guide.html">Connect the MCP <span>→</span></a>
          <a href="/playground.html">Try the playground</a>
        </div>
      </div>
      <section class="sample" aria-label="Interactive button validation example">
        <div class="filename"><span aria-hidden="true">&lt;/&gt;</span> button.html <small>Live example</small></div>
        <pre><code><span>&lt;button</span> class=<b>"usa-button"</b><i v-if="fixed"> type=<b>"button"</b></i><span>&gt;</span>
  Save
<span>&lt;/button&gt;</span></code></pre>
        <div class="diagnostic" aria-live="polite">
          <strong :class="{ok: result.valid}">{{ result.valid ? '✓  Static checks passed' : '⚠  ' + result.findings?.[0]?.message }}</strong>
          <p>{{ fixed ? 'Save won’t submit the surrounding form.' : 'Set a type so Save won’t submit a form by accident.' }}</p>
          <button @click="fixed = !fixed">{{ fixed ? 'Reset example ↺' : 'Apply fix →' }}</button>
        </div>
      </section>
    </div>
    <section class="directory">
      <div><h2>Component reference</h2><span>{{ components.length }} components · {{ count }} examples</span></div>
      <Catalog />
    </section>
    <footer>Independent project · <a href="/about.html">About, sources &amp; privacy</a></footer>
  </main>
</template>
