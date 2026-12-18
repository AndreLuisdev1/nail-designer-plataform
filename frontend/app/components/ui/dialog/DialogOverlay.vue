<script setup lang="ts">
import type { DialogOverlayProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import type { DialogVariants } from '.'
import { reactiveOmit } from '@vueuse/core'
import { cn } from '@/lib/utils'
import { DialogOverlay } from 'reka-ui'
import { dialogOverlayVariants } from '.'

const props = defineProps<DialogOverlayProps & { class?: HTMLAttributes['class'], variant?: DialogVariants['variant'] }>()

const delegatedProps = reactiveOmit(props, 'class', 'variant')
</script>

<template>
  <DialogOverlay
    data-slot="dialog-overlay"
    v-bind="delegatedProps"
    :class="cn(dialogOverlayVariants({ variant }), props.class)"
  >
    <slot />
  </DialogOverlay>
</template>
