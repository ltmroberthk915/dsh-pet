/** Isolated Electron integration test. Run with DSH_PET_QA_DIR pointing
 * at an empty scratch directory. Real sandboxed windows stay hidden. */
import { app, BrowserWindow, protocol, screen } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { homedir, cpus } from 'node:os'
import { loadPetRegistry, petEntryView } from '../../lib/index.js'
import { pathToFileURL } from 'node:url'

const out = process.env.DSH_PET_QA_DIR
if (!out) throw Error('Provide a scratch directory')
mkdirSync(join(out,'user-data'),{recursive:true})
app.setPath('userData',join(out,'user-data'))
protocol.registerSchemesAsPrivileged([{ scheme:'dsh-app', privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true} }])
BrowserWindow.prototype.showInactive = function () {}
const report = {version: JSON.parse(readFileSync(resolve(import.meta.dirname,'../../package.json'))).version,
  checks: [], errors: [], samples: [], switches: []}
const sleep = ms => new Promise(r => setTimeout(r,ms))
const check = (name, ok, detail) => {
  if (!ok) throw Error(name + ' ' + JSON.stringify(detail))
  report.checks.push(name)
}
let state, reads = 0
const assets = new Set(), paths = new Set()
app.on('web-contents-created',(_,wc) => {
  wc.on('preload-error',(_,path,e)=>report.errors.push(e.message))
  wc.on('render-process-gone',(_,d)=>report.errors.push(d.reason))
  wc.on('console-message',e=>{ if (e.level === 'error') report.errors.push(e.message) })
})
const inspect = win => win.webContents.executeJavaScript(`(() => {
 const el=document.querySelector('[data-dsh-pet-animation]'), canvas=el?.querySelector('canvas')
 const frame=el?.querySelector('[data-dsh-pet-registered-frame]')
 const rect=el?.getBoundingClientRect()
 return { id:el?.dataset.dshCharacter, track:canvas?.dataset.dshPetTrack || el?.dataset.dshPetAnimation,
   ready:canvas ? canvas.height>0 && canvas.height<=200 && canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>100)
      : !!frame?.style.backgroundImage,
   width:rect?.width,height:rect?.height,x:rect?.x,y:rect?.y,
   hit:el?.dataset.dshPetHit, failed:document.body.innerText.includes('加载失败') }
 })()`)
