// Birth year establishes only the youngest possible age; match server UTC bounds.
export const maxBirthYear = (now = new Date()) => now.getUTCFullYear() - 17;
export const minBirthYear = (now = new Date()) => now.getUTCFullYear() - 111;
export function birthYearBand(value, now = new Date()) {
  if (!/^\d{4}$/.test(String(value))) return null;
  const year = Number(value), age = now.getUTCFullYear() - year - 1;
  if (age < 16 || age > 110) return null;
  return age < 18 ? '16-17' : '18+';
}
