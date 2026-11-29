import {createCn} from 'cn/config';

// O cn padrão não conhece os tamanhos de texto dos nossos tokens e os confunde com cor de texto:
// "text-label text-secondary-foreground" perdia o text-label. Aqui eles entram no grupo de tamanho.
// Os componentes de app/components/ui importam daqui (depois de todo `shadcn-vue add`, trocar `from 'cn'`).
export const cn = createCn({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'label',
            'supporting',
            'large',
            'display-1',
            'heading-1',
            'heading-2',
            'heading-3',
            'heading-4',
          ],
        },
      ],
    },
  },
});
