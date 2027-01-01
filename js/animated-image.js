// Montagem de imagem animada a partir de quadros estáticos gerados pelo
// canvas, sem biblioteca externa:
//
// - WebP animado: cada quadro é um WebP estático do canvas; aqui só
//   copiamos os chunks de imagem (VP8/VP8L/ALPH) para dentro de chunks
//   ANMF, com VP8X + ANIM na frente (contêiner RIFF).
// - APNG: cada quadro é um PNG estático do canvas; aqui inserimos
//   acTL/fcTL e transformamos os IDAT dos quadros seguintes em fdAT.
//
// É o caminho usado para salvar a animação da abertura/encerramento da
// retrospectiva na mesma resolução do PNG. WebP é o formato principal
// (arquivo bem menor em resolução cheia); APNG é a reserva para
// navegadores que não codificam WebP no canvas (Safari).

function concatBytes(parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
}

function asciiBytes(text) {
  return Uint8Array.from(text, (char) => char.charCodeAt(0));
}

function readAscii(bytes, offset, length) {
  let text = '';
  for (let index = 0; index < length; index += 1) text += String.fromCharCode(bytes[offset + index]);
  return text;
}

function uint32LE(value) {
  return Uint8Array.of(value & 255, (value >> 8) & 255, (value >> 16) & 255, (value >> 24) & 255);
}

function uint24LE(value) {
  return Uint8Array.of(value & 255, (value >> 8) & 255, (value >> 16) & 255);
}

function readUint32LE(bytes, offset) {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

function readUint32BE(bytes, offset) {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
}

// --- WebP animado ---

function riffChunk(type, payload) {
  const parts = [asciiBytes(type), uint32LE(payload.length), payload];
  if (payload.length % 2) parts.push(Uint8Array.of(0));
  return concatBytes(parts);
}

// Extrai os chunks de imagem de um WebP estático (VP8, VP8L e ALPH),
// descartando VP8X/ICCP/EXIF/XMP, que não entram dentro do ANMF.
function webpImageChunks(bytes) {
  if (bytes.length < 20 || readAscii(bytes, 0, 4) !== 'RIFF' || readAscii(bytes, 8, 4) !== 'WEBP') {
    throw new Error('quadro WebP inválido');
  }
  const chunks = [];
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = readAscii(bytes, offset, 4);
    const size = readUint32LE(bytes, offset + 4);
    const start = offset + 8;
    if (start + size > bytes.length) throw new Error('quadro WebP truncado');
    if (type === 'VP8 ' || type === 'VP8L' || type === 'ALPH') {
      chunks.push(bytes.subarray(offset, start + size + (size % 2)));
    }
    offset = start + size + (size % 2);
  }
  if (!chunks.length) throw new Error('quadro WebP sem imagem');
  return chunks;
}

export function buildAnimatedWebP(frames, width, height, frameDurationMs) {
  if (!Array.isArray(frames) || !frames.length) throw new Error('sem quadros para animar');
  const safeWidth = Math.max(1, Math.floor(Number(width) || 1));
  const safeHeight = Math.max(1, Math.floor(Number(height) || 1));
  const duration = Math.max(1, Math.round(Number(frameDurationMs) || 50));
  const frameChunks = frames.map((frame) => webpImageChunks(frame));
  const hasAlpha = frameChunks.some((chunks) => chunks.some((chunk) => readAscii(chunk, 0, 4) === 'ALPH'));
  // VP8X: flags (animação 0x02, alfa 0x10) + reservado + dimensões - 1.
  const vp8xPayload = concatBytes([
    Uint8Array.of(0x02 | (hasAlpha ? 0x10 : 0), 0, 0, 0),
    uint24LE(safeWidth - 1),
    uint24LE(safeHeight - 1),
  ]);
  // ANIM: cor de fundo BGRA (transparente) + repetições (0 = infinito).
  const animPayload = Uint8Array.of(0, 0, 0, 0, 0, 0);
  const parts = [riffChunk('VP8X', vp8xPayload), riffChunk('ANIM', animPayload)];
  for (const chunks of frameChunks) {
    // ANMF: x/2, y/2, largura-1, altura-1, duração e flags
    // (sem descarte, sem mistura: quadro opaco de tela cheia).
    const header = concatBytes([
      uint24LE(0), uint24LE(0),
      uint24LE(safeWidth - 1), uint24LE(safeHeight - 1),
      uint24LE(duration),
      Uint8Array.of(0x01),
    ]);
    parts.push(riffChunk('ANMF', concatBytes([header, ...chunks])));
  }
  const body = concatBytes([asciiBytes('WEBP'), ...parts]);
  return concatBytes([asciiBytes('RIFF'), uint32LE(body.length), body]);
}

