export type RouteStop = {
  id: string;
  title: string;
  scheduled_date: string;
  staff_id: string;
  customer: string;
  cleaner: string;
  latitude: number | null;
  longitude: number | null;
};
type Located = RouteStop & { latitude: number; longitude: number };
const valid = (s: RouteStop): s is Located =>
  typeof s.latitude === "number" && Number.isFinite(s.latitude) && Math.abs(s.latitude) <= 90 &&
  typeof s.longitude === "number" && Number.isFinite(s.longitude) && Math.abs(s.longitude) <= 180;
const radians = (value: number) => value * Math.PI / 180;
export function straightLineKm(a: Located, b: Located) {
  const deltaLat = radians(b.latitude-a.latitude), deltaLon = radians(b.longitude-a.longitude);
  const midpoint = Math.sin(deltaLat/2)**2 + Math.cos(radians(a.latitude))*Math.cos(radians(b.latitude))*Math.sin(deltaLon/2)**2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1,Math.max(0,midpoint))));
}
function length(path: Located[]) {
  return path.reduce((total,stop,index)=>index ? total+straightLineKm(path[index-1]!,stop) : total,0);
}
export function suggestBranchRoute(stops: RouteStop[]) {
  const ordered=[...stops].sort((a,b)=>Date.parse(a.scheduled_date)-Date.parse(b.scheduled_date) || a.id.localeCompare(b.id));
  const located=ordered.filter(valid);
  const missing=ordered.filter(stop=>!valid(stop));
  if (missing.length || located.length<3) return {ordered, suggested:null, missing, comparison:null};
  // Keep the first booked stop. Greedy geographic ordering is advisory only;
  // never propose a worse distance than the current rota, or modify bookings.
  const queue=located.slice(1);
  const suggested=[located[0]!];
  while(queue.length){
    let best=0;
    const last=suggested[suggested.length-1]!;
    for(let i=1;i<queue.length;i++) if(straightLineKm(last,queue[i]!) < straightLineKm(last,queue[best]!)) best=i;
    suggested.push(queue.splice(best,1)[0]!);
  }
  const baseline=length(located), estimate=length(suggested);
  if(baseline-estimate<0.1) return {ordered,suggested:null,missing,comparison:{baseline,estimate:baseline}};
  return {ordered,suggested,missing,comparison:{baseline,estimate}};
}
