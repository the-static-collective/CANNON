const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {learn,validate,localReader,inspectTree}=require('../scripts/teachme.cjs');
const owner='the-static-collective/';
function descriptor(name,neighbors=[]){return {schema:'static.teachme/v1',repository:owner+name,purpose:'fixture',useme:'README.md',capabilities:[{id:'demo.read',summary:'Read',inputs:[],outputs:['report'],effects:['none'],source:'README.md',state:'implemented'}],neighbors:neighbors.map(n=>({repository:owner+n,relation:'fixture'}))};}
test('local committed descriptors, cyclic neighbors, missing neighbor and provenance',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'teachme-'));
 try{
  for(const [name,neighbors] of [['A',['B','C']],['B',['A']]]){
   const dir=path.join(root,name);fs.mkdirSync(dir);
   const git=(...args)=>execFileSync('git',['-C',dir,...args],{stdio:'pipe'});
   git('init');git('config','user.email','fixture@example.invalid');git('config','user.name','Fixture');git('remote','add','origin','https://github.com/'+owner+name+'.git');
   fs.writeFileSync(path.join(dir,'README.md'),'fixture');fs.writeFileSync(path.join(dir,'TEACHME.json'),JSON.stringify(descriptor(name,neighbors)));
   git('add','README.md','TEACHME.json');git('commit','-m','fixture');
   fs.writeFileSync(path.join(dir,'TEACHME.json'),'uncommitted changes');
  }
  const result=learn([owner+'A'],localReader(root));assert.deepEqual(result.nodes.map(n=>n.status),['described','described','missing-checkout']);assert.equal(result.edges.length,3);assert.match(result.nodes[0].sha256,/^[0-9a-f]{64}$/);assert.equal(result.executionAuthorized,false);assert.deepEqual(result.nodes[0].missingReferences,[]);assert.equal(result.nodes[0].capabilityEvidence[0].observation,'documentation-only');assert.equal(result.nodes[0].capabilityEvidence[0].behaviorVerified,false);assert.equal(result.nodes[0].sourceInventory.documentation,1);
  assert.equal(learn([owner+'A'],localReader(root),1).unvisited.length,2);
  assert.throws(()=>validate({...descriptor('A'),useme:'../escape'},owner+'A'));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test('tree survey distinguishes executable candidates, docs, tests and symlinks',()=>{
 const row=(mode,n,name)=>mode+' blob '+n.repeat(40)+'\t'+name+'\0';
 const {inventory,files}=inspectTree(row('100644','a','README.md')+row('100644','b','src/main.py')+row('100644','c','tests/test_main.py')+row('100644','d','pyproject.toml')+row('120000','e','link.py'));
 assert.equal(inventory.documentation,1);assert.equal(inventory.entryCandidates[0].path,'src/main.py');assert.equal(inventory.testCandidates.length,1);assert.equal(inventory.manifests.length,1);assert.equal(files.has('link.py'),false);
});
