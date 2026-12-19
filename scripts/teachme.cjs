#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
function validPath(s){return typeof s==="string"&&/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/.test(s)&&s.split("/").every(p=>p!=="."&&p!=="..");}
function validate(d,owner){
 const str=s=>typeof s==="string"&&s.length>0&&s.length<=1000;
 const list=a=>Array.isArray(a)&&a.length<=64&&a.every(str);
 const repo=s=>typeof s==="string"&&/^the-static-collective\/[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(s);
 const keys=(v,allowed)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).every(k=>allowed.includes(k));
 if(!keys(d,["schema","repository","purpose","useme","capabilities","neighbors"])||d.schema!=="static.teachme/v1"||d.repository!==owner||!repo(owner)||!str(d.purpose)||!validPath(d.useme)||!Array.isArray(d.capabilities)||d.capabilities.length>64||!Array.isArray(d.neighbors)||d.neighbors.length>64)throw Error("Invalid descriptor or owner");
 const ids=new Set();
 for(const c of d.capabilities){if(!keys(c,["id","summary","inputs","outputs","effects","source","state"])||!str(c.id)||!/^[a-z][a-z0-9.-]{0,95}$/.test(c.id)||ids.has(c.id)||!str(c.summary)||!list(c.inputs)||!list(c.outputs)||!list(c.effects)||!validPath(c.source)||!["candidate","implemented"].includes(c.state))throw Error("Invalid capability");ids.add(c.id);}
 for(const n of d.neighbors)if(!keys(n,["repository","relation"])||!repo(n.repository)||!str(n.relation))throw Error("Invalid neighbor");
 return d;
}
function learn(seeds,read,limit=32){
 const queue=[...new Set(seeds)],seen=new Set(),nodes=[],edges=[];
 while(queue.length&&seen.size<limit){
  const repository=queue.shift();if(seen.has(repository))continue;seen.add(repository);
  let item;try{item=read(repository);if(item.status==="described"){validate(item.descriptor,repository);if(!/^[a-f0-9]{40,64}$/.test(item.commit)||!/^[a-f0-9]{64}$/.test(item.sha256))throw Error("Missing provenance");}}catch(e){item={status:"unresolved",reason:String(e.message||e).slice(0,300)};}
  nodes.push({repository,...item});
  if(item.status==="described")for(const n of item.descriptor.neighbors){edges.push({from:repository,to:n.repository,relation:n.relation});if(!seen.has(n.repository)&&!queue.includes(n.repository))queue.push(n.repository);}
 }
 return {schema:"static.teachme-atlas/v1",nodes,edges,unvisited:queue.filter(x=>!seen.has(x)),canonSelected:false,executionAuthorized:false};
}

function inspectTree(raw){
 const inventory={files:0,documentation:0,manifests:[],entryCandidates:[],testCandidates:[],truncated:false};
 const files=new Map();
 for(const entry of raw.split("\0")){
  if(!entry)continue;
  const m=/^(100644|100755) blob ([0-9a-f]{40,64})\t([\s\S]+)$/.exec(entry);
  if(!m)continue;
  const [,mode,blob,path]=m;
  const docs=/(^|\/)(?:docs?|documentation|notes|witness|receipts)(\/|$)|\.(md|rst|adoc|txt)$/i.test(path);
  const kind=docs?"documentation":/(^|\/)(?:tests?|__tests__|specimens|fixtures)(\/|$)|(?:^|[./_-])(?:test|spec)(?:[._/-]|$)/i.test(path)?"test-or-fixture":/(^|\/)(?:package\.json|pyproject\.toml|Cargo\.toml|go\.mod|Makefile|Dockerfile|setup\.py|setup\.cfg|deno\.jsonc?|composer\.json)$/i.test(path)?"manifest":/\.(py|[cm]?js|[cm]?ts|tsx|jsx|rs|go|sh|html|c|cpp|java|kt|rb|php|lua|wasm)$/i.test(path)?"source-candidate":"other";
  const item={path,blob,mode,kind};files.set(path,item);inventory.files++;
  if(docs)inventory.documentation++;
  const bucket=kind==="manifest"?inventory.manifests:kind==="test-or-fixture"?inventory.testCandidates:kind==="source-candidate"?inventory.entryCandidates:null;
  if(bucket){if(bucket.length<100)bucket.push(item);else inventory.truncated=true;}
 }
 return {inventory,files};
}

