import {writeFileSync} from 'node:fs';
const out='public/assets/';
const defs=`<defs><linearGradient id="wall" x2="0.8" y2="1"><stop stop-color="#727864"/><stop offset="1" stop-color="#3d5144"/></linearGradient><linearGradient id="wood" x2="0" y2="1"><stop stop-color="#b38a59"/><stop offset=".3" stop-color="#82613e"/><stop offset="1" stop-color="#4c3829"/></linearGradient><linearGradient id="metal"><stop stop-color="#343b35"/><stop offset=".2" stop-color="#6d776b"/><stop offset=".42" stop-color="#bbc0a4"/><stop offset=".53" stop-color="#7b8574"/><stop offset="1" stop-color="#2e3a33"/></linearGradient><linearGradient id="floor" x2="1" y2="1"><stop stop-color="#8d866b"/><stop offset="1" stop-color="#4d5343"/></linearGradient><radialGradient id="light"><stop stop-color="#f5d49b" stop-opacity=".17"/><stop offset="1" stop-color="#f5d49b" stop-opacity="0"/></radialGradient><radialGradient id="vignette"><stop offset=".45" stop-color="#131d18" stop-opacity="0"/><stop offset="1" stop-color="#131d18" stop-opacity=".7"/></radialGradient><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".65" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".055"/></feComponentTransfer><feBlend in="SourceGraphic" mode="soft-light"/></filter><filter id="shadow"><feGaussianBlur stdDeviation="10"/></filter></defs>`;
const poly=(p,c,stroke='none')=>`<polygon points="${p}" fill="${c}" stroke="${stroke}"/>`;
const ellipse=(x,y,rx,ry,c)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
const line=(x,y,a,b,c,w=1)=>`<path d="M${x} ${y}L${a} ${b}" stroke="${c}" stroke-width="${w}"/>`;
const jar=(x,y,c)=>`<g transform="translate(${x} ${y})">${ellipse(0,10,18,7,'#1e292580')}<path d="M-13 -25Q-19 -16 -16 7Q0 16 16 7L16 -20Q12 -28 10 -29H-10Z" fill="${c}"/>${ellipse(0,-28,12,4,'#b2a580')}<rect x="-12" y="-1" width="24" height="6" fill="#ccc0a0" opacity=".6"/>${line(-10,-20,-10,3,'#efdeb4',1)}</g>`;
const herb=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M-18 0L-12 26Q0 33 12 26L18 0" fill="#9a6547"/>${ellipse(0,0,18,6,'#594431')}${Array.from({length:11},(_,i)=>{let a=i*2.4,dx=Math.sin(a)*23,dy=-15-Math.cos(a)*12;return line(0,2,dx,dy,'#637749',2)+`<ellipse cx="${dx}" cy="${dy}" rx="10" ry="4" fill="${i%2?'#849564':'#566c49'}" transform="rotate(${i*31} ${dx} ${dy})"/>`}).join('')}</g>`;
const icon=(id)=>{if(id==='carrot')return `<path d="M25 20Q18 15 17 26L40 55Q45 58 43 51Z" fill="#cc7e43"/><path d="M25 22L20 4M25 21L34 6M23 20L10 9" stroke="#6e8b51" stroke-width="5"/>${line(25,30,30,28,'#96522d',2)}${line(30,39,35,36,'#96522d',2)}`;if(id==='tomato')return `${ellipse(31,37,23,19,'#b95038')}${ellipse(25,31,10,7,'#d57750')}<path d="M30 25L19 22L27 20L28 12L33 20L44 19L37 25" fill="#617649"/>`;if(id==='mushroom')return `<path d="M27 26L23 51Q31 59 40 50L35 25" fill="#d7c6a3"/><path d="M8 29C9 0 52 0 55 29Q33 39 8 29" fill="#9e8666"/><path d="M10 29Q32 42 53 29" fill="#c9b18b"/>${ellipse(24,15,8,3,'#b6a284')}`;if(id==='onion')return `<path d="M30 7C31 24 9 19 10 39C12 62 52 62 54 39C54 20 35 21 34 7" fill="#d3bc8d"/><path d="M30 12C15 34 20 47 30 55M33 12C45 37 40 45 34 55" fill="none" stroke="#ab946e" stroke-width="2"/>`;return `<path d="M20 57L42 7M24 46L12 25M32 31L51 24" stroke="#768d56" stroke-width="3"/>${[ [21,39,-35],[14,27,-40],[34,27,35],[43,14,30],[44,29,20],[29,46,30]].map(([x,y,a])=>`<ellipse cx="${x}" cy="${y}" rx="7" ry="12" fill="#7e965a" transform="rotate(${a} ${x} ${y})"/>`).join('')}`};
for(const id of ['carrot','mushroom','tomato','onion','herbs'])writeFileSync(out+id+'.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${icon(id)}</svg>`);
let s=`<svg xmlns="http://www.w3.org/2000/svg" width="1660" height="1020" viewBox="0 0 1660 1020">${defs}<rect width="1660" height="1020" fill="#293127"/><g filter="url(#grain)">`;
s+=ellipse(855,842,550,75,'#111c1680');
// One continuous floor: kitchen at the rear, compact dining area at the front.
s+=poly('150,339 630,174 1510,650 1030,887','url(#floor)');
for(let i=1;i<22;i++){const t=i/22;s+=line(150+880*t,339+548*t,630+880*t,174+476*t,'#d3c4a52b')}
for(let i=1;i<13;i++){const t=i/13;s+=line(150+480*t,339-165*t,1030+480*t,887-237*t,'#313f3340')}
s+=poly('150,339 150,149 630,5 630,174','url(#wall)');s+=poly('630,5 1090,226 1090,400 630,174','#465747');
// Extend the same exterior wall. The shared kitchen/dining edge has no wall or scene seam.
s+=poly('1090,226 1510,480 1510,650 1090,400','#465747');
s+=line(1090,286,1510,540,'#b9aa7c',5);
s+=line(1090,400,1510,650,'#778268',5);
// Entrance in the outer wall, plus cutaway floor edges to keep the room readable.
s+=poly('1390,578 1470,626 1470,470 1390,422','#242f27','#b3a174');
s+=poly('1398,566 1462,604 1462,476 1398,438','#6c755f');
s+=poly('1406,482 1453,510 1453,472 1406,444','#abb49b');
s+=line(1406,489,1453,517,'#d4c7a3',2)+ellipse(1445,553,3,3,'#c5ad70');
s+=poly('1355,600 1432,646 1472,625 1394,579','#726d51','#aaa17c');
s+=line(150,339,1030,887,'#a29b7a',5)+line(1030,887,1510,650,'#a29b7a',5);
// Tilework wraps the walls, with a timber picture rail.
for(let i=0;i<5;i++){s+=line(150,220+i*24,630,76+i*24,'#c6c4a03a');s+=line(630,76+i*24,1090,297+i*24,'#bec0a025')}
for(let i=0;i<17;i++){let x=150+i*30;s+=line(x,220-(x-150)*.3,x,339-(x-150)*.344,'#ced0b020')}
s+=line(150,209,630,65,'#b9aa7c',5)+line(630,65,1090,286,'#b9aa7c',5);
// Tall window and a soft beam across the room.
s+=poly('215,172 361,128 361,272 215,321','#353f32','#b2a57d');s+=poly('226,179 350,142 350,261 226,301','#a8af93');s+=poly('226,179 350,142 350,202 226,240','#bfc9b0');s+=poly('226,247 350,209 350,261 226,301','#8b9a80');s+=line(287,158,287,281,'#605e44',8)+line(223,241,353,202,'#605e44',7);s+=poly('208,320 363,272 382,281 224,331','#ab946a');
s+=poly('226,300 350,262 790,440 591,539','#f7dfa016');s+=herb(246,294)+jar(328,278,'#c2b99b');
// Floating shelf and crockery.
s+=poly('695,125 978,259 996,251 713,117','#ab8b5c');s+=poly('695,125 978,259 978,269 695,135','#644e34');s+=line(736,146,736,174,'#292e24',6)+line(939,242,939,265,'#292e24',6);
s+=jar(732,131,'#9f6c46')+jar(775,151,'#a29c7f')+jar(819,172,'#7c846b')+jar(865,194,'#bdb497')+herb(933,225);
// Hanging rail, utensils, cloth.
s+=line(770,251,996,359,'#292f28',5);for(let i=0;i<4;i++){let x=793+i*45,y=262+i*21;s+=line(x,y,x,y+42,'#b3b499',3)+ellipse(x,y+49,8,13,i===2?'#816747':'#838f7c')}
// Back preparation cabinet.
s+=poly('790,326 1010,428 1010,512 790,411','#3b4334');s+=poly('1010,428 1067,394 1067,477 1010,512','#303b30');s+=poly('790,326 848,296 1067,394 1010,428','url(#wood)');s+=line(800,340,1000,433,'#c2a06d',2);
for(let i=0;i<3;i++){let x=803+i*66,y=351+i*30;s+=poly(`${x},${y} ${x+54},${y+25} ${x+54},${y+70} ${x},${y+45}`,'#4a5140','#6b7155');s+=line(x+20,y+20,x+37,y+28,'#b7a075',3)}
s+=poly('860,335 917,361 955,342 899,316','#c3a275','#745b38');s+=`<g transform="translate(887 310) scale(.6)">${icon('carrot')}</g>`;s+=poly('917,332 947,347 953,343 924,328','#b3b6a1')+line(916,331,902,324,'#382f25',5);s+=jar(1002,391,'#b6b397');
// Left work table with apron, drawers, chopping board and ingredients.
s+=poly('250,391 451,461 451,546 250,469','#5e4932');s+=poly('451,461 548,410 548,494 451,546','#463c2b');s+=poly('238,384 338,336 560,407 453,468','url(#wood)');
for(let i=0;i<7;i++)s+=line(250+i*28,386+i*10,341+i*28,344+i*9,'#dfbb782b');
s+=poly('270,410 433,466 433,497 270,441','#70573a','#a08453');s+=line(334,449,366,460,'#2d3027',4);s+=poly('274,449 308,461 308,516 274,504','#d1c8a4');s+=line(282,452,282,505,'#887b5b',2)+line(300,459,300,511,'#887b5b',2);
s+=poly('330,377 417,405 464,382 376,356','#b89760','#d3b784');
// Ingredients are live scene objects in Sprint 002, so the board stays empty here.
s+=jar(295,372,'#c8c1a6');s+=line(292,347,279,314,'#95794d',5)+line(300,345,310,311,'#b49c6b',5);
// Central cast-iron range. Tall stockpot is a separate foreground asset.
s+=ellipse(643,535,137,44,'#18251d80');s+=poly('516,438 670,490 758,443 600,394','#2c342c');s+=poly('516,438 670,490 670,569 516,515','#343b30');s+=poly('670,490 758,443 758,522 670,569','#222e27');s+=poly('516,430 670,481 758,435 600,386','#74776a','#b1b298');
s+=poly('539,467 644,503 644,542 539,507','#202a23','#6a705b');s+=line(560,479,620,499,'#a69d7b',4);for(let i=0;i<3;i++)s+=ellipse(551+i*37,455+i*12,7,5,'#b9aa83');s+=ellipse(632,435,81,30,'#222a22');s+=ellipse(632,432,67,23,'#ba7b3a');s+=ellipse(632,432,57,19,'#313e2d');
// A low pendant, folded linen, a bowl on the prep surface.
s+=line(610,0,610,111,'#252f25',3);s+=`<path d="M574 132Q578 105 610 105Q642 105 646 132Z" fill="#333f32"/>`+ellipse(610,132,36,8,'#d1bd84');s+=ellipse(610,230,170,160,'url(#light)');s+=ellipse(976,379,24,10,'#d3c9a9')+`<path d="M952 379Q955 407 976 407Q997 407 1000 379" fill="#b4b596"/>`+ellipse(976,379,21,7,'#727c61');
// Woven mat, a little kitchen note, and stacked folded linen.
s+=poly('790,520 891,564 823,602 720,556','#434d3a','#798166');
for(let i=0;i<10;i++)s+=line(737+i*9,557+i*4,797+i*9,525+i*4,'#a5a58722');
s+=poly('962,294 1004,314 1004,343 962,323','#c3b18a','#827957');
s+=line(970,307,996,320,'#69684b',1)+line(970,313,992,324,'#69684b',1)+ellipse(983,309,2,2,'#685c37');
s+=poly('814,325 840,338 859,328 832,315','#b8b99c')+poly('814,325 840,338 840,345 814,332','#838d73');
s+='</g></svg>';
writeFileSync(out+'kitchen.svg',s);
writeFileSync(out+'pot.svg',`<svg xmlns="http://www.w3.org/2000/svg" width="230" height="175" viewBox="0 0 230 175">${defs}<path d="M31 50L35 122C40 167 190 167 195 122L199 50" fill="url(#metal)" stroke="#b2b69b" stroke-width="2"/><path d="M34 76C-4 57 2 111 36 103M197 76C234 57 231 111 195 103" fill="none" stroke="#758475" stroke-width="9"/>${ellipse(115,50,85,33,'#c0c4a8')}${ellipse(115,50,77,27,'#303c2f')}<path d="M47 86L49 120Q57 141 81 143" fill="none" stroke="#e0dabe" stroke-opacity=".2" stroke-width="4"/><path d="M41 129Q115 171 190 129" fill="none" stroke="#28392e" stroke-width="3"/></svg>`);
console.log('Created kitchen, pot and five ingredient assets.');
