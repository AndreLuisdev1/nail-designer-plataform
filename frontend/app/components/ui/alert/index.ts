import type { VariantProps } from 'class-variance-authority'
import { cva } from 'class-variance-authority'

export { default as Alert } from './Alert.vue'
export { default as AlertDescription } from './AlertDescription.vue'
export { default as AlertTitle } from './AlertTitle.vue'

export const alertVariants = cva('grid gap-1 rounded-lg border p-4 text-left text-base wrap-anywhere *:min-w-0 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-3 *:[svg]:row-span-2 *:[svg]:translate-y-0.5 *:[svg]:text-current *:[svg:not([class*=size-])]:size-5 relative w-full', {
  variants: {
    variant: {
      info: 'bg-alert-info-bg text-alert-info border-alert-info-border',
      success: 'bg-alert-success-bg text-alert-success border-alert-success-border',
      warning: 'bg-alert-warning-bg text-alert-warning border-alert-warning-border',
    },
  },
  defaultVariants: {
    variant: 'info',
  },
})
export type AlertVariants = VariantProps<typeof alertVariants>
