import { GIFEncoder, quantize, applyPalette } from './vendor/gifenc.js';

const canvas = document.querySelector('#retrospective-canvas');
const ctx = canvas?.getContext('2d');
const download = document.querySelector('#retrospective-download');
const gifDownload = document.querySelector('#retrospective-gif-download');
const gifStatus = document.querySelector('#retrospective-gif-status');
const yearSelect = document.querySelector('#retrospective-year');
const canvasAlternative = document.querySelector('#retrospective-canvas-alternative');
const retrospectiveModal = document.querySelector('#retrospective-modal');
const brandLogo = new Image();
const ART_WIDTH = 1080;
const ART_HEIGHT = 1920;
const GIF_WIDTH = 720;
const GIF_HEIGHT = 1280;
const GIF_FRAME_COUNT = 48;
const GIF_FRAME_DELAY = 100;
const posterBaseCanvas = document.createElement('canvas');
posterBaseCanvas.width = canvas?.width || ART_WIDTH;
posterBaseCanvas.height = canvas?.height || ART_HEIGHT;
const posterBaseContext = posterBaseCanvas.getContext('2d');
let previewFrameId = 0;
let current = {
  year: new Date().getFullYear(), minutes: 0, totalMinutes: 0,
  videoPlays: 0, distinctVideos: 0, memberDays: 0, displayName: '', tracks: [],
  topArtist: null, monthSeconds: Array(12).fill(0), peakMonth: null,
};

const logoReady = new Promise((resolve) => {
  brandLogo.onload = () => { drawRetrospective(current); resolve(); };
  brandLogo.onerror = () => resolve();
  brandLogo.src = './assets/ritmixel_logo.png';
});

function roundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  if (typeof context.roundRect === 'function') context.roundRect(x, y, width, height, radius);
  else context.rect(x, y, width, height);
}

function memberDuration(days) {
  const years = Math.floor(days / 365);
  const months = Math.floor((days % 365) / 30);
  const remainingDays = days % 30;
  if (years) return `${years} ${years === 1 ? 'ano' : 'anos'}${months ? ` e ${months} ${months === 1 ? 'mês' : 'meses'}` : ''}`;
  if (months) return `${months} ${months === 1 ? 'mês' : 'meses'}${remainingDays ? ` e ${remainingDays} dias` : ''}`;
  return `${remainingDays} ${remainingDays === 1 ? 'dia' : 'dias'}`;
}

function fitText(text, maxWidth) {
  let result = String(text || '');
  if (ctx.measureText(result).width <= maxWidth) return result;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) result = result.slice(0, -1);
  return `${result}…`;
}

