// Product integration: a separate, minimized Edge profile for public searches only.
// No stealth flags, CAPTCHA solving, personal browser profile or private sessions.
import fs from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {PublicWebDiscovery,parseSearchResults,parseBingResults} from './web-discovery.mjs';

const SEARCH_HOSTS=['html.duckduckgo.com','duckduckgo.com','www.duckduckgo.com','www.bing.com','bing.com'];
export const isSearchUrl=value=>{try{const u=new URL(value);return u.protocol==='https:'&&SEARCH_HOSTS.includes(u.hostname)&&!u.username&&!u.password;}catch{return false;}};
export const needsHuman=html=>/anomaly\.js|anomaly-modal|g-recaptcha|unusual traffic|verify you are human|b_captcha|turing\/captcha|id=["']?challenge-form|cf-challenge/i.test(html);
// Flags that keep a minimized window working at full speed while the user uses other programs.
// They only affect Nexo's own browser profile; they don't hide automation or solve challenges.
export const BACKGROUND_FLAGS=['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling'];
export class DevtoolsConnection {
 constructor(socket){this.socket=socket;this.next=0;this.pending=new Map();socket.addEventListener('message',event=>{let msg;try{msg=JSON.parse(String(event.data));}catch{return;}const request=this.pending.get(msg.id);if(!request)return;this.pending.delete(msg.id);clearTimeout(request.timer);if(msg.error)request.reject(Error('El navegador no pudo completar la operación.'));else request.resolve(msg.result||{});});socket.addEventListener('close',()=>{for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(Error('Se cerró la ventana del buscador. Volvé a iniciar la búsqueda.'));}this.pending.clear();});}
 static async connect(url){const u=new URL(url);if(u.protocol!=='ws:'||u.hostname!=='127.0.0.1'||!/^\/devtools\/browser\/[a-z0-9-]+$/i.test(u.pathname))throw Error('Conexión local de navegador inválida.');const socket=new WebSocket(u);await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{socket.close();reject(Error('No se pudo conectar con la ventana del buscador.'));},8000);socket.addEventListener('open',()=>{clearTimeout(timer);resolve();},{once:true});socket.addEventListener('error',()=>{clearTimeout(timer);reject(Error('No se pudo conectar con el navegador.'));},{once:true});});return new DevtoolsConnection(socket);}
 call(method,params={},sessionId){return new Promise((resolve,reject)=>{if(this.socket.readyState!==1)return reject(Error('La ventana de búsqueda está cerrada.'));const id=++this.next;const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('El navegador no respondió a tiempo.'));},method==='Runtime.evaluate'&&params.awaitPromise?30000:10000);this.pending.set(id,{resolve,reject,timer});this.socket.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));});}
 close(){this.socket.close();}
}
async function findEdge(){
 const roots=[process.env['ProgramFiles(x86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA].filter(Boolean);
 for(const root of roots){const executable=path.join(root,'Microsoft','Edge','Application','msedge.exe');try{await fs.access(executable);return executable;}catch{}}
 throw Error('No se encontró Microsoft Edge. Instalalo desde Microsoft para usar la búsqueda con navegador.');
}
const SNAPSHOT=`(()=>{const u=new URL(location.href);if(u.protocol!=='https:'||!${JSON.stringify(SEARCH_HOSTS)}.includes(u.hostname))return {url:location.href,otherPage:true};return {url:location.href,query:u.searchParams.get('q')||document.querySelector('input[name=q]')?.value||'',ready:document.readyState,html:document.documentElement.outerHTML.slice(0,1500000)};})()`;
export class SearchBrowser {
 constructor(profileDir,{connect=DevtoolsConnection.connect,launch=spawn,edge=findEdge,readFile=fs.readFile}={}){this.profileDir=path.resolve(profileDir);this.connect=connect;this.launch=launch;this.edge=edge;this.readFile=readFile;this.client=null;this.sessionId='';this.targetId='';}
 async endpoint(){const text=await this.readFile(path.join(this.profileDir,'DevToolsActivePort'),'utf8');const [line,browserPath]=text.trim().split(/\r?\n/);const port=Number(line);if(!Number.isInteger(port)||port<1024||port>65535||!/^\/devtools\/browser\/[a-z0-9-]+$/i.test(browserPath))throw Error('Puerto del navegador inválido.');return 'ws://127.0.0.1:'+port+browserPath;}
 async ensure(){
  if(this.client){try{await this.client.call('Target.getTargetInfo',{targetId:this.targetId});return;}catch{this.client.close();this.client=null;}}
  try{this.client=await this.connect(await this.endpoint());}catch{}
  if(!this.client){
   await fs.mkdir(this.profileDir,{recursive:true});const executable=await this.edge();
   // The profile is dedicated to Nexo. Debugging listens only on loopback, on a random port.
   const child=this.launch(executable,['--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+this.profileDir,'--no-first-run','--no-default-browser-check',...BACKGROUND_FLAGS,'--start-minimized','--new-window','about:blank'],{stdio:'ignore',windowsHide:true});
   let launchError=null;child.once('error',e=>{launchError=e;});child.unref();
   for(let i=0;i<40&&!this.client;i++){if(launchError)throw Error('No se pudo abrir Microsoft Edge.');await new Promise(r=>setTimeout(r,250));try{this.client=await this.connect(await this.endpoint());}catch{}}
   if(!this.client)throw Error('No se pudo preparar el buscador. Cerrá solo la ventana de búsqueda de Nexo y volvé a intentar.');
  }
  const targets=await this.client.call('Target.getTargets');
  const blank=targets.targetInfos?.find(t=>t.type==='page'&&t.url==='about:blank');
  const target=blank||await this.client.call('Target.createTarget',{url:'about:blank'});this.targetId=target.targetId;
  const attached=await this.client.call('Target.attachToTarget',{targetId:this.targetId,flatten:true});this.sessionId=attached.sessionId;
  await this.client.call('Page.enable',{},this.sessionId);
  await this.keepAwake();
  await this.windowState('minimized');
 }
 // The page keeps behaving as visible and focused while minimized or behind other windows.
 async keepAwake(){for(const [method,params] of [['Emulation.setFocusEmulationEnabled',{enabled:true}],['Page.setWebLifecycleState',{state:'active'}]])await this.client.call(method,params,this.sessionId).catch(()=>{});}
 async windowState(windowState){const {windowId}=await this.client.call('Browser.getWindowForTarget',{targetId:this.targetId});await this.client.call('Browser.setWindowBounds',{windowId,bounds:{windowState}});}
 async show(){await this.ensure();await this.windowState('normal');await this.client.call('Target.activateTarget',{targetId:this.targetId});}
 async navigate(url){if(!isSearchUrl(url))throw Error('Solo se permite abrir el buscador público.');await this.ensure();this.expectedQuery=new URL(url).searchParams.get('q');const result=await this.client.call('Page.navigate',{url},this.sessionId);if(result.errorText)throw Error('No se pudo abrir el buscador. Revisá la conexión.');await this.keepAwake();}
 async current({signal,previousHtml}={}){
  await this.ensure();let last=null;
  for(let i=0;i<125;i++){
   if(signal?.aborted)throw Error('Búsqueda detenida.');
   const result=await this.client.call('Runtime.evaluate',{expression:SNAPSHOT,returnByValue:true},this.sessionId);last=result.result?.value;
   // Someone used the search window for something else: Nexo doesn't read that page and opens the search again.
   if(last?.otherPage&&last.url!=='about:blank')throw Object.assign(Error('La ventana del buscador se usó para otra página; Nexo vuelve a abrir la búsqueda.'),{code:'BROWSER_MOVED'});
   if(last?.ready==='complete'&&last.html&&last.html!==previousHtml&&(needsHuman(last.html)||!this.expectedQuery||last.query===this.expectedQuery)){this.lastHtml=last.html;return {url:last.url,html:last.html};}
   await new Promise(r=>setTimeout(r,200));
  }
  throw Error('El buscador todavía no terminó de cargar. Revisá la ventana de búsqueda.');
 }
 async read(url,options){await this.navigate(url);return this.current(options);}
 async next(options){
  const previousHtml=this.lastHtml;if(needsHuman(previousHtml||''))return null;
  // Follow only the provider's own next-results form. Never submit a challenge form.
  const expression=`(()=>{if(!['html.duckduckgo.com','duckduckgo.com','www.duckduckgo.com'].includes(location.hostname))return false;const form=[...document.forms].find(f=>{const u=new URL(f.action,location.href);return u.origin===location.origin&&u.pathname==='/html/'&&[...f.querySelectorAll('input[type=submit],button')].some(b=>/^(next|siguiente)/i.test(b.value||b.textContent))&&Number(f.querySelector('input[name=s]')?.value)>0&&f.querySelector('input[name=q]')?.value===${JSON.stringify(this.expectedQuery)};});if(!form)return false;HTMLFormElement.prototype.submit.call(form);return true;})()`;
  const result=await this.client.call('Runtime.evaluate',{expression,returnByValue:true},this.sessionId);if(!result.result?.value)return null;
  return this.current({...options,previousHtml});
 }
 async close(){if(this.client&&this.targetId)await this.client.call('Target.closeTarget',{targetId:this.targetId}).catch(()=>{});this.client?.close();this.client=null;}
}
export class BrowserWebDiscovery extends PublicWebDiscovery {
 constructor({browser,onChallenge,delayMs=3500,signal,engines=['ddg','bing'],now=Date.now}={}){super({delayMs,signal});this.browser=browser;this.onChallenge=onChallenge;this.engines=engines;this.now=now;this.pausedUntil={};}
 slowDown(){this.delayMs=Math.max(this.delayMs,7000);}
 // When one search engine asks for a human check, Nexo rests that engine for a while and keeps going with the other one.
 // Only when every engine is resting does it ask the user to complete the check.
 available(engine){return (this.pausedUntil[engine]||0)<=this.now();}
 async pace(){
  if(this.signal?.aborted)throw Error('Búsqueda detenida.');
  const wait=Math.max(0,this.lastSearch+this.delayMs-Date.now());if(wait)await delay(wait,undefined,{signal:this.signal});
  if(this.signal?.aborted)throw Error('Búsqueda detenida.');
  this.lastSearch=Date.now();this.calls++;
 }
 async open(engine,url,q){
  let page=await this.browser.read(url,{signal:this.signal});
  if(!needsHuman(page.html))return page;
  this.slowDown();
  if(this.engines.some(e=>e!==engine&&this.available(e))){this.pausedUntil[engine]=this.now()+15*60e3;return null;}
  while(needsHuman(page.html)){
   if(!this.onChallenge)throw Error('Completá la verificación en la ventana del buscador.');
   await this.browser.show();await this.onChallenge({query:q,url:page.url});
   if(this.signal?.aborted)throw Error('Búsqueda detenida.');
   // Only after a user's explicit Continue; do not navigate/reload or solve the challenge.
   page=await this.browser.current({signal:this.signal});
  }
  this.pausedUntil={};return page;
 }
 async search(q){
  if(!this.engines.includes('ddg')||!this.available('ddg')&&this.engines.some(e=>e!=='ddg'&&this.available(e)))return [];
  await this.pace();this.query=q;
  const page=await this.open('ddg','https://html.duckduckgo.com/html/?q='+encodeURIComponent(q),q);
  return page?parseSearchResults(page.html):[];
 }
 // Second engine: different index, different accounts. Two pages per query.
 async searchAlt(q,pageNumber=0){
  if(!this.engines.includes('bing')||!this.available('bing'))return [];
  await this.pace();
  const page=await this.open('bing','https://www.bing.com/search?q='+encodeURIComponent(q)+'&setlang=es'+(pageNumber?'&first='+(pageNumber*10+1):''),q);
  return page?parseBingResults(page.html):[];
 }
 async nextPage(){
  if(this.signal?.aborted)throw Error('Búsqueda detenida.');
  const wait=Math.max(0,this.lastSearch+this.delayMs-Date.now());if(wait)await delay(wait,undefined,{signal:this.signal});
  if(this.signal?.aborted)throw Error('Búsqueda detenida.');
  const page=await this.browser.next({signal:this.signal});if(!page)return [];
  this.calls++;this.lastSearch=Date.now();let current=page;
  while(needsHuman(current.html)){if(!this.onChallenge)throw Error('Completá la verificación en la ventana del buscador.');this.slowDown();await this.browser.show();await this.onChallenge({query:this.query,url:current.url});if(this.signal?.aborted)throw Error('Búsqueda detenida.');current=await this.browser.current({signal:this.signal});}
  return parseSearchResults(current.html);
 }
}
export function waitForHuman(signal,present){
 return new Promise((resolve,reject)=>{let finished=false;const end=error=>{if(finished)return;finished=true;signal?.removeEventListener('abort',abort);error?reject(error):resolve();};const abort=()=>end(Error('Búsqueda detenida.'));if(signal?.aborted)return abort();signal?.addEventListener('abort',abort,{once:true});present(()=>end());});
}
