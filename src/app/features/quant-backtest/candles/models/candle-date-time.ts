const DATETIME_LOCAL_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?Z?$/;

export function datetimeLocalToUtcIso(value: string): string {
  const match = DATETIME_LOCAL_PATTERN.exec(value.trim());
  if (!match) {
    return '';
  }

  const [, year, month, day, hour, minute, second = '00', fraction = ''] = match;
  const numericDate = new Date(
    Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second),
    ),
  );

  if (
    numericDate.getUTCFullYear() !== Number(year) ||
    numericDate.getUTCMonth() !== Number(month) - 1 ||
    numericDate.getUTCDate() !== Number(day) ||
    numericDate.getUTCHours() !== Number(hour) ||
    numericDate.getUTCMinutes() !== Number(minute) ||
    numericDate.getUTCSeconds() !== Number(second)
  ) {
    return '';
  }

  return `${year}-${month}-${day}T${hour}:${minute}:${second}${fraction ? `.${fraction}` : ''}Z`;
}

export function utcIsoToDatetimeLocal(value: string): string {
  const match = DATETIME_LOCAL_PATTERN.exec(value.trim());
  if (!match) {
    return '';
  }
  const [, year, month, day, hour, minute] = match;
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

export function normalizeDateToUtcIso(value: Date | string | null | undefined): string {
  if (!value) {
    return '';
  }
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? '' : value.toISOString();
  }
  return datetimeLocalToUtcIso(value);
}
