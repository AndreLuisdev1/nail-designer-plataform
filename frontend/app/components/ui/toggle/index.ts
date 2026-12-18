import type { VariantProps } from 'class-variance-authority'
import { cva } from 'class-variance-authority'

export { default as Toggle } from './Toggle.vue'

// Botão de horário (e de serviço na home): pílula com contorno. Ligado: dourado da logo, contorno de
// 2 px mais escuro e negrito, para o estado não depender só da cor de fundo. Contorno por ring-inset
// para a largura não mudar ao ligar. Num grupo com v-deslizante, o fundo do ligado vem do realce que desliza
// (o fundo branco dos outros some: é a mesma cor do cartão, e o realce passa por trás deles).
export const toggleVariants = cva(
  'rounded-pill text-label font-medium toque ring-1 ring-inset bg-secondary in-data-[deslizante]:bg-transparent in-data-[deslizante]:data-[state=on]:bg-transparent! in-data-[deslizante]:data-[state=on]:ring-0! text-secondary-foreground ring-secondary-border hover:bg-secondary-hover data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:ring-2 data-[state=on]:ring-selected-border data-[state=on]:font-semibold [&_svg:not([class*=size-])]:size-5 inline-flex items-center justify-center gap-2 whitespace-nowrap transicao-controle disabled:pointer-events-none disabled:bg-disabled disabled:text-disabled-foreground disabled:ring-0 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      size: {
        default: 'h-12 min-w-12 px-4',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  },
)
export type ToggleVariants = VariantProps<typeof toggleVariants>
