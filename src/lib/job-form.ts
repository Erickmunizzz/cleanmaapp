export function newJobChecklist() {
  return ["Empty bins", "Vacuum floors", "Clean toilets", "Wipe surfaces", "Restock supplies"]
    .map((label) => ({ label, done: false }));
}

export function jobSiteCoordinates(latitude: string, longitude: string) {
  const lat = latitude.trim();
  const lng = longitude.trim();
  if (Boolean(lat) !== Boolean(lng)) throw new Error("Enter both site coordinates.");
  if (!lat || !lng) return { site_latitude: null, site_longitude: null };
  const site_latitude = Number(lat);
  const site_longitude = Number(lng);
  if (!Number.isFinite(site_latitude) || !Number.isFinite(site_longitude)
    || Math.abs(site_latitude) > 90 || Math.abs(site_longitude) > 180) {
    throw new Error("Enter valid site latitude and longitude.");
  }
  return { site_latitude, site_longitude };
}

const londonWallClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function londonJobInstant(date: string, time: string) {
  const input = date + "T" + time + ":00.000Z";
  const target = Date.parse(input);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(date + "T" + time)
    || !Number.isFinite(target) || new Date(target).toISOString() !== input) {
    throw new Error("Enter a valid scheduled date and time.");
  }

  // London is either UTC or UTC+1. Preserve the calendar's existing choice of
  // the later instant in the repeated autumn hour, and reject the skipped hour.
  for (const candidate of [target, target - 3_600_000]) {
    const instant = new Date(candidate);
    const parts = londonWallClock.formatToParts(instant);
    const get = (name: string) => parts.find(part => part.type === name)?.value;
    if (date === get("year") + "-" + get("month") + "-" + get("day")
      && time === get("hour") + ":" + get("minute")) return instant.toISOString();
  }
  throw new Error("This time does not exist in Europe/London. Choose another time.");
}
