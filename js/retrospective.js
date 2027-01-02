import { GIFEncoder, quantize, applyPalette } from './vendor/gifenc.js?v=20270102-1';
import { calculateRetrospectiveMetrics, getComparisonValues } from './retrospective-metrics.js?v=20270102-1';
import { summarizeRadioStats } from './features-policy.js?v=20270102-1';
import {
  RETROSPECTIVE_VIDEO_HOLD_MS, RETROSPECTIVE_VIDEO_TRANSITION_MS,
  forcedRetrospectiveVideoFps, nextRetrospectiveVideoFps, pickRetrospectiveVideoFormat,
  pickRetrospectiveVideoFps, retrospective120DeviceSupport,
  retrospectiveVideo120Delivered,
  retrospectiveArtworkAnimationFileName, retrospectiveArtworkAnimationSpec,
  retrospectiveExportSpec, retrospectiveExtraPages, retrospectiveVideoDurationMs,
  retrospectiveVideoEstimatedBytes, retrospectiveVideoFileName, retrospectiveVideoSpec,
} from './vip-policy.js?v=20270102-1';
import { buildAnimatedWebP, buildApng } from './animated-image.js?v=20270102-1';

const canvas = document.querySelector('#retrospective-canvas');
const ctx = canvas?.getContext('2d');
const download = document.querySelector('#retrospective-download');
const coverAnimationDownload = document.querySelector('#retrospective-cover-animation-download');
const outroAnimationDownload = document.querySelector('#retrospective-outro-animation-download');
const gifDownload = document.querySelector('#retrospective-gif-download');
const videoDownload = document.querySelector('#retrospective-video-download');
const video120Download = document.querySelector('#retrospective-video-120-download');
const video120Label = document.querySelector('#retrospective-video-120-label');
const gifStatus = document.querySelector('#retrospective-gif-status');
const yearSelect = document.querySelector('#retrospective-year');
const canvasAlternative = document.querySelector('#retrospective-canvas-alternative');
const retrospectiveModal = document.querySelector('#retrospective-modal');
const pagePrevious = document.querySelector('#retrospective-page-previous');
const pageNext = document.querySelector('#retrospective-page-next');
const pageIndicator = document.querySelector('#retrospective-page-indicator');
const brandLogo = new Image();
const ART_WIDTH = 1080;
const ART_HEIGHT = 1920;
// GIF comum: 540×960. VIP exporta em alta qualidade: PNG 2160×3840
// (renderizado em 2x, não ampliado) e GIF 720×1280.
const PREVIEW_HOLD_MS = 2600;
const PREVIEW_TRANSITION_MS = 400;
// Páginas: 3 comuns + rádio (quando há escuta) + até 3 extras VIP com
// dados reais. Capa + páginas + encerramento são os estágios da prévia/GIF.
const MAX_PAGE_COUNT = 7;
function radioSummary(data = current) {
  return summarizeRadioStats(data?.radio, (Number(data?.minutes) || 0) * 60);
}
function pagePlan(data = current) {
  const plan = [
    { id: 'summary', label: 'Resumo anual' },
    { id: 'habits', label: 'Dias ativos, repetições e períodos' },
    { id: 'comparison', label: 'Comparação anual e conquistas' },
  ];
  if (radioSummary(data).hasData) plan.push({ id: 'radio', label: 'Rádio do ano' });
  retrospectiveExtraPages(data, data?.vip === true).forEach((page) => plan.push(page));
  return plan;
}
function pageCount() { return pagePlan().length; }
function exportSpec() { return retrospectiveExportSpec(current?.vip === true); }
function outroStage() { return pageCount() + 1; }
function stageCount() { return outroStage() + 1; }
function gifFrameCount(spec = exportSpec()) { return stageCount() * spec.gifStageFrames; }
const coverCanvas = document.createElement('canvas');
coverCanvas.width = ART_WIDTH;
coverCanvas.height = ART_HEIGHT;
const coverContext = coverCanvas.getContext('2d');
const outroCanvas = document.createElement('canvas');
outroCanvas.width = ART_WIDTH;
outroCanvas.height = ART_HEIGHT;
const outroContext = outroCanvas.getContext('2d');
const pageCanvases = Array.from({ length: MAX_PAGE_COUNT }, () => {
  const page = document.createElement('canvas');
  page.width = ART_WIDTH;
  page.height = ART_HEIGHT;
  return page;
});
const pageContexts = pageCanvases.map((page) => page.getContext('2d'));
let currentPage = 0;
let current = {
  year: new Date().getFullYear(), minutes: 0, totalMinutes: 0,
  videoPlays: 0, distinctVideos: 0, memberDays: 0, displayName: '', tracks: [],
  topArtist: null, monthSeconds: Array(12).fill(0), peakMonth: null,
  dailyListening: [], periodSeconds: {}, comparison: null, radio: null,
};
let previewFrameId = 0;
let previewSequenceToken = 0;
let userNavigated = false;
let modalObserver;
// Estado da retrospectiva: 'loading' | 'empty' | 'error' | 'ready'.
// Começa 'empty': sem dados reais nunca mostramos estatísticas zeradas
// nem liberamos PNG/GIF. Ver setRetrospectiveState().
let retrospectiveState = 'empty';
let retrospectiveStateMessage = '';
let visibleStage = 0; // 0=capa, 1..N=páginas, outroStage()=encerramento
let previewPaused = false;
let gifGenerating = false;
let gifCancelRequested = false;
let videoGenerating = false;
let videoGeneratingMode = '';
let videoCancelRequested = false;
let artworkGenerating = '';
let artworkCancelRequested = false;
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const mobileNavQuery = window.matchMedia('(max-width: 700px)');
// Cache dos textos acessíveis: aria-live só é tocado quando o estágio muda.
const accessibleTextCache = new Map();
let lastIndicatorValue = '';
// No mobile os botões da retrospectiva são menores: o rótulo visível encurta
// ("2 de 3"), mas o aria-label mantém o texto completo.
function shortIndicatorLabel(value) {
  if (!mobileNavQuery.matches) return value;
  const page = /^Página (\d+) de (\d+)$/.exec(value);
  if (page) return `${page[1]} de ${page[2]}`;
  if (value.startsWith('Abertura')) return 'Abertura';
  if (value.startsWith('Encerramento')) return 'Encerramento';
  if (value === 'Sem dados ainda') return 'Sem dados';
  if (value === 'Não foi possível carregar') return 'Erro ao carregar';
  return value;
}
function setAccessibleText(element, key, value) {
  if (!element || accessibleTextCache.get(key) === value) return;
  accessibleTextCache.set(key, value);
  if (key === 'canvas-label') element.setAttribute('aria-label', value);
  else if (element === pageIndicator) {
    lastIndicatorValue = value;
    element.textContent = shortIndicatorLabel(value);
    element.setAttribute('aria-label', `${value}. Pausar ou retomar o avanço automático das páginas da retrospectiva`);
  } else {
    element.textContent = value;
  }
}

const logoReady = new Promise((resolve) => {
  brandLogo.onload = () => { renderAllPages(); resolve(); };
  brandLogo.onerror = () => resolve();
  brandLogo.src = './assets/ritmixel_logo.png';
});

function roundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  if (typeof context.roundRect === 'function') context.roundRect(x, y, width, height, radius);
  else context.rect(x, y, width, height);
}

function fmt(value) { return Math.max(0, Number(value) || 0).toLocaleString('pt-BR'); }
function setFont(context, size, weight = 500, family = 'Inter, sans-serif') { context.font = `${weight} ${size}px ${family}`; }
function text(context, value, x, y, size, color = '#fffaff', weight = 500, align = 'left', family = 'Inter, sans-serif') {
  context.save(); context.fillStyle = color; setFont(context, size, weight, family); context.textAlign = align;
  context.fillText(String(value), x, y); context.restore();
}
function fitText(context, value, maxWidth, size, weight = 500, family = 'Inter, sans-serif') {
  let result = String(value || ''); setFont(context, size, weight, family);
  while (result.length > 1 && context.measureText(result).width > maxWidth) result = `${result.slice(0, -2)}…`;
  return result;
}
function line(context, x1, y1, x2, y2, color = 'rgba(255,255,255,.12)', width = 2) {
  context.beginPath(); context.moveTo(x1, y1); context.lineTo(x2, y2); context.strokeStyle = color; context.lineWidth = width; context.stroke();
}
function pill(context, x, y, label, color = '#ff83e4') {
  context.save(); setFont(context, 17, 700); const width = context.measureText(label).width + 30;
  context.fillStyle = 'rgba(255,255,255,.075)'; roundedRect(context, x, y - 27, width, 42, 18); context.fill();
  text(context, label, x + 15, y, 17, color, 700); context.restore();
}
function addBrand(context, pageNumber) {
  context.save();
  context.fillStyle = '#fbf7ff'; roundedRect(context, 62, 38, 76, 76, 21); context.fill();
  if (brandLogo.complete && brandLogo.naturalWidth) context.drawImage(brandLogo, 68, 44, 64, 64);
  else text(context, 'R', 100, 91, 40, '#8b11d4', 700, 'center', '"Space Grotesk", sans-serif');
  text(context, 'RITMIXEL', 158, 67, 19, '#ff83e4', 700);
  text(context, 'SUA RETROSPECTIVA MUSICAL', 158, 92, 14, '#c2b8d1', 500);
  text(context, `${String(pageNumber).padStart(2, '0')} / ${String(pageCount()).padStart(2, '0')}`, 1018, 79, 15, '#a89bb9', 700, 'right');
  context.restore();
}
function backdrop(context, variant = 0) {
  const gradient = context.createLinearGradient(0, 0, ART_WIDTH, ART_HEIGHT);
  if (variant === 3) {
    // Identidade da página de rádio: gradiente laranjado.
    gradient.addColorStop(0, '#3a1602');
    gradient.addColorStop(.45, '#8a3a05');
    gradient.addColorStop(.78, '#d96a08');
    gradient.addColorStop(1, '#2a1006');
  } else if (variant === 4) {
    // Páginas extras VIP: roxo profundo com dourado.
    gradient.addColorStop(0, '#241103');
    gradient.addColorStop(.45, '#3a1450');
    gradient.addColorStop(.78, '#5c2a05');
    gradient.addColorStop(1, '#12081f');
  } else {
    gradient.addColorStop(0, variant === 1 ? '#101e2c' : '#130c22');
    gradient.addColorStop(.52, variant === 2 ? '#321043' : '#291041');
    gradient.addColorStop(1, '#081725');
  }
  context.fillStyle = gradient; context.fillRect(0, 0, ART_WIDTH, ART_HEIGHT);
  const glow = context.createRadialGradient(820, 130, 10, 820, 130, 650);
  glow.addColorStop(0, variant === 3 || variant === 4 ? 'rgba(255,196,64,.42)' : variant === 1 ? 'rgba(77,210,201,.21)' : 'rgba(235,29,207,.25)');
  glow.addColorStop(1, 'rgba(235,29,207,0)'); context.fillStyle = glow; context.fillRect(0, 0, ART_WIDTH, 760);
  const lower = context.createRadialGradient(170, 1550, 10, 170, 1550, 520);
  lower.addColorStop(0, 'rgba(105,106,255,.16)'); lower.addColorStop(1, 'rgba(105,106,255,0)');
  context.fillStyle = lower; context.fillRect(0, 1000, ART_WIDTH, 920);
}
// Arte inicial. Sem progresso, é a capa estática do PNG (idêntica à de
// sempre). Com progresso 0..1, anima em ciclo fechado: anéis girando,
// logo pulsando e equalizador embaixo — é a animação salva pelo botão
// "Salvar animação da abertura" e a que roda na prévia/GIF/MP4.
function drawCover(context, data, progress = null) {
  backdrop(context, 0);
  const centerX = ART_WIDTH / 2;
  const animated = Number.isFinite(progress);
  const phase = animated ? progress * Math.PI * 2 : 0;
  context.save();
  [260, 330, 410].forEach((radius, index) => {
    const animatedRadius = animated ? radius + Math.sin(phase + index * .9) * 10 : radius;
    context.beginPath();
    if (animated) {
      const direction = index % 2 ? -1 : 1;
      const start = phase * direction * .16 + index * .55;
      context.arc(centerX, 820, animatedRadius, start, start + Math.PI * 1.55);
      context.lineWidth = index === 1 ? 5 : 3;
      context.lineCap = 'round';
    } else {
      context.arc(centerX, 820, animatedRadius, 0, Math.PI * 2);
      context.lineWidth = 2;
    }
    context.strokeStyle = `rgba(255,131,228,${.18 - index * .035})`; context.stroke();
  });
  const pulse = animated ? 1 + Math.sin(phase) * .02 : 1;
  const bob = animated ? Math.sin(phase) * 7 : 0;
  context.save();
  context.translate(centerX, 820 + bob); context.scale(pulse, pulse);
  context.fillStyle = 'rgba(255,255,255,.96)'; roundedRect(context, -150, -150, 300, 300, 72); context.fill();
  if (brandLogo.complete && brandLogo.naturalWidth) context.drawImage(brandLogo, -126, -126, 252, 252);
  else text(context, 'R', 0, 38, 170, '#8b11d4', 700, 'center', '"Space Grotesk", sans-serif');
  context.restore();
  text(context, fitText(context, `RETROSPECTIVA ${data.year}`, 900, 57, 700, '"Space Grotesk", sans-serif'), centerX, 1120, 57, '#fffaff', 700, 'center', '"Space Grotesk", sans-serif');
  text(context, 'SEU ANO EM MÚSICA', centerX, 1190, 22, '#ff83e4', 700, 'center');
  line(context, centerX - 120, 1240, centerX + 120, 1240, 'rgba(255,255,255,.26)', 2);
  text(context, 'Ritmixel · sua música, seu ritmo.', centerX, 1300, 18, '#c9bdd8', 500, 'center');
  if (animated) {
    const bars = [24, 42, 30, 58, 35, 48, 25, 52, 32, 44, 26];
    bars.forEach((height, index) => {
      const strength = .5 + .5 * Math.abs(Math.sin(phase + index * .7));
      context.save(); context.globalAlpha = .55 + strength * .45; context.fillStyle = index % 3 ? '#a58aff' : '#ff83e4';
      roundedRect(context, centerX - 132 + index * 26, 1420 - height * strength / 2, 9, height * strength, 5); context.fill(); context.restore();
    });
  }
  context.restore();
}

