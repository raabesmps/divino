/** SHA-256 síncrono: o mesmo resultado no navegador, no agente e nos testes. */
const K: number[] = [];
const H0: number[] = [];
const fracao = (x: number) => ((x - Math.floor(x)) * 2 ** 32) >>> 0;
for (let n = 2; K.length < 64; n++) {
  let primo = true;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) primo = false;
  if (!primo) continue;
  if (H0.length < 8) H0.push(fracao(Math.sqrt(n)));
  K.push(fracao(Math.cbrt(n)));
}
const gira = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256(texto: string): string {
  const dados = new TextEncoder().encode(texto);
  const blocos = new Uint8Array(Math.ceil((dados.length + 9) / 64) * 64);
  blocos.set(dados);
  blocos[dados.length] = 0x80;
  const v = new DataView(blocos.buffer);
  v.setUint32(blocos.length - 8, Math.floor(dados.length / 2 ** 29));
  v.setUint32(blocos.length - 4, (dados.length << 3) >>> 0);
  const h = [...H0];
  const w = new Array<number>(64).fill(0);
  for (let o = 0; o < blocos.length; o += 64) {
    for (let i = 0; i < 64; i++) {
      if (i < 16) w[i] = v.getUint32(o + i * 4);
      else {
        const a = w[i - 15]!;
        const b = w[i - 2]!;
        const s0 = gira(a, 7) ^ gira(a, 18) ^ (a >>> 3);
        const s1 = gira(b, 17) ^ gira(b, 19) ^ (b >>> 10);
        w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
      }
    }
    let [a, b, c, d, e, f, g, z] = h as [number, number, number, number, number, number, number, number];
    for (let i = 0; i < 64; i++) {
      const t1 = (z + (gira(e, 6) ^ gira(e, 11) ^ gira(e, 25)) + ((e & f) ^ (~e & g)) + K[i]! + w[i]!) >>> 0;
      const t2 = ((gira(a, 2) ^ gira(a, 13) ^ gira(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      [z, g, f, e, d, c, b, a] = [g, f, e, (d + t1) >>> 0, c, b, a, (t1 + t2) >>> 0];
    }
    [a, b, c, d, e, f, g, z].forEach((x, i) => (h[i] = (h[i]! + x) >>> 0));
  }
  return h.map((x) => x.toString(16).padStart(8, "0")).join("");
}
