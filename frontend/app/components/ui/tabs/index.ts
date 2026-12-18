import { cva } from 'class-variance-authority'

export { default as Tabs } from './Tabs.vue'
export { default as TabsContent } from './TabsContent.vue'
export { default as TabsList } from './TabsList.vue'
export { default as TabsTrigger } from './TabsTrigger.vue'

// Abas em pílula, como o Toggle. O Reka marca a aba com data-state=active|inactive (não data-active).
export const tabsListVariants = cva(
  'rounded-pill bg-muted p-1 grid w-full grid-cols-2 items-center gap-1',
)

export const tabsTriggerVariants = cva(
  'rounded-pill text-label font-medium toque min-h-11 px-4 py-2 inline-flex items-center justify-center text-center transicao-controle text-muted-foreground data-[state=inactive]:hover:text-foreground data-[state=active]:bg-primary in-data-[deslizante]:data-[state=active]:bg-transparent! data-[state=active]:text-primary-foreground data-[state=active]:font-semibold disabled:pointer-events-none disabled:opacity-50',
)
