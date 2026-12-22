// Static review using the actual RN Web component and synthetic data. No network calls.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import ts from 'typescript';
import React from 'react';
import RN from 'react-native-web';
import {renderToStaticMarkup} from 'react-dom/server';
import * as runtime from 'react/jsx-runtime';

const snapshot={emailReady:true,email:true,waReady:true,phone:null,cases:[
  {id:'example',app:'fixture',title:'GST registration',mode:'test',ref:'demo1234',status:'READY_FOR_REVIEW',
    owner:'Demo coordinator',history:[{id:1,label:'Payment confirmed',recorded_at:'2026-12-22T10:00:00Z'}]},
  {id:'other',app:null,title:'Sample order',mode:'test',ref:'demo2345',stage:'Team review',pending:true,
    history:[{id:2,label:'Follow-up requested',recorded_at:'2026-12-22T11:00:00Z'}]},
]};
const modules={'react/jsx-runtime':runtime,react:{...React,useState:value=>React.useState(value===undefined?snapshot:value)},
  'react-native':RN,'expo-linking':{},'expo-router':{},'@/lib/supabase':{},
  '@/hooks/use-app':{useApp:()=>({session:{user:{id:'demo'}}})},'./website/content':{contact:{}}};
function load(file){
  const exports={};
  const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,
    target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInNewContext(code,{exports,require:name=>modules[name]});
  return exports;
}
modules['@/constants/design']=load('src/constants/design.ts');
const {PaidSupport}=load('src/components/paid-support.tsx');
const render=props=>renderToStaticMarkup(React.createElement(PaidSupport,props));
const html=render({});
assert.match(html,/Demo coordinator/);
assert.match(html,/No individual coordinator/);
assert.match(html,/Set up WhatsApp/);
assert.match(html,/Request a follow-up/);
assert.doesNotMatch(render({application:'fixture'}),/demo2345/);
assert.doesNotMatch(render({preferencesOnly:true}),/demo1234/);
assert.doesNotMatch(render({order:'other'}),/Demo coordinator/);
const dir='output/playwright/india-coverage';
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(dir+'/support.html',`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Support preview</title><style>${RN.StyleSheet.getSheet().textContent}
body{background:#f5f7fc;font:15px system-ui;color:#29415a;max-width:820px;margin:auto;padding:16px}section{pointer-events:none}</style>
<p>RegisterBox · Sample paid orders · Static preview only. No notifications or payments.</p><section inert>${html}</section></html>`);
console.log('Support rendering checks passed');
