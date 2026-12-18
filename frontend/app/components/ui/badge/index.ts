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
        // Situação da reserva no painel: mesmas cores dos avisos, sempre com o texto da situação.
        confirmado: 'bg-alert-info-bg text-alert-info border-alert-info-border',
        concluido: 'bg-alert-success-bg text-alert-success border-alert-success-border',
        atencao: 'bg-alert-warning-bg text-alert-warning border-alert-warning-border',
        encerrado: 'bg-muted text-muted-foreground border-border',
        // Quantas fotos tem um trabalho do portfólio, por cima da capa.
        contagem: 'bg-surface text-foreground border-border shadow-sm',
      },
    },
    defaultVariants: {
      variant: 'exemplo',
    },
  },
)
export type BadgeVariants = VariantProps<typeof badgeVariants>
