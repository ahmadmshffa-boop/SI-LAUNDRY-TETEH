// Lightweight ISO/IEC 18004 QR Code generator (Byte mode, Error Correction Level M, Versions 1-10)

const VERSION_SPECS = [
  null,
  { size: 21, ecc: 10, blocks: [[1, 16]], align: [] },
  { size: 25, ecc: 16, blocks: [[1, 28]], align: [6, 18] },
  { size: 29, ecc: 26, blocks: [[1, 44]], align: [6, 22] },
  { size: 33, ecc: 18, blocks: [[2, 32]], align: [6, 26] },
  { size: 37, ecc: 24, blocks: [[2, 43]], align: [6, 30] },
  { size: 41, ecc: 16, blocks: [[4, 27]], align: [6, 34] },
  { size: 45, ecc: 18, blocks: [[4, 31]], align: [6, 22, 38] },
  { size: 49, ecc: 22, blocks: [[2, 38], [2, 39]], align: [6, 24, 42] },
  { size: 53, ecc: 22, blocks: [[3, 36], [2, 37]], align: [6, 26, 46] },
  { size: 57, ecc: 26, blocks: [[4, 43], [1, 44]], align: [6, 28, 50] }
];

// GF(256) tables with primitive polynomial 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data, eccLen) {
  const gen = rsGeneratorPoly(eccLen);
  const rem = new Uint8Array(eccLen);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[eccLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < eccLen; j += 1) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

function encodeUtf8Bytes(text) {
  if (typeof TextEncoder !== 'undefined') {
    return Array.from(new TextEncoder().encode(text));
  }
  const utf8 = unescape(encodeURIComponent(text));
  return Array.from(utf8, (ch) => ch.charCodeAt(0));
}

function totalDataBytes(spec) {
  return spec.blocks.reduce((sum, [count, dataLen]) => sum + count * dataLen, 0);
}

function pickVersion(byteLen) {
  for (let v = 1; v < VERSION_SPECS.length; v += 1) {
    const capacity = totalDataBytes(VERSION_SPECS[v]);
    const headerBits = 4 + (v <= 9 ? 8 : 16);
    const neededBytes = Math.ceil((headerBits + byteLen * 8) / 8);
    if (neededBytes <= capacity) return v;
  }
  return VERSION_SPECS.length - 1;
}

function buildCodewords(bytes, version) {
  const spec = VERSION_SPECS[version];
  const capacity = totalDataBytes(spec);
  const bits = [];

  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >>> i) & 1);
    }
  };

  // Mode indicator: Byte mode (0100)
  pushBits(0b0100, 4);
  // Character count indicator
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  // Data bytes
  for (const b of bytes) pushBits(b, 8);

  // Terminator (up to 4 zero bits)
  const maxBits = capacity * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);

  // Pad to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  // Convert to data codewords
  const dataCodewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j += 1) val = (val << 1) | bits[i + j];
    dataCodewords.push(val);
  }

  // Pad bytes alternating 0xEC and 0x11
  let padIdx = 0;
  while (dataCodewords.length < capacity) {
    dataCodewords.push(padIdx % 2 === 0 ? 0xec : 0x11);
    padIdx += 1;
  }

  // Split into RS blocks & compute ECC
  const dataBlocks = [];
  const eccBlocks = [];
  let offset = 0;
  for (const [count, dataLen] of spec.blocks) {
    for (let i = 0; i < count; i += 1) {
      const slice = dataCodewords.slice(offset, offset + dataLen);
      offset += dataLen;
      dataBlocks.push(slice);
      eccBlocks.push(rsComputeEcc(slice, spec.ecc));
    }
  }

  // Interleave data codewords, then ECC codewords
  const result = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const blk of dataBlocks) {
      if (i < blk.length) result.push(blk[i]);
    }
  }
  for (let i = 0; i < spec.ecc; i += 1) {
    for (const ecc of eccBlocks) {
      result.push(ecc[i]);
    }
  }
  return result;
}

