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
