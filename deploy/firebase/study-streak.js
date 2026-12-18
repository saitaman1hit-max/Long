const dayMilliseconds = 24 * 60 * 60 * 1000;
const vietnamOffset = 7 * 60 * 60 * 1000;

export function studyDay(time) {
  return Math.floor((time + vietnamOffset) / dayMilliseconds) * dayMilliseconds;
}

export function studyStreakState(streak, now = Date.now()) {
  const today = studyDay(now);
  const activeToday = streak?.day === today;
  const days = activeToday || streak?.day === today - dayMilliseconds ? streak.days : 0;
  return { days, activeToday, nextDay: today + dayMilliseconds - vietnamOffset };
}
