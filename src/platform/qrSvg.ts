// Pure TypeScript zero-dependency Byte-mode QR Code SVG matrix generator (EC Level L, Auto Version 1..6)

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function computeEcBytes(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const factor = res[i];
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }
  return res.slice(data.length);
}

// Version specs (Level L, single block for V1..V5, 2 blocks for V6)
const VERSION_SPECS = [
  { version: 1, size: 21, dataBytes: 19, ecBytes: 7, align: [] as number[] },
  { version: 2, size: 25, dataBytes: 34, ecBytes: 10, align: [18] },
  { version: 3, size: 29, dataBytes: 55, ecBytes: 15, align: [22] },
  { version: 4, size: 33, dataBytes: 80, ecBytes: 20, align: [26] },
  { version: 5, size: 37, dataBytes: 108, ecBytes: 26, align: [30] },
];

export function generateQrSvgMatrix(text: string): { size: number; modules: boolean[][] } {
  const utf8 = new TextEncoder().encode(text.slice(0, 104));
  const spec = VERSION_SPECS.find((v) => v.dataBytes >= utf8.length + 2) || VERSION_SPECS[VERSION_SPECS.length - 1];
  const maxBytes = Math.min(utf8.length, spec.dataBytes - 2);

  // Build bit buffer: 0100 (byte mode) + 8-bit length + bytes + terminator + padding
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(maxBytes, 8);
  for (let i = 0; i < maxBytes; i++) pushBits(utf8[i], 8);
  const totalDataBits = spec.dataBytes * 8;
  for (let i = 0; i < 4 && bits.length < totalDataBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  let padByte = 0xec;
  while (bits.length < totalDataBits) {
    pushBits(padByte, 8);
    padByte = padByte === 0xec ? 0x11 : 0xec;
  }

  const data = new Uint8Array(spec.dataBytes);
  for (let i = 0; i < spec.dataBytes; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
    data[i] = b;
  }
  const ec = computeEcBytes(data, spec.ecBytes);
  const finalBytes = new Uint8Array(data.length + ec.length);
  finalBytes.set(data, 0);
  finalBytes.set(ec, data.length);

  const n = spec.size;
  const grid: boolean[][] = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const reserved: boolean[][] = Array.from({ length: n }, () => Array<boolean>(n).fill(false));

  const setModule = (r: number, c: number, val: boolean, lock = true) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    grid[r][c] = val;
    if (lock) reserved[r][c] = true;
  };

  const drawFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const on =
          r >= 0 &&
          r <= 6 &&
          c >= 0 &&
          c <= 6 &&
          (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setModule(rr, cc, on, true);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    setModule(6, i, i % 2 === 0, true);
    setModule(i, 6, i % 2 === 0, true);
  }

  // Alignment pattern for V2..V5
  for (const a of spec.align) {
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        const on = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
        setModule(a + r, a + c, on, true);
      }
    }
  }

  // Dark module & reserve format info strips
  setModule(n - 8, 8, true, true);
  for (let i = 0; i <= 8; i++) {
    if (!reserved[8][i]) reserved[8][i] = true;
    if (!reserved[i][8]) reserved[i][8] = true;
  }
  for (let i = n - 8; i < n; i++) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }

  // Place data bits in zig-zag columns
  let bitIdx = 0;
  const totalBits = finalBytes.length * 8;
  let dirUp = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < n; step++) {
      const row = dirUp ? n - 1 - step : step;
      for (const c of [col, col - 1]) {
        if (reserved[row][c]) continue;
        let bit = false;
        if (bitIdx < totalBits) {
          bit = ((finalBytes[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx++;
        }
        // Apply mask pattern 0: (row + c) % 2 === 0
        grid[row][c] = (row + c) % 2 === 0 ? !bit : bit;
      }
    }
    dirUp = !dirUp;
  }

  // Format bits for EC Level L (01) + Mask 0 (000) -> 15-bit BCH: 111011111000100
  const fmtBits = 0b111011111000100;
  const fmtBit = (idx: number) => ((fmtBits >>> idx) & 1) === 1;
  const fCoords1: Array<[number, number]> = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  const fCoords2: Array<[number, number]> = [
    [n - 1, 8], [n - 2, 8], [n - 3, 8], [n - 4, 8], [n - 5, 8], [n - 6, 8], [n - 7, 8],
    [8, n - 8], [8, n - 7], [8, n - 6], [8, n - 5], [8, n - 4], [8, n - 3], [8, n - 2], [8, n - 1],
  ];
  for (let i = 0; i < 15; i++) {
    const val = fmtBit(14 - i);
    grid[fCoords1[i][0]][fCoords1[i][1]] = val;
    grid[fCoords2[i][0]][fCoords2[i][1]] = val;
  }

  return { size: n, modules: grid };
}

export function qrMatrixToSvgPath(text: string): { viewBox: string; path: string } {
  const { size, modules } = generateQrSvgMatrix(text);
  const quiet = 2;
  const parts: string[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        parts.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
      }
    }
  }
  const total = size + quiet * 2;
  return { viewBox: `0 0 ${total} ${total}`, path: parts.join('') };
}
