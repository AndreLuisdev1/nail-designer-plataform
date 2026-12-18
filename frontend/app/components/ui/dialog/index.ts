import type { VariantProps } from 'class-variance-authority'
import { cva } from 'class-variance-authority'

export { default as Dialog } from './Dialog.vue'
export { default as DialogClose } from './DialogClose.vue'
export { default as DialogContent } from './DialogContent.vue'
export { default as DialogDescription } from './DialogDescription.vue'
export { default as DialogOverlay } from './DialogOverlay.vue'
export { default as DialogTitle } from './DialogTitle.vue'
export { default as DialogTrigger } from './DialogTrigger.vue'

// Entra e sai só pela opacidade (sem zoom): com movimento reduzido, o mesmo vale, porque nada se desloca.
const entraESai = 'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-(--duration-medium) ease-(--ease-entrance)'

export const dialogContentVariants = cva(`fixed z-50 outline-none ${entraESai}`, {
  variants: {
    variant: {
      // Caixa padrão do shadcn, no centro.
      cartao: 'bg-popover text-popover-foreground ring-foreground/10 grid max-w-[calc(100%-2rem)] gap-6 rounded-xl p-6 text-sm ring-1 sm:max-w-md top-1/2 left-1/2 w-full -translate-x-1/2 -translate-y-1/2',
      // Fotos do portfólio na tela toda; o fundo é o da sobreposição.
      galeria: 'inset-0 flex flex-col text-foreground',
    },
  },
  defaultVariants: { variant: 'cartao' },
})

export const dialogOverlayVariants = cva(`fixed inset-0 isolate z-50 ${entraESai}`, {
  variants: {
    variant: {
      cartao: 'bg-black/10 supports-backdrop-filter:backdrop-blur-xs',
      // Quase opaco, na cor do tema: o texto da galeria fica legível sobre qualquer página.
      galeria: 'bg-background/95 supports-backdrop-filter:backdrop-blur-md',
    },
  },
  defaultVariants: { variant: 'cartao' },
})

export type DialogVariants = VariantProps<typeof dialogContentVariants>