function drawMetricCard(x, y, width, label, value, detail) {
  ctx.fillStyle = 'rgba(255,255,255,.075)';
  roundedRect(ctx, x, y, width, 112, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#b8a7ca'; ctx.font = '600 15px Inter, sans-serif'; ctx.fillText(label, x + 20, y + 29);
  ctx.fillStyle = '#fbf7ff'; ctx.font = '700 31px "Space Grotesk", sans-serif';
  ctx.fillText(fitText(value, width - 40), x + 20, y + 69);
  ctx.fillStyle = '#c9bdd8'; ctx.font = '500 13px Inter, sans-serif';
  ctx.fillText(fitText(detail, width - 40), x + 20, y + 96);
}

function drawMonthlyChart(year, months, peakMonth) {
  const x = 58;
  const y = 666;
  const width = 784;
  const height = 240;
  ctx.fillStyle = 'rgba(255,255,255,.065)';
  roundedRect(ctx, x, y, width, height, 24); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ff80df'; ctx.font = '700 18px Inter, sans-serif';
  ctx.fillText('SUA ESCUTA MÊS A MÊS', x + 26, y + 39);
  ctx.fillStyle = '#c9bdd8'; ctx.font = '500 15px Inter, sans-serif';
  const peakText = peakMonth
    ? `Pico: ${new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(year, peakMonth.month - 1, 1))} · ${Math.floor(peakMonth.seconds / 60).toLocaleString('pt-BR')} min`
    : 'Seu gráfico vai ganhar forma conforme você escuta.';
  ctx.fillText(fitText(peakText, width - 52), x + 26, y + 68);

  const values = Array.from({ length: 12 }, (_, index) => Math.max(0, Number(months?.[index]) || 0));
  const maxValue = Math.max(1, ...values);
  const baseY = y + 194;
  const chartHeight = 92;
  const barWidth = 32;
  const columnWidth = 58;
  const startX = x + 48;

  values.forEach((value, index) => {
    const barHeight = value ? Math.max(5, Math.round((value / maxValue) * chartHeight)) : 3;
    const barX = startX + index * columnWidth;
    const barY = baseY - barHeight;
    const isPeak = peakMonth?.month === index + 1 && value > 0;
    ctx.fillStyle = value ? (isPeak ? '#ff83e4' : 'rgba(164,130,255,.72)') : 'rgba(164,130,255,.2)';
    roundedRect(ctx, barX, barY, barWidth, barHeight, 8); ctx.fill();
    ctx.fillStyle = isPeak ? '#ffe0f7' : '#a69ab8';
    ctx.font = '600 11px Inter, sans-serif';
    const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(new Date(year, index, 1)).replace('.', '').toUpperCase();
    ctx.textAlign = 'center';
    ctx.fillText(monthLabel, barX + barWidth / 2, baseY + 23);
    ctx.textAlign = 'left';
  });
}

function drawFeatureCard(x, y, width, title, value, detail) {
  ctx.fillStyle = 'rgba(255,255,255,.07)';
  roundedRect(ctx, x, y, width, 130, 21); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#b8a7ca'; ctx.font = '700 15px Inter, sans-serif';
  ctx.fillText(fitText(title, width - 42), x + 21, y + 28);
  ctx.fillStyle = '#fffaff'; ctx.font = '700 24px "Space Grotesk", sans-serif';
  ctx.fillText(fitText(value, width - 42), x + 21, y + 67);
  ctx.fillStyle = '#c9bdd8'; ctx.font = '500 13px Inter, sans-serif';
  ctx.fillText(fitText(detail, width - 42), x + 21, y + 98);
}

export function drawRetrospective(data) {
  if (!ctx || !canvas) return;
  current = { ...current, ...data };
  const { year, minutes, totalMinutes, videoPlays, distinctVideos, memberDays, displayName, tracks, topArtist, monthSeconds, peakMonth } = current;
  if (canvasAlternative) {
    const months = Array.from({ length: 12 }, (_, index) => {
      const label = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(year, index, 1));
      const seconds = Math.max(0, Number(monthSeconds?.[index]) || 0);
      return `${label}: ${Math.floor(seconds / 60).toLocaleString('pt-BR')} minutos`;
    });
    const ranking = (tracks || []).slice(0, 5).map((track, index) =>
      `${index + 1}. ${track.title || track.videoId || 'Vídeo'}, ${Number(track.count || 0).toLocaleString('pt-BR')} reproduções`,
    );
    const top = ranking.length ? ranking.join('; ') : 'Ainda não há links individuais no ranking.';
    const peak = peakMonth
      ? `Mês de maior escuta: ${months[peakMonth.month - 1] || 'não identificado'}.`
      : 'Ainda não há mês de maior escuta identificado.';
    const artist = topArtist?.name ? `Artista ou canal em destaque: ${topArtist.name}, ${Number(topArtist.count || 0).toLocaleString('pt-BR')} reproduções.` : 'Artista ou canal em destaque ainda não identificado.';
    const films = Math.floor(Math.max(0, Number(minutes) || 0) / 120);
    canvasAlternative.textContent = `Retrospectiva Ritmixel de ${year}${displayName ? ` para ${displayName}` : ''}. ${Number(minutes || 0).toLocaleString('pt-BR')} minutos de escuta no ano; ${Number(totalMinutes || 0).toLocaleString('pt-BR')} minutos no total; ${Number(videoPlays || 0).toLocaleString('pt-BR')} reproduções e ${Number(distinctVideos || 0).toLocaleString('pt-BR')} vídeos diferentes. ${artist} ${peak} Tempo equivalente a ${films.toLocaleString('pt-BR')} filmes de duas horas. Faixas mais repetidas: ${top} Escuta mensal: ${months.join('; ')}.`;
  }
  ctx.setTransform(canvas.width / 900, 0, 0, canvas.height / 1600, 0, 0);
  const gradient = ctx.createLinearGradient(0, 0, 900, 1600);
  gradient.addColorStop(0, '#130c22'); gradient.addColorStop(.55, '#291041'); gradient.addColorStop(1, '#081725');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 900, 1600);

  const glow = ctx.createRadialGradient(760, 40, 8, 760, 40, 390);
  glow.addColorStop(0, 'rgba(235, 29, 207, .24)'); glow.addColorStop(1, 'rgba(235, 29, 207, 0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 900, 380);

  ctx.fillStyle = '#f8f3ff'; ctx.font = '700 76px "Space Grotesk", sans-serif'; ctx.fillText(String(year), 62, 190);
  const subtitle = displayName ? `UM ANO NA SUA FREQUÊNCIA, ${displayName.toLocaleUpperCase('pt-BR').slice(0, 24)}` : 'UM ANO NA SUA FREQUÊNCIA';
  ctx.fillStyle = '#b9aecb'; ctx.font = '600 16px Inter, sans-serif'; ctx.fillText(fitText(subtitle, 760), 68, 224);

  ctx.fillStyle = 'rgba(255,255,255,.075)';
  roundedRect(ctx, 58, 252, 784, 184, 26); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ff80df'; ctx.font = '700 16px Inter, sans-serif'; ctx.fillText('TEMPO DE ESCUTA NO ANO', 88, 290);
  ctx.fillStyle = '#fffaff'; ctx.font = '700 78px "Space Grotesk", sans-serif'; ctx.fillText(fitText(Number(minutes || 0).toLocaleString('pt-BR'), 700), 84, 372);
  ctx.fillStyle = '#d6c9e1'; ctx.font = '600 19px Inter, sans-serif'; ctx.fillText('minutos de música no Ritmixel', 90, 411);

  drawMetricCard(58, 454, 380, 'FAIXAS EM PLAY', Number(videoPlays || 0).toLocaleString('pt-BR'), 'reproduções de links individuais');
  drawMetricCard(462, 454, 380, 'NA SUA JORNADA', memberDuration(Math.max(0, Number(memberDays) || 0)), 'de perfil no Ritmixel');

  ctx.fillStyle = 'rgba(255,255,255,.055)'; roundedRect(ctx, 58, 580, 784, 70, 20); ctx.fill();
  ctx.fillStyle = '#d1c5df'; ctx.font = '600 14px Inter, sans-serif'; ctx.fillText('TEMPO TOTAL DE ESCUTA', 82, 608);
  const totalHours = Math.floor((Number(totalMinutes) || 0) / 60);
  const totalRemainder = (Number(totalMinutes) || 0) % 60;
  ctx.fillStyle = '#f8f3ff'; ctx.font = '700 21px "Space Grotesk", sans-serif';
  ctx.fillText(`${totalHours.toLocaleString('pt-BR')} h ${totalRemainder} min`, 82, 636);

  drawMonthlyChart(year, monthSeconds, peakMonth);
  drawFeatureCard(58, 922, 380, 'ARTISTA / CANAL EM DESTAQUE', topArtist?.name || 'Ainda não identificado', topArtist ? `${Number(topArtist.count).toLocaleString('pt-BR')} reproduções` : 'O destaque aparece com novas reproduções.');
  drawFeatureCard(462, 922, 380, 'VÍDEOS DIFERENTES', Number(distinctVideos || 0).toLocaleString('pt-BR'), 'links individuais que você explorou');

  const topTrack = (tracks || [])[0];
  ctx.fillStyle = 'rgba(255,255,255,.07)'; roundedRect(ctx, 58, 1068, 784, 95, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,131,228,.2)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ff80df'; ctx.font = '700 14px Inter, sans-serif'; ctx.fillText('FAIXA EM REPEAT', 80, 1096);
  ctx.fillStyle = '#fffaff'; ctx.font = '700 22px "Space Grotesk", sans-serif';
  ctx.fillText(fitText(topTrack?.title || 'Seu próximo repeat começa aqui', 710), 80, 1132);
  ctx.fillStyle = '#c9bdd8'; ctx.font = '500 13px Inter, sans-serif';
  const repeatDetail = topTrack ? `${topTrack.artist ? `${topTrack.artist} · ` : ''}${Number(topTrack.count || 0).toLocaleString('pt-BR')} reproduções` : 'As reproduções individuais vão revelar sua faixa mais repetida.';
  ctx.fillText(fitText(repeatDetail, 710), 80, 1152);

  const filmCount = Math.floor(Math.max(0, Number(minutes) || 0) / 120);
  const filmRemainder = Math.max(0, Number(minutes) || 0) % 120;
  ctx.fillStyle = 'rgba(255,255,255,.055)'; roundedRect(ctx, 58, 1178, 784, 106, 20); ctx.fill();
  ctx.fillStyle = '#c5b3ff'; ctx.font = '700 14px Inter, sans-serif'; ctx.fillText('SEU TEMPO MUSICAL EM MODO CINEMA', 80, 1206);
  ctx.fillStyle = '#fffaff'; ctx.font = '700 27px "Space Grotesk", sans-serif';
  const filmTitle = filmCount ? `Daria para ver ${filmCount.toLocaleString('pt-BR')} ${filmCount === 1 ? 'filme' : 'filmes'} de 2 horas` : 'Quase um filme de 2 horas — e contando';
  ctx.fillText(fitText(filmTitle, 710), 80, 1242);
  ctx.fillStyle = '#c9bdd8'; ctx.font = '500 13px Inter, sans-serif';
  ctx.fillText(`${Number(minutes || 0).toLocaleString('pt-BR')} min de escuta${filmCount ? ` · mais ${filmRemainder} min no próximo` : ''}`, 80, 1267);

  ctx.fillStyle = '#ff80df'; ctx.font = '700 17px Inter, sans-serif'; ctx.fillText('SUAS FAIXAS EM REPEAT', 62, 1308);
  ctx.fillStyle = '#9e93b1'; ctx.font = '500 13px Inter, sans-serif'; ctx.fillText('Os links individuais que você mais reproduziu neste ano', 62, 1330);
  const ranked = (tracks || []).slice(0, 5);
  if (!ranked.length) {
    ctx.fillStyle = 'rgba(255,255,255,.06)'; roundedRect(ctx, 58, 1346, 784, 68, 18); ctx.fill();
    ctx.fillStyle = '#c4b8d2'; ctx.font = '500 16px Inter, sans-serif'; ctx.fillText('Sua lista vai aparecer conforme você ouvir faixas.', 80, 1387);
  } else {
    ranked.forEach((track, index) => {
      const y = 1348 + index * 42;
      ctx.fillStyle = 'rgba(255,255,255,.065)'; roundedRect(ctx, 58, y, 784, 36, 13); ctx.fill();
      ctx.fillStyle = '#ff83e4'; ctx.font = '700 16px Inter, sans-serif'; ctx.fillText(String(index + 1).padStart(2, '0'), 77, y + 24);
      ctx.fillStyle = '#f7f1ff'; ctx.font = '600 14px Inter, sans-serif'; ctx.fillText(fitText(track.title || track.videoId || 'Vídeo', 570), 128, y + 23);
      ctx.fillStyle = '#c9bdd8'; ctx.font = '700 13px Inter, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(`${Number(track.count || 0).toLocaleString('pt-BR')}×`, 820, y + 23); ctx.textAlign = 'left';
    });
  }
  ctx.fillStyle = '#9e93b1'; ctx.font = '500 13px Inter, sans-serif'; ctx.fillText('Ritmixel · seu espaço, seu ritmo.', 62, 1574);
  cachePosterBase();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawLogoMark(ctx);
}

