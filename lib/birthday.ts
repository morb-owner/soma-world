export type CairoClock = { year: number; month: number; day: number; hour: number; minute: number; second: number };

export function getCairoClock(date: Date = new Date()): CairoClock {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const value = (key: string) => Number(parts.find((part) => part.type === key)?.value ?? 0);
  return { year: value("year"), month: value("month"), day: value("day"), hour: value("hour"), minute: value("minute"), second: value("second") };
}

function offsetAt(instant: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(instant);
  const get = (key: string) => Number(parts.find((part) => part.type === key)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - instant.getTime();
}

export function cairoLocalToUtc(year: number, month: number, day: number, hour = 0, minute = 0, second = 0): Date {
  const wanted = Date.UTC(year, month - 1, day, hour, minute, second);
  let guess = wanted;
  for (let index = 0; index < 4; index += 1) guess = wanted - offsetAt(new Date(guess));
  return new Date(guess);
}

function daysInMonth(year: number, monthOneBased: number) {
  return new Date(Date.UTC(year, monthOneBased, 0)).getUTCDate();
}

export function getBirthdaySnapshot(now: Date = new Date()) {
  const local = getCairoClock(now);
  const birthdayMonth = 1;
  const birthdayDay = 10;
  let years = local.year - 2014;
  let months = local.month - birthdayMonth;
  if (local.day < birthdayDay) months -= 1;
  if (months < 0) { years -= 1; months += 12; }
  const totalMonths = years * 12 + months;
  const anchorMonthIndex = 2014 + Math.floor(totalMonths / 12);
  const anchorMonth = (totalMonths % 12) + 1;
  const anchorDay = Math.min(birthdayDay, daysInMonth(anchorMonthIndex, anchorMonth));
  const anchor = cairoLocalToUtc(anchorMonthIndex, anchorMonth, anchorDay);
  const ageDays = Math.max(0, Math.floor((now.getTime() - anchor.getTime()) / 86_400_000));
  const birthdayMode = local.month === birthdayMonth && local.day === birthdayDay;
  const birthdayPassed = local.month > birthdayMonth || (local.month === birthdayMonth && local.day > birthdayDay);
  const targetYear = birthdayPassed || birthdayMode ? local.year + 1 : local.year;
  const nextBirthday = cairoLocalToUtc(targetYear, birthdayMonth, birthdayDay);
  const remainingSeconds = birthdayMode ? 0 : Math.max(0, Math.floor((nextBirthday.getTime() - now.getTime()) / 1000));
  const countdown = {
    days: Math.floor(remainingSeconds / 86_400),
    hours: Math.floor((remainingSeconds % 86_400) / 3_600),
    minutes: Math.floor((remainingSeconds % 3_600) / 60),
    seconds: remainingSeconds % 60,
  };
  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: ageDays,
    birthdayMode,
    nextBirthday,
    countdown,
    local,
  };
}
