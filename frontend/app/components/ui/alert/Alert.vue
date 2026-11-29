<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { AlertVariants } from '.'
import { CircleCheck, Info, TriangleAlert } from '@lucide/vue'
import { cn } from '@/lib/utils'
import { alertVariants } from '.'

const props = defineProps<{
  class?: HTMLAttributes['class']
  variant?: AlertVariants['variant']
}>()

// Ícone por status, como o Banner anterior: o status não depende só da cor.
const icones = { info: Info, success: CircleCheck, warning: TriangleAlert }
</script>

<template>
  <div
    data-slot="alert"
    :class="cn(alertVariants({ variant }), props.class)"
    role="alert"
  >
    <component :is="icones[variant ?? 'info']" aria-hidden="true" />
    <slot />
  </div>
</template>
