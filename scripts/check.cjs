// Adapted from Gary Wu's pull request #47 to Canvas Harness.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),extension=path.join(root,'extension');
const manifest=JSON.parse(fs.readFileSync(path.join(extension,'manifest.json'),'utf8'));
assert.equal(manifest.manifest_version,3);
// alarms: Your AI keeps one alarm while a run is unfinished, so the run can continue after the worker sleeps; it never starts a run.
assert.deepEqual(manifest.permissions,['storage','unlimitedStorage','offscreen','scripting','alarms']);
// notifications: Deadline alerts, asked for when they are turned on
assert.deepEqual(manifest.optional_permissions,['notifications']);
const providers=require('../extension/ai-providers.js');
// AI provider sites and their API hosts (a key the student adds), plus a school's own Canvas address: optional, asked for one site at a time.
const apiHosts=['https://api.anthropic.com/*','https://api.openai.com/*','https://generativelanguage.googleapis.com/*'];
assert.deepEqual(manifest.optional_host_permissions,[...providers.list.flatMap(p=>p.origins),...apiHosts,'https://flzsh.github.io/*','https://*/*']);
// The reader entry and host sheet also use randomized URLs for local PDFs on
// granted custom Canvas sites. Executable reader internals remain private.
{const [fixed,dynamic,...rest]=manifest.web_accessible_resources;assert.equal(rest.length,0);assert.deepEqual(fixed.matches,['https://*.instructure.com/*']);
 assert.deepEqual(dynamic.matches,['https://*/*']);assert.equal(dynamic.use_dynamic_url,true);
 const readerResources=['pdf-reader.html','pdf-host.css'];
 for(const file of readerResources){assert.ok(fixed.resources.includes(file),'Missing fixed Canvas reader resource '+file);assert.ok(dynamic.resources.includes(file),'Missing randomized custom Canvas reader resource '+file);}
 for(const entry of [fixed,dynamic])for(const file of entry.resources)assert.ok(!/\*|\.js$|\.mjs$/.test(file)&&(!/^pdf-|^vendor\//.test(file)||readerResources.includes(file)),'Exposed extension internal: '+file);
 assert.deepEqual(fixed.resources,dynamic.resources);
}
assert.equal(manifest.background.service_worker,'background.js');
assert.equal(manifest.externally_connectable,undefined);
assert.deepEqual(manifest.host_permissions,['https://*.instructure.com/*']);
const files=fs.readdirSync(extension,{recursive:true}).filter(f=>fs.statSync(path.join(extension,f)).isFile());
for(const file of files.filter(f=>f.endsWith('.js')))new vm.Script(fs.readFileSync(path.join(extension,file),'utf8'),{filename:file});
const references=[manifest.background.service_worker,...manifest.content_scripts.flatMap(c=>[...(c.js||[]),...(c.css||[])]),...Object.values(manifest.icons),manifest.action.default_popup,'custom-site.js','welcome.html','school-address.js','first-run-art.js','first-run-layout.js','first-run-studio.js',...Object.values(manifest.action.default_icon),...manifest.web_accessible_resources.flatMap(r=>r.resources)];
for(const ref of references)assert.ok(files.includes(ref.replaceAll('/',path.sep)),`Missing manifest resource: ${ref}`);
const bootstrap=manifest.content_scripts.find(c=>c.js.includes('startup.js')),controller=manifest.content_scripts.find(c=>c.js.includes('feature-loader.js'));
assert.deepEqual(bootstrap.js,['site.js','features.js','startup-art.js','startup.js','first-run.js','page-switch.js']);
assert.deepEqual(bootstrap.css,['startup.css','first-run.css','startup-art.css','canvas-nav.css','course-nav.css']);
assert.ok(manifest.content_scripts.indexOf(bootstrap)<manifest.content_scripts.indexOf(controller));
for(const entry of [bootstrap,controller]){assert.deepEqual(entry.matches,['https://*.instructure.com/*']);assert.equal(entry.all_frames,false);assert.equal(entry.run_at,'document_start');}
assert.equal(controller.js.at(-1),'feature-loader.js');
assert.deepEqual(controller.js.slice(-4),['canvas-nav.js','course-nav-art.js','course-nav.js','feature-loader.js']);
const features=require('../extension/features.js');for(const file of features.resolve().js)assert.ok(files.includes(file),`Missing feature file: ${file}`);
assert.ok(!controller.css?.includes('pdf-host.css'),'PDF styling loads only after a PDF click');
for(const size of [16,32,48,128]){const png=fs.readFileSync(path.join(extension,`icons/icon-${size}.png`));assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);}
for(const file of ['popup.html','welcome.html','pdf-reader.html']){
 const html=fs.readFileSync(path.join(extension,file),'utf8');
 for(const match of html.matchAll(/(?:src|href)="([^"]+)"/g))if(!/^(?:https?:|#|data:)/.test(match[1]))assert.ok(fs.existsSync(path.join(extension,match[1])),`Missing HTML resource in ${file}: ${match[1]}`);
 assert.ok(!/<script(?![^>]*src=)[^>]*>\s*\S/i.test(html),'Inline executable script in '+file);
 assert.ok(!/\son\w+\s*=/i.test(html),'Inline event handler in '+file);
}
// Every place that names the release version must agree, so a release never ships mixed numbers.
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')),version=pkg.version,versionName=pkg.versionName||version;
assert.equal(manifest.version,version,'manifest.json version must match package.json');
assert.equal(manifest.version_name,versionName,'manifest.json version_name must match package.json versionName');
assert.equal(JSON.parse(fs.readFileSync(path.join(extension,'provenance.json'),'utf8')).version,version,'provenance.json version must match package.json');
assert.equal(fs.readFileSync(path.join(extension,'content.js'),'utf8').match(/const build='([^']+)'/)?.[1],version,'content.js build must match package.json');
assert.ok(fs.readFileSync(path.join(extension,'popup.html'),'utf8').includes(versionName),'popup.html must show the package.json version name');
// The drawn Canvas menu bar carries a copy of the frame rules: it must match refresh.css.
{const subjects=require('./css-subjects.cjs');for(const file of subjects.FILES){const p=path.join(extension,file);if(fs.existsSync(p))assert.equal(subjects.rewrite(fs.readFileSync(p,'utf8')).changed,0,`extension/${file} has :is() subjects that can be spelled out: run node scripts/css-subjects.cjs`);}}
{const nav=require('./canvas-nav-css.cjs');assert.equal(nav.build(),fs.readFileSync(path.join(extension,'canvas-nav.css'),'utf8'),'extension/canvas-nav.css is out of date: run node scripts/canvas-nav-css.cjs');}
console.log(`Verified ${files.length} extension files: JavaScript syntax, Manifest V3 resources, restricted permissions, icon sizes, and matching version numbers.`);
module.exports={root,extension,files,manifest};
