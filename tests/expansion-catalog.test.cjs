const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const context={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','catalog-expansion.js'),'utf8'),context);
const cars=context.window.EXPANSION_CATALOG,photos=context.window.EXPANSION_ASSETS;
test('expansão traz exatamente 25 veículos novos por categoria com foto local',()=>{
 assert.equal(cars.length,75);
 for(const type of ['popular','classic','sport'])assert.equal(cars.filter(c=>c.category===type).length,25);
 assert.equal(new Set(cars.map(c=>c.id)).size,75);
 for(const c of cars){const a=photos[c.id];assert.ok(a?.photo,`${c.id} tem foto`);assert.ok(fs.existsSync(path.join(__dirname,'..',a.photo)),`${c.id} foto local`);assert.ok(a.author,`${c.id} crédito`);assert.ok(a.license,`${c.id} licença`);assert.equal(a.photoYear,c.year,`${c.id} ano da foto`);}
});
test('fotos adicionais existem e nunca repetem a imagem principal',()=>{
 const rows=cars.filter(c=>photos[c.id].secondPhoto);assert.ok(rows.length>=5);
 for(const c of rows){const a=photos[c.id];assert.notEqual(a.photo,a.secondPhoto);assert.ok(fs.existsSync(path.join(__dirname,'..',a.secondPhoto)));assert.ok(a.secondAuthor&&a.secondLicense);}
});
test('clássicos usam estimativas identificadas e dados coerentes com duas fotos auditadas',()=>{
 const classic=cars.filter(c=>c.category==='classic');
 assert.ok(new Set(classic.map(c=>c.base)).size>=15);
 assert.ok(classic.every(c=>c.priceBasis?.includes('sem cotação Fipe')));
 assert.equal(cars.find(c=>c.id===229).engine,'3.0');
 assert.equal(cars.find(c=>c.id===250).body,'convertible');
 assert.ok(cars.every(c=>!c.photo.includes('\\')));
});
