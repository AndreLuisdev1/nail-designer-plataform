// Mancha de tinta da troca de tema: um contorno de lóbulos que avançam cada um no seu ritmo, mais respingos que
// caem à frente e são engolidos. Devolve os quadros como `path()` de clip-path, todos com os mesmos comandos,
// para o navegador interpolar entre eles. Função pura (o acaso entra por parâmetro), testada em tests/tinta.test.ts.

const PONTOS = 154;
const QUADROS = 24;
const LOBULOS = 22;
const RESPINGOS = 18;
/** Diferença entre o lóbulo mais rápido e o mais lento, em fração do tempo. */
const ATRASO = 0.16;
/** Quanto a reentrância entre dois lóbulos fica para trás da ponta deles. */
const REENTRANCIA = 0.14;
/** Raio da gota que cai primeiro, sob o botão. */
const GOTA_PX = 44;

const suave = (p: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, p)))) / 2;
const chega = (p: number) => 1 - (1 - Math.min(1, Math.max(0, p))) ** 3;

export function quadrosDeTinta(x: number, y: number, largura: number, altura: number, acaso: () => number = Math.random): string[] {
  const canto = Math.hypot(Math.max(x, largura - x), Math.max(y, altura - y));
  // Folga: no fim, até a reentrância mais funda já passou do canto mais distante.
  const alcance = (canto * 1.02 + GOTA_PX) / (1 - REENTRANCIA);

  // Lóbulos de larguras diferentes que fecham a volta inteira.
  const pesos = Array.from({length: LOBULOS}, () => 0.5 + acaso());
  const total = pesos.reduce((a, b) => a + b, 0);
  let inicio = acaso() * 2 * Math.PI;
  const lobulos = pesos.map((peso) => {
    const lobulo = {inicio, tamanho: (peso / total) * 2 * Math.PI, atraso: acaso() * ATRASO};
    inicio += lobulo.tamanho;
    return lobulo;
  });

  const porLobulo = PONTOS / LOBULOS;
  const raios = lobulos.flatMap((l, i) =>
    Array.from({length: porLobulo}, (_, k) => {
      const u = k / porLobulo;
      // Do meio de um lóbulo ao meio do vizinho o ritmo muda aos poucos: a borda ondula, sem espinho.
      const vizinho = lobulos[(i + (u < 0.5 ? LOBULOS - 1 : 1)) % LOBULOS]!;
      const mistura = suave(Math.abs(u - 0.5));
      return {
        angulo: l.inicio + u * l.tamanho,
        // Ponta larga e arredondada, reentrância estreita.
        forma: 1 - REENTRANCIA * (1 - Math.sin(Math.PI * u) ** 0.8),
        atraso: l.atraso * (1 - mistura) + vizinho.atraso * mistura,
      };
    }),
  );

  const respingos = Array.from({length: RESPINGOS}, () => ({
    angulo: acaso() * 2 * Math.PI,
    distancia: canto * (0.12 + acaso() * 0.65),
    raio: canto * (0.006 + acaso() ** 2 * 0.022),
  }));

  return Array.from({length: QUADROS + 1}, (_, q) => {
    const t = q / QUADROS;
    const frente = (atraso: number) => suave((t - atraso) / (1 - ATRASO));
    const contorno = raios.map(({angulo, forma, atraso}) => {
      const r = forma * (GOTA_PX * chega(t / 0.15) + (alcance - GOTA_PX) * frente(atraso));
      return [x + r * Math.cos(angulo), y + r * Math.sin(angulo)] as const;
    });
    const n = (v: number) => v.toFixed(1);
    const meio = (i: number) => {
      const a = contorno[i]!;
      const b = contorno[(i + 1) % PONTOS]!;
      return `${n((a[0] + b[0]) / 2)} ${n((a[1] + b[1]) / 2)}`;
    };
    let d = `M${meio(PONTOS - 1)}`;
    contorno.forEach((p, i) => (d += `Q${n(p[0])} ${n(p[1])} ${meio(i)}`));
    d += 'Z';
    for (const {angulo, distancia, raio} of respingos) {
      // Cai um pouco antes de a mancha chegar ali.
      const cai = Math.acos(1 - 2 * Math.min(1, distancia / alcance)) / Math.PI;
      const r = raio * chega((t - cai * 0.55) / 0.18);
      const cx = x + distancia * Math.cos(angulo);
      const cy = y + distancia * Math.sin(angulo);
      // Mesmo sentido de giro do contorno: onde os dois se cruzam, soma em vez de abrir um furo.
      d += `M${n(cx - r)} ${n(cy)}A${n(r)} ${n(r)} 0 0 1 ${n(cx + r)} ${n(cy)}A${n(r)} ${n(r)} 0 0 1 ${n(cx - r)} ${n(cy)}Z`;
    }
    return `path("${d}")`;
  });
}