function makeBaseMatrix(version) {
  const spec = VERSION_SPECS[version];
  const n = spec.size;
  const modules = Array.from({ length: n }, () => new Uint8Array(n));
  const isFunction = Array.from({ length: n }, () => new Uint8Array(n));

  const setFn = (r, c, val) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return;
    modules[r][c] = val ? 1 : 0;
    isFunction[r][c] = 1;
  };

  // Finder patterns + separators
  const drawFinder = (row, col) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || c < 0 || r >= n || c >= n) continue;
        const inBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        setFn(r, c, inOuter && (inBorder || inCenter));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Alignment patterns
  const align = spec.align;
  for (let i = 0; i < align.length; i += 1) {
    for (let j = 0; j < align.length; j += 1) {
      const r = align[i];
      const c = align[j];
      const isCorner =
        (i === 0 && j === 0) ||
        (i === 0 && j === align.length - 1) ||
        (i === align.length - 1 && j === 0);
      if (isCorner) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFn(r + dr, c + dc, dark);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < n - 8; i += 1) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }

  // Dark module
  setFn(n - 8, 8, 1);

  // Reserve format info areas
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      isFunction[8][i] = 1;
      isFunction[i][8] = 1;
    }
  }
  for (let i = n - 8; i < n; i += 1) {
    isFunction[8][i] = 1;
    isFunction[i][8] = 1;
  }

  // Version info for versions >= 7
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i += 1) {
      rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    }
    const vBits = (version << 12) | rem;
    for (let i = 0; i < 18; i += 1) {
      const bit = (vBits >>> i) & 1;
      const a = n - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFn(a, b, bit);
      setFn(b, a, bit);
    }
  }

  return { modules, isFunction, size: n };
}

function placeDataBits(modules, isFunction, codewords) {
  const n = modules.length;
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;

  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < n; step += 1) {
      const r = upward ? n - 1 - step : step;
      for (let dx = 0; dx < 2; dx += 1) {
        const c = right - dx;
        if (isFunction[r][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
          bitIdx += 1;
        }
        modules[r][c] = bit;
      }
    }
    upward = !upward;
  }
}

function maskBit(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function applyFormatBits(modules, mask) {
  const n = modules.length;
  // Level M = 0b00
  const data = mask & 0x7;
  let rem = data;
  for (let i = 0; i < 10; i += 1) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  }
  const bits = ((data << 10) | rem) ^ 0x5412;

  // Top-left strip: bit 14 (MSB) at (8,0) -> bit 0 (LSB) at (0,8)
  for (let i = 0; i <= 5; i += 1) modules[8][i] = (bits >>> (14 - i)) & 1;
  modules[8][7] = (bits >>> 8) & 1;
  modules[8][8] = (bits >>> 7) & 1;
  modules[7][8] = (bits >>> 6) & 1;
  for (let i = 0; i <= 5; i += 1) modules[5 - i][8] = (bits >>> (5 - i)) & 1;

  // Bottom-left strip: bit 14 at (n-1,8) -> bit 8 at (n-7,8)
  for (let i = 0; i < 7; i += 1) modules[n - 1 - i][8] = (bits >>> (14 - i)) & 1;
  // Top-right strip: bit 7 at (8,n-8) -> bit 0 at (8,n-1)
  for (let i = 0; i < 8; i += 1) modules[8][n - 8 + i] = (bits >>> (7 - i)) & 1;
}

function penaltyScore(modules) {
  const n = modules.length;
  let score = 0;

  // Adjacent same-color modules in rows & cols
  for (let r = 0; r < n; r += 1) {
    let runColor = modules[r][0];
    let runLen = 1;
    for (let c = 1; c < n; c += 1) {
      if (modules[r][c] === runColor) {
        runLen += 1;
        if (runLen === 5) score += 3;
        else if (runLen > 5) score += 1;
      } else {
        runColor = modules[r][c];
        runLen = 1;
      }
    }
  }
  for (let c = 0; c < n; c += 1) {
    let runColor = modules[0][c];
    let runLen = 1;
    for (let r = 1; r < n; r += 1) {
      if (modules[r][c] === runColor) {
        runLen += 1;
        if (runLen === 5) score += 3;
        else if (runLen > 5) score += 1;
      } else {
        runColor = modules[r][c];
        runLen = 1;
      }
    }
  }

  // 2x2 blocks
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        score += 3;
      }
    }
  }

  // Balance of dark modules
  let dark = 0;
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (modules[r][c]) dark += 1;
    }
  }
  const k = Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n));
  score += k * 10;

  return score;
}

export function generateQrMatrix(text) {
  const bytes = encodeUtf8Bytes(String(text || ''));
  const version = pickVersion(bytes.length);
  const codewords = buildCodewords(bytes, version);
  const { modules: baseModules, isFunction, size } = makeBaseMatrix(version);
  placeDataBits(baseModules, isFunction, codewords);

  let bestMask = 0;
  let bestScore = Infinity;
  let bestMatrix = null;

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = baseModules.map((row) => new Uint8Array(row));
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!isFunction[r][c] && maskBit(mask, r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    applyFormatBits(candidate, mask);
    const sc = penaltyScore(candidate);
    if (sc < bestScore) {
      bestScore = sc;
      bestMask = mask;
      bestMatrix = candidate;
    }
  }

  return { matrix: bestMatrix, size, version, mask: bestMask };
}
