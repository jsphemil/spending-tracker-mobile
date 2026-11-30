// Christmas edition (5.2.1): the festive touches show from 24 December to
// 2 January, by the device's own date, and switch off by themselves — no
// release is needed to take them down. Only looks change; no figure does.
export function isChristmasSeason(now: Date = new Date()): boolean {
  const month = now.getMonth(); // 0-based: 11 = December, 0 = January
  const day = now.getDate();
  return (month === 11 && day >= 24) || (month === 0 && day <= 2);
}