const waitFor = async (fn, until=3000) => {
  const end = Date.now()+until
  while (Date.now()<end) { if (await fn()) return; await sleep(12) }
  throw Error('timeout waiting for ' + fn.toString())
}
const windows = () => BrowserWindow.getAllWindows().filter(w=>!w.isDestroyed() && w.webContents.getURL()==='dsh-app://pet/index.html')
async function sample(label) {
  const prev = new Map(app.getAppMetrics().map(p=>[p.pid,p.cpu.cumulativeCPUUsage]))
  const before=reads, start=performance.now()
  await sleep(Number(process.env.DSH_PET_QA_SAMPLE_MS || 2200))
  const metrics = app.getAppMetrics()
  // Electron can report a negative instantaneous sample for a newly launched
  // process. Take the delta of cumulative CPU seconds on matched PIDs instead.
  const ms = performance.now()-start
  const seconds=metrics.reduce((sum,p)=>sum+Math.max(0,p.cpu.cumulativeCPUUsage-(prev.get(p.pid)??p.cpu.cumulativeCPUUsage)),0)
  const cpuPercent = 100*seconds/(ms/1000)/cpus().length
  report.samples.push({label,windows:windows().length, requests:reads-before,
    privateByType:metrics.reduce((a,p)=>{a[p.type]=(a[p.type]??0)+Math.round(p.memory.privateBytes/1024);return a},{}),
    privateMiB:metrics.every(p=>p.memory.privateBytes!=null)?Math.round(metrics.reduce((n,p)=>n+p.memory.privateBytes,0)/1024):undefined,
    renderers:metrics.filter(p=>p.type==='Tab').length,
    workingSetMiB:Math.round(metrics.reduce((n,p)=>n+p.memory.workingSetSize,0)/1024),
    sampleMs:Math.round(ms), cpuPercent:Number.isFinite(cpuPercent)?Number(cpuPercent.toFixed(2)):null})
}
async function run() {
  await app.whenReady()
  const root=process.env.DSH_PET_QA_PACKAGE || resolve(import.meta.dirname,'../..')
  const { installDesktopPet } = await import(pathToFileURL(join(root,'desktop/pet-main.js')).href)
  report.packaged = !!process.env.DSH_PET_QA_PACKAGE
  report.hardwareAcceleration = app.isHardwareAccelerationEnabled()
  const reg=loadPetRegistry({packageRoot:root,singlePet:true,petsDir:'',dshPetsDir:''})
  const defs=reg.entries.map(e=>petEntryView(e,reg.globalVoice))
  check('19 roles',defs.length===19 && !reg.warnings.length,reg.warnings)
  const ids=defs.map(d=>d.id), whale='blue-whale-business'
  const brief=defs.map(({frames2d,gameplay,panel,live2d,...d})=>d)
  function make(id,index=0,animation='running-right'){
    const {displayName,description}=defs.find(d=>d.id===id)
    return {pet:{id,displayName,description}, petId:id, name:displayName, sessionId:'s'+index,primary:index===0,animation,
      phase:animation==='idle'?'idle':animation==='review'?'tool':'thinking',
      ...(animation.startsWith('running-') ? { generation:animation==='running-right'?'reasoning':'tool-arguments' } : {}),
      ...(animation==='review' ? {workCue:'read-files',toolCategory:'read'}:{}),
      performance:{tokensPerSecond:72+index*6,source:'sessionStats',sessionId:'s'+index},color:{palette:'ds'},sessionActive:true}
  }
  function select(...items) {
    state={...make(whale), currentSessionId:'s0',companions:items, sessions:[],
      display:{visible:true,size:118,desktopEnabled:true,multiPetEnabled:true,animationMode:'tick',animationTickSlope:1,
        animationTickIntercept:-60,animationFps:12,right:20,bottom:20,bubbleScale:1},
      affinity:{points:25,rank:'伙伴',rankEmoji:'*',pets:0,feeds:0,turns:1,petCooldown:false,feedCooldown:false},
      treats:{stocked:3,max:5}}
  }
  const navigation=[]
  const desktop=installDesktopPet({owner:()=>undefined,openMain:(id,target)=>navigation.push({id,target}),request:async path=>{
    if (path.startsWith('/api/pet/state')) return Response.json(state)
    if (path.startsWith('/api/pet/pets')) {
      const u=new URL(path,'http://pet.local')
      return Response.json(u.searchParams.has('summary') ? brief : defs.filter(d=>d.id===u.searchParams.get('id')))
    }
    if (path.startsWith('/api/pet/motion-events')) return new Response(null,{status:404})
    if (path.startsWith('/api/pet/original/whale-fish/0')) {
      return new Response(readFileSync(join(process.env.DSH_HOME??join(homedir(),'.dsh'),'pet-originals/v1/whale-fish/工作状态-思考冒泡.webm')),{headers:{'content-type':'video/webm'}})
    }
    if (path==='/api/pet/interact') return Response.json({ok:true,delta:0,reaction:'ok'})
    if (path.startsWith('/pet/')){
      const [, ,id,...parts]=path.split('/'),e=reg.byId(id),rel=parts.join('/')
      if(e?.servable.includes(rel)){
        reads++;assets.add(id);paths.add(path)
        return new Response(readFileSync(join(e.dir,rel)),{headers:{'content-type':'image/webp'}})
      }
    }
    report.errors.push('Missing '+path)
    return new Response(null,{status:404})
  }})
  const refresh=()=>desktop.configure({enabled:true,currentSessionId:'s0'})
  select(make(whale,0,'idle'))
  await refresh()
  const win=windows()[0]
  const expectPose=async (id,track)=>{
    let view
    try { await waitFor(async()=>{view=await inspect(win);return view?.id===id&&view.ready&&(!track || view.track===track)}) }
    catch { throw Error(JSON.stringify({expected:[id,track],view,errors:report.errors.slice(-3)})) }
    check(id+' '+track,view.hit?.split(':')[0]===id&&!view.failed,view)
  }
  await expectPose(whale,'idle')
  check('no wrong startup artwork',assets.size===1 && assets.has(whale),[...assets])
  await sample('cold-whale-idle')
  const checkPaint = async id => {
    await sleep(60)
    const shot = await win.webContents.capturePage(undefined,{stayHidden:true})
    const bitmap = shot.toBitmap()
    let solid=0, clear=0
    for(let i=3;i<bitmap.length;i+=4) {
      if (bitmap[i] > 180) solid++
      if (bitmap[i] === 0) clear++
    }
    check('composited artwork and transparent background '+id,solid>250 && clear>solid,{solid,clear})
  }
  if (process.env.DSH_PET_QA_CAPTURE) await checkPaint(whale)
  await win.webContents.executeJavaScript("document.querySelector('[data-dsh-character]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true}))")
  await waitFor(()=>win.webContents.executeJavaScript("!!document.querySelector('[data-pet-care-panel] [aria-keyshortcuts]')"))
  await sleep(180)
  const menu=await win.webContents.executeJavaScript(`(()=>{
    const panel=document.querySelector('[data-pet-care-panel]'), r=panel.getBoundingClientRect()
    return {w:r.width,h:r.height,inside:r.left>=0 && r.top>=0 && r.bottom<=innerHeight && r.right<=innerWidth,
      name:getComputedStyle(panel.querySelector('strong')).fontSize, selectors:panel.querySelectorAll('select').length}
  })()`)
  check('compact panel fits the native viewport',menu.inside&&menu.w<=214&&menu.h<=96&&menu.name==='11px'&&!menu.selectors,menu)
  await win.webContents.executeJavaScript("document.querySelector('[data-pet-care-panel] [aria-keyshortcuts]').click()")
  await waitFor(()=>navigation.length>0)
  check('desktop settings action does not switch sessions',navigation.length===1&&navigation[0].target==='settings'&&navigation[0].id===undefined,navigation)
  if (process.env.DSH_PET_QA_CAPTURE) {
    report.businessFrames = {}
    for(const track of Object.keys(defs.find(d=>d.id===whale).tracks)) {
      select(make(whale,0,track))
      state.display.animationActionFps=10
      await refresh()
      await expectPose(whale,track)
      const {columns,times}=await win.webContents.executeJavaScript(`new Promise(resolve=>{
        const el=document.querySelector('[data-dsh-pet-registered-frame]'), seen=new Set(),start=performance.now(),times=[]
        const finish=()=>{ob.disconnect();resolve({columns:[...seen],times})}
        const collect=()=>{
          if(el.dataset.track===${JSON.stringify(track)} && el.style.transform && el.style.backgroundImage) {
            seen.add(el.dataset.column)
            times.push([el.dataset.column,Math.round(performance.now()-start)])
          }
          if(seen.size===8) finish()
        }
        const ob=new MutationObserver(collect)
        collect()
        ob.observe(el,{attributes:true,attributeFilter:['data-column']})
        setTimeout(finish,2400)
      })`)
      report.businessFrames[track]=columns
      check('business 8 drawings '+track,columns.length===8,times)
    }
  }
  const total=Number(process.env.DSH_PET_QA_SWITCHES??100)
  for(let i=0;i<total;i++) {
    const id=ids[(i*7)%ids.length], track= i%2?'running-left':'running-right'
    const start=Date.now()
    select(make(id,0,track)); await refresh(); await expectPose(id,track)
    report.switches.push({id,ms:Date.now()-start})
    if (i < 19) {
      if (process.env.DSH_PET_QA_CAPTURE) await checkPaint(id)
      select(make(id,0,'review')); await refresh()
      await expectPose(id,reg.byId(id).frames2d && id!=='whale-fish'?'peek':'review')
    }
  }
  check('one window after switching',windows().length===1)
  if (total >= 19) {
    check('only packed refined whale palette used',paths.has('/pet/whale-girl-refined/compact/ds.png') &&
      ![...paths].some(p => p.startsWith('/pet/whale-girl-refined/palettes/')))
  }
  await sleep(500)
  await sample('after-switches')
  // Send real Chromium input to the hidden native window. Only the fixture's
  // cursor is simulated, so this cannot move the user's desktop pointer.
  const realCursor = screen.getCursorScreenPoint
  try {
    for (const [animation, mode, expected] of [['idle','work','running'], ['running-right','work','running-right'], ['idle',null,'idle']]) {
      const pet = make('doubao',0,animation)
      pet.gameplay = {mode,stats:{hunger:100,mood:100,energy:100,affection:100}}
      select(pet); await refresh(); await expectPose('doubao',expected)
      const before=win.getBounds(), view=await inspect(win)
      const x=Math.round(view.x+view.width/2), y=Math.round(view.y+view.height/2)
      let cursor={x:before.x+x,y:before.y+y}
      screen.getCursorScreenPoint=()=>cursor
      const wc=win.webContents
      wc.focus()
      wc.sendInputEvent({type:'mouseMove',x,y})
      await sleep(80)
      const opens=navigation.length
      wc.sendInputEvent({type:'mouseDown',x,y,button:'left',clickCount:1})
      await sleep(100)
      const held=(await inspect(win)).track
      for (let step=1; step<=4; step++) {
        cursor={x:cursor.x-9,y:cursor.y-6}
        const pos=win.getBounds()
        wc.sendInputEvent({type:'mouseMove',x:cursor.x-pos.x,y:cursor.y-pos.y,button:'left',modifiers:['leftButtonDown']})
        await sleep(60)
      }
      const moved=win.getBounds()
      wc.sendInputEvent({type:'mouseUp',x,y,button:'left',clickCount:1})
      await sleep(100)
      const after=win.getBounds()
      const detail={mode,animation,held,before,moved,after,opens:navigation.length-opens}
      ;(report.drags??=[]).push(detail)
      check('drag moves and stays '+animation+' '+mode,
        held==='drag' && Math.abs(moved.x-before.x+36)<=1 && Math.abs(moved.y-before.y+24)<=1 &&
        moved.x===after.x && moved.y===after.y && navigation.length===opens,detail)
      await expectPose('doubao',expected)
      check('drag preserves game mode '+animation+' '+mode,await wc.executeJavaScript("window.dshPetOverlay.call('state').then(s=>s.gameplay.mode)")===mode)
    }
  } finally { screen.getCursorScreenPoint=realCursor }
  for(const id of ['whale-fish',whale,'qwen','grok',whale]) {
    select(make(id,0,'idle')); await refresh()
  }
  await sleep(250)
  await expectPose(whale,'idle')
  select(make('whale-fish',0,'idle')); await refresh(); await expectPose('whale-fish','idle')
  if (process.env.DSH_PET_QA_MEDIA) {
    await win.webContents.executeJavaScript(`document.querySelector('[data-dsh-character]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true}))`)
    await waitFor(()=>win.webContents.executeJavaScript("!!document.querySelector('[data-pet-play]')"))
    await win.webContents.executeJavaScript("document.querySelector('[data-pet-play]').click()")
    await waitFor(()=>win.webContents.executeJavaScript("!!document.querySelector('select[aria-label=原版动作库]')"))
    const rect=await win.webContents.executeJavaScript(`(()=>{const r=document.querySelector('select[aria-label=原版动作库]').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,innerWidth,innerHeight]})()`)
    check('menu on screen',rect[0]>=0&&rect[1]>=0&&rect[2]<=rect[4]&&rect[3]<=rect[5],rect)
    const options=await win.webContents.executeJavaScript(`(()=>{const select=document.querySelector('select[aria-label=原版动作库]');select.value='0';select.dispatchEvent(new Event('change',{bubbles:true}));return select.options.length})()`)
    check('all originals listed',options===116,options)
    await waitFor(()=>win.webContents.executeJavaScript("document.querySelector('video')?.readyState>=2"))
    select(make('whale-fish')); await refresh(); await expectPose('whale-fish','running-right')
    check('work interrupts preview',await win.webContents.executeJavaScript("!document.querySelector('video')"))
  }
  select(make('gemini'));await refresh();await expectPose('gemini','running-right'); await sleep(450)
  await sample('one-running')
  check('running stride cached', report.samples.at(-1).requests === 0)
  const group=ids.filter(id=>reg.byId(id).frames2d).slice(0,10)
  select(...group.map((id,i)=>make(id,i)));await refresh()
  await waitFor(async()=>{const views=await Promise.all(windows().map(inspect));return views.length===10 && group.every(id=>views.some(v=>v.id===id&&v.ready&&v.track==='running-right'))},6000)
  await sleep(800)
  await sample('ten-running')
  check('ten running strides cached', report.samples.at(-1).requests === 0)
  const pids=windows().map(w=>w.webContents.getOSProcessId())
  check('ten independent windows in three renderers',new Set(pids).size===3,pids)
  check('initial primary renderer separate',pids.filter(pid=>pid===win.webContents.getOSProcessId()).length===1)
  const verifyWindows = async () => Promise.all(windows().map(async w => {
    const web=w.webContents
    const pref=web.getLastWebPreferences()
    const safe=await web.executeJavaScript("!window.opener && !window.require && !window.process && !!window.dshPetOverlay")
    check('sandbox and private bridge',safe && pref.sandbox && pref.contextIsolation && !pref.nodeIntegration && pref.webSecurity)
    const {sessionId,pet}=await web.executeJavaScript("window.dshPetOverlay.call('state')")
    const actual=await inspect(w)
    check('own artwork and session',actual.ready && pet.id===actual.id && state.companions.some(c=>c.sessionId===sessionId && c.pet.id===pet.id))
    return {w,sessionId}
  }))
  await verifyWindows()
  select(make(whale,0,'idle')); await refresh(); await sleep(600)
  check('background windows retired',windows().length===1)
  await sample('whale-after-retirement')
  if (process.env.DSH_PET_QA_IDLE) {
    select(...group.map((id,i)=>make(id,i,'idle')))
    await refresh()
    await waitFor(async()=>{const views=await Promise.all(windows().map(inspect));return views.length===10 && group.every(id=>views.some(v=>v.id===id&&v.ready&&v.track==='idle'))},6000)
    await sleep(10500)
    await sample('ten-idle')
    const before=await verifyWindows()
    const next=group.map((id,i)=>make(id,i,i%2?'running-left':'running-right')).filter(c=>c.sessionId!=='s1')
    select(...next)
    await refresh();await sleep(850)
    check('siblings survive the original secondary closing',windows().length===9 &&
      before.every(({w,sessionId})=>w.isDestroyed()===(sessionId==='s1')))
    await verifyWindows()
    select(...group.map((id,i)=>make(id,i)))
    await refresh(); await sleep(1000)
    check('regrouped',windows().length===10)
    await verifyWindows()
    select(make(whale,0,'idle')); await refresh(); await sleep(850)
    check('single after regroup',windows().length===1)
    await sample('after-regroup')
  }
  await desktop.configure({enabled:false})
  check('hide disposes all windows',windows().length===0)
  check('no renderer errors',report.errors.length===0,report.errors.slice(0,5))
  report.ok=true
}
run().catch(e=>report.failure=e.stack).finally(()=>{
  writeFileSync(join(out,'result.json'),JSON.stringify(report,null,2))
  app.exit(report.ok?0:1)
})