function cachePosterBase() {
  if (!canvas || !posterBaseContext) return;
  posterBaseContext.setTransform(1, 0, 0, 1, 0, 0);
  posterBaseContext.clearRect(0, 0, posterBaseCanvas.width, posterBaseCanvas.height);
  posterBaseContext.drawImage(canvas, 0, 0, posterBaseCanvas.width, posterBaseCanvas.height);
}

function restoreStaticPoster() {
  if (!canvas || !ctx || !posterBaseCanvas.width) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(posterBaseCanvas, 0, 0, canvas.width, canvas.height);
  drawLogoMark(ctx);
}

function cancelPreviewAnimation() {
  if (previewFrameId) cancelAnimationFrame(previewFrameId);
  previewFrameId = 0;
}

function easeOutCubic(value) {
  return 1 - ((1 - value) ** 3);
}

function drawLogoMark(targetContext) {
  targetContext.save();
  targetContext.scale(ART_WIDTH / 900, ART_HEIGHT / 1600);
  targetContext.fillStyle = '#fbf7ff';
  roundedRect(targetContext, 62, 38, 76, 76, 21); targetContext.fill();
  if (brandLogo.complete && brandLogo.naturalWidth) targetContext.drawImage(brandLogo, 68, 44, 64, 64);
  else {
    targetContext.fillStyle = '#8b11d4'; targetContext.font = '700 36px "Space Grotesk", sans-serif'; targetContext.fillText('R', 87, 90);
  }
  targetContext.fillStyle = '#ff83e4'; targetContext.font = '700 19px Inter, sans-serif'; targetContext.fillText('RITMIXEL', 158, 67);
  targetContext.fillStyle = '#c2b8d1'; targetContext.font = '500 14px Inter, sans-serif'; targetContext.fillText('SUA RETROSPECTIVA MUSICAL', 158, 92);
  targetContext.restore();
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function drawOpeningBackdrop(targetContext) {
  const background = targetContext.createLinearGradient(0, 0, ART_WIDTH, ART_HEIGHT);
  background.addColorStop(0, '#130c22');
  background.addColorStop(0.55, '#291041');
  background.addColorStop(1, '#081725');
  targetContext.fillStyle = background;
  targetContext.fillRect(0, 0, ART_WIDTH, ART_HEIGHT);

  const glow = targetContext.createRadialGradient(ART_WIDTH / 2, 820, 24, ART_WIDTH / 2, 820, 610);
  glow.addColorStop(0, 'rgba(235, 29, 207, .24)');
  glow.addColorStop(0.58, 'rgba(120, 52, 206, .12)');
  glow.addColorStop(1, 'rgba(120, 52, 206, 0)');
  targetContext.fillStyle = glow;
  targetContext.fillRect(0, 0, ART_WIDTH, ART_HEIGHT);
}

function drawOpeningOverlay(targetContext, progress, year, opacity) {
  if (opacity <= 0) return;
  const centerX = ART_WIDTH / 2;
  const logoCenterY = 760;
  const breathe = Math.sin(progress * Math.PI * 2);
  const logoScale = 1 + breathe * 0.006;
  targetContext.save();
  targetContext.globalAlpha = opacity;

  targetContext.strokeStyle = 'rgba(221, 163, 255, .14)';
  targetContext.lineWidth = 2;
  targetContext.beginPath();
  targetContext.arc(centerX, logoCenterY, 154, 0, Math.PI * 2);
  targetContext.stroke();
  const orbit = targetContext.createLinearGradient(centerX - 154, logoCenterY, centerX + 154, logoCenterY);
  orbit.addColorStop(0, 'rgba(255,131,228,0)');
  orbit.addColorStop(0.5, 'rgba(255,131,228,.72)');
  orbit.addColorStop(1, 'rgba(164,130,255,0)');
  targetContext.strokeStyle = orbit;
  targetContext.lineWidth = 4;
  targetContext.beginPath();
  const orbitStart = progress * Math.PI * 2 - 1.15;
  targetContext.arc(centerX, logoCenterY, 154, orbitStart, orbitStart + 1.45);
  targetContext.stroke();

  const size = 132 * logoScale;
  targetContext.save();
  targetContext.shadowColor = 'rgba(255, 90, 221, .34)';
  targetContext.shadowBlur = 38;
  targetContext.fillStyle = '#fbf7ff';
  roundedRect(targetContext, centerX - size / 2, logoCenterY - size / 2, size, size, 34);
  targetContext.fill();
  targetContext.shadowBlur = 0;
  if (brandLogo.complete && brandLogo.naturalWidth) {
    const innerSize = size * 0.84;
    targetContext.drawImage(brandLogo, centerX - innerSize / 2, logoCenterY - innerSize / 2, innerSize, innerSize);
  } else {
    targetContext.fillStyle = '#8b11d4';
    targetContext.font = '700 72px "Space Grotesk", sans-serif';
    targetContext.textAlign = 'center';
    targetContext.fillText('R', centerX, logoCenterY + 25);
  }
  targetContext.restore();

  targetContext.textAlign = 'center';
  targetContext.fillStyle = '#ff83e4';
  targetContext.font = '700 24px Inter, sans-serif';
  targetContext.fillText('RITMIXEL', centerX, 880);
  targetContext.fillStyle = '#c9bdd8';
  targetContext.font = '600 19px Inter, sans-serif';
  targetContext.fillText('UM ANO NA SUA FREQUÊNCIA', centerX, 944);
  targetContext.fillStyle = '#fbf7ff';
  targetContext.font = '700 53px "Space Grotesk", sans-serif';
  targetContext.fillText('RETROSPECTIVA', centerX, 1027);
  const yearGradient = targetContext.createLinearGradient(centerX - 145, 0, centerX + 145, 0);
  yearGradient.addColorStop(0, '#ff83e4');
  yearGradient.addColorStop(0.52, '#f8f3ff');
  yearGradient.addColorStop(1, '#b9a2ff');
  targetContext.fillStyle = yearGradient;
  targetContext.font = '700 126px "Space Grotesk", sans-serif';
  targetContext.fillText(String(year), centerX, 1154);
  targetContext.fillStyle = 'rgba(230, 216, 244, .78)';
  targetContext.font = '500 18px Inter, sans-serif';
  targetContext.fillText('SEUS MOMENTOS. SEU RITMO.', centerX, 1210);
  targetContext.textAlign = 'left';
  targetContext.restore();
}

function drawAnimatedPoster(targetContext, targetCanvas, phase, poster = posterBaseCanvas) {
  const scale = targetCanvas.width / ART_WIDTH;
  const progress = clamp01(phase);
  targetContext.setTransform(1, 0, 0, 1, 0, 0);
  targetContext.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
  targetContext.setTransform(scale, 0, 0, scale, 0, 0);

  drawOpeningBackdrop(targetContext);
  const reveal = easeOutCubic(clamp01((progress - 0.30) / 0.46));
  const revealHeight = Math.ceil(ART_HEIGHT * reveal);
  const outro = easeOutCubic(clamp01((progress - 0.86) / 0.14));
  const posterOpacity = 1 - outro;
  if (revealHeight > 0 && posterOpacity > 0) {
    targetContext.save();
    targetContext.globalAlpha = posterOpacity;
    targetContext.beginPath();
    targetContext.rect(0, 0, ART_WIDTH, revealHeight);
    targetContext.clip();
    targetContext.drawImage(poster, 0, 0, ART_WIDTH, ART_HEIGHT);
    targetContext.restore();
  }

  const introFadeOut = 1 - easeOutCubic(clamp01((progress - 0.28) / 0.16));
  const introFadeIn = easeOutCubic(clamp01((progress - 0.86) / 0.14));
  drawOpeningOverlay(targetContext, progress, current.year, Math.max(introFadeOut, introFadeIn));
}

function playPreviewAnimation() {
  if (!canvas || !ctx || !posterBaseCanvas.width || retrospectiveModal?.hidden) return;
  cancelPreviewAnimation();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    restoreStaticPoster();
    return;
  }
  const start = performance.now();
  const duration = GIF_FRAME_COUNT * GIF_FRAME_DELAY;
  const frame = (now) => {
    if (retrospectiveModal?.hidden) {
      previewFrameId = 0;
      restoreStaticPoster();
      return;
    }
    const progress = Math.min(1, (now - start) / duration);
    drawAnimatedPoster(ctx, canvas, progress);
    if (progress < 1) previewFrameId = requestAnimationFrame(frame);
    else {
      previewFrameId = 0;
      restoreStaticPoster();
    }
  };
  previewFrameId = requestAnimationFrame(frame);
}

