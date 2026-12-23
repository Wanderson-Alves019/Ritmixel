const PERIODS = [
  { name: 'night', startHour: 0, endHour: 5 },
  { name: 'morning', startHour: 5, endHour: 12 },
  { name: 'afternoon', startHour: 12, endHour: 18 },
  { name: 'evening', startHour: 18, endHour: 24 },
];
const EMPTY_PERIOD_TOTALS = () => ({ night: 0, morning: 0, afternoon: 0, evening: 0 });

function formatLocalDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function emptyInterval() {
  return { seconds: 0, byYear: {}, byMonth: {}, byDate: {}, byPeriodByYear: {} };
}

/**
 * Divide segundos inteiros de escuta segundo o calendário e o relógio locais.
 * Nenhum horário do intervalo é retornado; apenas chaves de data e somas.
 */
export function splitListeningInterval(startMs, endMs) {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return emptyInterval();

  // Mantém o contrato anterior: frações inferiores a um segundo não são contabilizadas.
  let remaining = Math.floor((endMs - startMs) / 1000);
  if (!remaining) return emptyInterval();
  let cursor = startMs;
  const seconds = remaining;
  const byYear = {};
  const byMonth = {};
  const byDate = {};
  const byPeriodByYear = {};

  while (remaining > 0) {
    const date = new Date(cursor);
    if (Number.isNaN(date.getTime())) break;
    const year = date.getFullYear();
    const month = date.getMonth();
    const dateKey = formatLocalDate(date);
    const yearKey = String(year);
    const monthKey = `${yearKey}-${String(month + 1).padStart(2, '0')}`;
    const localHour = date.getHours();
    const period = PERIODS.find(({ startHour, endHour }) => localHour >= startHour && localHour < endHour);
    if (!period) break;

    // O próximo limite é um instante local (não uma duração fixa de 24 h),
    // portanto dias curtos/longos de DST são divididos sem deslocar o calendário.
    const nextPeriod = PERIODS.find(({ startHour }) => startHour > localHour);
    const nextBoundary = nextPeriod
      ? new Date(year, month, date.getDate(), nextPeriod.startHour, 0, 0, 0).getTime()
      : new Date(year, month, date.getDate() + 1, 0, 0, 0, 0).getTime();
    // Os segundos agregados são unidades inteiras ancoradas no início da flush.
    // Arredondar para cima mantém a unidade que começa antes da fronteira no
    // bucket correto e evita descartar intervalos curtos com milissegundos.
    const availableToBoundary = Math.ceil((nextBoundary - cursor) / 1000);
    if (availableToBoundary <= 0) break;

    const chunk = Math.min(remaining, availableToBoundary);
    byYear[yearKey] = (byYear[yearKey] || 0) + chunk;
    byMonth[monthKey] = (byMonth[monthKey] || 0) + chunk;
    byDate[dateKey] = (byDate[dateKey] || 0) + chunk;
    byPeriodByYear[yearKey] ||= EMPTY_PERIOD_TOTALS();
    byPeriodByYear[yearKey][period.name] += chunk;
    cursor += chunk * 1000;
    remaining -= chunk;
  }

  return { seconds: seconds - remaining, byYear, byMonth, byDate, byPeriodByYear };
}

/** Compara somente anos completos com cobertura rastreada desde 1º de janeiro. */
export function buildAnnualListeningComparison(year, {
  currentYear = new Date().getFullYear(),
  selectedStats,
  previousStats,
  listenSecondsByYear = {},
} = {}) {
  const selectedYear = Number(year);
  const previousYear = selectedYear - 1;
  const hasCoverageFromJanuary = (stats, statsYear) => typeof stats?.metricsCoverageStartDate === 'string'
    && stats.metricsCoverageStartDate <= `${statsYear}-01-01`;
  if (!Number.isInteger(selectedYear) || selectedYear >= currentYear
    || !hasCoverageFromJanuary(selectedStats, selectedYear)
    || !hasCoverageFromJanuary(previousStats, previousYear)) return null;

  const minutes = Math.floor((Number(listenSecondsByYear[String(selectedYear)]) || 0) / 60);
  const previousMinutes = Math.floor((Number(listenSecondsByYear[String(previousYear)]) || 0) / 60);
  const videoPlays = Number(selectedStats.videoPlays) || 0;
  const previousVideoPlays = Number(previousStats.videoPlays) || 0;
  return {
    year: selectedYear,
    previousYear,
    minutes,
    previousMinutes,
    videoPlays,
    previousVideoPlays,
    minutesDelta: minutes - previousMinutes,
    playsDelta: videoPlays - previousVideoPlays,
  };
}
