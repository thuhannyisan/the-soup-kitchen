import {writeFileSync} from 'node:fs';
import {ingredients} from './src/ingredients.js';
const ellipse=(x,y,rx,ry,fill)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const path=(d,fill)=>`<path d="${d}" fill="${fill}"/>`;
const shapes={
 chicken:path('M25 39Q17 18 39 18Q58 19 53 37L69 47L78 43L85 48L81 56L73 55L68 62L60 56L46 43Q31 51 25 39','#d4aa91')+ellipse(36,29,11,7,'#e4c4a5'),
 beef:path('M15 38Q18 13 44 17Q56 10 74 25Q94 39 76 56Q58 70 33 57Q14 57 15 38','#b36e5a')+path('M25 35Q32 21 45 29L55 48L68 30L79 39L64 56L41 47Z','#ead0ad'),
 pork:path('M16 38Q20 17 44 21Q72 9 83 33Q91 56 65 60L33 57Q16 54 16 38','#d6a092')+ellipse(63,36,12,9,'#ead5b4')+ellipse(63,36,6,5,'#b28b69'),
 fish:path('M14 37L3 22L5 54Z','#687e7a')+path('M12 37Q43 2 84 34Q52 71 12 37','#9fb2a8')+path('M36 18L49 7L60 20M38 53L54 63L62 49','#7c9186')+ellipse(72,32,3,3,'#293f33'),
 shrimp:path('M72 22Q32 -1 16 30Q3 64 48 63L67 53L57 44L43 48Q23 50 29 32Q39 17 59 30L66 41L82 32Z','#de9e7b')+path('M30 22L33 42L38 49L44 30L51 24L55 44L64 39L67 27','#e8c2a0')+ellipse(70,24,2,2,'#293f33'),
 egg:ellipse(48,37,22,29,'#e6d8b7')+ellipse(41,29,10,16,'#f3e8cd'),
 milk:path('M29 20L38 7L58 7L68 20L68 65L29 65Z','#dfe0c5')+path('M29 20L68 20L58 7L38 7Z','#aabda9')+path('M29 32L68 32L68 52L29 52Z','#718f7e')+ellipse(49,42,7,8,'#e9e5c9'),
 garlic:path('M45 10L53 10L53 29Q81 40 68 58Q48 72 28 57Q16 40 44 28Z','#ddd4b7')+path('M45 29Q32 50 43 62L49 63Q42 47 50 29L55 30Q66 49 56 62L63 60Q74 45 55 28Z','#c0b58e'),
 ginger:path('M18 48L29 36L24 22Q26 12 35 18L41 31L52 27L54 12Q61 5 66 15L64 33L77 30Q90 37 78 43L65 46L61 60L49 63L46 47L33 51L26 62L16 58Z','#c1a16d'),
 potato:ellipse(49,37,33,23,'#bba172')+[ [30,34],[51,26],[66,43],[44,49] ].map(([x,y])=>ellipse(x,y,2,2,'#88734f')).join(''),
 'sweet-potato':path('M10 48Q20 17 63 22L87 11Q85 50 48 56L15 60Z','#b57c64')+path('M21 47Q44 29 68 31L52 35Z','#d09a78'),
 celery:path('M35 64L30 28L36 22L44 62L49 25L56 25L55 64L63 29L70 32L65 65Z','#a5b777')+path('M29 31L12 21L20 9L33 18L39 5L49 20L60 5L73 12L70 26L84 23L85 35L62 37L50 30Z','#6e9257'),
 leek:path('M40 65L34 35L22 8L34 5L47 32L43 5L55 5L58 34L69 7L79 12L62 39L58 65Z','#809d65')+path('M40 65L35 39L62 39L58 65Z','#dedec0'),
 cabbage:ellipse(49,37,29,27,'#8da978')+ellipse(43,32,23,22,'#b2c394')+path('M21 40Q46 65 74 28L64 62L34 60Z','#6f925e')+path('M49 12Q32 29 50 57L54 56Q40 29 54 13Z','#d4d8ae'),
 pumpkin:ellipse(49,39,35,25,'#c99149')+ellipse(49,39,24,25,'#dbac5e')+ellipse(49,39,12,25,'#c89045')+path('M45 18L47 5L56 7L53 18Z','#77824e'),
 lemon:path('M12 38L22 29Q41 9 64 23L83 37L71 45Q50 68 27 51Z','#d7bf5b')+ellipse(41,31,14,6,'#e6d47a'),
 coconut:ellipse(48,38,29,27,'#8c7150')+ellipse(49,34,24,21,'#e5dcc0')+ellipse(50,33,15,13,'#b7c1a2'),
 tamarind:path('M19 16Q44 7 42 25Q65 19 66 37Q89 34 81 53Q71 69 55 57Q36 67 30 48Q10 47 16 33Q9 24 19 16','#a78a5e')+path('M29 18Q21 34 34 42M44 30Q40 45 57 51M66 42L74 49','none'),
 strawberry:path('M25 27Q19 12 45 17Q71 10 76 28Q72 53 49 65Q29 54 25 27','#bf7562')+path('M26 22L35 9L45 16L51 6L59 17L74 13L65 28L50 22L39 29Z','#6e8b56')+[[35,34],[53,32],[63,39],[43,47],[53,55]].map(([x,y])=>ellipse(x,y,1.5,2.5,'#e2c58f')).join(''),
 corn:path('M32 56L27 20Q49 1 67 21L62 58Z','#cdb25b')+Array.from({length:20},(_,i)=>ellipse(36+(i%4)*7,22+Math.floor(i/4)*7,2.5,3,'#e7ce7b')).join('')+path('M32 63Q11 48 20 24L42 62L70 21Q81 48 61 64Z','#84965d'),
 wheat:path('M48 65L48 13L51 13L51 65Z','#b69d60')+Array.from({length:4},(_,i)=>ellipse(40,20+i*10,8,4,'#d3bc7a')+ellipse(58,16+i*10,8,4,'#bba46b')).join(''),
 barley:path('M48 65L48 10L51 10L51 65Z','#9c8b59')+Array.from({length:5},(_,i)=>ellipse(42,16+i*8,7,4,'#cbbb88')+ellipse(56,16+i*8,7,4,'#bba573')).join(''),
 peas:path('M13 53Q31 8 82 20Q78 59 13 53','#78915b')+[29,45,61].map((x,i)=>ellipse(x,43-i*6,8,8,'#b0ba7b')).join(''),
};
function bowl(id,color){let grains='';for(let i=0;i<20;i++)grains+=ellipse(28+(i%5)*10+(i%2)*2,23+Math.floor(i/5)*7,id==='rice'?4:3,id==='rice'?1.8:2.8,color);return path('M17 38Q17 67 49 67Q81 67 81 38Z','#81795b')+ellipse(49,37,32,12,'#d2c29a')+grains}
shapes.rice=bowl('rice','#eee5c8');shapes.lentils=bowl('lentils','#bc946b');
for(const id of ['sesame','black-pepper'])shapes[id]=path('M30 16L30 9L68 9L68 16L72 23L72 63L26 63L26 23Z','#b6baa0')+path('M30 5L68 5L68 16L30 16Z','#776b4f')+path('M30 33L68 33L68 58L30 58Z',id==='sesame'?'#caba8a':'#665f4d')+Array.from({length:12},(_,i)=>ellipse(35+i%4*9,38+Math.floor(i/4)*7,2,1.5,id==='sesame'?'#eee1b9':'#bbb18e')).join('');
for(const item of ingredients){if(!shapes[item.id])continue;writeFileSync(`public/assets/${item.id}.svg`,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80"><title>${item.name}</title>${ellipse(49,70,33,5,'#17261d33')}<g stroke="#42513a" stroke-width="1.1" stroke-linejoin="round">${shapes[item.id]}</g></svg>`)}
console.log('Created 27 reserve ingredient illustrations.');
