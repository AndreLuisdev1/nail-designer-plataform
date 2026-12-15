// Gera public/favicon.ico e public/apple-touch-icon.png a partir de design-system/brand/favicon.svg.
// Ficam em public/ (e não importados de #marca) porque navegadores antigos e o iOS os pedem na raiz do site.
// Rodar de novo só quando a logo mudar: node scripts/gerar-icones.mjs
import {readFileSync, writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import tokens from '../../design-system/tokens.json' with {type: 'json'};

const svg = readFileSync(new URL('../../design-system/brand/favicon.svg', import.meta.url), 'utf8');
const fundo = tokens.primitive.color.gold['100'].$value;
const publico = (nome) => new URL(`../public/${nome}`, import.meta.url);

// CHROMIUM: caminho de um Chromium já instalado, quando o do Playwright não estiver baixado.
const navegador = await chromium.launch({executablePath: process.env.CHROMIUM});
// Tema claro fixo: o arquivo gerado não muda com o sistema, então fica a versão taupe.
const pagina = await navegador.newPage({colorScheme: 'light'});

async function png(tamanho, comFundo) {
  // O ícone da tela inicial do iOS não pode ser transparente (o iOS pinta de preto): fundo dourado-claro e respiro.
  const margem = comFundo ? Math.round(tamanho * 0.12) : 0;
  await pagina.setViewportSize({width: tamanho, height: tamanho});
  await pagina.setContent(
    `<body style="margin:0;background:${comFundo ? fundo : 'transparent'}">` +
      `<img style="display:block;box-sizing:border-box;width:${tamanho}px;height:${tamanho}px;padding:${margem}px" ` +
      `src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body>`,
  );
  return pagina.screenshot({omitBackground: !comFundo});
}

// ICO com um PNG dentro (aceito por todos os navegadores desde o Windows Vista): cabeçalho de 6 bytes,
// uma entrada de 16 e a imagem.
function ico(imagem, tamanho) {
  const cabecalho = Buffer.alloc(22);
  cabecalho.writeUInt16LE(1, 2); // tipo: ícone
  cabecalho.writeUInt16LE(1, 4); // uma imagem
  cabecalho.writeUInt8(tamanho, 6);
  cabecalho.writeUInt8(tamanho, 7);
  cabecalho.writeUInt16LE(1, 10); // planos de cor
  cabecalho.writeUInt16LE(32, 12); // bits por pixel
  cabecalho.writeUInt32LE(imagem.length, 14);
  cabecalho.writeUInt32LE(22, 18); // onde a imagem começa
  return Buffer.concat([cabecalho, imagem]);
}

writeFileSync(publico('favicon.ico'), ico(await png(32, false), 32));
writeFileSync(publico('apple-touch-icon.png'), await png(180, true));
await navegador.close();