function localReader(root){
 root=fs.realpathSync(root);
 function git(dir,args,maxBuffer=131072){return execFileSync('git',['--no-replace-objects','-C',dir,...args],{timeout:5000,maxBuffer,stdio:['ignore','pipe','pipe'],env:{...process.env,GIT_TERMINAL_PROMPT:'0',GIT_NO_LAZY_FETCH:'1',GIT_OPTIONAL_LOCKS:'0'}});}
 return repository=>{
  if(!/^the-static-collective\/[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(repository))throw Error('Invalid repository address');
  const dir=path.join(root,repository.split('/')[1]);
  if(!fs.existsSync(dir))return {status:'missing-checkout'};
  if(fs.lstatSync(dir).isSymbolicLink()||fs.realpathSync(dir)!==dir)throw Error('Checkout must be a direct local child');
  if(fs.realpathSync(git(dir,['rev-parse','--show-toplevel']).toString().trim())!==dir)throw Error('Not a checkout root');
  const origin=git(dir,['config','--local','--get','remote.origin.url']).toString().trim();
  const normalized=origin.replace(/^https:\/\/github\.com\//i,'').replace(/^git@github\.com:/i,'').replace(/\.git$/i,'');
  if(normalized.toLowerCase()!==repository.toLowerCase())throw Error('Origin does not match declared address');
  const commit=git(dir,['rev-parse','--verify','HEAD^{commit}']).toString().trim();
  if(!/^[a-f0-9]{40,64}$/.test(commit))throw Error('Invalid commit');
  // The committed tree is the first witness; README and TEACHME are claims.
  let tree,sourceInventory;
  try{tree=inspectTree(git(dir,['ls-tree','-r','-z',commit],2097152).toString('utf8'));sourceInventory=tree.inventory;}
  catch{sourceInventory={status:'unresolved-tree',reason:'Tree unavailable or above bounded read limit'};}
  let size;try{size=Number(git(dir,['cat-file','-s',commit+':TEACHME.json']).toString().trim());}catch{return {status:'missing-or-unreadable-descriptor',commit,sourceInventory,readiness:'not-tested',authority:'none'};}
  if(!Number.isInteger(size)||size<1||size>65536)throw Error('Descriptor size limit');
  const bytes=git(dir,['show',commit+':TEACHME.json']);
  if(bytes.length!==size)throw Error('Descriptor length mismatch');
  const descriptor=validate(JSON.parse(bytes.toString('utf8')),repository);
  const references=[descriptor.useme,...descriptor.capabilities.map(c=>c.source)];
  const missingReferences=references.filter(ref=>{try{return git(dir,['cat-file','-t',commit+':'+ref]).toString().trim()!=='blob';}catch{return true;}});
  const capabilityEvidence=descriptor.capabilities.map(cap=>{
   const file=tree?.files.get(cap.source);
   return {id:cap.id,declaredState:cap.state,source:cap.source,sourceBlob:file?.blob??null,observation:file?(file.kind==='documentation'?'documentation-only':file.kind==='source-candidate'?'source-file-present':'non-source-file-present'):'source-unresolved',behaviorVerified:false,readiness:'not-tested'};
  });
  return {status:'described',commit,sha256:createHash('sha256').update(bytes).digest('hex'),descriptor,missingReferences,sourceInventory,capabilityEvidence,readiness:'not-tested',authority:'none'};
 };
}
if(require.main===module){try{
 const [root,...names]=process.argv.slice(2);if(!root||!names.length||names.length>32)throw Error('Usage: node scripts/teachme.cjs LOCAL_ROOT REPO [REPO...]');
 const seeds=names.map(n=>n.includes('/')?n:'the-static-collective/'+n);
 if(seeds.some(n=>!/^the-static-collective\/[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(n)))throw Error('Invalid seed');
 console.log(JSON.stringify(learn(seeds,localReader(root)),null,2));
}catch(e){console.error(e.message);process.exitCode=2;}}
module.exports={validate,learn,localReader,inspectTree};
