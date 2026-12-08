import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import ts from 'typescript';
const require=createRequire(import.meta.url),root=new URL('../public/vendor/image-tools/',import.meta.url);await mkdir(root,{recursive:true});
for(const [pkg,folder] of [['@jsquash/avif','avif'],['wasm-feature-detect','wasm-feature-detect']]){const source=dirname(require.resolve(pkg+'/package.json'));await cp(source,new URL(folder+'/',root),{recursive:true});}
const encodePath=new URL('avif/encode.js',root);let code=await readFile(encodePath,'utf8');code=code.replace("from 'wasm-feature-detect'","from '../wasm-feature-detect/dist/esm/index.js'");await writeFile(encodePath,code);
const gif=dirname(require.resolve('gifenc/package.json'));await cp(join(gif,'dist/gifenc.esm.js'),new URL('gifenc.mjs',root));await cp(join(gif,'LICENSE.md'),new URL('GIFENC-LICENSE.md',root));
const pixel=await readFile(new URL('../src/lib/image-pixels.ts',import.meta.url),'utf8');await writeFile(new URL('image-pixels.mjs',root),ts.transpileModule(pixel,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
await writeFile(new URL('version.json',root),JSON.stringify({avif:'2.1.1',gifenc:'1.0.3'})+'\n');console.log('Prepared same-origin image codecs and pixel worker module.');

for(const name of ['photo-editor-model','photo-editor-pixels','screenshot-studio-pixels']){const source=await readFile(new URL('../src/lib/'+name+'.ts',import.meta.url),'utf8');let code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;for(const dependency of ['image-pixels','photo-editor-model'])code=code.replaceAll("from './"+dependency+"'","from './"+dependency+".mjs'");await writeFile(new URL(name+'.mjs',root),code);}
