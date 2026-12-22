export function splitListeningInterval(startMs, endMs) {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return { seconds: 0, byYear: {}, byMonth: {} };
  }

  let remaining = Math.floor((endMs - startMs) / 1000);
  let cursor = startMs;
  const seconds = remaining;
  const byYear = {};
  const byMonth = {};

  while (remaining > 0) {
    const date = new Date(cursor);
    if (Number.isNaN(date.getTime())) break;
    const year = date.getFullYear();
    const month = date.getMonth();
    const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    const nextMonth = new Date(year, month + 1, 1).getTime();
    const availableInMonth = Math.floor((nextMonth - cursor) / 1000);

    if (availableInMonth <= 0) {
      cursor = nextMonth;
      continue;
    }

    const chunk = Math.min(remaining, availableInMonth);
    byYear[String(year)] = (byYear[String(year)] || 0) + chunk;
    byMonth[monthKey] = (byMonth[monthKey] || 0) + chunk;
    cursor += chunk * 1000;
    remaining -= chunk;
  }

  return { seconds: seconds - remaining, byYear, byMonth };
}
