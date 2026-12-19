<script setup lang="ts">
import type { DialogContentEmits, DialogContentProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { XIcon } from '@lucide/vue'
import { reactiveOmit } from '@vueuse/core'
import { cn } from '@/lib/utils'
import {
  DialogClose,
  DialogContent,
  DialogPortal,
  useForwardPropsEmits,
} from 'reka-ui'
import { Button } from '@/components/ui/button'
import DialogOverlay from './DialogOverlay.vue'

interface DialogContentProps2 extends DialogContentProps {
  class?: HTMLAttributes['class']
  showCloseButton?: boolean
}

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<DialogContentProps2>(), {
  showCloseButton: true,
})
const emits = defineEmits<DialogContentEmits>()

const delegatedProps = reactiveOmit(props, 'class', 'showCloseButton')

const forwarded = useForwardPropsEmits(delegatedProps, emits)
</script>

<template>
  <DialogPortal>
    <DialogOverlay />
    <!-- inset + m-auto + h-fit centra sem translate; max-h-11/12 deixa folga em cima e embaixo e faz o conteúdo rolar -->
    <DialogContent
      data-slot="dialog-content"
      data-lenis-prevent
      :class="cn('bg-popover text-popover-foreground ring-border fixed inset-4 z-50 m-auto flex h-fit max-h-11/12 w-auto max-w-reading flex-col gap-4 overflow-y-auto rounded-xl p-6 text-base shadow-lg ring-1 duration-(--duration-medium) ease-(--ease-entrance) data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95', props.class)"
      v-bind="{ ...$attrs, ...forwarded }"
    >
      <slot />

      <DialogClose
        v-if="showCloseButton"
        data-slot="dialog-close"
        as-child
      >
        <Button variant="ghost" class="absolute top-4 right-4" size="icon">
          <XIcon />
          <span class="sr-only">Fechar</span>
        </Button>
      </DialogClose>
    </DialogContent>
  </DialogPortal>
</template>