if (retrospectiveModal) {
  const modalObserver = new MutationObserver(() => {
    if (retrospectiveModal.hidden) {
      cancelPreviewAnimation();
      restoreStaticPoster();
    } else playPreviewAnimation();
  });
  modalObserver.observe(retrospectiveModal, { attributes: true, attributeFilter: ['hidden'] });
}

async function downloadAnimatedGif() {
  if (!canvas || !ctx || !gifDownload) return;
  gifDownload.disabled = true;
  download.disabled = true;
  if (yearSelect) yearSelect.disabled = true;
  if (gifStatus) gifStatus.textContent = 'Preparando a animação…';
  try {
    await logoReady;
    cancelPreviewAnimation();
    drawRetrospective(current);

    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.width = ART_WIDTH;
    sourceCanvas.height = ART_HEIGHT;
    sourceCanvas.getContext('2d').drawImage(posterBaseCanvas, 0, 0);

    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = GIF_WIDTH;
    frameCanvas.height = GIF_HEIGHT;
    const frameContext = frameCanvas.getContext('2d', { willReadFrequently: true });
    const encoder = GIFEncoder({ initialCapacity: 1024 * 1024 });
    let palette;

    for (let index = 0; index < GIF_FRAME_COUNT; index += 1) {
      drawAnimatedPoster(frameContext, frameCanvas, index / GIF_FRAME_COUNT, sourceCanvas);
      const frame = frameContext.getImageData(0, 0, GIF_WIDTH, GIF_HEIGHT);
      if (!palette) palette = quantize(frame.data, 256, { format: 'rgb565' });
      const indexed = applyPalette(frame.data, palette, 'rgb565');
      encoder.writeFrame(indexed, GIF_WIDTH, GIF_HEIGHT, {
        ...(index === 0 ? { palette, repeat: 0 } : {}),
        delay: GIF_FRAME_DELAY,
      });
      if (gifStatus && (index === 0 || (index + 1) % 4 === 0)) {
        gifStatus.textContent = `Codificando GIF (${index + 1}/${GIF_FRAME_COUNT})…`;
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    encoder.finish();
    const blob = new Blob([encoder.bytes()], { type: 'image/gif' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ritmixel-retrospectiva-${current.year}.gif`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    if (gifStatus) gifStatus.textContent = `GIF salvo · ${GIF_WIDTH} × ${GIF_HEIGHT} · ${(blob.size / (1024 * 1024)).toFixed(1)} MB.`;
  } catch (error) {
    console.error('Não foi possível gerar o GIF da retrospectiva.', error);
    if (gifStatus) gifStatus.textContent = 'Não foi possível gerar o GIF. Tente novamente.';
  } finally {
    gifDownload.disabled = false;
    download.disabled = false;
    if (yearSelect) yearSelect.disabled = false;
    restoreStaticPoster();
  }
}

export function setRetrospectiveYearOptions(years) {
  if (!yearSelect) return;
  const currentYear = new Date().getFullYear();
  const values = [...new Set([currentYear, ...years.map(Number).filter(Number.isInteger)])].sort((a, b) => b - a);
  yearSelect.innerHTML = values.map((year) => `<option value="${year}">${year}</option>`).join('');
  yearSelect.value = String(values.includes(Number(current.year)) ? current.year : currentYear);
}

download?.addEventListener('click', async () => {
  if (!canvas) return;
  await logoReady;
  cancelPreviewAnimation();
  drawRetrospective(current);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = `ritmixel-retrospectiva-${current.year}.png`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
});

gifDownload?.addEventListener('click', downloadAnimatedGif);

drawRetrospective(current);
