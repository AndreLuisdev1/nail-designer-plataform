<script lang="ts" setup>
import type { CalendarCellTriggerProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { reactiveOmit } from '@vueuse/core'
import { cn } from '@/lib/utils'
import { CalendarCellTrigger, useForwardProps } from 'reka-ui'
import { buttonVariants } from '@/components/ui/button'

const props = withDefaults(defineProps<CalendarCellTriggerProps & { class?: HTMLAttributes['class'] }>(), {
  as: 'button',
})

const delegatedProps = reactiveOmit(props, 'class')

const forwardedProps = useForwardProps(delegatedProps)
</script>

<template>
  <CalendarCellTrigger
    data-slot="calendar-cell-trigger"
    :class="cn(
      buttonVariants({ variant: 'ghost' }),
      'size-(--calendar-cell) p-0 text-base font-normal aria-selected:opacity-100',
      // Hoje só se destaca quando dá para escolher: desativado, parece como os outros desativados.
      '[&[data-today]:not([data-selected]):not([data-disabled]):not([data-unavailable])]:bg-accent [&[data-today]:not([data-selected]):not([data-disabled]):not([data-unavailable])]:text-accent-foreground',
      // Selected
      // Marcado: igual ao horário marcado (dourado, contorno de 2 px, negrito).
      'data-[selected]:bg-primary data-[selected]:text-primary-foreground data-[selected]:ring-2 data-[selected]:ring-inset data-[selected]:ring-selected-border data-[selected]:font-semibold data-[selected]:hover:bg-primary',
      // Com v-deslizante no calendário, o fundo do dia marcado vem do realce que desliza.
      'in-data-[deslizante]:data-[selected]:bg-transparent! in-data-[deslizante]:data-[selected]:ring-0!',
      // Disabled
      'data-[disabled]:text-disabled-text data-[disabled]:pointer-events-none',
      // Unavailable
      'data-[unavailable]:text-disabled-text data-[unavailable]:pointer-events-none',
      // Outside months
      'data-[outside-view]:invisible',
      props.class,
    )"
    v-bind="forwardedProps"
  >
    <slot />
  </CalendarCellTrigger>
</template>
