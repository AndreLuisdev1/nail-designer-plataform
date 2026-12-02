import type { VariantProps } from 'class-variance-authority'
import { cva } from 'class-variance-authority'

export { default as Badge } from './Badge.vue'

export const badgeVariants = cva(
  'h-6 gap-1 rounded-pill border px-2 text-sm font-medium inline-flex w-fit shrink-0 items-center justify-center whitespace-nowrap [&>svg]:size-3 [&>svg]:pointer-events-none',
  {
    variants: {
      variant: {
        // Selo de dado fictício (DESIGN.md: âmbar claro com borda).
        exemplo: 'bg-sample-bg text-sample border-sample-border',
        // Reserva feita desde a última visita da Rachel ao painel.
        novo: 'bg-secondary text-secondary-foreground border-secondary-border',
      },
    },
    defaultVariants: {
      variant: 'exemplo',
    },
  },
)
export type BadgeVariants = VariantProps<typeof badgeVariants>
