import type {RestaurantProp, WorldBounds, WorldPoint} from './worldTypes.js';

export const WORLD_BOUNDS:WorldBounds={x:110,y:0,width:1450,height:940};
export const WORLD_SIZE={width:1660,height:1020};

// Shared world positions. These are layout anchors, not an implemented navigation system.
export const restaurantLayout={
  entrance:{x:1430,y:608},
  pickup:{x:917,y:555},
  kitchenPassage:{x:784,y:610},
  aisle:[{x:1430,y:608},{x:1340,y:655},{x:1130,y:620},{x:900,y:660},{x:784,y:610}] as WorldPoint[],
  floor:[{x:150,y:339},{x:630,y:174},{x:1510,y:650},{x:1030,y:887}] as WorldPoint[],
  props:[
    {id:'pickup-counter',kind:'counter',x:904,y:568},
    {id:'window-bench',kind:'bench',x:1285,y:565},
    {id:'bench-plant',kind:'plant',x:1185,y:506},
    {id:'table-one-back',kind:'chair',x:963,y:645,facing:1},
    {id:'table-one',kind:'table',x:1024,y:687},
    {id:'table-one-front',kind:'chair',x:1085,y:731,facing:-1},
    {id:'table-two-back',kind:'chair',x:1144,y:666,facing:1},
    {id:'table-two',kind:'table',x:1205,y:708},
    {id:'table-two-front',kind:'chair',x:1266,y:752,facing:-1}
  ] as RestaurantProp[]
};

/** Provisional dining props: same world units and material palette as the kitchen. */
export class Restaurant {
  polygon(c:CanvasRenderingContext2D,points:number[][],fill:string,stroke?:string){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
    c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke()}
  }
  line(c:CanvasRenderingContext2D,a:number[],b:number[],color:string,width=3){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();
  }
  ellipse(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,color:string){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
  }
  draw(c:CanvasRenderingContext2D){
    for(const prop of [...restaurantLayout.props].sort((a,b)=>a.y-b.y)){
      c.save();c.translate(prop.x,prop.y);
      if(prop.kind==='table')this.table(c);
      if(prop.kind==='chair')this.chair(c,prop.facing||1);
      if(prop.kind==='counter')this.counter(c);
      if(prop.kind==='bench')this.bench(c);
      if(prop.kind==='plant')this.plant(c);
      c.restore();
    }
    c.fillStyle='#d7c7a2';c.font='12px Georgia';
    c.fillText('DINING',1090,867);c.fillText('ENTRANCE',1400,668);
  }
  table(c:CanvasRenderingContext2D){
    this.ellipse(c,0,5,79,25,'#19291f44');
    for(const [x,y] of [[-56,-1],[6,21],[57,-6],[-4,-30]])this.line(c,[x,y-38],[x,y+9],'#4c4030',6);
    const top=[[-77,-47],[-9,-80],[77,-40],[9,-7]];
    this.polygon(c,[[-77,-47],[9,-7],[9,0],[-77,-40]],'#735737');
    this.polygon(c,[[9,-7],[77,-40],[77,-33],[9,0]],'#51452f');
    this.polygon(c,top,'#a08355','#c0a477');
    this.line(c,[-48,-48],[20,-17],'#c7a66b',1);
    this.ellipse(c,-21,-49,13,6,'#d4cbb0');this.ellipse(c,26,-32,13,6,'#d4cbb0');
    this.ellipse(c,2,-47,6,3,'#667857');
  }
  chair(c:CanvasRenderingContext2D,facing:number){
    this.ellipse(c,0,6,27,11,'#17291d44');
    for(const [x,y] of [[-21,-6],[3,6],[23,-3]])this.line(c,[x,y-25],[x,y+10],'#544730',4);
    this.polygon(c,[[-27,-26],[-1,-39],[28,-25],[2,-12]],'#8e764f','#b09a6d');
    const y=facing===1?-39:-12;
    this.line(c,[-23,y],[-23,y-31],'#6f5a3c',4);this.line(c,[3,y+11],[3,y-20],'#6f5a3c',4);
    this.line(c,[-23,y-28],[3,y-17],'#9f875a',7);
  }
  counter(c:CanvasRenderingContext2D){
    this.ellipse(c,0,5,115,27,'#17291d44');
    this.polygon(c,[[-100,-15],[68,-96],[68,-27],[-100,54]],'#60694d');
    this.polygon(c,[[68,-96],[110,-72],[110,-3],[68,-27]],'#414f3c');
    this.polygon(c,[[-108,-19],[66,-103],[117,-76],[-57,9]],'#a98c5c','#c8b180');
    this.line(c,[-92,-5],[60,-78],'#c5b68a',2);
    this.ellipse(c,-16,-52,19,8,'#d6ccb0');this.ellipse(c,5,-62,19,8,'#d6ccb0');
    c.fillStyle='#d3c7a5';c.font='12px Georgia';c.fillText('PICKUP',-56,9);
  }
  bench(c:CanvasRenderingContext2D){
    this.line(c,[-62,-15],[-62,17],'#494834',6);this.line(c,[53,35],[53,58],'#494834',6);
    this.polygon(c,[[-75,-30],[-50,-43],[80,21],[56,34]],'#a28a59','#bda476');
    this.polygon(c,[[-75,-30],[56,34],[56,42],[-75,-22]],'#66553b');
    this.polygon(c,[[-68,-29],[62,35],[62,3],[-68,-61]],'#748064','#a4ab84');
  }
  plant(c:CanvasRenderingContext2D){
    this.polygon(c,[[-17,-20],[17,-20],[11,10],[-10,10]],'#956b4d');
    this.ellipse(c,0,-20,17,6,'#48583a');
    for(let i=0;i<5;i++){const x=Math.sin(i*2.5)*24;this.line(c,[0,-20],[x,-50-i%2*15],'#647c49',3);this.ellipse(c,x,-50-i%2*15,12,5,'#7c8e5e')}
  }
}
