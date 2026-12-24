import { GIFEncoder, quantize, applyPalette } from './vendor/gifenc.js';
import { calculateRetrospectiveMetrics, getComparisonValues } from './retrospective-metrics.js';

const canvas = document.querySelector('#retrospective-canvas');
const ctx = canvas?.getContext('2d');
const download = document.querySelector('#retrospective-download');
const gifDownload = document.querySelector('#retrospective-gif-download');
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
const GIF_WIDTH = 720;
const GIF_HEIGHT = 1280;
const GIF_PAGE_HOLD = 24;
const GIF_TRANSITION_FRAMES = 16;
const PAGE_COUNT = 3;
const OUTRO_STAGE = PAGE_COUNT + 1;
const GIF_STAGE_COUNT = OUTRO_STAGE + 1;
const GIF_STAGE_FRAMES = GIF_PAGE_HOLD + GIF_TRANSITION_FRAMES;
const GIF_FRAME_COUNT = GIF_STAGE_COUNT * GIF_STAGE_FRAMES;
const PREVIEW_STAGE_COUNT = GIF_STAGE_COUNT;
const GIF_FRAME_DELAY = 80;
const coverCanvas = document.createElement('canvas');
coverCanvas.width = ART_WIDTH;
coverCanvas.height = ART_HEIGHT;
const coverContext = coverCanvas.getContext('2d');
const outroCanvas = document.createElement('canvas');
outroCanvas.width = ART_WIDTH;
outroCanvas.height = ART_HEIGHT;
const outroContext = outroCanvas.getContext('2d');
const pageCanvases = Array.from({ length: PAGE_COUNT }, () => {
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
  dailyListening: [], periodSeconds: {}, comparison: null,
};
let previewFrameId = 0;
let previewSequenceToken = 0;
let userNavigated = false;
let modalObserver;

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
  text(context, `${String(pageNumber).padStart(2, '0')} / 03`, 838, 79, 15, '#a89bb9', 700, 'right');
  context.restore();
}
function backdrop(context, variant = 0) {
  const gradient = context.createLinearGradient(0, 0, ART_WIDTH, ART_HEIGHT);
  gradient.addColorStop(0, variant === 1 ? '#101e2c' : '#130c22');
  gradient.addColorStop(.52, variant === 2 ? '#321043' : '#291041');
  gradient.addColorStop(1, '#081725');
  context.fillStyle = gradient; context.fillRect(0, 0, ART_WIDTH, ART_HEIGHT);
  const glow = context.createRadialGradient(820, 130, 10, 820, 130, 650);
  glow.addColorStop(0, variant === 1 ? 'rgba(77,210,201,.21)' : 'rgba(235,29,207,.25)');
  glow.addColorStop(1, 'rgba(235,29,207,0)'); context.fillStyle = glow; context.fillRect(0, 0, ART_WIDTH, 760);
  const lower = context.createRadialGradient(170, 1550, 10, 170, 1550, 520);
  lower.addColorStop(0, 'rgba(105,106,255,.16)'); lower.addColorStop(1, 'rgba(105,106,255,0)');
  context.fillStyle = lower; context.fillRect(0, 1000, ART_WIDTH, 920);
}
function drawCover(context, data) {
  backdrop(context, 0);
  const centerX = ART_WIDTH / 2;
  context.save();
  [260, 330, 410].forEach((radius, index) => {
    context.beginPath(); context.arc(centerX, 820, radius, 0, Math.PI * 2);
    context.strokeStyle = `rgba(255,131,228,${.18 - index * .035})`; context.lineWidth = 2; context.stroke();
  });
  context.fillStyle = 'rgba(255,255,255,.96)'; roundedRect(context, centerX - 150, 670, 300, 300, 72); context.fill();
  if (brandLogo.complete && brandLogo.naturalWidth) context.drawImage(brandLogo, centerX - 126, 694, 252, 252);
  else text(context, 'R', centerX, 858, 170, '#8b11d4', 700, 'center', '"Space Grotesk", sans-serif');
  text(context, fitText(context, `RETROSPECTIVA ${data.year}`, 900, 57, 700, '"Space Grotesk", sans-serif'), centerX, 1120, 57, '#fffaff', 700, 'center', '"Space Grotesk", sans-serif');
  text(context, 'SEU ANO EM MÚSICA', centerX, 1190, 22, '#ff83e4', 700, 'center');
  line(context, centerX - 120, 1240, centerX + 120, 1240, 'rgba(255,255,255,.26)', 2);
  text(context, 'Ritmixel · sua música, seu ritmo.', centerX, 1300, 18, '#c9bdd8', 500, 'center');
  context.restore();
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
  drawMetricCard(context, 62, 575, 465, 'FAIXAS EM PLAY', fmt(videoPlays), 'reproduções de links individuais');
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
  text(context, 'FAIXA EM REPEAT', 92, 1275, 18, '#ff80df', 700);
  text(context, fitText(context, topTrack?.title || 'Seu próximo repeat começa aqui', 875, 29, 700, '"Space Grotesk", sans-serif'), 92, 1322, 29, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, fitText(context, topTrack ? `${topTrack.artist ? `${topTrack.artist} · ` : ''}${fmt(topTrack.count)} reproduções` : 'As reproduções individuais vão revelar sua faixa mais repetida.', 875, 17), 92, 1352, 17, '#c9bdd8', 500);
  const films = Math.floor(Math.max(0, Number(minutes) || 0) / 120), remainderFilm = Math.max(0, Number(minutes) || 0) % 120;
  panel(context, 62, 1390, 956, 125, 'rgba(255,255,255,.055)');
  text(context, 'SEU TEMPO MUSICAL EM MODO CINEMA', 92, 1432, 17, '#c5b3ff', 700);
  const filmTitle = films ? `Daria para ver ${fmt(films)} ${films === 1 ? 'filme' : 'filmes'} de 2 horas` : 'Quase um filme de 2 horas — e contando';
  text(context, fitText(context, filmTitle, 875, 27, 700, '"Space Grotesk", sans-serif'), 92, 1475, 27, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, `${fmt(minutes)} min de escuta${films ? ` · mais ${remainderFilm} min no próximo` : ''}`, 92, 1500, 15, '#c9bdd8', 500);
  text(context, 'SUAS FAIXAS EM REPEAT', 62, 1565, 20, '#ff80df', 700);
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
  text(context, 'Pequenos play, grandes hábitos.', 70, 441, 22, '#c2d7d8', 500);
  panel(context, 62, 490, 956, 240, 'rgba(108,235,211,.08)');
  text(context, fmt(metrics.activeDays), 100, 625, 124, '#f8fffd', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'DIAS ATIVOS', 104, 680, 21, '#9ff3e3', 700);
  text(context, 'Um dia conta com pelo menos 60 segundos de escuta.', 104, 715, 17, '#c2d7d8', 500);
  panel(context, 62, 758, 956, 168, 'rgba(255,255,255,.055)');
  text(context, 'SUA MAIOR SEQUÊNCIA', 95, 803, 18, '#bceee7', 700);
  text(context, `${fmt(metrics.streakDays)} ${metrics.streakDays === 1 ? 'dia seguido' : 'dias seguidos'}`, 95, 865, 43, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'Constância também tem seu próprio groove.', 95, 901, 17, '#b8cad1', 500);
  panel(context, 62, 954, 956, 230);
  text(context, 'DESCOBERTA & REPEAT', 95, 1000, 19, '#ff9ce8', 700);
  const discoveries = metrics.distinctVideos, repeats = metrics.replays, combined = discoveries + repeats;
  const discoverPercent = combined ? Math.round(discoveries / combined * 100) : 0;
  const repeatPercent = combined ? 100 - discoverPercent : 0;
  text(context, fmt(discoveries), 98, 1082, 50, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'vídeos descobertos', 100, 1113, 16, '#d2c7e2', 500);
  text(context, `${discoverPercent}%`, 100, 1139, 20, '#ff9ce8', 700);
  text(context, fmt(repeats), 560, 1082, 50, '#fffaff', 700, 'left', '"Space Grotesk", sans-serif');
  text(context, 'replays no ano', 562, 1113, 16, '#d2c7e2', 500);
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
  text(context, 'CONQUISTAS FEITAS DOS SEUS PLAY', 100, 1410, 19, '#c6b0ff', 700);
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
  text(context, 'Suas marcas refletem só este ano e links de vídeo individuais.', 100, 1688, 16, '#a99dbb', 500);
}
function buildAlternative(data, pageIndex) {
  const metrics = calculateRetrospectiveMetrics(data); const comparison = getComparisonValues(data.comparison);
  const name = data.displayName ? ` para ${data.displayName}` : '';
  if (pageIndex === 0) {
    const artist = data.topArtist?.name ? `Artista ou canal em destaque: ${data.topArtist.name}, ${fmt(data.topArtist.count)} reproduções.` : 'Artista ou canal em destaque não identificado.';
    const peak = data.peakMonth ? `Mês de maior escuta: ${new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(data.year, data.peakMonth.month - 1, 1))}.` : 'Mês de maior escuta ainda não identificado.';
    const ranking = (data.tracks || []).slice(0, 5).map((track, index) => `${index + 1}. ${track.title || track.videoId || 'Vídeo'}, ${fmt(track.count)} reproduções`).join('; ') || 'Ainda não há links individuais no ranking.';
    return `Página 1 de 3, resumo de ${data.year}${name}. ${fmt(data.minutes)} minutos no ano; ${fmt(data.totalMinutes)} minutos acumulados; ${fmt(data.videoPlays)} reproduções de links individuais e ${fmt(data.distinctVideos)} vídeos diferentes. ${artist} ${peak} Faixas em repeat: ${ranking}.`;
  }
  if (pageIndex === 1) {
    const periods = metrics.periods.map((period) => `${period.label}: ${period.percent}%`).join('; ');
    return `Página 2 de 3, dias ativos e hábitos de ${data.year}${name}. ${fmt(metrics.activeDays)} dias ativos, contando dias com pelo menos 60 segundos. Maior sequência consecutiva: ${fmt(metrics.streakDays)} dias. Descoberta: ${fmt(metrics.distinctVideos)} vídeos distintos, ${Math.round((metrics.distinctVideos / Math.max(1, metrics.distinctVideos + metrics.replays)) * 100)}%. Repeat: ${fmt(metrics.replays)} replays anuais, ${Math.round((metrics.replays / Math.max(1, metrics.distinctVideos + metrics.replays)) * 100)}%. Períodos do dia: ${periods}. Melhor período: ${metrics.bestPeriod?.label || 'sem dados suficientes'}.`;
  }
  const compareText = comparison
    ? `Comparação anual entre ${comparison.year ?? data.year} e ${comparison.previousYear ?? 'o ano anterior'}: variação de ${deltaCopy(comparison.minutesDelta, 'minutos')} e ${deltaCopy(comparison.playsDelta, 'reproduções')}.`
    : 'Histórico insuficiente: ainda não há dados de um ano anterior para comparação; valores ausentes não são mostrados como zero.';
  const badges = metrics.badges.map((badge) => `${badge.name}: ${badge.earned ? 'conquistado' : 'em busca'}, critério ${badge.criterion}`).join('; ');
  return `Página 3 de 3, comparação anual e conquistas de ${data.year}${name}. ${compareText} Selos calculados sem persistência: ${badges}.`;
}
function updateNavigation() {
  if (pageIndicator) pageIndicator.textContent = `Página ${currentPage + 1} de ${PAGE_COUNT}`;
  if (pagePrevious) pagePrevious.disabled = currentPage === 0;
  if (pageNext) pageNext.disabled = currentPage === PAGE_COUNT - 1;
  if (canvas) canvas.setAttribute('aria-label', `Página ${currentPage + 1} de 3: ${['Resumo anual', 'Dias ativos, repetições e períodos', 'Comparação anual e conquistas'][currentPage]}. Arte vertical 9:16 da retrospectiva Ritmixel.`);
  if (canvasAlternative) canvasAlternative.textContent = buildAlternative(current, currentPage);
}
function renderAllPages() {
  if (!canvas || !ctx) return;
  coverContext.setTransform(1, 0, 0, 1, 0, 0); coverContext.clearRect(0, 0, ART_WIDTH, ART_HEIGHT);
  drawCover(coverContext, current);
  pageContexts.forEach((pageContext, index) => {
    pageContext.setTransform(1, 0, 0, 1, 0, 0); pageContext.clearRect(0, 0, ART_WIDTH, ART_HEIGHT);
    const data = current;
    if (index === 0) drawPageOne(pageContext, data);
    else if (index === 1) drawPageTwo(pageContext, data);
    else drawPageThree(pageContext, data);
    addBrand(pageContext, index + 1);
  });
  showPage(currentPage, false);
  updateNavigation();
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
  const nextPage = Math.max(0, Math.min(PAGE_COUNT - 1, index));
  const pageChanged = nextPage !== currentPage;
  currentPage = nextPage;
  if (!canvas || !ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(pageCanvases[currentPage], 0, 0, canvas.width, canvas.height);
  if (pageChanged || manual) updateNavigation();
  if (manual) { userNavigated = true; cancelPreviewAnimation(); }
}
function showCover(progress = 1) {
  if (!canvas || !ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
  const scale = .96 + Math.min(1, Math.max(0, progress)) * .04;
  const width = canvas.width * scale, height = canvas.height * scale;
  ctx.save(); ctx.globalAlpha = Math.min(1, Math.max(0, progress) * 2.5);
  ctx.drawImage(coverCanvas, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height); ctx.restore();
  if (pageIndicator) pageIndicator.textContent = `Abertura · ${current.year}`;
  if (canvas) canvas.setAttribute('aria-label', `Capa de abertura da Retrospectiva ${current.year}, com a logo Ritmixel centralizada. Arte vertical 9:16.`);
  if (canvasAlternative) canvasAlternative.textContent = `Capa de abertura da Retrospectiva ${current.year}, logo Ritmixel centralizada e título “Retrospectiva ${current.year}”.`;
}
function stageCanvas(stage) {
  if (stage === 0) return coverCanvas;
  if (stage === OUTRO_STAGE) return outroCanvas;
  return pageCanvases[stage - 1];
}
function drawSoftTransition(context, fromCanvas, toCanvas, progress, width, height) {
  const eased = easeInOut(Math.min(1, Math.max(0, progress)));
  context.setTransform(1, 0, 0, 1, 0, 0); context.clearRect(0, 0, width, height);
  const drawZoomed = (source, alpha, scale) => {
    const drawWidth = width * scale, drawHeight = height * scale;
    context.globalAlpha = alpha;
    context.drawImage(source, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  };
  context.save();
  drawZoomed(fromCanvas, 1 - eased, 1 + eased * .012);
  drawZoomed(toCanvas, eased, 1.012 - eased * .012);
  context.restore();
}
function setPreviewStageLabel(stage) {
  if (stage === 0) {
    if (pageIndicator) pageIndicator.textContent = `Abertura · ${current.year}`;
    canvas?.setAttribute('aria-label', `Capa de abertura da Retrospectiva ${current.year}, com a logo Ritmixel centralizada. Arte vertical 9:16.`);
    if (canvasAlternative) canvasAlternative.textContent = `Capa de abertura da Retrospectiva ${current.year}, logo Ritmixel centralizada e título “Retrospectiva ${current.year}”.`;
  } else if (stage === OUTRO_STAGE) {
    if (pageIndicator) pageIndicator.textContent = `Encerramento · ${current.year}`;
    canvas?.setAttribute('aria-label', `Encerramento animado da Retrospectiva ${current.year}, com a logo Ritmixel e ondas sonoras. Arte vertical 9:16.`);
    if (canvasAlternative) canvasAlternative.textContent = `Encerramento da Retrospectiva ${current.year}: Até a próxima. Que venham novos momentos musicais.`;
  } else {
    currentPage = stage - 1;
    updateNavigation();
  }
}
export function drawRetrospective(data = {}) {
  const previousYear = Number(current.year);
  if (Object.prototype.hasOwnProperty.call(data, 'year') && Number(data.year) !== previousYear) {
    if (!Object.prototype.hasOwnProperty.call(data, 'dailyListening')) current.dailyListening = [];
    if (!Object.prototype.hasOwnProperty.call(data, 'periodSeconds')) current.periodSeconds = {};
    if (!Object.prototype.hasOwnProperty.call(data, 'comparison')) current.comparison = null;
  }
  current = { ...current, ...data };
  if (Object.prototype.hasOwnProperty.call(data, 'comparison') && data.comparison === null) current.comparison = null;
  if (!Array.isArray(current.dailyListening)) current.dailyListening = [];
  if (!current.periodSeconds || typeof current.periodSeconds !== 'object') current.periodSeconds = {};
  renderAllPages();
}
function cancelPreviewAnimation() {
  previewSequenceToken += 1;
  if (previewFrameId) cancelAnimationFrame(previewFrameId);
  previewFrameId = 0;
}
function playPreviewAnimation() {
  if (!canvas || retrospectiveModal?.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches || userNavigated) return;
  cancelPreviewAnimation();
  const token = previewSequenceToken, start = performance.now();
  const holdDuration = 1900, transitionDuration = 1300, stageDuration = holdDuration + transitionDuration;
  const cycleDuration = stageDuration * PREVIEW_STAGE_COUNT;
  const animate = (now) => {
    if (token !== previewSequenceToken || retrospectiveModal?.hidden || userNavigated) { previewFrameId = 0; return; }
    const elapsed = (now - start) % cycleDuration;
    const stage = Math.floor(elapsed / stageDuration);
    const localTime = elapsed % stageDuration;
    const nextStage = (stage + 1) % PREVIEW_STAGE_COUNT;
    if (stage === OUTRO_STAGE) drawOutroArtwork(outroContext, current, localTime / stageDuration);
    else if (nextStage === OUTRO_STAGE) drawOutroArtwork(outroContext, current, 0);
    setPreviewStageLabel(stage);
    if (localTime < holdDuration) {
      const source = stageCanvas(stage);
      const entry = Math.min(1, localTime / 220);
      drawSoftTransition(ctx, source, source, entry, canvas.width, canvas.height);
    } else {
      drawSoftTransition(ctx, stageCanvas(stage), stageCanvas(nextStage), (localTime - holdDuration) / transitionDuration, canvas.width, canvas.height);
    }
    previewFrameId = requestAnimationFrame(animate);
  };
  previewFrameId = requestAnimationFrame(animate);
}
pagePrevious?.addEventListener('click', () => showPage(currentPage - 1));
pageNext?.addEventListener('click', () => showPage(currentPage + 1));
pageIndicator?.addEventListener('click', () => { userNavigated = true; cancelPreviewAnimation(); });
if (retrospectiveModal) {
  modalObserver = new MutationObserver(() => {
    if (retrospectiveModal.hidden) { cancelPreviewAnimation(); userNavigated = false; showPage(currentPage, false); }
    else { userNavigated = false; showPage(0, false); playPreviewAnimation(); }
  });
  modalObserver.observe(retrospectiveModal, { attributes: true, attributeFilter: ['hidden'] });
}
function easeInOut(value) { return value < .5 ? 2 * value * value : 1 - ((-2 * value + 2) ** 2) / 2; }
function drawGifFrame(frameContext, frameCanvas, index) {
  const stage = Math.floor(index / GIF_STAGE_FRAMES);
  const localFrame = index % GIF_STAGE_FRAMES;
  const nextStage = (stage + 1) % GIF_STAGE_COUNT;
  if (stage === OUTRO_STAGE) drawOutroArtwork(outroContext, current, localFrame / GIF_STAGE_FRAMES);
  else if (nextStage === OUTRO_STAGE) drawOutroArtwork(outroContext, current, 0);
  const fromCanvas = stageCanvas(stage);
  const nextCanvas = stageCanvas(nextStage);
  if (localFrame < GIF_PAGE_HOLD) frameContext.drawImage(fromCanvas, 0, 0, GIF_WIDTH, GIF_HEIGHT);
  else drawSoftTransition(frameContext, fromCanvas, nextCanvas, (localFrame - GIF_PAGE_HOLD + 1) / GIF_TRANSITION_FRAMES, GIF_WIDTH, GIF_HEIGHT);
}
async function downloadAnimatedGif() {
  if (!canvas || !gifDownload) return;
  gifDownload.disabled = true; if (download) download.disabled = true; if (yearSelect) yearSelect.disabled = true;
  if (gifStatus) gifStatus.textContent = `Preparando o GIF com capa, 3 páginas e encerramento… 0/${GIF_FRAME_COUNT} frames`;
  try {
    await logoReady; cancelPreviewAnimation(); renderAllPages();
    const frameCanvas = document.createElement('canvas'); frameCanvas.width = GIF_WIDTH; frameCanvas.height = GIF_HEIGHT;
    const frameContext = frameCanvas.getContext('2d', { willReadFrequently: true });
    const encoder = GIFEncoder({ initialCapacity: 3 * 1024 * 1024 }); let palette;
    for (let index = 0; index < GIF_FRAME_COUNT; index += 1) {
      drawGifFrame(frameContext, frameCanvas, index);
      const frame = frameContext.getImageData(0, 0, GIF_WIDTH, GIF_HEIGHT);
      if (!palette) palette = quantize(frame.data, 256, { format: 'rgb565' });
      const indexed = applyPalette(frame.data, palette, 'rgb565');
      encoder.writeFrame(indexed, GIF_WIDTH, GIF_HEIGHT, { ...(index === 0 ? { palette, repeat: 0 } : {}), delay: GIF_FRAME_DELAY });
      if (gifStatus && (index === 0 || (index + 1) % 3 === 0)) {
        const stage = Math.floor(index / GIF_STAGE_FRAMES);
        gifStatus.textContent = stage === 0
          ? `Codificando GIF · capa de abertura · frame ${index + 1}/${GIF_FRAME_COUNT}`
          : stage === OUTRO_STAGE
            ? `Codificando GIF · encerramento animado · frame ${index + 1}/${GIF_FRAME_COUNT}`
            : `Codificando GIF · página ${stage} de ${PAGE_COUNT} · frame ${index + 1}/${GIF_FRAME_COUNT}`;
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    encoder.finish(); const blob = new Blob([encoder.bytes()], { type: 'image/gif' });
    const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = `ritmixel-retrospectiva-${current.year}.gif`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    if (gifStatus) gifStatus.textContent = `GIF com capa, 3 páginas e encerramento animado salvo · ${GIF_WIDTH} × ${GIF_HEIGHT} · loop · ${GIF_FRAME_COUNT} frames · ${(blob.size / (1024 * 1024)).toFixed(1)} MB.`;
  } catch (error) {
    console.error('Não foi possível gerar o GIF da retrospectiva.', error);
    if (gifStatus) gifStatus.textContent = 'Não foi possível gerar o GIF. Tente novamente.';
  } finally {
    gifDownload.disabled = false; if (download) download.disabled = false; if (yearSelect) yearSelect.disabled = false;
    showPage(currentPage, false);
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
  if (!canvas) return;
  await logoReady; cancelPreviewAnimation(); renderAllPages(); showPage(currentPage, false);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = `ritmixel-retrospectiva-${current.year}-pagina-${currentPage + 1}.png`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
});
gifDownload?.addEventListener('click', downloadAnimatedGif);
drawRetrospective(current);
