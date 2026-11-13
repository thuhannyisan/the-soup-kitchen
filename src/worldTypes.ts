export type WorldPoint = {x:number;y:number};
export type WorldBounds = WorldPoint & {width:number;height:number};
export type RestaurantProp = WorldPoint & {
  id:string;
  kind:'table'|'chair'|'counter'|'bench'|'plant';
  facing?:1|-1;
};
