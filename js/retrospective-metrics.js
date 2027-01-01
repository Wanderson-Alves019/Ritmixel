import { LISTENING_PERIOD_DEFINITIONS } from './listening-interval.js?v=20270101-8';

// Mesma definição usada na gravação (ver listening-interval.js): quatro
// blocos de 6 horas, madrugada 00h–06h. Não duplicar as fronteiras aqui.
const padHour = (hour) => `${String(hour).padStart(2, '0')}h`;
const PERIODS = LISTENING_PERIOD_DEFINITIONS.map(({ name, label, startHour, endHour }) => ({
  key: name,
  label,
  range: `${padHour(startHour)}–${padHour(endHour)}`,
}));

function nonNegativeNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}

function validDateKey(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const [year, month, day] = String(value).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function getDailyTotals(entries) {
  const totals = new Map();
  (Array.isArray(entries) ? entries : []).forEach((entry) => {
    if (!entry || !validDateKey(entry.date)) return;
    totals.set(entry.date, (totals.get(entry.date) || 0) + nonNegativeNumber(entry.seconds));
  });
  return totals;
}

function countLongestStreak(activeDates) {
  let longest = 0;
  let run = 0;
  let previousDay = null;
  for (const dateKey of activeDates) {
    const [year, month, day] = dateKey.split('-').map(Number);
    const dayNumber = Date.UTC(year, month - 1, day) / 86400000;
    run = previousDay !== null && dayNumber === previousDay + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previousDay = dayNumber;
  }
  return longest;
}

export function calculateRetrospectiveMetrics(data = {}) {
  const dailyTotals = getDailyTotals(data.dailyListening);
  const activeDates = [...dailyTotals.entries()]
    .filter(([, seconds]) => seconds >= 60)
    .map(([date]) => date)
    .sort();
  const periodSeconds = data.periodSeconds && typeof data.periodSeconds === 'object' ? data.periodSeconds : {};
  const periods = PERIODS.map(({ key, label, range }) => ({
    key,
    label,
    range,
    seconds: nonNegativeNumber(periodSeconds[key]),
  }));
  const periodTotalSeconds = periods.reduce((total, period) => total + period.seconds, 0);
  periods.forEach((period) => {
    period.percent = periodTotalSeconds ? Math.round((period.seconds / periodTotalSeconds) * 100) : 0;
  });
  const bestPeriod = periodTotalSeconds
    ? periods.reduce((best, period) => period.seconds > best.seconds ? period : best, periods[0])
    : null;

  const distinctVideos = Math.floor(nonNegativeNumber(data.distinctVideos));
  const videoPlays = Math.floor(nonNegativeNumber(data.videoPlays));
  const replays = Math.max(0, videoPlays - distinctVideos);
  const minutes = Math.floor(nonNegativeNumber(data.minutes));
  const streakDays = countLongestStreak(activeDates);
  const badges = [
    { id: 'explorer', name: 'Explorador', symbol: '✦', earned: distinctVideos >= 10, criterion: '10 vídeos distintos' },
    { id: 'repeat-fan', name: 'Fã de repetição', symbol: '↻', earned: replays >= 10, criterion: '10 repetições no ano' },
    { id: 'marathoner', name: 'Maratonista', symbol: '◷', earned: minutes >= 600, criterion: '600 min de escuta' },
    { id: 'steady-rhythm', name: 'Ritmo constante', symbol: '≈', earned: streakDays >= 7, criterion: '7 dias seguidos' },
  ];

  return {
    dailyTotals: Object.fromEntries(dailyTotals),
    activeDates,
    activeDays: activeDates.length,
    streakDays,
    periods,
    periodTotalSeconds,
    bestPeriod,
    distinctVideos,
    videoPlays,
    replays,
    minutes,
    badges,
    earnedBadges: badges.filter((badge) => badge.earned),
  };
}

export function getComparisonValues(comparison) {
  if (!comparison || typeof comparison !== 'object') return null;
  const readNumber = (value) => value === null || value === undefined || value === '' || !Number.isFinite(Number(value))
    ? null
    : Number(value);
  const year = readNumber(comparison.year);
  const previousYear = readNumber(comparison.previousYear);
  const previousMinutes = readNumber(comparison.previousMinutes);
  // buildAnnualListeningComparison (listening-interval.js) historicamente
  // emitia minutes/videoPlays/previousVideoPlays; os nomes canônicos são
  // currentMinutes/currentPlays/previousPlays. Aceitar os dois formatos
  // para nunca exibir "—"/zero por divergência de nome de campo.
  const currentMinutes = readNumber(comparison.currentMinutes) ?? readNumber(comparison.minutes);
  const previousPlays = readNumber(comparison.previousPlays) ?? readNumber(comparison.previousVideoPlays);
  const currentPlays = readNumber(comparison.currentPlays) ?? readNumber(comparison.videoPlays);
  const suppliedMinutesDelta = readNumber(comparison.minutesDelta);
  const suppliedPlaysDelta = readNumber(comparison.playsDelta);
  const minutesDelta = suppliedMinutesDelta ?? (previousMinutes !== null && currentMinutes !== null ? currentMinutes - previousMinutes : null);
  const playsDelta = suppliedPlaysDelta ?? (previousPlays !== null && currentPlays !== null ? currentPlays - previousPlays : null);
  return {
    year,
    previousYear,
    previousMinutes: previousMinutes === null ? null : Math.max(0, previousMinutes),
    currentMinutes: currentMinutes === null ? null : Math.max(0, currentMinutes),
    previousPlays: previousPlays === null ? null : Math.max(0, previousPlays),
    currentPlays: currentPlays === null ? null : Math.max(0, currentPlays),
    minutesDelta,
    playsDelta,
  };
}
