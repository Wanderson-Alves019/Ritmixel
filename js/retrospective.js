const canvas = document.querySelector('#retrospective-canvas');
const ctx = canvas?.getContext('2d');
const download = document.querySelector('#retrospective-download');
const yearSelect = document.querySelector('#retrospective-year');
const brandLogo = new Image();
let current = {
  year: new Date().getFullYear(), minutes: 0, totalMinutes: 0,
  videoPlays: 0, memberDays: 0, displayName: '', tracks: [],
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

function drawMetricCard(x, y, width, label, value, detail) {
  ctx.fillStyle = 'rgba(255,255,255,.075)';
  roundedRect(ctx, x, y, width, 150, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#b8a7ca'; ctx.font = '600 18px Inter, sans-serif'; ctx.fillText(label, x + 24, y + 38);
  ctx.fillStyle = '#fbf7ff'; ctx.font = '700 39px "Space Grotesk", sans-serif'; ctx.fillText(value, x + 24, y + 91);
  ctx.fillStyle = '#c9bdd8'; ctx.font = '500 16px Inter, sans-serif'; ctx.fillText(detail, x + 24, y + 122);
}

export function drawRetrospective(data) {
  if (!ctx || !canvas) return;
  current = { ...current, ...data };
  const { year, minutes, totalMinutes, videoPlays, memberDays, displayName, tracks } = current;
  const gradient = ctx.createLinearGradient(0, 0, 900, 1400);
  gradient.addColorStop(0, '#130c22'); gradient.addColorStop(.55, '#291041'); gradient.addColorStop(1, '#081725');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 900, 1400);

  const glow = ctx.createRadialGradient(760, 40, 8, 760, 40, 470);
  glow.addColorStop(0, 'rgba(235, 29, 207, .24)'); glow.addColorStop(1, 'rgba(235, 29, 207, 0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 900, 520);

  ctx.fillStyle = '#fbf7ff';
  roundedRect(ctx, 62, 46, 82, 82, 22); ctx.fill();
  if (brandLogo.complete && brandLogo.naturalWidth) ctx.drawImage(brandLogo, 68, 52, 70, 70);
  else {
    ctx.fillStyle = '#8b11d4'; ctx.font = '700 38px "Space Grotesk", sans-serif'; ctx.fillText('R', 89, 101);
  }
  ctx.fillStyle = '#ff83e4'; ctx.font = '700 20px Inter, sans-serif'; ctx.fillText('RITMIXEL', 166, 78);
  ctx.fillStyle = '#c2b8d1'; ctx.font = '500 15px Inter, sans-serif'; ctx.fillText('SUA RETROSPECTIVA MUSICAL', 166, 105);

  ctx.fillStyle = '#f8f3ff'; ctx.font = '700 86px "Space Grotesk", sans-serif'; ctx.fillText(String(year), 62, 238);
  const subtitle = displayName ? `UM ANO NA SUA FREQUÊNCIA, ${displayName.toLocaleUpperCase('pt-BR').slice(0, 24)}` : 'UM ANO NA SUA FREQUÊNCIA';
  ctx.fillStyle = '#b9aecb'; ctx.font = '600 18px Inter, sans-serif'; ctx.fillText(subtitle, 68, 278);

  ctx.fillStyle = 'rgba(255,255,255,.075)';
  roundedRect(ctx, 58, 322, 784, 226, 28); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ff80df'; ctx.font = '700 17px Inter, sans-serif'; ctx.fillText('TEMPO DE ESCUTA NO ANO', 92, 371);
  ctx.fillStyle = '#fffaff'; ctx.font = '700 84px "Space Grotesk", sans-serif'; ctx.fillText(Number(minutes || 0).toLocaleString('pt-BR'), 88, 465);
  ctx.fillStyle = '#d6c9e1'; ctx.font = '600 22px Inter, sans-serif'; ctx.fillText('minutos de música no Ritmixel', 94, 508);

  drawMetricCard(58, 586, 380, 'FAIXAS EM PLAY', Number(videoPlays || 0).toLocaleString('pt-BR'), 'links individuais reproduzidos');
  drawMetricCard(462, 586, 380, 'NA SUA JORNADA', memberDuration(Math.max(0, Number(memberDays) || 0)), 'no Ritmixel');
  ctx.fillStyle = 'rgba(255,255,255,.055)'; roundedRect(ctx, 58, 762, 784, 88, 20); ctx.fill();
  ctx.fillStyle = '#d1c5df'; ctx.font = '600 16px Inter, sans-serif'; ctx.fillText('TEMPO TOTAL DE ESCUTA', 84, 798);
  const totalHours = Math.floor((Number(totalMinutes) || 0) / 60);
  const totalRemainder = (Number(totalMinutes) || 0) % 60;
  ctx.fillStyle = '#f8f3ff'; ctx.font = '700 26px "Space Grotesk", sans-serif';
  ctx.fillText(`${totalHours.toLocaleString('pt-BR')} h ${totalRemainder} min`, 84, 831);

  ctx.fillStyle = '#ff80df'; ctx.font = '700 19px Inter, sans-serif'; ctx.fillText('SUAS FAIXAS EM REPEAT', 64, 914);
  ctx.fillStyle = '#9e93b1'; ctx.font = '500 14px Inter, sans-serif'; ctx.fillText('As que você mais reproduziu neste ano', 64, 940);
  const ranked = (tracks || []).slice(0, 5);
  if (!ranked.length) {
    ctx.fillStyle = 'rgba(255,255,255,.06)'; roundedRect(ctx, 60, 970, 780, 82, 18); ctx.fill();
    ctx.fillStyle = '#c4b8d2'; ctx.font = '500 18px Inter, sans-serif'; ctx.fillText('Sua lista vai aparecer conforme você ouvir faixas.', 84, 1018);
  } else {
    ranked.forEach((track, index) => {
      const y = 990 + index * 76;
      ctx.fillStyle = 'rgba(255,255,255,.065)'; roundedRect(ctx, 60, y - 34, 780, 60, 17); ctx.fill();
      ctx.fillStyle = '#ff83e4'; ctx.font = '700 20px Inter, sans-serif'; ctx.fillText(String(index + 1).padStart(2, '0'), 82, y + 4);
      ctx.fillStyle = '#f7f1ff'; ctx.font = '600 19px Inter, sans-serif'; ctx.fillText((track.title || track.videoId || 'Vídeo').slice(0, 41), 139, y + 4);
      ctx.fillStyle = '#c9bdd8'; ctx.font = '700 16px Inter, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(`${track.count}×`, 812, y + 4); ctx.textAlign = 'left';
    });
  }
  ctx.fillStyle = '#9e93b1'; ctx.font = '500 15px Inter, sans-serif'; ctx.fillText('Ritmixel · seu espaço, seu ritmo.', 64, 1360);
}

export function setRetrospectiveYearOptions(years) {
  if (!yearSelect) return;
  const currentYear = new Date().getFullYear();
  const values = [...new Set([currentYear, ...years.map(Number).filter(Number.isInteger)])].sort((a, b) => b - a);
  yearSelect.innerHTML = values.map((year) => `<option value="${year}">${year}</option>`).join('');
  yearSelect.value = String(current.year || currentYear);
}

download?.addEventListener('click', async () => {
  if (!canvas) return;
  await logoReady;
  drawRetrospective(current);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = `ritmixel-retrospectiva-${current.year}.png`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
});

drawRetrospective(current);
