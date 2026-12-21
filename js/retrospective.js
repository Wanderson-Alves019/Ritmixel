const canvas = document.querySelector('#retrospective-canvas');
const ctx = canvas?.getContext('2d');
const download = document.querySelector('#retrospective-download');
const yearSelect = document.querySelector('#retrospective-year');
let current = { year: new Date().getFullYear(), minutes: 0, videoPlays: 0, tracks: [] };
const initials = (s='') => [...s.trim()].slice(0, 1).join('').toUpperCase() || 'R';
export function drawRetrospective(data) {
  if (!ctx) return;
  current = { ...current, ...data };
  const { year, minutes, videoPlays, tracks } = current;
  const g = ctx.createLinearGradient(0, 0, 900, 1200);
  g.addColorStop(0, '#171024'); g.addColorStop(.55, '#251039'); g.addColorStop(1, '#091525');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 900, 1200);
  ctx.fillStyle = '#ff72dd'; ctx.font = '700 25px Inter, sans-serif'; ctx.fillText('RITMIXEL  /  SUA RETROSPECTIVA', 64, 86);
  ctx.fillStyle = '#f7f2ff'; ctx.font = '700 82px "Space Grotesk", sans-serif'; ctx.fillText(String(year), 60, 190);
  ctx.fillStyle = '#a9a0bc'; ctx.font = '500 26px Inter, sans-serif'; ctx.fillText('UM ANO NA SUA FREQUÊNCIA', 66, 238);
  ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.roundRect(58, 300, 784, 210, 26); ctx.fill();
  ctx.fillStyle = '#f8f4ff'; ctx.font = '700 77px "Space Grotesk", sans-serif'; ctx.fillText(Number(minutes).toLocaleString('pt-BR'), 88, 406);
  ctx.fillStyle = '#ff8be0'; ctx.font = '600 28px Inter, sans-serif'; ctx.fillText('MINUTOS OUVINDO', 92, 462);
  ctx.fillStyle = '#f8f4ff'; ctx.font = '700 48px "Space Grotesk", sans-serif'; ctx.fillText(Number(videoPlays).toLocaleString('pt-BR'), 92, 606);
  ctx.fillStyle = '#bcb2cd'; ctx.font = '500 22px Inter, sans-serif'; ctx.fillText('reproduções de links de vídeo', 94, 647);
  ctx.fillStyle = '#ff72dd'; ctx.font = '700 20px Inter, sans-serif'; ctx.fillText('SUAS FAIXAS EM REPEAT', 66, 723);
  (tracks || []).slice(0, 5).forEach((track, i) => {
    const y = 780 + i * 72;
    ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.roundRect(62, y-34, 776, 58, 15); ctx.fill();
    ctx.fillStyle = '#ff72dd'; ctx.font = '700 22px Inter, sans-serif'; ctx.fillText(String(i+1).padStart(2,'0'), 82, y+3);
    ctx.fillStyle = '#f5f0ff'; ctx.font = '600 21px Inter, sans-serif'; ctx.fillText((track.title || track.videoId || 'Vídeo').slice(0, 44), 135, y+3);
    ctx.fillStyle = '#a9a0bc'; ctx.font = '500 17px Inter, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(`${track.count}x`, 810, y+3); ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#a9a0bc'; ctx.font = '500 17px Inter, sans-serif'; ctx.fillText('Ritmixel · seu espaço, seu ritmo.', 66, 1145);
}
export function setRetrospectiveYearOptions(years) {
  if (!yearSelect) return;
  const currentYear = new Date().getFullYear();
  const values = [...new Set([currentYear, ...years.map(Number).filter(Number.isInteger)])].sort((a,b)=>b-a);
  yearSelect.innerHTML = values.map(y => `<option value="${y}">${y}</option>`).join('');
  yearSelect.value = String(current.year || currentYear);
}
download?.addEventListener('click', () => {
  if (!canvas) return;
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `ritmixel-retrospectiva-${current.year}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, 'image/png');
});

drawRetrospective(current);