const STATE_DEFAULT_MESSAGES = {
  loading: 'Carregando seus dados…',
  empty: 'Quando houver escuta registrada, suas páginas aparecem aqui.',
  error: 'Não foi possível carregar seus dados. Tente novamente.',
};
function wrapCanvasText(context, value, maxWidth, size, weight = 500) {
  const words = String(value || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let lineText = '';
  setFont(context, size, weight);
  for (const word of words) {
    const candidate = lineText ? `${lineText} ${word}` : word;
    if (lineText && context.measureText(candidate).width > maxWidth) { lines.push(lineText); lineText = word; }
    else lineText = candidate;
  }
  if (lineText) lines.push(lineText);
  return lines.slice(0, 4);
}
function drawPlaceholder() {
  if (!canvas || !ctx) return;
  const message = retrospectiveStateMessage || STATE_DEFAULT_MESSAGES[retrospectiveState] || STATE_DEFAULT_MESSAGES.empty;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  backdrop(ctx, 0);
  const centerX = ART_WIDTH / 2;
  ctx.save();
  [260, 330, 410].forEach((radius, index) => {
    ctx.beginPath(); ctx.arc(centerX, 780, radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,131,228,${.18 - index * .035})`; ctx.lineWidth = 2; ctx.stroke();
  });
  ctx.fillStyle = 'rgba(255,255,255,.96)'; roundedRect(ctx, centerX - 130, 650, 260, 260, 64); ctx.fill();
  if (brandLogo.complete && brandLogo.naturalWidth) ctx.drawImage(brandLogo, centerX - 108, 672, 216, 216);
  else text(ctx, 'R', centerX, 822, 145, '#8b11d4', 700, 'center', '"Space Grotesk", sans-serif');
  const title = retrospectiveState === 'loading' ? 'Preparando sua retrospectiva' : 'Sua retrospectiva aparece aqui';
  text(ctx, fitText(ctx, title, 920, 54, 700, '"Space Grotesk", sans-serif'), centerX, 1090, 54, '#fffaff', 700, 'center', '"Space Grotesk", sans-serif');
  wrapCanvasText(ctx, message, 820, 26).forEach((lineText, index) => {
    text(ctx, lineText, centerX, 1165 + index * 40, 26, '#c9bdd8', 500, 'center');
  });
  line(ctx, centerX - 120, 1360, centerX + 120, 1360, 'rgba(255,255,255,.26)', 2);
  text(ctx, 'Ritmixel · sua música, seu ritmo.', centerX, 1420, 18, '#a99dbb', 500, 'center');
  ctx.restore();
  const label = `${title}. ${message}`;
  setAccessibleText(pageIndicator, 'indicator', retrospectiveState === 'loading' ? 'Carregando…' : retrospectiveState === 'error' ? 'Não foi possível carregar' : 'Sem dados ainda');
  setAccessibleText(canvas, 'canvas-label', `${label} Arte vertical 9:16 da retrospectiva Ritmixel.`);
  setAccessibleText(canvasAlternative, 'alternative', label);
  if (pagePrevious) pagePrevious.disabled = true;
  if (pageNext) pageNext.disabled = true;
}
function hasRealRetrospectiveData(data) {
  if (!data || typeof data !== 'object') return false;
  const positive = (value) => Number(value) > 0;
  const periodTotal = data.periodSeconds && typeof data.periodSeconds === 'object'
    ? Object.values(data.periodSeconds).reduce((sum, value) => sum + (Number(value) || 0), 0) : 0;
  return positive(data.minutes) || positive(data.videoPlays) || positive(data.distinctVideos)
    || (Array.isArray(data.tracks) && data.tracks.some((track) => positive(track?.count)))
    || (Array.isArray(data.monthSeconds) && data.monthSeconds.some(positive))
    || (Array.isArray(data.dailyListening) && data.dailyListening.some((day) => positive(day?.seconds)))
    || periodTotal > 0
    || summarizeRadioStats(data.radio).hasData;
}
// Formato que este navegador consegue gerar (MP4 de preferência, senão
// WebM). Calculado uma vez: o rótulo do botão já nasce honesto.
const videoFormat = typeof MediaRecorder !== 'undefined'
  && typeof HTMLCanvasElement !== 'undefined'
  && typeof HTMLCanvasElement.prototype.captureStream === 'function'
  ? pickRetrospectiveVideoFormat((mime) => MediaRecorder.isTypeSupported(mime))
  : null;

// Formato da animação da abertura/encerramento: WebP animado onde o
// canvas codifica WebP (Chrome/Android/Firefox); Safari não codifica,
// então lá sai APNG (PNG animado). O rótulo do botão diz o formato real.
const artworkAnimationFormat = (() => {
  try {
    const probe = document.createElement('canvas');
    probe.width = 2; probe.height = 2;
    return probe.toDataURL('image/webp').startsWith('data:image/webp') ? 'webp' : 'apng';
  } catch { return 'apng'; }
})();


// --- Trava de compatibilidade do botão VIP de 120 fps ---
// Forçar 120 fps em 2160×3840 crashou o celular do Wanderson, então o
// botão só aparece depois de o aparelho passar numa sondagem curta e
// conservadora (critérios em retrospective120DeviceSupport). Enquanto
// sonda, fica oculto; quem não suporta nem vê a opção. O resultado da
// sondagem pesada fica guardado no aparelho (localStorage, com a
// impressão digital do aparelho/tela/codificador) e só é refeito se
// algo mudar ou depois de 30 dias; a taxa da tela é medida de novo a
// cada sessão, porque a pessoa pode trocar 60/120 Hz nas configurações.
// Se uma geração de 120 fps cair de degrau ou falhar, o botão some pelo
// resto da sessão naquele aparelho.
const VIDEO120_CACHE_KEY = 'ritmixel-retro-120-support-v1';
const VIDEO120_SESSION_OFF_KEY = 'ritmixel-retro-120-session-off';
let video120Support = 'unknown'; // unknown | probing | supported | unsupported | session-off
let video120ProbePromise = null;

function video120SessionOff() {
  try { return sessionStorage.getItem(VIDEO120_SESSION_OFF_KEY) === '1'; } catch { return false; }
}
function markVideo120SessionOff() {
  video120Support = 'session-off';
  try { sessionStorage.setItem(VIDEO120_SESSION_OFF_KEY, '1'); } catch { /* sem storage, vale só nesta página */ }
}
function video120Fingerprint(refreshHz) {
  const parts = [
    navigator.userAgent || '', screen.width, screen.height,
    window.devicePixelRatio || 1, navigator.hardwareConcurrency || '',
    navigator.deviceMemory || '', videoFormat?.mimeType || '',
    Math.round(refreshHz / 10) * 10,
  ].join('|');
  let hash = 0;
  for (let i = 0; i < parts.length; i += 1) hash = ((hash << 5) - hash + parts.charCodeAt(i)) | 0;
  return String(hash);
}
function readVideo120Cache(fingerprint) {
  try {
    const cached = JSON.parse(localStorage.getItem(VIDEO120_CACHE_KEY) || 'null');
    if (!cached || cached.fingerprint !== fingerprint) return null;
    if (Date.now() - Number(cached.at || 0) > 30 * 24 * 60 * 60 * 1000) return null;
    return cached.supported === true;
  } catch { return null; }
}
function writeVideo120Cache(fingerprint, supported) {
  try {
    localStorage.setItem(VIDEO120_CACHE_KEY,
      JSON.stringify({ fingerprint, supported, at: Date.now() }));
  } catch { /* sem storage, sonda de novo na próxima sessão */ }
}

// Taxa de atualização real da tela pelo requestAnimationFrame. Aba
// oculta ou medida curta demais devolve 0: dúvida, botão oculto e nova
// tentativa quando a retrospectiva abrir de novo.
function measureDisplayRefreshHz() {
  return new Promise((resolve) => {
    if (document.visibilityState !== 'visible') { resolve(0); return; }
    const deltas = [];
    let last = 0;
    let frames = 0;
    const startedAt = performance.now();
    const guard = setTimeout(() => resolve(0), 1500);
    const tick = (now) => {
      if (document.visibilityState !== 'visible') { clearTimeout(guard); resolve(0); return; }
      if (last) deltas.push(now - last);
      last = now;
      frames += 1;
      if (frames >= 50 || now - startedAt >= 700) {
        clearTimeout(guard);
        const usable = deltas.slice(5).sort((a, b) => a - b);
        if (usable.length < 20) { resolve(0); return; }
        const median = usable[Math.floor(usable.length / 2)];
        resolve(median > 0 ? 1000 / median : 0);
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// Sondagem curta e leve: desenha e codifica de verdade em 720×1280
// (um nono dos pixels de 2160×3840) por ~0,6 s na cadência de 120 fps,
// com relógio próprio. Não usa a resolução cheia para não esquentar nem
// travar o aparelho só para decidir se o botão aparece.
async function probeVideo120Encode() {
  const width = 720;
  const height = 1280;
  const scale = width / 1080;
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = width;
  frameCanvas.height = height;
  const frameContext = frameCanvas.getContext('2d');
  const fromCanvas = document.createElement('canvas');
  fromCanvas.width = width;
  fromCanvas.height = height;
  const toCanvas = document.createElement('canvas');
  toCanvas.width = width;
  toCanvas.height = height;
  if (!frameContext || typeof frameCanvas.captureStream !== 'function') {
    return { probeOk: false, probeFps: 0 };
  }
  renderVideoStage(fromCanvas, 0, scale, .25);
  renderVideoStage(toCanvas, Math.min(1, stageCount() - 1), scale, 0);
  const stream = frameCanvas.captureStream(0);
  const track = stream.getVideoTracks?.()[0];
  let recorder;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType: videoFormat.mimeType, videoBitsPerSecond: 6_000_000,
    });
  } catch {
    track?.stop();
    return { probeOk: false, probeFps: 0 };
  }
  const chunks = [];
  let recorderError = false;
  recorder.ondataavailable = (event) => { if (event.data?.size) chunks.push(event.data); };
  recorder.onerror = () => { recorderError = true; };
  const stopped = new Promise((resolve) => { recorder.onstop = resolve; });
  const probeMs = 600;
  let submitted = 0;
  const startedAt = performance.now();
  try {
    recorder.start(100);
    await new Promise((resolve) => {
      const tick = () => {
        if (document.visibilityState !== 'visible' || recorderError) { resolve(); return; }
        const elapsed = performance.now() - startedAt;
        if (submitted % 2 === 0) {
          renderVideoStage(fromCanvas, 0, scale, (elapsed % 2000) / 2000);
          frameContext.setTransform(1, 0, 0, 1, 0, 0);
          frameContext.globalAlpha = 1;
          frameContext.drawImage(fromCanvas, 0, 0);
        } else {
          drawSoftTransition(frameContext, fromCanvas, toCanvas,
            (elapsed % RETROSPECTIVE_VIDEO_TRANSITION_MS) / RETROSPECTIVE_VIDEO_TRANSITION_MS,
            width, height, { smooth: true });
        }
        if (typeof track?.requestFrame === 'function') track.requestFrame();
        submitted += 1;
        if (elapsed >= probeMs) { resolve(); return; }
        const nextAt = startedAt + submitted * (1000 / 120);
        setTimeout(tick, Math.max(0, nextAt - performance.now()));
      };
      tick();
    });
  } catch {
    recorderError = true;
  } finally {
    if (recorder.state !== 'inactive') recorder.stop();
    await Promise.race([stopped, new Promise((r) => setTimeout(r, 1500))]);
    track?.stop();
  }
  const elapsedMs = performance.now() - startedAt;
  const blobBytes = chunks.reduce((total, chunk) => total + chunk.size, 0);
  const probeFps = elapsedMs > 0 ? submitted / (elapsedMs / 1000) : 0;
  return {
    probeOk: !recorderError && submitted >= 60 && blobBytes > 10_000,
    probeFps,
  };
}

async function probeVideo120Support() {
  if (video120ProbePromise) return video120ProbePromise;
  if (video120Support === 'supported' || video120Support === 'unsupported'
    || video120Support === 'session-off') return;
  if (video120SessionOff()) { video120Support = 'session-off'; return; }
  video120Support = 'probing';
  video120ProbePromise = (async () => {
    try {
      const signals = {
        vip: current?.vip === true,
        refreshHz: 0,
        deviceMemory: navigator.deviceMemory,
        hardwareConcurrency: navigator.hardwareConcurrency,
        h264Supported: videoFormat?.extension === 'mp4',
        probeOk: false,
        probeFps: 0,
      };
      // Sinais baratos primeiro: sem VIP, sem H.264, poucos núcleos ou
      // pouca memória declarada, nem sonda — botão continua oculto.
      const memory = Number(signals.deviceMemory);
      if (!signals.vip || !signals.h264Supported
        || !(Number(signals.hardwareConcurrency) >= 6)
        || (Number.isFinite(memory) && memory > 0 && memory < 4)) {
        video120Support = 'unsupported';
        return;
      }
      signals.refreshHz = await measureDisplayRefreshHz();
      if (!(signals.refreshHz >= 110)) {
        // 0 é dúvida (aba oculta/medida curta): não guarda, tenta de
        // novo quando a retrospectiva reabrir. Tela lenta de verdade
        // fica guardada como não suportado.
        video120Support = signals.refreshHz > 0 ? 'unsupported' : 'unknown';
        if (signals.refreshHz > 0) {
          writeVideo120Cache(video120Fingerprint(signals.refreshHz), false);
        }
        return;
      }
      const fingerprint = video120Fingerprint(signals.refreshHz);
      const cached = readVideo120Cache(fingerprint);
      if (cached !== null) {
        video120Support = cached ? 'supported' : 'unsupported';
        return;
      }
      const probe = await probeVideo120Encode();
      signals.probeOk = probe.probeOk;
      signals.probeFps = probe.probeFps;
      const supported = retrospective120DeviceSupport(signals);
      video120Support = supported ? 'supported' : 'unsupported';
      writeVideo120Cache(fingerprint, supported);
    } catch {
      // Qualquer erro na sondagem é dúvida: botão oculto, sem crash.
      video120Support = 'unsupported';
    } finally {
      video120ProbePromise = null;
      syncDownloadButtons();
    }
  })();
  return video120ProbePromise;
}

function syncDownloadButtons() {
  const ready = retrospectiveState === 'ready';
  const spec = exportSpec();
  const busy = gifGenerating || videoGenerating || Boolean(artworkGenerating);
  if (download) {
    download.disabled = !ready || busy;
    download.textContent = spec.vip ? 'Salvar PNG em alta qualidade VIP' : 'Salvar imagem PNG';
    download.title = `Exportar a página atual em PNG ${spec.pngWidth} × ${spec.pngHeight}${spec.vip ? ' (alta qualidade VIP)' : ''}`;
  }
  for (const [button, kind, label] of [
    [coverAnimationDownload, 'abertura', 'da abertura'],
    [outroAnimationDownload, 'encerramento', 'do encerramento'],
  ]) {
    if (!button) continue;
    const generatingThis = artworkGenerating === kind;
    button.disabled = (!ready && !generatingThis)
      || gifGenerating || videoGenerating || (Boolean(artworkGenerating) && !generatingThis);
    if (!generatingThis) {
      const artSpec = retrospectiveArtworkAnimationSpec(spec.vip, artworkAnimationFormat);
      button.textContent = spec.vip
        ? `Salvar animação ${label} em alta qualidade VIP (${artSpec.label})`
        : `Salvar animação ${label} (${artSpec.label})`;
      button.title = `Salvar só a arte ${label} animada em ${artSpec.label} · ${artSpec.width} × ${artSpec.height} · ${artSpec.fps} fps · em repetição${spec.vip ? ' · alta qualidade VIP' : ''}`;
    }
  }
  if (gifDownload) {
    gifDownload.disabled = (!ready && !gifGenerating) || videoGenerating || Boolean(artworkGenerating);
    if (!gifGenerating) {
      gifDownload.textContent = spec.vip ? 'Salvar GIF em alta qualidade VIP' : 'Salvar GIF animado';
      gifDownload.title = `Criar GIF animado ${spec.gifWidth} × ${spec.gifHeight} · ${spec.gifFps} fps${spec.vip ? ' (alta qualidade VIP)' : ''}`;
    }
  }
  if (videoDownload) {
    const generatingThis = videoGenerating && videoGeneratingMode === 'standard';
    videoDownload.disabled = (!ready && !generatingThis) || gifGenerating
      || Boolean(artworkGenerating) || (videoGenerating && !generatingThis);
    if (!generatingThis) {
      const label = videoFormat?.label || 'MP4';
      const videoSpec = retrospectiveVideoSpec(spec.vip, { highResSupported: deviceCanRenderHighResVideo() });
      videoDownload.textContent = spec.vip
        ? `Baixar ${label} em alta qualidade VIP`
        : `Baixar ${label}`;
      videoDownload.title = videoFormat
        ? `Criar vídeo ${label} sem áudio com capa, páginas e encerramento · ${videoSpec.width} × ${videoSpec.height} · até ${videoSpec.fps} fps conforme o aparelho${spec.vip ? ' (alta qualidade VIP, se o aparelho aguentar)' : ''}`
        : 'Este navegador não gera vídeo; PNG e GIF continuam disponíveis.';
    }
  }
  if (video120Download) {
    const generatingThis = videoGenerating && videoGeneratingMode === '120';
    // Opção VIP só aparece para VIP em aparelho que passou na trava de
    // compatibilidade (sondagem conservadora; na dúvida, oculto). A
    // única exceção é o botão de cancelar enquanto a própria geração
    // de 120 fps roda.
    if (spec.vip && ready && retrospectiveModal && !retrospectiveModal.hidden
      && video120Support === 'unknown') void probeVideo120Support();
    video120Download.hidden = !(spec.vip && video120Support === 'supported') && !generatingThis;
    video120Download.disabled = (!ready && !generatingThis) || gifGenerating
      || Boolean(artworkGenerating) || (videoGenerating && !generatingThis);
    if (!generatingThis) {
      const label = videoFormat?.label || 'MP4';
      if (video120Label) video120Label.textContent = `Salvar ${label} em 120 fps VIP`;
      video120Download.title = videoFormat
        ? `Salvar em 120 fps · 2160 × 3840 · alta qualidade VIP, em aparelho compatível. Se a geração cair de degrau, o resultado real é avisado.`
        : 'Este navegador não gera vídeo; PNG e GIF continuam disponíveis.';
    }
  }
  if (yearSelect) yearSelect.disabled = busy;
}
let pauseToggle = document.querySelector('#retrospective-pause-toggle');
function syncPauseToggle() {
  const reduced = reducedMotionQuery.matches;
  const paused = previewPaused || reduced;
  if (pauseToggle) {
    pauseToggle.disabled = retrospectiveState !== 'ready' || reduced;
    pauseToggle.setAttribute('aria-pressed', String(paused));
    pauseToggle.textContent = mobileNavQuery.matches
      ? (reduced ? 'Desativado' : previewPaused ? 'Retomar' : 'Pausar')
      : reduced
        ? 'Avanço automático desativado'
        : previewPaused ? 'Retomar avanço automático' : 'Pausar avanço automático';
    pauseToggle.setAttribute('aria-label', reduced
      ? 'Avanço automático desativado'
      : previewPaused ? 'Retomar avanço automático' : 'Pausar avanço automático');
    pauseToggle.title = reduced
      ? 'Desativado porque seu sistema prefere menos movimento.'
      : 'Pausa ou retoma a troca automática de páginas da retrospectiva.';
  }
  if (pageIndicator) {
    pageIndicator.setAttribute('aria-pressed', String(paused));
    pageIndicator.setAttribute('aria-disabled', String(reduced || retrospectiveState !== 'ready'));
    pageIndicator.title = reduced
      ? 'Avanço automático desativado pela preferência de menos movimento.'
      : previewPaused ? 'Retomar o avanço automático' : 'Pausar o avanço automático';
  }
}
function ensurePauseToggle() {
  if (!pauseToggle && pageIndicator?.parentNode) {
    pauseToggle = document.createElement('button');
    pauseToggle.id = 'retrospective-pause-toggle';
    pauseToggle.type = 'button';
    pauseToggle.className = 'retrospective-page-button retrospective-pause-toggle';
    pageIndicator.after(pauseToggle);
  }
  if (pauseToggle && !pauseToggle.dataset.retrospectiveBound) {
    pauseToggle.dataset.retrospectiveBound = 'true';
    pauseToggle.addEventListener('click', () => togglePreviewPaused());
  }
  if (pageIndicator) {
    pageIndicator.setAttribute('tabindex', '0');
    pageIndicator.setAttribute('role', 'button');
    pageIndicator.setAttribute('aria-label', 'Pausar ou retomar o avanço automático das páginas da retrospectiva');
  }
  syncPauseToggle();
}
// Ao cruzar o breakpoint, reaplica os rótulos curtos/completos dos botões.
mobileNavQuery.addEventListener?.('change', () => {
  accessibleTextCache.delete('indicator');
  if (lastIndicatorValue) setAccessibleText(pageIndicator, 'indicator', lastIndicatorValue);
  syncPauseToggle();
});
function drawStageOpaque(stage) {
  if (!canvas || !ctx) return;
  visibleStage = stage;
  if (stage === outroStage()) drawOutroArtwork(outroContext, current, .25);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(stageCanvas(stage), 0, 0, canvas.width, canvas.height);
  setPreviewStageLabel(stage);
}
function pausePreview() {
  previewPaused = true;
  cancelPreviewAnimation();
  // Nunca congela no meio da transição: mostra o estágio atual opaco.
  if (retrospectiveState === 'ready') drawStageOpaque(visibleStage);
  syncPauseToggle();
}
function resumePreview() {
  previewPaused = false;
  userNavigated = false;
  syncPauseToggle();
  playPreviewAnimation(visibleStage);
}
function togglePreviewPaused() {
  if (retrospectiveState !== 'ready' || reducedMotionQuery.matches) return;
  if (previewPaused || userNavigated) resumePreview();
  else pausePreview();
}
/**
 * Contrato com js/app.js: define o estado da retrospectiva.
 * 'loading' | 'empty' | 'error': placeholder com a mensagem (opcional),
 * downloads desabilitados e nenhuma estatística zerada.
 * 'ready': downloads habilitados e renderização normal.
 * Chamadas posteriores vencem o estado inferido por drawRetrospective().
 */
export function setRetrospectiveState(state, message = '') {
  if (!['loading', 'empty', 'error', 'ready'].includes(state)) return;
  retrospectiveState = state;
  retrospectiveStateMessage = typeof message === 'string' ? message : '';
  if (state !== 'ready') {
    if (gifGenerating) gifCancelRequested = true;
    if (videoGenerating) videoCancelRequested = true;
    if (artworkGenerating) artworkCancelRequested = true;
    cancelPreviewAnimation();
    drawPlaceholder();
  } else {
    renderAllPages();
    drawStageOpaque(visibleStage);
    if (!previewPaused && !userNavigated) playPreviewAnimation(visibleStage);
  }
  syncDownloadButtons();
  syncPauseToggle();
}

function panel(context, x, y, w, h, accent = 'rgba(255,255,255,.07)') {
  context.fillStyle = accent; roundedRect(context, x, y, w, h, 28); context.fill();
  context.strokeStyle = 'rgba(255,255,255,.1)'; context.lineWidth = 2; context.stroke();
}
function memberDuration(days) {
  const years = Math.floor(days / 365); const months = Math.floor((days % 365) / 30); const remainder = days % 30;
  if (years) return `${years} ${years === 1 ? 'ano' : 'anos'}${months ? ` e ${months} ${months === 1 ? 'mês' : 'meses'}` : ''}`;
  if (months) return `${months} ${months === 1 ? 'mês' : 'meses'}${remainder ? ` e ${remainder} dias` : ''}`;
  return `${remainder} ${remainder === 1 ? 'dia' : 'dias'}`;
}
function drawMetricCard(context, x, y, width, label, value, detail) {
  panel(context, x, y, width, 135);
  text(context, label, x + 25, y + 36, 17, '#b8a7ca', 700);
  text(context, fitText(context, value, width - 50, 38, 700, '"Space Grotesk", sans-serif'), x + 25, y + 86, 38, '#fbf7ff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, fitText(context, detail, width - 50, 15), x + 25, y + 116, 15, '#c9bdd8', 500);
}
function drawMonthlyChart(context, year, months, peakMonth) {
  const x = 62, y = 825, width = 956, height = 220;
  panel(context, x, y, width, height, 'rgba(255,255,255,.055)');
  text(context, 'SUA ESCUTA MÊS A MÊS', x + 30, y + 48, 20, '#ff80df', 700);
  const peakText = peakMonth ? `Pico: ${new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(year, peakMonth.month - 1, 1))} · ${fmt(Math.floor(peakMonth.seconds / 60))} min` : 'Seu gráfico vai ganhar forma conforme você escuta.';
  text(context, fitText(context, peakText, width - 60, 16), x + 30, y + 80, 16, '#c9bdd8', 500);
  const values = Array.from({ length: 12 }, (_, index) => Math.max(0, Number(months?.[index]) || 0));
  const maxValue = Math.max(1, ...values), baseY = y + 180, chartHeight = 72, barWidth = 42, columnWidth = 67, startX = x + 58;
  values.forEach((value, index) => {
    const barHeight = value ? Math.max(5, Math.round((value / maxValue) * chartHeight)) : 3;
    const barX = startX + index * columnWidth, barY = baseY - barHeight;
    context.fillStyle = value ? (peakMonth?.month === index + 1 ? '#ff83e4' : 'rgba(164,130,255,.72)') : 'rgba(164,130,255,.2)';
    roundedRect(context, barX, barY, barWidth, barHeight, 10); context.fill();
    const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(new Date(year, index, 1)).replace('.', '').toUpperCase();
    text(context, monthLabel, barX + barWidth / 2, baseY + 28, 12, '#a69ab8', 700, 'center');
  });
}
function drawPageOne(context, data) {
  const { year, minutes, totalMinutes, videoPlays, distinctVideos, memberDays, displayName, tracks, topArtist, monthSeconds, peakMonth } = data;
  backdrop(context, 0);
  text(context, String(year), 65, 230, 106, '#f8f3ff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, fitText(context, displayName ? `UM ANO NA SUA FREQUÊNCIA, ${displayName.toLocaleUpperCase('pt-BR').slice(0, 24)}` : 'UM ANO NA SUA FREQUÊNCIA', 945, 21, 700), 70, 273, 21, '#b9aecb', 700);
  panel(context, 62, 318, 956, 230, 'rgba(255,255,255,.075)');
  text(context, 'TEMPO DE ESCUTA NO ANO', 100, 370, 20, '#ff80df', 700);
  text(context, fmt(minutes), 95, 467, 105, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'minutos de música no Ritmixel', 105, 515, 23, '#d6c9e1', 600);
  drawMetricCard(context, 62, 575, 465, 'FAIXAS TOCADAS', fmt(videoPlays), 'reproduções de links individuais');
  drawMetricCard(context, 553, 575, 465, 'NA SUA JORNADA', memberDuration(Math.max(0, Number(memberDays) || 0)), 'de perfil no Ritmixel');
  panel(context, 62, 730, 956, 86, 'rgba(255,255,255,.055)');
  text(context, 'TEMPO TOTAL DE ESCUTA', 92, 767, 16, '#d1c5df', 700);
  const hours = Math.floor((Number(totalMinutes) || 0) / 60), remainder = (Number(totalMinutes) || 0) % 60;
  text(context, `${fmt(hours)} h ${remainder} min`, 92, 799, 25, '#f8f3ff', 700, 'left', '"Space Grotesk", sans-serif');
  drawMonthlyChart(context, year, monthSeconds, peakMonth);
  drawMetricCard(context, 62, 1080, 465, 'ARTISTA / CANAL EM DESTAQUE', topArtist?.name || 'Ainda não identificado', topArtist ? `${fmt(topArtist.count)} reproduções` : 'O destaque aparece com novas reproduções.');
  drawMetricCard(context, 553, 1080, 465, 'VÍDEOS DIFERENTES', fmt(distinctVideos), 'links individuais que você explorou');
  const topTrack = (tracks || [])[0];
  panel(context, 62, 1235, 956, 135);
  text(context, 'FAIXA MAIS OUVIDA', 92, 1275, 18, '#ff80df', 700);
  text(context, fitText(context, topTrack?.title || 'Sua próxima faixa favorita começa aqui', 875, 29, 700, '"Space Grotesk", sans-serif'), 92, 1322, 29, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, fitText(context, topTrack ? `${topTrack.artist ? `${topTrack.artist} · ` : ''}${fmt(topTrack.count)} reproduções` : 'As reproduções individuais vão revelar sua faixa mais repetida.', 875, 17), 92, 1352, 17, '#c9bdd8', 500);
  const films = Math.floor(Math.max(0, Number(minutes) || 0) / 120), remainderFilm = Math.max(0, Number(minutes) || 0) % 120;
  panel(context, 62, 1390, 956, 125, 'rgba(255,255,255,.055)');
  text(context, 'SEU TEMPO MUSICAL EM MODO CINEMA', 92, 1432, 17, '#c5b3ff', 700);
  const filmTitle = films ? `Daria para ver ${fmt(films)} ${films === 1 ? 'filme' : 'filmes'} de 2 horas` : 'Quase um filme de 2 horas — e contando';
  text(context, fitText(context, filmTitle, 875, 27, 700, '"Space Grotesk", sans-serif'), 92, 1475, 27, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, `${fmt(minutes)} min de escuta${films ? ` · mais ${remainderFilm} min no próximo` : ''}`, 92, 1500, 15, '#c9bdd8', 500);
  text(context, 'SUAS FAIXAS MAIS OUVIDAS', 62, 1565, 20, '#ff80df', 700);
  text(context, 'Os links individuais que você mais reproduziu neste ano', 62, 1593, 16, '#9e93b1', 500);
  const ranked = (tracks || []).slice(0, 4);
  if (!ranked.length) {
    panel(context, 62, 1615, 956, 70, 'rgba(255,255,255,.06)');
    text(context, 'Sua lista vai aparecer conforme você ouvir faixas.', 88, 1658, 18, '#c4b8d2', 500);
  } else (tracks || []).slice(0, 5).forEach((track, index) => {
    const y = 1615 + index * 42; panel(context, 62, y, 956, 38, 'rgba(255,255,255,.065)');
    text(context, String(index + 1).padStart(2, '0'), 87, y + 25, 16, '#ff83e4', 700);
    text(context, fitText(context, track.title || track.videoId || 'Vídeo', 700, 15, 600), 150, y + 25, 15, '#f7f1ff', 600);
    text(context, `${fmt(track.count)}×`, 982, y + 25, 14, '#c9bdd8', 700, 'right');
  });
}
function drawPageTwo(context, data) {
  const metrics = calculateRetrospectiveMetrics(data); backdrop(context, 1);
  pill(context, 65, 195, `CAPÍTULO 02 · ${data.year}`, '#9ff3e3');
  text(context, 'SEU RITMO,', 65, 310, 70, '#f8f3ff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'DIA APÓS DIA.', 65, 392, 70, '#8af0dc', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'Pequenas escutas, grandes hábitos.', 70, 441, 22, '#c2d7d8', 500);
  panel(context, 62, 490, 956, 240, 'rgba(108,235,211,.08)');
  text(context, fmt(metrics.activeDays), 100, 625, 124, '#f8fffd', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'DIAS ATIVOS', 104, 680, 21, '#9ff3e3', 700);
  text(context, 'Um dia conta com pelo menos 60 segundos de escuta.', 104, 715, 17, '#c2d7d8', 500);
  panel(context, 62, 758, 956, 168, 'rgba(255,255,255,.055)');
  text(context, 'SUA MAIOR SEQUÊNCIA', 95, 803, 18, '#bceee7', 700);
  text(context, `${fmt(metrics.streakDays)} ${metrics.streakDays === 1 ? 'dia seguido' : 'dias seguidos'}`, 95, 865, 43, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'Constância também tem seu próprio ritmo.', 95, 901, 17, '#b8cad1', 500);
  panel(context, 62, 954, 956, 230);
  text(context, 'DESCOBERTA E REPETIÇÃO', 95, 1000, 19, '#ff9ce8', 700);
  const discoveries = metrics.distinctVideos, repeats = metrics.replays, combined = discoveries + repeats;
  const discoverPercent = combined ? Math.round(discoveries / combined * 100) : 0;
  const repeatPercent = combined ? 100 - discoverPercent : 0;
  text(context, fmt(discoveries), 98, 1082, 50, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'vídeos descobertos', 100, 1113, 16, '#d2c7e2', 500);
  text(context, `${discoverPercent}%`, 100, 1139, 20, '#ff9ce8', 700);
  text(context, fmt(repeats), 560, 1082, 50, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'repetições no ano', 562, 1113, 16, '#d2c7e2', 500);
  text(context, `${repeatPercent}%`, 562, 1139, 20, '#c7aeff', 700);
  const barX = 100, barY = 1152, barW = 850, barH = 12;
  context.fillStyle = 'rgba(255,255,255,.08)'; roundedRect(context, barX, barY, barW, barH, 6); context.fill();
  if (combined && discoverPercent > 0) { context.fillStyle = '#ff83e4'; roundedRect(context, barX, barY, barW * discoverPercent / 100, barH, 6); context.fill(); }
  if (combined && repeatPercent > 0) { context.fillStyle = '#9477e8'; roundedRect(context, barX + barW * discoverPercent / 100, barY, barW * repeatPercent / 100, barH, 6); context.fill(); }
  text(context, 'Contagem baseada apenas em links individuais; playlists ficam de fora.', 100, 1180, 14, '#a99dbb', 500);
  panel(context, 62, 1205, 956, 360, 'rgba(255,255,255,.055)');
  text(context, 'QUANDO A MÚSICA TE ENCONTRA', 95, 1250, 19, '#ffe09a', 700);
  const periodY = [1315, 1370, 1425, 1480];
  metrics.periods.forEach((period, index) => {
    const y = periodY[index];
    text(context, period.label.toUpperCase(), 100, y, 16, '#d8cde2', 700);
    text(context, `${period.percent}%`, 950, y, 19, period.percent ? '#ffe09a' : '#8e829e', 700, 'right');
    const w = 710 * period.percent / 100;
    context.fillStyle = 'rgba(255,255,255,.08)'; roundedRect(context, 100, y + 13, 710, 12, 6); context.fill();
    if (w > 0) { context.fillStyle = '#ffcc75'; roundedRect(context, 100, y + 13, Math.max(8, w), 12, 6); context.fill(); }
    text(context, period.range, 950, y + 19, 14, '#9c90ad', 500, 'right');
  });
  panel(context, 62, 1586, 956, 184, 'rgba(255,255,255,.06)');
  text(context, 'SEU HORÁRIO DE OURO', 95, 1632, 18, '#ffe09a', 700);
  text(context, metrics.bestPeriod ? metrics.bestPeriod.label : 'Ainda descobrindo', 95, 1693, 42, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, metrics.bestPeriod ? `${metrics.bestPeriod.percent}% da sua escuta registrada · ${metrics.bestPeriod.range}` : 'Os horários aparecem quando houver tempo por período.', 95, 1735, 17, '#c9bdd8', 500);
}
function deltaCopy(value, unit) {
  if (value === null) return 'Dados indisponíveis';
  if (value === 0) return `Sem mudança em ${unit}`;
  return `${value > 0 ? '+' : '−'}${fmt(Math.abs(value))} ${unit}`;
}
function drawBadge(context, badge, x, y, width) {
  const { earned, name, symbol, criterion } = badge;
  panel(context, x, y, width, 130, earned ? 'rgba(255,207,120,.13)' : 'rgba(255,255,255,.045)');
  context.save(); context.globalAlpha = earned ? 1 : .55;
  context.fillStyle = earned ? '#ffcf78' : '#7f738d'; roundedRect(context, x + 20, y + 27, 58, 58, 20); context.fill();
  text(context, symbol, x + 49, y + 68, 32, '#291a35', 700, 'center', '"Space Grotesk", sans-serif');
  text(context, name, x + 98, y + 52, 20, earned ? '#fff5de' : '#c7bdcf', 700);
  text(context, criterion, x + 98, y + 82, 15, earned ? '#e9d6b0' : '#8f849b', 500);
  const status = earned ? 'CONQUISTADO' : 'EM BUSCA';
  text(context, status, x + width - 20, y + 111, 12, earned ? '#ffcf78' : '#988ca4', 700, 'right');
  context.restore();
}
function drawPageThree(context, data) {
  const comparison = getComparisonValues(data.comparison); const metrics = calculateRetrospectiveMetrics(data);
  backdrop(context, 2);
  pill(context, 65, 195, `CAPÍTULO 03 · ${data.year}`, '#ffd88a');
  text(context, 'O PRÓXIMO', 65, 310, 70, '#f8f3ff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'REFRÃO É SEU.', 65, 392, 70, '#ffd88a', 700, 'left', '"Space Grotesk", sans-serif');
  if (!comparison) {
    panel(context, 62, 470, 956, 410, 'rgba(255,207,120,.08)');
    text(context, 'SUA HISTÓRIA AINDA ESTÁ COMEÇANDO', 100, 530, 20, '#ffd88a', 700);
    text(context, 'Histórico insuficiente', 100, 620, 48, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
    text(context, 'Ainda não temos dados de um ano anterior para comparar.', 100, 675, 20, '#ddd2e5', 500);
    text(context, 'Quando houver histórico, você verá aqui a mudança no seu', 100, 734, 17, '#b9aecb', 500);
    text(context, 'tempo de escuta e nas reproduções anuais.', 100, 765, 17, '#b9aecb', 500);
    text(context, 'Este espaço não substitui dados ausentes por zeros.', 100, 825, 16, '#ffdf9c', 600);
  } else {
    panel(context, 62, 470, 956, 410, 'rgba(255,207,120,.08)');
    text(context, `VOCÊ · ${comparison.year ?? data.year}  /  ANO ANTERIOR · ${comparison.previousYear ?? '—'}`, 100, 530, 19, '#ffd88a', 700);
    text(context, deltaCopy(comparison.minutesDelta, 'minutos'), 100, 625, 45, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
    text(context, 'VARIAÇÃO NO TEMPO DE ESCUTA', 100, 668, 17, '#d5c9de', 700);
    text(context, `${fmt(comparison.currentMinutes)} min agora  ·  ${comparison.previousMinutes === null ? '—' : fmt(comparison.previousMinutes)} min antes`, 100, 705, 16, '#b9aecb', 500);
    line(context, 100, 738, 980, 738);
    text(context, deltaCopy(comparison.playsDelta, 'reproduções'), 100, 810, 39, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
    text(context, 'VARIAÇÃO EM LINKS INDIVIDUAIS', 100, 850, 17, '#d5c9de', 700);
    text(context, `${comparison.currentPlays === null ? '—' : fmt(comparison.currentPlays)} agora  ·  ${comparison.previousPlays === null ? '—' : fmt(comparison.previousPlays)} antes`, 100, 878, 15, '#b9aecb', 500);
  }
  text(context, 'SELOS DA SUA JORNADA', 65, 966, 20, '#ffdb96', 700);
  text(context, `${metrics.earnedBadges.length} de 4 conquistas desbloqueadas · critérios claros, sem salvar nada no perfil`, 65, 998, 16, '#b8a9c4', 500);
  const positions = [[62, 1035], [553, 1035], [62, 1184], [553, 1184]];
  metrics.badges.forEach((badge, index) => drawBadge(context, badge, positions[index][0], positions[index][1], 465));
  panel(context, 62, 1360, 956, 380, 'rgba(255,255,255,.055)');
  text(context, 'CONQUISTAS DAS SUAS ESCUTAS', 100, 1410, 19, '#c6b0ff', 700);
  const earned = metrics.earnedBadges;
  if (!earned.length) {
    text(context, 'Cada conquista começa com uma faixa.', 100, 1485, 26, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
    text(context, 'As quatro metas estão acima — seu próximo selo está no caminho.', 100, 1530, 16, '#b9aecb', 500);
  } else {
    earned.slice(0, 3).forEach((badge, index) => {
      text(context, `${badge.symbol}  ${badge.name}`, 105, 1485 + index * 70, 27, '#fff3d8', 700, 'left', '"Space Grotesk", sans-serif');
      text(context, `Meta atingida: ${badge.criterion}`, 145, 1514 + index * 70, 15, '#c9bdd8', 500);
    });
  }
  const capsulesOpened = Array.isArray(data.capsulesOpened) ? data.capsulesOpened : [];
  if (capsulesOpened.length) {
    const firstTitle = capsulesOpened.find((capsule) => capsule.title)?.title || '';
    text(context, `CÁPSULA DO TEMPO · ${capsulesOpened.length} ${capsulesOpened.length === 1 ? 'cápsula aberta' : 'cápsulas abertas'} neste ano`, 100, 1652, 17, '#ffdf9c', 700);
    if (firstTitle) text(context, fitText(context, `Uma delas guardava “${firstTitle}”.`, 880, 16), 100, 1688, 16, '#c9bdd8', 500);
  } else {
    text(context, 'Suas marcas refletem só este ano e links de vídeo individuais.', 100, 1688, 16, '#a99dbb', 500);
  }
}
function drawPageRadio(context, data) {
  const radio = radioSummary(data);
  backdrop(context, 3);
  pill(context, 65, 195, `CAPÍTULO 04 · RÁDIO · ${data.year}`, '#ffd9a8');
  text(context, 'SINTONIZADO', 65, 310, 70, '#fff7ec', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'NO AR.', 65, 392, 70, '#ffcf78', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'As emissoras públicas que embalaram seu ano.', 70, 441, 22, '#ffe3c2', 500);
  panel(context, 62, 490, 956, 250, 'rgba(255,255,255,.1)');
  text(context, 'TEMPO DE RÁDIO NO ANO', 100, 545, 20, '#ffd9a8', 700);
  text(context, fmt(radio.minutes), 95, 650, 110, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'minutos ouvindo rádio no Ritmixel', 105, 700, 23, '#ffe9d2', 600);
  panel(context, 62, 770, 956, 170, 'rgba(255,255,255,.1)');
  text(context, 'EMISSORA FAVORITA', 95, 820, 19, '#ffd9a8', 700);
  text(context, fitText(context, radio.topStation?.name || 'Ainda descobrindo', 880, 40, 700, '"Space Grotesk", sans-serif'), 95, 878, 40, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, radio.topStation ? `${fmt(radio.topStation.minutes)} min · ${radio.topStation.percent}% do seu tempo de rádio` : 'Ouça uma emissora e ela aparece aqui.', 95, 915, 17, '#ffe3c2', 500);
  text(context, 'TOP EMISSORAS', 62, 1010, 20, '#ffd9a8', 700);
  radio.stations.slice(0, 5).forEach((station, index) => {
    const y = 1035 + index * 92;
    panel(context, 62, y, 956, 78, 'rgba(255,255,255,.1)');
    text(context, String(index + 1).padStart(2, '0'), 90, y + 50, 20, '#ffcf78', 700);
    text(context, fitText(context, station.name, 620, 24, 700, '"Space Grotesk", sans-serif'), 155, y + 38, 24, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
    text(context, fitText(context, station.subtitle || 'Emissora pública', 620, 15), 155, y + 63, 15, '#ffe3c2', 500);
    text(context, `${fmt(station.minutes)} min`, 982, y + 38, 20, '#fffaff', 700, 'right');
    text(context, `${station.percent}%`, 982, y + 63, 15, '#ffd9a8', 700, 'right');
  });
  const shareY = 1035 + Math.min(5, radio.stations.length) * 92 + 25;
  panel(context, 62, shareY, 956, 190, 'rgba(255,255,255,.1)');
  text(context, 'RÁDIO VS. MÚSICA', 95, shareY + 50, 19, '#ffd9a8', 700);
  const radioShare = radio.radioSharePercent;
  text(context, radioShare === null ? 'Só rádio registrado neste ano' : `${radioShare}% do seu tempo foi rádio`, 95, shareY + 105, 34, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  const barX = 95, barY = shareY + 130, barW = 880;
  context.fillStyle = 'rgba(255,255,255,.18)'; roundedRect(context, barX, barY, barW, 16, 8); context.fill();
  if (radioShare) { context.fillStyle = '#ff9d2e'; roundedRect(context, barX, barY, Math.max(14, barW * radioShare / 100), 16, 8); context.fill(); }
  text(context, radioShare === null ? 'Sem tempo de música para comparar neste ano.' : `${fmt(radio.minutes)} min de rádio · ${fmt(data.minutes)} min de música`, 95, shareY + 172, 16, '#ffe3c2', 500);
}

function artistTotals(data) {
  const totals = new Map();
  (Array.isArray(data.tracks) ? data.tracks : []).forEach((track) => {
    const name = String(track?.artist || '').trim();
    const count = Number(track?.count) || 0;
    if (!name || count <= 0) return;
    const currentTotal = totals.get(name) || { name, count: 0, tracks: [] };
    currentTotal.count += count;
    currentTotal.tracks.push(track);
    totals.set(name, currentTotal);
  });
  return [...totals.values()].sort((a, b) => b.count - a.count);
}
function drawVipArtistPage(context, data, pageNumber) {
  backdrop(context, 4);
  pill(context, 65, 195, `CAPÍTULO ${String(pageNumber).padStart(2, '0')} · VIP · ${data.year}`, '#ffd88a');
  text(context, 'ARTISTA', 65, 310, 70, '#fff7ec', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'DO ANO.', 65, 392, 70, '#ffcf78', 700, 'left', '"Space Grotesk", sans-serif');
  const artists = artistTotals(data);
  const top = artists[0] || (data.topArtist?.name ? { name: data.topArtist.name, count: Number(data.topArtist.count) || 0, tracks: [] } : null);
  panel(context, 62, 470, 956, 300, 'rgba(255,207,120,.1)');
  text(context, 'QUEM DOMINOU SUA FREQUÊNCIA', 100, 530, 20, '#ffd88a', 700);
  text(context, fitText(context, top?.name || 'Ainda descobrindo', 880, 58, 700, '"Space Grotesk", sans-serif'), 100, 625, 58, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  const share = top && Number(data.videoPlays) > 0 ? Math.round((top.count / Number(data.videoPlays)) * 100) : null;
  text(context, top ? `${fmt(top.count)} reproduções${share === null ? '' : ` · ${share}% dos seus links individuais`}` : 'Ouça faixas individuais e o destaque aparece aqui.', 100, 685, 21, '#ffe3c2', 600);
  text(context, 'FAIXAS DESSE ARTISTA NO SEU ANO', 62, 845, 20, '#ffd88a', 700);
  const ownTracks = (top?.tracks || []).slice().sort((a, b) => (Number(b.count) || 0) - (Number(a.count) || 0)).slice(0, 5);
  if (!ownTracks.length) {
    panel(context, 62, 875, 956, 90, 'rgba(255,255,255,.06)');
    text(context, 'As faixas mais ouvidas desse artista aparecem com novas reproduções.', 92, 930, 18, '#e9dcc8', 500);
  } else ownTracks.forEach((track, index) => {
    const y = 875 + index * 92;
    panel(context, 62, y, 956, 78, 'rgba(255,255,255,.07)');
    text(context, String(index + 1).padStart(2, '0'), 90, y + 50, 20, '#ffcf78', 700);
    text(context, fitText(context, track.title || track.videoId || 'Vídeo', 720, 24, 700, '"Space Grotesk", sans-serif'), 155, y + 50, 24, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
    text(context, `${fmt(track.count)}×`, 982, y + 50, 20, '#ffe3c2', 700, 'right');
  });
  const others = artists.slice(1, 4);
  const y = 875 + Math.max(1, ownTracks.length) * 92 + 35;
  panel(context, 62, y, 956, 190, 'rgba(255,255,255,.055)');
  text(context, 'TAMBÉM NA SUA FREQUÊNCIA', 95, y + 50, 19, '#ffd88a', 700);
  text(context, others.length ? others.map((artist) => `${artist.name} · ${fmt(artist.count)}×`).join('   ') : 'Outros artistas entram aqui conforme você explora.', 95, y + 112, 22, '#fffaff', 600);
  text(context, 'Contagem dos links individuais reproduzidos no ano.', 95, y + 155, 16, '#cbb9a8', 500);
}
function drawVipEvolutionPage(context, data, pageNumber) {
  backdrop(context, 4);
  pill(context, 65, 195, `CAPÍTULO ${String(pageNumber).padStart(2, '0')} · VIP · ${data.year}`, '#ffd88a');
  text(context, 'EVOLUÇÃO', 65, 310, 70, '#fff7ec', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'MÊS A MÊS.', 65, 392, 70, '#ffcf78', 700, 'left', '"Space Grotesk", sans-serif');
  const months = Array.from({ length: 12 }, (_, index) => Math.max(0, Number(data.monthSeconds?.[index]) || 0));
  const maxMonth = Math.max(1, ...months);
  const activeMonths = months.filter((seconds) => seconds > 0).length;
  panel(context, 62, 470, 956, 620, 'rgba(255,207,120,.08)');
  text(context, 'MINUTOS POR MÊS', 95, 530, 20, '#ffd88a', 700);
  months.forEach((seconds, index) => {
    const y = 565 + index * 42;
    const label = new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(new Date(data.year, index, 1)).replace('.', '').toUpperCase();
    text(context, label, 95, y + 22, 16, '#e9dcc8', 700);
    context.fillStyle = 'rgba(255,255,255,.09)'; roundedRect(context, 175, y, 650, 24, 12); context.fill();
    if (seconds > 0) {
      context.fillStyle = data.peakMonth?.month === index + 1 ? '#ffcf78' : '#ff83e4';
      roundedRect(context, 175, y, Math.max(14, 650 * seconds / maxMonth), 24, 12); context.fill();
    }
    text(context, `${fmt(Math.floor(seconds / 60))} min`, 982, y + 22, 16, '#fffaff', 700, 'right');
  });
  const daily = (Array.isArray(data.dailyListening) ? data.dailyListening : [])
    .filter((day) => Number(day?.seconds) > 0)
    .sort((a, b) => Number(b.seconds) - Number(a.seconds));
  const bestDay = daily[0] || null;
  drawMetricCard(context, 62, 1140, 465, 'MESES COM ESCUTA', `${fmt(activeMonths)} de 12`, 'meses com tempo registrado');
  drawMetricCard(context, 553, 1140, 465, 'MÊS DE PICO', data.peakMonth ? new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(data.year, data.peakMonth.month - 1, 1)) : 'Ainda descobrindo', data.peakMonth ? `${fmt(Math.floor(data.peakMonth.seconds / 60))} minutos` : 'O pico aparece com escuta mensal.');
  panel(context, 62, 1320, 956, 220, 'rgba(255,255,255,.06)');
  text(context, 'SEU DIA MAIS MUSICAL', 95, 1380, 19, '#ffd88a', 700);
  text(context, bestDay ? `${fmt(Math.floor(Number(bestDay.seconds) / 60))} minutos em um dia` : 'Ainda sem dia registrado', 95, 1450, 42, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, bestDay ? new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long' }).format(new Date(`${bestDay.date}T12:00:00`)) : 'Quando houver escuta diária, o recorde aparece aqui.', 95, 1500, 18, '#e9dcc8', 500);
  panel(context, 62, 1580, 956, 170, 'rgba(255,255,255,.055)');
  text(context, 'MÉDIA NOS MESES ATIVOS', 95, 1635, 18, '#ffd88a', 700);
  const totalMonthMinutes = Math.floor(months.reduce((sum, seconds) => sum + seconds, 0) / 60);
  text(context, activeMonths ? `${fmt(Math.round(totalMonthMinutes / activeMonths))} min por mês ativo` : 'Sem média ainda', 95, 1700, 38, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
}
function drawVipRecordsPage(context, data, pageNumber) {
  const metrics = calculateRetrospectiveMetrics(data);
  backdrop(context, 4);
  pill(context, 65, 195, `CAPÍTULO ${String(pageNumber).padStart(2, '0')} · VIP · ${data.year}`, '#ffd88a');
  text(context, 'SEUS', 65, 310, 70, '#fff7ec', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'RECORDES.', 65, 392, 70, '#ffcf78', 700, 'left', '"Space Grotesk", sans-serif');
  drawMetricCard(context, 62, 470, 465, 'MAIOR SEQUÊNCIA', `${fmt(metrics.streakDays)} ${metrics.streakDays === 1 ? 'dia' : 'dias'}`, 'ouvindo em dias seguidos');
  drawMetricCard(context, 553, 470, 465, 'DIAS ATIVOS', fmt(metrics.activeDays), 'dias com pelo menos 60 segundos');
  drawMetricCard(context, 62, 640, 465, 'HORÁRIO DE OURO', metrics.bestPeriod?.label || 'Descobrindo', metrics.bestPeriod ? `${metrics.bestPeriod.percent}% da escuta · ${metrics.bestPeriod.range}` : 'Aparece com tempo por período.');
  const combined = metrics.distinctVideos + metrics.replays;
  drawMetricCard(context, 553, 640, 465, 'DESCOBERTA', combined ? `${Math.round(metrics.distinctVideos / combined * 100)}%` : '—', `${fmt(metrics.distinctVideos)} vídeos diferentes`);
  panel(context, 62, 850, 956, 300, 'rgba(255,207,120,.09)');
  text(context, 'CONQUISTAS DO ANO', 95, 915, 20, '#ffd88a', 700);
  text(context, `${fmt(metrics.earnedBadges.length)} de 4 selos`, 95, 1000, 58, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, metrics.earnedBadges.length ? metrics.earnedBadges.map((badge) => badge.name).join(' · ') : 'Seu primeiro selo está no caminho.', 95, 1060, 21, '#ffe3c2', 600);
  panel(context, 62, 1200, 956, 260, 'rgba(255,255,255,.06)');
  text(context, 'TEMPO QUE VIROU HISTÓRIA', 95, 1265, 19, '#ffd88a', 700);
  text(context, `${fmt(data.minutes)} min no ano`, 95, 1350, 48, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, `${fmt(data.totalMinutes)} min acumulados no Ritmixel · ${memberDuration(Math.max(0, Number(data.memberDays) || 0))} de jornada`, 95, 1410, 18, '#e9dcc8', 500);
  panel(context, 62, 1510, 956, 240, 'rgba(255,255,255,.055)');
  text(context, 'REPETIÇÃO COM CARINHO', 95, 1575, 19, '#ffd88a', 700);
  text(context, `${fmt(metrics.replays)} repetições`, 95, 1655, 46, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'As músicas que você chamou de volta durante o ano.', 95, 1710, 18, '#e9dcc8', 500);
}
function buildAlternative(data, pageIndex) {
  const metrics = calculateRetrospectiveMetrics(data); const comparison = getComparisonValues(data.comparison);
  const plan = pagePlan(data);
  const page = plan[pageIndex] || plan[0];
  const name = data.displayName ? ` para ${data.displayName}` : '';
  const prefix = `Página ${pageIndex + 1} de ${plan.length}`;
  if (page.id === 'summary') {
    const artist = data.topArtist?.name ? `Artista ou canal em destaque: ${data.topArtist.name}, ${fmt(data.topArtist.count)} reproduções.` : 'Artista ou canal em destaque não identificado.';
    const peak = data.peakMonth ? `Mês de maior escuta: ${new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(data.year, data.peakMonth.month - 1, 1))}.` : 'Mês de maior escuta ainda não identificado.';
    const ranking = (data.tracks || []).slice(0, 5).map((track, index) => `${index + 1}. ${track.title || track.videoId || 'Vídeo'}, ${fmt(track.count)} reproduções`).join('; ') || 'Ainda não há links individuais no ranking.';
    return `${prefix}, resumo de ${data.year}${name}. ${fmt(data.minutes)} minutos no ano; ${fmt(data.totalMinutes)} minutos acumulados; ${fmt(data.videoPlays)} reproduções de links individuais e ${fmt(data.distinctVideos)} vídeos diferentes. ${artist} ${peak} Faixas mais ouvidas: ${ranking}.`;
  }
  if (page.id === 'habits') {
    const periods = metrics.periods.map((period) => `${period.label}: ${period.percent}%`).join('; ');
    return `${prefix}, dias ativos e hábitos de ${data.year}${name}. ${fmt(metrics.activeDays)} dias ativos, contando dias com pelo menos 60 segundos. Maior sequência consecutiva: ${fmt(metrics.streakDays)} dias. Descoberta: ${fmt(metrics.distinctVideos)} vídeos distintos. Repetição: ${fmt(metrics.replays)} repetições no ano. Períodos do dia: ${periods}. Melhor período: ${metrics.bestPeriod?.label || 'sem dados suficientes'}.`;
  }
  if (page.id === 'radio') {
    const radio = radioSummary(data);
    const stations = radio.stations.slice(0, 5).map((station, index) => `${index + 1}. ${station.name}, ${fmt(station.minutes)} minutos`).join('; ');
    return `${prefix}, rádio de ${data.year}${name}. ${fmt(radio.minutes)} minutos de rádio no ano. Emissora favorita: ${radio.topStation?.name || 'não identificada'}. Top emissoras: ${stations}. ${radio.radioSharePercent === null ? 'Sem tempo de música para comparar.' : `O rádio foi ${radio.radioSharePercent}% do tempo total de escuta.`}`;
  }
  if (page.id === 'vip-artist') {
    const artists = artistTotals(data);
    const top = artists[0];
    return `${prefix}, artista do ano VIP de ${data.year}${name}. ${top ? `${top.name}, ${fmt(top.count)} reproduções.` : 'Artista em destaque ainda não identificado.'} ${artists.slice(1, 4).map((artist) => `${artist.name}: ${fmt(artist.count)} reproduções`).join('; ')}`;
  }
  if (page.id === 'vip-evolution') {
    const months = Array.from({ length: 12 }, (_, index) => Math.floor((Number(data.monthSeconds?.[index]) || 0) / 60));
    return `${prefix}, evolução mês a mês VIP de ${data.year}${name}. Minutos por mês: ${months.map((minutes, index) => `${new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(data.year, index, 1))} ${fmt(minutes)}`).join('; ')}.`;
  }
  if (page.id === 'vip-records') {
    return `${prefix}, seus recordes VIP de ${data.year}${name}. Maior sequência: ${fmt(metrics.streakDays)} dias. Dias ativos: ${fmt(metrics.activeDays)}. Horário de ouro: ${metrics.bestPeriod?.label || 'ainda descobrindo'}. Conquistas: ${fmt(metrics.earnedBadges.length)} de 4 selos. Repetições: ${fmt(metrics.replays)}.`;
  }
  const compareText = comparison
    ? `Comparação anual entre ${comparison.year ?? data.year} e ${comparison.previousYear ?? 'o ano anterior'}: variação de ${deltaCopy(comparison.minutesDelta, 'minutos')} e ${deltaCopy(comparison.playsDelta, 'reproduções')}.`
    : 'Histórico insuficiente: ainda não há dados de um ano anterior para comparação; valores ausentes não são mostrados como zero.';
  const badges = metrics.badges.map((badge) => `${badge.name}: ${badge.earned ? 'conquistado' : 'em busca'}, critério ${badge.criterion}`).join('; ');
  return `${prefix}, comparação anual e conquistas de ${data.year}${name}. ${compareText} Selos calculados sem persistência: ${badges}.`;
}
function updateNavigation() {
  if (retrospectiveState !== 'ready') return;
  const plan = pagePlan();
  const page = plan[currentPage] || plan[0];
  setAccessibleText(pageIndicator, 'indicator', `Página ${currentPage + 1} de ${plan.length}`);
  if (pagePrevious) pagePrevious.disabled = currentPage === 0;
  if (pageNext) pageNext.disabled = currentPage === plan.length - 1;
  setAccessibleText(canvas, 'canvas-label', `Página ${currentPage + 1} de ${plan.length}: ${page.label}. Arte vertical 9:16 da retrospectiva Ritmixel.`);
  setAccessibleText(canvasAlternative, 'alternative', buildAlternative(current, currentPage));
}
function drawStageArtwork(context, stage, data = current) {
  if (stage === 0) { drawCover(context, data); return; }
  if (stage === outroStage()) { drawOutroArtwork(context, data, .25); return; }
  const plan = pagePlan(data);
  const page = plan[stage - 1] || plan[0];
  if (page.id === 'summary') drawPageOne(context, data);
  else if (page.id === 'habits') drawPageTwo(context, data);
  else if (page.id === 'comparison') drawPageThree(context, data);
  else if (page.id === 'radio') drawPageRadio(context, data);
  else if (page.id === 'vip-artist') drawVipArtistPage(context, data, stage);
  else if (page.id === 'vip-evolution') drawVipEvolutionPage(context, data, stage);
  else if (page.id === 'vip-records') drawVipRecordsPage(context, data, stage);
  addBrand(context, stage);
}
function renderAllPages() {
  if (!canvas || !ctx) return;
  coverContext.setTransform(1, 0, 0, 1, 0, 0); coverContext.clearRect(0, 0, ART_WIDTH, ART_HEIGHT);
  drawCover(coverContext, current);
  pageContexts.forEach((pageContext, index) => {
    pageContext.setTransform(1, 0, 0, 1, 0, 0); pageContext.clearRect(0, 0, ART_WIDTH, ART_HEIGHT);
    if (index < pageCount()) drawStageArtwork(pageContext, index + 1, current);
  });
  // Fora de 'ready' as páginas ficam só nos canvases internos: a tela
  // continua no placeholder, sem estatísticas zeradas.
  if (retrospectiveState === 'ready') { drawStageOpaque(visibleStage); }
  else drawPlaceholder();
  syncDownloadButtons();
}
function drawOutroArtwork(context, data, progress) {
  backdrop(context, 2);
  const centerX = ART_WIDTH / 2, centerY = 760, phase = progress * Math.PI * 2;
  const pulse = 1 + Math.sin(phase) * .025;
  context.save();
  [250, 335, 420].forEach((radius, index) => {
    const direction = index % 2 ? -1 : 1;
    const start = phase * direction * .16 + index * .55;
    context.beginPath(); context.arc(centerX, centerY, radius, start, start + Math.PI * 1.55);
    context.strokeStyle = index === 1 ? 'rgba(255,131,228,.32)' : 'rgba(255,255,255,.12)';
    context.lineWidth = index === 1 ? 5 : 3; context.lineCap = 'round'; context.stroke();
  });
  context.translate(centerX, centerY); context.scale(pulse, pulse);
  context.fillStyle = 'rgba(255,255,255,.96)'; roundedRect(context, -145, -145, 290, 290, 68); context.fill();
  if (brandLogo.complete && brandLogo.naturalWidth) context.drawImage(brandLogo, -122, -122, 244, 244);
  else text(context, 'R', 0, 64, 160, '#8b11d4', 700, 'center', '"Space Grotesk", sans-serif');
  context.restore();
  text(context, 'ATÉ A PRÓXIMA', centerX, 1190, 58, '#fffaff', 700, 'center', '"Space Grotesk", sans-serif');
  text(context, 'Que venham novos momentos musicais.', centerX, 1250, 23, '#d0c4dc', 500, 'center');
  const bars = [24, 42, 30, 58, 35, 48, 25, 52, 32, 44, 26];
  bars.forEach((height, index) => {
    const strength = .5 + .5 * Math.abs(Math.sin(phase + index * .7));
    context.save(); context.globalAlpha = .55 + strength * .45; context.fillStyle = index % 3 ? '#a58aff' : '#ff83e4';
    roundedRect(context, centerX - 132 + index * 26, 1400 - height * strength / 2, 9, height * strength, 5); context.fill(); context.restore();
  });
  text(context, `RITMIXEL · ${data.year}`, centerX, 1535, 19, '#a99dbb', 600, 'center', '"Space Grotesk", sans-serif');
}
function showPage(index, manual = true) {
  const nextPage = Math.max(0, Math.min(pageCount() - 1, index));
  currentPage = nextPage;
  if (manual) { userNavigated = true; previewPaused = true; cancelPreviewAnimation(); syncPauseToggle(); }
  if (retrospectiveState !== 'ready') { drawPlaceholder(); return; }
  drawStageOpaque(currentPage + 1);
}
function showCover() {
  if (retrospectiveState !== 'ready') { drawPlaceholder(); return; }
  drawStageOpaque(0);
}
function stageCanvas(stage) {
  if (stage === 0) return coverCanvas;
  if (stage === outroStage()) return outroCanvas;
  return pageCanvases[stage - 1];
}
function smootherStep(value) {
  const clamped = Math.min(1, Math.max(0, value));
  return clamped * clamped * clamped * (clamped * (clamped * 6 - 15) + 10);
}
function drawSoftTransition(context, fromCanvas, toCanvas, progress, width, height, { smooth = false } = {}) {
  const clamped = Math.min(1, Math.max(0, progress));
  const eased = smooth ? smootherStep(clamped) : easeInOut(clamped);
  context.setTransform(1, 0, 0, 1, 0, 0); context.clearRect(0, 0, width, height);
  const drawZoomed = (source, alpha, scale, offsetY = 0) => {
    const drawWidth = width * scale, drawHeight = height * scale;
    context.globalAlpha = alpha;
    context.drawImage(source, (width - drawWidth) / 2, (height - drawHeight) / 2 + offsetY, drawWidth, drawHeight);
  };
  context.save();
  if (smooth) {
    // Vídeo: o estágio que sai fica opaco por baixo e o que entra faz
    // crossfade por cima (sem o mergulho escuro de dois fades ao mesmo
    // tempo), com leve escala e deslize vertical combinados.
    const drift = height * .004;
    drawZoomed(fromCanvas, 1, 1 + eased * .018, -drift * eased);
    drawZoomed(toCanvas, eased, 1.018 - eased * .018, drift * (1 - eased));
  } else {
    drawZoomed(fromCanvas, 1 - eased, 1 + eased * .012);
    drawZoomed(toCanvas, eased, 1.012 - eased * .012);
  }
  context.restore();
}
function setPreviewStageLabel(stage) {
  if (stage === 0) {
    setAccessibleText(pageIndicator, 'indicator', `Abertura · ${current.year}`);
    setAccessibleText(canvas, 'canvas-label', `Capa de abertura da Retrospectiva ${current.year}, com a logo Ritmixel centralizada. Arte vertical 9:16.`);
    setAccessibleText(canvasAlternative, 'alternative', `Capa de abertura da Retrospectiva ${current.year}, logo Ritmixel centralizada e título “Retrospectiva ${current.year}”.`);
    if (pagePrevious) pagePrevious.disabled = true;
    if (pageNext) pageNext.disabled = false;
  } else if (stage === outroStage()) {
    setAccessibleText(pageIndicator, 'indicator', `Encerramento · ${current.year}`);
    setAccessibleText(canvas, 'canvas-label', `Encerramento animado da Retrospectiva ${current.year}, com a logo Ritmixel e ondas sonoras. Arte vertical 9:16.`);
    setAccessibleText(canvasAlternative, 'alternative', `Encerramento da Retrospectiva ${current.year}: Até a próxima. Que venham novos momentos musicais.`);
    if (pagePrevious) pagePrevious.disabled = false;
    if (pageNext) pageNext.disabled = true;
  } else {
    currentPage = stage - 1;
    updateNavigation();
  }
}
export function setRetrospectiveVip(vip) {
  const next = vip === true;
  if (current.vip === next) { syncDownloadButtons(); return; }
  current = { ...current, vip: next };
  if (currentPage > pageCount() - 1) currentPage = pageCount() - 1;
  if (visibleStage > outroStage()) visibleStage = outroStage();
  renderAllPages();
}
export function drawRetrospective(data = {}) {
  const previousYear = Number(current.year);
  if (Object.prototype.hasOwnProperty.call(data, 'year') && Number(data.year) !== previousYear) {
    if (!Object.prototype.hasOwnProperty.call(data, 'dailyListening')) current.dailyListening = [];
    if (!Object.prototype.hasOwnProperty.call(data, 'periodSeconds')) current.periodSeconds = {};
    if (!Object.prototype.hasOwnProperty.call(data, 'comparison')) current.comparison = null;
    if (!Object.prototype.hasOwnProperty.call(data, 'radio')) current.radio = null;
  }
  current = { ...current, ...data };
  if (Object.prototype.hasOwnProperty.call(data, 'comparison') && data.comparison === null) current.comparison = null;
  if (!Array.isArray(current.dailyListening)) current.dailyListening = [];
  if (!current.periodSeconds || typeof current.periodSeconds !== 'object') current.periodSeconds = {};
  // Só vira 'ready' com dados reais; dados zerados caem no placeholder
  // 'empty'. O app.js pode forçar outro estado depois desta chamada com
  // setRetrospectiveState(), que sempre vence esta inferência.
  if (visibleStage > outroStage()) visibleStage = outroStage();
  if (currentPage > pageCount() - 1) currentPage = pageCount() - 1;
  retrospectiveState = hasRealRetrospectiveData(current) ? 'ready' : 'empty';
  if (retrospectiveState !== 'ready' && gifGenerating) gifCancelRequested = true;
  if (retrospectiveState !== 'ready' && videoGenerating) videoCancelRequested = true;
  if (retrospectiveState !== 'ready' && artworkGenerating) artworkCancelRequested = true;
  if (retrospectiveState === 'ready') retrospectiveStateMessage = '';
  renderAllPages();
  syncDownloadButtons();
  syncPauseToggle();
  if (retrospectiveState === 'ready' && !previewPaused && !userNavigated
    && retrospectiveModal && !retrospectiveModal.hidden) playPreviewAnimation(visibleStage);
}
function cancelPreviewAnimation() {
  previewSequenceToken += 1;
  if (previewFrameId) cancelAnimationFrame(previewFrameId);
  previewFrameId = 0;
}
function playPreviewAnimation(fromStage = visibleStage) {
  if (!canvas || retrospectiveState !== 'ready' || retrospectiveModal?.hidden
    || reducedMotionQuery.matches || userNavigated || previewPaused) {
    if (retrospectiveState === 'ready') drawStageOpaque(visibleStage);
    syncPauseToggle();
    return;
  }
  cancelPreviewAnimation();
  const token = previewSequenceToken;
  const stageDuration = PREVIEW_HOLD_MS + PREVIEW_TRANSITION_MS;
  const cycleDuration = stageDuration * stageCount();
  const startStage = Math.max(0, Math.min(stageCount() - 1, fromStage));
  const start = performance.now() - startStage * stageDuration;
  let lastStaticStage = -1;
  const animate = (now) => {
    if (token !== previewSequenceToken || retrospectiveModal?.hidden || userNavigated || previewPaused
      || retrospectiveState !== 'ready') { previewFrameId = 0; return; }
    const elapsed = (now - start) % cycleDuration;
    const stage = Math.floor(elapsed / stageDuration);
    const localTime = elapsed % stageDuration;
    const nextStage = (stage + 1) % stageCount();
    if (localTime < PREVIEW_HOLD_MS) {
      // Página parada: opaca e completa, sem fade de entrada dela mesma.
      visibleStage = stage;
      setPreviewStageLabel(stage);
      if (stage === 0 || stage === outroStage()) {
        // Abertura e encerramento animados durante a parada.
        if (stage === 0) drawCover(coverContext, current, localTime / PREVIEW_HOLD_MS);
        else drawOutroArtwork(outroContext, current, localTime / PREVIEW_HOLD_MS);
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
        ctx.drawImage(stageCanvas(stage), 0, 0, canvas.width, canvas.height);
        lastStaticStage = -1;
      } else if (lastStaticStage !== stage) {
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(stageCanvas(stage), 0, 0, canvas.width, canvas.height);
        lastStaticStage = stage;
      }
    } else {
      // Crossfade curto (máx. 400 ms); a partir da metade, o estágio
      // visível já é o próximo (pausar/exportar usam esse estágio).
      const progress = (localTime - PREVIEW_HOLD_MS) / PREVIEW_TRANSITION_MS;
      visibleStage = progress < .5 ? stage : nextStage;
      setPreviewStageLabel(visibleStage);
      if (nextStage === 0) drawCover(coverContext, current, 0);
      if (nextStage === outroStage()) drawOutroArtwork(outroContext, current, 0);
      drawSoftTransition(ctx, stageCanvas(stage), stageCanvas(nextStage), progress, canvas.width, canvas.height);
      lastStaticStage = -1;
    }
    previewFrameId = requestAnimationFrame(animate);
  };
  previewFrameId = requestAnimationFrame(animate);
}
pagePrevious?.addEventListener('click', () => showPage(currentPage - 1));
pageNext?.addEventListener('click', () => showPage(currentPage + 1));
pageIndicator?.addEventListener('click', () => togglePreviewPaused());
pageIndicator?.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  togglePreviewPaused();
});
reducedMotionQuery.addEventListener?.('change', () => {
  if (reducedMotionQuery.matches) { cancelPreviewAnimation(); if (retrospectiveState === 'ready') drawStageOpaque(visibleStage); }
  syncPauseToggle();
});
if (retrospectiveModal) {
  modalObserver = new MutationObserver(() => {
    if (retrospectiveModal.hidden) {
      cancelPreviewAnimation(); userNavigated = false; previewPaused = false;
      if (retrospectiveState === 'ready') drawStageOpaque(visibleStage); else drawPlaceholder();
      syncPauseToggle();
    } else if (retrospectiveState === 'ready') {
      userNavigated = false; previewPaused = false; visibleStage = 0; currentPage = 0;
      drawStageOpaque(0); syncPauseToggle(); playPreviewAnimation(0);
    } else { drawPlaceholder(); syncPauseToggle(); }
  });
  modalObserver.observe(retrospectiveModal, { attributes: true, attributeFilter: ['hidden'] });
}
function easeInOut(value) { return value < .5 ? 2 * value * value : 1 - ((-2 * value + 2) ** 2) / 2; }
function drawGifFrame(frameContext, frameCanvas, index, spec = exportSpec()) {
  const stage = Math.floor(index / spec.gifStageFrames);
  const localFrame = index % spec.gifStageFrames;
  const nextStage = (stage + 1) % stageCount();
  // Abertura e encerramento animam durante a parada (20 fps); páginas
  // ficam paradas e só a transição se move.
  if (stage === 0) drawCover(coverContext, current, localFrame / spec.gifHoldFrames);
  else if (stage === outroStage()) drawOutroArtwork(outroContext, current, localFrame / spec.gifHoldFrames);
  if (nextStage === 0) drawCover(coverContext, current, 0);
  else if (nextStage === outroStage()) drawOutroArtwork(outroContext, current, 0);
  const fromCanvas = stageCanvas(stage);
  const nextCanvas = stageCanvas(nextStage);
  if (localFrame < spec.gifHoldFrames) frameContext.drawImage(fromCanvas, 0, 0, spec.gifWidth, spec.gifHeight);
  else drawSoftTransition(frameContext, fromCanvas, nextCanvas, (localFrame - spec.gifHoldFrames + 1) / spec.gifTransitionFrames, spec.gifWidth, spec.gifHeight);
}

async function downloadAnimatedGif() {
  if (!canvas || !gifDownload || retrospectiveState !== 'ready' || gifGenerating || videoGenerating || artworkGenerating) return;
  gifGenerating = true;
  gifCancelRequested = false;
  const spec = exportSpec();
  const originalLabel = gifDownload.textContent;
  // Durante a geração o próprio botão vira o cancelamento.
  gifDownload.textContent = 'Cancelar GIF';
  gifDownload.disabled = false;
  syncDownloadButtons();
  if (gifStatus) gifStatus.textContent = `Preparando o GIF${spec.vip ? ' em alta qualidade' : ''} com capa, ${pageCount()} páginas e encerramento… 0/${gifFrameCount(spec)} quadros a ${spec.gifFps} fps`;
  try {
    await logoReady;
    if (gifCancelRequested) throw new Error('gif-cancelled');
    renderAllPages();
    const frameCanvas = document.createElement('canvas'); frameCanvas.width = spec.gifWidth; frameCanvas.height = spec.gifHeight;
    const frameContext = frameCanvas.getContext('2d', { willReadFrequently: true });
    const encoder = GIFEncoder({ initialCapacity: 1024 * 1024 }); let palette;
    // Página parada repete o mesmo quadro 26 vezes: reaproveita o quadro
    // indexado em vez de quantizar de novo a cada repetição.
    const staticIndexed = new Map();
    for (let index = 0; index < gifFrameCount(spec); index += 1) {
      if (gifCancelRequested) throw new Error('gif-cancelled');
      const stage = Math.floor(index / spec.gifStageFrames);
      const localFrame = index % spec.gifStageFrames;
      const staticKey = localFrame < spec.gifHoldFrames && stage !== 0 && stage !== outroStage()
        ? `stage-${stage}` : '';
      let indexed = staticKey ? staticIndexed.get(staticKey) : null;
      if (!indexed) {
        drawGifFrame(frameContext, frameCanvas, index, spec);
        const frame = frameContext.getImageData(0, 0, spec.gifWidth, spec.gifHeight);
        if (!palette) palette = quantize(frame.data, 256, { format: 'rgb565' });
        indexed = applyPalette(frame.data, palette, 'rgb565');
        if (staticKey) staticIndexed.set(staticKey, indexed);
      }
      encoder.writeFrame(indexed, spec.gifWidth, spec.gifHeight, { ...(index === 0 ? { palette, repeat: 0 } : {}), delay: spec.gifFrameDelayMs });
      if (gifStatus && (index === 0 || (index + 1) % 5 === 0)) {
        gifStatus.textContent = stage === 0
          ? `Codificando GIF · abertura animada · quadro ${index + 1}/${gifFrameCount(spec)}`
          : stage === outroStage()
            ? `Codificando GIF · encerramento animado · quadro ${index + 1}/${gifFrameCount(spec)}`
            : `Codificando GIF · página ${stage} de ${pageCount()} · quadro ${index + 1}/${gifFrameCount(spec)}`;
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    if (gifCancelRequested) throw new Error('gif-cancelled');
    encoder.finish(); const blob = new Blob([encoder.bytes()], { type: 'image/gif' });
    const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = `ritmixel-retrospectiva-${current.year}${spec.vip ? '-alta-qualidade' : ''}.gif`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    if (gifStatus) gifStatus.textContent = `GIF${spec.vip ? ' em alta qualidade' : ''} com capa, ${pageCount()} páginas e encerramento salvo · ${spec.gifWidth} × ${spec.gifHeight} · ${spec.gifFps} fps · em repetição · ${gifFrameCount(spec)} quadros · ${(blob.size / (1024 * 1024)).toFixed(1)} MB.`;
  } catch (error) {
    if (error?.message === 'gif-cancelled') {
      if (gifStatus) gifStatus.textContent = 'Geração do GIF cancelada.';
    } else {
      console.error('Não foi possível gerar o GIF da retrospectiva.', error);
      if (gifStatus) gifStatus.textContent = 'Não foi possível gerar o GIF. Tente novamente.';
    }
  } finally {
    gifGenerating = false;
    gifCancelRequested = false;
    gifDownload.textContent = originalLabel;
    syncDownloadButtons();
    syncPauseToggle();
    if (retrospectiveState === 'ready') drawStageOpaque(visibleStage);
    else drawPlaceholder();
  }
}
// --- Vídeo da retrospectiva (MP4 para todo mundo) ---
// Gera no navegador a partir do mesmo desenho em canvas: capa, páginas
// (incluindo rádio laranja e extras VIP de quem é VIP) e encerramento,
// com a mesma transição suave da prévia. Sem áudio.
function deviceCanRenderHighResVideo() {
  const memory = Number(navigator.deviceMemory) || 0;
  const cores = Number(navigator.hardwareConcurrency) || 0;
  if (memory && memory <= 2) return false;
  if (cores && cores <= 2) return false;
  return true;
}

// Desenha um estágio num canvas do tamanho do vídeo. Em 1x reaproveita os
// canvases já renderizados; em 2x (VIP) redesenha a arte ampliada por
// escala, nítida, igual ao PNG em alta qualidade.
function renderVideoStage(targetCanvas, stage, scale, artworkProgress = .25) {
  const context = targetCanvas.getContext('2d');
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = 1;
  context.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
  if (scale === 1 && stage !== 0 && stage !== outroStage()) {
    context.drawImage(stageCanvas(stage), 0, 0, targetCanvas.width, targetCanvas.height);
    return;
  }
  context.save();
  context.scale(scale, scale);
  if (stage === 0) drawCover(context, current, artworkProgress);
  else if (stage === outroStage()) drawOutroArtwork(context, current, artworkProgress);
  else drawStageArtwork(context, stage, current);
  context.restore();
}

// Mede a cadência real de quadros desenhando na resolução do vídeo
// (transição suave + redesenho da arte animada, os dois custos da
// geração). É essa medida, e não a promessa do captureStream, que
// escolhe o degrau de fps: tela de 60 Hz entrega 60, tela de 90/120 Hz
// entrega 90/120 se o desenho acompanhar, aparelho fraco cai para
// 60/30. Sem isso, pedir 120 fps numa tela de 60 Hz só duplicaria
// quadros e o arquivo continuaria a 60 fps com nome de 120.
async function measureVideoFrameRate(spec) {
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = spec.width;
  frameCanvas.height = spec.height;
  const frameContext = frameCanvas.getContext('2d');
  const fromCanvas = document.createElement('canvas');
  fromCanvas.width = spec.width;
  fromCanvas.height = spec.height;
  const toCanvas = document.createElement('canvas');
  toCanvas.width = spec.width;
  toCanvas.height = spec.height;
  if (!frameContext) return 30;
  renderVideoStage(fromCanvas, 0, spec.scale, .25);
  renderVideoStage(toCanvas, Math.min(1, stageCount() - 1), spec.scale, 0);
  const probeMs = 650;
  const warmupMs = 120;
  return new Promise((resolve, reject) => {
    let frames = 0;
    let firstCountedAt = 0;
    let lastAt = 0;
    let settled = false;
    const startedAt = performance.now();
    const finish = () => {
      if (settled) return;
      settled = true;
      const countedMs = lastAt - firstCountedAt;
      resolve(frames > 1 && countedMs > 0 ? (frames - 1) / (countedMs / 1000) : 30);
    };
    // Aba oculta congela o requestAnimationFrame: sem medida confiável,
    // assume o degrau seguro em vez de travar a geração.
    const guard = setTimeout(finish, probeMs + 1200);
    const tick = (now) => {
      if (settled) return;
      if (videoCancelRequested) {
        settled = true;
        clearTimeout(guard);
        reject(new Error('video-cancelled'));
        return;
      }
      const elapsed = now - startedAt;
      if (frames % 2 === 0) {
        renderVideoStage(fromCanvas, 0, spec.scale, (elapsed % 2000) / 2000);
        frameContext.setTransform(1, 0, 0, 1, 0, 0);
        frameContext.globalAlpha = 1;
        frameContext.drawImage(fromCanvas, 0, 0);
      } else {
        drawSoftTransition(frameContext, fromCanvas, toCanvas,
          (elapsed % RETROSPECTIVE_VIDEO_TRANSITION_MS) / RETROSPECTIVE_VIDEO_TRANSITION_MS,
          spec.width, spec.height, { smooth: true });
      }
      if (elapsed >= warmupMs) {
        if (!firstCountedAt) firstCountedAt = now;
        frames += 1;
        lastAt = now;
      }
      if (elapsed >= probeMs) { clearTimeout(guard); finish(); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function recordRetrospectiveVideo(spec, format, onProgress, { force120 = false } = {}) {
  const stages = stageCount();
  const totalMs = retrospectiveVideoDurationMs(stages);
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = spec.width;
  frameCanvas.height = spec.height;
  const frameContext = frameCanvas.getContext('2d');
  if (!frameContext) throw new Error('video-canvas-unsupported');
  const fromCanvas = document.createElement('canvas');
  fromCanvas.width = spec.width;
  fromCanvas.height = spec.height;
  const toCanvas = document.createElement('canvas');
  toCanvas.width = spec.width;
  toCanvas.height = spec.height;

  // Quadros manuais quando o navegador oferece requestFrame: cada
  // desenho vira um quadro com o carimbo do momento, então os fps do
  // arquivo são os fps realmente desenhados. Sem requestFrame (Safari),
  // o captureStream amostra na taxa pedida.
  const stream = frameCanvas.captureStream(0);
  const track = stream.getVideoTracks?.()[0];
  const manualFrames = typeof track?.requestFrame === 'function';
  const captureStream = manualFrames ? stream : frameCanvas.captureStream(spec.fps);
  if (!manualFrames) stream.getTracks().forEach((item) => item.stop());
  let recorder;
  try {
    recorder = new MediaRecorder(captureStream, {
      mimeType: format.mimeType,
      videoBitsPerSecond: spec.videoBitsPerSecond,
    });
  } catch {
    // Alguns navegadores anunciam o formato mas recusam o bitrate/codec.
    recorder = new MediaRecorder(captureStream, { mimeType: format.mimeType });
  }
  const chunks = [];
  recorder.addEventListener('dataavailable', (event) => {
    if (event.data?.size) chunks.push(event.data);
  });
  const stopped = new Promise((resolve, reject) => {
    recorder.addEventListener('stop', resolve, { once: true });
    recorder.addEventListener('error', (event) => reject(event.error || new Error('video-recorder-error')), { once: true });
  });

  renderVideoStage(fromCanvas, 0, spec.scale);
  frameContext.drawImage(fromCanvas, 0, 0);
  recorder.start(250);

  const stageMs = RETROSPECTIVE_VIDEO_HOLD_MS + RETROSPECTIVE_VIDEO_TRANSITION_MS;
  const minFrameIntervalMs = 1000 / spec.fps * .9;
  let renderedStage = 0;
  let renderedNextStage = -1;
  let submittedFrames = 0;
  let firstFrameAt = 0;
  let lastFrameAt = 0;
  let stayedVisible = document.visibilityState === 'visible';
  const startedAt = performance.now();
  try {
    await new Promise((resolve, reject) => {
      let timerId = 0;
      const schedule = () => {
        if (!force120) { requestAnimationFrame(tick); return; }
        // Relógio próprio para o botão VIP: desenha/envia quadros na
        // cadência pedida mesmo em tela de 60 Hz, sem depender só do
        // refresh. Se o desenho atrasar, o próximo prazo já nasce vencido
        // e a cadência medida denuncia — nada de rajada de duplicados.
        const nextFrameAt = startedAt + submittedFrames * (1000 / spec.fps);
        timerId = setTimeout(() => tick(performance.now()),
          Math.max(0, nextFrameAt - performance.now()));
      };
      const tick = (now) => {
        if (videoCancelRequested) { clearTimeout(timerId); reject(new Error('video-cancelled')); return; }
        if (document.visibilityState !== 'visible') {
          stayedVisible = false;
          // Aba oculta estrangula timers e desenho: a tentativa forçada
          // de 120 fps cai para o degrau abaixo em vez de fingir entrega.
          if (force120 && spec.fps === 120) { reject(new Error('video-too-slow')); return; }
        }
        const elapsed = Math.min(now - startedAt, totalMs);
        // Limita o envio ao degrau escolhido: tela de 120 Hz com degrau
        // de 60 não desenha o dobro à toa nem estoura o codificador.
        const due = !lastFrameAt || now - lastFrameAt >= minFrameIntervalMs || elapsed >= totalMs;
        if (due) {
          const stage = Math.min(stages - 1, Math.floor(elapsed / stageMs));
          const localMs = elapsed - stage * stageMs;
          const inTransition = stage < stages - 1 && localMs >= RETROSPECTIVE_VIDEO_HOLD_MS;
          if (stage !== renderedStage) {
            renderVideoStage(fromCanvas, stage, spec.scale);
            renderedStage = stage;
            renderedNextStage = -1;
          }
          if (inTransition) {
            const nextStage = stage + 1;
            if (nextStage !== renderedNextStage) {
              renderVideoStage(toCanvas, nextStage, spec.scale, 0);
              renderedNextStage = nextStage;
            }
            const progress = (localMs - RETROSPECTIVE_VIDEO_HOLD_MS) / RETROSPECTIVE_VIDEO_TRANSITION_MS;
            drawSoftTransition(frameContext, fromCanvas, toCanvas, progress, spec.width, spec.height, { smooth: true });
          } else if (stage === 0 || stage === outroStage()) {
            // Abertura e encerramento animados: redesenha ao longo da parada.
            renderVideoStage(fromCanvas, stage, spec.scale, localMs / RETROSPECTIVE_VIDEO_HOLD_MS);
            frameContext.setTransform(1, 0, 0, 1, 0, 0);
            frameContext.globalAlpha = 1;
            frameContext.drawImage(fromCanvas, 0, 0);
          } else {
            frameContext.setTransform(1, 0, 0, 1, 0, 0);
            frameContext.globalAlpha = 1;
            frameContext.clearRect(0, 0, spec.width, spec.height);
            frameContext.drawImage(fromCanvas, 0, 0);
          }
          if (manualFrames) track.requestFrame();
          if (!firstFrameAt) firstFrameAt = now;
          lastFrameAt = now;
          submittedFrames += 1;
          // Se mesmo com a sondagem a cadência real desabar (calor,
          // codificador saturado), aborta cedo e quem chamou tenta o
          // degrau abaixo, em vez de entregar vídeo picotado.
          const minimumCadence = force120 && spec.fps === 120 ? .85 : .7;
          if (stayedVisible && spec.fps > 30 && elapsed >= 2000
            && submittedFrames / (elapsed / 1000) < spec.fps * minimumCadence) {
            reject(new Error('video-too-slow'));
            return;
          }
          onProgress(elapsed / totalMs, stage);
        }
        if (elapsed >= totalMs) { resolve(); return; }
        schedule();
      };
      schedule();
    });
  } finally {
    if (recorder.state !== 'inactive') recorder.stop();
    captureStream.getTracks().forEach((item) => item.stop());
  }
  await stopped;
  if (videoCancelRequested) throw new Error('video-cancelled');
  const blob = new Blob(chunks, { type: format.mimeType.split(';')[0] });
  if (!blob.size) throw new Error('video-empty');
  const measuredFps = submittedFrames > 1 && lastFrameAt > firstFrameAt
    ? Math.min(spec.fps, Math.round((submittedFrames - 1) / ((lastFrameAt - firstFrameAt) / 1000)))
    : spec.fps;
  return { blob, measuredFps };
}

async function downloadRetrospectiveVideo({ force120 = false } = {}) {
  const activeButton = force120 ? video120Download : videoDownload;
  if (!canvas || !activeButton || retrospectiveState !== 'ready' || videoGenerating || gifGenerating || artworkGenerating) return;
  if (force120 && (current?.vip !== true || video120Support !== 'supported')) return;
  if (!videoFormat) {
    if (gifStatus) gifStatus.textContent = 'Este navegador não consegue gerar vídeo da retrospectiva. O PNG e o GIF continuam disponíveis.';
    return;
  }
  videoGenerating = true;
  videoGeneratingMode = force120 ? '120' : 'standard';
  videoCancelRequested = false;
  const vip = current?.vip === true;
  const year = current.year;
  const pages = pageCount();
  const stages = stageCount();
  const forcedFps = forcedRetrospectiveVideoFps(vip, force120);
  // Botão VIP tenta 2160×3840 a 120 fps de verdade, sem a sondagem nem o
  // palpite de memória rebaixarem antes da primeira tentativa.
  let highResSupported = force120 ? true : vip && deviceCanRenderHighResVideo();
  let spec = retrospectiveVideoSpec(vip, { highResSupported, fps: forcedFps ?? undefined });
  let fellBackResolution = vip && !spec.highQuality;
  let measuredFps = spec.fps;
  let fpsReduced = false;
  activeButton.disabled = false;
  syncDownloadButtons();
  const setProgress = (ratio, stage) => {
    const percent = Math.min(100, Math.floor(ratio * 100));
    const cancelLabel = `Cancelar vídeo · ${percent}%`;
    if (force120 && video120Label) video120Label.textContent = cancelLabel;
    else activeButton.textContent = cancelLabel;
    if (gifStatus) {
      const where = stage === 0 ? 'capa de abertura'
        : stage === outroStage() ? 'encerramento animado'
          : `página ${stage} de ${pages}`;
      const estimatedMb = (retrospectiveVideoEstimatedBytes(spec, stages) / (1024 * 1024)).toFixed(1);
      gifStatus.textContent = `Gerando vídeo ${videoFormat.label}${spec.highQuality ? ' em alta qualidade' : ''}${force120 ? ' VIP' : ''} sem áudio · ${force120 && spec.fps === 120 ? 'tentando ' : ''}${spec.fps} fps · ${where} · ${percent}% · tamanho estimado ~${estimatedMb} MB`;
    }
  };
  try {
    await logoReady;
    if (videoCancelRequested) throw new Error('video-cancelled');
    renderAllPages();
    if (force120) {
      if (gifStatus) gifStatus.textContent = 'Tentando salvar em 120 fps em 2160 × 3840…';
    } else {
      if (gifStatus) gifStatus.textContent = 'Medindo o aparelho para escolher os frames do vídeo…';
      const cadence = await measureVideoFrameRate(spec);
      spec = retrospectiveVideoSpec(vip, { highResSupported, fps: pickRetrospectiveVideoFps(cadence) });
    }
    setProgress(0, 0);
    let blob;
    // Cadeia de queda: menos fps primeiro, depois resolução VIP. Cada
    // tentativa recomeça do zero, então o vídeo nunca sai acelerado,
    // lento ou picotado por causa da troca de degrau.
    for (let attempt = 0; attempt < 8 && !blob; attempt += 1) {
      try {
        ({ blob, measuredFps } = await recordRetrospectiveVideo(spec, videoFormat, setProgress, { force120 }));
        if (force120 && spec.fps === 120 && !retrospectiveVideo120Delivered(spec, measuredFps)) {
          // Terminou, mas a cadência real não foi 120: descarta e cai
          // para 90 fps em vez de entregar picotado com nome de 120.
          blob = null;
          throw new Error('video-too-slow');
        }
      } catch (error) {
        if (error?.message === 'video-cancelled') throw error;
        const lowerFps = nextRetrospectiveVideoFps(spec.fps);
        if (lowerFps) {
          spec = retrospectiveVideoSpec(vip, { highResSupported, fps: lowerFps });
          fpsReduced = true;
          if (gifStatus) gifStatus.textContent = force120
            ? `Este aparelho não sustentou 120 fps; gerando a ${spec.fps} fps e avisando o resultado real…`
            : `Este aparelho não sustentou os frames pedidos; gerando a ${spec.fps} fps…`;
          setProgress(0, 0);
          continue;
        }
        if (spec.highQuality) {
          highResSupported = false;
          fellBackResolution = true;
          spec = retrospectiveVideoSpec(vip, { highResSupported, fps: 60 });
          if (gifStatus) gifStatus.textContent = 'Este aparelho não aguentou o vídeo em 2160 × 3840; gerando em 1080 × 1920…';
          setProgress(0, 0);
          continue;
        }
        throw error;
      }
    }
    if (!blob) throw new Error('video-empty');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const delivered120 = force120 && retrospectiveVideo120Delivered(spec, measuredFps);
    link.download = retrospectiveVideoFileName(
      year, videoFormat.extension, spec.highQuality, delivered120 ? measuredFps : 0);
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    if (gifStatus) {
      const webmNote = videoFormat.extension === 'webm'
        ? ' Neste aparelho o navegador só gera WebM, então o arquivo saiu em WebM.'
        : '';
      const fallbackNote = fellBackResolution
        ? ' Saiu em 1080 × 1920 porque este aparelho não aguentou a alta qualidade.'
        : '';
      if (force120 && (fpsReduced || fellBackResolution)) markVideo120SessionOff();
      const fpsNote = delivered120
        ? ' O botão VIP de 120 fps foi entregue na cadência medida acima.'
        : force120
          ? ` Você pediu 120 fps, mas este aparelho entregou ${measuredFps} fps; o nome do arquivo não anuncia 120 fps.`
          : fpsReduced
            ? ' Os frames foram ajustados ao que o aparelho sustentou, sem acelerar o vídeo.'
            : '';
      gifStatus.textContent = `Vídeo ${videoFormat.label}${spec.highQuality ? ' em alta qualidade' : ''} salvo · ${spec.width} × ${spec.height} · ${measuredFps} fps · capa, ${pages} páginas e encerramento · sem áudio · ${(blob.size / (1024 * 1024)).toFixed(1)} MB.${webmNote}${fallbackNote}${fpsNote}`;
    }
  } catch (error) {
    if (force120 && error?.message !== 'video-cancelled') markVideo120SessionOff();
    if (error?.message === 'video-cancelled') {
      if (gifStatus) gifStatus.textContent = 'Geração do vídeo cancelada.';
    } else {
      console.error('Não foi possível gerar o vídeo da retrospectiva.', error);
      if (gifStatus) gifStatus.textContent = 'Não foi possível gerar o vídeo neste aparelho. Tente de novo ou use o PNG/GIF.';
    }
  } finally {
    videoGenerating = false;
    videoGeneratingMode = '';
    videoCancelRequested = false;
    syncDownloadButtons();
    syncPauseToggle();
    if (retrospectiveState === 'ready') drawStageOpaque(visibleStage);
    else drawPlaceholder();
  }
}
// --- Animação só da arte inicial/final (modo PNG) ---
// Mesma resolução do PNG (VIP em alta qualidade), em ciclo de 2 s:
// WebP animado onde o canvas codifica WebP, APNG (PNG animado) no
// Safari. Os quadros são os mesmos desenhos da prévia/GIF/MP4.
function canvasToBlob(canvasElement, type, quality) {
  return new Promise((resolve) => canvasElement.toBlob(resolve, type, quality));
}

async function downloadArtworkAnimation(kind) {
  const button = kind === 'encerramento' ? outroAnimationDownload : coverAnimationDownload;
  if (!canvas || !button || retrospectiveState !== 'ready'
    || artworkGenerating || gifGenerating || videoGenerating) return;
  artworkGenerating = kind;
  artworkCancelRequested = false;
  const vip = current?.vip === true;
  const year = current.year;
  const spec = retrospectiveArtworkAnimationSpec(vip, artworkAnimationFormat);
  const label = kind === 'encerramento' ? 'do encerramento' : 'da abertura';
  button.disabled = false;
  syncDownloadButtons();
  const setProgress = (done) => {
    const percent = Math.min(100, Math.floor(done / spec.frames * 100));
    button.textContent = `Cancelar animação · ${percent}%`;
    if (gifStatus) {
      gifStatus.textContent = `Gerando animação ${label} em ${spec.label}${spec.vip ? ' em alta qualidade' : ''} · ${spec.width} × ${spec.height} · ${spec.fps} fps · quadro ${done}/${spec.frames}`;
    }
  };
  setProgress(0);
  try {
    await logoReady;
    if (artworkCancelRequested) throw new Error('artwork-cancelled');
    renderAllPages();
    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = spec.width;
    frameCanvas.height = spec.height;
    const frameContext = frameCanvas.getContext('2d');
    if (!frameContext) throw new Error('artwork-canvas-unsupported');
    const mimeType = spec.format === 'apng' ? 'image/png' : 'image/webp';
    const frames = [];
    for (let index = 0; index < spec.frames; index += 1) {
      if (artworkCancelRequested) throw new Error('artwork-cancelled');
      frameContext.setTransform(1, 0, 0, 1, 0, 0);
      frameContext.globalAlpha = 1;
      frameContext.clearRect(0, 0, spec.width, spec.height);
      frameContext.save();
      frameContext.scale(spec.scale, spec.scale);
      if (kind === 'encerramento') drawOutroArtwork(frameContext, current, index / spec.frames);
      else drawCover(frameContext, current, index / spec.frames);
      frameContext.restore();
      const blob = await canvasToBlob(frameCanvas, mimeType, spec.quality);
      if (!blob || blob.type !== mimeType) throw new Error('artwork-format-unsupported');
      frames.push(new Uint8Array(await blob.arrayBuffer()));
      setProgress(index + 1);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    if (artworkCancelRequested) throw new Error('artwork-cancelled');
    const bytes = spec.format === 'apng'
      ? buildApng(frames, spec.width, spec.height, spec.frameDelayMs)
      : buildAnimatedWebP(frames, spec.width, spec.height, spec.frameDelayMs);
    const blob = new Blob([bytes], { type: spec.format === 'apng' ? 'image/png' : 'image/webp' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = retrospectiveArtworkAnimationFileName(year, kind, spec.vip, spec.extension);
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    if (gifStatus) {
      gifStatus.textContent = `Animação da ${label} salva em ${spec.label}${spec.vip ? ' em alta qualidade' : ''} · ${spec.width} × ${spec.height} · ${spec.fps} fps · em repetição · ${(blob.size / (1024 * 1024)).toFixed(1)} MB. WhatsApp e Instagram podem mostrar parada; para rede social, use o MP4.`;
    }
  } catch (error) {
    if (error?.message === 'artwork-cancelled') {
      if (gifStatus) gifStatus.textContent = `Geração da animação ${label} cancelada.`;
    } else {
      console.error(`Não foi possível gerar a animação ${label} da retrospectiva.`, error);
      if (gifStatus) gifStatus.textContent = `Não foi possível gerar a animação ${label} neste aparelho. Tente de novo ou use o PNG/GIF/MP4.`;
    }
  } finally {
    artworkGenerating = '';
    artworkCancelRequested = false;
    syncDownloadButtons();
    syncPauseToggle();
    if (retrospectiveState === 'ready') drawStageOpaque(visibleStage);
    else drawPlaceholder();
  }
}

export function setRetrospectiveYearOptions(years) {
  if (!yearSelect) return;
  const currentYear = new Date().getFullYear();
  const values = [...new Set([currentYear, ...(Array.isArray(years) ? years : []).map(Number).filter(Number.isInteger)])].sort((a, b) => b - a);
  yearSelect.innerHTML = values.map((year) => `<option value="${year}">${year}</option>`).join('');
  yearSelect.value = String(values.includes(Number(current.year)) ? current.year : currentYear);
}
download?.addEventListener('click', async () => {
  if (!canvas || retrospectiveState !== 'ready' || gifGenerating || videoGenerating || artworkGenerating) return;
  // Exporta o estágio atualmente visível (capa, página ou encerramento),
  // capturado no clique para não mudar durante a espera da logo.
  const stage = visibleStage;
  try {
    await logoReady;
    if (retrospectiveState !== 'ready') return;
    renderAllPages();
    const spec = exportSpec();
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = spec.pngWidth; exportCanvas.height = spec.pngHeight;
    const exportContext = exportCanvas.getContext('2d');
    exportContext.globalAlpha = 1;
    // VIP renderiza a arte de novo em 2x (texto e formas nítidos), em vez
    // de ampliar o canvas comum.
    exportContext.scale(spec.pngScale, spec.pngScale);
    drawStageArtwork(exportContext, stage, current);
    const suffix = stage === 0 ? 'capa' : stage === outroStage() ? 'encerramento' : `pagina-${stage}`;
    exportCanvas.toBlob((blob) => {
      if (!blob) {
        if (gifStatus) gifStatus.textContent = 'Não foi possível gerar a imagem PNG. Tente novamente.';
        return;
      }
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = `ritmixel-retrospectiva-${current.year}-${suffix}${spec.vip ? '-alta-qualidade' : ''}.png`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (gifStatus) gifStatus.textContent = `Imagem PNG${spec.vip ? ' em alta qualidade' : ''} salva (${suffix.replace('-', ' ')}) · ${spec.pngWidth} × ${spec.pngHeight}.`;
    }, 'image/png');
  } catch (error) {
    console.error('Não foi possível gerar o PNG da retrospectiva.', error);
    if (gifStatus) gifStatus.textContent = 'Não foi possível gerar a imagem PNG. Tente novamente.';
  }
});
for (const [button, kind] of [[coverAnimationDownload, 'abertura'], [outroAnimationDownload, 'encerramento']]) {
  button?.addEventListener('click', () => {
    if (artworkGenerating === kind) {
      artworkCancelRequested = true;
      button.disabled = true;
      if (gifStatus) gifStatus.textContent = 'Cancelando a geração da animação…';
      return;
    }
    void downloadArtworkAnimation(kind);
  });
}
gifDownload?.addEventListener('click', () => {
  if (gifGenerating) { gifCancelRequested = true; gifDownload.disabled = true; if (gifStatus) gifStatus.textContent = 'Cancelando a geração do GIF…'; return; }
  void downloadAnimatedGif();
});
videoDownload?.addEventListener('click', () => {
  if (videoGenerating && videoGeneratingMode === 'standard') { videoCancelRequested = true; videoDownload.disabled = true; if (gifStatus) gifStatus.textContent = 'Cancelando a geração do vídeo…'; return; }
  void downloadRetrospectiveVideo();
});
video120Download?.addEventListener('click', () => {
  if (videoGenerating && videoGeneratingMode === '120') { videoCancelRequested = true; video120Download.disabled = true; if (gifStatus) gifStatus.textContent = 'Cancelando a geração do vídeo…'; return; }
  void downloadRetrospectiveVideo({ force120: true });
});
// Estado inicial: 'empty', ano atual no seletor, downloads desabilitados
// e placeholder — nunca estatísticas zeradas antes de haver dados.
ensurePauseToggle();
setRetrospectiveYearOptions([]);
setRetrospectiveState('empty');
