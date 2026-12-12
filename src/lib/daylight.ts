/** The island's sky follows the local clock: the sun is up from 6:00 until 19:00. */
export function isDaytime(now: Date = new Date()): boolean {
  const hour = now.getHours() + now.getMinutes() / 60;
  return hour >= 6 && hour < 19;
}
