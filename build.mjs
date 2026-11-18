import {stripTypeScriptTypes} from 'node:module';
import {mkdir,readFile,writeFile,cp,readdir} from 'node:fs/promises';
await mkdir('dist/src',{recursive:true});
for(const name of await readdir('src')){if(name.endsWith('.ts')){const source=await readFile('src/'+name,'utf8');await writeFile('dist/src/'+name.replace(/\.ts$/,'.js'),stripTypeScriptTypes(source,{mode:'strip'}))}else await cp('src/'+name,'dist/src/'+name)}
await cp('public/assets','dist/assets',{recursive:true});
let html=await readFile('index.html','utf8');html=html.replace('src="/src/main.ts"','src="./src/main.js"').replace('</head>','<link rel="stylesheet" href="./src/style.css"></head>');await writeFile('dist/index.html',html);
console.log('Built dist/: TypeScript syntax stripped, local assets copied. No external dependencies.');
const assetMap={};for(const file of await readdir('public/assets'))assetMap[file]='data:image/svg+xml;base64,'+Buffer.from(await readFile('public/assets/'+file)).toString('base64');
let script='const embeddedAssets='+JSON.stringify(assetMap)+';\n';
for(const name of ['ingredients.js','state.js','IsoGeometry.js','RestaurantLayout.js','Navigation.js','EquipmentReach.js','HeldItems.js','Player.js','KitchenWorkspace.js','ServiceClock.js','Customers.js','geometry.js','Simmer.js','assets.js','WorldCamera.js','Restaurant.js','KitchenScene.js','KitchenInteraction.js','EquipmentControls.js','main.js'])script+=(await readFile('dist/src/'+name,'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/^export \{.*\} from .*;\r?\n/gm,'').replace(/export /g,'').replace(/`assets\/\$\{key\}\.svg`/g,'embeddedAssets[key+".svg"]')+'\n';
const standalone=html.replace('<link rel="stylesheet" href="./src/style.css">','<style>'+await readFile('src/style.css','utf8')+'</style>').replace('<script type="module" src="./src/main.js"></script>','<script type="module">'+script+'</script>');
await writeFile('Kitchen-001.html',standalone);console.log('Also built Kitchen-001.html: double-click to play offline.');
