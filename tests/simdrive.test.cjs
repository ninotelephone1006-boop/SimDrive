const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

test('both entry pages are identical and inline JavaScript parses',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.equal(html,fs.readFileSync('main.html','utf8'));
 for(const [,script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>new Function(script));
 assert.ok(fs.existsSync('vendor/three.min.js'));
});
test('the scene keeps the baseplate and player car without roads or traffic',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/const ground=new THREE\.Mesh\(new THREE\.PlaneGeometry\(3000,3000\)/);
 assert.match(html,/const car=new THREE\.Group\(\)/);
 assert.doesNotMatch(html,/traffic\.js|createTrafficWorld|new THREE\.BoxGeometry\(64,\.12,19\)/);
});
test('the customization studio supports built-in stickers and PNG import',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/id="studio"/);
 assert.match(html,/accept="image\/png,\.png"/);
 assert.match(html,/function projectSticker\(hit\)/);
 assert.match(html,/stickerSize/);
 assert.match(html,/stickerRotation/);
 assert.match(html,/clearStickers/);
});
