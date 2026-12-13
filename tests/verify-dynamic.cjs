const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(require('node:path').join(__dirname,'../.millennium/Dist/index.js'),'utf8');
let result='10180,1174180', fail=false, saves=0, tick, cleared=false;
const coll={apps:new Set(),m_setAddedManually:new Set(),get allApps(){return [...this.apps];},RemoveApps(ids){for(const id of ids){this.apps.delete(id);this.m_setAddedManually.delete(id);}},Save(){saves++;}};
const store={GetUserCollectionsByName:()=>[coll],SaveCollection() {}};
const react={createElement:(type,props,...children)=>({type,props:{...props,children}}),useState:initial=>[initial,()=>{}],useEffect:()=>{}};
const api={callable:()=>async()=>{if(fail)throw new Error('backend unavailable');return result;},definePlugin:fn=>fn,IconsModule:{Settings:'Settings'},Field:'Field',Toggle:'Toggle',TextField:'TextField',Button:'Button'};
const window={SP_REACT:react,MILLENNIUM_API:api};
const errors=[];let stored=null;
const ipc={postMessage:async()=>({})};
const context=vm.createContext({window,MILLENNIUM_API:api,collectionStore:store,App:{WaitForServicesInitialized:async()=>{}},MainWindowBrowserManager:{},localStorage:{getItem:()=>stored,setItem(k,v){stored=v}},console:{log(){},error:e=>errors.push(e)},Millennium:{},MILLENNIUM_BACKEND_IPC:ipc,setInterval:(fn,ms)=>{assert.equal(ms,15000);tick=fn;return 123;},clearInterval:id=>{assert.equal(id,123);cleared=true;},setTimeout});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 vm.runInContext(code,context);await flush();
 assert.deepEqual([...coll.apps],[10180,1174180]);assert.equal(saves,1);
 tick();await flush();assert.equal(saves,1,'unchanged directory should not rewrite collection');
 result='"10180,1174180,527340"';tick();await flush();assert(coll.apps.has(527340));assert.equal(saves,2);
 fail=true;tick();await flush();assert.equal(saves,2);assert(coll.apps.has(527340));assert.equal(errors.length,1);
 fail=false;result='1174180';tick();await flush();assert.deepEqual([...coll.apps],[1174180]);
 result='';tick();await flush();assert.equal(coll.apps.size,0);assert(!coll.apps.has(0));
 const entry=window.MILLENNIUM_SIDEBAR_NAVIGATION_PANELS['luatools-collection'];
 const content=entry.content.type();
 const controls=content.props.children.filter(c=>typeof c.type==='function'&&c.props.label&&c.props.type);
 const statusEl=content.props.children.find(c=>typeof c.type==='function'&&!c.props.type);assert(statusEl,'status line present');
 const statusText=()=>statusEl.type().props.description;
 assert.match(statusText(),/Last (checked|check failed)/);
 assert.deepEqual(controls.map(c=>c.props.label),['Collection name','Empty the collection before adding','Show disabled games','Refresh collection','Reset settings']);
 // Changing the replace setting retains existing manually added apps.
 coll.apps.add(99);const replaceToggle=controls[1].type(controls[1].props).props.children[0];replaceToggle.props.onChange(false);
 result='527340';tick();await flush();assert(coll.apps.has(99));assert(coll.apps.has(527340));
 const disabledToggle=controls[2].type(controls[2].props).props.children[0];disabledToggle.props.onChange(true);tick();await flush();
 assert.equal(controls[3].type(controls[3].props).props.children[0].type,'Button','refresh is a real button');
 const manual=controls[3].props.action;const count=saves;await manual();assert.equal(saves,count+1);
 fail=true;tick();await flush();assert.match(statusText(),/Last check failed.*backend unavailable/);fail=false;tick();await flush();assert.match(statusText(),/Last checked/);
 // An empty collection name is reported instead of creating a nameless collection.
 const nameInput=controls[0].type(controls[0].props).props.children[0];nameInput.props.onChange({currentTarget:{value:''}});const beforeEmpty=saves;tick();await flush();assert.equal(saves,beforeEmpty,'empty name must not save');assert.match(statusText(),/Collection name is empty/);
 nameInput.props.onChange({currentTarget:{value:'Lua Tools'}});tick();await flush();
 // Reset puts every setting back to its default and saves them.
 await controls[4].props.action();assert.equal(stored,JSON.stringify({name:'Lua Tools',replace:true,show_disabled:false}),'reset restores defaults');
 entry.onDismount();assert(cleared);
  // Corrupt saved settings must not stop startup: the collection still fills with default settings.
 for(const bad of ['{not json','null','[1,2]','"str"','{"name":5,"replace":"yes"}']){
  const c2={apps:new Set(),m_setAddedManually:new Set(),get allApps(){return [...this.apps];},RemoveApps(){},Save(){}};
  const ctx2=vm.createContext({window:{SP_REACT:react,MILLENNIUM_API:api},MILLENNIUM_API:api,collectionStore:{GetUserCollectionsByName:()=>[c2],SaveCollection(){}},App:{WaitForServicesInitialized:async()=>{}},MainWindowBrowserManager:{},localStorage:{getItem:()=>bad,setItem(){}},console:{log(){},error(){}},Millennium:{},MILLENNIUM_BACKEND_IPC:ipc,setInterval:()=>1,clearInterval(){},setTimeout});
  vm.runInContext(code,ctx2);await flush();
  assert.deepEqual([...c2.apps],[527340],'corrupt config '+bad+' still starts');
 }
 // A backend failure on the first check must not stop the settings page from loading.
 const c3={apps:new Set(),m_setAddedManually:new Set(),get allApps(){return [...this.apps];},RemoveApps(){},Save(){}};
 const failingApi={...api,callable:()=>async()=>{throw new Error('backend down')}};
 const ctx3=vm.createContext({window:{SP_REACT:react,MILLENNIUM_API:failingApi},MILLENNIUM_API:failingApi,collectionStore:{GetUserCollectionsByName:()=>[c3],SaveCollection(){}},App:{WaitForServicesInitialized:async()=>{}},MainWindowBrowserManager:{},localStorage:{getItem:()=>null,setItem(){}},console:{log(){},error(){}},Millennium:{},MILLENNIUM_BACKEND_IPC:ipc,setInterval:()=>1,clearInterval(){},setTimeout});
 vm.runInContext(code,ctx3);await flush();
 const entry3=ctx3.window.MILLENNIUM_SIDEBAR_NAVIGATION_PANELS['luatools-collection'];assert(entry3,'settings page loads after a failed first check');
 const status3=entry3.content.type().props.children.find(c=>typeof c.type==='function'&&!c.props.type);
 assert.match(status3.type().props.description,/Last check failed.*backend down/);
 console.log('PASS: startup, unchanged poll, added game, removal, backend failure preservation, empty directory, all four settings, replace=false, settings-triggered poll, manual refresh, unload cleanup, corrupt saved settings, refresh button, status line, empty name guard, reset to defaults, failed first check still shows the page.');
})().catch(e=>{console.error(e);process.exitCode=1;});