// --- APNG ---

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    crc = CRC_TABLE[(crc ^ bytes[index]) & 255] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBytes = asciiBytes(type);
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, data.length);
  const crc = new Uint8Array(4);
  new DataView(crc.buffer).setUint32(0, crc32(concatBytes([typeBytes, data])));
  return concatBytes([length, typeBytes, data, crc]);
}

function parsePngChunks(bytes) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 8 || signature.some((value, index) => bytes[index] !== value)) {
    throw new Error('quadro PNG inválido');
  }
  const chunks = [];
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const size = readUint32BE(bytes, offset);
    const type = readAscii(bytes, offset + 4, 4);
    const start = offset + 8;
    if (start + size + 4 > bytes.length) throw new Error('quadro PNG truncado');
    chunks.push({ type, data: bytes.subarray(start, start + size) });
    offset = start + size + 4;
    if (type === 'IEND') break;
  }
  if (!chunks.some((chunk) => chunk.type === 'IHDR') || !chunks.some((chunk) => chunk.type === 'IDAT')) {
    throw new Error('quadro PNG sem imagem');
  }
  return chunks;
}

export function buildApng(frames, width, height, frameDurationMs) {
  if (!Array.isArray(frames) || !frames.length) throw new Error('sem quadros para animar');
  const safeWidth = Math.max(1, Math.floor(Number(width) || 1));
  const safeHeight = Math.max(1, Math.floor(Number(height) || 1));
  const durationMs = Math.max(1, Number(frameDurationMs) || 50);
  // Fração exata quando dá (ex.: 1000/12 ms vira 1/12 s, não 83/1000).
  let delayNumerator = Math.round(durationMs);
  let delayDenominator = 1000;
  for (let denominator = 1; denominator <= 1000; denominator += 1) {
    const numerator = Math.round(durationMs / 1000 * denominator);
    if (numerator > 0 && Math.abs(numerator / denominator - durationMs / 1000) < 1e-9) {
      delayNumerator = numerator;
      delayDenominator = denominator;
      break;
    }
  }
  const parsedFrames = frames.map((frame) => parsePngChunks(frame));
  const first = parsedFrames[0];
  const ihdr = first.find((chunk) => chunk.type === 'IHDR');
  // Chunks auxiliares do primeiro quadro (perfil, gama etc.) ficam antes
  // do primeiro fcTL; acTL vem logo depois do IHDR.
  const ancillary = first.filter((chunk) => !['IHDR', 'IDAT', 'IEND'].includes(chunk.type));
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), pngChunk('IHDR', ihdr.data)];
  const actl = new Uint8Array(8);
  const actlView = new DataView(actl.buffer);
  actlView.setUint32(0, parsedFrames.length);
  actlView.setUint32(4, 0); // repete para sempre
  parts.push(pngChunk('acTL', actl));
  for (const chunk of ancillary) parts.push(pngChunk(chunk.type, chunk.data));
  let sequence = 0;
  parsedFrames.forEach((chunks, frameIndex) => {
    const fctl = new Uint8Array(26);
    const view = new DataView(fctl.buffer);
    view.setUint32(0, sequence); sequence += 1;
    view.setUint32(4, safeWidth);
    view.setUint32(8, safeHeight);
    view.setUint32(12, 0);
    view.setUint32(16, 0);
    view.setUint16(20, delayNumerator);
    view.setUint16(22, delayDenominator);
    fctl[24] = 0; // dispose: nenhum (quadro de tela cheia)
    fctl[25] = 0; // blend: substitui
    parts.push(pngChunk('fcTL', fctl));
    for (const chunk of chunks.filter((item) => item.type === 'IDAT')) {
      if (frameIndex === 0) {
        parts.push(pngChunk('IDAT', chunk.data));
      } else {
        const sequenceBytes = new Uint8Array(4);
        new DataView(sequenceBytes.buffer).setUint32(0, sequence); sequence += 1;
        parts.push(pngChunk('fdAT', concatBytes([sequenceBytes, chunk.data])));
      }
    }
  });
  parts.push(pngChunk('IEND', new Uint8Array(0)));
  return concatBytes(parts);
}
