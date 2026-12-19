// Geometria do leque do portfólio: as fotos de um trabalho abrem como cartas na mão, a do meio à frente e as
// outras girando em volta de um eixo abaixo delas, cada vez mais para trás. `k` é a distância até a foto da
// frente (0 é ela; -1 e 1 as vizinhas). Pode ser fracionário no meio de um arrasto, e o leque acompanha.

/** Quanto cada vizinha anda para o lado, em % da largura da foto (a primeira mais, as seguintes mais juntas). */
const PASSO_VIZINHA = 58;
const PASSO_SEGUINTES = 30;
const GIRO_GRAUS = 7;
const RECUO_PX = 140;
/** Giro em volta do eixo vertical: as vizinhas viram a frente para o centro, e duas fotos que se cruzam nunca ficam
 * no mesmo plano (o navegador corta as duas na linha do cruzamento, sem salto de quem fica na frente). */
const GIRO_Y_GRAUS = 12;
/** A partir de quantas fotos de distância a carta some (as de trás do leque não precisam aparecer). */
export const ALCANCE = 3;

export type PosicaoLeque = {
  transform: string;
  opacity: number;
  zIndex: number;
  sombra: number;
  desfoque: number;
};

const deslocamento = (k: number) => {
  const d = Math.abs(k);
  const x = d <= 1 ? PASSO_VIZINHA * d : PASSO_VIZINHA + PASSO_SEGUINTES * (d - 1);
  return Math.sign(k) * x;
};

/** Lugar de uma foto no leque aberto. */
export function posicaoNoLeque(k: number): PosicaoLeque {
  const d = Math.min(Math.abs(k), ALCANCE);
  return {
    transform: `translate3d(${deslocamento(Math.sign(k) * d)}%, 0, ${-RECUO_PX * d}px) rotate(${GIRO_GRAUS * Math.sign(k) * d}deg) rotateY(${-GIRO_Y_GRAUS * Math.sign(k) * d}deg)`,
    opacity: Math.max(0, Math.min(1, ALCANCE - Math.abs(k))),
    zIndex: 100 - Math.round(Math.abs(k) * 10),
    // O que está atrás some no fundo (opacidade de uma camada da cor do fundo; filter não roda no compositor).
    sombra: Math.min(d, 2) * 0.22,
    // Opacidade da cópia desfocada por cima da foto: nítida na frente, desfocada já na primeira vizinha.
    desfoque: Math.min(d, 1),
  };
}

/**
 * Mola do leque: a posição (índice fracionário da foto da frente) corre até o alvo como uma mola com
 * amortecimento crítico, sem passar do ponto e sem quebra de velocidade, inclusive quando o alvo muda no meio
 * (clique seguido de clique, ou arrasto solto em movimento). Rigidez baixa = movimento mais longo e macio.
 */
export const MOLA = {rigidez: 90, amortecimento: 2 * Math.sqrt(90)};

export type EstadoMola = {pos: number; vel: number};

/** Um passo da mola, em segundos. Passos longos (aba em segundo plano) são cortados para não pular. */
export function passoDaMola({pos, vel}: EstadoMola, alvo: number, dt: number): EstadoMola {
  const h = Math.min(dt, 1 / 30);
  const forca = -MOLA.rigidez * (pos - alvo) - MOLA.amortecimento * vel;
  const v = vel + forca * h;
  return {pos: pos + v * h, vel: v};
}

/** A mola chegou: perto o bastante e quase parada. */
export const molaParada = ({pos, vel}: EstadoMola, alvo: number) =>
  Math.abs(pos - alvo) < 0.001 && Math.abs(vel) < 0.01;

/**
 * Para onde o leque vai ao soltar o arrasto: a posição projetada pela velocidade (inércia de um quinto de
 * segundo), arredondada para a foto mais perto, sem passar das pontas. Arrasto curto e lento volta para a mesma;
 * um peteleco rápido passa para a próxima mesmo curto.
 */
export function destinoComInercia(pos: number, vel: number, total: number): number {
  return Math.max(0, Math.min(total - 1, Math.round(pos + vel * 0.2)));
}

/** Resistência nas pontas: passando da primeira ou da última foto, o leque anda só um terço do arrasto. */
export function comResistencia(pos: number, total: number): number {
  if (pos < 0) return pos / 3;
  if (pos > total - 1) return total - 1 + (pos - (total - 1)) / 3;
  return pos;
}
