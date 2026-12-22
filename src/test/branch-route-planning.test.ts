import {it,expect} from "vitest";
import {suggestBranchRoute, type RouteStop} from "@/lib/branch-route-planning";
const item=(id:number,longitude:number|null):RouteStop=>({id:String(id),title:"Cleaning",scheduled_date:`2026-12-22T0${id}:00:00Z`,staff_id:"x",customer:"Fixture",cleaner:"Fixture",latitude:51,longitude});
it("finds a shorter geographic order without changing the original rota",()=>{
  const input=[item(1,0),item(2,1),item(3,.1),item(4,.2)];
  const result=suggestBranchRoute(input);
  expect(result.ordered.map(s=>s.id)).toEqual(["1","2","3","4"]);
  expect(result.suggested?.map(s=>s.id)).toEqual(["1","3","4","2"]);
  expect(result.comparison?.estimate).toBeLessThan(result.comparison!.baseline);
  expect(input.map(s=>s.id)).toEqual(["1","2","3","4"]);
});
it("does not invent coordinates or hide unmapped jobs",()=>{
  const result=suggestBranchRoute([item(1,0),item(2,1),item(3,null),item(4,.2)]);
  expect(result.suggested).toBeNull();expect(result.missing.map(s=>s.id)).toEqual(["3"]);expect(result.ordered).toHaveLength(4);
});
it("does not suggest an equal or worse order",()=>{
  expect(suggestBranchRoute([item(1,0),item(2,.1),item(3,.2)]).suggested).toBeNull();
});
