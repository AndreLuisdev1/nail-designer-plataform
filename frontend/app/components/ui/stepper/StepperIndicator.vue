<script lang="ts" setup>
import type { StepperIndicatorProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { reactiveOmit } from '@vueuse/core'
import { cn } from '@/lib/utils'
import { StepperIndicator, useForwardProps } from 'reka-ui'

const props = defineProps<StepperIndicatorProps & { class?: HTMLAttributes['class'] }>()

const delegatedProps = reactiveOmit(props, 'class')

const forwarded = useForwardProps(delegatedProps)
</script>

<template>
  <StepperIndicator
    v-slot="slotProps"
    v-bind="forwarded"
    :class="cn(
      'inline-flex size-8 items-center justify-center rounded-full bg-surface font-medium tabular-nums text-muted-foreground ring-1 ring-inset ring-secondary-border',
      // Atual: igual ao horário marcado (dourado, contorno de 2 px, negrito)
      'group-data-[state=active]:bg-primary group-data-[state=active]:text-primary-foreground group-data-[state=active]:ring-2 group-data-[state=active]:ring-selected-border group-data-[state=active]:font-semibold',
      // Feita
      'group-data-[state=completed]:bg-brand group-data-[state=completed]:text-foreground',
      props.class,
    )"
  >
    <slot v-bind="slotProps" />
  </StepperIndicator>
</template>
