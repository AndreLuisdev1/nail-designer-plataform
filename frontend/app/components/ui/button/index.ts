import type { VariantProps } from 'class-variance-authority'
import { cva } from 'class-variance-authority'

export { default as Button } from './Button.vue'

// Visual do DESIGN.md (seção 4, Botão): pílula; primário dourado com borda mais escura (o dourado claro
// sozinho tem 1,6:1 contra o branco), secundário branco com borda. O foco vem do :focus-visible global.
export const buttonVariants = cva(
  'aria-invalid:border-destructive rounded-pill border text-label font-medium toque [&_svg:not([class*=size-])]:size-5 group/button inline-flex shrink-0 items-center justify-center gap-2 max-w-full text-center transicao-controle select-none disabled:pointer-events-none disabled:bg-disabled disabled:text-disabled-foreground disabled:border-transparent aria-busy:cursor-progress aria-busy:opacity-70 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground border-primary-border hover:bg-primary-hover active:bg-primary-active',
        secondary: 'bg-secondary text-secondary-foreground border-secondary-border hover:bg-secondary-hover',
        // Botão de tema (AlternarTema): anel dourado e volta elástica ao soltar.
        tema: 'border-primary-border bg-secondary text-accent-text hover:bg-secondary-hover elastico',
        // Segurar para confirmar: o fundo não muda no hover nem no toque; quem mostra o andamento é o preenchimento.
        segurar: 'relative isolate overflow-hidden touch-none bg-primary text-primary-foreground border-primary-border',
        ghost: 'border-transparent text-nav-foreground hover:bg-secondary-hover',
      },
      size: {
        default: 'min-h-11 px-5 py-2',
        lg: 'min-h-12 px-6 py-2',
        icon: 'size-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)
export type ButtonVariants = VariantProps<typeof buttonVariants>
