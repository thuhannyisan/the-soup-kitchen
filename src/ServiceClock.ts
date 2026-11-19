export const SERVICE_DAY={start:6*60,open:7*60,close:24*60,secondsPerMinute:5};
export const RUSH_WINDOWS=[[10*60,12*60],[18*60,21*60]];
export function isRushMinute(minute:number){return RUSH_WINDOWS.some(([start,end])=>minute>=start&&minute<end);}
export const ARRIVAL_TIMING={normal:{min:5,usual:[15,45],max:60},rush:{min:0,usual:[5,30],max:60}};

/** 80% of gaps fall in the usual range; the remaining tails allow quiet spells
 * and near-simultaneous rush arrivals without exceeding one game hour. */
export function arrivalDelay(minute:number,random=Math.random){
  const timing=isRushMinute(minute)?ARRIVAL_TIMING.rush:ARRIVAL_TIMING.normal,r=random();
  const [min,max]=r<.1?[timing.min,timing.usual[0]]:r<.9?timing.usual:[timing.usual[1],timing.max];
  return min+random()*(max-min);
}
export class ServiceClock {
  timelineMinutes=SERVICE_DAY.start;
  get minutes(){return this.timelineMinutes>=SERVICE_DAY.close-1e-7?SERVICE_DAY.close:this.timelineMinutes;}
  set minutes(value:number){this.timelineMinutes=value;}
  get canOpenShop(){return this.timelineMinutes<SERVICE_DAY.open;}
  openShop(){if(!this.canOpenShop)return false;this.timelineMinutes=SERVICE_DAY.open;return true;}
  get open(){return this.minutes>=SERVICE_DAY.open&&this.minutes<SERVICE_DAY.close;}
  get rush(){return this.open&&isRushMinute(this.minutes);}
  get phase(){return this.minutes<SERVICE_DAY.open?'Prep':this.minutes>=SERVICE_DAY.close?'Closed':this.rush?this.minutes<12*60?'Lunch rush':'Dinner rush':'Open';}
  get label(){const m=Math.min(SERVICE_DAY.close,Math.floor(this.minutes+1e-7));return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;}
  // Display and admissions stop at midnight; already served guests still get
  // their full dining time and can finish walking out after closing.
  update(seconds:number){if(Number.isFinite(seconds)&&seconds>0)this.timelineMinutes+=seconds/SERVICE_DAY.secondsPerMinute;}
}
