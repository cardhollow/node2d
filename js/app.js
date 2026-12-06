(() => {
  'use strict';

  const { NodeSettings, COMPONENT_LABELS, createComponent, createNode, normalizeNode, normalizeFolder } = window.UIXNodeConfig;
  const { Assets } = window.UIXAssets;
  const UIXIcons = window.UIXIcons || Object.freeze({icons:{},get:()=>'',set:el=>el,hydrate(){}});
  const { scriptNodes } = window.UIXScriptNodes;
  const { createJoystick } = window.UIXUIComponents;

  const state = {
    project: { name: 'Untitled Node2D', created: false },
    scenes: [],
    currentSceneId: '',
    selectedId: 'scene-camera',
    mode: 'select',
    panels: { selectionPanel: true, componentPanel: true, selectionCollapsed: false, componentCollapsed: false },
    nextNodeId: 1,
    nextFolderId: 1,
    nextVariableId: 1,
    globalVariables: [],
    serverVariables: [],
    sceneVariablesByScene: Object.create(null),
    localVarsByNode: Object.create(null),
    uiComponentsByScene: Object.create(null),
    assets: Assets,
    activeAssetTab: 'Sprite',
    pan: { x: 0, y: 0 },
    zoom: 1,
    panelWidths: { dock: 570, split: 50, selection: 285, component: 285 },
    color: null,
    animationEdit: null,
    assetSelection: null,
    assetManagerSelection: new Set(),
    assetManagerSelectMode: false,
    localAssetImportSelection: new Set(),
    componentClipboard: null,
    nodeClipboard: null,
    selectedIds: [],
    selectionAnchorId: null,
    multiSelectionMode: false,
    history: { root: null, currentId: null, nodes: Object.create(null), busy: false, pending: null, pendingSeq: 0 },
    camera: {
      enabled: true,
      followId: 'this',
      horizontal: 0,
      vertical: 0,
      animation: 'Smooth',
      speed: 300,
      bgColor: '#202020',
      scale: 1,
      aspectRatio: '16:9',
      transform: { position: [0, 0], angle: [0] }
    },
    script: {
      nodeId: null, selectedNodeId: null, selectedNodeIds: [], selectionAnchorId: null, pan: { x: 0, y: 0 }, zoom: 1,
      nodesByNode: Object.create(null), connectionsByNode: Object.create(null), viewsByNode: Object.create(null),
      editingInput: null, clipboard: null, panelWidths:{left:260,right:250}, leftCollapsed:false, rightCollapsed:false
    },
    dragTree: null,
    runtime: { running: false, debug: false, serverVariables: [], bodies: [], physicsBodies: [], renderBodies: [], renderOrderDirty: false, nodeEntries: [], nodeList: [], nodeById: new Map(), bodyById: new Map(), parentById: new Map(), numericIds: new Set(), nextNumericId: 1, scriptById: new Map(), scriptOwnerById: new Map(), eventScriptsByName: new Map(), eventScriptsByNode: new Map(), routesByScriptOutput: new Map(), defByName: new Map(), compiledScriptById: new Map(), compiledPlanByNode: new Map(), compiledPlanCache: new Map(), compiledRunnerCache: new Map(), expressionCache: new Map(), contextByNode: new Map(), scriptStartById:new Map(), valueTickPool:[], valueTickCompactCounter:0, nextValueTickSessionId:1, fixedTickCounter:0, inOnTickDispatch:false, liveChangedScripts:new Set(), colorInputEditors:null, textInputEditors:new Map(), textInputEditor:null, variableMaps: { global: new Map(), server: new Map(), scene: new Map(), local: new Map() }, activeSceneVariableOverlayMap: null, activeSceneVariableOverlayIndexMap: null, activeSceneVariableOverlayDirty: [], executionPool: { stackPc: [], stackNode: [], top: 0, maxOps: 20000 }, shared: null, pendingOnLoad: [], renderCtx: null, renderCanvas: null, camera: null, timers: [], intervalStates: Object.create(null), audio: [], lastError: '', events: { key: Object.create(null), lastKey: '' }, mic: { enabled: false, decibel: -100, speech: '', stream: null, audioContext: null, source: null, analyser: null, buffer: null, speechRecognition: null, speechActive: false, pickupActive: false } },
    game: { preferredSceneId: '', screenType: 'Windowboxing', requirements: { 'Use Mic': false }, mic: { speechLanguage: 'en-US', continuous: true, interimResults: true } },
    ui: {
      componentCollapsed: Object.create(null),
      globalVariablesCollapsed: true,
      serverVariablesCollapsed: true,
      sceneVariablesCollapsed: true,
      localVariablesCollapsed: true,
      scriptGroupCollapsed: Object.create(null),
      scriptLibraryFilter: '',
      scriptLibrarySortBy: 'Group',
      scriptLibrarySortDirection: 'Ascending',
      expressionGroupCollapsed: Object.create(null),
      variableCollapsed: Object.create(null),
      selectedComponentKey: '',
      renderOrderCache: null,
      renderOrderSceneId: '',
      editorVisualCacheRevision: 0,
      variablesTreeExpanded: false,
      worldSceneTreeExpanded: true
    }
  };

  let longPressTimer = null;
  let resetScriptCanvasInteraction = () => {};
  function saveScriptViewport(){
    const id=state.script.nodeId;if(!id)return;
    if(!state.script.viewsByNode)state.script.viewsByNode=Object.create(null);
    const pan={x:Number(state.script.pan?.x)||0,y:Number(state.script.pan?.y)||0};
    const zoom=Number(state.script.zoom);
    state.script.viewsByNode[id]={pan,zoom:Number.isFinite(zoom)?clamp(zoom,.25,4):1};
  }
  let modalStack = [];
  let confirmAction = null;
  let suppressClickUntil = 0;
  let assetImageCache = new Map();
  const editorModifierState = {shiftKey:false, ctrlKey:false, altKey:false, metaKey:false};
  let dpr = 1;
  let editorAnimationRAF = 0;
  let workspaceContext = null;
  const editorVisualCache = new WeakMap();
  const subCameraSurfaceCache = new WeakMap();
  const runtimeCameraSurfaceCache = new WeakMap();
  const runtimeSubCameraStack = new Set();
  const textMetricsCache = new WeakMap();
  const colorCssCache = new Map();
  const EDITOR_SETTINGS_STORE='uix.editor.settings.v1';
  const CURRENT_PROJECT_SESSION_NAME='uix.currentProject.name';
  const CURRENT_PROJECT_SESSION_ID='uix.currentProject.localNdcId';
  const FLAPPY_BIRD_SAMPLE_FLAG='flappybirdsample';
  const FLAPPY_BIRD_SAMPLE_RELATIVE='./samples/flappybird.ndc';
  const FLAPPY_BIRD_SAMPLE_ROOT='/samples/flappybird.ndc';
  const DEFAULT_EDITOR_SETTINGS={moveScaleSnap:1,rotateSnap:0,scaleGizmo:'Arrow',multiSelectionUnifiedEditing:true,autoSave:false,autoSaveIntervalSec:30,createNewMissingComponent:false,showCollider:true,showJoints:true,debugVariableRecentFirst:true,debugOverlayOpacity:25};
  let editorSettingsCache=null;
  function openUpdates(){
    const frame=$('#updatesFrame');
    if(frame && !frame.getAttribute('src')) frame.src='updates/index.html';
    showModal($('#updatesModal'));
    requestAnimationFrame(()=>{if(frame && !frame.getAttribute('src'))frame.src='updates/index.html';});
  }
  async function loadNode2DVersion(){
    const label=$('#node2dVersion');
    if(!label)return;
    try{
      const response=await fetch('manifest.json',{cache:'no-store'});
      if(!response.ok)throw new Error('manifest '+response.status);
      const manifest=await response.json();
      const version=String(manifest?.version||'').trim();
      label.textContent=version?`v${version.replace(/^v/i,'')}`:'v—';
    }catch{label.textContent='v—';}
  }
  let autoSaveTimer=0;
  function normalizeEditorSettings(raw){
    const out={...DEFAULT_EDITOR_SETTINGS};
    if(raw&&typeof raw==='object'){Object.keys(DEFAULT_EDITOR_SETTINGS).forEach(k=>{if(Object.prototype.hasOwnProperty.call(raw,k))out[k]=raw[k];});}
    out.moveScaleSnap=Number.isFinite(Number(out.moveScaleSnap))?Math.max(0,Number(out.moveScaleSnap)):DEFAULT_EDITOR_SETTINGS.moveScaleSnap;
    out.rotateSnap=Number.isFinite(Number(out.rotateSnap))?Math.max(0,Number(out.rotateSnap)):DEFAULT_EDITOR_SETTINGS.rotateSnap;
    out.scaleGizmo=out.scaleGizmo==='Full'?'Full':'Arrow';
    out.multiSelectionUnifiedEditing=out.multiSelectionUnifiedEditing!==false;
    out.autoSave=!!out.autoSave;
    out.autoSaveIntervalSec=Number.isFinite(Number(out.autoSaveIntervalSec))?clamp(Number(out.autoSaveIntervalSec),1,86400):DEFAULT_EDITOR_SETTINGS.autoSaveIntervalSec;
    out.createNewMissingComponent=!!out.createNewMissingComponent;
    out.showCollider=out.showCollider!==false;
    out.showJoints=out.showJoints!==false;
    out.debugVariableRecentFirst=out.debugVariableRecentFirst!==false;
    out.debugOverlayOpacity=Number.isFinite(Number(out.debugOverlayOpacity))?clamp(Number(out.debugOverlayOpacity),0,100):DEFAULT_EDITOR_SETTINGS.debugOverlayOpacity;
    return out;
  }
  function getEditorSettings(){
    if(!editorSettingsCache){
      let saved=null;
      try{saved=JSON.parse(localStorage.getItem(EDITOR_SETTINGS_STORE)||'null');}catch{}
      editorSettingsCache=normalizeEditorSettings(saved);
    }
    return {...editorSettingsCache};
  }
  function saveEditorSettings(settings){
    const value=normalizeEditorSettings({...getEditorSettings(),...(settings||{})});
    editorSettingsCache=value;
    try{localStorage.setItem(EDITOR_SETTINGS_STORE,JSON.stringify(value));}catch{}
    resetAutoSaveTimer();
    return {...value};
  }
  function resetAutoSaveTimer(){clearTimeout(autoSaveTimer);autoSaveTimer=0;const st=getEditorSettings();if(!st.autoSave||!hasLoadedProject())return;autoSaveTimer=setTimeout(async()=>{if(hasLoadedProject()){await saveProjectToProjectStorage(true);}resetAutoSaveTimer();},Math.max(1,Number(st.autoSaveIntervalSec)||30)*1000);}
  function rememberCurrentProjectSession(){try{if(!state.project?.created){sessionStorage.removeItem(CURRENT_PROJECT_SESSION_NAME);sessionStorage.removeItem(CURRENT_PROJECT_SESSION_ID);return;}sessionStorage.setItem(CURRENT_PROJECT_SESSION_NAME,String(state.project.name||'Untitled Node2D'));if(state.project.localNdcId)sessionStorage.setItem(CURRENT_PROJECT_SESSION_ID,String(state.project.localNdcId));else sessionStorage.removeItem(CURRENT_PROJECT_SESSION_ID);}catch{}}
  function clearCurrentProjectSession(){try{sessionStorage.removeItem(CURRENT_PROJECT_SESSION_NAME);sessionStorage.removeItem(CURRENT_PROJECT_SESSION_ID);}catch{}}
  function readCurrentProjectSession(){try{return{name:sessionStorage.getItem(CURRENT_PROJECT_SESSION_NAME)||'',id:sessionStorage.getItem(CURRENT_PROJECT_SESSION_ID)||''};}catch{return{name:'',id:''};}}
  function snapEditorValue(value,step){const n=Number(value);if(!Number.isFinite(n)||!step||step<=0)return n;return Number((Math.round(n/step)*step).toFixed(12));}

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const clone = v => {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(clone);
    const out = {};
    Object.keys(v).forEach(k => { out[k] = clone(v[k]); });
    return out;
  };
  const runtimeClone = v => {
    try { return typeof structuredClone === 'function' ? structuredClone(v) : clone(v); }
    catch { return clone(v); }
  };
  const VALUE_TICK_SLOT = Symbol('node2d.valueTickSlot');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

  const SCREEN_TYPES=['Stretch','Windowboxing','Crop','Smart Camera'];
  function normalizeScreenType(v){ return SCREEN_TYPES.includes(v)?v:'Windowboxing'; }
  const CAMERA_ASPECT_PATTERN=/^\s*[0-9]+(?:\.[0-9]+)?\s*:\s*[0-9]+(?:\.[0-9]+)?\s*$/;
  function normalizeCameraAspect(v){
    const raw=String(v??'16:9').trim();
    const m=raw.match(/^([0-9]+(?:\.[0-9]+)?)\s*:\s*([0-9]+(?:\.[0-9]+)?)$/);
    if(!m)return '16:9';
    const w=Number(m[1]),h=Number(m[2]);
    if(!(w>0&&h>0))return '16:9';
    return `${m[1]}:${m[2]}`;
  }
  function cameraAspectRatio(cam=state.camera){
    const raw=String(cam?.aspectRatio||'16:9');
    const m=raw.match(/^([0-9]+(?:\.[0-9]+)?)\s*:\s*([0-9]+(?:\.[0-9]+)?)$/);
    const w=Number(m?.[1]),h=Number(m?.[2]);
    return w>0&&h>0?w/h:16/9;
  }
  function cameraViewBaseSize(cam=state.camera){
    const scale=Math.max(.01,Number(cam?.scale)||1),h=720/scale,w=h*cameraAspectRatio(cam);
    return {w,h};
  }
  function cameraReferenceWorldSize(cam=state.camera){
    const h=720,w=h*cameraAspectRatio(cam);
    return {w,h};
  }
  function cameraVisibleViewForDisplay(cam,type,width,height){
    const base=cameraViewBaseSize(cam);width=Math.max(1,Number(width)||1);height=Math.max(1,Number(height)||1);
    if(type==='Crop'){
      const fit=Math.max(width/base.w,height/base.h);
      return {w:width/fit,h:height/fit};
    }
    if(type==='Smart Camera'){
      const displayAspect=width/height,baseAspect=base.w/base.h;
      if(displayAspect>baseAspect)return {w:base.h*displayAspect,h:base.h};
      if(displayAspect<baseAspect)return {w:base.w,h:base.w/displayAspect};
    }
    return {w:base.w,h:base.h};
  }
  // Match the in-editor camera guide to the viewport used by Play/Debug.  The
  // runtime toolbar takes 44 CSS pixels; the canvas itself fills the remainder.
  function editorRuntimeViewportSize(){
    const vv=window.visualViewport;
    const width=Math.max(1,Number(vv?.width)||Number(window.innerWidth)||1280);
    const fullHeight=Math.max(1,Number(vv?.height)||Number(window.innerHeight)||720);
    return {width,height:Math.max(1,fullHeight-44)};
  }
  function updateGameScreenPreview(){
    const frame=$('#gameScreenPreviewFrame');
    if(!frame)return;
    const type=normalizeScreenType(state.game?.screenType);
    const display=editorRuntimeViewportSize();
    const view=cameraVisibleViewForDisplay(state.camera,type,display.width,display.height);
    const ratio=Math.max(.05,Number(view.w)||1)/Math.max(.05,Number(view.h)||1);
    const maxW=100,maxH=80;
    let w,h;
    if(ratio>=maxW/maxH){w=maxW;h=w/ratio;}else{h=maxH;w=h*ratio;}
    frame.style.width=`${Math.max(4,w).toFixed(2)}px`;
    frame.style.height=`${Math.max(4,h).toFixed(2)}px`;
    const title=$('#gameScreenPreviewTitle'),details=$('#gameScreenPreviewDetails');
    if(title)title.textContent=type;
    if(details)details.textContent=`Visible frame ${Math.round(view.w)} × ${Math.round(view.h)} · updates live`;
  }
  function runtimeCameraMapping(canvas,cam=state.runtime?.camera||state.camera){
    const m=runtimeProjection(canvas),base=cameraViewBaseSize(cam),view=cameraVisibleViewForDisplay(cam,m.type,m.width,m.height);
    let scaleX,scaleY;
    if(m.type==='Windowboxing'){
      const fit=Math.min(m.width/base.w,m.height/base.h);scaleX=scaleY=fit;
    }else if(m.type==='Stretch'){
      scaleX=m.width/base.w;scaleY=m.height/base.h;
    }else if(m.type==='Crop'){
      const fit=Math.max(m.width/base.w,m.height/base.h);scaleX=scaleY=fit;
    }else{
      const fit=Math.min(m.width/view.w,m.height/view.h);scaleX=scaleY=fit;
    }
    return {m,baseW:base.w,baseH:base.h,viewW:view.w,viewH:view.h,scaleX,scaleY};
  }
  function defaultCamera(){ return { enabled:true, followId:'this', horizontal:0, vertical:0, animation:'Smooth', speed:300, bgColor:'#202020', scale:1, aspectRatio:'16:9', transform:{position:[0,0],angle:[0]} }; }
  const CAMERA_ANIMATIONS=['Quick','Smooth','Linear','Ease In','Ease Out','Ease In Out','Sine In','Sine Out','Sine In Out','Back In Out'];
  function ensureSceneCamera(scene){ if(!scene)return defaultCamera(); if(!scene.camera) scene.camera=defaultCamera(); scene.camera.aspectRatio=normalizeCameraAspect(scene.camera.aspectRatio); return scene.camera; }
  function syncSceneCamera(){ const scene=currentScene(); if(scene){ state.camera=ensureSceneCamera(scene); } }
  function defaultSkyBox(){
    return {id:`skybox-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,name:'Sky Box',index:0,enabled:true,mode:'Fixed',renderMode:'Crop',scaleX:0,scaleY:0,repeatX:0,repeatY:0,source:'Sprite',sprites:[],animations:[],variation:'Singular',modulate:'#FFFFFFFF',strength:100,opacity:100,randomRotation:false,pixelated:true,closedGap:true,directionalMovement:false,scope:'Individual',fixedCoordinates:false,orientationAware:false,directionDeg:0,speed:0};
  }
  function normalizeSkyAssetEntry(entry){
    if(typeof entry==='string')return {name:entry.split('/').pop()||'Sprite',src:entry};
    if(!entry||typeof entry!=='object')return null;
    const src=String(entry.src??entry.value??'');if(!src)return null;
    return {name:String(entry.name||entry.label||'Sprite'),src,assetId:entry.assetId||entry.id||undefined};
  }
  function normalizeWorldScene(scene){
    if(!scene||typeof scene!=='object')return {skyBox:null,skyBoxes:[]};
    if(!scene.worldScene||typeof scene.worldScene!=='object')scene.worldScene={skyBox:null};
    const world=scene.worldScene;
    // Migrate old one-Sky-Box projects without discarding their existing data.
    if(!Array.isArray(world.skyBoxes))world.skyBoxes=world.skyBox&&typeof world.skyBox==='object'?[world.skyBox]:[];
    const base=defaultSkyBox();
    world.skyBoxes=world.skyBoxes.filter(s=>s&&typeof s==='object');
    world.skyBoxes.forEach((sky,i)=>{
      sky.id=String(sky.id||`skybox-${i+1}-${Math.random().toString(36).slice(2,7)}`);
      sky.name=String(sky.name||`Sky Box ${i+1}`);
      sky.index=Number.isFinite(Number(sky.index))?Number(sky.index):i;
      sky.enabled=sky.enabled!==false;
      sky.mode=['Tile','Tiled Screen'].includes(sky.mode)?sky.mode:'Fixed';
      sky.renderMode=['Crop','Stretch','Contain','Repeat'].includes(sky.renderMode)?sky.renderMode:'Crop';
      sky.pixelated=sky.pixelated!==false;
      ['scaleX','scaleY'].forEach(k=>{sky[k]=Number.isFinite(Number(sky[k]))?Number(sky[k]):0;});
      ['repeatX','repeatY'].forEach(k=>{sky[k]=Math.max(0,Math.floor(Number(sky[k])||0));});
      sky.source=sky.source==='Animation'?'Animation':'Sprite';
      sky.sprites=(Array.isArray(sky.sprites)?sky.sprites:[]).map(normalizeSkyAssetEntry).filter(Boolean);
      sky.animations=(Array.isArray(sky.animations)?sky.animations:[]).map((a,j)=>({name:String(a?.name||`Animation ${j+1}`),fps:Math.max(1,Math.min(60,Number(a?.fps)||8)),frames:(Array.isArray(a?.frames)?a.frames:[]).map(normalizeSkyAssetEntry).filter(Boolean)}));
      sky.variation=['Random','Alternates','AlternateX','AlternateY','AlternateBoth'].includes(sky.variation)?sky.variation:'Singular';
      sky.modulate=typeof sky.modulate==='string'&&sky.modulate?sky.modulate:base.modulate;
      sky.strength=Math.max(0,Math.min(100,Number.isFinite(Number(sky.strength))?Number(sky.strength):100));
      sky.opacity=Math.max(0,Math.min(100,Number.isFinite(Number(sky.opacity))?Number(sky.opacity):100));
      sky.randomRotation=!!sky.randomRotation;sky.closedGap=sky.closedGap!==false;
      sky.directionalMovement=!!sky.directionalMovement;sky.scope=sky.scope==='All'?'All':'Individual';sky.fixedCoordinates=!!sky.fixedCoordinates;sky.orientationAware=!!sky.orientationAware;
      sky.directionDeg=Number.isFinite(Number(sky.directionDeg))?Number(sky.directionDeg):0;
      sky.speed=Number.isFinite(Number(sky.speed))?Number(sky.speed):0;
    });
    world.skyBoxes.sort((a,b)=>Number(a.index)-Number(b.index));
    // Compatibility alias: older project/runtime code expects the first box.
    world.skyBox=world.skyBoxes[0]||null;
    return world;
  }
  function sceneSkyBoxes(scene){return normalizeWorldScene(scene).skyBoxes||[];}
  function syncSkyBoxCompatibility(world){world.skyBox=world.skyBoxes?.[0]||null;}
  function makeScene(name) {
    return { id: `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'scene'}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name, nodes: [], variables: [], camera: defaultCamera(), worldScene:{skyBox:null} };
  }
  function currentScene() { return state.scenes.find(s => s.id === state.currentSceneId) || state.scenes[0]; }

  function allNodes(scene = currentScene()) {
    const out = [];
    const walk = (items, parent = null) => {
      for (const node of (Array.isArray(items) ? items : [])) {
        if (!node || typeof node !== 'object') continue;
        if (node.type === 'folder') normalizeFolder(node);
        out.push({ node, parent });
        if (node.type === 'folder') walk(node.children, node);
      }
    };
    walk(scene?.nodes);
    return out;
  }
  function ensureNodeIndices(scene=currentScene()) {
    const entries=allNodes(scene).filter(x=>x.node?.type==='node');
    let max=-1;
    entries.forEach(({node})=>{const c=node.components?.find(c=>c?.type==='node');if(c&&Number.isFinite(Number(c.index)))max=Math.max(max,Math.floor(Number(c.index)));});
    let next=max+1;
    entries.forEach(({node})=>{normalizeNode(node);const c=node.components?.find(c=>c?.type==='node');if(!c)return;if(!Number.isFinite(Number(c.index))){c.index=next++;}});
    return entries.map(x=>x.node);
  }
  function nodeIndex(node) {
    const c=node?.components?.find(c=>c?.type==='node');
    return Number.isFinite(Number(c?.index)) ? Math.max(0,Math.floor(Number(c.index))) : 0;
  }
  function sortedRenderNodes(scene=currentScene()) {
    if(scene===currentScene()&&state.ui.renderOrderSceneId===scene?.id&&Array.isArray(state.ui.renderOrderCache)){
      return state.ui.renderOrderCache;
    }
    const ordered=ensureNodeIndices(scene).filter(node=>node.type==='node').sort((a,b)=>nodeIndex(a)-nodeIndex(b));
    if(scene===currentScene()){
      state.ui.renderOrderSceneId=scene?.id||'';
      state.ui.renderOrderCache=ordered;
    }
    return ordered;
  }
  function reorderNodeIndex(node,targetIndex){
    const nodes=sortedRenderNodes();const i=nodes.indexOf(node);if(i<0)return;
    const target=clamp(Math.floor(Number(targetIndex)||0),0,nodes.length-1);if(i===target)return;
    const other=nodes[target];
    const a=node.components?.find(x=>x?.type==='node');
    const b=other?.components?.find(x=>x?.type==='node');
    if(!a||!b)return;
    const ai=Number.isFinite(Number(a.index))?Math.floor(Number(a.index)):0;
    const bi=Number.isFinite(Number(b.index))?Math.floor(Number(b.index)):0;
    a.index=bi;b.index=ai;
    state.ui.renderOrderCache=null;state.ui.renderOrderSceneId='';
  }
  function moveNodeIndex(node,delta){
    if(!node)return;ensureNodeIndices();const nodes=sortedRenderNodes(),i=nodes.indexOf(node),target=i+Number(delta||0);
    if(i<0||target<0||target>=nodes.length)return status(Number(delta)>0?'Already at top':'Already at bottom');
    pushHistory();reorderNodeIndex(node,target);renderAll();status(`${node.name} moved ${Number(delta)>0?'up':'down'}`);
  }
  function setNodeIndex(node,value){
    if(!node)return;
    const n=Math.max(0,Number.isFinite(Number(value))?Math.floor(Number(value)):0);
    const c=node.components?.find(x=>x?.type==='node');
    if(!c||nodeIndex(node)===n)return;
    pushHistory();c.index=n;state.ui.renderOrderCache=null;state.ui.renderOrderSceneId='';renderAll();status(`${node.name} index set to ${nodeIndex(node)}`);
  }
  function componentTransferPayload(target){
    if(!target?.comp)return null;
    const payload={component:clone(target.comp),type:target.comp.type,scriptNodes:[],connections:[]};
    if(target.comp.type==='script'&&target.node){
      payload.scriptNodes=clone(state.script.nodesByNode[target.node.id]||[]);
      payload.connections=clone(state.script.connectionsByNode[target.node.id]||[]);
    }
    return payload;
  }
  function applyComponentTransferPayload(node,payload){
    if(!node||!payload?.component)return;
    normalizeNode(node);
    const next=clone(payload.component);
    next.type=payload.type;
    const index=node.components.findIndex(c=>c?.type===payload.type);
    if(index>=0)node.components[index]=next;else node.components.push(next);
    if(payload.type==='script'){
      const scripts=clone(payload.scriptNodes||[]),connections=clone(payload.connections||[]),map=new Map();
      scripts.forEach(sn=>{const oldId=sn.id;sn.id=`snode-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;map.set(oldId,sn.id);});
      state.script.nodesByNode[node.id]=scripts;
      state.script.connectionsByNode[node.id]=(connections||[]).map(c=>({...c,from:map.get(c.from)||c.from,to:map.get(c.to)||c.to})).filter(c=>c.from&&c.to);
    }
    normalizeNode(node);
  }
  function applyComponentToSameNamedNodes(target){
    if(!target?.node||!target?.comp)return;
    const sourceName=String(target.node.name??'');
    const matches=allNodes().map(x=>x.node).filter(node=>node?.type==='node'&&String(node.name??'')===sourceName);
    if(!matches.length)return status('No matching Nodes found');
    const payload=componentTransferPayload(target);
    if(!payload)return;
    pushHistory(`Apply to all - ${sourceName||'Node'}`);
    matches.forEach(node=>applyComponentTransferPayload(node,payload));
    renderSelectionTree();renderComponentPanel();drawWorkplace();
    status(`Applied ${COMPONENT_LABELS[payload.type]||payload.type} to ${matches.length} Node${matches.length===1?'':'s'} named ${sourceName||'Node'}`);
  }

  function captureRuntimeSceneState(){
      const rt=state.runtime;
      const scene=clone(rt.scene);
      const bodyStates=(rt.bodies||[]).map(b=>({
        nodeId:b?.node?.id||'',
        t:{
          position:[Number(b?.t?.position?.[0])||0,Number(b?.t?.position?.[1])||0],
          scale:[Number(b?.t?.scale?.[0]??1),Number(b?.t?.scale?.[1]??1)],
          angle:[Number(b?.t?.angle?.[0])||0]
        },
        vx:Number(b?.vx)||0,
        vy:Number(b?.vy)||0,
        omega:Number(b?.omega)||0,
        colliding:!!b?.colliding,
        renderIndex:Number(b?.renderIndex)||0,
        physics:b?.physics?clone(b.physics):null,
        collider:b?.collider?clone(b.collider):null
      }));

      const sceneNodes=runtimeAllNodes(scene).map(({node})=>node);
      const sceneNodeIds=new Set(sceneNodes.filter(Boolean).map(n=>String(n.id)));
      const dynamicScriptsByNode=Object.create(null);
      const dynamicConnectionsByNode=Object.create(null);
      const localVarsByNode=Object.create(null);

      for(const node of sceneNodes.filter(n=>n?.type==='node')){
        dynamicScriptsByNode[node.id]=runtimeClone(rt.dynamicScriptsByNode?.[node.id]||[]);
        dynamicConnectionsByNode[node.id]=runtimeClone(rt.dynamicConnectionsByNode?.[node.id]||[]);
        localVarsByNode[node.id]=runtimeClone(rt.localVarsByNode?.[node.id]||[]);
      }

      const followTargets=runtimeClone(rt.followTargets||{});
      const aiTargets=runtimeClone(rt.aiTargets||{});
      const intervalStates=runtimeClone(rt.intervalStates||{});
      const timers=runtimeClone((rt.timers||[]).map(t=>({
        ...t,
        callback:null
      })));
      const signalQueue=runtimeClone(rt.signalQueue||[]);
      const inputs=runtimeClone(rt.inputs||{});
      const events=runtimeClone(rt.events||{});
      const joysticks=runtimeClone(rt.joysticks||[]);
      const activeJoystickPointers=runtimeClone(rt.activeJoystickPointers||{});

      return {
        version:2,
        scene,
        sceneId:rt.sceneId,
        bodies:bodyStates,
        camera:clone(rt.camera),
        globalVariables:clone(rt.globalVariables||[]),
        serverVariables:clone(rt.serverVariables||[]),
        sceneVariablesByScene:clone(rt.sceneVariablesByScene||{}),
        localVarsByNode,
        dynamicScriptsByNode,
        dynamicConnectionsByNode,
        followTargets,
        aiTargets,
        intervalStates,
        timers,
        signalQueue,
        inputs,
        events,
        joysticks,
        activeJoystickPointers,
        animationStates:runtimeClone(rt.animationStates||{}),
        particles:[],
        particleGroups:runtimeSnapshotParticleGroups(),
        frameCounter:Number(rt.frameCounter)||0,
        runtimeSceneNodeIds:[...sceneNodeIds],
        nextNumericId:Number(rt.nextNumericId)||1
      };
    }

  function runtimeSaveState(name='default') {
    const rt=state.runtime;
    if(!rt?.running){ status('Save State can only be used while playing'); return false; }
    const key=String(name??'').trim()||'default';
    const snapshot=captureRuntimeSceneState();
    snapshot.savedAt=Date.now();
    rt.savedStates=rt.savedStates||Object.create(null);
    rt.savedStates[key]=runtimeClone(snapshot);
    runtimeOutput('info',`State saved: ${key}`);
    return true;
  }

  function runtimeLoadState(name='default') {
    const rt=state.runtime;
    if(!rt?.running){ status('Load State can only be used while playing'); return false; }
    const key=String(name??'').trim()||'default';
    const saved=rt.savedStates?.[key];
    if(!saved){ runtimeOutput('warn',`State not found: ${key}`); return false; }

    // Replace the live runtime in-place. Do not call loadScene(), resetRuntimeScene(),
    // startRuntime(), or run the Scene onLoad path. The saved snapshot IS the new runtime.
    const oldOutput=Array.isArray(rt.output)?rt.output:[];
    const oldOutputOpen=!!rt.outputOpen;
    const restored=restoreRuntimeSceneState(runtimeClone(saved));
    if(!restored){ runtimeOutput('error',`Failed to load state: ${key}`); return false; }

    state.runtime.output=oldOutput;
    state.runtime.outputOpen=oldOutputOpen;
    state.runtime.savedStates=rt.savedStates;
    state.runtime.running=true;
    state.runtime.runtimeFailed=false;
    renderRuntimeOutput?.();
    drawRuntime?.();
    return true;
  }

  function runtimeRemoveState(name='default') {
    const rt=state.runtime;
    if(!rt)return false;
    const key=String(name??'').trim()||'default';
    if(!rt.savedStates||!Object.prototype.hasOwnProperty.call(rt.savedStates,key))return false;
    delete rt.savedStates[key];
    return true;
  }

  function runtimeClearState() {
    const rt=state.runtime;
    if(!rt)return false;
    rt.savedStates=Object.create(null);
    return true;
  }

  function requestRuntimeSceneLoad(name) {
    const rt=state.runtime;
    if(!rt?.running){ runtimeOutput('warn','loadScene() can only be used while playing'); return false; }
    const raw=String(name??'').trim();
    if(!raw){ runtimeOutput('warn','loadScene() requires a Scene name or ID'); return false; }
    const requested=state.scenes.find(scene=>String(scene.id)===raw)
      ||state.scenes.find(scene=>String(scene.name)===raw)
      ||state.scenes.find(scene=>String(scene.name).toLowerCase()===raw.toLowerCase());
    if(!requested){ runtimeOutput('error',`Scene not found: ${raw}`); return false; }
    rt.pendingSceneId=requested.id;
    rt.pendingSceneRequest={id:requested.id,name:requested.name};
    return true;
  }

  function restoreRuntimeSceneState(snapshot){
      if(!snapshot?.scene)return false;
      const rt=state.runtime;
      if(!rt?.running)return false;
      const savedStates=rt.savedStates||Object.create(null);

      runtimeStopAudio();
      closeRuntimeTextInput();

      // `snapshot` is already a private deep clone created by runtimeLoadState().
      // Re-cloning every field here caused a large, avoidable main-thread stall.
      const restoredScene=snapshot.scene;
      ensureSceneCamera(restoredScene);

      rt.pendingSceneId='';
      rt.pendingSceneRequest=null;
      rt.scene=restoredScene;
      rt.sceneId=snapshot.sceneId||restoredScene.id||rt.sceneId;
      rt.globalVariables=snapshot.globalVariables||[];
      rt.serverVariables=snapshot.serverVariables||[];
      rt.sceneVariablesByScene=snapshot.sceneVariablesByScene||{};
      rt.localVarsByNode=snapshot.localVarsByNode||{};
      rt.dynamicScriptsByNode=snapshot.dynamicScriptsByNode||{};
      rt.dynamicConnectionsByNode=snapshot.dynamicConnectionsByNode||{};
      rt.followTargets=snapshot.followTargets||{};
      rt.aiTargets=snapshot.aiTargets||{};
      rt.intervalStates=snapshot.intervalStates||{};
      rt.signalQueue=snapshot.signalQueue||[];
      rt.inputs=snapshot.inputs||{};
      rt.events=snapshot.events||{key:createRuntimeKeyEventState(),lastKey:''};
      rt.camera=snapshot.camera||runtimeCameraFromScene(restoredScene);
      rt.joystickDefs=sceneJoysticks(restoredScene);
      rt.joysticks=snapshot.joysticks||rt.joystickDefs.map(j=>({variable:j.variable,distance:0,angle:0,value_x:0,value_y:0}));
      rt.activeJoystickPointers=snapshot.activeJoystickPointers||{};
      rt.animationStates=snapshot.animationStates||Object.create(null);
      rt.particles=[];
      runtimeRestoreParticleGroups(snapshot.particleGroups);
      rt.frameCounter=Number(snapshot.frameCounter)||0;
      rt.nextNumericId=Math.max(1,Number(snapshot.nextNumericId)||1);
      rt.savedStates=savedStates;

      rt.pendingOnLoad=[];
      rt.timers=[];
      rt.activeCollisionPairs=new Set();
      rt.activeCollisionPairMap=new Map();
      rt.frameCollisionPairs=new Map();
      rt.activeInputPointers?.clear?.();
      rt.physicsBodies=[];
      rt.renderBodies=[];
      rt.bodies=[];
      rt.renderOrderDirty=true;
      // Keep the existing runtime canvas/context alive. Recreating the 2D context
      // and resetting backing-store metrics adds an unnecessary hitch during restore.
      rt.nodeEntries=[];
      rt.nodeList=[];
      rt.nodeById=new Map();
      rt.bodyById=new Map();
      rt.bodyByNumericId=new Map();
      rt.bodiesByName=new Map();
      rt.parentById=new Map();
      rt.numericIds=new Set();
      rt.nextNumericId=1;
      rt.scriptById=new Map();
      rt.scriptOwnerById=new Map();
      rt.eventScriptsByName=new Map();
      rt.eventScriptsByNode=new Map();
      rt.routesByScriptOutput=new Map();
      rt.defByName=new Map();

      rt.bodies=buildRuntimeState(restoredScene);
      const savedBodies=new Map((snapshot.bodies||[]).map(b=>[String(b.nodeId),b]));
      for(const body of rt.bodies){
        const saved=savedBodies.get(String(body?.node?.id));
        if(!saved)continue;
        const t=saved.t||{};
        if(body.t){
          body.t.position=[Number(t.position?.[0])||0,Number(t.position?.[1])||0];
          body.t.scale=[Number(t.scale?.[0]??1),Number(t.scale?.[1]??1)];
          body.t.angle=[Number(t.angle?.[0])||0];
        }
        body.vx=Number(saved.vx)||0;
        body.vy=Number(saved.vy)||0;
        body.omega=Number(saved.omega)||0;
        body.colliding=!!saved.colliding;
        body.renderIndex=Number(saved.renderIndex)||0;
        if(saved.physics)body.physics=saved.physics;
        if(saved.collider)body.collider=saved.collider;

        const node=body.node;
        const transform=component(node,'transform');
        if(transform&&body.t){
          transform.position=[...body.t.position];
          transform.scale=[...body.t.scale];
          transform.angle=[...body.t.angle];
        }
      }

      rt.timers=snapshot.timers||[];
      for(const timer of rt.timers)timer.callback=null;
      runtimeRebuildCaches();
      updateRuntimeCamera(0);
      return true;
    }

  function selectAllNodesWithName(name){
      flushPendingValueEditors();
      const wanted=String(name??'');
      const ids=allNodes().filter(({node})=>node.type==='node'&&String(node.name??'')===wanted).map(({node})=>node.id);
      if(!ids.length)return status(`No Nodes named ${wanted||'Node'}`);
      state.selectedIds=ids;state.selectedId=ids.at(-1)||null;state.selectionAnchorId=state.selectedId;state.ui.selectedComponentKey='';
      renderSelectionTree();renderComponentPanel();drawWorkplace();status(`${ids.length} Nodes named ${wanted||'Node'} selected`);
    }

  function nodeWorldCorners(target){
    const g=target||{};
    const cx=Number(g.center?.[0]??g.x??0);
    const cy=Number(g.center?.[1]??g.y??0);
    const w=Math.max(1,Math.abs(Number(g.w)||1));
    const h=Math.max(1,Math.abs(Number(g.h)||1));
    const a=Number(g.angle)||0;
    const c=Math.cos(a),s=Math.sin(a),hw=w/2,hh=h/2;
    return [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(([x,y])=>({x:cx+x*c-y*s,y:cy+x*s+y*c}));
  }

  function selectionBounds(nodes){
    const ctx=workspaceContext||$('#workplaceCanvas')?.getContext?.('2d')||null;
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(const node of Array.isArray(nodes)?nodes:[]){
      if(!node||node.type!=='node')continue;
      const t=component(node,'transform')||{position:[0,0],scale:[1,1],angle:[0]};
      const b=getNodeVisualBounds(node,ctx);
      if(!b)continue;
      const pos=editorNodeWorldPosition(node);
      const sx=Number(t.scale?.[0]??1),sy=Number(t.scale?.[1]??1),a=Number(t.angle?.[0]??0)*Math.PI/180;
      const c=Math.cos(a),ss=Math.sin(a);
      for(const [lx,ly] of [[b.minX,b.minY],[b.maxX,b.minY],[b.maxX,b.maxY],[b.minX,b.maxY]]){
        const qx=lx*sx,qy=ly*sy,wx=pos.x+qx*c-qy*ss,wy=pos.y+qx*ss+qy*c;
        left=Math.min(left,wx);right=Math.max(right,wx);top=Math.min(top,wy);bottom=Math.max(bottom,wy);
      }
    }
    if(!Number.isFinite(left))return null;
    return {left,right,top,bottom,x:(left+right)/2,y:(top+bottom)/2,w:Math.max(1,right-left),h:Math.max(1,bottom-top)};
  }

  function updateMultiGizmoDrag(e){
      const d=workspace.gizmoDrag,nodes=d.nodes||[],b=d.startBounds;if(!nodes.length||!b)return;
      const current=screenToWorld(e.clientX,e.clientY),dx=current.x-d.startWorld.x,dy=current.y-d.startWorld.y,settings=d.settings||getEditorSettings(),snap=Math.max(0,Number(settings.moveScaleSnap)||0),rotateSnap=Math.max(0,Number(settings.rotateSnap)||0),unified=settings.multiSelectionUnifiedEditing!==false;
      if(d.type==='move'){
        const ga=Number(d.gizmoAngle||0),local=rotatePoint(dx,dy,-ga);let lx=local.x,ly=local.y;if(d.axis==='x')ly=0;if(d.axis==='y')lx=0;if(snap>0){if(d.axis!=='y')lx=snapEditorValue(lx,snap);if(d.axis!=='x')ly=snapEditorValue(ly,snap);}const worldDelta=rotatePoint(lx,ly,ga);let tx=worldDelta.x,ty=worldDelta.y;
        nodes.forEach(n=>{
          const t=component(n,'transform'),st=d.startTransforms[n.id];
          if(!t||!st)return;
          if(nodeRelativeMode(n)==='Screen'){
            const startPos=editorNodeWorldPositionFromTransform(n,st);
            const next=editorWorldPositionToTransformPosition(n,{x:startPos.x+tx,y:startPos.y+ty});
            t.position=[Number(snapEditorValue(next.x,snap).toFixed(12)),Number(snapEditorValue(next.y,snap).toFixed(12))];
          }else{
            const startX=Number(st.position?.[0]??0),startY=Number(st.position?.[1]??0);
            t.position=[Number((startX+tx).toFixed(12)),Number((startY+ty).toFixed(12))];
          }
        });
      }else if(d.type==='rotate'){
        const r=$('#workplaceCanvas').getBoundingClientRect(),center=worldToScreen(b.x,b.y),cx=r.left+center.x,cy=r.top+center.y,startA=Math.atan2(d.startPointerY-cy,d.startPointerX-cx),nowA=Math.atan2(e.clientY-cy,e.clientX-cx);let delta=(nowA-startA)*180/Math.PI;
        if(rotateSnap)delta=snapEditorValue(delta,rotateSnap);
        const rad=delta*Math.PI/180;
        nodes.forEach(n=>{
          const t=component(n,'transform'),st=d.startTransforms[n.id];if(!t||!st)return;
          if(unified){
            const startPos=editorNodeWorldPositionFromTransform(n,st),sp={x:startPos.x-b.x,y:startPos.y-b.y},q=rotatePoint(sp.x,sp.y,rad);
            const next=editorWorldPositionToTransformPosition(n,{x:b.x+q.x,y:b.y+q.y});
            t.position=[Number(next.x.toFixed(12)),Number(next.y.toFixed(12))];
          }else t.position=[Number(st.position?.[0]||0),Number(st.position?.[1]||0)];
          t.angle=[Number((Number(st.angle?.[0]||0)+delta).toFixed(12))];
        });
      }else if(d.type==='scale'){
        let localDx=dx,localDy=dy;
        if(getEditorSettings().scaleGizmo==='Arrow'){
          const local=rotatePoint(dx,dy,-Number(d.gizmoAngle||0));localDx=local.x;localDy=local.y;
        }
        const left=['left','tl','bl'].includes(d.corner),right=['right','tr','br'].includes(d.corner),top=['top','tl','tr'].includes(d.corner),bottom=['bottom','bl','br'].includes(d.corner);
        let fx=1,fy=1;
        if(d.corner==='center'){
          const useX=Math.abs(localDx/b.w)>=Math.abs(localDy/b.h);
          const factor=1+(useX?(localDx/b.w):(localDy/b.h))*2;
          fx=factor;fy=factor;
        }else{
          if(left||right)fx=1+(localDx/b.w)*(right?1:-1)*2;
          if(top||bottom)fy=1+(localDy/b.h)*(bottom?1:-1)*2;
          if(!left&&!right&&!top&&!bottom){fx=1+localDx/b.w*2;fy=1+localDy/b.h*2;}
          else if(left||right){if(!(top||bottom))fy=1;}
          else if(top||bottom)fx=1;
          if(['tl','tr','bl','br'].includes(d.corner)){const factor=Math.abs(fx-1)>=Math.abs(fy-1)?fx:fy;fx=factor;fy=factor;}
        }
        fx=Math.max(.01,fx);fy=Math.max(.01,fy);
        const newW=b.w*fx,newH=b.h*fy;
        if(snap>0){if(['tl','tr','bl','br'].includes(d.corner)){const w=snapEditorValue(newW,snap),h=snapEditorValue(newH,snap),sx=w/b.w,sy=h/b.h,fac=Math.abs(sx-1)>=Math.abs(sy-1)?sx:sy;fx=Math.max(.01,fac);fy=fx;}else{if(left||right)fx=Math.max(.01,snapEditorValue(newW,snap)/b.w);if(top||bottom)fy=Math.max(.01,snapEditorValue(newH,snap)/b.h);}}
        nodes.forEach(n=>{const t=component(n,'transform'),st=d.startTransforms[n.id];if(!t||!st)return;let sx=(Number(st.scale?.[0]??1))*fx,sy=(Number(st.scale?.[1]??1))*fy;if(unified){const sp={x:Number(st.position?.[0]||0)-b.x,y:Number(st.position?.[1]||0)-b.y};const localSp=rotatePoint(sp.x,sp.y,-Number(d.gizmoAngle||0));const scaledLocal={x:localSp.x*fx,y:localSp.y*fy};const worldSp=rotatePoint(scaledLocal.x,scaledLocal.y,Number(d.gizmoAngle||0));t.position=[Number((b.x+worldSp.x).toFixed(12)),Number((b.y+worldSp.y).toFixed(12))];}t.scale=[Number(Math.max(.01,sx).toFixed(12)),Number(Math.max(.01,sy).toFixed(12))];});
      }
      state.ui.editorVisualCacheRevision=(Number(state.ui.editorVisualCacheRevision)||0)+1;
      editorVisualCache.clear?.();
      requestWorkplaceDraw();
    }
  function defForScriptDoc(sn){return scriptNodeDefinition(sn?.defName)?.name||sn?.defName||'ScriptNode';}
  function findNode(id) { if(id===null||id===undefined||id==='')return null;const key=String(id);return allNodes().find(x=>x?.node?.id!==null&&x?.node?.id!==undefined&&String(x.node.id)===key)?.node||null; }
  function findContainer(id, items = currentScene()?.nodes) {
    if (!Array.isArray(items)) return null;
    for (const item of items) {
      if (String(item.id) === String(id)) return items;
      if (item.type === 'folder') {
        const result = findContainer(id, item.children);
        if (result) return result;
      }
    }
    return null;
  }
  function isDescendant(folder, id) {
    return folder?.type === 'folder' && (Array.isArray(folder.children) ? folder.children : []).some(child => String(child.id) === String(id) || (child.type === 'folder' && isDescendant(child, id)));
  }
  function nodeComponents(node) {
    if (!node) return [];
    normalizeNode(node);
    return Array.isArray(node.components) ? node.components : [];
  }
  function component(node, type) {
    if (!node) return null;
    const list=Array.isArray(node.components)?node.components:null;
    if(list){
      for(let i=0;i<list.length;i++){const c=list[i];if(c?.type===type)return c;}
      if(type!=='node'&&type!=='script'&&type!=='transform')return null;
    }
    const normalized=nodeComponents(node);
    for(let i=0;i<normalized.length;i++){const c=normalized[i];if(c?.type===type)return c;}
    return null;
  }
  function selectedNode() {
    const value = currentSelection();
    return value && !value.special && value.type === 'node' ? value : null;
  }
  function currentSelection() {
    if (state.selectedId === 'world-scene') return { special: 'world-scene', name: 'World Scene', id: 'world-scene' };
    if (state.selectedId === 'scene-camera') return { special: 'camera', name: 'Scene Camera', id: 'scene-camera' };
    if (state.selectedId === 'sky-box') return { special: 'sky-box', name: 'Sky Box', id: 'sky-box' };
    if (state.selectedId === 'variables') return { special: 'variables-root', name: 'Variables', id: 'variables' };
    if (state.selectedId === 'global-variables') return { special: 'global', scope: 'Global', name: 'Global Variables', id: 'global-variables' };
    if (state.selectedId === 'server-variables') return { special: 'variables', scope: 'Server', name: 'Server Variables', id: 'server-variables' };
    if (state.selectedId === 'scene-variables') return { special: 'variables', scope: 'Scene', name: 'Scene Variables', id: 'scene-variables' };
    if (state.selectedId === 'ui-components') return { special: 'ui', name: 'UI Components', id: 'ui-components' };
    const joystick = sceneJoysticks().find(j => j.id === state.selectedId);
    if (joystick) return { special: 'joystick', name: `Joystick · ${joystick.variable || 'joystick'}`, id: joystick.id, joystick };
    return findNode(state.selectedId);
  }
  function selectionLabel() { return currentSelection()?.name || 'Nothing'; }
  function visibleTreeItems(scene=currentScene()){
    const out=[];
    const walk=(items)=>{(Array.isArray(items)?items:[]).forEach(n=>{out.push(n);if(n.type==='folder'&&!n.collapsed)walk(n.children);});};
    walk(scene?.nodes);return out;
  }
  function selectedSceneNodes(){
    const ids=new Set(Array.isArray(state.selectedIds)?state.selectedIds:[]);
    return allNodes().map(x=>x.node).filter(n=>ids.has(n.id));
  }
  function normalizeSelectionState(){
    const valid=new Set(allNodes().map(x=>x.node.id));
    state.selectedIds=(Array.isArray(state.selectedIds)?state.selectedIds:[]).filter(id=>valid.has(id));
    if(state.selectedId&&!valid.has(state.selectedId)&&!['world-scene','scene-camera','sky-box','variables','global-variables','server-variables','scene-variables','ui-components'].includes(state.selectedId))state.selectedId=state.selectedIds.at(-1)||'scene-camera';
    if(state.selectionAnchorId&&!valid.has(state.selectionAnchorId))state.selectionAnchorId=null;
    if(state.selectedIds.length===1)state.selectedId=state.selectedIds[0];
  }
  function resolvedEditorModifiers(e={}){
    let shift=!!(e.shiftKey||editorModifierState.shiftKey),ctrl=!!(e.ctrlKey||editorModifierState.ctrlKey),alt=!!(e.altKey||editorModifierState.altKey),meta=!!(e.metaKey||editorModifierState.metaKey);
    try{
      if(typeof e.getModifierState==='function'){
        shift=shift||!!e.getModifierState('Shift');ctrl=ctrl||!!e.getModifierState('Control');alt=alt||!!e.getModifierState('Alt');meta=meta||!!e.getModifierState('Meta');
      }
    }catch{}
    return {shiftKey:shift,ctrlKey:ctrl,altKey:alt,metaKey:meta};
  }
  function setMultiSelectionMode(enabled,announce=true){
    state.multiSelectionMode=!!enabled;
    updateMultiSelectionActionUI();
    if(announce)status(state.multiSelectionMode?'Multi Selection: ON — click Nodes to add/remove them':'Multi Selection: OFF');
    return state.multiSelectionMode;
  }

  function closestSelectedIndex(keys,selected,targetIndex,anchorKey=''){
    const selectedIndexes=[];
    const selectedSet=selected instanceof Set?selected:new Set(selected||[]);
    keys.forEach((key,index)=>{if(selectedSet.has(key))selectedIndexes.push(index);});
    if(!selectedIndexes.length)return anchorKey&&keys.includes(anchorKey)?keys.indexOf(anchorKey):-1;
    let best=selectedIndexes[0],bestDistance=Math.abs(best-targetIndex);
    const anchorIndex=anchorKey&&keys.includes(anchorKey)?keys.indexOf(anchorKey):-1;
    for(const index of selectedIndexes){
      const distance=Math.abs(index-targetIndex);
      if(distance<bestDistance || (distance===bestDistance&&index===anchorIndex)){best=index;bestDistance=distance;}
    }
    return best;
  }

  function explorerSelection(keys,current,targetKey,anchorKey,mods,{dragAdd=false,preserveCtrlShift=true}={}){
    const ordered=Array.isArray(keys)?keys:[];
    const targetIndex=ordered.indexOf(targetKey);
    const selected=current instanceof Set?new Set(current):new Set(current||[]);
    if(targetIndex<0)return {selected,anchorKey};
    const ctrl=!!(mods?.ctrlKey||mods?.metaKey),shift=!!(mods?.shiftKey);
    if(dragAdd){selected.add(targetKey);return {selected,anchorKey:targetKey};}
    if(ctrl&&shift&&preserveCtrlShift){
      const start=closestSelectedIndex(ordered,selected,targetIndex,anchorKey);
      if(start<0)selected.add(targetKey);
      else{const lo=Math.min(start,targetIndex),hi=Math.max(start,targetIndex);for(let i=lo;i<=hi;i++)selected.add(ordered[i]);}
      return {selected,anchorKey:anchorKey||targetKey};
    }
    if(shift){
      let start=anchorKey&&ordered.includes(anchorKey)?ordered.indexOf(anchorKey):closestSelectedIndex(ordered,selected,targetIndex,anchorKey);
      if(start<0)start=targetIndex;
      const lo=Math.min(start,targetIndex),hi=Math.max(start,targetIndex);
      return {selected:new Set(ordered.slice(lo,hi+1)),anchorKey:anchorKey||targetKey};
    }
    if(ctrl){
      if(selected.has(targetKey))selected.delete(targetKey);else selected.add(targetKey);
      return {selected,anchorKey:targetKey};
    }
    return {selected:new Set([targetKey]),anchorKey:targetKey};
  }
  function updateMultiSelectionActionUI(){
    const button=$('#toggleMultiSelectionAction');
    if(!button)return;
    const on=!!state.multiSelectionMode;
    button.setAttribute('aria-pressed',String(on));
    button.classList.toggle('active',on);
    const icon=button.querySelector('[data-multi-selection-icon]');
    if(icon)UIXIcons.set(icon,on?'checkon':'checkoff');
  }
  function selectionIdsForFolder(folder){
    const ids=[];
    const walk=(item)=>{
      if(!item)return;
      ids.push(item.id);
      if(item.type==='folder')for(const child of (Array.isArray(item.children)?item.children:[]))walk(child);
    };
    walk(folder);
    return ids;
  }
  function expandFolderSelections(ids){
    const out=[];
    const seen=new Set();
    for(const id of (Array.isArray(ids)?ids:[])){
      const item=findNode(id);
      const add=selectionIdsForFolder(item?.type==='folder'?item:item);
      for(const value of add)if(value&&!seen.has(value)){seen.add(value);out.push(value);}
    }
    return out;
  }
  function setNodeSelection(node,e={}){
    flushPendingValueEditors();
    const id=node?.id;if(!id)return false;
    const mods=resolvedEditorModifiers(e);
    if(!mods.shiftKey&&!mods.ctrlKey&&!mods.metaKey&&String(state.selectedId)===String(id)&&(state.selectedIds||[]).includes(id))return false;
    const rawList=visibleTreeItems();
    if(!rawList.some(item=>item.id===id))return false;
    const ids=rawList.map(n=>n.id);
    let nextIds,nextAnchor,nextSelectedId;
    if(!mods.shiftKey&&!mods.ctrlKey&&!mods.metaKey&&state.multiSelectionMode){
      const current=new Set(state.selectedIds||[]);
      const subtree=new Set(selectionIdsForFolder(node));
      const hasAny=[...subtree].some(v=>current.has(v));
      if(hasAny)for(const v of subtree)current.delete(v);else for(const v of subtree)current.add(v);
      nextIds=expandFolderSelections(ids.filter(itemId=>current.has(itemId)));
      nextAnchor=id;nextSelectedId=nextIds.at(-1)||id;
    }else{
      const result=explorerSelection(ids,new Set(state.selectedIds||[]),id,state.selectionAnchorId,mods);
      nextIds=expandFolderSelections(ids.filter(itemId=>result.selected.has(itemId)));
      nextAnchor=result.anchorKey;nextSelectedId=nextIds.includes(id)?id:(nextIds.at(-1)||id);
    }
    const changed=String(state.selectedId)!==String(nextSelectedId)||JSON.stringify(state.selectedIds||[])!==JSON.stringify(nextIds||[])||String(state.selectionAnchorId||'')!==String(nextAnchor||'');
    if(changed)pushHistory('Select Nodes');
    state.selectedIds=nextIds;state.selectionAnchorId=nextAnchor;state.selectedId=nextSelectedId;state.ui.selectedComponentKey='';
    return changed;
  }
  function clearNodeSelection(fallback='scene-camera'){
    flushPendingValueEditors();
    const isNodeFallback=!!(fallback&&findNode(fallback));
    const nextIds=isNodeFallback?[fallback]:[];
    const nextAnchor=isNodeFallback?fallback:null;
    const nextSelected=fallback||'scene-camera';
    const changed=String(state.selectedId)!==String(nextSelected)||JSON.stringify(state.selectedIds||[])!==JSON.stringify(nextIds)||String(state.selectionAnchorId||'')!==String(nextAnchor||'');
    if(changed)pushHistory('Select Nodes');
    state.selectedIds=nextIds;state.selectionAnchorId=nextAnchor;state.selectedId=nextSelected;state.ui.selectedComponentKey='';
  }
  function topLevelSelectedItems(){
    const items=selectedSceneNodes(),set=new Set(items.map(n=>n.id));
    return items.filter(item=>!items.some(parent=>parent!==item&&parent.type==='folder'&&set.has(parent.id)&&isDescendant(parent,item.id)));
  }
  function packTreeScripts(item,out={}){
    if(!item)return out;
    if(item.type==='folder'){(item.children||[]).forEach(child=>packTreeScripts(child,out));}
    else out[item.id]={nodes:clone(state.script.nodesByNode[item.id]||[]),connections:clone(state.script.connectionsByNode[item.id]||[])};
    return out;
  }
  function packClipboardItem(item){const data=clone(item);return {sourceId:item.id,item:data,scripts:packTreeScripts(item)};}
  function remapPastedTree(item,packed,map){
    const old=item.id;item.id=`${item.type==='folder'?'folder':'node'}-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;item.numericId=nextNodeNumericId();map.set(old,item.id);
    if(item.type==='folder'){item.children=(Array.isArray(item.children)?item.children:[]).map(ch=>remapPastedTree(ch,packed,map));}
    else normalizeNode(item);
    return item;
  }
  function restorePackedScripts(packed,map){
    const source=packed?.scripts||{};
    Object.entries(source).forEach(([oldId,g])=>{
      const newId=map.get(oldId);if(!newId)return;
      const scripts=clone(g.nodes||[]),con=clone(g.connections||[]),sm=new Map();
      scripts.forEach(sn=>{const old=sn.id;sn.id=`snode-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;sm.set(old,sn.id);});
      state.script.nodesByNode[newId]=scripts;state.script.connectionsByNode[newId]=con.map(c=>({...c,from:sm.get(c.from)||c.from,to:sm.get(c.to)||c.to}));
    });
  }
  function selectedMainItemsForCommand(){
    const selected=topLevelSelectedItems();return selected.length?selected:(selectedNode()?[selectedNode()]:[]);
  }

  function sceneUIComponents(scene = currentScene()) {
    const key = scene?.id || '__none__';
    return state.uiComponentsByScene[key] ||= { joysticks: [] };
  }
  function sceneJoysticks(scene = currentScene()) {
    const data = sceneUIComponents(scene);
    data.joysticks = Array.isArray(data.joysticks) ? data.joysticks : [];
    return data.joysticks;
  }
  function hasJoystickVariable(name, ignore = null) {
    const wanted = String(name || '').trim().toLowerCase();
    return !!wanted && sceneJoysticks().some(j => j !== ignore && String(j.variable || '').trim().toLowerCase() === wanted);
  }
  function addJoystick() {
    const list = sceneJoysticks();
    let i = 1, variable = i === 1 ? 'joystick' : `joystick${i}`;
    while (hasJoystickVariable(variable)) { i++; variable = `joystick${i}`; }
    const joystick = createJoystick(i);
    joystick.variable = variable;
    list.push(joystick);
    state.selectedId = 'ui-components';
    state.ui.selectedComponentKey = `joystick:${joystick.id}`;
    renderSelectionTree(); renderComponentPanel(); drawWorkplace();
    status('Joystick added');
  }
  function removeJoystick(joystick) {
    const list = sceneJoysticks();
    askConfirm('Delete Joystick', `Delete “${joystick.variable || 'joystick'}”?`, () => {
      const i = list.indexOf(joystick); if (i >= 0) list.splice(i, 1);
      renderComponentPanel(); drawWorkplace(); status('Joystick removed');
    });
  }
  function renderUIComponents(host) {
    const list = sceneJoysticks();
    const section = document.createElement('section'); section.className='ui-component-section';
    const head = document.createElement('button'); head.className='library-group-header'; head.type='button';
    head.innerHTML='<span><i class="ui-svg" data-icon="minus"></i></span>Joystick';
    const body = document.createElement('div'); body.className='ui-component-body';
    const groupKey='ui:joystick:group'; const groupCollapsed=!!state.ui.componentCollapsed[groupKey]; body.classList.toggle('hidden',groupCollapsed); UIXIcons.set(head.firstElementChild,groupCollapsed?'add':'minus');
    head.onclick=e=>{e.stopPropagation();state.ui.componentCollapsed[groupKey]=!state.ui.componentCollapsed[groupKey];body.classList.toggle('hidden',state.ui.componentCollapsed[groupKey]);UIXIcons.set(head.firstElementChild,state.ui.componentCollapsed[groupKey]?'add':'minus');};
    list.forEach((joystick, index) => {
      const key=`joystick:${joystick.id}`;
      const card=document.createElement('section'); card.className='component-card ui-joystick-card';
      const header=document.createElement('div'); header.className='component-card-header';
      const title=document.createElement('strong'); title.textContent=`Joystick · ${joystick.variable || index+1}`;
      const acts=document.createElement('div'); acts.className='comp-actions';
      const fold=document.createElement('button'); UIXIcons.set(fold,state.ui.componentCollapsed[key]?'add':'minus'); fold.title='Collapse';
      const del=document.createElement('button'); del.className='delete-component'; del.title='Delete Joystick'; UIXIcons.set(del,'close'); del.onclick=e=>{e.stopPropagation();removeJoystick(joystick);};
      acts.append(fold,del); header.append(title,acts); card.append(header);
      const content=document.createElement('div'); content.className='component-body'; const collapsed=!!state.ui.componentCollapsed[key]; content.classList.toggle('hidden',collapsed);
      fold.onclick=e=>{e.stopPropagation();state.ui.componentCollapsed[key]=!state.ui.componentCollapsed[key];content.classList.toggle('hidden',state.ui.componentCollapsed[key]);UIXIcons.set(fold,state.ui.componentCollapsed[key]?'add':'minus');};
      content.append(field('Variable',joystick.variable,'text',v=>{const n=String(v||'').trim();if(!n)return status('Joystick variable cannot be empty');if(hasJoystickVariable(n,joystick))return status('A joystick variable with that name already exists in this scene');joystick.variable=n;title.textContent=`Joystick · ${n}`;}));content.append(checkboxField('Debug',joystick.debug===true,v=>{joystick.debug=!!v;drawWorkplace();}));
      content.append(colorField('BG Color',joystick.bgColor,v=>{joystick.bgColor=v;drawWorkplace();}));
      content.append(colorField('Knob Color',joystick.knobColor,v=>{joystick.knobColor=v;drawWorkplace();}));
      content.append(axisVectorField('Size',joystick.size,(x,y)=>{joystick.size=[Math.max(1,x),Math.max(1,y)];drawWorkplace();}));
      ['left','top','right','bottom'].forEach(anchor=>content.append(field(anchor[0].toUpperCase()+anchor.slice(1),joystick.position[anchor] ?? '','text',v=>{joystick.position[anchor]=String(v).trim()===''?null:Number(v);drawWorkplace();})));
      card.append(content); body.append(card);
    });
    const add=document.createElement('button'); add.className='add-component-button'; add.innerHTML='<span><i class="ui-svg" data-icon="add"></i></span>Add Joystick'; add.onclick=addJoystick; body.append(add);
    section.append(head,body); host.append(section);
  }

  function status(message) {
    const el = $('#stageStatus'); if (!el) return;
    el.textContent = message;
    clearTimeout(status.timer);
    status.timer = setTimeout(() => el.textContent = 'Ready', 1800);
  }
  function showOfflineToast(message='Loaded in Offline Mode'){
    let el=$('#uixOfflineToast');
    if(!el){
      el=document.createElement('div');el.id='uixOfflineToast';el.className='uix-offline-toast';el.setAttribute('role','status');el.setAttribute('aria-live','polite');document.body.append(el);
    }
    el.textContent=message;el.classList.add('open');clearTimeout(showOfflineToast.timer);showOfflineToast.timer=setTimeout(()=>el.classList.remove('open'),2600);
  }
  let node2DInstallPrompt=null;
  function isNode2DInstalled(){
    try{
      return !!(window.matchMedia?.('(display-mode: standalone)').matches || window.matchMedia?.('(display-mode: fullscreen)').matches || window.matchMedia?.('(display-mode: window-controls-overlay)').matches || navigator.standalone===true);
    }catch{return false;}
  }
  function updateNode2DInstallUI(){
    const hidden=isNode2DInstalled() || !node2DInstallPrompt;
    $$('[data-node2d-install]').forEach(el=>{el.hidden=hidden;});
  }
  async function installNode2DApp(){
    if(isNode2DInstalled()){updateNode2DInstallUI();return;}
    const prompt=node2DInstallPrompt;
    if(!prompt){status('Node2D installation is not available here');return;}
    try{
      await prompt.prompt();
      const choice=await prompt.userChoice;
      node2DInstallPrompt=null;
      updateNode2DInstallUI();
      if(choice?.outcome==='accepted')status('Node2D is installing…');
    }catch{
      node2DInstallPrompt=null;
      updateNode2DInstallUI();
      status('Use the browser install option to install Node2D');
    }
  }
  function setupNode2DInstall(){
    if(window.__UIXInstallHooksInstalled)return;
    window.__UIXInstallHooksInstalled=true;
    window.addEventListener('beforeinstallprompt',e=>{
      node2DInstallPrompt=e;
      updateNode2DInstallUI();
    });
    window.addEventListener('appinstalled',()=>{
      node2DInstallPrompt=null;
      updateNode2DInstallUI();
    });
    window.addEventListener('pageshow',updateNode2DInstallUI);
    updateNode2DInstallUI();
  }
  function installEditorServiceWorker(){
    setupNode2DInstall();
    if(window.__UIXServiceWorkerInstalled)return;
    window.__UIXServiceWorkerInstalled=true;
    if(!('serviceWorker' in navigator))return;
    function requestServiceWorkerRefresh(){
      if(!navigator.onLine)return;
      navigator.serviceWorker.ready.then(reg=>{
        const worker=reg.active||navigator.serviceWorker.controller;
        if(worker)worker.postMessage({type:'uix-refresh-all'});
      }).catch(()=>{});
    }
    navigator.serviceWorker.addEventListener('message',e=>{
      if(e.data?.type==='uix-offline-mode')showOfflineToast('Loaded in Offline Mode');
      if(e.data?.type==='uix-online-update')showOfflineToast('Online — newest files are being saved');
      if(e.data?.type==='uix-online-refresh-complete')showOfflineToast('Online — all app resources refreshed');
    });
    window.addEventListener('offline',()=>showOfflineToast('Offline Mode'));
    window.addEventListener('online',requestServiceWorkerRefresh);
    window.addEventListener('pageshow',requestServiceWorkerRefresh);
    navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
      reg.update().catch(()=>{});
      if(!navigator.onLine)showOfflineToast('Loaded in Offline Mode');
      else requestServiceWorkerRefresh();
    }).catch(()=>{});
  }

  function historySnapshot(){return clone({
    project:state.project,
    nextNodeId:state.nextNodeId,
    nextFolderId:state.nextFolderId,
    nextVariableId:state.nextVariableId,
    scenes:state.scenes,
    currentSceneId:state.currentSceneId,
    mode:state.mode,
    selectedId:state.selectedId,
    selectedIds:state.selectedIds,
    selectionAnchorId:state.selectionAnchorId,
    globalVariables:state.globalVariables,
    serverVariables:state.serverVariables,
    sceneVariablesByScene:state.sceneVariablesByScene,
    localVarsByNode:state.localVarsByNode,
    uiComponentsByScene:state.uiComponentsByScene,
    script:{
      nodesByNode:state.script.nodesByNode,
      connectionsByNode:state.script.connectionsByNode,
      nodeId:state.script.nodeId,
      selectedNodeId:state.script.selectedNodeId,
      selectedNodeIds:state.script.selectedNodeIds,
      selectionAnchorId:state.script.selectionAnchorId
    },
    camera:state.camera,
    game:state.game
  });}
  function restoreHistorySnapshot(snap){
    if(!snap)return;
    projectMutationRevision++;
    state.ui.editorVisualCacheRevision=(Number(state.ui.editorVisualCacheRevision)||0)+1;
    state.ui.renderOrderCache=null;
    state.ui.renderOrderSceneId='';
    state.project=clone(snap.project||state.project);
    state.nextNodeId=Number(snap.nextNodeId)||1;
    state.nextFolderId=Number(snap.nextFolderId)||1;
    state.nextVariableId=Number(snap.nextVariableId)||1;
    state.scenes=clone(snap.scenes||[]);
    state.currentSceneId=snap.currentSceneId||state.scenes[0]?.id||'';
    state.mode=(snap.mode==='all'?'transform':(snap.mode||'select'));
    state.selectedId=snap.selectedId||'scene-camera';
    state.selectedIds=clone(snap.selectedIds||[]);
    state.selectionAnchorId=snap.selectionAnchorId||state.selectedId;
    state.globalVariables=clone(snap.globalVariables||[]);
    state.serverVariables=clone(snap.serverVariables||[]);
    state.sceneVariablesByScene=clone(snap.sceneVariablesByScene||{});
    state.localVarsByNode=clone(snap.localVarsByNode||{});
    state.uiComponentsByScene=clone(snap.uiComponentsByScene||{});
    state.script.nodesByNode=restoreScriptNodeDefinitions(snap.script?.nodesByNode||{});
    state.script.connectionsByNode=clone(snap.script?.connectionsByNode||{});
    state.script.nodeId=snap.script?.nodeId&&state.script.nodesByNode[snap.script.nodeId]?snap.script.nodeId:state.script.nodeId;
    state.script.selectedNodeId=snap.script?.selectedNodeId||null;
    state.script.selectedNodeIds=clone(snap.script?.selectedNodeIds||[]);
    state.script.selectionAnchorId=snap.script?.selectionAnchorId||null;
    state.camera=clone(snap.camera||defaultCamera());
    state.game=clone(snap.game||{preferredSceneId:'',screenType:'Windowboxing'});
    ensureGameSettings();
    state.game.screenType=normalizeScreenType(state.game.screenType);
    state.ui.selectedComponentKey='';
    syncSceneCamera();
    normalizeSelectionState();
    renderAll();
    const scriptModal=$('#scriptModal');
    if(scriptModal&&!scriptModal.hidden&&state.script.nodeId){
      const node=findNode(state.script.nodeId);
      if(node)$('#scriptTarget').textContent=node.name||'Node';
      renderLocalVariables();
      renderScriptLibrary();
      renderScriptCanvas();
      renderScriptInspector();
      applyScriptPanelState();
      requestAnimationFrame(renderScriptConnections);
    }else if(scriptModal&&!scriptModal.hidden){
      closeModal(scriptModal);
    }
  }
  function historyCurrentNode(){return state.history.currentId?state.history.nodes[state.history.currentId]||null:null;}
  function historyCanUndo(){const h=state.history;return !!h.currentId&&h.currentId!==h.root;}
  function historyCanRedo(){const n=historyCurrentNode();return !!n&&Array.isArray(n.children)&&n.children.length>0;}
  function historyNodeId(){return `h-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;}
  function historyRootSnapshot(){
    const h=state.history;
    if(h.root&&h.nodes[h.root])return h.nodes[h.root].snapshot;
    return null;
  }
  function commitHistoryPendingSnapshot(p,after){
    const h=state.history;
    if(!h.root){
      const rootId=historyNodeId();
      h.root=rootId;
      h.nodes[rootId]={id:rootId,parentId:null,children:[],preferredChildId:null,snapshot:clone(p.before),action:'Initial State',timestamp:Date.now(),createdOrder:0};
      h.currentId=rootId;
    }
    const parent=h.currentId||h.root;
    const parentNode=h.nodes[parent];
    const existing=(parentNode?.children||[]).map(id=>h.nodes[id]).find(n=>n&&sameHistoryState(n.snapshot,after)&&String(n.action||'')===String(p.action||''));
    const id=historyNodeId();
    projectMutationRevision++;
    const createdOrder=Object.keys(h.nodes).length;
    h.nodes[id]={id,parentId:parent,children:[],preferredChildId:null,snapshot:clone(after),action:p.action,timestamp:Date.now(),createdOrder};
    if(parentNode){
      parentNode.children.push(id);
      parentNode.preferredChildId=id;
    }
    h.currentId=id;
    syncHistoryUi();
    renderHistory();
    resetAutoSaveTimer();
  }
  function flushPendingHistory(){
    const p=state.history.pending;
    if(!p)return false;
    state.history.pending=null;
    state.history.pendingSeq++;
    if(state.history.busy)return false;
    const after=historySnapshot();
    if(sameHistoryState(p.before,after)){syncHistoryUi();return false;}
    commitHistoryPendingSnapshot(p,after);
    return true;
  }
  function beginHistoryTransaction(action='Edit'){
    const h=state.history;
    if(h.busy)return false;
    if(h.pending)flushPendingHistory();
    state.ui.editorVisualCacheRevision=(Number(state.ui.editorVisualCacheRevision)||0)+1;
    h.pending={token:++h.pendingSeq,before:historySnapshot(),action:String(action||'Edit').trim()||'Edit',hold:true};
    return true;
  }
  function endHistoryTransaction(){
    const p=state.history.pending;
    if(!p||!p.hold)return false;
    state.history.pending=null;
    state.history.pendingSeq++;
    if(state.history.busy)return false;
    const after=historySnapshot();
    if(sameHistoryState(p.before,after)){syncHistoryUi();return false;}
    commitHistoryPendingSnapshot(p,after);
    return true;
  }
  function pushHistory(action='Edit'){
    const h=state.history;
    if(h.busy)return;
    const normalizedAction=String(action||'Edit').trim()||'Edit';
    // Every explicit mutation gets its own transaction. If an earlier transaction
    // is still open, close it against the current state before starting another.
    if(h.pending)flushPendingHistory();
    state.ui.editorVisualCacheRevision=(Number(state.ui.editorVisualCacheRevision)||0)+1;
    const before=historySnapshot();
    const token=++h.pendingSeq;
    h.pending={token,before,action:normalizedAction};
    queueMicrotask(()=>{
      const pending=h.pending;
      if(!pending||pending.token!==token)return;
      flushPendingHistory();
    });
  }
  function undo(){
    flushPendingValueEditors();
    flushPendingHistory();
    const h=state.history,n=historyCurrentNode();
    if(!n||!n.parentId)return status('Nothing to undo');
    h.pending=null;h.pendingSeq++;h.busy=true;
    restoreHistorySnapshot(h.nodes[n.parentId]?.snapshot);
    h.busy=false;h.currentId=n.parentId;
    if(h.nodes[n.parentId])h.nodes[n.parentId].preferredChildId=n.id;
    syncHistoryUi();renderHistory();status(`Undo - ${n.action||'Edit'}`);
  }
  function redo(){
    flushPendingValueEditors();
    flushPendingHistory();
    const h=state.history,n=historyCurrentNode();
    if(!n?.children?.length)return status('Nothing to redo');
    const childId=(n.preferredChildId&&n.children.includes(n.preferredChildId))?n.preferredChildId:n.children[n.children.length-1];
    const child=h.nodes[childId];if(!child)return status('Nothing to redo');
    h.pending=null;h.pendingSeq++;h.busy=true;restoreHistorySnapshot(child.snapshot);h.busy=false;h.currentId=child.id;
    syncHistoryUi();renderHistory();status(`Redo - ${child.action||'Edit'}`);
  }
  function nextNodeNumericId(){const used=new Set(allNodes().map(({node})=>node).filter(n=>n?.type==='node').map(n=>Number(n.numericId)).filter(Number.isFinite));let n=Math.max(1,Number(state.nextNodeId)||1);while(used.has(n))n++;state.nextNodeId=n+1;return n;}
  function allFolders(){const out=[];const walk=items=>(Array.isArray(items)?items:[]).forEach(item=>{if(item?.type==='folder'){out.push(item);walk(item.children);}});state.scenes.forEach(scene=>walk(scene?.nodes));return out;}
  function nextFolderNumericId(reserved=null){const used=new Set(allFolders().map(f=>Number(f.folderId)).filter(Number.isFinite));if(reserved)for(const v of reserved)used.add(Number(v));let n=Math.max(1,Number(state.nextFolderId)||1);while(used.has(n))n++;state.nextFolderId=n+1;reserved?.add(n);return n;}
  function ensureFolderIds(){const folders=allFolders(),used=new Set(),missing=[];for(const f of folders){const n=Number(f.folderId);if(Number.isInteger(n)&&n>0&&!used.has(n)){used.add(n);}else missing.push(f);}let n=Math.max(1,Number(state.nextFolderId)||1);for(const f of missing){while(used.has(n))n++;f.folderId=n;used.add(n);n++;}state.nextFolderId=Math.max(n,...[...used].map(v=>v+1),1);return folders;}
  function makeInternalTreeId(type){let id;do{id=`${type==='folder'?'folder':'node'}-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;}while(allNodes().some(x=>x.node?.id===id));return id;}
  function remapTreeInternalReferences(value,idMap){if(!value||!idMap?.size)return value;const seen=new WeakSet();const walk=v=>{if(typeof v==='string')return idMap.get(v)||v;if(!v||typeof v!=='object'||seen.has(v))return v;seen.add(v);if(Array.isArray(v)){for(let i=0;i<v.length;i++)v[i]=walk(v[i]);return v;}for(const k of Object.keys(v)){if(k==='id')continue;v[k]=walk(v[k]);}return v;};return walk(value);}
  function uniqueNodeName(base,items){const names=new Set((items||[]).map(n=>String(n.name||'').toLowerCase()));let name=base||'Node';if(!names.has(name.toLowerCase()))return name;let i=2;while(names.has(`${name} ${i}`.toLowerCase()))i++;return `${name} ${i}`;}
  function remapScriptNodeIds(sourceId,targetId){const nodes=clone(state.script.nodesByNode[sourceId]||[]),con=clone(state.script.connectionsByNode[sourceId]||[]),map=new Map();nodes.forEach(sn=>{const old=sn.id;sn.id=`snode-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;map.set(old,sn.id);});state.script.nodesByNode[targetId]=nodes;state.script.connectionsByNode[targetId]=con.map(x=>({...x,from:map.get(x.from)||x.from,to:map.get(x.to)||x.to}));}
  function isNodeItem(item){ return !!item && (item.type === 'node' || item.type === 'folder'); }
  function sameHistoryState(a,b){try{return JSON.stringify(a)===JSON.stringify(b);}catch{return false;}}
  function syncHistoryUi(){
    const canUndo=historyCanUndo(),canRedo=historyCanRedo();
    ['#topUndoButton','#scriptUndoButton'].forEach(sel=>{const b=$(sel);if(b)b.disabled=!canUndo;});
    ['#topRedoButton','#scriptRedoButton'].forEach(sel=>{const b=$(sel);if(b)b.disabled=!canRedo;});
    $$('button[data-action="undo"]').forEach(b=>b.disabled=!canUndo);
    $$('button[data-action="redo"]').forEach(b=>b.disabled=!canRedo);
  }
  function formatHistoryTime(ts){try{return new Date(ts).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'});}catch{return '—';}}
  function historyTimelineNodes(){
    const h=state.history;
    if(!h.root||!h.nodes[h.root])return [];
    const out=[];
    const currentLineage=new Set();
    let cursor=h.currentId;
    while(cursor&&h.nodes[cursor]){currentLineage.add(cursor);cursor=h.nodes[cursor].parentId;}
    const visit=(id,branchLabel='Main',depth=0,parentAction='')=>{
      const node=h.nodes[id];if(!node)return;
      const parent=h.nodes[node.parentId];
      const childIndex=parent?.children?.indexOf(id)??0;
      const branchCount=parent?.children?.length||0;
      let label=branchLabel;
      if(branchCount>1)label=`Branch ${childIndex+1}`;
      out.push({node,depth,branchLabel:label,parentAction,current: id===h.currentId,lineage:currentLineage.has(id)});
      (node.children||[]).forEach(child=>visit(child,label,depth+1,node.action||'Edit'));
    };
    visit(h.root,'Main',0,'');
    return out.sort((a,b)=>{
      const at=Number(a.node.timestamp)||0,bt=Number(b.node.timestamp)||0;
      if(at!==bt)return at-bt;
      return (Number(a.node.createdOrder)||0)-(Number(b.node.createdOrder)||0);
    });
  }
  function renderHistory(){
    const host=$('#historyList');if(!host)return;host.innerHTML='';const h=state.history;
    if(!h.root||!h.nodes[h.root]){const empty=document.createElement('div');empty.className='history-empty';empty.textContent='No edits yet.';host.append(empty);return;}
    const current=h.nodes[h.currentId];
    const summary=document.createElement('div');summary.className='history-current-summary';
    summary.innerHTML=`<span class="history-current-dot"></span><div><strong>Current History</strong><span>${esc(current?.action||'Initial State')}</span></div><time>${esc(formatHistoryTime(current?.timestamp))}</time>`;
    host.append(summary);
    const timeline=document.createElement('div');timeline.className='history-timeline';host.append(timeline);
    historyTimelineNodes().forEach(item=>{
      const node=item.node;
      const row=document.createElement('div');
      row.className=`history-timeline-row${item.current?' current':''}${item.lineage?' lineage':''}`;
      row.dataset.historyId=node.id;
      const track=document.createElement('div');track.className='history-timeline-track';
      const dot=document.createElement('span');dot.className='history-timeline-dot';track.append(dot);
      const button=document.createElement('button');button.type='button';button.className='history-entry';button.setAttribute('aria-current',item.current?'true':'false');
      const top=document.createElement('div');top.className='history-entry-top';
      const branch=document.createElement('span');branch.className='history-branch';branch.textContent=item.branchLabel;
      const time=document.createElement('time');time.className='history-time';time.textContent=formatHistoryTime(node.timestamp);
      const currentBadge=document.createElement('span');currentBadge.className='history-current-badge';currentBadge.textContent='CURRENT';currentBadge.hidden=!item.current;
      top.append(branch,time,currentBadge);
      const action=document.createElement('div');action.className='history-action';action.textContent=node.action||'Edit';
      const meta=document.createElement('div');meta.className='history-meta';
      if(node.parentId&&h.nodes[node.parentId])meta.textContent=`From: ${h.nodes[node.parentId].action||'Edit'}`;
      else meta.textContent='Project starting state';
      if(node.children?.length>0){const branches=document.createElement('span');branches.className='history-child-count';branches.textContent=node.children.length===1?'1 next state':`${node.children.length} branches`;meta.append(' · ',branches);}
      button.append(top,action,meta);
      button.onclick=()=>jumpToHistory(node.id);
      row.append(track,button);timeline.append(row);
    });
    requestAnimationFrame(()=>{
      const active=host.querySelector('.history-timeline-row.current');
      active?.scrollIntoView({block:'nearest'});
    });
  }
  function jumpToHistory(id){
    flushPendingValueEditors();
    flushPendingHistory();
    const h=state.history,node=h.nodes[id];if(!node)return;
    h.pending=null;h.pendingSeq++;h.busy=true;restoreHistorySnapshot(node.snapshot);h.busy=false;h.currentId=id;
    if(node.parentId&&h.nodes[node.parentId])h.nodes[node.parentId].preferredChildId=id;
    syncHistoryUi();renderHistory();status(node.action==='Initial State'?'History - Initial State':`History - ${node.action}`);
  }
  function openHistory(){renderHistory();showModal($('#historyModal'));}
  function copyNode(node=null){
    const items=selectedMainItemsForCommand().filter(isNodeItem);
    if(!items.length)return status('Nothing selected to copy');
    state.nodeClipboard={items:items.map(packClipboardItem),sourceIds:items.map(x=>x.id)};
    window.UIXClipboard?.set?.('nodes',state.nodeClipboard);
    status(items.length===1?`${items[0].name} copied`:`${items.length} items copied`);
  }
  function cutNode(node=null){
    const items=topLevelSelectedItems().filter(isNodeItem);
    if(!items.length)return status('Nothing selected to cut');
    state.selectedIds=items.map(x=>x.id);state.selectedId=items.at(-1)?.id||node?.id||state.selectedId;copyNode();
    const names=items.map(x=>x.name).join(', ');
    askConfirm('Cut Selection',`Cut ${items.length===1?'“'+names+'”':items.length+' selected items'}?`,()=>deleteSelectedNodesNow(items), 'Cut');
  }
  function cloneTreeItem(item,options={},context=null){
    if(!item)return null;
    context ||= {idMap:new Map(),usedFolderIds:new Set(allFolders().map(f=>Number(f.folderId)).filter(Number.isFinite))};
    const sourceId=item.id,copy=clone(item);
    copy.id=makeInternalTreeId(item.type);context.idMap.set(sourceId,copy.id);
    if(item.type==='folder'){
      copy.folderId=nextFolderNumericId(context.usedFolderIds);copy.collapsed=!!item.collapsed;
      copy.children=(Array.isArray(item.children)?item.children:[]).map(child=>cloneTreeItem(child,options,context));
    }else{
      copy.numericId=nextNodeNumericId();normalizeNode(copy);
      const copiedScripts=restoreScriptNodeDefinitions({[sourceId]:state.script.nodesByNode[sourceId]||[]})[sourceId]||[],copiedConnections=clone(state.script.connectionsByNode[sourceId]||[]),sm=new Map();
      copiedScripts.forEach(sn=>{const old=sn.id;sn.id=`snode-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;sm.set(old,sn.id);});
      state.script.nodesByNode[copy.id]=copiedScripts;state.script.connectionsByNode[copy.id]=copiedConnections.map(c=>({...c,from:sm.get(c.from)||c.from,to:sm.get(c.to)||c.to}));
      if(!state.script.viewsByNode)state.script.viewsByNode=Object.create(null);if(state.script.viewsByNode[sourceId])state.script.viewsByNode[copy.id]=clone(state.script.viewsByNode[sourceId]);
      if(!state.localVarsByNode)state.localVarsByNode=Object.create(null);if(Array.isArray(state.localVarsByNode[sourceId]))state.localVarsByNode[copy.id]=clone(state.localVarsByNode[sourceId]);
    }
    return copy;
  }
  function cloneTreeItemExactly(item,options={}){const context={idMap:new Map(),usedFolderIds:new Set(allFolders().map(f=>Number(f.folderId)).filter(Number.isFinite))};const copy=cloneTreeItem(item,options,context);remapTreeInternalReferences(copy,context.idMap);return copy;}
  function cloneFolder(folder,positionX='',positionY=''){
    if(folder?.type!=='folder')return status('Select a Folder to duplicate');
    const scene=currentScene(); if(!scene)return;
    const container=findContainer(folder.id)||scene.nodes;
    pushHistory('Duplicate Folder');
    const copy=cloneTreeItemExactly(folder,{siblingItems:container});
    const parsedX=String(positionX??'').trim(),parsedY=String(positionY??'').trim();
    if(parsedX!==''||parsedY!==''){
      const nodes=[];const walk=item=>{if(item?.type==='node')nodes.push(item);else (item?.children||[]).forEach(walk);};walk(copy);
      if(nodes.length){
        // A Folder has no per-folder Transform component: use the hierarchy's
        // aggregate origin as its placement point, then translate the entire
        // cloned hierarchy by one shared delta so every child keeps its relative
        // position to the Folder as a whole.
        const pts=nodes.map(n=>component(n,'transform')?.position||[0,0]);
        const originX=pts.reduce((sum,p)=>sum+Number(p?.[0]||0),0)/pts.length;
        const originY=pts.reduce((sum,p)=>sum+Number(p?.[1]||0),0)/pts.length;
        const targetX=parsedX===''?originX:Number(parsedX);
        const targetY=parsedY===''?originY:Number(parsedY);
        const dx=Number.isFinite(targetX)?targetX-originX:0;
        const dy=Number.isFinite(targetY)?targetY-originY:0;
        if(dx||dy)nodes.forEach(n=>{const t=component(n,'transform');if(t&&Array.isArray(t.position)){t.position[0]=Number(t.position[0]||0)+dx;t.position[1]=Number(t.position[1]||0)+dy;}});
      }
    }
    const at=Math.max(0,container.findIndex(x=>x.id===folder.id)+1);
    container.splice(at,0,copy);
    clearNodeSelection(copy.id); renderAll(); status(`${copy.name} duplicated`);
  }

  function duplicateNodes(items=topLevelSelectedItems()){
    const targets=(items||[]).filter(isNodeItem);
    if(!targets.length)return status('Nothing selected to duplicate');
    const scene=currentScene();if(!scene)return;
    pushHistory(targets.length===1?`Duplicate ${targets[0].name}`:`Duplicate ${targets.length} Nodes`);
    const grouped=new Map();
    targets.forEach(item=>{
      const container=findContainer(item.id)||scene.nodes;
      if(!grouped.has(container))grouped.set(container,[]);
      grouped.get(container).push(item);
    });
    const created=[];
    for(const [container,group] of grouped){
      group.sort((a,b)=>container.indexOf(a.id)-container.indexOf(b.id));
      let insertOffset=0;
      group.forEach(item=>{
        const sourceIndex=container.findIndex(x=>x.id===item.id);
        if(sourceIndex<0)return;
        const copy=cloneTreeItemExactly(item,{siblingItems:container});
        const at=sourceIndex+1+insertOffset;
        if(copy.type==='node'){
          const transform=component(copy,'transform');
          if(transform&&Array.isArray(transform.position)){
            transform.position=[Number(transform.position[0]||0)+24,Number(transform.position[1]||0)+24];
          }
        }
        container.splice(Math.min(at,container.length),0,copy);
        insertOffset++;
        created.push(copy);
      });
    }
    state.selectedIds=created.map(x=>x.id);
    state.selectionAnchorId=created.at(-1)?.id||null;
    state.selectedId=created.at(-1)?.id||state.selectedId;
    renderAll();
    status(created.length===1?`${created[0].name} duplicated`:`${created.length} Nodes duplicated`);
  }
  function pasteNode(){
    const sharedRecord=window.UIXClipboard?.getRecord?.();
    const sharedNodes=window.UIXClipboard?.get?.('nodes');
    const clipboard=sharedRecord?(sharedRecord.type==='nodes'?sharedNodes:null):state.nodeClipboard;
    if(sharedRecord&&sharedRecord.type!=='nodes')return status(`Clipboard contains ${sharedRecord.type}, not Nodes`);
    const clips=Array.isArray(clipboard?.items)?clipboard.items:clipboard?.node?[{sourceId:clipboard.sourceId,item:clipboard.node,scripts:{[clipboard.sourceId]:{nodes:clone(state.script.nodesByNode[clipboard.sourceId]||[]),connections:clone(state.script.connectionsByNode[clipboard.sourceId]||[])}}}]:[];
    if(!clips.length)return status('Paste is disabled until something is copied');
    const scene=currentScene();if(!scene)return;
    const selected=currentSelection();
    const targetContainer=selected?.type==='folder'?(selected.children ||= []):selectedNode()?findContainer(selectedNode().id)||scene.nodes:scene.nodes;
    pushHistory();
    const inserted=[];
    clips.forEach((packed,index)=>{
      const data=clone(packed.item);const oldName=data.name;const map=new Map();remapPastedTree(data,packed,map);data.name=String(oldName||'Node');restorePackedScripts(packed,map);
      const anchor=selectedNode();const at=anchor&&targetContainer.findIndex(n=>n.id===anchor.id)>=0?targetContainer.findIndex(n=>n.id===anchor.id)+1+inserted.length:targetContainer.length;
      targetContainer.splice(at,0,data);inserted.push(data);
    });
    syncEmbeddedAssetsFromValue(inserted);
    ensureAssetIds();
    state.selectedIds=inserted.map(x=>x.id);state.selectionAnchorId=inserted.at(-1)?.id||null;state.selectedId=inserted.at(-1)?.id||state.selectedId;renderAll();status(inserted.length===1?`${inserted[0].name} pasted`:`${inserted.length} items pasted`);
  }
  function deleteSelectedNodesNow(items=selectedMainItemsForCommand()){
    const scene=currentScene();if(!scene)return;
    const targets=items.filter(x=>findNode(x.id));if(!targets.length)return;
    pushHistory();
    targets.forEach(node=>{const source=findContainer(node.id);if(!source)return;const i=source.findIndex(x=>x.id===node.id);if(i>=0)source.splice(i,1);delete state.script.nodesByNode[node.id];delete state.script.connectionsByNode[node.id];});
    clearNodeSelection('scene-camera');renderAll();status(targets.length===1?`${targets[0].name} deleted`:`${targets.length} items deleted`);
  }
  function deleteSelectedNodes(){
    const targets=topLevelSelectedItems();if(!targets.length){const n=selectedNode();if(n)targets.push(n);}
    if(!targets.length)return status('Nothing selected');
    askConfirm('Delete Selection',`Delete ${targets.length===1?'“'+targets[0].name+'”':targets.length+' selected items'}${targets.some(x=>x.type==='folder')?' and everything inside the selected folders':''}?`,()=>deleteSelectedNodesNow(targets));
  }
  function ensureGameSettings(){
    if(!state.game||typeof state.game!=='object')state.game={preferredSceneId:'',screenType:'Windowboxing'};
    state.game.screenType=normalizeScreenType(state.game.screenType);
    state.game.requirements=state.game.requirements&&typeof state.game.requirements==='object'?state.game.requirements:{};
    state.game.mic=state.game.mic&&typeof state.game.mic==='object'?state.game.mic:{};
    if(!state.game.mic.speechLanguage)state.game.mic.speechLanguage='en-US';
    state.game.mic.continuous=state.game.mic.continuous!==false;
    state.game.mic.interimResults=state.game.mic.interimResults!==false;
    if(ensureGameSettings._reqLen!==scriptNodes.length){ensureGameSettings._reqLen=scriptNodes.length;ensureGameSettings._reqNames=[...new Set(scriptNodes.map(n=>n.require).filter(Boolean))];}
    for(const req of ensureGameSettings._reqNames){if(typeof state.game.requirements[req]!=='boolean')state.game.requirements[req]=false;}
    return state.game;
  }
  function scriptRequirementEnabled(def){ensureGameSettings();return !def?.require||state.game.requirements?.[def.require]===true;}
  function showScriptRequirementPrompt(def){const req=String(def?.require||'').trim();if(!req)return;askConfirm('ScriptNode Disabled',`“${def.name}” requires “${req}”. Go to Game Settings and enable it?`,()=>openGameSettings(),'Game Settings');}
  function enableScriptNodeRequirement(req,enabled){ensureGameSettings();state.game.requirements[req]=!!enabled;renderScriptLibrary();renderScriptCanvas();resetAutoSaveTimer();status(`${req}: ${enabled?'Enabled':'Disabled'}`);}

  function clearProjectAssets(){
    Object.keys(state.assets).forEach(k=>{state.assets[k].length=0;});
    state.assetManagerSelection=new Set();
    state.assetManagerSelectMode=false;
    state.localAssetImportSelection=new Set();
    assetImageCache.clear();
    imageSizeCache=new WeakMap();
    colliderAlphaCache.clear();
    state.ui.editorVisualCacheRevision=(Number(state.ui.editorVisualCacheRevision)||0)+1;
  }
  function assetKey(asset){return String(asset?.id||asset?.value||asset?.filename||asset?.name||'');}
  // Font choices combine CSS generic families, common web-safe/system families,
  // fonts exposed by the browser, local fonts when the browser permits enumeration,
  // and imported Font assets. The catalog is case-insensitive to avoid duplicates.
  const PREDEFINED_FONT_FAMILIES=[
    'system-ui','ui-serif','ui-sans-serif','ui-monospace','ui-rounded','serif','sans-serif','monospace','cursive','fantasy','math','fangsong','generic(fangsong)',
    'Arial','Helvetica','Arial Black','Arial Narrow','Helvetica Neue','Verdana','Tahoma','Trebuchet MS','Georgia','Times','Times New Roman','Courier','Courier New','Consolas','Lucida Console','Lucida Sans','Lucida Sans Unicode',
    'Palatino','Palatino Linotype','Book Antiqua','Garamond','Cambria','Calibri','Candara','Segoe UI','Segoe UI Mono','Segoe UI Symbol','Segoe UI Emoji','Century Gothic','Franklin Gothic Medium','Gill Sans','Impact','Comic Sans MS',
    'Meiryo','Yu Gothic','MS Gothic','MS PGothic','Symbol','Wingdings','Webdings'
  ];
  const fontCatalog=new Map();
  let fontCatalogVersion=0;
  let fontCatalogLoading=false;
  function normalizeFontFamilyName(value){return String(value??'').trim().replace(/^['"]|['"]$/g,'');}
  function addFontFamily(value){
    const family=normalizeFontFamilyName(value);if(!family)return false;
    const key=family.toLocaleLowerCase();
    if(fontCatalog.has(key))return false;
    fontCatalog.set(key,family);return true;
  }
  PREDEFINED_FONT_FAMILIES.forEach(addFontFamily);
  function fontFamilyCss(value){
    const family=normalizeFontFamilyName(value)||'sans-serif';
    const low=family.toLocaleLowerCase();
    if(['serif','sans-serif','monospace','cursive','fantasy','system-ui','ui-serif','ui-sans-serif','ui-monospace','ui-rounded','math','fangsong'].includes(low)||/^generic\(/i.test(family))return family;
    return `'${family.replace(/\\/g,'\\\\').replace(/'/g,"\\'")}'`;
  }
  async function loadFontAsset(asset){
    const family=normalizeFontFamilyName(asset?.fontFamily||asset?.name||'');
    if(!asset?.value||!family||typeof FontFace!=='function'||!document?.fonts){addFontFamily(family);return false;}
    try{
      const existing=[...document.fonts].find(f=>normalizeFontFamilyName(f.family).toLocaleLowerCase()===family.toLocaleLowerCase());
      if(existing){addFontFamily(family);fontCatalogVersion++;return true;}
      const face=new FontFace(family,`url(${asset.value})`);
      await face.load();document.fonts.add(face);addFontFamily(family);fontCatalogVersion++;
      state.ui.editorVisualCacheRevision=(Number(state.ui.editorVisualCacheRevision)||0)+1;
      return true;
    }catch(err){console.warn('Could not load font asset',family,err);addFontFamily(family);return false;}
  }
  async function refreshFontCatalog(){
    if(fontCatalogLoading)return;
    fontCatalogLoading=true;
    try{
      PREDEFINED_FONT_FAMILIES.forEach(addFontFamily);
      document.fonts?.forEach?.(face=>addFontFamily(face.family));
      if(typeof window.queryLocalFonts==='function'){
        try{
          const fonts=await window.queryLocalFonts({postscriptNames:false,fullMetadata:false});
          (fonts||[]).forEach(f=>addFontFamily(f?.family));
        }catch(err){console.info('Local font enumeration unavailable',err);}
      }
      (state.assets.Font||[]).forEach(asset=>addFontFamily(asset?.fontFamily||asset?.name));
    }finally{
      fontCatalogLoading=false;
      setTimeout(()=>{if(document.body){renderComponentPanel();renderScriptCanvas?.();requestWorkplaceDraw();}},0);
    }
  }
  function fontFamilyOptions(current='sans-serif'){
    const out=[];const seen=new Set();
    const add=value=>{const family=normalizeFontFamilyName(value);if(!family)return;const key=family.toLocaleLowerCase();if(seen.has(key))return;seen.add(key);out.push(family);};
    add(current);
    [...fontCatalog.values()].sort((a,b)=>a.localeCompare(b)).forEach(add);
    (state.assets.Font||[]).forEach(asset=>add(asset?.fontFamily||asset?.name));
    return out;
  }
  refreshFontCatalog();
  function ensureAssetIds(){
    const seen=new Set();
    allProjectAssets().forEach((asset,i)=>{
      let id=String(asset?.id||'').trim();
      if(!id||seen.has(id)){
        const seed=String(asset?.filename||asset?.name||'asset').replace(/[^a-z0-9_-]+/gi,'-').slice(0,48)||'asset';
        id=`asset-${seed}-${i}-${Math.random().toString(36).slice(2,8)}`;
      }
      asset.id=id;seen.add(id);
    });
  }

  function ensureProject() {
    ensureGameSettings();
    if (!state.scenes.length) {
      const scene = makeScene('Main');
      state.scenes = [scene]; state.sceneVariablesByScene = Object.create(null); state.sceneVariablesByScene[scene.id]=scene.variables; state.currentSceneId = scene.id; state.game.preferredSceneId = scene.id; state.camera = scene.camera;
    } else {
      state.game.screenType = normalizeScreenType(state.game.screenType);
      state.scenes.forEach(scene=>normalizeWorldScene(scene));
      if (!state.game.preferredSceneId || !state.scenes.some(s => s.id === state.game.preferredSceneId)) state.game.preferredSceneId = state.scenes[0].id;
      syncSceneCamera();
    }
  }

  function openProjectNameModal(){
    const input=$('#projectNameInput');
    if(input){input.value='';setTimeout(()=>input.focus(),0);}
    showModal($('#projectNameModal'));
  }

  function createProject(name='Untitled Node2D') {
    projectMutationRevision++;
    projectGeneration++;
    $('#appShell').classList.remove('exited');
    const scene = makeScene('Main');
    state.project.created = true;
    state.project.localNdcId = null;
    state.project.name = String(name||'Untitled Node2D').trim()||'Untitled Node2D';
    state.scenes = [scene]; state.currentSceneId = scene.id; state.selectedId = 'scene-camera'; state.game = { preferredSceneId: scene.id, screenType: 'Windowboxing', requirements:{'Use Mic':false}, mic:{speechLanguage:'en-US',continuous:true,interimResults:true} }; ensureGameSettings(); syncSceneCamera();
    state.nextNodeId = 1; state.nextFolderId = 1; state.nextVariableId = 1; state.globalVariables = []; state.serverVariables = [];
    clearProjectAssets();
    state.sceneVariablesByScene = Object.create(null);
    state.localVarsByNode = Object.create(null);
    state.uiComponentsByScene = Object.create(null);
    state.pan = { x: 0, y: 0 }; state.zoom = 1;
    state.script = { nodeId: null, selectedNodeId: null, pan: { x: 0, y: 0 }, zoom: 1, nodesByNode: Object.create(null), connectionsByNode: Object.create(null), editingInput: null };
    void window.UIXAddons?.restoreProject?.({active:[]},[]);
    state.history={root:null,currentId:null,nodes:Object.create(null),busy:false,pending:null,pendingSeq:0}; state.nodeClipboard=null; state.componentClipboard=null; state.ui.selectedComponentKey='';
    hideAllModals(); renderAll(); rememberCurrentProjectSession(); resetAutoSaveTimer(); status('New Node2D project created');
  }

  function addScene() {
    ensureProject(); pushHistory();
    let i = 1, name = `Scene ${i}`;
    while (state.scenes.some(s => s.name === name)) name = `Scene ${++i}`;
    const scene = makeScene(name); state.scenes.push(scene); state.sceneVariablesByScene[scene.id]=scene.variables; state.currentSceneId = scene.id; state.selectedId = 'scene-camera'; syncSceneCamera();
    closeMenus(); renderAll(); status(`${name} added`);
  }

  function addNode(name = null, configure = null) {
    ensureProject(); pushHistory();
    const used = new Set(allNodes().map(x => x.node.numericId).filter(Number.isFinite));
    let id = state.nextNodeId; while (used.has(id)) id++;
    state.nextNodeId = id + 1;
    const node = createNode(`node-${Date.now()}-${id}`, id, name || `Node ${id}`);
    configure?.(node);
    currentScene().nodes.push(node); ensureNodeIndices(); state.selectedId = node.id;
    renderAll(); status(`${node.name} added`); return node;
  }

  function addNodeFromSprite(asset) {
    if (!asset?.value) return;
    const node = addNode(null, target => {
      const sprite = createComponent('sprite');
      sprite.name = asset.name || '';
      sprite.src = asset.value;
      sprite.sourceType = 'Sprite';
      sprite.animation = '';
      target.components.push(sprite);
      normalizeNode(target);
    });
    closeModal($('#assetModal'));
    status(`${node.name} created with Sprite ${asset.name || ''}`.trim());
    return node;
  }

  function addFolder(name = null) {
    ensureProject(); pushHistory();
    const folderId=nextFolderNumericId();
    const folder = { id: makeInternalTreeId('folder'), type: 'folder', folderId, name: name || `Folder ${folderId}`, children: [], collapsed: false };
    currentScene().nodes.push(folder); state.selectedId = folder.id; renderAll(); status(`${folder.name} added`); return folder;
  }

  function groupSelectedNodes(){
    flushPendingValueEditors();
    const targets=topLevelSelectedItems().filter(isNodeItem);
    if(!targets.length)return status('Select Nodes or folders to group');
    const scene=currentScene();if(!scene)return;
    const containers=new Map();
    targets.forEach(item=>{const container=findContainer(item.id)||scene.nodes;if(!containers.has(container))containers.set(container,[]);containers.get(container).push(item);});
    if(containers.size!==1)return status('Group items from the same folder together');
    const [container,items]=[...containers.entries()][0];
    const ordered=items.slice().sort((a,b)=>container.indexOf(a)-container.indexOf(b));
    const firstIndex=container.indexOf(ordered[0]);
    const name=uniqueNodeName('Group',container);
    pushHistory('Group Selection');
    const folderId=nextFolderNumericId();
    const folder={id:makeInternalTreeId('folder'),type:'folder',folderId,name,children:ordered.slice(),collapsed:false};
    const selectedSet=new Set(ordered.map(x=>x.id));
    for(let i=container.length-1;i>=0;i--)if(selectedSet.has(container[i]?.id))container.splice(i,1);
    container.splice(Math.min(firstIndex,container.length),0,folder);
    state.selectedIds=[folder.id];state.selectedId=folder.id;state.selectionAnchorId=folder.id;
    renderAll();status(`Grouped ${ordered.length} item${ordered.length===1?'':'s'} into ${folder.name}`);
  }

  function ungroupSelectedNodes(){
    flushPendingValueEditors();
    const targets=topLevelSelectedItems().filter(item=>item.type==='folder');
    if(!targets.length)return status('Select a folder to ungroup');
    pushHistory('Ungroup Selection');
    const created=[];
    for(const folder of targets){
      const parent=findContainer(folder.id)||currentScene().nodes;
      const index=parent.indexOf(folder);if(index<0)continue;
      const children=Array.isArray(folder.children)?folder.children.slice():[];
      parent.splice(index,1,...children);created.push(...children);
    }
    state.selectedIds=created.map(x=>x.id).filter(Boolean);state.selectedId=state.selectedIds.at(-1)||'scene-camera';state.selectionAnchorId=state.selectedId;
    renderAll();status(`Ungrouped ${targets.length} folder${targets.length===1?'':'s'}`);
  }

  function renameScene(id) {
    const scene = state.scenes.find(s => s.id === id); if (!scene) return;
    promptModal('Rename Scene', 'Scene name', scene.name, value => { value = value.trim(); if (!value || value===scene.name) return; pushHistory('Rename Scene'); scene.name = value; renderAll(); status('Scene renamed'); });
  }
  function deleteScene(id) {
    if (state.scenes.length <= 1) return status('At least one scene is required');
    const scene = state.scenes.find(s => s.id === id); if (!scene) return;
    askConfirm('Delete Scene', `Delete “${scene.name}”?`, () => {
      pushHistory('Delete Scene'); state.scenes = state.scenes.filter(s => s.id !== id); if (state.currentSceneId === id) state.currentSceneId = state.scenes[0].id;
      state.selectedId = 'scene-camera'; renderAll(); status('Scene deleted');
    });
  }

  function renderWorkplace(){ resizeWorkplaceCanvas(); drawWorkplace(); }

  function renderAll() {
    ensureProject(); ensureFolderIds();
    const ordered=ensureNodeIndices();
    state.ui.renderOrderSceneId=currentScene()?.id||'';
    state.ui.renderOrderCache=ordered.filter(node=>node.type==='node').sort((a,b)=>nodeIndex(a)-nodeIndex(b));
    applyTopbarAnchors(); renderScenes(); renderSelectionTree(); renderComponentPanel(); renderWorkplace(); updateMultiSelectionActionUI();
    $('#stageSceneName').textContent = currentScene().name; $('#activeModeLabel').textContent = modeLabel(state.mode);
    applyPanelState(); updateZoomLabel(); resizeWorkplaceCanvas(); drawWorkplace();
  }
  function renderScenes() {
    const host = $('#sceneList'); host.innerHTML = '';
    state.scenes.forEach(scene => {
      const row = document.createElement('div'); row.className = `scene-row${scene.id === state.currentSceneId ? ' active' : ''}`; row.dataset.sceneId = scene.id;
      row.innerHTML = `<span class="node-icon"><i class="ui-svg" data-icon="tag"></i></span><span class="scene-row-name">${esc(scene.name)}</span><span class="scene-row-actions"><button class="mini-action" title="Rename"><i class="ui-svg" data-icon="pencil"></i></button><button class="mini-action danger" title="Delete"><i class="ui-svg" data-icon="close"></i></button></span>`;
      $('.mini-action', row).addEventListener('click', e => { e.stopPropagation(); renameScene(scene.id); });
      $$('.mini-action', row)[1].addEventListener('click', e => { e.stopPropagation(); deleteScene(scene.id); });
      row.addEventListener('click', () => { state.currentSceneId = scene.id; state.selectedId = 'scene-camera'; syncSceneCamera(); closeMenus(); renderAll(); status(`Scene: ${scene.name}`); });
      host.append(row);
    });
  }

  function renderSelectionTree() {
    const host = $('#selectionTree'); host.innerHTML = '';
    const addSpecialRow=(id,icon,name,indent=0,onClick)=>{
      const rowWrap=document.createElement('div');
      rowWrap.className=`tree-node special-node${state.selectedId===id?' selected':''}`;
      rowWrap.dataset.nodeId=id;
      rowWrap.innerHTML=`<div class="node-row" role="button" aria-selected="${state.selectedId===id}" style="padding-left:${6+indent*12}px"><span class="twisty"><i class="ui-svg" data-icon="add"></i></span><span class="node-icon">${UIXIcons.get(icon,'ui-svg')}</span><span class="node-name">${esc(name)}</span></div>`;
      rowWrap.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();onClick?.(e);});
      rowWrap.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();onClick?.(e);});
      return rowWrap;
    };
    const worldOpen=state.ui.worldSceneTreeExpanded!==false;
    const worldRow=addSpecialRow('world-scene','globe','World Scene',0,()=>{
      state.ui.worldSceneTreeExpanded=!worldOpen;
      if(state.selectedId==='world-scene')state.selectedId='scene-camera';
      renderSelectionTree();
    });
    worldRow.classList.remove('selected');
    worldRow.querySelector('.node-row')?.setAttribute('aria-selected','false');
    worldRow.querySelector('.node-row')?.setAttribute('aria-expanded',worldOpen?'true':'false');
    UIXIcons.set(worldRow.querySelector('.twisty'),worldOpen?'minus':'add');
    host.append(worldRow);
    if(worldOpen){
      const cameraRow=addSpecialRow('scene-camera','camera','Scene Camera',1,()=>{if(state.selectedId==='scene-camera')return;clearNodeSelection('scene-camera');renderAll();status('Selected Scene Camera');});
      cameraRow.querySelector('.twisty').textContent='';
      host.append(cameraRow);
      const skyLabel=`Sky Box${sceneSkyBoxes(currentScene()).length>1?` (${sceneSkyBoxes(currentScene()).length})`:''}`;const skyRow=addSpecialRow('sky-box','sprite',skyLabel,1,()=>{if(state.selectedId==='sky-box')return;clearNodeSelection('sky-box');renderAll();status('Selected Sky Box');});
      skyRow.querySelector('.twisty').textContent='';
      host.append(skyRow);
    }
    const varsOpen=!!state.ui.variablesTreeExpanded;
    const variables=document.createElement('div');
    variables.className=`tree-node special-node${state.selectedId==='variables'?' selected':''}`;
    variables.dataset.nodeId='variables';
    variables.innerHTML=`<div class="node-row" role="button" aria-selected="${state.selectedId==='variables'}"><span class="twisty">${UIXIcons.get(varsOpen?'minus':'add','ui-svg')}</span><span class="node-icon"><i class="ui-svg" data-icon="tag"></i></span><span class="node-name">Variables</span></div>`;
    variables.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();state.ui.variablesTreeExpanded=!state.ui.variablesTreeExpanded;renderSelectionTree();});
    host.append(variables);
    if(varsOpen){
      const child=(id,icon,name)=>{
        const row=document.createElement('div');row.className=`tree-node special-node${state.selectedId===id?' selected':''}`;row.dataset.nodeId=id;
        row.innerHTML=`<div class="node-row" role="button" aria-selected="${state.selectedId===id}" style="padding-left:30px"><span class="twisty"></span><span class="node-icon">${UIXIcons.get(icon,'ui-svg')}</span><span class="node-name">${esc(name)}</span></div>`;
        row.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();clearNodeSelection(id);renderAll();status(`Selected ${name}`);});
        host.append(row);
      };
      child('scene-variables','scene','Scene Variables');
      child('global-variables','globe','Global Variables');
      child('server-variables','share','Server Variables');
    }
    const uiRow=document.createElement('div');
    uiRow.className=`tree-node special-node${(state.selectedId==='ui-components'||!!sceneJoysticks().find(j=>j.id===state.selectedId))?' selected':''} future-node`;
    uiRow.dataset.nodeId='ui-components';
    uiRow.innerHTML='<div class="node-row" role="button"><span class="twisty"><i class="ui-svg" data-icon="add"></i></span><span class="node-icon"><i class="ui-svg" data-icon="folder"></i></span><span class="node-name">UI Components</span></div>';
    uiRow.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();clearNodeSelection('ui-components');renderAll();status('Selected UI Components');});
    host.append(uiRow);
    const separator = document.createElement('div'); separator.className = 'tree-separator'; host.append(separator);
    const label = document.createElement('div'); label.className = 'nodes-label'; label.textContent = 'Nodes'; host.append(label);
    const nodesHost = document.createElement('div'); nodesHost.id = 'sceneNodes'; host.append(nodesHost);
    renderTreeItems(nodesHost, currentScene().nodes, 0);
    const rootDrop = document.createElement('div'); rootDrop.className = 'root-drop'; rootDrop.innerHTML = '<span class="root-drop-icon"><i class="ui-svg" data-icon="dropin"></i></span><span class="root-drop-label">Drop here to place at scene root</span>'; rootDrop.title = 'Drop here to place at scene root'; host.append(rootDrop);
    rootDrop.addEventListener('dragover', e => { e.preventDefault(); rootDrop.classList.add('drag-over'); });
    rootDrop.addEventListener('dragleave', () => rootDrop.classList.remove('drag-over'));
    rootDrop.addEventListener('drop', e => { e.preventDefault(); rootDrop.classList.remove('drag-over'); if (state.dragTree?.items?.length) moveItemsToRoot(state.dragTree.items); else if (state.dragTree?.nodeId) moveToRoot(state.dragTree.nodeId); });
    const add = document.createElement('button'); add.className = 'add-folder'; add.innerHTML = '<span class="folder-plus-icon"><i class="ui-svg" data-icon="folderadd"></i></span>Add folder'; add.addEventListener('click', () => addFolder()); host.append(add);
  }

  function renderTreeItems(host, items, depth) {
    (Array.isArray(items) ? items : []).forEach(node => {
      normalizeSelectionState(); const wrap = document.createElement('div'); wrap.className = `tree-node scene-node${state.selectedIds.includes(node.id) ? ' selected' : ''}${state.selectedIds.length>1 && state.selectedIds.includes(node.id) ? ' multi-selected' : ''}`; wrap.dataset.nodeId = node.id; wrap.dataset.nodeType = node.type; wrap.draggable = true; wrap.style.paddingLeft = `${depth * 12}px`;
      wrap.style.width = '100%';
      const folder = node.type === 'folder'; const hasChildren = folder && Array.isArray(node.children) && node.children.length;
      wrap.innerHTML = `<div class="node-row"><span class="twisty">${folder ? (hasChildren ? UIXIcons.get(node.collapsed ? 'add' : 'minus','ui-svg') : UIXIcons.get('point','ui-svg')) : ''}</span><span class="node-icon ${folder ? 'folder-node-icon' : 'node-node-icon'}">${UIXIcons.get(folder ?'folder':'tag','ui-svg')}</span><span class="node-name">${esc(node.name)}</span><button type="button" class="tree-delete" title="Delete"><i class="ui-svg" data-icon="close"></i></button></div>`;
      $('.tree-delete', wrap).addEventListener('click', e => {e.stopPropagation();if(state.selectedIds.length>1&&state.selectedIds.includes(node.id))deleteSelectedNodes();else deleteTreeItem(node);});
      $('.node-row', wrap).addEventListener('contextmenu', e => {if(e.target.closest('.tree-delete'))return;});
      $('.node-row', wrap).addEventListener('click', e => {
        if (Date.now() < suppressClickUntil) return;
        if (e.target.closest('.tree-delete')) return;
        if (folder && e.target.closest('.twisty')) { node.collapsed = !node.collapsed; renderSelectionTree(); return; }
        setNodeSelection(node,e); renderSelectionTree(); renderComponentPanel(); drawWorkplace(); status(state.selectedIds.length>1?`${state.selectedIds.length} items selected`:`Selected ${node.name}`);
      });
      wrap.addEventListener('dragstart', e => {
        if(!state.selectedIds.includes(node.id)){
          state.selectedIds=[node.id];state.selectedId=node.id;state.selectionAnchorId=node.id;state.ui.selectedComponentKey='';
          renderSelectionTree();renderComponentPanel();
        }
        const items=normalizeTreeDragItems(topLevelSelectedItems(),node);
        state.dragTree={nodeId:node.id,items};
        e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',JSON.stringify(items.map(x=>x.id)));
        items.forEach(item=>document.querySelector(`.tree-node.scene-node[data-node-id="${CSS.escape(item.id)}"]`)?.classList.add('dragging'));
        wrap.classList.add('dragging');
      });
      wrap.addEventListener('dragend', () => { state.dragTree = null; $$('.drag-over').forEach(x => x.classList.remove('drag-over')); $$('.tree-node.dragging').forEach(x=>x.classList.remove('dragging')); });
      wrap.addEventListener('dragover', e => { e.preventDefault(); if (state.dragTree?.items?.some(x=>x.id===node.id)) return; wrap.classList.add('drag-over'); });
      wrap.addEventListener('dragleave', () => wrap.classList.remove('drag-over'));
      wrap.addEventListener('drop', e => { e.preventDefault(); wrap.classList.remove('drag-over'); const items=state.dragTree?.items||[]; if(!items.length)return; if(items.some(x=>x.id===node.id))return; folder ? moveItemsIntoFolder(items,node) : moveItemsToRoot(items); });
      const openTreeContext=e=>{
        e.preventDefault(); e.stopPropagation();
        if(!state.selectedIds.includes(node.id)) clearNodeSelection(node.id); else state.selectedId=node.id;
        renderSelectionTree(); renderComponentPanel(); drawWorkplace();
        const count=topLevelSelectedItems().length;
        const items=folder ? [{label:'Duplicate Folder',icon:'duplicate',shortcut:'',action:()=>cloneFolder(node)},{label:'Copy',icon:'copy',shortcut:window.UIXKeyBinds?.shortcutFor('copy','editor'),action:()=>copyNode(node)},{label:'Cut',icon:'cut',shortcut:window.UIXKeyBinds?.shortcutFor('cut','editor'),action:()=>cutNode(node)},{label:'Paste',icon:'paste',shortcut:window.UIXKeyBinds?.shortcutFor('paste','editor'),disabled:!state.nodeClipboard,action:()=>pasteNode()},{label:'Delete',icon:'delete',shortcut:window.UIXKeyBinds?.shortcutFor('delete','editor'),action:()=>deleteSelectedNodes()}] : [{label:'Move Up',icon:'up',shortcut:'',action:()=>moveNodeIndex(node,1)},{label:'Move Down',icon:'down',shortcut:'',action:()=>moveNodeIndex(node,-1)},{label:'Cut',icon:'cut',shortcut:window.UIXKeyBinds?.shortcutFor('cut','editor'),action:()=>cutNode(node)},{label:'Copy',icon:'copy',shortcut:window.UIXKeyBinds?.shortcutFor('copy','editor'),action:()=>copyNode(node)},{label:'Paste',icon:'paste',shortcut:window.UIXKeyBinds?.shortcutFor('paste','editor'),disabled:!state.nodeClipboard,action:()=>pasteNode()},{label:'Duplicate',icon:'duplicate',shortcut:window.UIXKeyBinds?.shortcutFor('duplicate','editor'),disabled:false,action:()=>duplicateNodes([node])},{label:'Delete',icon:'delete',shortcut:window.UIXKeyBinds?.shortcutFor('delete','editor'),action:()=>deleteSelectedNodes()},{label:'Snap to Node',icon:'snap',shortcut:window.UIXKeyBinds?.shortcutFor('snap','editor'),action:()=>snapSelectedMainNode()}];
        if(count>1)items.unshift({label:`${count} selected`,icon:'selectall',disabled:true});
        showContextMenu(items,e.clientX??0,e.clientY??0);
      };
      wrap.addEventListener('contextmenu', openTreeContext);
      setupLongPress(wrap, openTreeContext);
      host.append(wrap);
      if (folder && !node.collapsed) { const childHost = document.createElement('div'); host.append(childHost); renderTreeItems(childHost, node.children, depth + 1); }
    });
  }

  function normalizeTreeDragItems(items, fallbackNode=null){
    const seed=Array.isArray(items)?items.filter(Boolean):[];
    let top=seed.length?seed.slice():(fallbackNode?[fallbackNode]:[]);
    const ids=new Set(top.map(n=>n.id));
    top=top.filter(item=>!top.some(parent=>parent!==item&&parent.type==='folder'&&ids.has(parent.id)&&isDescendant(parent,item.id)));
    return top;
  }
  function moveItemsIntoFolder(items, folder) {
    const movingItems=normalizeTreeDragItems(items); if(!movingItems.length)return;
    if(movingItems.some(m=>m===folder || (m.type==='folder'&&isDescendant(m,folder.id)))) return status('Cannot move a folder into itself');
    pushHistory();
    movingItems.forEach(moving=>{const source=findContainer(moving.id);if(!source)return;const i=source.findIndex(x=>x.id===moving.id);if(i>=0)source.splice(i,1);});
    folder.children=Array.isArray(folder.children)?folder.children:[];
    movingItems.forEach(moving=>folder.children.push(moving));
    folder.collapsed=false;
    state.selectedIds=movingItems.map(n=>n.id);state.selectedId=movingItems.at(-1)?.id||null;state.selectionAnchorId=state.selectedId;
    renderAll(); status(`${movingItems.length} item${movingItems.length===1?'':'s'} moved into ${folder.name}`);
  }
  function moveItemsToRoot(items) {
    const movingItems=normalizeTreeDragItems(items);if(!movingItems.length)return;
    const root=currentScene().nodes;
    pushHistory();
    movingItems.forEach(moving=>{const source=findContainer(moving.id);if(source&&source!==root){const i=source.findIndex(x=>x.id===moving.id);if(i>=0)source.splice(i,1);}});
    movingItems.forEach(moving=>{if(!root.includes(moving))root.push(moving);});
    state.selectedIds=movingItems.map(n=>n.id);state.selectedId=movingItems.at(-1)?.id||null;state.selectionAnchorId=state.selectedId;
    renderAll(); status(`${movingItems.length} item${movingItems.length===1?'':'s'} moved to scene root`);
  }
  function moveIntoFolder(moving, folder){ return moveItemsIntoFolder([moving],folder); }
  function moveToRoot(id){ const moving=findNode(id); if(moving)moveItemsToRoot([moving]); }
  function deleteTreeItem(node,skipConfirm=false) {
    const source=findContainer(node.id); if(!source)return;
    const perform=()=>{pushHistory('Delete Node');const i=source.findIndex(x=>x.id===node.id);if(i>=0)source.splice(i,1);state.selectedIds=(state.selectedIds||[]).filter(id=>id!==node.id);if(state.selectedId===node.id){state.selectedId=state.selectedIds.at(-1)||'scene-camera';state.ui.selectedComponentKey='';}renderAll();status(`${node.name} deleted`);};
    if(skipConfirm)perform();else askConfirm(`Delete ${node.type==='folder'?'Folder':'Node'}`,`Delete “${node.name}”${node.type==='folder'?' and everything inside it':''}?`,perform);
  }

  function orderedMultiNodes(){
    const ids=Array.isArray(state.selectedIds)?state.selectedIds:[];
    const out=[];
    ids.forEach(id=>{const node=findNode(id);if(node&&node.type==='node'&&!out.includes(node))out.push(node);});
    return out;
  }

  let renderingComponentPanel=false;
  function changeFolderId(folder,value){
    ensureFolderIds();
    if(!Number.isInteger(value)||value<1)return status('Folder Id must be a positive whole number');
    const other=allFolders().find(f=>f!==folder&&Number(f.folderId)===value);
    if(other){const old=Number(folder.folderId)||0;folder.folderId=value;other.folderId=old;state.nextFolderId=Math.max(Number(state.nextFolderId)||1,value+1,old+1);status(`Folder Id ${old} ↔ ${value}`);}
    else{folder.folderId=value;state.nextFolderId=Math.max(Number(state.nextFolderId)||1,value+1);status(`Folder Id changed to ${value}`);}
    renderSelectionTree();renderComponentPanel();drawWorkplace();
  }
  function renderFolderInspector(host,folder){
    normalizeFolder(folder);
    const body=document.createDocumentFragment();
    body.append(field('Name',folder.name||'','text',v=>{folder.name=String(v??'');renderSelectionTree();$('#componentTarget').textContent=folder.name||'Folder';}));
    body.append(labeledInput('Id',folder.folderId,v=>changeFolderId(folder,Number(v)),'number'));
    host.append(componentCard('Folder',body,false,null,`folder:${folder.id}`));
  }
  function renderMultiFolderInspector(host,folders){
    const body=document.createDocumentFragment();
    body.append(multiNodePropertyField('Name',folders,f=>f.name,(f,v)=>{f.name=String(v??'');}));
    const idWrap=document.createElement('div');idWrap.className='property-row';
    idWrap.innerHTML='<span class="property-label">Id</span><div class="property-control"><div class="readonly-value multi-readonly-marker">&lt;&gt;</div></div>';
    body.append(idWrap);
    host.append(componentCard(`${folders.length} Folders`,body,false,null,'multi:folders'));
  }
  function renderComponentPanel(){
    if(!renderingComponentPanel&&!flushingValueEditors)flushPendingValueEditors();
    const host=$('#componentContent');
    const keepScroll=host?.scrollTop||0;
    renderingComponentPanel=true;
    try{
      host.innerHTML='';
      const selection=currentSelection();
      // The shared Add Component footer belongs only to a single regular Node.
      // Variable, joystick, Sky Box and other special inspectors have their own
      // add controls (or intentionally have none, like Scene Camera).
      const footer=document.querySelector('.component-footer');
      const nodeAddAllowed=!!selection&&!selection.special&&selection.type==='node'&&orderedMultiNodes().length<=1&&topLevelSelectedItems().length<=1;
      if(footer)footer.style.display=nodeAddAllowed?'':'none';
      $('#componentTarget').textContent=selection?.name||'Nothing';
      const idEl=$('#selectionId');
      if(idEl)idEl.textContent=selection&&!selection.special?(selection.type==='folder'?String(selection.folderId??'—'):String(selection.numericId??'—')):'—';
      if(!selection){host.append(empty('Nothing selected.'));return;}
      const multiNodes=orderedMultiNodes();
      const multiTreeItems=topLevelSelectedItems();
      const selectedFolders=multiTreeItems.filter(item=>item?.type==='folder');
      const folderOnlySelection=multiTreeItems.length>0&&selectedFolders.length===multiTreeItems.length;
      if(folderOnlySelection){
        if(selectedFolders.length>1){
          $('#componentTarget').textContent=`${selection?.name||'Folders'} <${selectedFolders.length}>`;
          if(idEl)idEl.textContent='—';
          renderMultiFolderInspector(host,selectedFolders);
        }else{
          renderFolderInspector(host,selectedFolders[0]);
        }
        requestAnimationFrame(()=>{if(host)host.scrollTop=keepScroll;});
        return;
      }
      if(multiNodes.length>1){
        $('#componentTarget').textContent=`${selection?.name ? selection.name : 'Nodes'} <${multiNodes.length}>`;
        if(idEl)idEl.textContent='—';
        renderMultiNodeInspector(host,multiNodes);
        requestAnimationFrame(()=>{if(host)host.scrollTop=keepScroll;});
        return;
      }
      if(multiTreeItems.length>1){
        $('#componentTarget').textContent=`${selection?.name ? selection.name : 'Selection'} <${multiTreeItems.length}>`;
      }
      if(selection.special==='world-scene')return;
      if(selection.special==='sky-box')return renderWorldSceneInspector(host,currentScene(),true);
      if(selection.special==='camera')return renderCameraInspector(host);
      if(selection.special==='variables-root')return host.append(empty('Select Scene, Global, or Server Variables.'));
      if(selection.special==='global')return renderVariables(host,'Global');
      if(selection.special==='variables')return renderVariables(host,selection.scope||'Global');
      if(selection.special==='ui')return renderUIComponents(host);
      if(selection.special==='joystick'){
        const wrap=document.createElement('div');
        renderUIComponents(wrap);
        host.append(...Array.from(wrap.children));
        return;
      }
      if(selection.type==='folder'){renderFolderInspector(host,selection);return;}
      normalizeNode(selection);
      host.append(renderNodeCard(selection));
      const comps=nodeComponents(selection);
      const scriptComp=comps.find(c=>c.type==='script');
      if(scriptComp)host.append(renderComponentCard(selection,scriptComp));
      const transformComp=comps.find(c=>c.type==='transform');
      if(transformComp)host.append(renderComponentCard(selection,transformComp));
      comps.forEach(comp=>{if(!['node','script','transform'].includes(comp.type))host.append(renderComponentCard(selection,comp));});
      requestAnimationFrame(()=>{if(host)host.scrollTop=keepScroll;});
    }finally{renderingComponentPanel=false;}
  }

  let activeMultiComponentContext=null;
  let activeComponentInspectorContext=null;
  let liveValueMutationDepth=0;
  let liveWorkplaceRenderQueued=false;
  function scheduleLiveWorkplaceRender(){
    if(liveWorkplaceRenderQueued)return;
    liveWorkplaceRenderQueued=true;
    requestAnimationFrame(()=>{
      liveWorkplaceRenderQueued=false;
      drawWorkplace();
    });
  }
  const pendingValueEditors=new Set();
  let flushingValueEditors=false;
  const MULTI_MISSING=Symbol('multiMissing');
  function multiValueEqual(a,b){return sameHistoryState(a,b);}
  function multiComponentForNode(node,type,create=false){
    let c=component(node,type);
    if(!c&&create){c=createComponent(type);node.components=Array.isArray(node.components)?node.components:[];node.components.push(c);normalizeNode(node);}
    return c;
  }
  function multiPathParts(path){
    const out=[];String(path||'').split('.').forEach(part=>{
      const m=part.match(/^([^\[]+)(.*)$/);if(!m)return;
      out.push(m[1]);let tail=m[2];while(tail){const q=tail.match(/^\[(\d+)\](.*)$/);if(!q)break;out.push(Number(q[1]));tail=q[2];}
    });return out;
  }
  function multiSetPath(target,path,value){
    const parts=Array.isArray(path)?path:multiPathParts(path);if(!parts.length)return;
    let obj=target;
    for(let i=0;i<parts.length-1;i++){
      const k=parts[i];if(obj[k]==null||typeof obj[k]!=='object')obj[k]=typeof parts[i+1]==='number'?[]:{};obj=obj[k];if(obj==null)return;
    }
    obj[parts.at(-1)]=clone(value);
  }
  function multiDeletePath(target,path){
    const parts=Array.isArray(path)?path:multiPathParts(path);if(!parts.length)return;
    let obj=target;for(let i=0;i<parts.length-1;i++){obj=obj?.[parts[i]];if(obj==null)return;}delete obj[parts.at(-1)];
  }
  function multiGetPath(target,path){
    const parts=Array.isArray(path)?path:multiPathParts(path);
    let value=target;
    for(const part of parts){
      if(value==null)return undefined;
      value=value[part];
    }
    return value;
  }
  function multiSelectedValues(ctx,path){
    if(!ctx||!Array.isArray(path)||!path.length)return [];
    const nodes=Array.isArray(ctx.nodes)?ctx.nodes:[];const type=ctx.type;if(!nodes.length||!type)return [];
    const values=nodes.map(node=>{const comp=component(node,type);return comp?multiGetPath(comp,path):MULTI_MISSING;});
    (ctx.pathValueCache ||= new Map()).set(JSON.stringify(path),{mixed:values.length>1&&values.some(v=>v===MULTI_MISSING||!multiValueEqual(v,values[0])),values,first:values[0]});
    return values.slice();
  }
  function multiAnyValueDiffers(ctx,path,value){
    return multiSelectedValues(ctx,path).some(current=>current===MULTI_MISSING||!multiValueEqual(current,value));
  }
  function multiPropagatedSet(ctx,path,value,force=false){
    const ids=Array.isArray(ctx?.nodeIds)?ctx.nodeIds.slice():(Array.isArray(ctx?.nodes)?ctx.nodes.map(n=>n?.id).filter(Boolean):[]);
    const nodes=ids.map(id=>findNode(id)).filter(Boolean);
    const type=ctx?.type;
    if(!nodes.length||!type||!Array.isArray(path)||!path.length)return false;
    if(state.history.busy||ctx.rendering)return false;
    const createMissing=getEditorSettings().createNewMissingComponent!==false;
    if(!ctx.suppressHistory)pushHistory(`Edit ${ctx.label||COMPONENT_LABELS[type]||type}`);
    let changed=false;
    nodes.forEach(node=>{
      const comp=multiComponentForNode(node,type,createMissing);
      if(!comp)return;
      const before=multiGetPath(comp,path);
      if(!multiValueEqual(before,value))changed=true;
      multiSetPath(comp,path,value);
    });
    // Never retain a pre-edit snapshot for MUE. Each subsequent edit must read
    // every selected Node's current value independently.
    ctx.pathValueCache?.clear?.();
    ctx.lastReadPath=null;
    ctx.lastReadValue=undefined;
    if(changed)scheduleMultiInspectorRefresh(ctx);
    return changed;
  }
  function multiPropagatedDelete(ctx,path){
    if(!ctx||state.history.busy)return false;
    const ids=Array.isArray(ctx?.nodeIds)?ctx.nodeIds.slice():(Array.isArray(ctx?.nodes)?ctx.nodes.map(n=>n?.id).filter(Boolean):[]);
    const nodes=ids.map(id=>findNode(id)).filter(Boolean);
    let changed=false;
    nodes.forEach(node=>{const comp=multiComponentForNode(node,ctx.type,false);if(comp&&multiGetPath(comp,path)!==undefined){changed=true;}});
    if(!changed)return false;
    pushHistory(`Edit ${ctx.label||COMPONENT_LABELS[ctx.type]||ctx.type}`);
    nodes.forEach(node=>{const comp=multiComponentForNode(node,ctx.type,false);if(comp)multiDeletePath(comp,path);});
    scheduleMultiInspectorRefresh(ctx);
    return true;
  }
  function createMultiComponentProxy(representative,ctx){
    const cache=new WeakMap();
    ctx.lastReadPath=null;
    ctx.lastReadValue=undefined;
    ctx.pendingSetOps=[];
    const wrap=(target,path=[])=>{
      if(target==null||typeof target!=='object')return target;
      if(cache.has(target))return cache.get(target);
      const proxy=new Proxy(target,{
        get(obj,prop,receiver){
          if(typeof prop==='symbol')return Reflect.get(obj,prop,receiver);
          if(prop==='__uixMultiProxy')return true;
          const full=[...path,String(prop)];
          const value=Reflect.get(obj,prop,receiver);
          const returned=(value&&typeof value==='object')?wrap(value,full):value;
          if(ctx.tracking){
            ctx.lastReadPath=full.slice();
            ctx.lastReadValue=returned;
            ctx.reads.push({path:full.slice(),value:returned});
          }
          return returned;
        },
        set(obj,prop,value,receiver){
          const full=[...path,String(prop)];
          const current=Reflect.get(obj,prop,receiver);
          if(ctx.suppressPropagation){
            ctx.pendingSetOps.push({path:full.slice(),value:clone(value)});
            return Reflect.set(obj,prop,value,receiver);
          }
          if(!ctx.rendering){
            if(!multiValueEqual(current,value)){
              ctx.lastSetPath=full.slice();
              multiPropagatedSet(ctx,full,value);
              return true;
            }
            return true;
          }
          return Reflect.set(obj,prop,value,receiver);
        },
        deleteProperty(obj,prop){
          const full=[...path,String(prop)];
          if(!ctx.rendering&&!ctx.suppressPropagation){
            multiPropagatedDelete(ctx,full);
            return true;
          }
          return delete obj[prop];
        }
      });
      cache.set(target,proxy);return proxy;
    };
    return wrap(representative,[]);
  }
  function multiReadPathFromValue(value){
    const ctx=activeMultiComponentContext;
    if(!ctx?.tracking)return null;
    if(Array.isArray(ctx.lastReadPath)&&ctx.lastReadPath.length&&ctx.lastReadValue===value)return [...ctx.lastReadPath];
    if(Array.isArray(ctx.lastReadPath)&&ctx.lastReadPath.length&&multiValueEqual(ctx.lastReadValue,value))return [...ctx.lastReadPath];
    for(let i=(ctx.reads?.length||0)-1;i>=0;i--){
      const r=ctx.reads[i];
      if(r.value===value||multiValueEqual(r.value,value))return [...r.path];
    }
    return null;
  }
  function scheduleMultiInspectorRefresh(ctx){
    if(!ctx||ctx.refreshQueued)return;
    ctx.refreshQueued=true;
    const flush=()=>{
      ctx.refreshRAF=0;ctx.refreshQueued=false;
      if(state.history.busy){ctx.refreshQueued=true;ctx.refreshRAF=requestAnimationFrame(flush);return;}
      renderSelectionTree();renderComponentPanel();requestWorkplaceDraw();
    };
    ctx.refreshRAF=requestAnimationFrame(flush);
  }
  let inspectorRefreshQueued=false;
  function scheduleInspectorRefresh(force=false){
    if(inspectorRefreshQueued)return;
    if(state.history.busy&&!force){requestAnimationFrame(()=>scheduleInspectorRefresh(force));return;}
    inspectorRefreshQueued=true;
    requestAnimationFrame(()=>{
      inspectorRefreshQueued=false;
      if(state.history.busy&&!force){scheduleInspectorRefresh(force);return;}
      renderSelectionTree();
      if(state.script.nodeId){renderLocalVariables();renderScriptScopeVariables();renderScriptLibrary();renderScriptInspector();}
      renderComponentPanel();
      requestWorkplaceDraw();
    });
  }
  function multiMixedForPath(ctx,path){
    if(!ctx||!path||ctx.kind!=='component')return {mixed:false,values:[]};
    const values=(ctx.nodes||[]).map(n=>{const c=component(n,ctx.type);return c?multiGetPath(c,path):MULTI_MISSING;});
    const first=values.length?values[0]:undefined;
    const mixed=values.length>1&&values.some(v=>v===MULTI_MISSING||!multiValueEqual(v,first));
    const out={mixed,values,first};(ctx.pathValueCache ||= new Map()).set(JSON.stringify(path),out);return out;
  }
  function multiMarkerFor(control,container,path){
    const ctx=activeMultiComponentContext,info=multiMixedForPath(ctx,path);if(!ctx||!path||!info.mixed)return false;
    control.hidden=true;
    const marker=document.createElement('button');marker.type='button';marker.className='multi-mixed-button';marker.textContent='<>';marker.title='Click to use the value from the first selected Node';
    marker.dataset.multiPath=JSON.stringify(path);
    marker.addEventListener('click',e=>{
      e.preventDefault();
      e.stopPropagation();
      closeMenus?.();
      marker.remove();
      control.hidden=false;
      requestAnimationFrame(()=>{
        const focusTarget=control.querySelector('input,textarea,select,button');
        const liveValue=info.first;
        if(focusTarget&&focusTarget.matches('input,textarea')){
          if(focusTarget.type==='number')focusTarget.value=Number(liveValue??0);
          else focusTarget.value=String(liveValue??'');
          focusTarget.__uixSetCommitBaseline?.(focusTarget.type==='number'?Number(liveValue??0):String(liveValue??''));
          focusTarget.focus();
          if(typeof focusTarget.select==='function')focusTarget.select();
        }
      });
    });
    container.append(marker);return true;
  }
  function multiNodePropertyField(label,nodes,getValue,setValue,type='text'){
    const firstNode=nodes[0];
    const firstValue=getValue(firstNode);
    const wrap=labeledInput(label,firstValue,value=>{
      nodes.forEach(node=>setValue(node,value));
      renderSelectionTree();
      renderComponentPanel();
      drawWorkplace();
    },type,{
      shouldCommitBeforeMutation(value){
        // Check EACH selected Node's actual value. The first selected Node is
        // only the <> editing baseline and never decides whether a commit is
        // allowed. One differing Node is enough to authorize the assignment.
        return nodes.some(node=>!multiValueEqual(getValue(node),value));
      }
    });
    const values=nodes.map(getValue);
    const mixed=values.length>1&&values.some(value=>!multiValueEqual(value,firstValue));
    if(mixed){
      const input=wrap.querySelector('input,textarea,select');
      if(input){
        input.hidden=true;
        const marker=document.createElement('button');
        marker.type='button';
        marker.className='multi-mixed-button';
        marker.textContent='<>';
        marker.title='Click to edit the first selected Node value for all selected Nodes';
        marker.addEventListener('click',event=>{
          event.preventDefault();
          event.stopPropagation();
          input.hidden=false;
          const liveFirst=nodes[0]?getValue(nodes[0]):firstValue;
          if(input instanceof HTMLInputElement||input instanceof HTMLTextAreaElement){
            const normalized=input.type==='number'?Number(liveFirst??0):String(liveFirst??'');
            input.value=String(normalized);
            input.__uixSetCommitBaseline?.(normalized);
            input.focus();
            if(typeof input.select==='function')input.select();
          }
          marker.remove();
        });
        wrap.append(marker);
      }
    }
    return wrap;
  }
  function renderMultiNodeInspector(host,nodes){
    const firstNode=nodes[0];
    const body=document.createDocumentFragment();
    const nameRow=document.createElement('div');nameRow.className='property-row property-row-stack';
    nameRow.append(multiNodePropertyField('Name',nodes,node=>node.name,(node,value)=>{node.name=String(value??'');}));
    const idWrap=document.createElement('div');idWrap.className='labeled-control';const idLabel=document.createElement('div');idLabel.className='property-label';idLabel.textContent='Id';const idVal=document.createElement('div');idVal.className='readonly-value multi-readonly-marker';idVal.textContent='</>';idWrap.append(idLabel,idVal);nameRow.append(idWrap);
    nameRow.append(multiNodePropertyField('Index',nodes,node=>nodeIndex(node),(node,value)=>setNodeIndex(node,Number(value)||0),'number'));
    body.append(nameRow);
    host.append(componentCard(`${nodes.length} Nodes`,body,false,null,'multi:nodes'));

    const typeSet=[];const typeSeen=new Set();
    nodes.forEach(n=>nodeComponents(n).forEach(c=>{if(c?.type&&!typeSeen.has(c.type)){typeSeen.add(c.type);typeSet.push(c.type);}}));
    typeSet.forEach(type=>{
      // Always render from the FIRST selected Node so mixed-value controls use that Node's value
      // when the <> marker is opened. If that Node is missing the component, use a temporary default
      // component only as the editor template; the setting controls whether the component is created.
      const repNode=nodes.find(n=>component(n,type))||nodes[0];
      const existingRepComp=repNode?component(repNode,type):null;
      const repComp=existingRepComp||createComponent(type);
      const ctx={kind:'component',type,nodes,nodeIds:nodes.map(n=>n.id),representativeNode:repNode,representativeMissing:!existingRepComp,reads:[],pathValueCache:new Map(),tracking:true,rendering:true,suppressPropagation:false,label:COMPONENT_LABELS[type]||type};
      activeMultiComponentContext=ctx;
      const proxy=createMultiComponentProxy(repComp,ctx);
      let card;
      try{card=renderComponentCard(repNode||nodes.find(n=>component(n,type)),proxy);}finally{ctx.rendering=false;ctx.tracking=false;activeMultiComponentContext=null;}
      if(card)host.append(card);
    });
    requestAnimationFrame(()=>drawWorkplace());
  }
  function multiEnsureNodeComponent(node){ return multiEnsureComponent(node,'node'); }

  function cameraFollowOptions(){
    const options=['This'];
    allNodes().forEach(({node})=>{ if(node.type==='node') options.push(`${node.name} [${node.numericId}]`); });
    return options;
  }
  function setCameraFollow(label){
    if(label==='This'){ state.camera.followId='this'; return; }
    const m=String(label).match(/\[(\d+)\]$/);
    const node=m ? allNodes().find(({node})=>node.type==='node' && node.numericId===Number(m[1]))?.node : null;
    state.camera.followId=node?.id||'this';
  }
  function cameraFollowLabel(){
    if(state.camera.followId==='this') return 'This';
    const node=findNode(state.camera.followId);
    return node ? `${node.name} [${node.numericId}]` : 'This';
  }
  function renderCameraInspector(host) {
    host.append(componentCard('Camera', [
      checkboxField('Enabled', state.camera.enabled, v => { state.camera.enabled = v; }),
      field('Follow', cameraFollowLabel(), 'custom-select', v => { setCameraFollow(v); drawWorkplace(); }, cameraFollowOptions(), cameraFollowLabel),
      field('Horizontal', state.camera.horizontal, 'number', v => { state.camera.horizontal=Number(v)||0; drawWorkplace(); }),
      field('Vertical', state.camera.vertical, 'number', v => { state.camera.vertical=Number(v)||0; drawWorkplace(); }),
      field('Animation', state.camera.animation, 'custom-select', v => { state.camera.animation=v; drawWorkplace(); }, CAMERA_ANIMATIONS, ()=>state.camera.animation),
      field('Speed', state.camera.speed, 'number', v => { state.camera.speed=Math.max(0,Number(v)||0); }),
      field('Scale', state.camera.scale, 'number', v => { state.camera.scale=Math.max(0.01,Number(v)||0.01); drawWorkplace(); }),
      patternField('Aspect Ratio', normalizeCameraAspect(state.camera.aspectRatio), CAMERA_ASPECT_PATTERN.source, v => { state.camera.aspectRatio=normalizeCameraAspect(v); drawWorkplace(); }, {placeholder:'16:9',inputMode:'decimal'}),
      colorField('BG Color', state.camera.bgColor, v => { state.camera.bgColor=v; drawWorkplace(); })
    ], false, null, 'camera'));
    const t = state.camera.transform;
    host.append(componentCard('Transform', [axisVectorField('Position', t.position, (x,y) => { t.position=[x,y]; drawWorkplace(); }), field('Angle', t.angle[0], 'number', v => { t.angle=[Number(v)||0]; drawWorkplace(); })], false, null, 'camera-transform'));
  }
  function skyAssetRow(entry,label,remove,choose){
    const row=document.createElement('div');row.className='world-skybox-asset-row';
    const thumb=document.createElement('button');thumb.type='button';thumb.className='world-skybox-asset-preview';thumb.title='Click to replace this image; selecting multiple images inserts the extras below it';
    if(entry?.src){const img=document.createElement('img');img.src=entry.src;img.alt='';thumb.append(img);}else UIXIcons.set(thumb,'sprite');
    const activate=()=>{if(typeof choose==='function')choose();};thumb.addEventListener('click',activate);
    const info=document.createElement('div');info.className='world-skybox-asset-info';info.textContent=label||entry?.name||'Asset';info.title='Click to replace this image';info.tabIndex=0;info.setAttribute('role','button');info.addEventListener('click',activate);info.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate();}});
    const btn=document.createElement('button');btn.type='button';btn.className='btn';btn.textContent='Remove';btn.addEventListener('click',e=>{e.stopPropagation();pushHistory('Remove Sky Box Asset');remove();renderComponentPanel();drawWorkplace();});
    row.append(thumb,info,btn);return row;
  }
  function selectedSkyEntries(assets,fallback='Sprite'){
    const list=Array.isArray(assets)?assets:(assets?[assets]:[]);
    return list.filter(a=>a?.value).map(a=>({name:String(a.name||a.filename||fallback),src:String(a.value),assetId:a.id||a.assetId||undefined}));
  }
  function editSkyBoxAssetAt(list,index,label){
    if(!Array.isArray(list)||index<0||index>=list.length)return;
    openAssetSelector('Sprite',assets=>{
      const selected=selectedSkyEntries(assets,'Sprite');if(!selected.length)return;
      pushHistory(`Replace ${label}`);
      // First selection replaces the clicked preview. Any additional selections
      // are inserted immediately after it, preserving their selection order.
      list.splice(index,1,...selected);
      renderComponentPanel();drawWorkplace();
    },{isMulti:true});
  }
  function addSkyBoxSprites(sky){
    openAssetSelector('Sprite',assets=>{
      const selected=selectedSkyEntries(assets,'Sprite');if(!selected.length)return;
      pushHistory('Add Sky Box Sprites');
      const existing=new Set((sky.sprites||[]).map(a=>a.src));
      selected.forEach(a=>{if(!existing.has(a.src)){sky.sprites.push(a);existing.add(a.src);}});
      renderComponentPanel();drawWorkplace();
    },{isMulti:true});
  }
  function addSkyBoxAnimationFrames(sky,index){
    const anim=sky.animations[index];if(!anim)return;
    openAssetSelector('Sprite',assets=>{
      const selected=selectedSkyEntries(assets,'Frame');if(!selected.length)return;
      pushHistory('Add Sky Box Animation Frames');
      const existing=new Set((anim.frames||[]).map(a=>a.src));
      selected.forEach(a=>{if(!existing.has(a.src)){anim.frames.push(a);existing.add(a.src);}});
      renderComponentPanel();drawWorkplace();
    },{isMulti:true});
  }
  function renderWorldSceneInspector(host,scene,showSkyBox=false){
    const world=normalizeWorldScene(scene);
    if(!showSkyBox){
      const body=document.createDocumentFragment();
      body.append(readOnlyField('Contains','Scene Camera and Sky Boxes'));
      body.append(readOnlyField('Scene',scene?.name||'Scene'));
      const hint=document.createElement('div');hint.className='world-skybox-hint';hint.textContent='World Scene groups the Scene Camera and its Sky Boxes. Each Sky Box has its own name, order and rendering settings.';body.append(hint);
      host.append(componentCard('World Scene',body,false,null,'world-scene-info'));return;
    }
    const topActions=document.createElement('div');topActions.className='world-skybox-toolbar';
    const addTop=document.createElement('button');addTop.type='button';addTop.className='btn primary';addTop.innerHTML='<i class="ui-svg" data-icon="add"></i> Add Sky Box';
    addTop.addEventListener('click',()=>{pushHistory('Add Sky Box');const next=defaultSkyBox();next.name=uniqueSkyBoxName(world,`Sky Box ${world.skyBoxes.length+1}`);next.index=world.skyBoxes.length?Math.max(...world.skyBoxes.map(s=>Number(s.index)||0))+1:0;world.skyBoxes.push(next);normalizeWorldScene(scene);renderComponentPanel();drawWorkplace();});
    const importTop=document.createElement('button');importTop.type='button';importTop.className='btn';importTop.textContent='Import Sky Box';importTop.addEventListener('click',()=>importSkyBoxFile(scene));
    topActions.append(addTop,importTop);host.append(topActions);
    if(!world.skyBoxes.length){const hint=document.createElement('div');hint.className='world-skybox-hint';hint.textContent='No Sky Boxes yet. Add one or import a .skybox.ndc file.';host.append(hint);return;}
    world.skyBoxes.forEach((sky)=>{
      const mutate=(action,draw=true,refresh=false)=>{action();syncSkyBoxCompatibility(world);if(refresh)renderComponentPanel();if(draw)drawWorkplace();};
      const controls=[];
      controls.push(field('Name',sky.name,'text',v=>mutate(()=>{const next=String(v||'').trim();if(!next)return;const duplicate=world.skyBoxes.some(other=>other!==sky&&String(other.name||'').trim().toLowerCase()===next.toLowerCase());if(duplicate){status('Sky Box name already exists');return;}sky.name=next;},true,true),null,()=>sky.name,{live:false}));
      controls.push(field('Index',sky.index,'number',v=>mutate(()=>{sky.index=Math.floor(Number(v)||0);world.skyBoxes.sort((a,b)=>Number(a.index)-Number(b.index));},true,true),null,()=>sky.index));
      controls.push(checkboxField('Enabled',sky.enabled,v=>mutate(()=>{sky.enabled=v;})));
      controls.push(field('Mode',sky.mode,'custom-select',v=>mutate(()=>{sky.mode=v;},true,true),['Fixed','Tile','Tiled Screen'],()=>sky.mode));
      controls.push(field('Render Mode',sky.renderMode,'custom-select',v=>mutate(()=>{sky.renderMode=v;},true,true),['Crop','Stretch','Contain','Repeat'],()=>sky.renderMode));
      const wantsScale=['Crop','Stretch','Repeat'].includes(sky.renderMode);
      if(wantsScale){controls.push(field('Scale X',sky.scaleX,'number',v=>mutate(()=>{sky.scaleX=Number.isFinite(Number(v))?Number(v):0;})));controls.push(field('Scale Y',sky.scaleY,'number',v=>mutate(()=>{sky.scaleY=Number.isFinite(Number(v))?Number(v):0;})));}
      if(sky.renderMode==='Repeat'){controls.push(field('Repeat X',sky.repeatX,'number',v=>mutate(()=>{sky.repeatX=Math.max(0,Math.min(64,Math.floor(Number(v)||0)));})));controls.push(field('Repeat Y',sky.repeatY,'number',v=>mutate(()=>{sky.repeatY=Math.max(0,Math.min(64,Math.floor(Number(v)||0)));})));}
      controls.push(field('Source',sky.source,'custom-select',v=>mutate(()=>{sky.source=v;},true,true),['Sprite','Animation'],()=>sky.source));
      controls.push(field('Variation',sky.variation,'custom-select',v=>mutate(()=>{sky.variation=v;}),['Singular','Random','Alternates','AlternateX','AlternateY','AlternateBoth'],()=>sky.variation));
      controls.push(colorField('Modulate',sky.modulate,v=>mutate(()=>{sky.modulate=v;})));
      controls.push(field('Strength',sky.strength,'number',v=>mutate(()=>{sky.strength=Math.max(0,Math.min(100,Number(v)||0));})));
      controls.push(field('Opacity',sky.opacity,'number',v=>mutate(()=>{sky.opacity=Math.max(0,Math.min(100,Number(v)||0));})));
      controls.push(checkboxField('Rand Rotation',sky.randomRotation,v=>mutate(()=>{sky.randomRotation=v;})));
      controls.push(checkboxField('Pixelated',sky.pixelated!==false,v=>mutate(()=>{sky.pixelated=!!v;})));
      controls.push(checkboxField('Closed Gap',sky.closedGap!==false,v=>mutate(()=>{sky.closedGap=!!v;})));
      controls.push(checkboxField('Directional Movement',sky.directionalMovement===true,v=>mutate(()=>{sky.directionalMovement=!!v;},true,true)));
      if(sky.directionalMovement){
        controls.push(field('Scope',sky.scope||'Individual','custom-select',v=>mutate(()=>{sky.scope=v==='All'?'All':'Individual';},true,true),['Individual','All'],()=>sky.scope||'Individual'));
        if(sky.scope==='Individual')controls.push(checkboxField('Fixed Coordinates',sky.fixedCoordinates===true,v=>mutate(()=>{sky.fixedCoordinates=!!v;},true,true)));
        controls.push(checkboxField('Orientation Aware',sky.orientationAware===true,v=>mutate(()=>{sky.orientationAware=!!v;})));
        controls.push(field('Direction Deg',sky.directionDeg??0,'number',v=>mutate(()=>{sky.directionDeg=Number.isFinite(Number(v))?Number(v):0;})));
        controls.push(field('Speed',sky.speed??0,'number',v=>mutate(()=>{sky.speed=Number.isFinite(Number(v))?Number(v):0;})));
      }
      const section=componentCard(`Sky Box · ${sky.name||'Unnamed'}`,controls,false,null,`world-skybox:${sky.id}`);
      const assetsHost=document.createElement('div');assetsHost.className='world-skybox-assets';
      if(sky.source==='Sprite'){
        const title=document.createElement('div');title.className='world-skybox-assets-title';title.textContent='Sprites';assetsHost.append(title);
        if(!sky.sprites.length){const none=document.createElement('div');none.className='world-skybox-hint';none.textContent='No sprites selected yet.';assetsHost.append(none);}
        sky.sprites.forEach((entry,i)=>assetsHost.append(skyAssetRow(entry,entry.name,()=>sky.sprites.splice(i,1),()=>editSkyBoxAssetAt(sky.sprites,i,'Sky Box Sprite'))));
        const add=document.createElement('button');add.type='button';add.className='btn world-skybox-add';add.innerHTML='<i class="ui-svg" data-icon="add"></i> Add Sprite';add.addEventListener('click',()=>addSkyBoxSprites(sky));assetsHost.append(add);
      }else{
        const title=document.createElement('div');title.className='world-skybox-assets-title';title.textContent='Animations';assetsHost.append(title);
        sky.animations.forEach((anim,i)=>{
          const block=document.createElement('div');block.className='world-skybox-animation';
          const head=document.createElement('div');head.className='world-skybox-animation-head';
          const name=document.createElement('input');name.type='text';name.value=anim.name||`Animation ${i+1}`;name.setAttribute('aria-label','Animation name');name.addEventListener('change',()=>{if(name.value!==anim.name){pushHistory('Rename Sky Box Animation');anim.name=name.value.trim()||`Animation ${i+1}`;renderComponentPanel();drawWorkplace();}});
          const fps=document.createElement('label');fps.className='world-skybox-fps';fps.append(document.createTextNode('FPS '));const fInput=document.createElement('input');fInput.type='number';fInput.min='1';fInput.max='60';fInput.value=String(anim.fps||8);fInput.addEventListener('change',()=>{pushHistory('Edit Sky Box Animation FPS');anim.fps=Math.max(1,Math.min(60,Number(fInput.value)||8));drawWorkplace();});fps.append(fInput);
          const remove=document.createElement('button');remove.type='button';remove.className='btn';remove.textContent='Delete';remove.addEventListener('click',()=>{pushHistory('Delete Sky Box Animation');sky.animations.splice(i,1);renderComponentPanel();drawWorkplace();});head.append(name,fps,remove);block.append(head);
          if(!anim.frames.length){const none=document.createElement('div');none.className='world-skybox-hint';none.textContent='No frames selected.';block.append(none);}
          anim.frames.forEach((fr,fi)=>block.append(skyAssetRow(fr,`${fi+1}. ${fr.name}`,()=>anim.frames.splice(fi,1),()=>editSkyBoxAssetAt(anim.frames,fi,'Sky Box Animation Frame'))));
          const addFrames=document.createElement('button');addFrames.type='button';addFrames.className='btn world-skybox-add';addFrames.innerHTML='<i class="ui-svg" data-icon="add"></i> Add Frames';addFrames.addEventListener('click',()=>addSkyBoxAnimationFrames(sky,i));block.append(addFrames);assetsHost.append(block);
        });
        const addAnim=document.createElement('button');addAnim.type='button';addAnim.className='btn world-skybox-add';addAnim.innerHTML='<i class="ui-svg" data-icon="add"></i> Add Animation';addAnim.addEventListener('click',()=>{pushHistory('Add Sky Box Animation');sky.animations.push({name:`Animation ${sky.animations.length+1}`,fps:8,frames:[]});renderComponentPanel();drawWorkplace();});assetsHost.append(addAnim);
      }
      section.querySelector('.component-body')?.append(assetsHost);
      const actions=document.createElement('div');actions.className='world-skybox-item-actions';
      const moveActions=document.createElement('div');moveActions.className='world-skybox-action-row';
      const fileActions=document.createElement('div');fileActions.className='world-skybox-action-row';
      const exportBtn=document.createElement('button');exportBtn.type='button';exportBtn.className='btn';exportBtn.textContent='Export SKYBOX';exportBtn.addEventListener('click',()=>exportSkyBoxFile(sky));
      const up=document.createElement('button');up.type='button';up.className='btn';up.textContent='Move Up';up.title='Higher index draws above lower Sky Boxes';up.addEventListener('click',()=>moveSkyBoxBy(sky,1,world,scene));
      const down=document.createElement('button');down.type='button';down.className='btn';down.textContent='Move Down';down.addEventListener('click',()=>moveSkyBoxBy(sky,-1,world,scene));
      const remove=document.createElement('button');remove.type='button';remove.className='btn danger';remove.textContent='Remove';remove.addEventListener('click',()=>{pushHistory('Remove Sky Box');world.skyBoxes=world.skyBoxes.filter(x=>x!==sky);world.skyBoxes.forEach((x,i)=>x.index=i);syncSkyBoxCompatibility(world);renderComponentPanel();drawWorkplace();});
      moveActions.append(up,down);fileActions.append(exportBtn,remove);actions.append(moveActions,fileActions);section.querySelector('.component-body')?.append(actions);host.append(section);
    });
    const note=document.createElement('div');note.className='world-skybox-hint';note.textContent='Lower Index values draw behind higher Index values. Direction Deg: 90 moves left; Orientation Aware rotates each tile’s movement direction with its randomized tile orientation.';host.append(note);
  }
  function uniqueSkyBoxName(world,base){const names=new Set((world.skyBoxes||[]).map(s=>String(s.name||'').trim().toLowerCase()));let name=String(base||'Sky Box').trim()||'Sky Box',n=2;while(names.has(name.toLowerCase()))name=`${base} ${n++}`;return name;}
  function moveSkyBoxBy(sky,step,world,scene){
    const sorted=world.skyBoxes.slice().sort((a,b)=>Number(a.index)-Number(b.index)),i=sorted.indexOf(sky),j=i+step;if(i<0||j<0||j>=sorted.length)return;
    pushHistory('Reorder Sky Boxes');const a=sorted[i],b=sorted[j],av=Number(a.index),bv=Number(b.index),ai=Number.isFinite(av)?av:i,bi=Number.isFinite(bv)?bv:j;a.index=bi;b.index=ai;world.skyBoxes.sort((x,y)=>Number(x.index)-Number(y.index));syncSkyBoxCompatibility(world);renderComponentPanel();drawWorkplace();
  }
  async function exportSkyBoxFile(sky){
    try{if(!window.UIXNDCCodec?.encode)throw new Error('NDC codec unavailable');const bytes=window.UIXNDCCodec.encode({format:'node2d-skybox',version:1,skyBox:clone(sky)});const base=String(sky.name||'Sky Box').trim().replace(/[\\/:*?"<>|]+/g,'-')||'Sky Box';downloadBytes(bytes,`${base}.skybox.ndc`,'application/octet-stream');status(`Exported ${base}.skybox.ndc`);}catch(err){status(`Could not export Sky Box: ${err.message||err}`);}
  }
  function importSkyBoxFile(scene){
    const input=document.createElement('input');input.type='file';input.accept='.skybox.ndc,.ndc,application/octet-stream';input.onchange=async()=>{const file=input.files?.[0];if(!file)return;try{if(!window.UIXNDCCodec?.decode)throw new Error('NDC codec unavailable');const data=window.UIXNDCCodec.decode(new Uint8Array(await file.arrayBuffer()));const raw=data?.format==='node2d-skybox'?data.skyBox:(data?.skyBox||data?.worldScene?.skyBox||null);if(!raw||typeof raw!=='object')throw new Error('This is not a Node2D Sky Box NDC file');const world=normalizeWorldScene(scene),sky=clone(raw);sky.id=`skybox-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;sky.name=uniqueSkyBoxName(world,String(sky.name||file.name.replace(/\.skybox\.ndc$/i,'')));sky.index=world.skyBoxes.length?Math.max(...world.skyBoxes.map(s=>Number(s.index)||0))+1:0;pushHistory('Import Sky Box');world.skyBoxes.push(sky);normalizeWorldScene(scene);renderComponentPanel();drawWorkplace();status(`Imported Sky Box “${sky.name}”`);}catch(err){status(`Could not import Sky Box: ${err.message||err}`);}};input.click();
  }
  function renderNodeCard(node) {
    const body = document.createDocumentFragment();
    const row = document.createElement('div'); row.className = 'property-row property-row-stack';
    const name = labeledInput('Name', node.name, v => { node.name = v; renderSelectionTree(); renderWorkplace(); $('#componentTarget').textContent = v || 'Node'; });
    const id = labeledInput('Id', node.numericId, v => changeNodeId(node, Number(v)), 'number');
    const nodeIndexInput = labeledInput('Index', nodeIndex(node), v => setNodeIndex(node, Number(v)), 'number');
    row.append(name, id, nodeIndexInput); body.append(row);
    const nodeComp=nodeComponents(node).find(c=>c.type==='node');
    if(nodeComp){
      body.append(checkboxField('Visibility',nodeComp.visible!==false,v=>{pushHistory('Edit Visibility');nodeComp.visible=!!v;drawWorkplace();}));
      body.append(field('Relative',nodeComp.relative==='Screen'?'Screen':'World','custom-select',v=>{
        pushHistory('Edit Relative');
        setNodeRelativeModePreservingPosition(node,v);
        drawWorkplace();
      },['World','Screen'],()=>nodeComp.relative==='Screen'?'Screen':'World'));
    }
    return componentCard('Node', body, false, null, `node:${node.id}`, {node,comp:nodeComp});
  }

  function changeNodeId(node, value) {
    if (!Number.isInteger(value) || value < 1) return status('Id must be a positive whole number');
    const other = allNodes().find(x => x.node.type === 'node' && x.node !== node && x.node.numericId === value)?.node;
    if (other) { const old = node.numericId; node.numericId = value; other.numericId = old; status(`Id ${old} ↔ ${value}`); }
    else { node.numericId = value; state.nextNodeId = Math.max(state.nextNodeId, value + 1); }
    renderSelectionTree(); renderComponentPanel(); drawWorkplace();
  }

  function validateSubCameraName(node,value){
    const name=String(value??'').trim();
    const normalized=name.toLowerCase().replace(/\s+/g,'');
    if(!name)return 'Sub Camera name is required';
    if(['none','maincam','maincamera'].includes(normalized))return 'None and Main Cam are reserved names';
    const duplicate=allNodes().find(({node:other})=>other.id!==node?.id&&String(component(other,'subcamera')?.name||'').trim().toLowerCase()===name.toLowerCase());
    return duplicate?'Sub Camera name already exists':'';
  }
  function createSubCameraNameField(node,comp){
    const row=document.createElement('div');row.className='property-row';
    const label=document.createElement('span');label.className='property-label';label.textContent='Name';
    const control=document.createElement('div');control.className='property-control';
    const input=document.createElement('input');input.type='text';input.value=String(comp.name||'Sub Camera');
    const refresh=()=>{
      const error=validateSubCameraName(node,input.value);
      row.classList.toggle('uix-invalid-field',!!error);
      input.title=error||'';
      input.setAttribute('aria-invalid',error?'true':'false');
      return !error;
    };
    bindValueCommit(input,()=>input.value.trim(),value=>{
      if(validateSubCameraName(node,value))return;
      comp.name=value;
      renderSelectionTree();drawWorkplace();
    },'Sub Camera Name',null,{live:true});
    input.addEventListener('input',refresh);
    refresh();
    control.append(input);row.append(label,control);return row;
  }
  function makeUniqueSubCameraName(){
    const used=new Set(allNodes().map(({node})=>String(component(node,'subcamera')?.name||'').trim().toLowerCase()).filter(Boolean));
    let n=1,name='Sub Camera';while(used.has(name.toLowerCase()))name=`Sub Camera ${++n}`;return name;
  }

  function renderComponentCard(node, comp) {
    const previousInspectorContext=activeComponentInspectorContext;
    const rawInspectorComponent=node&&comp?.type?component(node,comp.type):null;
    activeComponentInspectorContext={node,comp:rawInspectorComponent||comp,type:comp?.type||''};
    let rows = [];
    switch (comp.type) {
      case 'node': rows = [checkboxField('Visibility',comp.visible!==false,v=>{comp.visible=!!v;drawWorkplace();}), field('Relative',comp.relative||'World','custom-select',v=>{setNodeRelativeModePreservingPosition(node,v);drawWorkplace();},['World','Screen'],()=>comp.relative==='Screen'?'Screen':'World')]; break;
      case 'script': rows = [field('Name', comp.name || '', 'text', v => comp.name = v), field('Edit', 'Edit', 'button', () => openScriptEditor(node))]; break;
      case 'transform': rows = [axisVectorField('Position', comp.position, (x,y) => { comp.position=[Number(x)||0,Number(y)||0]; drawWorkplace(); }), axisVectorField('Scale', comp.scale, (x,y) => { comp.scale=[Number.isFinite(Number(x))?Number(x):1, Number.isFinite(Number(y))?Number(y):1]; drawWorkplace(); }), field('Angle', comp.angle[0], 'number', v => { comp.angle=[Number(v)||0]; drawWorkplace(); })]; break;
      case 'text': rows = renderTextRows(node, comp); break;
      case 'colorinput': {
        rows=[
          colorField('Color',comp.color||'#FFFFFFFF',v=>{comp.color=v;markEditorVisualsDirty();drawWorkplace();}),
          field('Width',comp.width||72,'number',v=>{comp.width=Math.max(1,Number(v)||1);markEditorVisualsDirty();drawWorkplace();}),
          field('Height',comp.height||42,'number',v=>{comp.height=Math.max(1,Number(v)||1);markEditorVisualsDirty();drawWorkplace();}),
          axisVectorField('Position',comp.position||[0,0],(x,y)=>{comp.position=[x,y];markEditorVisualsDirty();drawWorkplace();}),
          axisVectorField('Scale',comp.scale||[1,1],(x,y)=>{comp.scale=[Number(x)||1,Number(y)||1];markEditorVisualsDirty();drawWorkplace();})
        ];
        break;
      }
      case 'input': {
        rows=[
          field('Text',comp.txt,'textarea',v=>{comp.txt=String(v??'');drawWorkplace();}),
          field('Placeholder',comp.placeholder,'text',v=>{comp.placeholder=String(v??'');drawWorkplace();}),
          axisVectorField('Position',comp.position||[0,0],(x,y)=>{comp.position=[x,y];drawWorkplace();}),
          axisVectorField('Scale',comp.scale||[1,1],(x,y)=>{comp.scale=[Number(x)||1,Number(y)||1];drawWorkplace();}),
          field('Width',comp.width,'number',v=>{comp.width=Math.max(1,Number(v)||1);drawWorkplace();}),
          field('Height',comp.height,'number',v=>{comp.height=Math.max(1,Number(v)||1);drawWorkplace();}),
          checkboxField('Multiline',!!comp.multiline,v=>{comp.multiline=!!v;drawWorkplace();}),
          colorField('FG Color',comp.fgCol,v=>{comp.fgCol=v;drawWorkplace();}),
          colorField('BG Color',comp.bgCol,v=>{comp.bgCol=v;drawWorkplace();}),
          colorField('Outline Color',comp.outlineCol,v=>{comp.outlineCol=v;drawWorkplace();}),
          field('Font Size',comp.fontSize,'number',v=>{comp.fontSize=Math.max(1,Number(v)||1);drawWorkplace();}),
          field('Font Family',comp.fontFamily,'custom-select',v=>{comp.fontFamily=String(v||'sans-serif');drawWorkplace();},fontFamilyOptions(comp.fontFamily||'sans-serif'),()=>comp.fontFamily||'sans-serif'),
          field('Align',comp.align||'Center','custom-select',v=>{comp.align=['Top','Center','Bottom'].includes(v)?v:'Center';drawWorkplace();},['Top','Center','Bottom'],()=>comp.align||'Center'),
          field('Justify',comp.justify||'Left','custom-select',v=>{comp.justify=['Left','Center','Right'].includes(v)?v:'Left';drawWorkplace();},['Left','Center','Right'],()=>comp.justify||'Left'),
          field('Padding',comp.padding,'number',v=>{comp.padding=Math.max(0,Number(v)||0);drawWorkplace();}),
          field('Outline Width',comp.outlineWidth,'number',v=>{comp.outlineWidth=Math.max(0,Number(v)||0);drawWorkplace();}),
          field('Border Radius',comp.borderRadius,'number',v=>{comp.borderRadius=Math.max(0,Number(v)||0);drawWorkplace();}),
          field('Max Length',comp.maxLength,'number',v=>{comp.maxLength=Math.max(0,Math.floor(Number(v)||0));drawWorkplace();})
        ];
        break;
      }
      case 'sprite': {
        const animComp=component(node,'animationsprite');
        rows=[field('Type',comp.renderType||'Image','custom-select',v=>{comp.renderType=v==='Texture'?'Texture':'Image';renderComponentPanel();drawWorkplace();},['Image','Texture'],()=>comp.renderType||'Image'),field('Source',comp.sourceType||'Sprite','custom-select',v=>{comp.sourceType=v==='Animation'?'Animation':'Sprite';renderComponentPanel();drawWorkplace();},['Sprite','Animation'],()=>comp.sourceType||'Sprite'),field('Scale Type',comp.scaleType||'Stretch','custom-select',v=>{comp.scaleType=v==='Crop'?'Crop':'Stretch';drawWorkplace();},['Stretch','Crop'],()=>comp.scaleType||'Stretch'),colorField('Modulate',comp.modulate||'#FFFFFFFF',v=>{comp.modulate=v;markEditorVisualsDirty();drawWorkplace();}),field('Strength',Math.round(clamp(Number(comp.strength??1),0,1)*100),'number',v=>{comp.strength=clamp(Number(v)/100,0,1);markEditorVisualsDirty();drawWorkplace();}),field('Opacity',Math.round(clamp(Number(comp.opacity??1),0,1)*100),'number',v=>{comp.opacity=clamp(Number(v)/100,0,1);markEditorVisualsDirty();drawWorkplace();}),checkboxField('Pixelated',!!comp.pixelated,v=>{comp.pixelated=v;drawWorkplace();}),axisVectorField('Position',comp.position||[0,0],(x,y)=>{comp.position=[x,y];drawWorkplace();}),axisVectorField('Size',comp.size||[0,0],(x,y)=>{comp.size=[Math.max(0,Number(x)||0),Math.max(0,Number(y)||0)];drawWorkplace();})];
        if((comp.renderType||'Image')==='Texture') rows.splice(1,0,axisVectorField('Texture Size',comp.textureSize||[0,0],(x,y)=>{comp.textureSize=[Math.max(0,Number(x)||0),Math.max(0,Number(y)||0)];markEditorVisualsDirty();drawWorkplace();}));
        if((comp.sourceType||'Sprite')==='Animation'){
          const opts=(animComp?.animations||[]).map(a=>a.name);rows.push(field('Animation',comp.animation||opts[0]||'','custom-select',v=>{comp.animation=v;drawWorkplace();},opts,()=>comp.animation||opts[0]||''));
          if(!animComp)rows.push(readOnlyField('Animation','Add Animation Sprite component first'));
        } else rows.push(assetField('Sprite',comp.src,'Sprite',asset=>{comp.name=asset.name;comp.src=asset.value;comp.sourceType='Sprite';renderComponentPanel();drawWorkplace();}));
        break; }
      case 'animationsprite': rows = renderAnimationRows(node, comp); break;
      case 'progressbar': {
        const radius=Array.isArray(comp.cornerRadius)?comp.cornerRadius:[0,0,0,0];
        rows=[field('Width',comp.width,'number',v=>{comp.width=Math.max(1,Number(v)||1);drawWorkplace();}),field('Height',comp.height,'number',v=>{comp.height=Math.max(1,Number(v)||1);drawWorkplace();}),field('Value',comp.value,'number',v=>{comp.value=Number(v)||0;drawWorkplace();}),field('Min',comp.min,'number',v=>{comp.min=Number(v)||0;drawWorkplace();}),field('Max',comp.max,'number',v=>{comp.max=Number(v)||0;drawWorkplace();}),axisVectorField('Position',comp.position,(x,y)=>{comp.position=[x,y];drawWorkplace();}),colorField('BG Color',comp.bgCol,v=>{comp.bgCol=v;drawWorkplace();}),colorField('Fill Color',comp.fillCol,v=>{comp.fillCol=v;drawWorkplace();}),cornerRadiusFields(radius,v=>{comp.cornerRadius=v;drawWorkplace();}),colorField('Outline Color',comp.outline?.color||'#000000FF',v=>{comp.outline.color=v;drawWorkplace();}),field('Outline Size',comp.outline?.size??0,'number',v=>{comp.outline.size=Math.max(0,Number(v)||0);drawWorkplace();}),field('Direction',comp.direction,'custom-select',v=>{comp.direction=v;drawWorkplace();},['left','right'],()=>comp.direction)];
        break; }
      case 'physics': rows = [field('Body', comp.body, 'custom-select', v => { comp.body=v; drawWorkplace(); }, ['Static','Kinematic','Dynamic'], ()=>comp.body), field('Mass', comp.mass??1, 'number', v => { const n=Number(v); comp.mass=Number.isFinite(n)?Math.max(0,n):1; normalizeNode(node); drawWorkplace(); }), field('Gravity', comp.gravity, 'number', v => comp.gravity=Number(v)||0), field('Friction', comp.friction, 'number', v => comp.friction=Math.max(0, Number(v)||0),), field('Bounciness', comp.bounciness, 'number', v => comp.bounciness=clamp(Number(v)||0,0,1)), checkboxField('Fixed Rotation', !!comp.fixedRotation, v => { comp.fixedRotation=!!v; drawWorkplace(); }), checkboxField('isCollider', !!comp.isCollider, v => { comp.isCollider=!!v; drawWorkplace(); })]; break;
      case 'collider': rows = [checkboxField('Collider', comp.collidable !== false, v => { comp.collidable=!!v; drawWorkplace(); }), axisVectorField('Position', comp.transform.position, (x,y) => { comp.transform.position=[Number(x)||0,Number(y)||0]; drawWorkplace(); }), axisVectorField('Scale', comp.transform.scale, (x,y) => { comp.transform.scale=[Number(x),Number(y)]; drawWorkplace(); }), field('Angle', comp.transform.angle[0], 'number', v => { comp.transform.angle=[Number(v)||0]; drawWorkplace(); }), field('Type', comp.shapeType || 'Rect', 'custom-select', v => { comp.shapeType=v; drawWorkplace(); }, ['Rect','Circle','Triangle'], ()=>comp.shapeType||'Rect'), field('Collision Filter',(comp.collisionFilter||[]).join(', '),'text',v=>{comp.collisionFilter=[...new Set(String(v??'').split(',').map(x=>x.trim()).filter(x=>/^[-+]?\d+$/.test(x)).map(Number).filter(Number.isInteger))];drawWorkplace();})]; break;
      case 'tag': rows = renderTagRows(node,comp); break;
      case 'joints': rows = renderJointsRows(node, comp); break;
      case 'canvas': {
        const cameraOptions=[['None',''],['Main Cam','main']];
        allNodes().forEach(({node:other})=>{
          const sub=component(other,'subcamera');
          if(!sub)return;
          cameraOptions.push([sub.name||`Sub Camera ${other.numericId}`,String(other.id)]);
        });
        const optionLabels=cameraOptions.map(x=>x[0]);
        const optionValues=new Map(cameraOptions.map(x=>[x[0],x[1]]));
        const currentLabel=cameraOptions.find(x=>x[1]===String(comp.source||''))?.[0]||'None';
        rows=[
          field('Sub Camera',currentLabel,'custom-select',v=>{comp.source=optionValues.get(v)||'';drawWorkplace();},optionLabels,()=>optionLabels.find(l=>optionValues.get(l)===comp.source)||'None'),
          field('Width',comp.width,'number',v=>{comp.width=Math.max(1,Number(v)||1);drawWorkplace();}),
          field('Height',comp.height,'number',v=>{comp.height=Math.max(1,Number(v)||1);drawWorkplace();}),
          axisVectorField('Position',comp.position||[0,0],(x,y)=>{comp.position=[Number(x)||0,Number(y)||0];drawWorkplace();}),
          axisVectorField('Scale',comp.scale||[1,1],(x,y)=>{comp.scale=[Number(x)||1,Number(y)||1];drawWorkplace();}),
          colorField('Background',comp.bgCol,v=>{comp.bgCol=v;drawWorkplace();}),
          field('Rendering',({stretch:'Stretch',crop:'Crop',windowboxing:'Windowboxing'}[String(comp.render||'windowboxing').toLowerCase()]||'Windowboxing'),'custom-select',v=>{comp.render=String(v).toLowerCase();drawWorkplace();},['Stretch','Crop','Windowboxing'],()=>({stretch:'Stretch',crop:'Crop',windowboxing:'Windowboxing'}[String(comp.render||'windowboxing').toLowerCase()]||'Windowboxing')),
          checkboxField('Pixelated',comp.pixelated!==false,v=>{comp.pixelated=!!v;drawWorkplace();})
        ];
        break;
      }
      case 'subcamera': {
        rows=[
          createSubCameraNameField(node,comp),
          field('Cam X',comp.camX,'number',v=>{comp.camX=Number(v)||0;drawWorkplace();}),
          field('Cam Y',comp.camY,'number',v=>{comp.camY=Number(v)||0;drawWorkplace();}),
          axisVectorField('Cam Size',[comp.camSizeX,comp.camSizeY],(x,y)=>{comp.camSizeX=Math.max(1,Number(x)||1);comp.camSizeY=Math.max(1,Number(y)||1);drawWorkplace();}),
          field('Cam Angle',comp.camAngle,'number',v=>{comp.camAngle=Number(v)||0;drawWorkplace();})
        ];
        break;
      }
      default: rows = renderGenericComponentRows(comp);
    }
    const removable = NodeSettings[comp.type]?.removable === true;
    const capturedMultiCtx=activeMultiComponentContext&&activeMultiComponentContext.nodes?.length>1&&activeMultiComponentContext.type===comp.type?activeMultiComponentContext:null;
    const card=componentCard(COMPONENT_LABELS[comp.type] || comp.type, rows, removable, () => removeComponent(node, comp, capturedMultiCtx), `node:${node.id}:${comp.type}`, {node,comp});
    activeComponentInspectorContext=previousInspectorContext;
    return card;
  }

  function renderGenericComponentRows(comp){
    const rows=[];
    const leaves=inspectorCollectLeaves(comp);
    if(!leaves.length)return [readOnlyField('Status','Component has no editable scalar properties')];
    leaves.forEach(leaf=>{
      const value=inspectorPathGet(comp,leaf.path);
      const last=leaf.path.at(-1);
      const label=leaf.label||String(last??'Value');
      if(typeof value==='number'){
        rows.push(field(label,value,'number',v=>{inspectorPathSet(comp,leaf.path,Number(v)||0);drawWorkplace();}));
      }else if(typeof value==='boolean'){
        rows.push(checkboxField(label,value,v=>{inspectorPathSet(comp,leaf.path,!!v);drawWorkplace();}));
      }else{
        rows.push(field(label,value,'text',v=>{inspectorPathSet(comp,leaf.path,String(v??''));drawWorkplace();}));
      }
    });
    return rows;
  }


  function renderTagRows(node,comp){
    comp.tags=Array.isArray(comp.tags)?comp.tags:[];
    const wrap=document.createElement('div');wrap.className='tag-component-editor';
    const list=document.createElement('div');list.className='tag-component-list';
    const render=()=>{
      list.innerHTML='';
      if(!comp.tags.length){const empty=document.createElement('div');empty.className='sprite-mini-hint';empty.textContent='No tags added yet.';list.append(empty);}
      comp.tags.forEach((tag,index)=>{const row=document.createElement('div');row.className='tag-component-row';const label=document.createElement('span');label.textContent=tag;const remove=document.createElement('button');remove.type='button';remove.className='mini-action danger';remove.title=`Remove ${tag}`;UIXIcons.set(remove,'close');remove.addEventListener('click',()=>{pushHistory('Remove Tag');comp.tags.splice(index,1);render();drawWorkplace();});row.append(label,remove);list.append(row);});
    };
    const entry=document.createElement('div');entry.className='tag-component-add';const input=document.createElement('input');input.type='text';input.placeholder='New tag';input.maxLength=80;const add=document.createElement('button');add.type='button';add.className='btn';add.textContent='Add Tag';
    const addTag=()=>{const value=input.value.trim();if(!value)return;if(comp.tags.some(t=>String(t).toLocaleLowerCase()===value.toLocaleLowerCase()))return status('Tag already exists');pushHistory('Add Tag');comp.tags.push(value);input.value='';render();drawWorkplace();};
    add.addEventListener('click',addTag);input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addTag();}});entry.append(input,add);wrap.append(list,entry);render();return [wrap];
  }

  function jointNodeOptions(node){
    return allNodes().filter(x=>x.node?.type==='node'&&x.node!==node).map(x=>({label:`${x.node.name||'Node'} [${x.node.numericId}]`,value:x.node.id}));
  }
  const JOINT_TYPE_LABELS={Distance:'Distance Joint',Rope:'Rope Joint',Revolute:'Revolute Joint',Prismatic:'Prismatic Joint',Weld:'Weld Joint',Wheel:'Wheel Joint',Motor:'Motor Joint',Gear:'Gear Joint',Pulley:'Pulley Joint',Friction:'Friction Joint'};
  function uniqueJointName(list,base){
    const used=new Set((list||[]).map(j=>String(j?.name||'').toLowerCase()));let n=(list||[]).length+1,name=base||`Joint ${n}`;
    if(!base)while(used.has(name.toLowerCase()))name=`Joint ${++n}`;else{let k=2,t=name;while(used.has(t.toLowerCase()))t=`${name} ${k++}`;name=t;}
    return name;
  }
  function makeJoint(type){
    const id=`joint-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
    return {id,type,object:'',overridePhysics:false,anchorA:[0,0],anchorB:[0,0],parent:[0,0],child:[0,0],axis:[1,0],target:[0,0],groundA:[-100,0],groundB:[100,0],linearOffset:[0,0],joint1:'',joint2:'',distance:100,maxLength:100,ratio:1,constant:0,referenceAngle:0,angularOffset:0,dampingRatio:.1,frequency:5,maxForce:1000,maxTorque:1000,correctionFactor:.3,enableLimit:false,lowerAngle:-45,upperAngle:45,enableMotor:false,motorSpeed:0,maxMotorTorque:50000,frictionTorque:0,angularFrequency:0,angularDamping:.5,targetAngle:0,breakForce:0,enabled:true,name:''};
  }
  function ensureJointAtNode(node,index,template){
    if(!node)return null;
    let c=component(node,'joints');
    if(!c){c=createComponent('joints');node.components=Array.isArray(node.components)?node.components:[];node.components.push(c);normalizeNode(node);}
    c.joints=Array.isArray(c.joints)?c.joints:[];
    const base=template?cloneComponentClipboardValue(template):makeJoint('Distance');
    while(c.joints.length<=index)c.joints.push(cloneComponentClipboardValue(base));
    return c.joints[index];
  }
  function activeJointMultiContext(){
    const ctx=activeMultiComponentContext;
    return ctx&&ctx.kind==='component'&&ctx.type==='joints'&&Array.isArray(ctx.nodes)&&ctx.nodes.length>1?ctx:null;
  }
  function multiAddJoint(type){
    const ctx=activeJointMultiContext();
    if(!ctx)return false;
    const template=makeJoint(type);
    pushHistory(`Add ${JOINT_TYPE_LABELS[type]||type} to ${ctx.nodes.length} Nodes`);
    ctx.nodes.forEach(node=>{
      let c=component(node,'joints');
      if(!c){c=createComponent('joints');node.components=Array.isArray(node.components)?node.components:[];node.components.push(c);normalizeNode(node);}
      c.joints=Array.isArray(c.joints)?c.joints:[];
      {const nj=cloneComponentClipboardValue(template);nj.name=uniqueJointName(c.joints);c.joints.push(nj);}
    });
    renderSelectionTree();renderComponentPanel();drawWorkplace();
    status(`${JOINT_TYPE_LABELS[type]||type} added to ${ctx.nodes.length} selected Nodes`);
    return true;
  }
  function multiEditJoint(index,label,mutator){
    const ctx=activeJointMultiContext();
    if(!ctx)return false;
    const sourceNode=ctx.nodes.map(n=>findNode(n.id)).find(Boolean);
    const sourceComp=sourceNode?component(sourceNode,'joints'):null;
    const template=sourceComp?.joints?.[index]||makeJoint('Distance');
    pushHistory(label);
    ctx.nodes.map(n=>findNode(n.id)).filter(Boolean).forEach(node=>{
      const joint=ensureJointAtNode(node,index,template);
      mutator(joint,node);
    });
    renderSelectionTree();renderComponentPanel();drawWorkplace();
    return true;
  }
  function multiDeleteJoint(index,label){
    const ctx=activeJointMultiContext();
    if(!ctx)return false;
    pushHistory(label);
    let removed=0;
    ctx.nodes.map(n=>findNode(n.id)).filter(Boolean).forEach(node=>{
      const c=component(node,'joints');
      if(c&&Array.isArray(c.joints)&&c.joints[index]){c.joints.splice(index,1);removed++;}
    });
    renderSelectionTree();renderComponentPanel();drawWorkplace();
    status(`Joint removed from ${removed} selected Nodes`);
    return true;
  }
  // Put Anchor B (in the Object's local space) on the same world point as Anchor A, so the joint starts with zero error.
  function matchJointAnchors(node,joint){
    const target=allNodes().find(x=>x.node?.id===joint.object)?.node;if(!target)return false;
    const revolute=joint.type==='Revolute',keyA=revolute?'parent':'anchorA',keyB=revolute?'child':'anchorB';
    const w=jointWorldAnchor(node,joint[keyA]||[0,0]),base=editorNodeWorldPosition(target),t=nodeEffectiveTransform(target)||{angle:[0]};
    const a=-(Number(t.angle?.[0])||0)*Math.PI/180,dx=w.x-base.x,dy=w.y-base.y,c=Math.cos(a),sn=Math.sin(a);
    joint[keyB]=[Math.round((dx*c-dy*sn)*100)/100,Math.round((dx*sn+dy*c)*100)/100];
    return true;
  }
  // A brand-new joint has both anchors at [0,0], which would glue the two Nodes' centres together. Start it at the midpoint instead.
  function autoPlaceJointPivot(node,joint,targetNode){
    const revolute=joint.type==='Revolute',keyA=revolute?'parent':'anchorA',keyB=revolute?'child':'anchorB';
    const zero=v=>!v||(!Number(v[0])&&!Number(v[1]));if(!zero(joint[keyA])||!zero(joint[keyB]))return false;
    if(['Gear','Friction','Motor','Pulley','Distance','Rope'].includes(joint.type))return false;
    const pa=editorNodeWorldPosition(node),pb=editorNodeWorldPosition(targetNode),mid={x:(pa.x+pb.x)/2,y:(pa.y+pb.y)/2};
    const loc=(n,p)=>{const t=nodeEffectiveTransform(n)||{angle:[0]},b=editorNodeWorldPosition(n),a=-(Number(t.angle?.[0])||0)*Math.PI/180,dx=p.x-b.x,dy=p.y-b.y;return[Math.round((dx*Math.cos(a)-dy*Math.sin(a))*100)/100,Math.round((dx*Math.sin(a)+dy*Math.cos(a))*100)/100];};
    joint[keyA]=loc(node,mid);joint[keyB]=loc(targetNode,mid);return true;
  }
  function renderJointsRows(node, comp){
    comp.joints=Array.isArray(comp.joints)?comp.joints:[];
    const rows=[];
    const addRow=document.createElement('div');addRow.className='joint-add-row';
    const addLabel=document.createElement('div');addLabel.className='property-label';addLabel.textContent='Add Joint';
    const addButton=document.createElement('button');addButton.type='button';addButton.className='script-button joint-add-button';addButton.textContent='Add Joint';
    addButton.addEventListener('click',e=>{e.stopPropagation();const r=addButton.getBoundingClientRect();showContextMenu(Object.entries(JOINT_TYPE_LABELS).map(([type,label])=>({label,icon:'swap',action:()=>{if(multiAddJoint(type))return;pushHistory(`Add ${label}`);{const nj=makeJoint(type);nj.name=uniqueJointName(comp.joints);comp.joints.push(nj);}renderComponentPanel();drawWorkplace();}})),r.left,r.bottom+4);});
    addRow.append(addLabel,addButton);rows.push(addRow);
    const opts=jointNodeOptions(node),objectLabelFor=joint=>opts.find(o=>o.value===String(joint.object||''))?.label||'Select Node';
    comp.joints.forEach((joint,index)=>{
      const card=document.createElement('section');card.className='joint-editor-card';card.dataset.jointId=String(joint.id||'');
      const head=document.createElement('div');head.className='joint-editor-head';const titleWrap=document.createElement('div');titleWrap.className='joint-editor-title-wrap';
      const title=document.createElement('strong');title.textContent=joint.name||`Joint ${index+1}`;
      const subtitle=document.createElement('span');subtitle.textContent=`${JOINT_TYPE_LABELS[joint.type]||joint.type} · ${objectLabelFor(joint)}`;titleWrap.append(title,subtitle);
      const menuBtn=document.createElement('button');menuBtn.type='button';menuBtn.className='joint-menu-button';UIXIcons.set(menuBtn,'dots');menuBtn.title='Joint actions';
      menuBtn.addEventListener('click',e=>{e.stopPropagation();const r=menuBtn.getBoundingClientRect();showContextMenu([
        {label:'Change Joint Type',icon:'swap',action:()=>{const rr=menuBtn.getBoundingClientRect();showContextMenu(Object.entries(JOINT_TYPE_LABELS).map(([type,label])=>({label,icon:'swap',action:()=>{if(multiEditJoint(index,'Change Joint Type',j=>{j.type=type}))return;pushHistory('Change Joint Type');joint.type=type;renderComponentPanel();drawWorkplace();}})),rr.left,rr.bottom+4);}},
        {label:'Focus Joint',icon:'follow',action:()=>{const target=allNodes().find(x=>x.node?.id===joint.object)?.node;const focus=target||node;const t=component(focus,'transform');if(t){state.pan.x=-Number(t.position?.[0]||0)*state.zoom;state.pan.y=-Number(t.position?.[1]||0)*state.zoom;}state.selectedId=focus.id;state.selectedIds=[focus.id];renderSelectionTree();renderComponentPanel();drawWorkplace();}},
        {label:'Delete Joint',icon:'delete',action:()=>{askConfirm('Delete Joint',`Delete ${JOINT_TYPE_LABELS[joint.type]||'Joint'} #${index+1}?`,()=>{if(multiDeleteJoint(index,'Delete Joint'))return;pushHistory('Delete Joint');comp.joints.splice(index,1);renderComponentPanel();drawWorkplace();},'Delete');}}
      ],r.left,r.bottom+4);});
      head.append(titleWrap,menuBtn);card.append(head);
      card.append(field('Name',joint.name||'','text',v=>{
        let next=String(v??'').trim().slice(0,48)||`Joint ${index+1}`;const taken=new Set(comp.joints.filter(x=>x!==joint).map(x=>String(x.name||'').toLowerCase()));
        let k=2,t=next;while(taken.has(t.toLowerCase()))t=`${next} ${k++}`;
        if(t===joint.name)return;pushHistory('Rename Joint');joint.name=t;renderComponentPanel();
      }));
      card.append(checkboxField('Enabled',joint.enabled!==false,v=>{joint.enabled=!!v;drawWorkplace();}));
      const overrideRow=checkboxField('Override Physics',!!joint.overridePhysics,v=>{if(multiEditJoint(index,'Override Joint Physics',j=>{j.overridePhysics=!!v;}))return;joint.overridePhysics=!!v;drawWorkplace();});card.append(overrideRow);
      const objectWrap=document.createElement('div');objectWrap.className='joint-object-row';const objectLabel=document.createElement('span');objectLabel.className='property-label';objectLabel.textContent='Object';const objectControl=document.createElement('div');objectControl.className='joint-object-control';
      const objectButton=document.createElement('button');objectButton.type='button';objectButton.className='script-button joint-object-button';objectButton.textContent=objectLabelFor(joint);
      objectButton.addEventListener('click',e=>{e.stopPropagation();const r=objectButton.getBoundingClientRect();const items=opts.length?opts.map(o=>({label:o.label,icon:'tag',action:()=>{if(multiEditJoint(index,'Set Joint Object',j=>{j.object=o.value;}))return;pushHistory('Set Joint Object');joint.object=o.value;{const tn=allNodes().find(x=>x.node?.id===o.value)?.node;if(tn&&autoPlaceJointPivot(node,joint,tn))status('Pivot placed between the two Nodes — adjust Anchor A, then press Match Anchors');}if(joint.type==='Pulley'&&!joint.constant){const target=allNodes().find(x=>x.node?.id===o.value)?.node;const pa=jointWorldAnchor(node,joint.anchorA||[0,0]),pb=target?jointWorldAnchor(target,joint.anchorB||[0,0]):{x:0,y:0};const ga=joint.groundA||[-100,0],gb=joint.groundB||[100,0];joint.constant=Math.hypot(pa.x-ga[0],pa.y-ga[1])+(Number(joint.ratio)||1)*Math.hypot(pb.x-gb[0],pb.y-gb[1]);}renderComponentPanel();drawWorkplace();}})):[{label:'No other Nodes available',icon:'circle',disabled:true}];showContextMenu(items,r.left,r.bottom+4);});
      objectControl.append(objectButton);objectWrap.append(objectLabel,objectControl);card.append(objectWrap);
      const fields=document.createElement('div');fields.className='joint-fields-grid';
      const pushVector=(label,key)=>{fields.append(axisVectorField(label,joint[key]||[0,0],(x,y)=>{joint[key]=[Number(x)||0,Number(y)||0];if(joint.type==='Pulley')joint.constant=0;drawWorkplace();}));};
      const scalar=(label,key,options={})=>{fields.append(field(label,joint[key]??options.default??0,'number',v=>{let num=Number(v);if(options.min!=null)num=Math.max(options.min,num);if(options.max!=null)num=Math.min(options.max,num);joint[key]=Number.isFinite(num)?num:0;if(key==='distance'||key==='maxLength'||key==='ratio'||key==='constant')drawWorkplace();},{min:options.min,max:options.max,step:options.step}));};
      const type=joint.type;
      if(type==='Revolute'){pushVector('Anchor A (This Node)','parent');pushVector('Anchor B (Object)','child');}
      else if(type==='Wheel'){pushVector('Anchor A','anchorA');pushVector('Anchor B','anchorB');pushVector('Axis','axis');scalar('Damping Ratio','dampingRatio',{step:'0.01',min:0,max:1});scalar('Frequency','frequency',{step:'0.1',min:0});}
      else if(type==='Distance'){pushVector('Anchor A','anchorA');pushVector('Anchor B','anchorB');scalar('Distance','distance',{min:0});}
      else if(type==='Rope'){pushVector('Anchor A','anchorA');pushVector('Anchor B','anchorB');scalar('Max Length','maxLength',{min:0});}
      else if(type==='Prismatic'){pushVector('Anchor A','anchorA');pushVector('Anchor B','anchorB');pushVector('Axis','axis');}
      else if(type==='Weld'){pushVector('Anchor A','anchorA');pushVector('Anchor B','anchorB');scalar('Reference Angle','referenceAngle',{step:'0.1'});}
      else if(type==='Motor'){pushVector('Linear Offset','linearOffset');scalar('Angular Offset','angularOffset',{step:'0.1'});scalar('Max Force','maxForce',{min:0});scalar('Max Torque','maxTorque',{min:0});scalar('Correction Factor','correctionFactor',{step:'0.01',min:0,max:1});}
      else if(type==='Gear'){scalar('Ratio','ratio',{step:'0.01'});scalar('Reference Angle','referenceAngle',{step:'0.1'});}
      else if(type==='Pulley'){pushVector('Anchor A','anchorA');pushVector('Anchor B','anchorB');pushVector('Ground A','groundA');pushVector('Ground B','groundB');scalar('Ratio','ratio',{step:'0.01'});scalar('Constant','constant',{min:0});}
      else if(type==='Friction'){scalar('Max Force','maxForce',{min:0});scalar('Max Torque','maxTorque',{min:0});}
      if(type==='Revolute'||type==='Wheel'){
        const ck=(label,key,after)=>{fields.append(checkboxField(label,!!joint[key],v=>{joint[key]=!!v;if(after)renderComponentPanel();drawWorkplace();}));};
        if(type==='Revolute'){
          ck('Enable Limit','enableLimit',true);
          if(joint.enableLimit){scalar('Lower Angle','lowerAngle',{step:'1',min:-180,max:180});scalar('Upper Angle','upperAngle',{step:'1',min:-180,max:180});}
          scalar('Friction Torque','frictionTorque',{min:0,step:'100'});
          scalar('Return Spring','angularFrequency',{min:0,step:'0.1'});
          if(Number(joint.angularFrequency)>0)scalar('Return Damp','angularDamping',{min:0,step:'0.1'});
        }
        ck('Enable Motor','enableMotor',true);
        if(joint.enableMotor){scalar('Motor Speed','motorSpeed',{step:'10'});scalar('Motor Torque','maxMotorTorque',{min:0,step:'1000'});}
      }
      if(type!=='Gear'&&type!=='Friction'&&type!=='Motor'){
        const matchBtn=document.createElement('button');matchBtn.type='button';matchBtn.className='script-button joint-match-button';matchBtn.textContent='Match Anchors';matchBtn.title='Move Anchor B so both anchors sit on the same point in the scene right now. Use this after setting Anchor A to the pivot (hip, shoulder, axle…).';
        matchBtn.addEventListener('click',e=>{e.stopPropagation();if(!joint.object){status('Pick an Object first');return;}pushHistory('Match Joint Anchors');if(matchJointAnchors(node,joint)){renderComponentPanel();drawWorkplace();status('Anchor B moved onto Anchor A');}});
        fields.append(matchBtn);
      }
      if(type!=='Gear'&&type!=='Friction'&&type!=='Motor'&&type!=='Pulley')scalar('Break Force','breakForce',{min:0,step:'100'});
      if(type==='Revolute')scalar('Target Angle','targetAngle',{step:'5'});
      card.append(fields);rows.push(card);
    });
    return rows;
  }

  function renderTextRows(node, comp) {
    const radius = Array.isArray(comp.border?.radius) ? comp.border.radius : [0,0,0,0];
    return [
      colorField('FG Color', comp.fgcol, v => { const old=comp.fgcol; if(!comp.border?.color||comp.border.color===old) comp.border.color=v; comp.fgcol=v; drawWorkplace(); }),
      colorField('BG Color', comp.bg, v => { comp.bg=v; drawWorkplace(); }),
      field('Text', comp.txt || '', 'textarea', v => { comp.txt=v; markEditorVisualsDirty(); drawWorkplace(); }),
      field('Font Size', comp.fontSize || 32, 'number', v => { comp.fontSize=Math.max(1, Number(v)||1); drawWorkplace(); }),
      field('Font Family', comp.fontFamily || 'sans-serif', 'custom-select', v => { comp.fontFamily=v || 'sans-serif'; drawWorkplace(); }, fontFamilyOptions(comp.fontFamily || 'sans-serif'), () => comp.fontFamily || 'sans-serif'),
      field('Align', comp.align || 'Center', 'custom-select', v => { comp.align=['Top','Center','Bottom'].includes(v)?v:'Center'; drawWorkplace(); }, ['Top','Center','Bottom'], () => comp.align || 'Center'),
      field('Justify', comp.justify || 'Center', 'custom-select', v => { comp.justify=['Left','Center','Right'].includes(v)?v:'Center'; drawWorkplace(); }, ['Left','Center','Right'], () => comp.justify || 'Center'),
      checkboxField('Border', !!comp.border?.enabled, v => { comp.border.enabled=v; drawWorkplace(); }),
      colorField('Border Color', comp.border?.color || comp.fgcol || '#FFFFFFFF', v => { comp.border.color=v; drawWorkplace(); }),
      field('Border Width', comp.border?.width ?? 1, 'number', v => { comp.border.width=Math.max(0,Number(v)||0); drawWorkplace(); }),
      cornerRadiusFields(radius, values => { comp.border.radius=values; drawWorkplace(); }),
      axisVectorField('Position', comp.position || [0,0], (x,y) => { comp.position=[x,y]; drawWorkplace(); })
    ];
  }
  function renderAnimationRows(node, comp) {
    normalizeNode(node);
    if(!Array.isArray(comp.animations)) comp.animations=[];
    if(!comp.animations.length) comp.animations=[{name:'Default',fps:8,sprites:[]}];
    const rows=[];
    const activeName=comp.activeAnimation||comp.animations[0].name;
    comp.activeAnimation=activeName;
    comp.animations.forEach((anim,index)=>{
      const block=document.createElement('div');block.className='animation-block';
      const title=document.createElement('div');title.className='animation-block-head';
      const nameInput=document.createElement('input');nameInput.type='text';nameInput.value=anim.name;nameInput.className='animation-name-input';
      nameInput.addEventListener('change',()=>{const next=nameInput.value.trim()||`Animation ${index+1}`;const old=anim.name;if(next===old)return;pushHistory('Rename Animation');anim.name=next;if(comp.activeAnimation===old)comp.activeAnimation=next;renderComponentPanel();drawWorkplace();});
      const del=document.createElement('button');del.type='button';del.className='mini-action danger';UIXIcons.set(del,'close');del.title='Delete Animation';
      del.addEventListener('click',()=>{if(comp.animations.length===1)return status('At least one animation is required');askConfirm('Delete Animation',`Delete “${anim.name}”?`,()=>{pushHistory('Delete Animation');comp.animations.splice(index,1);if(comp.activeAnimation===anim.name)comp.activeAnimation=comp.animations[0].name;renderComponentPanel();drawWorkplace();});});
      title.append(nameInput,del);block.append(title);
      block.append(field('FPS',anim.fps||8,'number',v=>{const next=Math.max(1,Number(v)||1);if(next===Number(anim.fps||8))return;pushHistory('Edit Animation FPS');anim.fps=next;drawWorkplace();}));
      (Array.isArray(anim.sprites)?anim.sprites:[]).forEach((sprite,si)=>{
        const row=assetField(`Sprite ${si+1}`,sprite.src,'Sprite',asset=>{if(!asset||sprite.src===asset.value)return;pushHistory('Edit Animation Sprite');sprite.name=asset.name;sprite.src=asset.value;renderComponentPanel();drawWorkplace();});
        const remove=document.createElement('button');remove.type='button';remove.className='mini-action danger animation-sprite-remove';UIXIcons.set(remove,'close');remove.title='Remove Sprite';remove.onclick=()=>{pushHistory('Remove Animation Sprite');anim.sprites.splice(si,1);renderComponentPanel();drawWorkplace();};
        row.querySelector('.property-control')?.append(remove);block.append(row);
      });
      const add=document.createElement('button');add.className='small-action';add.type='button';add.innerHTML='<i class="ui-svg" data-icon="add"></i> Add Sprite(s)';add.addEventListener('click',()=>openAssetSelector('Sprite',assets=>{const selected=(Array.isArray(assets)?assets:[assets]).filter(Boolean);if(!selected.length)return;pushHistory(`Add ${selected.length} Animation Sprite${selected.length===1?'':'s'}`);selected.forEach(asset=>anim.sprites.push({name:asset.name,src:asset.value}));renderComponentPanel();drawWorkplace();},{isMulti:true}));block.append(add);
      const activate=document.createElement('button');activate.className='small-action';activate.type='button';activate.textContent=comp.activeAnimation===anim.name?'Active':'Use Animation';activate.disabled=comp.activeAnimation===anim.name;activate.addEventListener('click',()=>{pushHistory('Use Animation');comp.activeAnimation=anim.name;renderComponentPanel();drawWorkplace();});block.append(activate);
      rows.push(block);
    });
    const addAnim=document.createElement('button');addAnim.className='small-action';addAnim.type='button';addAnim.innerHTML='<i class="ui-svg" data-icon="add"></i> New Anim';addAnim.addEventListener('click',()=>promptModal('New Animation','Animation name','Animation '+(comp.animations.length+1),name=>{name=String(name||'').trim();if(!name)return;if(comp.animations.some(a=>a.name.toLowerCase()===name.toLowerCase()))return status('Animation name already exists');pushHistory('Add Animation');comp.animations.push({name,fps:8,sprites:[]});comp.activeAnimation=name;renderComponentPanel();drawWorkplace();}));
    rows.push(addAnim);return rows;
  }

  function removeComponent(node, comp, multiCtxOverride=null) {
    if (comp.removable === false) return status(`${COMPONENT_LABELS[comp.type]} cannot be removed`);
    const activeCtx=multiCtxOverride||activeMultiComponentContext;
    const multiCtx=activeCtx&&activeCtx.nodes?.length>1&&activeCtx.type===comp.type?activeCtx:null;
    if(multiCtx){
      const targets=multiCtx.nodes.map(n=>findNode(n.id)).filter(Boolean);
      const existing=targets.filter(n=>component(n,comp.type));
      if(!existing.length)return;
      askConfirm('Delete Component',`Delete ${COMPONENT_LABELS[comp.type]} from all ${targets.length} selected Nodes?`,()=>{
        pushHistory(`Delete ${COMPONENT_LABELS[comp.type]} from Selection`);
        existing.forEach(target=>{
          target.components=nodeComponents(target).filter(c=>c.type!==comp.type);
          if(comp.type==='script'){
            delete state.script.nodesByNode[target.id];
            delete state.script.connectionsByNode[target.id];
            if(state.script.nodeId===target.id){state.script.nodeId=null;state.script.selectedNodeId=null;state.script.selectedNodeIds=[];}
          }
        });
        state.ui.selectedComponentKey='';
        renderSelectionTree();renderComponentPanel();drawWorkplace();
        status(`${COMPONENT_LABELS[comp.type]} removed from ${existing.length} selected Nodes`);
      });
      return;
    }
    askConfirm('Delete Component', `Delete ${COMPONENT_LABELS[comp.type]} from “${node.name}”?`, () => {
      pushHistory(`Delete ${COMPONENT_LABELS[comp.type]}`);
      node.components = nodeComponents(node).filter(c => c !== comp);
      if(comp.type==='script'){delete state.script.nodesByNode[node.id];delete state.script.connectionsByNode[node.id];}
      renderComponentPanel(); drawWorkplace(); status(`${COMPONENT_LABELS[comp.type]} removed`);
    });
  }

  function cloneComponentClipboardValue(value){
    const seen=new WeakMap();
    const copy=v=>{
      if(v===null||v===undefined)return v;
      const t=typeof v;
      if(t==='function')return v;
      if(t!=='object')return v;
      if(seen.has(v))return seen.get(v);
      if(v instanceof Date)return new Date(v.getTime());
      if(v instanceof RegExp)return new RegExp(v.source,v.flags);
      if(v instanceof ArrayBuffer)return v.slice(0);
      if(ArrayBuffer.isView(v)){try{return new v.constructor(v);}catch{return v.slice?v.slice(0):v;}}
      if(v instanceof Map){const m=new Map();seen.set(v,m);v.forEach((val,key)=>m.set(copy(key),copy(val)));return m;}
      if(v instanceof Set){const st=new Set();seen.set(v,st);v.forEach(val=>st.add(copy(val)));return st;}
      const out=Array.isArray(v)?[]:{};seen.set(v,out);
      Reflect.ownKeys(v).forEach(k=>{const d=Object.getOwnPropertyDescriptor(v,k);if(!d)return;if('value' in d)out[k]=copy(d.value);else Object.defineProperty(out,k,{get:d.get,set:d.set,enumerable:d.enumerable,configurable:true});});
      return out;
    };
    return copy(value);
  }

  function copyComponent(target){
    if(!target?.comp)return status('Nothing to copy');
    const comp=cloneComponentClipboardValue(target.comp);
    const payload={
      version:2,
      component:comp,
      type:String(comp.type||target.comp.type||''),
      sourceNodeId:target.node?.id||null,
      sourceComponentKey:target.comp.type||null
    };
    if(payload.type==='script'&&target.node){
      payload.scriptNodes=cloneComponentClipboardValue(state.script.nodesByNode[target.node.id]||[]);
      payload.connections=cloneComponentClipboardValue(state.script.connectionsByNode[target.node.id]||[]);
      payload.scriptViews=cloneComponentClipboardValue(state.script.viewsByNode?.[target.node.id]||null);
      payload.localVars=cloneComponentClipboardValue(state.localVarsByNode?.[target.node.id]||[]);
    }
    state.componentClipboard=payload;
    window.UIXClipboard?.set?.('component',payload);
    status(`${COMPONENT_LABELS[payload.type]||payload.type} copied with all values`);
  }

  function pasteComponent(target){
    const sharedRecord=window.UIXClipboard?.getRecord?.();
    const source=sharedRecord?(sharedRecord.type==='component'?window.UIXClipboard?.get?.('component'):null):state.componentClipboard;
    if(sharedRecord&&sharedRecord.type!=='component')return status(`Clipboard contains ${sharedRecord.type}, not a Component`);
    if(!source?.component||!target?.node)return status('Nothing to paste');
    const type=String(source.type||source.component.type||'');
    if(!type)return status('Copied component type is invalid');
    const selected=orderedMultiNodes();
    const targets=selected.length>1?selected:[target.node];
    pushHistory(`Paste ${COMPONENT_LABELS[type]||type} Component`);
    const apply=(node)=>{
      const data=cloneComponentClipboardValue(source.component);data.type=type;
      if(['node','script','transform'].includes(type))data.removable=false;
      else if(Object.prototype.hasOwnProperty.call(data,'removable'))data.removable=data.removable!==false;
      const components=Array.isArray(node.components)?node.components:[];const idx=components.findIndex(c=>c&&c.type===type);
      if(idx>=0)components[idx]=data;else components.push(data);node.components=components;
      if(type==='script'){
        const copiedNodes=cloneComponentClipboardValue(source.scriptNodes||[]),connections=cloneComponentClipboardValue(source.connections||[]),map=new Map();
        for(const sn of Array.isArray(copiedNodes)?copiedNodes:[]){const oldId=sn?.id;let newId;do{newId=`snode-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;}while(map.has(newId));if(oldId!=null)map.set(oldId,newId);if(sn&&typeof sn==='object')sn.id=newId;}
        state.script.nodesByNode[node.id]=Array.isArray(copiedNodes)?copiedNodes:[];
        state.script.connectionsByNode[node.id]=Array.isArray(connections)?connections.map(c=>({...c,from:map.get(c.from)||c.from,to:map.get(c.to)||c.to})):[];
        if(!state.script.viewsByNode)state.script.viewsByNode=Object.create(null);if(source.scriptViews)state.script.viewsByNode[node.id]=cloneComponentClipboardValue(source.scriptViews);
        if(!state.localVarsByNode)state.localVarsByNode=Object.create(null);if(Array.isArray(source.localVars))state.localVarsByNode[node.id]=cloneComponentClipboardValue(source.localVars);
      }
      normalizeNode(node);
    };
    targets.forEach(apply);
    syncEmbeddedAssetsFromValue(targets);
    ensureAssetIds();
    state.ui.selectedComponentKey=type;renderComponentPanel();renderSelectionTree();drawWorkplace();
    status(`${COMPONENT_LABELS[type]||type} pasted to ${targets.length} selected Node${targets.length===1?'':'s'}`);
  }

  const CORE_COMPONENT_TYPES=['node','script','transform'];
  /* Components are drawn in list order: the last visual component is painted on top. Moving a card up/down changes that order. */
  function movableComponents(node){return (Array.isArray(node?.components)?node.components:[]).filter(c=>c&&!CORE_COMPONENT_TYPES.includes(c.type));}
  function canMoveComponent(node,comp,delta){
    if(!node||!comp||CORE_COMPONENT_TYPES.includes(comp.type))return false;
    const list=movableComponents(node),i=list.indexOf(comp),j=i+delta;
    return i>=0&&j>=0&&j<list.length;
  }
  function moveComponent(node,comp,delta){
    if(!canMoveComponent(node,comp,delta))return;
    const list=movableComponents(node),i=list.indexOf(comp),j=i+delta;
    pushHistory(`Move ${COMPONENT_LABELS[comp.type]||comp.type} ${delta<0?'up':'down'}`);
    [list[i],list[j]]=[list[j],list[i]];
    node.components=[...node.components.filter(c=>c&&CORE_COMPONENT_TYPES.includes(c.type)),...list];
    normalizeNode(node);
    try{markEditorVisualsDirty?.();}catch{}
    state.ui.renderOrderCache=null;state.ui.renderOrderSceneId='';
    renderComponentPanel();drawWorkplace();
    status(`${COMPONENT_LABELS[comp.type]||comp.type} moved ${delta<0?'up (drawn earlier, below the components after it)':'down (drawn later, above the components before it)'}`);
  }

  function componentCard(title, content, removable, removeFn, foldKey = title, copyTarget = null) {
    const card = document.createElement('section'); card.className='component-card';
    card.dataset.componentCard = 'true'; card.dataset.componentKey = foldKey; card.classList.toggle('component-selected', state.ui.selectedComponentKey===foldKey);
    const header = document.createElement('div'); header.className='component-card-header';
    const strong = document.createElement('strong'); strong.textContent=title;
    const actions=document.createElement('div'); actions.className='comp-actions';
    const fold=document.createElement('button'); fold.title='Collapse';
    const body=document.createElement('div'); body.className='component-body';
    const collapsed=!!state.ui.componentCollapsed[foldKey];
    body.classList.toggle('hidden',collapsed); UIXIcons.set(fold,collapsed?'add':'minus');
    fold.addEventListener('click',()=>{state.ui.componentCollapsed[foldKey]=!state.ui.componentCollapsed[foldKey];body.classList.toggle('hidden',state.ui.componentCollapsed[foldKey]);UIXIcons.set(fold,state.ui.componentCollapsed[foldKey]?'add':'minus');}); actions.append(fold);
    if(copyTarget?.node&&copyTarget?.comp){
      const mk=(delta,key,title)=>{const b=document.createElement('button');b.type='button';b.className='move-component';b.title=title;UIXIcons.set(b,key);b.disabled=!canMoveComponent(copyTarget.node,copyTarget.comp,delta);b.addEventListener('click',e=>{e.stopPropagation();moveComponent(copyTarget.node,copyTarget.comp,delta);});return b;};
      if(!CORE_COMPONENT_TYPES.includes(copyTarget.comp.type))actions.append(mk(-1,'up','Move up (drawn earlier, below later components)'),mk(1,'down','Move down (drawn later, above earlier components)'));
    }
    if(removable){const del=document.createElement('button');del.className='delete-component';del.title='Delete component';UIXIcons.set(del,'close');del.addEventListener('click',()=>removeFn?.());actions.append(del);}
    header.append(strong,actions); card.append(header,body);
    if (content instanceof DocumentFragment) body.append(content); else if (Array.isArray(content)) content.forEach(x=>body.append(x)); else if (content) body.append(content);
    const selectThis=()=>{if(!copyTarget?.node||!copyTarget?.comp)return;state.ui.selectedComponentKey=foldKey;$$('.component-card.component-selected').forEach(el=>el.classList.remove('component-selected'));card.classList.add('component-selected');drawWorkplace();};
    const showComponentMenu=e=>{e.preventDefault();e.stopPropagation();selectThis();const sameName=copyTarget?.node?.name??'';const moveItems=(copyTarget?.node&&copyTarget?.comp&&!CORE_COMPONENT_TYPES.includes(copyTarget.comp.type))?[{label:'Move Up',icon:'up',disabled:!canMoveComponent(copyTarget.node,copyTarget.comp,-1),action:()=>moveComponent(copyTarget.node,copyTarget.comp,-1)},{label:'Move Down',icon:'down',disabled:!canMoveComponent(copyTarget.node,copyTarget.comp,1),action:()=>moveComponent(copyTarget.node,copyTarget.comp,1)}]:[];const items=[...moveItems,...(copyTarget?.node&&copyTarget?.comp?[{label:`Apply to all - ${sameName}`,icon:'check',action:()=>applyComponentToSameNamedNodes(copyTarget)}]:[]),{label:'Copy',icon:'copy',action:()=>copyComponent(copyTarget)},{label:'Paste',icon:'paste',disabled:!state.componentClipboard,action:()=>pasteComponent(copyTarget)}];if(removable)items.push({label:'Delete',icon:'delete',action:()=>removeFn?.()});items.push({label:'? Documentation',icon:'help',action:()=>openDocumentation(title)});showContextMenu(items,e.clientX??0,e.clientY??0);};
    card.addEventListener('contextmenu',showComponentMenu);
    card.addEventListener('pointerdown',e=>{if(e.button===2){e.stopPropagation();return;}if(e.target.closest('.component-card-header,.component-body'))selectThis();},{capture:true});
    header.addEventListener('contextmenu',showComponentMenu);
    header.addEventListener('click',e=>{if(e.target.closest('.comp-actions'))return;});
    setupLongPress(card,e=>showComponentMenu(e));
    setupLongPress(header,e=>showComponentMenu(e));
    return card;
  }

  function empty(text) { const el=document.createElement('div'); el.className='component-empty'; el.textContent=text; return el; }
  function readOnlyField(label,value){ return field(label,value,'readonly'); }
  function flushPendingValueEditors(){
    if(flushingValueEditors)return;
    flushingValueEditors=true;
    try{
      [...pendingValueEditors].forEach(commit=>{
        try{
          const input=commit?.__uixInput;
          if(input && !document.contains(input)){
            pendingValueEditors.delete(commit);
            return;
          }
          commit('flush');
        }catch(err){console.error(err);}
      });
    }
    finally{flushingValueEditors=false;}
  }
  function bindValueCommit(input,readValue,onChange,label='Edit',multiPath=null,commitOptions=null){
    let committing=false;
    let lastCommittedSignature;
    const signature=value=>{try{return JSON.stringify(value);}catch{return String(value);}};
    const safeRead=()=>{try{return readValue();}catch{return undefined;}};
    const multiCtx=activeMultiComponentContext||null;
    const shouldCommitBeforeMutation=typeof commitOptions?.shouldCommitBeforeMutation==='function'
      ?commitOptions.shouldCommitBeforeMutation
      :null;
    if(multiPath)input.__uixMultiPath=[...multiPath];
    const arm=()=>{pendingValueEditors.add(commit);};
    let liveEditing=false;
    let liveHistoryBefore=null;
    let liveLastSignature=lastCommittedSignature;
    const finalizeLiveHistory=()=>{
      if(!liveEditing)return false;
      const after=historySnapshot();
      const changed=liveHistoryBefore&&!sameHistoryState(liveHistoryBefore,after);
      if(changed)commitHistoryPendingSnapshot({before:liveHistoryBefore,action:`Edit ${label}`},after);
      liveEditing=false;
      liveHistoryBefore=null;
      liveLastSignature=signature(safeRead());
      if(changed){markEditorVisualsDirty();scheduleInspectorRefresh();}
      return changed;
    };
    const liveInput=()=>{
      if(committing)return false;
      const value=safeRead();
      const sig=signature(value);
      if(sig===liveLastSignature)return false;
      pendingValueEditors.delete(commit);
      if(!liveEditing){
        flushPendingHistory();
        liveHistoryBefore=historySnapshot();
        liveEditing=true;
      }
      const previousFlushing=flushingValueEditors;
      flushingValueEditors=true;
      liveValueMutationDepth++;
      try{
        onChange(value);
      }finally{
        liveValueMutationDepth=Math.max(0,liveValueMutationDepth-1);
        flushingValueEditors=previousFlushing;
      }
      liveLastSignature=sig;
      scheduleLiveWorkplaceRender();
      pendingValueEditors.delete(commit);
      return true;
    };
    const commit=(reason='event')=>{
      if(committing)return false;
      if(commitOptions?.live && liveEditing && (reason==='change'||reason==='focusout'||reason==='blur'||reason==='enter'||reason==='enter-capture'||reason==='outside')){
        return finalizeLiveHistory();
      }
      committing=true;
      const previousFlushing=flushingValueEditors;
      flushingValueEditors=true;
      try{
        const value=safeRead();
        const sig=signature(value);

        // A multi-node field (Name/Index/etc.) does NOT use the first selected
        // Node's displayed baseline as the dirty gate. The decision is made by
        // inspecting the real value of every selected Node BEFORE any mutation.
        if(shouldCommitBeforeMutation){
          let allowed=false;
          try{allowed=!!shouldCommitBeforeMutation(value);}catch{allowed=false;}
          if(!allowed){
            pendingValueEditors.delete(commit);
            return false;
          }
        }else if(!multiCtx&&sig===lastCommittedSignature){
          pendingValueEditors.delete(commit);
          return false;
        }
        pendingValueEditors.delete(commit);

        // Finalize any older transaction before this edit starts. The actual value
        // mutation is then recorded against the exact state immediately before it.
        flushPendingHistory();
        const before=historySnapshot();

        // Multi-selection edits are committed as a single assignment across the
        // complete selected set. The first selected Node is only the display/edit
        // baseline. It is NEVER used as the dirty/commit gate.
        const editPath=input.__uixMultiPath||multiCtx?.lastReadPath||null;
        if(multiCtx){
          // Evaluate the commit condition BEFORE the representative Node can be
          // mutated. Otherwise changing the first Node could erase the only
          // difference and incorrectly make the selection look uniform.
          const primaryNeedsApply=Array.isArray(editPath)&&editPath.length
            ?multiAnyValueDiffers(multiCtx,editPath,value)
            :false;
          multiCtx.pendingSetOps=[];multiCtx.lastSetPath=null;
          multiCtx.suppressHistory=true;
          multiCtx.suppressPropagation=true;
          try{onChange(value);}finally{multiCtx.suppressPropagation=false;}
          const ops=multiCtx.pendingSetOps.slice();
          if(!ops.length&&Array.isArray(editPath)&&editPath.length)ops.push({path:editPath.slice(),value});
          const uniqueOps=[];
          const seenOps=new Set();
          for(const op of ops){
            if(!Array.isArray(op?.path)||!op.path.length)continue;
            const key=JSON.stringify(op.path);
            if(seenOps.has(key))continue;
            seenOps.add(key);
            uniqueOps.push({path:op.path.slice(),value:clone(op.value)});
          }
          // Every MUE edit is an explicit write to the selected set. Do not use
          // the representative Node or a stale mixed-value cache as a gate.
          // The path itself is the identity of the edited property, so this also
          // remains fully generic for future/new components.
          for(const op of uniqueOps){
            multiPropagatedSet(multiCtx,op.path,op.value,true);
          }
          multiCtx.suppressPropagation=false;
          multiCtx.suppressHistory=false;
        }else{
          if(multiCtx)multiCtx.suppressHistory=true;
          try{onChange(value);}finally{if(multiCtx)multiCtx.suppressHistory=false;}
        }

        // Repaint immediately after any inspector mutation.
        state.ui.editorVisualCacheRevision=(Number(state.ui.editorVisualCacheRevision)||0)+1;
        scheduleLiveWorkplaceRender();
        const after=historySnapshot();
        if(state.history.pending){
          // A component-specific callback may have opened its own history transaction.
          // Let that transaction own the state instead of creating a duplicate entry.
          flushPendingHistory();
        }else if(!sameHistoryState(before,after)){
          commitHistoryPendingSnapshot({before,action:`Edit ${label}`},after);
        }

        // Refreshing or propagating may have replaced the control, so the baseline is
        // always taken from the live data after the mutation, not from stale DOM state.
        lastCommittedSignature=signature(safeRead());
        scheduleInspectorRefresh();
        return !sameHistoryState(before,after);
      }finally{
        flushingValueEditors=previousFlushing;
        committing=false;
      }
    };
    const setBaseline=value=>{lastCommittedSignature=signature(value);};
    lastCommittedSignature=signature(safeRead());
    // Only controls the user actually focused/edited become pending. Registering
    // every visible inspector field here causes unrelated multi-selection fields to
    // commit when the panel is refreshed or another selection is made.
    commit.__uixInput=input;
    input.__uixCommit=commit;
    input.__uixCommitLabel=label;
    input.__uixSetCommitBaseline=setBaseline;
    input.addEventListener('focus',arm);
    input.addEventListener('input',()=>{
      if(commitOptions?.live)liveInput();
      else arm();
    });
    input.addEventListener('change',()=>commit('change'));
    input.addEventListener('focusout',()=>commit('focusout'),true);
    input.addEventListener('blur',()=>commit('blur'));
    input.addEventListener('keydown',e=>{
      if(e.key==='Escape')return;
      if(e.key!=='Enter'||e.shiftKey)return;
      e.preventDefault();
      e.stopPropagation();
      commit('enter');
      requestAnimationFrame(()=>input.blur());
    });
    return commit;
  }
  if(!window.__UIXValueCommitGlobalHooks){
    window.__UIXValueCommitGlobalHooks=true;
    document.addEventListener('pointerdown',e=>{
      const active=document.activeElement;
      if(active&&typeof active.__uixCommit==='function'&&!active.contains(e.target)&&!active.closest('.modal-backdrop')&&!e.target.closest('.floating-select-menu,.select-wrap,.select-button,.context-menu')){
        try{active.__uixCommit('outside');}catch(err){console.error(err);}
      }
    },true);
    document.addEventListener('keydown',e=>{
      if(e.key!=='Enter'||e.shiftKey)return;
      const active=document.activeElement;
      if(active&&typeof active.__uixCommit==='function'){
        try{active.__uixCommit('enter-capture');}catch(err){console.error(err);}
      }
    },true);
  }
  function inspectorNormalizeName(value){
    let s=String(value??'').toLowerCase().replace(/[^a-z0-9]+/g,'');
    const aliases=[
      ['pos','position'],['rot','rotation'],['trans','transform'],['vel','velocity'],['acc','acceleration'],
      ['bg','background'],['fg','foreground'],['font','font'],['img','image'],['tex','texture'],['anim','animation'],
      ['idx','index'],['len','length'],['num','number'],['freq','frequency'],['damp','damping']
    ];
    for(const [a,b] of aliases){if(s.startsWith(a)&&s.length>a.length){s=b+s.slice(a.length);break;}}
    return s;
  }
  function inspectorLevenshtein(a,b){
    a=inspectorNormalizeName(a);b=inspectorNormalizeName(b);if(a===b)return 0;
    const prev=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
      let left=i,diag=prev[0];prev[0]=i;
      for(let j=1;j<=b.length;j++){
        const up=prev[j],cost=a[i-1]===b[j-1]?0:1;
        const next=Math.min(prev[j]+1,left+1,diag+cost);diag=up;prev[j]=next;left=next;
      }
    }
    return prev[b.length];
  }
  function inspectorNameSimilarity(query,candidate){
    const a=inspectorNormalizeName(query),b=inspectorNormalizeName(candidate);if(!a||!b)return 0;
    if(a===b)return 1;
    if(a.includes(b)||b.includes(a))return .86;
    const dist=inspectorLevenshtein(a,b),maxLen=Math.max(a.length,b.length);
    return maxLen?Math.max(0,1-dist/maxLen):0;
  }
  function inspectorPathGet(obj,path){
    let cur=obj;for(const key of path||[]){if(cur==null)return undefined;cur=cur[key];}return cur;
  }
  function inspectorPathSet(obj,path,value){
    if(!obj||!Array.isArray(path)||!path.length)return false;
    let cur=obj;
    for(let i=0;i<path.length-1;i++){if(cur==null)return false;cur=cur[path[i]];}
    if(cur==null)return false;cur[path[path.length-1]]=value;return true;
  }
  function inspectorCollectLeaves(value,path=[],parts=[],out=[]){
    if(value==null)return out;
    if(typeof value==='string'||typeof value==='number'||typeof value==='boolean'){out.push({path:path.slice(),label:parts.join(' '),value});return out;}
    if(Array.isArray(value)){
      value.forEach((next,index)=>inspectorCollectLeaves(next,[...path,index],[...parts,String(index+1)],out));
      return out;
    }
    if(typeof value!=='object')return out;
    for(const [key,next] of Object.entries(value)){
      if(key==='id'||key==='type'||key==='runtime'||key.startsWith('__'))continue;
      inspectorCollectLeaves(next,[...path,key],[...parts,String(key).replace(/([a-z])([A-Z])/g,'$1 $2')],out);
    }
    return out;
  }
  function labeledInput(label,value,onChange,type='text',commitOptions=null){
    const path=multiReadPathFromValue(value);const wrap=document.createElement('div');wrap.className='labeled-control';const l=document.createElement('div');l.className='property-label';l.textContent=label;const input=document.createElement('input');input.type=type;input.value=value??'';
    bindValueCommit(input,()=>type==='number'?Number(input.value):input.value,onChange,label,path,commitOptions|| (type==='text'?{live:true}:null));
    wrap.append(l,input);
    if(path)multiMarkerFor(input,wrap,path);return wrap;
  }

  function field(label,value,type='text',onChange=()=>{},options=[],getCurrentValue=null,commitOptions=null){
    const path=multiReadPathFromValue(value);
    const row=document.createElement('div');row.className='property-row';const l=document.createElement('span');l.className='property-label';l.textContent=label;const c=document.createElement('div');c.className='property-control';
    if(type==='readonly'){c.append(Object.assign(document.createElement('div'),{className:'readonly-value',textContent:value??''}));}
    else if(type==='textarea'){
      const i=document.createElement('textarea');i.value=value??'';
      bindValueCommit(i,()=>i.value,onChange,label,path,commitOptions||{live:true});
      c.append(i);
    }
    else if(type==='button'){const b=document.createElement('button');b.className='script-button';b.textContent=value;b.addEventListener('click',onChange);c.append(b);}
    else if(type==='custom-select') c.append(customSelect(value,options,onChange,activeMultiComponentContext,path,label,getCurrentValue));
    else {
      const i=document.createElement('input');i.type=type==='number'?'number':'text';i.value=value??'';
      bindValueCommit(i,()=>type==='number'?Number(i.value):i.value,onChange,label,path,commitOptions || (type==='text'?{live:true}:null));
      c.append(i);
    }
    row.append(l,c);
    if(path&&type!=='readonly'&&type!=='button')multiMarkerFor(c,row,path);
    return row;
  }
  function patternField(label,value,pattern,onChange,opts={}){
    const path=multiReadPathFromValue(value);
    const row=document.createElement('div');row.className='property-row';
    const l=document.createElement('span');l.className='property-label';l.textContent=label;
    const c=document.createElement('div');c.className='property-control';
    const i=document.createElement('input');i.type='text';i.value=value??'';i.pattern=pattern;i.placeholder=opts.placeholder||'';i.inputMode=opts.inputMode||'decimal';i.autocomplete='off';
    const apply=()=>{const raw=String(i.value||'').trim();if(!new RegExp(pattern).test(raw)){i.value=String(value??'');return;}onChange(raw);};
    i.addEventListener('change',apply);
    i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();apply();i.blur();}});
    i.addEventListener('input',()=>{i.value=i.value.replace(/[^0-9.:]/g,'');});
    c.append(i);row.append(l,c);return row;
  }

  function axisVectorField(label, value, onChange){
    const path=multiReadPathFromValue(value);
    const multiCtx=activeMultiComponentContext;
    const wrap=document.createElement('div');wrap.className='property-vector';
    const title=document.createElement('div'); title.className='property-label'; title.textContent=label; wrap.append(title);
    const axis=document.createElement('div'); axis.className='axis-stack';
    const inputs=[];
    [['X',0],['Y',1]].forEach(([name,index])=>{
      const row=document.createElement('div'); row.className='axis-row';
      const l=document.createElement('span'); l.className='axis-name'; l.textContent=name+':';
      const numericValue=Number(value?.[index]??0);
      const inputPath=Array.isArray(path)?[...path,index]:null;
      const input=document.createElement('input'); input.type='number'; input.step='any'; input.value=numericValue;
      inputs[index]=input;
      const applyAxisValue=(scalar)=>{
        const nextNumber=Number(scalar);
        const normalized=Number.isFinite(nextNumber)?nextNumber:0;
        if(multiCtx?.kind==='component'&&inputPath){
          value[index]=normalized;
          return;
        }
        const next=[Number(inputs[0]?.value??0),Number(inputs[1]?.value??0)];
        if(!Number.isFinite(next[index]))next[index]=normalized;
        else next[index]=normalized;
        onChange(next[0],next[1]);
      };
      bindValueCommit(input,()=>Number(input.value)||0,applyAxisValue,`${label} ${name}`,inputPath,{live:true});
      row.append(l,input);
      if(inputPath)multiMarkerFor(input,row,inputPath);
      axis.append(row);
    });
    wrap.append(axis); return wrap;
  }
  function pairField(label,value,onChange){
    value = Array.isArray(value) ? value : [0,0];
    const wrap=document.createElement('div');wrap.className='property-stack';const title=document.createElement('div');title.className='property-label';title.textContent=label;wrap.append(title);
    const axes=document.createElement('div');axes.className='axis-grid';
    ['X','Y'].forEach((axis,index)=>{const cell=document.createElement('div');cell.className='axis-cell';cell.innerHTML=`<span>${axis}</span>`;const i=document.createElement('input');i.type='number';i.value=Number(value[index]??0);cell.append(i);axes.append(cell);i.addEventListener('change',()=>{pushHistory();onChange(Number(axes.children[0].querySelector('input').value)||0,Number(axes.children[1].querySelector('input').value)||0);state.ui.editorVisualCacheRevision=(Number(state.ui.editorVisualCacheRevision)||0)+1;scheduleLiveWorkplaceRender();});});wrap.append(axes);return wrap;
  }
  function cornerRadiusFields(radius,onChange){
    const wrap=document.createElement('div');wrap.className='property-stack';const title=document.createElement('div');title.className='property-label';title.textContent='Corner Radius';wrap.append(title);const grid=document.createElement('div');grid.className='corner-stack';['TL','TR','BR','BL'].forEach((name,index)=>{const cell=document.createElement('div');cell.className='axis-cell';cell.innerHTML=`<span>${name}</span>`;const i=document.createElement('input');i.type='number';i.value=Number(radius[index]||0);i.addEventListener('change',()=>{pushHistory();radius[index]=Math.max(0,Number(i.value)||0);onChange([...radius]);state.ui.editorVisualCacheRevision=(Number(state.ui.editorVisualCacheRevision)||0)+1;scheduleLiveWorkplaceRender();});cell.append(i);grid.append(cell);});wrap.append(grid);return wrap;
  }
  function checkboxField(label,value,onChange){
    const multiCtx=activeMultiComponentContext||null;
    const path=multiReadPathFromValue(value);const row=document.createElement('div');row.className='property-row checkbox-row';
    const l=document.createElement('span');l.className='property-label';l.textContent=label;const c=document.createElement('div');c.className='property-control checkbox-control';
    const input=document.createElement('input');input.type='checkbox';input.checked=!!value;input.className='ui-checkbox';
    input.addEventListener('change',()=>{const componentScroll=$('#componentContent');const selectionTree=$('#selectionTree');const scriptLibrary=$('#scriptNodeLibrary');const scrolls=[[componentScroll,componentScroll?.scrollTop],[selectionTree,selectionTree?.scrollTop],[scriptLibrary,scriptLibrary?.scrollTop]];if(multiCtx){multiCtx.pendingSetOps=[];multiCtx.suppressHistory=true;multiCtx.suppressPropagation=true;try{onChange(input.checked);}finally{multiCtx.suppressPropagation=false;}const ops=multiCtx.pendingSetOps.slice();if(!ops.length&&path)ops.push({path:path.slice(),value:input.checked});for(const op of ops)multiPropagatedSet(multiCtx,op.path,op.value);multiCtx.suppressHistory=false;}else{pushHistory();onChange(input.checked);}scheduleInspectorRefresh();requestAnimationFrame(()=>scrolls.forEach(([el,top])=>{if(el&&Number.isFinite(top))el.scrollTop=top;}));});
    c.append(input);row.append(l,c);if(path)multiMarkerFor(c,row,path);return row;
  }
  // ---------------- Color ----------------
  function rgbToHsv(rgba){const r=clamp(Number(rgba?.[0]??0),0,1),g=clamp(Number(rgba?.[1]??0),0,1),b=clamp(Number(rgba?.[2]??0),0,1),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;let h=0;if(d){if(max===r)h=((g-b)/d)%6;else if(max===g)h=(b-r)/d+2;else h=(r-g)/d+4;h=(h*60+360)%360;}return{h,s:max?d/max:0,v:max};}
  function openColorModal(value,onChange,label,options={}){try{const rgba=parseColor(value);state.color={rgba,onChange,label,live:!!options.live,hsv:rgbToHsv(rgba)};$('#colorTargetLabel').textContent=label||'RGBA';syncColorUI();renderColorSliders();drawColorWheel();showModal($('#colorModal'));}catch{status('Invalid color');}}
  function renderColorSliders(){
    const host=$('#colorSliders');if(!host)return;host.innerHTML='';
    const rows=[['R','rgba-r'],['G','rgba-g'],['B','rgba-b'],['V','value'],['A','rgba-a']];
    rows.forEach(([name,channel])=>{
      const row=document.createElement('div');row.className='color-slider-row';
      const lab=document.createElement('label');lab.textContent=name;
      const input=document.createElement('input');input.type='range';input.min='0';input.max='255';input.step='1';input.dataset.colorChannel=channel;
      const out=document.createElement('output');out.dataset.colorChannel=channel;
      row.append(lab,input,out);host.append(row);
      input.addEventListener('input',()=>{
        const n=clamp(Number(input.value)||0,0,255);
        state.color.hsv=state.color.hsv||rgbToHsv(state.color.rgba);
        if(channel==='value'){
          state.color.hsv.v=n/255;
          const rgb=hsvToRgb(state.color.hsv.h,state.color.hsv.s,state.color.hsv.v);
          state.color.rgba=[rgb[0],rgb[1],rgb[2],state.color.rgba[3]];
        }else if(channel==='rgba-a'){
          state.color.rgba[3]=n/255;
        }else{
          const idx=channel==='rgba-r'?0:channel==='rgba-g'?1:2;
          state.color.rgba[idx]=n/255;
          state.color.hsv=rgbToHsv(state.color.rgba);
        }
        syncColorUI();
      });
    });
    syncColorUI();
  }
  function syncColorUI(){
    if(!state.color)return;
    state.color.hsv=state.color.hsv||rgbToHsv(state.color.rgba);
    const hex=rgbaToHex(state.color.rgba);
    $('#colorTextInput').value=hex;$('#colorHexPreview').textContent=hex;$('#colorPreview').style.background=rgbaCss(state.color.rgba);
    $('#colorSliders')?.querySelectorAll('input[type=range]').forEach(input=>{
      const channel=input.dataset.colorChannel;let value=0;
      if(channel==='value')value=Math.round(clamp(state.color.hsv.v,0,1)*255);
      else if(channel==='rgba-r')value=Math.round(clamp(state.color.rgba[0],0,1)*255);
      else if(channel==='rgba-g')value=Math.round(clamp(state.color.rgba[1],0,1)*255);
      else if(channel==='rgba-b')value=Math.round(clamp(state.color.rgba[2],0,1)*255);
      else if(channel==='rgba-a')value=Math.round(clamp(state.color.rgba[3],0,1)*255);
      input.value=String(value);
    });
    $('#colorSliders')?.querySelectorAll('output').forEach(out=>{
      const channel=out.dataset.colorChannel;let value=0;
      if(channel==='value')value=Math.round(clamp(state.color.hsv.v,0,1)*255);
      else if(channel==='rgba-r')value=Math.round(clamp(state.color.rgba[0],0,1)*255);
      else if(channel==='rgba-g')value=Math.round(clamp(state.color.rgba[1],0,1)*255);
      else if(channel==='rgba-b')value=Math.round(clamp(state.color.rgba[2],0,1)*255);
      else if(channel==='rgba-a')value=Math.round(clamp(state.color.rgba[3],0,1)*255);
      out.textContent=String(value);
    });
    drawColorWheel();
    if(state.color?.live&&typeof state.color.onChange==='function'){try{state.color.onChange(rgbaToHex(state.color.rgba));}catch{}}
  }
  function drawColorWheel(){const c=$('#colorWheel'),ctx=c.getContext('2d'),cx=130,cy=130,r=112;ctx.clearRect(0,0,c.width,c.height);for(let i=0;i<360;i++){const a=(i-90)*Math.PI/180;ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,r,a,a+Math.PI/180);ctx.closePath();ctx.fillStyle=`hsl(${i},100%,50%)`;ctx.fill();}ctx.globalCompositeOperation='destination-in';ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();ctx.globalCompositeOperation='source-over';ctx.strokeStyle='#707070';ctx.strokeRect(18,18,224,224);const hsv=state.color?.hsv||rgbToHsv(state.color?.rgba);const a=(Number(hsv?.h||0)-90)*Math.PI/180,s=clamp(Number(hsv?.s||0),0,1),ix=cx+Math.cos(a)*r*s,iy=cy+Math.sin(a)*r*s;ctx.beginPath();ctx.arc(ix,iy,7,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#111';ctx.stroke();}
  function screenPickerCssRgba(value){
    const s=String(value||'').trim();
    if(!s||s==='transparent'||s==='none')return null;
    if(/^#[0-9a-f]{3,8}$/i.test(s)){
      let h=s.slice(1);
      if(h.length===3||h.length===4)h=h.split('').map(c=>c+c).join('');
      if(h.length===6)h+='ff';
      if(h.length!==8)return null;
      const n=parseInt(h,16);return[((n>>>24)&255)/255,((n>>>16)&255)/255,((n>>>8)&255)/255,(n&255)/255];
    }
    const m=s.match(/^rgba?\((.*)\)$/i);
    if(!m)return null;
    const parts=m[1].replace(/\s*\/\s*/,' ').trim().split(/[\s,]+/).filter(Boolean);
    if(parts.length<3)return null;
    const channel=v=>clamp(parseFloat(v)*(String(v).includes('%')?.01:1/255),0,1);
    const alpha=v=>v===undefined?1:clamp(parseFloat(v)*(String(v).includes('%')?.01:1),0,1);
    const out=[channel(parts[0]),channel(parts[1]),channel(parts[2]),alpha(parts[3])];
    return out.every(Number.isFinite)?out:null;
  }
  function screenPickerCanvasPixel(canvas,x,y){
    try{
      const rect=canvas.getBoundingClientRect();
      if(!rect.width||!rect.height)return null;
      const px=Math.floor((x-rect.left)*canvas.width/rect.width);
      const py=Math.floor((y-rect.top)*canvas.height/rect.height);
      if(px<0||py<0||px>=canvas.width||py>=canvas.height)return null;
      const d=canvas.getContext('2d',{willReadFrequently:true})?.getImageData(px,py,1,1).data;
      if(!d)return null;
      return[d[0]/255,d[1]/255,d[2]/255,d[3]/255];
    }catch{return null;}
  }
  function screenPickerImagePixel(img,x,y){
    try{
      if(!img.complete||!img.naturalWidth||!img.naturalHeight)return null;
      const rect=img.getBoundingClientRect();
      if(!rect.width||!rect.height)return null;
      const sx=Math.min(img.naturalWidth-1,Math.max(0,Math.floor((x-rect.left)*img.naturalWidth/rect.width)));
      const sy=Math.min(img.naturalHeight-1,Math.max(0,Math.floor((y-rect.top)*img.naturalHeight/rect.height)));
      const c=document.createElement('canvas');c.width=1;c.height=1;
      const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,sx,sy,1,1,0,0,1,1);
      const d=g.getImageData(0,0,1,1).data;return[d[0]/255,d[1]/255,d[2]/255,d[3]/255];
    }catch{return null;}
  }
  function screenPickerSplitCssList(value){
    const out=[];let part='',depth=0,quote='';
    for(const ch of String(value||'')){
      if(quote){part+=ch;if(ch===quote)quote='';continue;}
      if(ch==='"'||ch==="'"){quote=ch;part+=ch;continue;}
      if(ch==='(')depth++;else if(ch===')')depth=Math.max(0,depth-1);
      if(ch===','&&depth===0){out.push(part.trim());part='';}else part+=ch;
    }
    if(part.trim())out.push(part.trim());return out;
  }
  function screenPickerGradientColor(image,x,y,rect){
    const m=String(image||'').trim().match(/^(linear-gradient|repeating-linear-gradient|radial-gradient|repeating-radial-gradient)\((.*)\)$/i);
    if(!m||!rect.width||!rect.height)return null;
    const kind=m[1].toLowerCase(),args=screenPickerSplitCssList(m[2]);
    if(args.length<2)return null;
    let angle=180,firstStop=0,radial=false;
    if(kind.includes('radial')){
      radial=true;
      if(/^(circle|ellipse|closest-|farthest-|at\s)/i.test(args[0]))firstStop=1;
    }else if(/^(to\s|[-+]?\d*\.?\d+deg$|[-+]?\d*\.?\d+turn$|[-+]?\d*\.?\d+rad$)/i.test(args[0])){
      const direction=args[0].toLowerCase();firstStop=1;
      if(direction.startsWith('to ')){
        const right=direction.includes('right'),left=direction.includes('left'),top=direction.includes('top'),bottom=direction.includes('bottom');
        angle=right?(top?45:bottom?135:90):left?(top?315:bottom?225:270):(top?0:bottom?180:180);
      }else if(direction.endsWith('turn'))angle=parseFloat(direction)*360;
      else if(direction.endsWith('rad'))angle=parseFloat(direction)*180/Math.PI;
      else angle=parseFloat(direction);
    }
    const stops=[];
    for(const token of args.slice(firstStop)){
      let colorToken=token.trim(),pos=null;
      const pm=colorToken.match(/\s+(-?(?:\d*\.)?\d+%?)\s*$/);
      if(pm){pos=pm[1].endsWith('%')?parseFloat(pm[1])/100:parseFloat(pm[1]);colorToken=colorToken.slice(0,pm.index).trim();}
      const color=screenPickerCssRgba(colorToken);
      if(color)stops.push({color,pos});
    }
    if(stops.length<2)return null;
    if(stops[0].pos==null)stops[0].pos=0;
    if(stops[stops.length-1].pos==null)stops[stops.length-1].pos=1;
    for(let i=0;i<stops.length;){
      if(stops[i].pos!=null){i++;continue;}
      const from=i-1;let to=i;while(to<stops.length&&stops[to].pos==null)to++;
      if(from>=0&&to<stops.length){const step=(stops[to].pos-stops[from].pos)/(to-from);for(let j=i;j<to;j++)stops[j].pos=stops[from].pos+step*(j-from);}
      i=to+1;
    }
    let t;
    if(radial){
      const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
      t=Math.hypot((x-cx)/(rect.width/2),(y-cy)/(rect.height/2))/Math.SQRT2;
    }else{
      const a=((angle%360)+360)%360*Math.PI/180,dx=Math.sin(a),dy=-Math.cos(a),len=Math.abs(dx)*rect.width+Math.abs(dy)*rect.height;
      t=.5+(((x-(rect.left+rect.width/2))*dx+(y-(rect.top+rect.height/2))*dy)/Math.max(1,len));
    }
    if(kind.startsWith('repeating-')){const span=stops[stops.length-1].pos-stops[0].pos;if(span>0)t=((t-stops[0].pos)%span+span)%span+stops[0].pos;}
    t=clamp(t,stops[0].pos,stops[stops.length-1].pos);
    let a=stops[0],b=stops[stops.length-1];
    for(let i=0;i<stops.length-1;i++){if(t>=stops[i].pos&&t<=stops[i+1].pos){a=stops[i];b=stops[i+1];break;}}
    const f=b.pos===a.pos?0:clamp((t-a.pos)/(b.pos-a.pos),0,1);
    return a.color.map((v,i)=>v+(b.color[i]-v)*f);
  }
  function screenPickerTextAt(node,x,y){
    try{
      for(const child of Array.from(node.childNodes||[])){
        if(child.nodeType!==Node.TEXT_NODE||!String(child.nodeValue||'').trim())continue;
        const range=document.createRange();range.selectNodeContents(child);
        const hit=Array.from(range.getClientRects()).some(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom);
        range.detach?.();if(hit)return true;
      }
    }catch{}
    return false;
  }
  function screenPickerNodeLayers(node,x,y){
    const cs=getComputedStyle(node),layers=[],rect=node.getBoundingClientRect();
    const bg=screenPickerCssRgba(cs.backgroundColor);if(bg&&bg[3]>0)layers.push(bg);
    const images=screenPickerSplitCssList(cs.backgroundImage).filter(v=>v&&v!=='none');
    for(let i=images.length-1;i>=0;i--){const color=screenPickerGradientColor(images[i],x,y,rect);if(color&&color[3]>0)layers.push(color);}
    if(node instanceof HTMLCanvasElement){const pixel=screenPickerCanvasPixel(node,x,y);if(pixel&&pixel[3]>0)layers.push(pixel);}
    else if(node instanceof HTMLImageElement){const pixel=screenPickerImagePixel(node,x,y);if(pixel&&pixel[3]>0)layers.push(pixel);}
    else if(node instanceof HTMLVideoElement){
      try{if(node.readyState>=2&&node.videoWidth&&node.videoHeight){const sx=Math.min(node.videoWidth-1,Math.max(0,Math.floor((x-rect.left)*node.videoWidth/Math.max(1,rect.width))));const sy=Math.min(node.videoHeight-1,Math.max(0,Math.floor((y-rect.top)*node.videoHeight/Math.max(1,rect.height))));const c=document.createElement('canvas');c.width=c.height=1;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(node,sx,sy,1,1,0,0,1,1);const d=g.getImageData(0,0,1,1).data;layers.push([d[0]/255,d[1]/255,d[2]/255,d[3]/255]);}}catch{}
    }
    const bw=[parseFloat(cs.borderTopWidth)||0,parseFloat(cs.borderRightWidth)||0,parseFloat(cs.borderBottomWidth)||0,parseFloat(cs.borderLeftWidth)||0];
    const nearTop=y>=rect.top&&y<=rect.top+bw[0],nearRight=x<=rect.right&&x>=rect.right-bw[1],nearBottom=y<=rect.bottom&&y>=rect.bottom-bw[2],nearLeft=x>=rect.left&&x<=rect.left+bw[3];
    if(nearTop){const c=screenPickerCssRgba(cs.borderTopColor);if(c&&c[3]>0)layers.push(c);}
    else if(nearRight){const c=screenPickerCssRgba(cs.borderRightColor);if(c&&c[3]>0)layers.push(c);}
    else if(nearBottom){const c=screenPickerCssRgba(cs.borderBottomColor);if(c&&c[3]>0)layers.push(c);}
    else if(nearLeft){const c=screenPickerCssRgba(cs.borderLeftColor);if(c&&c[3]>0)layers.push(c);}
    if(node.namespaceURI==='http://www.w3.org/2000/svg'){
      const fill=String(cs.fill||'');if(fill&&fill!=='none'){const c=screenPickerCssRgba(fill);if(c&&c[3]>0){c[3]*=clamp(parseFloat(cs.fillOpacity)||1,0,1);layers.push(c);}}
      const stroke=String(cs.stroke||'');if(stroke&&stroke!=='none'){const c=screenPickerCssRgba(stroke);if(c&&c[3]>0){c[3]*=clamp(parseFloat(cs.strokeOpacity)||1,0,1);layers.push(c);}}
    }
    if(screenPickerTextAt(node,x,y)){const c=screenPickerCssRgba(cs.color);if(c&&c[3]>0)layers.push(c);}
    if((node instanceof HTMLInputElement||node instanceof HTMLTextAreaElement)&&String(node.value||'').length){
      const text=screenPickerCssRgba(cs.color);if(text&&text[3]>0){
        const left=rect.left+(parseFloat(cs.paddingLeft)||4),top=rect.top+(rect.height-parseFloat(cs.fontSize||'14'))/2;
        if(x>=left&&x<=Math.min(rect.right,left+rect.width*.75)&&y>=top-2&&y<=top+(parseFloat(cs.fontSize)||14)+2)layers.push(text);
      }
    }
    const opacity=Number.parseFloat(cs.opacity);
    return {node,layers,opacity:Number.isFinite(opacity)?clamp(opacity,0,1):1};
  }
  function screenPickerOver(dst,src){
    const sa=clamp(Number(src?.[3]??0),0,1),da=clamp(Number(dst?.[3]??0),0,1),oa=sa+da*(1-sa);
    if(oa<=0)return[0,0,0,0];
    return[(src[0]*sa+dst[0]*da*(1-sa))/oa,(src[1]*sa+dst[1]*da*(1-sa))/oa,(src[2]*sa+dst[2]*da*(1-sa))/oa,oa];
  }
  function screenPickerCompositeEntries(entries,start=0,end=entries.length,ignoreOpacityNode=null){
    let out=[0,0,0,0],i=start;
    while(i<end){
      const entry=entries[i],node=entry.node;
      if(node!==ignoreOpacityNode&&entry.opacity<.999){
        let j=i+1;while(j<end&&node.contains(entries[j].node))j++;
        const group=screenPickerCompositeEntries(entries,i,j,node);group[3]*=entry.opacity;
        out=screenPickerOver(out,group);i=j;continue;
      }
      for(const layer of entry.layers)out=screenPickerOver(out,layer);
      i++;
    }
    return out;
  }
  function screenPickerSampleAt(x,y){
    let stack=[];
    try{stack=document.elementsFromPoint(x,y)||[];}catch{}
    stack=stack.filter(node=>node instanceof Element&&!node.closest('.uix-screen-picker')&&node.id!=='colorModal'&&!node.closest('#colorModal'));
    if(!stack.length)return null;
    const entries=[];
    for(const node of stack.slice().reverse()){
      if(node===document.documentElement)continue;
      if(node.hidden||getComputedStyle(node).display==='none'||getComputedStyle(node).visibility==='hidden')continue;
      entries.push(screenPickerNodeLayers(node,x,y));
    }
    let rgba=screenPickerCompositeEntries(entries);
    if(rgba[3]<1)rgba=screenPickerOver([1,1,1,1],rgba);
    if(!rgba||rgba[3]<=0)return null;
    return rgbaToHex([rgba[0],rgba[1],rgba[2],1]);
  }
  function startInternalScreenPicker(){
    if(!state.color||document.querySelector('.uix-screen-picker'))return;
    const colorModal=$('#colorModal'),restoreColorModal=!!colorModal&&!colorModal.hidden;
    const savedStack=modalStack.slice(),savedFocus=document.activeElement;
    if(restoreColorModal){
      colorModal.hidden=true;
      modalStack=modalStack.filter(id=>id!==colorModal.id);
      modalStack.forEach((id,index)=>{const m=$('#'+id);if(m)m.style.zIndex=String(200011+index);});
      refreshModalBackdrop();syncModalLayerState();
    }
    const root=document.createElement('div');root.className='uix-screen-picker';
    root.innerHTML='<div class="uix-screen-picker-crosshair" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></div><div class="uix-screen-picker-readout"><span data-screen-picker-swatch></span><strong data-screen-picker-hex>#FFFFFFFF</strong><small>Node2D only · tap a visible color · Cancel to stop</small></div><button type="button" class="uix-screen-picker-cancel">Cancel</button>';
    document.body.append(root);
    const cross=root.querySelector('.uix-screen-picker-crosshair'),readout=root.querySelector('[data-screen-picker-hex]'),swatch=root.querySelector('[data-screen-picker-swatch]'),cancel=root.querySelector('.uix-screen-picker-cancel');
    let lastHex=null,active=true,pointerId=null;
    const restore=()=>{
      if(!restoreColorModal||!colorModal)return;
      colorModal.hidden=false;colorModal.classList.add('modal-stack-active');
      modalStack=savedStack.slice();
      modalStack.forEach((id,index)=>{const m=$('#'+id);if(m){m.hidden=false;m.style.zIndex=String(200011+index);m.classList.add('modal-stack-active');}});
      refreshModalBackdrop();syncModalLayerState();
      if(savedFocus instanceof HTMLElement&&savedFocus.isConnected){try{savedFocus.focus({preventScroll:true});}catch{}}
    };
    const clean=()=>{if(!active)return;active=false;document.removeEventListener('pointerdown',onDown,true);document.removeEventListener('pointermove',onMove,true);document.removeEventListener('pointerup',onUp,true);document.removeEventListener('pointercancel',onCancel,true);document.removeEventListener('keydown',onKey,true);root.remove();restore();};
    const setPreview=(x,y)=>{if(!active)return;cross.style.left=`${x}px`;cross.style.top=`${y}px`;const hex=screenPickerSampleAt(x,y);if(!hex)return;lastHex=hex;readout.textContent=hex.toUpperCase();swatch.style.background=hex;cross.querySelector('b').style.background=hex;};
    const commit=()=>{if(lastHex&&state.color){try{const alpha=Number(state.color.rgba?.[3]??1);const a=Math.round(clamp(alpha,0,1)*255).toString(16).padStart(2,'0');const rgba=parseColor(lastHex.slice(0,7)+a);state.color.rgba=rgba;state.color.hsv=rgbToHsv(rgba);}catch{}}clean();if(state.color)syncColorUI();};
    const onDown=e=>{if(!active)return;if(e.target===cancel||cancel.contains(e.target))return;pointerId=e.pointerId;setPreview(e.clientX,e.clientY);e.preventDefault();e.stopPropagation();};
    const onMove=e=>{if(!active)return;setPreview(e.clientX,e.clientY);if(e.pointerId===pointerId){e.preventDefault();e.stopPropagation();}};
    const onUp=e=>{if(!active||e.pointerId!==pointerId)return;e.preventDefault();e.stopPropagation();pointerId=null;setPreview(e.clientX,e.clientY);commit();};
    const onCancel=e=>{if(pointerId===e.pointerId)pointerId=null;setPreview(e.clientX,e.clientY);};
    const onKey=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();clean();}};
    cancel.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();clean();});
    document.addEventListener('pointerdown',onDown,true);document.addEventListener('pointermove',onMove,true);document.addEventListener('pointerup',onUp,true);document.addEventListener('pointercancel',onCancel,true);document.addEventListener('keydown',onKey,true);
    root.querySelector('.uix-screen-picker-readout').setAttribute('aria-live','polite');
    status('Screen color picker active. The Color window is temporarily hidden.');
  }
  function pickScreenColor(){if(state.color)startInternalScreenPicker();}
  function pickWheel(e){const wheel=$('#colorWheel');if(!wheel)return;const rect=wheel.getBoundingClientRect(),sx=260/Math.max(1,rect.width),sy=260/Math.max(1,rect.height),x=(e.clientX-rect.left)*sx-130,y=(e.clientY-rect.top)*sy-130,dist=Math.hypot(x,y);if(dist>112)return;const h=(Math.atan2(y,x)*180/Math.PI+360+90)%360,s=clamp(dist/112,0,1),v=clamp(Number(state.color.hsv?.v??1),0,1),rgb=hsvToRgb(h,s,v);state.color.hsv={h,s,v};state.color.rgba=[rgb[0],rgb[1],rgb[2],state.color.rgba[3]];syncColorUI();}
  function hsvToRgb(h,s,v){const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;let r=0,g=0,b=0;if(h<60)[r,g,b]=[c,x,0];else if(h<120)[r,g,b]=[x,c,0];else if(h<180)[r,g,b]=[0,c,x];else if(h<240)[r,g,b]=[0,x,c];else if(h<300)[r,g,b]=[x,0,c];else[r,g,b]=[c,0,x];return[r+m,g+m,b+m];}
  function applyColor(){try{const rgba=parseColor($('#colorTextInput').value);state.color.onChange(rgbaToHex(rgba));state.color.live=false;state.runtime&& (state.runtime._colorInputLiveDispatch=false);closeModal($('#colorModal'));renderComponentPanel();drawWorkplace();}catch{status('Invalid color value');}}
  function parseColor(v){let s=String(v||'').trim();if(/^#/.test(s)){let h=s.slice(1);if(h.length===3)h=h.split('').map(c=>c+c).join('');if(h.length===6)h+='ff';if(h.length!==8)throw Error();const n=parseInt(h,16);return[((n>>>24)&255)/255,((n>>>16)&255)/255,((n>>>8)&255)/255,(n&255)/255];}const m=s.match(/^rgba?\(([^)]+)\)$/i);if(m){const p=m[1].split(',').map(Number);return[(p[0]||0)/255,(p[1]||0)/255,(p[2]||0)/255,p[3]===undefined?1:(p[3]>1?p[3]/255:p[3])];}throw Error();}
  function rgbaToHex(a){return '#'+a.map(v=>Math.round(clamp(v,0,1)*255).toString(16).padStart(2,'0')).join('').toUpperCase();}
  function rgbaCss(a){return `rgba(${Math.round(a[0]*255)},${Math.round(a[1]*255)},${Math.round(a[2]*255)},${a[3]})`;}
  function parseColorSafeRgb(v){try{const a=parseColor(v);return [a[0],a[1],a[2]];}catch{return [1,1,1];}}
  function colorCss(v,fallback){
    const key=String(v??'')+'|'+String(fallback??'');
    if(colorCssCache.has(key))return colorCssCache.get(key);
    let out;try{out=rgbaCss(parseColor(v));}catch{out=fallback;}
    colorCssCache.set(key,out);
    if(colorCssCache.size>1024){const first=colorCssCache.keys().next().value;colorCssCache.delete(first);}
    return out;
  }

  function colorField(label,value,onChange){
    const multiCtx=activeMultiComponentContext||null;
    const path=multiReadPathFromValue(value);const row=document.createElement('div');row.className='property-row';const l=document.createElement('span');l.className='property-label';l.textContent=label;const c=document.createElement('div');c.className='property-control';const b=document.createElement('button');b.type='button';b.className='color-button';const sw=document.createElement('span');sw.className='color-swatch';sw.style.background=colorCss(value,'transparent');let displayValue='transparent';try{displayValue=rgbaToHex(parseColor(value));}catch{}const t=document.createElement('span');t.className='color-value';t.textContent=displayValue;b.append(sw,t);b.addEventListener('click',()=>openColorModal(value,v=>{if(multiCtx){multiCtx.pendingSetOps=[];multiCtx.suppressHistory=true;multiCtx.suppressPropagation=true;try{onChange(v);}finally{multiCtx.suppressPropagation=false;}const ops=multiCtx.pendingSetOps.slice();if(!ops.length&&path)ops.push({path:path.slice(),value:v});for(const op of ops)multiPropagatedSet(multiCtx,op.path,op.value);multiCtx.suppressHistory=false;}else{pushHistory(`Edit ${label}`);onChange(v);}scheduleInspectorRefresh();},label));c.append(b);row.append(l,c);if(path)multiMarkerFor(c,row,path);return row;
  }
  function assetField(label,src,type,onSelect){
    const multiCtx=activeMultiComponentContext||null;
    const path=multiReadPathFromValue(src);const row=document.createElement('div');row.className='property-row';const l=document.createElement('span');l.className='property-label';l.textContent=label;const c=document.createElement('div');c.className='property-control';const b=document.createElement('button');b.className='asset-select-button';const found=(state.assets[type]||[]).find(a=>a.value===src);b.textContent=found?.name||`Select ${type}`;b.addEventListener('click',()=>openAssetSelector(type,v=>{if(multiCtx){multiCtx.pendingSetOps=[];multiCtx.suppressHistory=true;multiCtx.suppressPropagation=true;try{onSelect(v);}finally{multiCtx.suppressPropagation=false;}const ops=multiCtx.pendingSetOps.slice();if(!ops.length&&path)ops.push({path:path.slice(),value:v?.value??v});for(const op of ops)multiPropagatedSet(multiCtx,op.path,op.value);multiCtx.suppressHistory=false;}else{pushHistory(`Edit ${label}`);onSelect(v);}scheduleInspectorRefresh();}));c.append(b);row.append(l,c);if(path)multiMarkerFor(c,row,path);return row;
  }
  let activeSelectMenu=null;
  let activeNativeSelect=null;
  function positionFloatingElement(el, anchor, preferred='below'){
    el.style.visibility='hidden';el.hidden=false;el.style.position='fixed';el.style.left='0px';el.style.top='0px';
    const ar=anchor.getBoundingClientRect(), mr=el.getBoundingClientRect(), pad=6;
    let left=ar.left, top=preferred==='above'?ar.top-mr.height-2:ar.bottom+2;
    if(left+mr.width>window.innerWidth-pad) left=window.innerWidth-mr.width-pad;
    if(left<pad) left=pad;
    if(top+mr.height>window.innerHeight-pad) top=ar.top-mr.height-2;
    if(top<pad) top=Math.min(window.innerHeight-mr.height-pad,ar.bottom+2);
    el.style.left=`${Math.round(left)}px`;el.style.top=`${Math.round(top)}px`;el.style.visibility='visible';
  }
  function customSelect(value,options,onChange,multiCtx=null,multiPath=null,label='Edit',getCurrentValue=null){
    const wrap=document.createElement('div');wrap.className='select-wrap';
    const readCurrent=()=>{try{const v=typeof getCurrentValue==='function'?getCurrentValue():value;return v===undefined||v===null?'':v;}catch{return value===undefined||value===null?'':value;}};
    const isFontSelect=/font\s*(family)?/i.test(String(label||''));
    const b=document.createElement('button');b.className='select-button';b.type='button';b.innerHTML=`<span>${esc(readCurrent())}</span><span><i class="ui-svg" data-icon="chevdown"></i></span>`;
    if(isFontSelect)b.firstElementChild.style.fontFamily=fontFamilyCss(readCurrent());
    const menu=document.createElement('div');menu.className='select-menu floating-select-menu';menu.hidden=true;menu.style.zIndex='2147483646';menu.style.pointerEvents='auto';
    const updateCurrent=()=>{
      const current=readCurrent();
      wrap.dataset.currentValue=String(current??'');
      if(b.firstElementChild){b.firstElementChild.textContent=String(current);if(isFontSelect)b.firstElementChild.style.fontFamily=fontFamilyCss(current);}
      [...menu.children].forEach(item=>{item.classList.toggle('active',String(item.dataset.value??item.textContent)===String(current));if(isFontSelect)item.style.fontFamily=fontFamilyCss(item.dataset.value??item.textContent);});
      return current;
    };
    options.forEach(option=>{const item=document.createElement('button');item.type='button';item.textContent=option;item.dataset.value=String(option);item.className=String(option)===String(readCurrent())?'active':'';if(isFontSelect)item.style.fontFamily=fontFamilyCss(option);item.addEventListener('pointerdown',e=>e.stopPropagation());item.addEventListener('click',e=>{e.stopPropagation();if(multiCtx){multiCtx.pendingSetOps=[];multiCtx.suppressHistory=true;multiCtx.suppressPropagation=true;try{onChange(option);}finally{multiCtx.suppressPropagation=false;}const ops=multiCtx.pendingSetOps.slice();if(!ops.length&&Array.isArray(multiPath)&&multiPath.length)ops.push({path:multiPath.slice(),value:option});for(const op of ops)multiPropagatedSet(multiCtx,op.path,op.value);multiCtx.suppressHistory=false;}else{pushHistory(`Edit ${label}`);onChange(option);}updateCurrent();closeMenus();scheduleInspectorRefresh();});menu.append(item);});
    b.addEventListener('click',e=>{e.stopPropagation();if(activeSelectMenu===menu){closeMenus();return;}closeMenus();updateCurrent();document.body.append(menu);activeSelectMenu=menu;positionFloatingElement(menu,b);updateCurrent();});
    wrap.__uixSelectSync=updateCurrent;
    wrap.__uixSelectGetCurrent=readCurrent;
    wrap.append(b);return wrap;
  }
  function openNativeSelect(select){
    if(!select||select.disabled)return;
    if(activeNativeSelect?.select===select){closeMenus();return;}
    closeMenus();
    const menu=document.createElement('div');menu.className='select-menu floating-select-menu native-select-menu';menu.hidden=true;menu.style.zIndex='2147483647';menu.style.pointerEvents='auto';
    menu.style.zIndex='2147483647';
    menu.style.pointerEvents='auto';
    [...select.options].forEach(option=>{
      const item=document.createElement('button');item.type='button';item.textContent=option.textContent;
      item.disabled=!!option.disabled; if(option.selected)item.classList.add('active');
      item.addEventListener('pointerdown',e=>e.stopPropagation());
      item.addEventListener('click',e=>{
        e.stopPropagation(); if(option.disabled)return;
        select.value=option.value;
        [...select.options].forEach(o=>o.selected=o===option);
        select.dispatchEvent(new Event('change',{bubbles:true}));
        closeMenus();
      });
      menu.append(item);
    });
    document.body.append(menu);activeNativeSelect={select,menu};
    select.setAttribute('aria-expanded','true');
    requestAnimationFrame(()=>positionFloatingElement(menu,select));
  }

  function sceneVariableList(scene=currentScene()){
    const key=scene?.id||'__none__';
    if(!scene)return state.sceneVariablesByScene[key] ||= [];
    if(!Array.isArray(scene.variables))scene.variables=Array.isArray(state.sceneVariablesByScene[key])?state.sceneVariablesByScene[key]:[];
    state.sceneVariablesByScene[key]=scene.variables;
    return scene.variables;
  }
  const VARIABLE_DATA_TYPES=['String','Bool','Int','List','Color'];
  function variableList(scope){
    if(scope==='Local') return (state.localVarsByNode[state.script.nodeId] ||= []);
    if(scope==='Scene') return sceneVariableList();
    if(scope==='Server') return state.serverVariables ||= [];
    return state.globalVariables ||= [];
  }
  function sanitizeVariableName(name){
    let value=String(name??'').replace(/[^A-Za-z0-9_$]/g,'');
    value=value.replace(/^[0-9]+/,'');
    return value;
  }
  function applyVariableNameInputRules(input){
    if(!input)return;
    input.autocomplete='off';
    input.spellcheck=false;
    input.setAttribute('pattern','[A-Za-z_$][A-Za-z0-9_$]*');
    input.setAttribute('inputmode','text');
    input.addEventListener('beforeinput',e=>{
      if(e.inputType==='insertText' && e.data && /[^A-Za-z0-9_$]/.test(e.data)){
        e.preventDefault();
        return;
      }
      if(e.inputType==='insertText' && e.data && input.selectionStart===0 && /^[0-9]+$/.test(e.data)){
        e.preventDefault();
      }
      if(e.inputType==='insertFromPaste')e.preventDefault();
    });
    input.addEventListener('input',()=>{
      const oldValue=String(input.value??'');
      const cleaned=sanitizeVariableName(oldValue);
      if(oldValue===cleaned)return;
      const pos=Math.min(input.selectionStart??cleaned.length,cleaned.length);
      input.value=cleaned;
      try{input.setSelectionRange(pos,pos);}catch{}
    });
  }
  function variableExists(scope,name,ignore=null){
    const wanted=sanitizeVariableName(name).toLowerCase();if(!wanted)return false;
    return variableList(scope).some(v=>v!==ignore&&sanitizeVariableName(v?.name).toLowerCase()===wanted);
  }
  function nextVariableName(scope,base){
    const raw=sanitizeVariableName(base)||'Variable';
    let name=raw,i=2;while(variableExists(scope,name))name=`${raw}${i++}`;return name;
  }
  function enforceVariableUniqueness(){
    const fixList=list=>{
      if(!Array.isArray(list))return [];
      const seen=new Set();
      for(const v of list){
        let base=sanitizeVariableName(v?.name)||'Variable';
        let name=base,i=2,key=name.toLowerCase();
        while(seen.has(key)){name=`${base}${i++}`;key=name.toLowerCase();}
        v.name=name;seen.add(key);
      }
      return list;
    };
    fixList(state.globalVariables);
    fixList(state.serverVariables);
    Object.values(state.sceneVariablesByScene||{}).forEach(fixList);
    Object.values(state.localVarsByNode||{}).forEach(fixList);
  }
  function normalizeVariableColor(value){try{return rgbaToHex(parseColor(value));}catch{return '#FFFFFFFF';}}
  function makeVariable(name,dataType,value,access='Scene',debug=false){return {id:`var-${Date.now()}-${state.nextVariableId++}`,name,dataType,value,access,debug:!!debug};}
  function addVariable(scopeOrGlobal){
    const scope=typeof scopeOrGlobal==='boolean'?(scopeOrGlobal?'Global':'Local'):scopeOrGlobal;
    const name=nextVariableName(scope,scope==='Local'?'localVariable':'NewVariable');
    pushHistory(`Add ${scope} Variable`);
    variableList(scope).push(makeVariable(name,'String','',scope, true));
    scope==='Local'?renderLocalVariables():(state.script.nodeId?renderScriptScopeVariables():renderComponentPanel());
    scheduleInspectorRefresh(true);
  }
  function renderVariableSection(host, title, scope, collapsedKey){
    const vars=variableList(scope);
    const section=document.createElement('section');section.className='variable-section';
    const head=document.createElement('button');head.className='library-group-header';head.type='button';
    const body=document.createElement('div');body.className='variable-section-body';
    const collapsed=!!state.ui[collapsedKey];body.classList.toggle('hidden',collapsed);
    head.innerHTML=`<span>${UIXIcons.get(collapsed?'add':'minus','ui-svg')}</span>${esc(title)}`;
    head.addEventListener('click',e=>{e.stopPropagation();state.ui[collapsedKey]=!state.ui[collapsedKey];const c=!!state.ui[collapsedKey];body.classList.toggle('hidden',c);UIXIcons.set(head.firstElementChild,c?'add':'minus');});
    if(!vars.length)body.append(empty(`No ${title.toLowerCase()} yet.`));
    vars.forEach(variable=>body.append(variableEditor(variable,scope)));
    const footer=document.createElement('div');footer.className='variable-footer';const add=document.createElement('button');add.className='add-component-button';add.innerHTML='<span><i class="ui-svg" data-icon="add"></i></span>Add Variable';add.addEventListener('click',e=>{e.stopPropagation();addVariable(scope);});footer.append(add);body.append(footer);
    section.append(head,body);host.append(section);
  }
  function renderVariables(host, scope='Global') {
    host.innerHTML='';
    const labels={Global:'Global Variables',Server:'Server Variables',Scene:'Scene Variables'};
    const keys={Global:'globalVariablesCollapsed',Server:'serverVariablesCollapsed',Scene:'sceneVariablesCollapsed'};
    const normalized=['Global','Server','Scene'].includes(scope)?scope:'Global';
    renderVariableSection(host,labels[normalized],normalized,keys[normalized]);
  }
  function flashValidationError(el){
    if(!el)return;
    el.classList.remove('uix-validation-error-flash');
    void el.offsetWidth;
    el.classList.add('uix-validation-error-flash');
    clearTimeout(el.__uixValidationTimer);
    el.__uixValidationTimer=setTimeout(()=>el.classList.remove('uix-validation-error-flash'),700);
  }
  function variableExpressionPrefix(scope){
    if(scope==='Global')return 'ctx.global';
    if(scope==='Server')return 'ctx.server';
    if(scope==='Scene')return 'ctx.sceneVariables';
    return null;
  }
  function rewriteVariableReferences(oldScope,newScope,oldName,newName){
    const oldPrefix=variableExpressionPrefix(oldScope),newPrefix=variableExpressionPrefix(newScope);
    if(!oldPrefix||!newPrefix||!oldName||!newName)return 0;
    const oldPath=`${oldPrefix}.${oldName}`;
    const newPath=`${newPrefix}.${newName}`;
    const escaped=oldPath.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const re=new RegExp(`(^|[^A-Za-z0-9_$])${escaped}(?![A-Za-z0-9_$])`,'g');
    let changed=0;
    Object.values(state.script.nodesByNode||{}).forEach(list=>{
      (Array.isArray(list)?list:[]).forEach(sn=>{
        if(!sn?.expressions||typeof sn.expressions!=='object')return;
        Object.keys(sn.expressions).forEach(path=>{
          const source=sn.expressions[path];
          if(typeof source!=='string'||!source.includes(oldPath))return;
          const next=source.replace(re,`$1${newPath}`);
          if(next!==source){sn.expressions[path]=next;changed++;}
        });
      });
    });
    return changed;
  }
  function confirmVariableScopeMove(v,fromScope,toScope){
    if(!v||fromScope===toScope)return;
    const name=String(v.name||'Variable');
    askConfirm(
      'Change Variable Scope',
      `Move “${name}” from ${fromScope} Variables to ${toScope} Variables? Expression references such as ${variableExpressionPrefix(fromScope)}.${name} will be changed automatically to ${variableExpressionPrefix(toScope)}.${name}. Review your ScriptNodes and update any code or logic that still depends on the old scope.`,
      ()=>moveVariableScope(v,fromScope,toScope),
      'Move Variable'
    );
  }
  function moveVariableScope(v,fromScope,toScope){
    if(!v||fromScope===toScope)return;
    const fromList=variableList(fromScope);
    const toList=variableList(toScope);
    if(!fromList.includes(v))return;
    const existing=toList.find(x=>x!==v&&sanitizeVariableName(x?.name).toLowerCase()===sanitizeVariableName(v?.name).toLowerCase());
    if(existing){
      status(`A ${toScope.toLowerCase()} variable named \"${v.name}\" already exists`);
      return;
    }
    pushHistory(`Set ${v.name} as ${toScope} Var`);
    const oldName=String(v.name||'Variable');
    const index=fromList.indexOf(v);
    if(index>=0)fromList.splice(index,1);
    v.access=toScope;
    toList.push(v);
    rewriteVariableReferences(fromScope,toScope,oldName,oldName);
    enforceVariableUniqueness();
    renderScriptLibrary();
    renderComponentPanel();
    if(state.script.nodeId)renderScriptCanvas();
    scheduleInspectorRefresh(true);
    status(`${v.name} moved to ${toScope} Variables`);
  }
  function parseListValue(value){
    if(Array.isArray(value)) return clone(value);
    if(value===null||value===undefined) return [];
    const source=String(value).trim();
    if(!source) throw new SyntaxError('A List value must be an array. Use [0, 0] for example.');
    let parsed;
    try{parsed=JSON.parse(source);}
    catch{
      const startsAsArray=source.startsWith('[');
      throw new SyntaxError(startsAsArray
        ? 'Invalid List JSON. Use double quotes around strings and valid JSON syntax.'
        : 'A List value must be wrapped in square brackets, for example [0, 0].');
    }
    if(!Array.isArray(parsed)) throw new SyntaxError('A List value must be an array wrapped in [ ]. Objects are allowed inside the array, for example [{}].');
    return parsed;
  }
  function parseListValueOrEmpty(value){
    try{return parseListValue(value);}
    catch{return [];}
  }
  function formatListValue(value){
    if(!Array.isArray(value)) return String(value??'');
    return JSON.stringify(value);
  }
  function listEditorText(value){return formatListValue(value);}
  function variableEditor(v,scope){
    const card=document.createElement('div');card.className='variable-block';
    const head=document.createElement('div');head.className='variable-head';
    const title=document.createElement('strong');title.textContent=v.name||'Variable';
    const actions=document.createElement('div');actions.className='variable-head-actions';
    const toggle=document.createElement('button');toggle.className='mini-action variable-toggle';toggle.type='button';
    const del=document.createElement('button');del.className='mini-action danger';del.type='button';UIXIcons.set(del,'close');del.title='Delete Variable';
    const key=v.id||`${scope}:${v.name||'Variable'}`;const collapsed=!!state.ui.variableCollapsed[key];
    const body=document.createElement('div');body.className='variable-body';body.classList.toggle('hidden',collapsed);UIXIcons.set(toggle,collapsed?'add':'minus');toggle.title=collapsed?'Expand':'Collapse';
    toggle.addEventListener('click',e=>{e.stopPropagation();state.ui.variableCollapsed[key]=!state.ui.variableCollapsed[key];const c=!!state.ui.variableCollapsed[key];body.classList.toggle('hidden',c);UIXIcons.set(toggle,c?'add':'minus');toggle.title=c?'Expand':'Collapse';});
    del.addEventListener('click',e=>{e.stopPropagation();askConfirm('Delete Variable',`Delete “${v.name||'Variable'}”?`,()=>{const list=variableList(scope),i=list.indexOf(v);if(i>=0){pushHistory(`Delete ${v.name||'Variable'}`);list.splice(i,1);}delete state.ui.variableCollapsed[key];scope==='Local'?renderLocalVariables():(state.script.nodeId?renderScriptScopeVariables():renderComponentPanel());if(state.script.nodeId)renderScriptCanvas();scheduleInspectorRefresh();});});
    actions.append(toggle,del);head.append(title,actions);card.append(head);
    const nameRow=field('Name',v.name,'text',x=>{
      const input=nameRow.querySelector('input');
      const previous=String(v.name??'');
      const next=sanitizeVariableName(x);
      if(!next){flashValidationError(input);if(input)input.value=previous;return status('Variable names must start with a letter and contain only letters and numbers');}
      if(variableExists(scope,next,v)){flashValidationError(input);if(input)input.value=previous;return status('A variable with that name already exists in this scope');}
      v.name=next;
      if(scope==='Global'||scope==='Server'||scope==='Scene')rewriteVariableReferences(scope,scope,previous,next);
      title.textContent=next;
      input?.classList.remove('uix-validation-error-flash');
      renderScriptLibrary();if(state.script.nodeId)renderScriptCanvas();scheduleInspectorRefresh();
    },[],null,{live:false});
    applyVariableNameInputRules(nameRow.querySelector('input'));
    body.append(nameRow);
    body.append(field('Data Type',v.dataType,'custom-select',x=>{
      const next=String(x); if(!VARIABLE_DATA_TYPES.includes(next))return;
      const oldType=String(v.dataType||'String'), oldValue=v.value;
      if(next!==oldType){
        if(next==='String') v.value=Array.isArray(oldValue)?formatListValue(oldValue):String(oldValue??'');
        else if(next==='Int'){
          const source=Array.isArray(oldValue)?oldValue[0]:oldValue;
          const n=typeof source==='boolean'?(source?1:0):Number(source);
          v.value=Number.isFinite(n)?n:0;
        }else if(next==='Bool'){
          const source=Array.isArray(oldValue)?oldValue[0]:oldValue;
          if(typeof source==='boolean') v.value=source;
          else if(typeof source==='number') v.value=source!==0;
          else v.value=['true','1','yes','on'].includes(String(source??'').trim().toLowerCase());
        }else if(next==='List') v.value=parseListValueOrEmpty(oldValue);
        else if(next==='Color') v.value=normalizeVariableColor(oldValue);
      }
      v.dataType=next;
      if(scope==='Local') renderLocalVariables(); else if(state.script.nodeId) renderScriptScopeVariables(); else renderComponentPanel();
      if(state.script.nodeId) renderScriptCanvas();
      scheduleInspectorRefresh();
    },VARIABLE_DATA_TYPES,()=>String(v.dataType||'String')));
    if(v.dataType==='Color'){
      body.append(colorField('Value',normalizeVariableColor(v.value),value=>{
        v.value=normalizeVariableColor(value);
        if(scope==='Local')renderLocalVariables();else if(state.script.nodeId)renderScriptScopeVariables();else renderComponentPanel();
        if(state.script.nodeId)renderScriptCanvas();
      }));
    }else{
      const valueRow=document.createElement('div');valueRow.className='property-row';const label=document.createElement('span');label.className='property-label';label.textContent='Value';const c=document.createElement('div');c.className='property-control';
      if(v.dataType==='Bool') c.append(customSelect(v.value?'true':'false',['true','false'],x=>{v.value=x==='true';},null,null,'Variable Value',()=>v.value?'true':'false'));
      else {const input=document.createElement('input');input.type=v.dataType==='Int'?'number':'text';input.value=v.dataType==='List'?listEditorText(v.value):String(v.value??'');
        if(v.dataType==='List') input.placeholder='[0, 0] — use double quotes for strings';
        input.addEventListener('change',()=>{
          if(v.dataType==='List'){
            let parsed;
            try{parsed=parseListValue(input.value);}
            catch(err){flashValidationError(input);status(err?.message||'Invalid List value');input.value=listEditorText(v.value);return;}
            if(JSON.stringify(parsed)!==JSON.stringify(v.value)){pushHistory(`Edit ${v.name} Value`);v.value=parsed;scheduleInspectorRefresh(true);renderScriptLibrary();if(state.script.nodeId)renderScriptCanvas();}
            input.value=listEditorText(v.value);return;
          }
          pushHistory(`Edit ${v.name} Value`);v.value=v.dataType==='Int'?(Number(input.value)||0):input.value;scheduleInspectorRefresh();if(state.script.nodeId)renderScriptCanvas();
        });
        c.append(input);}
      valueRow.append(label,c);body.append(valueRow);
    }
    body.append(checkboxField('Debug',!!v.debug,x=>{v.debug=x;}));
    card.append(body);
    card.addEventListener('contextmenu',e=>{
      if(e.target.closest('input,textarea,button,.select-button'))return;
      e.preventDefault();
      e.stopPropagation();
      const items=[];
      if(scope==='Scene'){
        items.push({label:'Set as Global Var',icon:'tagfill',action:()=>confirmVariableScopeMove(v,'Scene','Global')});
        items.push({label:'Set as Server Var',icon:'tag',action:()=>confirmVariableScopeMove(v,'Scene','Server')});
      }else if(scope==='Global'){
        items.push({label:'Set as Scene Var',icon:'tag',action:()=>confirmVariableScopeMove(v,'Global','Scene')});
        items.push({label:'Set as Server Var',icon:'tag',action:()=>confirmVariableScopeMove(v,'Global','Server')});
      }else if(scope==='Server'){
        items.push({label:'Set as Global Var',icon:'tagfill',action:()=>confirmVariableScopeMove(v,'Server','Global')});
        items.push({label:'Set as Scene Var',icon:'tag',action:()=>confirmVariableScopeMove(v,'Server','Scene')});
      }
      items.push({label:'Delete',icon:'delete',action:()=>del.click()});
      showContextMenu(items,e.clientX,e.clientY);
    });
    return card;
  }

  function openAddComponent(){
    const selectedNodes=orderedMultiNodes();
    const node=selectedNodes[0]||selectedNode();
    if(!node)return status('Select a Node first');
    const grid=$('#componentGrid');if(!grid)return;grid.innerHTML='';
    const icons={text:'text',sprite:'sprite',animationsprite:'film',physics:'physics',collider:'rectangle',tag:'tag',joints:'link',subcamera:'camera',canvas:'layers',colorinput:'picker',input:'input',progressbar:'progress'};
    Object.keys(NodeSettings).filter(type=>!['node','script','transform'].includes(type)).forEach(type=>{
      const existsAll=selectedNodes.length>1?selectedNodes.every(n=>!!component(n,type)):!!component(node,type);
      const existsSome=selectedNodes.length>1?selectedNodes.some(n=>!!component(n,type)):existsAll;
      const b=document.createElement('button');b.className='component-option';b.disabled=existsAll;
      const icon=icons[type]||'tag';
      const small=selectedNodes.length>1?(existsAll?'Already added to all':(existsSome?`Add to missing Nodes (${selectedNodes.length})`:`Add to ${selectedNodes.length} Nodes`)):(existsAll?'Already added':'Add component');
      b.innerHTML=`<span class="option-icon">${UIXIcons.get(icon,'ui-svg')}</span><span><strong>${COMPONENT_LABELS[type]}</strong><small>${small}</small></span>`;
      if(existsAll)b.classList.add('disabled-option');
      b.addEventListener('click',()=>addComponent(type));grid.append(b);
    });
    showModal($('#componentModal'));
  }
  function addComponent(type){
    const nodes=orderedMultiNodes();
    if(nodes.length>1){
      const missing=nodes.filter(node=>!component(node,type));
      if(!missing.length)return status(`${COMPONENT_LABELS[type]} is already present on all selected Nodes`);
      pushHistory(`Add ${COMPONENT_LABELS[type]} to ${missing.length} Nodes`);
      missing.forEach(node=>{node.components=Array.isArray(node.components)?node.components:[];const created=createComponent(type);if(type==='subcamera')created.name=makeUniqueSubCameraName();node.components.push(created);normalizeNode(node);});
      closeModal();renderSelectionTree();renderComponentPanel();drawWorkplace();
      status(`${COMPONENT_LABELS[type]} added to ${missing.length} selected Node${missing.length===1?'':'s'}`);
      return;
    }
    const node=selectedNode();if(!node)return;
    if(component(node,type))return status(`${COMPONENT_LABELS[type]} is already added`);
    pushHistory();const created=createComponent(type);if(type==='subcamera')created.name=makeUniqueSubCameraName();node.components.push(created);normalizeNode(node);closeModal();renderComponentPanel();drawWorkplace();status(`${COMPONENT_LABELS[type]} added`);
  }

  function syncPanelWidths(){
    const pw=state.panelWidths||{};
    let selection=Number(pw.selection),component=Number(pw.component);
    if(!Number.isFinite(selection)||selection<=0)selection=285;
    if(!Number.isFinite(component)||component<=0)component=285;
    const max=clamp(Math.floor(innerWidth*.42),320,720);
    selection=clamp(selection,150,max);component=clamp(component,150,max);
    pw.selection=selection;pw.component=component;pw.dock=selection+component;pw.split=selection/(selection+component)*100;state.panelWidths=pw;
    return pw;
  }
  function applyPanelState(){
    const selection=$('#selectionPanel'),component=$('#componentPanel'),dock=$('#inspectorDock');
    if(!selection||!component||!dock)return;
    const pw=syncPanelWidths();
    const a=!!state.panels.selectionPanel,b=!!state.panels.componentPanel,sc=!!state.panels.selectionCollapsed,cc=!!state.panels.componentCollapsed;
    selection.hidden=!a;component.hidden=!b;dock.hidden=false;
    dock.classList.toggle('dock-empty',!a&&!b);
    dock.style.width='auto';
    document.documentElement.style.setProperty('--selection-panel-width',`${a?(sc?34:pw.selection):0}px`);
    document.documentElement.style.setProperty('--component-panel-width',`${b?(cc?34:pw.component):0}px`);
    selection.classList.toggle('editor-panel-collapsed',a&&sc);
    component.classList.toggle('editor-panel-collapsed',b&&cc);
    const sb=selection.querySelector('[data-action="collapse-selection"]'),cb=component.querySelector('[data-action="collapse-components"]');
    if(sb){UIXIcons.set(sb,sc?'next':'prev');sb.title=sc?'Expand':'Collapse';sb.setAttribute('aria-label',sb.title);}
    if(cb){UIXIcons.set(cb,cc?'prev':'next');cb.title=cc?'Expand':'Collapse';cb.setAttribute('aria-label',cb.title);}
    UIXIcons.set($('#selectionPanelIcon'),a?'checkon':'checkoff');UIXIcons.set($('#componentPanelIcon'),b?'checkon':'checkoff');
    updateTopbarModeRailPosition();
  }
  function positionPanelRestoreRail(){}
  function togglePanel(id){
    state.panels[id]=!state.panels[id];
    if(!state.panels[id]&&id==='selectionPanel')state.panels.selectionCollapsed=false;
    if(!state.panels[id]&&id==='componentPanel')state.panels.componentCollapsed=false;
    applyPanelState();resizeWorkplaceCanvas();drawWorkplace();
  }
  function toggleEditorPanelCollapse(side){
    if(side==='selection')state.panels.selectionCollapsed=!state.panels.selectionCollapsed;
    else state.panels.componentCollapsed=!state.panels.componentCollapsed;
    applyPanelState();resizeWorkplaceCanvas();drawWorkplace();
    requestAnimationFrame(()=>{resizeWorkplaceCanvas();drawWorkplace();});
  }
  function enablePanelResize(){
    const selection=$('#selectionPanel'),component=$('#componentPanel');
    let active=null;syncPanelWidths();
    const begin=(handle,side,e)=>{
      if(e.pointerType==='mouse'&&e.button!==0)return;
      e.preventDefault();e.stopPropagation();
      handle.setPointerCapture?.(e.pointerId);
      const pw=syncPanelWidths();
      active={side,startX:e.clientX,selection:pw.selection,component:pw.component,pointerId:e.pointerId};
      document.documentElement.classList.add('resizing-panels');
    };
    const move=e=>{
      if(!active||e.pointerId!==active.pointerId)return;
      e.preventDefault();
      const delta=e.clientX-active.startX;
      if(active.side==='selection')state.panelWidths.selection=clamp(active.selection+delta,150,720);
      if(active.side==='component')state.panelWidths.component=clamp(active.component-delta,150,720);
      syncPanelWidths();applyPanelState();
      requestAnimationFrame(()=>{resizeWorkplaceCanvas();drawWorkplace();});
    };
    const end=e=>{if(!active)return;if(e?.pointerId!=null&&e.pointerId!==active.pointerId)return;active=null;document.documentElement.classList.remove('resizing-panels');};
    const bind=(el,side)=>el?.addEventListener('pointerdown',e=>begin(el,side,e),{passive:false});
    bind(selection?.querySelector('[data-resize-split="selection"]'),'selection');
    bind(component?.querySelector('[data-resize-split="component"]'),'component');
    document.addEventListener('pointermove',move,{passive:false});
    document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
  }
  function modeLabel(m){return ({select:'Select',move:'Move',rotate:'Rotate',scale:'Scale',transform:'Transform'})[m]||'Select';}
  function setMode(m){m=(m==='all'?'transform':m);state.mode=m;window.UIXKeyBindsContext=window.UIXKeyBindsContext||{};window.UIXKeyBindsContext.mode=m;$$('.mode-button').forEach(b=>b.classList.toggle('active',b.dataset.mode===m));$('#activeModeLabel').textContent=modeLabel(m);drawWorkplace();status(`${modeLabel(m)} mode`);}
  let zoomLabelEl=null,panLabelEl=null;
  function updateZoomLabel(){
    zoomLabelEl ||= $('#zoomLabel');
    panLabelEl ||= $('#panLabel');
    const zoomText=`${Math.round(state.zoom*100)}%`,panText=`Pan ${Math.round(state.pan.x)}, ${Math.round(state.pan.y)}`;
    if(zoomLabelEl&&zoomLabelEl.textContent!==zoomText)zoomLabelEl.textContent=zoomText;
    if(panLabelEl&&panLabelEl.textContent!==panText)panLabelEl.textContent=panText;
  }

  // ---------------- Workplace Canvas ----------------
  const workspace = { panDrag: null, gizmoDrag: null, longPress: null, joystickDrag: null };

  let workplaceResizeObserver = null;
  let workplaceResizeScheduled = false;
  let workplaceDrawScheduled = false;
  let workplaceMetrics = null;
  let workplaceMetricsDirty = true;
  const editorCullRadiusCache = new WeakMap();

  function resizeWorkplaceCanvas(){
    const canvas=$('#workplaceCanvas');
    if(!canvas)return false;
    const host=canvas.parentElement;
    const rect=canvas.getBoundingClientRect();
    const width=Math.max(1,Math.floor(rect.width||host?.clientWidth||0));
    const height=Math.max(1,Math.floor(rect.height||host?.clientHeight||0));
    if(width<=1||height<=1){
      const fallbackW=Math.max(1,Math.floor(host?.clientWidth||window.innerWidth||1));
      const fallbackH=Math.max(1,Math.floor(host?.clientHeight||Math.max(1,window.innerHeight-(document.querySelector('.topbar')?.getBoundingClientRect?.().height||48))));
      if(fallbackW>1&&fallbackH>1){
        canvas.style.width='100%';
        canvas.style.height='100%';
      }
    }
    const finalRect=canvas.getBoundingClientRect();
    const cssW=Math.max(1,Math.floor(finalRect.width||host?.clientWidth||width));
    const cssH=Math.max(1,Math.floor(finalRect.height||host?.clientHeight||height));
    workplaceMetrics={left:finalRect.left,top:finalRect.top,width:cssW,height:cssH};
    workplaceMetricsDirty=false;
    const nextDpr=Math.max(1,Number(window.devicePixelRatio)||1);
    const pixelW=Math.max(1,Math.round(cssW*nextDpr));
    const pixelH=Math.max(1,Math.round(cssH*nextDpr));
    dpr=nextDpr;
    if(canvas.width!==pixelW)canvas.width=pixelW;
    if(canvas.height!==pixelH)canvas.height=pixelH;
    return cssW>1&&cssH>1;
  }

  function scheduleWorkplaceResize(){
    if(workplaceResizeScheduled)return;
    workplaceResizeScheduled=true;
    requestAnimationFrame(()=>{
      workplaceResizeScheduled=false;
      workplaceMetricsDirty=true;
      const visible=resizeWorkplaceCanvas();
      if(visible)drawWorkplace();
      updateGameScreenPreview();
    });
  }

  function installWorkplaceResizeObserver(){
    const host=$('#workplace');
    if(!host||workplaceResizeObserver)return;
    if(typeof ResizeObserver==='function'){
      workplaceResizeObserver=new ResizeObserver(()=>scheduleWorkplaceResize());
      workplaceResizeObserver.observe(host);
    }
    window.addEventListener('resize',scheduleWorkplaceResize,{passive:true});
    window.addEventListener('orientationchange',scheduleWorkplaceResize,{passive:true});
  }
  function requestWorkplaceDraw(){
    if(workplaceDrawScheduled)return;
    workplaceDrawScheduled=true;
    requestAnimationFrame(()=>{
      workplaceDrawScheduled=false;
      drawWorkplace();
    });
  }
  function getWorkplaceRect(){
    if(workplaceMetrics&&!workplaceMetricsDirty)return workplaceMetrics;
    const canvas=$('#workplaceCanvas');
    if(!canvas)return {left:0,top:0,width:1,height:1};
    const rect=canvas.getBoundingClientRect();
    workplaceMetrics={left:rect.left,top:rect.top,width:Math.max(1,Math.floor(rect.width)),height:Math.max(1,Math.floor(rect.height))};
    workplaceMetricsDirty=false;
    return workplaceMetrics;
  }
  function worldToScreen(x,y){const rect=getWorkplaceRect();return {x:rect.width/2+state.pan.x+x*state.zoom,y:rect.height/2+state.pan.y+y*state.zoom};}
  function screenToWorld(x,y){const rect=getWorkplaceRect();return {x:(x-rect.left-rect.width/2-state.pan.x)/state.zoom,y:(y-rect.top-rect.height/2-state.pan.y)/state.zoom};}
  function markEditorVisualsDirty(){
    state.ui.editorVisualCacheRevision=(Number(state.ui.editorVisualCacheRevision)||0)+1;
  }
  function getTextMetrics(node,comp,ctx){
    if(!comp||!ctx)return {w:24,h:40};
    const key=`${fontCatalogVersion}|${Number(comp.fontSize)||32}|${comp.fontFamily||'sans-serif'}|${String(comp.txt||'')}`;
    const cached=textMetricsCache.get(comp);if(cached?.key===key)return cached.value;
    const fontSize=Number(comp.fontSize)||32;ctx.save();ctx.font=`${fontSize}px ${comp.fontFamily||'sans-serif'}`;const lines=String(comp.txt||'').split('\n');const width=Math.max(24,...lines.map(line=>ctx.measureText(line||' ').width))+16;const height=Math.max(fontSize*1.25,lines.length*fontSize*1.25)+16;ctx.restore();
    const value={w:width,h:height};textMetricsCache.set(comp,{key,value});return value;
  }
  function getAnimationForNode(node){
    const anim=component(node,'animationsprite');
    if(!anim)return null;
    if(!Array.isArray(anim.animations)||!anim.animations.length)return null;
    const sprite=component(node,'sprite');
    const wanted=sprite?.sourceType==='Animation' ? sprite.animation : anim.activeAnimation;
    return anim.animations.find(a=>a.name===wanted) || anim.animations[0] || null;
  }
  function getAnimationFrame(anim,now=performance.now(),node=null){
    const frames=Array.isArray(anim?.sprites)?anim.sprites.filter(f=>f?.src):[];
    if(!frames.length)return null;
    const rt=state.runtime;
    const runtimeBody=rt?.running&&node?.id?rt.bodyById?.get?.(node.id):null;
    const runtimeState=runtimeBody?rt.animationStates?.[node.id]:null;
    if(runtimeState&&runtimeState.animation===anim.name){
      const index=Math.max(0,Math.min(frames.length-1,Math.floor(Number(runtimeState.frame)||0)))%frames.length;
      return {frame:frames[index],index,frames};
    }
    const fps=Math.max(1,Number(anim.fps)||8);
    const index=frames.length===1?0:Math.floor((now/1000)*fps)%frames.length;
    return {frame:frames[index],index,frames};
  }
  function nodeVisualSource(node,now=performance.now()){
    const sprite=component(node,'sprite');
    if(!sprite)return {src:'',pixelated:true,animated:false};
    const anim=sprite.sourceType==='Animation'?getAnimationForNode(node):null;
    if(sprite.sourceType==='Animation' && anim){
      const current=getAnimationFrame(anim,now);
      return {src:current?.frame?.src||'',pixelated:sprite.pixelated!==false,animated:!!current?.frames?.length};
    }
    if(sprite.src) return {src:sprite.src,pixelated:sprite.pixelated!==false,animated:false};
    return {src:'',pixelated:sprite.pixelated!==false,animated:false};
  }
  function spriteLocalGeometry(node,now=performance.now()){
    const sprite=component(node,'sprite'),visual=nodeVisualSource(node,now);
    if(!sprite||!visual.src)return null;
    const img=getAssetImage(visual.src);if(!img?.complete||!img.naturalWidth)return null;
    const base=constrainImageSize(img),p=Array.isArray(sprite.position)?sprite.position:[0,0],size=Array.isArray(sprite.size)?sprite.size:[0,0];
    let autoW=base.w,autoH=base.h;
    if(sprite.renderType==='Texture'){
      // Texture with no explicit Size: show a 3x3 grid of tiles instead of a single tile (which looks identical to Image).
      const t=spriteTextureTile(img,sprite);autoW=t.w*3;autoH=t.h*3;
    }
    return {x:Number(p[0])||0,y:Number(p[1])||0,w:Number(size[0])>0?Number(size[0]):autoW,h:Number(size[1])>0?Number(size[1]):autoH};
  }
  // Size of ONE repeated Texture tile: Texture Size if set, otherwise the image's normal (constrained) size.
  function spriteTextureTile(img,sprite){
    const ts=Array.isArray(sprite?.textureSize)?sprite.textureSize:[0,0],base=constrainImageSize(img)||{w:img.naturalWidth||1,h:img.naturalHeight||1};
    return {w:Math.max(1,Number(ts[0])>0?Number(ts[0]):base.w),h:Math.max(1,Number(ts[1])>0?Number(ts[1]):base.h)};
  }
  const skyBoxTintCache=new WeakMap();
  function skyBoxAssets(sky){
    if(!sky)return [];
    if(sky.source==='Animation')return (sky.animations||[]).filter(a=>(a?.frames||[]).length).map(a=>({name:a.name||'Animation',frames:a.frames,fps:Number(a.fps)||8}));
    return (sky.sprites||[]).filter(a=>a?.src).map(a=>({name:a.name||'Sprite',src:a.src}));
  }
  function skyBoxFrameSource(entry,sky,now){
    if(!entry)return '';
    if(sky?.source!=='Animation')return String(entry.src||'');
    const frames=entry.frames||[];if(!frames.length)return '';
    const index=Math.floor(Math.max(0,now)*(Math.max(1,Number(entry.fps)||8)/1000))%frames.length;
    return String(frames[index]?.src||frames[0]?.src||'');
  }
  function skyBoxCellHash(col,row,salt=0){
    // Coordinate-only integer hash: each tile always gets the same result at a
    // given position, even after camera movement or re-entering runtime.
    let x=(Math.trunc(Number(col)||0)|0),y=(Math.trunc(Number(row)||0)|0);
    let h=Math.imul(x^0x9e3779b9,0x85ebca6b);
    h^=Math.imul(y^0xc2b2ae35,0x27d4eb2d);
    h^=Math.imul((Number(salt)||0)^0x165667b1,0x9e3779b1);
    h=Math.imul(h^(h>>>16),0x7feb352d);
    h=Math.imul(h^(h>>>15),0x846ca68b);
    return (h^(h>>>16))>>>0;
  }
  function skyBoxPositiveMod(value,count){return ((value%count)+count)%count;}
  function skyBoxChooseIndex(count,sky,col=0,row=0,columns=64){
    if(!count)return -1;
    const mode=sky?.variation||'Singular';
    if(mode==='Random')return skyBoxCellHash(col,row,0x51ed270b)%count;
    if(mode==='AlternateX')return skyBoxPositiveMod(Math.trunc(col),count);
    if(mode==='AlternateY')return skyBoxPositiveMod(Math.trunc(row),count);
    if(mode==='AlternateBoth')return skyBoxPositiveMod(Math.trunc(col)+Math.trunc(row),count);
    if(mode==='Alternates')return skyBoxPositiveMod(Math.trunc(row)*Math.max(1,columns)+Math.trunc(col),count);
    return 0;
  }
  function skyBoxChooseEntry(entries,sky,col=0,row=0,columns=64){return entries[skyBoxChooseIndex(entries.length,sky,col,row,columns)]||null;}
  const skyBoxImageIds=new WeakMap();let skyBoxNextImageId=1;
  const skyBoxScreenTileCache=new WeakMap(),skyBoxWorldTileCache=new WeakMap(),skyBoxEditorPreviewCache=new WeakMap();
  function skyBoxImageId(image){if(!image||typeof image!=='object')return 0;let id=skyBoxImageIds.get(image);if(!id){id=skyBoxNextImageId++;skyBoxImageIds.set(image,id);}return id;}
  function skyBoxResolveEntries(entries,sky,now){
    return entries.map(entry=>{
      const source=skyBoxFrameSource(entry,sky,now),raw=source?getAssetImage(source):null;
      const ready=!!raw?.complete&&Number(raw.naturalWidth||raw.width)>0&&Number(raw.naturalHeight||raw.height)>0;
      const image=ready?skyBoxTintedImage(raw,sky):null;
      return {entry,source,raw:ready?raw:null,image,id:skyBoxImageId(image)};
    });
  }
  function skyBoxReadyEntry(resolved){return resolved.find(row=>row?.raw&&row?.image)||null;}
  function skyBoxResolvedImage(resolved,sky,col,row,columns=1024){
    const item=resolved[skyBoxChooseIndex(resolved.length,sky,col,row,columns)];
    return item?.image||skyBoxReadyEntry(resolved)?.image||null;
  }
  function skyBoxRenderSignature(sky,resolved,...extra){
    return [sky?.mode,sky?.source,sky?.renderMode,sky?.variation,sky?.scaleX,sky?.scaleY,sky?.repeatX,sky?.repeatY,sky?.modulate,sky?.strength,sky?.opacity,sky?.pixelated!==false,sky?.closedGap!==false,!!sky?.randomRotation,!!sky?.directionalMovement,sky?.scope,!!sky?.fixedCoordinates,!!sky?.orientationAware,sky?.directionDeg,sky?.speed,...extra,resolved.map(row=>row.id).join(',')].join('|');
  }
  function skyBoxCreateCanvas(width,height){
    const w=Math.max(1,Math.ceil(width)),h=Math.max(1,Math.ceil(height));
    try{if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h);}catch{}
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas;
  }
  function skyBoxTintedImage(img,sky){
    const strength=Math.max(0,Math.min(1,(Number(sky?.strength)||0)/100));
    if(!img||strength<=0)return img;
    let tint;try{tint=parseColor(sky.modulate||'#FFFFFFFF');}catch{tint=[1,1,1,1];}
    if(tint.every(v=>v===1))return img;
    const key=[...tint,strength].map(v=>Number(v).toFixed(4)).join(':');
    let map=skyBoxTintCache.get(img);if(!map){map=new Map();skyBoxTintCache.set(img,map);}if(map.has(key))return map.get(key);
    try{
      const iw=Math.max(1,Math.min(4096,img.naturalWidth||img.width||1)),ih=Math.max(1,Math.min(4096,img.naturalHeight||img.height||1));
      const scale=Math.min(1,4096/iw,4096/ih),w=Math.max(1,Math.round(iw*scale)),h=Math.max(1,Math.round(ih*scale));
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d',{willReadFrequently:true});if(!c)return img;
      c.drawImage(img,0,0,w,h);const data=c.getImageData(0,0,w,h),p=data.data;
      const fr=1-strength+tint[0]*strength,fg=1-strength+tint[1]*strength,fb=1-strength+tint[2]*strength,fa=1-strength+tint[3]*strength;
      for(let i=0;i<p.length;i+=4){p[i]=Math.round(p[i]*fr);p[i+1]=Math.round(p[i+1]*fg);p[i+2]=Math.round(p[i+2]*fb);p[i+3]=Math.round(p[i+3]*fa);}
      c.putImageData(data,0,0);map.set(key,canvas);while(map.size>8)map.delete(map.keys().next().value);return canvas;
    }catch{return img;}
  }
  function skyBoxOpacity(sky){return Math.max(0,Math.min(1,Number(sky?.opacity??100)/100));}
  function skyBoxSmoothing(ctx,sky){
    const pixelated=sky?.pixelated!==false;
    ctx.imageSmoothingEnabled=!pixelated;
    if(!pixelated&&'imageSmoothingQuality' in ctx)ctx.imageSmoothingQuality='high';
  }
  function skyBoxScale(sky,axis){return Math.max(.01,1+(Number(sky?.[axis])||0));}
  function skyBoxTileDimensions(sky,img,referenceW,referenceH){
    const iw=Math.max(1,img?.naturalWidth||img?.width||1),ih=Math.max(1,img?.naturalHeight||img?.height||1);
    const sx=skyBoxScale(sky,'scaleX'),sy=skyBoxScale(sky,'scaleY');
    if(sky.renderMode==='Repeat'){
      const rx=Math.max(0,Math.min(64,Math.floor(Number(sky.repeatX)||0))),ry=Math.max(0,Math.min(64,Math.floor(Number(sky.repeatY)||0)));
      return {w:Math.max(1,(rx?Math.max(1,referenceW/rx):iw)*sx),h:Math.max(1,(ry?Math.max(1,referenceH/ry):ih)*sy)};
    }
    const useScale=['Crop','Stretch'].includes(sky.renderMode);
    const w=iw*(useScale?sx:1),h=ih*(useScale?sy:1);
    return {w:Math.max(1,w),h:Math.max(1,h)};
  }
  function drawSkyBoxImageInCell(ctx,img,x,y,w,h,renderMode){
    const iw=Math.max(1,img?.naturalWidth||img?.width||1),ih=Math.max(1,img?.naturalHeight||img?.height||1);
    if(renderMode==='Crop'){
      const fit=Math.max(w/iw,h/ih),dw=iw*fit,dh=ih*fit;
      ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
    }else if(renderMode==='Contain'){
      const fit=Math.min(w/iw,h/ih),dw=iw*fit,dh=ih*fit;
      ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
    }else{
      ctx.drawImage(img,x,y,w,h);
    }
  }
  function skyBoxGapPadding(ctx,sky){
    if(sky?.closedGap===false)return 0;
    let scale=1,dpr=1;
    try{
      const t=ctx.getTransform?.();
      if(t)scale=Math.max(.01,Math.hypot(t.a,t.b));
      const canvas=ctx.canvas,rect=canvas?.getBoundingClientRect?.();
      const cssWidth=Number(rect?.width)||Number(canvas?.clientWidth)||0;
      if(cssWidth>0&&Number(canvas?.width)>0)dpr=Math.max(.5,Math.min(8,canvas.width/cssWidth));
    }catch{}
    // Keep at least ~2 CSS pixels of overlap, independent of devicePixelRatio.
    // The old calculation divided by the backing-store scale directly, so on a
    // high-DPI canvas it could shrink the overlap below half a CSS pixel.
    const logicalScale=Math.max(.01,scale/dpr);
    return 2/logicalScale;
  }
  function drawSkyBoxTileCell(ctx,img,x,y,w,h,sky,renderMode,turns=0,padIn){
    const pad=padIn===undefined?skyBoxGapPadding(ctx,sky):padIn,closed=sky?.closedGap!==false;
    ctx.save();
    if(!closed){ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();}
    if(turns){
      ctx.translate(x+w/2,y+h/2);ctx.rotate(turns*Math.PI/2);
      // Quarter-turns swap the pre-rotation bounds. Without this, a non-square
      // tile rotates into a narrower/taller rectangle and exposes seams while moving.
      const odd=(turns%2)===1;
      const drawW=(odd?h:w)+pad*2,drawH=(odd?w:h)+pad*2;
      drawSkyBoxImageInCell(ctx,img,-drawW/2,-drawH/2,drawW,drawH,renderMode);
    }else drawSkyBoxImageInCell(ctx,img,x-pad,y-pad,w+pad*2,h+pad*2,renderMode);
    ctx.restore();
  }
  function skyBoxMovingVector(sky,turns=0){
    const degrees=(Number(sky?.directionDeg)||0)+((sky?.scope==='Individual'&&sky?.orientationAware)?turns*90:0),r=degrees*Math.PI/180;
    // Node2D convention: 90 degrees means left; rotating a tile rotates its
    // movement heading by the same quarter-turn when Orientation Aware is on.
    return {x:-Math.sin(r),y:Math.cos(r)};
  }
  function skyBoxMovementEnabled(sky){return !!sky?.directionalMovement&&Math.abs(Number(sky?.speed)||0)>.0001;}
  function drawSkyBoxMovingScreenTiles(ctx,sky,width,height,now=performance.now(),tileMetrics=null){
    const entries=skyBoxAssets(sky);if(!entries.length)return;
    const resolved=tileMetrics?.resolved||skyBoxResolveEntries(entries,sky,now),first=skyBoxReadyEntry(resolved);if(!first)return;
    let {w:tileW,h:tileH}=tileMetrics?.tileW>0&&tileMetrics?.tileH>0?{w:Number(tileMetrics.tileW),h:Number(tileMetrics.tileH)}:skyBoxTileDimensions(sky,first.raw,width,height);
    tileW=Math.max(1,Math.min(width*2,tileW));tileH=Math.max(1,Math.min(height*2,tileH));
    let cols=Math.max(1,Math.ceil(width/tileW)+3),rows=Math.max(1,Math.ceil(height/tileH)+3);
    if(cols*rows>12000){const k=Math.sqrt(cols*rows/12000);tileW*=k;tileH*=k;cols=Math.ceil(width/tileW)+3;rows=Math.ceil(height/tileH)+3;}
    const opacity=skyBoxOpacity(sky);if(opacity<=0)return;
    const speed=Number(sky.speed)||0,travel=now/1000*speed,scope=sky.scope==='All'?'All':'Individual',drawMode=sky.renderMode==='Repeat'?'Stretch':sky.renderMode;
    ctx.save();ctx.globalAlpha*=opacity;ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();skyBoxSmoothing(ctx,sky);
    if(scope==='All'){
      const baseV=skyBoxMovingVector({...sky,scope:'All'},0),rawX=baseV.x*travel,rawY=baseV.y*travel;
      const shiftCol=Math.floor(rawX/tileW),shiftRow=Math.floor(rawY/tileH),phaseX=rawX-shiftCol*tileW,phaseY=rawY-shiftRow*tileH;
      const firstCol=-1,lastCol=Math.ceil(width/tileW)+1,firstRow=-1,lastRow=Math.ceil(height/tileH)+1;const tilePad=skyBoxGapPadding(ctx,sky);
      for(let row=firstRow;row<=lastRow;row++)for(let col=firstCol;col<=lastCol;col++){
        const sourceCol=col-shiftCol,sourceRow=row-shiftRow,img=skyBoxResolvedImage(resolved,sky,sourceCol,sourceRow,1024)||first.image;
        const turns=sky.randomRotation?skyBoxCellHash(sourceCol,sourceRow,0xa511e9b3)%4:0;
        drawSkyBoxTileCell(ctx,img,col*tileW+phaseX-tileW,row*tileH+phaseY-tileH,tileW,tileH,sky,sky.renderMode==='Repeat'?'Stretch':sky.renderMode,turns,tilePad);
      }
    }else if(sky.fixedCoordinates===true){
      // Keep each tile's cell anchored. Scroll its chosen sprite inside that cell,
      // repeating the same image at the cell edges like a panel with a scrolling texture.
      const seamPad=skyBoxGapPadding(ctx,sky);
      for(let row=-1;row<rows;row++)for(let col=-1;col<cols;col++){
        const img=skyBoxResolvedImage(resolved,sky,col,row,1024)||first.image;
        const turns=sky.randomRotation?skyBoxCellHash(col,row,0xa511e9b3)%4:0,v=skyBoxMovingVector(sky,turns);
        const x=col*tileW,y=row*tileH,shiftX=(((v.x*travel)%tileW+tileW)%tileW),shiftY=(((v.y*travel)%tileH+tileH)%tileH);
        ctx.save();ctx.beginPath();
        // Each cell remains anchored, while its texture loops internally. Expand the
        // cell clip slightly when Closed Gap is on so fractional transform sampling
        // cannot expose a one-pixel line between neighboring cells.
        ctx.rect(x-seamPad,y-seamPad,tileW+seamPad*2,tileH+seamPad*2);ctx.clip();
        for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++)drawSkyBoxTileCell(ctx,img,x+shiftX+ox*tileW,y+shiftY+oy*tileH,tileW,tileH,sky,drawMode,turns,seamPad);
        ctx.restore();
      }
    }else{
      const wrapW=width+tileW,wrapH=height+tileH,tilePad=skyBoxGapPadding(ctx,sky);
      for(let row=-1;row<rows;row++)for(let col=-1;col<cols;col++){
        const img=skyBoxResolvedImage(resolved,sky,col,row,1024)||first.image;
        const turns=sky.randomRotation?skyBoxCellHash(col,row,0xa511e9b3)%4:0,v=skyBoxMovingVector(sky,turns),x=((col*tileW+v.x*travel+tileW)%wrapW+wrapW)%wrapW-tileW,y=((row*tileH+v.y*travel+tileH)%wrapH+wrapH)%wrapH-tileH;
        drawSkyBoxTileCell(ctx,img,x,y,tileW,tileH,sky,drawMode,turns,tilePad);
      }
    }
    ctx.restore();
  }
  function drawSceneSkyBox(ctx,sky,width,height,now=performance.now()){
    if(!ctx||!sky||sky.enabled===false||width<=0||height<=0)return;
    normalizeSkyBoxForRender(sky);
    const entries=skyBoxAssets(sky);if(!entries.length)return;
    const opacity=skyBoxOpacity(sky);if(opacity<=0)return;
    if(skyBoxMovementEnabled(sky)){drawSceneSkyBoxScreenTiles(ctx,sky,width,height,now);return;}
    // Repeat is still a Fixed/screen-attached background, but uses the cached tile renderer.
    if(sky.renderMode==='Repeat'){drawSceneSkyBoxScreenTiles(ctx,sky,width,height,now);return;}
    const resolved=skyBoxResolveEntries(entries,sky,now),first=skyBoxReadyEntry(resolved);if(!first)return;
    const img=skyBoxResolvedImage(resolved,sky,0,0,1024)||first.image;
    const iw=Math.max(1,img.naturalWidth||img.width||1),ih=Math.max(1,img.naturalHeight||img.height||1);
    ctx.save();ctx.globalAlpha*=opacity;ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();skyBoxSmoothing(ctx,sky);
    let dw=width,dh=height;
    if(sky.renderMode==='Contain'){const fit=Math.min(width/iw,height/ih);dw=iw*fit;dh=ih*fit;}
    else if(sky.renderMode==='Crop'){const fit=Math.max(width/iw,height/ih);dw=iw*fit*skyBoxScale(sky,'scaleX');dh=ih*fit*skyBoxScale(sky,'scaleY');}
    else {dw=width*skyBoxScale(sky,'scaleX');dh=height*skyBoxScale(sky,'scaleY');}
    ctx.drawImage(img,(width-dw)/2,(height-dh)/2,dw,dh);ctx.restore();
  }
  function drawSceneSkyBoxScreenTiles(ctx,sky,width,height,now=performance.now(),tileMetrics=null){
    if(!ctx||!sky||sky.enabled===false||width<=0||height<=0)return;
    normalizeSkyBoxForRender(sky);
    const entries=skyBoxAssets(sky);if(!entries.length)return;
    const opacity=skyBoxOpacity(sky);if(opacity<=0)return;
    if(skyBoxMovementEnabled(sky)){drawSkyBoxMovingScreenTiles(ctx,sky,width,height,now,tileMetrics);return;}
    const resolved=tileMetrics?.resolved||skyBoxResolveEntries(entries,sky,now),first=skyBoxReadyEntry(resolved);if(!first)return;
    let {w:tileW,h:tileH}=tileMetrics?.tileW>0&&tileMetrics?.tileH>0?{w:Number(tileMetrics.tileW),h:Number(tileMetrics.tileH)}:skyBoxTileDimensions(sky,first.raw,width,height);
    let cols=Math.max(1,Math.ceil(width/tileW)+1),rows=Math.max(1,Math.ceil(height/tileH)+1);
    const cellCount=cols*rows;if(cellCount>16384){const factor=Math.sqrt(cellCount/16384);tileW*=factor;tileH*=factor;cols=Math.max(1,Math.ceil(width/tileW)+1);rows=Math.max(1,Math.ceil(height/tileH)+1);}
    const signature=skyBoxRenderSignature(sky,resolved,width,height,tileW,tileH,tileMetrics?.signature||'screen-default');
    let cache=skyBoxScreenTileCache.get(sky);
    if(!cache||cache.signature!==signature){
      const canvas=skyBoxCreateCanvas(width,height),c=canvas.getContext('2d');if(!c)return;
      c.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);c.clearRect(0,0,width,height);c.beginPath();c.rect(0,0,width,height);c.clip();skyBoxSmoothing(c,sky);const buildPad=skyBoxGapPadding(c,sky);
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
        const img=skyBoxResolvedImage(resolved,sky,col,row,1024)||first.image,turns=sky.randomRotation?skyBoxCellHash(col,row,0xa511e9b3)%4:0;
        drawSkyBoxTileCell(c,img,col*tileW,row*tileH,tileW,tileH,sky,sky.renderMode==='Repeat'?'Stretch':sky.renderMode,turns,buildPad);
      }
      cache={signature,canvas};skyBoxScreenTileCache.set(sky,cache);
    }
    ctx.save();ctx.globalAlpha*=opacity;skyBoxSmoothing(ctx,sky);ctx.drawImage(cache.canvas,0,0,width,height);ctx.restore();
  }
  function skyBoxEditorScreenMetrics(width,height){
    const type=normalizeScreenType(state.game?.screenType),base=cameraViewBaseSize(state.camera),view=cameraVisibleViewForDisplay(state.camera,type,width,height);
    let scaleX,scaleY;
    if(type==='Windowboxing'){scaleX=scaleY=Math.min(width/base.w,height/base.h);}
    else if(type==='Stretch'){scaleX=width/base.w;scaleY=height/base.h;}
    else if(type==='Crop'){scaleX=scaleY=Math.max(width/base.w,height/base.h);}
    else{scaleX=scaleY=Math.min(width/Math.max(1,view.w),height/Math.max(1,view.h));}
    return {type,base,view,scaleX,scaleY};
  }
  function skyBoxEditorOutputSize(){
    const display=editorRuntimeViewportSize();
    // Runtime CSS keeps the Windowboxing canvas at 16:9 and centers it inside
    // the available viewport. Render the editor preview at those same output
    // dimensions first; otherwise Crop/Contain/Repeat are evaluated against a
    // tall phone viewport while Play is drawing into a landscape canvas.
    if(normalizeScreenType(state.game?.screenType)==='Windowboxing'){
      const aspect=16/9;
      return {width:Math.max(1,Math.round(Math.min(display.width,display.height*aspect))),height:Math.max(1,Math.round(Math.min(display.height,display.width/aspect)))};
    }
    return display;
  }
  function skyBoxEditorPreviewCanvas(sky,now=performance.now()){
    if(!sky||typeof sky!=='object')return null;
    const display=skyBoxEditorOutputSize(),width=Math.max(1,Math.round(display.width)),height=Math.max(1,Math.round(display.height)),metrics=skyBoxEditorScreenMetrics(width,height);
    const resolved=skyBoxResolveEntries(skyBoxAssets(sky),sky,now);
    const signature=skyBoxRenderSignature(sky,resolved,width,height,metrics.type,metrics.view.w,metrics.view.h,metrics.scaleX,metrics.scaleY,'editor-runtime-screen');
    const old=skyBoxEditorPreviewCache.get(sky);if(!skyBoxMovementEnabled(sky)&&old?.signature===signature)return old.canvas;
    const canvas=skyBoxCreateCanvas(width,height),ctx=canvas.getContext('2d');if(!ctx)return null;
    ctx.clearRect(0,0,width,height);ctx.imageSmoothingEnabled=sky.pixelated===false;if(!sky.pixelated&&'imageSmoothingQuality' in ctx)ctx.imageSmoothingQuality='high';
    if(sky.mode==='Tiled Screen'){
      const first=skyBoxReadyEntry(resolved),ref=cameraReferenceWorldSize(state.camera),dims=first?skyBoxTileDimensions(sky,first.raw,ref.w,ref.h):null;
      const tileMetrics=dims?{tileW:dims.w*metrics.scaleX,tileH:dims.h*metrics.scaleY,resolved,signature:`editor-runtime:${metrics.type}:${width}:${height}:${metrics.scaleX}:${metrics.scaleY}`}:{resolved};
      drawSceneSkyBoxScreenTiles(ctx,sky,width,height,now,tileMetrics);
    }else drawSceneSkyBox(ctx,sky,width,height,now);
    if(!skyBoxMovementEnabled(sky))skyBoxEditorPreviewCache.set(sky,{signature,canvas});
    return canvas;
  }
  function drawEditorScreenSkyBoxPreview(ctx,sky,camera,now=performance.now()){
    if(!ctx||!camera||!sky||sky.enabled===false)return;
    const canvas=skyBoxEditorPreviewCanvas(sky,now);if(!canvas)return;
    // In Play the fixed/screen background fills the whole output canvas, but
    // the world camera frame may only occupy part of it (Windowboxing). Crop
    // exactly the pixel rectangle covered by the runtime camera mapping before
    // placing that view inside the editor camera outline. Stretch, Crop and
    // Smart Camera map to the full output, so their source rectangle naturally
    // remains the whole canvas.
    const metrics=skyBoxEditorScreenMetrics(canvas.width,canvas.height);
    const visibleW=Math.max(1,Math.min(canvas.width,metrics.view.w*metrics.scaleX));
    const visibleH=Math.max(1,Math.min(canvas.height,metrics.view.h*metrics.scaleY));
    const sourceX=Math.max(0,(canvas.width-visibleW)/2);
    const sourceY=Math.max(0,(canvas.height-visibleH)/2);
    ctx.save();ctx.translate(camera.x,camera.y);ctx.rotate(Number(camera.angle)||0);
    ctx.beginPath();ctx.rect(-camera.w/2,-camera.h/2,camera.w,camera.h);ctx.clip();
    ctx.imageSmoothingEnabled=sky.pixelated===false;
    ctx.drawImage(canvas,sourceX,sourceY,visibleW,visibleH,-camera.w/2,-camera.h/2,camera.w,camera.h);ctx.restore();
  }
  function drawEditorScreenTileSkyBox(ctx,sky,camera,now=performance.now()){
    return drawEditorScreenSkyBoxPreview(ctx,sky,camera,now);
  }
  function drawSceneSkyBoxWorldTiles(ctx,sky,camera,now=performance.now()){
    if(!ctx||!sky||sky.enabled===false)return;
    normalizeSkyBoxForRender(sky);
    const entries=skyBoxAssets(sky);if(!entries.length)return;
    const opacity=skyBoxOpacity(sky);if(opacity<=0)return;
    const resolved=skyBoxResolveEntries(entries,sky,now),first=skyBoxReadyEntry(resolved);if(!first)return;
    const refW=Math.max(1,Number(camera.referenceW)||Number(camera.viewW)||1280),refH=Math.max(1,Number(camera.referenceH)||Number(camera.viewH)||720);
    let {w:tileW,h:tileH}=skyBoxTileDimensions(sky,first.raw,refW,refH);
    // Avoid pathological billions-of-cells scenes while keeping ordinary tile sizes unchanged.
    tileW=Math.max(refW/192,tileW);tileH=Math.max(refH/192,tileH);
    const cx=Number(camera.x)||0,cy=Number(camera.y)||0,viewW=Math.max(1,Number(camera.viewW)||refW),viewH=Math.max(1,Number(camera.viewH)||refH),angle=Number(camera.angle)||0;
    const c=Math.abs(Math.cos(angle)),sn=Math.abs(Math.sin(angle));
    const reachX=c*viewW/2+sn*viewH/2+2,reachY=sn*viewW/2+c*viewH/2+2;
    if(skyBoxMovementEnabled(sky)){
      if(sky.scope==='Individual'&&sky.fixedCoordinates===true)drawSkyBoxFixedCoordinateWorldTiles(ctx,sky,camera,resolved,first,tileW,tileH,reachX,reachY,now);
      else drawSkyBoxMovingWorldTiles(ctx,sky,camera,resolved,first,tileW,tileH,reachX,reachY,now);
      return;
    }
    const firstCol=Math.floor((cx-reachX)/tileW),lastCol=Math.ceil((cx+reachX)/tileW),firstRow=Math.floor((cy-reachY)/tileH),lastRow=Math.ceil((cy+reachY)/tileH);
    // Cache the world in deterministic chunks. Moving the camera only draws cached chunks;
    // content is invalidated when its inputs/assets change, not as the view scrolls.
    const chunkCols=Math.max(1,Math.min(32,Math.floor(512/tileW)||1));
    const chunkRows=Math.max(1,Math.min(32,Math.floor(512/tileH)||1));
    const signature=skyBoxRenderSignature(sky,resolved,tileW,tileH,chunkCols,chunkRows,refW,refH);
    let cache=skyBoxWorldTileCache.get(sky);
    if(!cache||cache.signature!==signature){cache={signature,chunks:new Map()};skyBoxWorldTileCache.set(sky,cache);}
    ctx.save();ctx.globalAlpha*=opacity;skyBoxSmoothing(ctx,sky);
    const firstChunkCol=Math.floor(firstCol/chunkCols),lastChunkCol=Math.floor(lastCol/chunkCols),firstChunkRow=Math.floor(firstRow/chunkRows),lastChunkRow=Math.floor(lastRow/chunkRows);
    // v46: the cache must be able to hold every chunk visible this frame. A fixed limit of 20
    // made large views evict-and-rebuild every chunk on every frame (LRU thrash).
    const chunksNeeded=(lastChunkCol-firstChunkCol+1)*(lastChunkRow-firstChunkRow+1);
    const chunkWorldW=chunkCols*tileW,chunkWorldH=chunkRows*tileH,chunkScale=Math.min(1,1024/chunkWorldW,1024/chunkWorldH);
    const chunkBytes=Math.max(1,Math.ceil(chunkWorldW*chunkScale))*Math.max(1,Math.ceil(chunkWorldH*chunkScale))*4;
    const chunkLimit=Math.max(8,Math.min(Math.floor(40*1048576/chunkBytes),256));
    if(chunksNeeded>chunkLimit){
      // Too many chunks to cache within the memory budget: draw the visible tiles directly (no canvases).
      const directPad=skyBoxGapPadding(ctx,sky),maxDirect=6000,directStride=Math.max(1,Math.ceil(Math.sqrt(Math.max(1,(lastCol-firstCol+1)*(lastRow-firstRow+1))/maxDirect)));
      for(let row=firstRow;row<=lastRow;row+=directStride)for(let col=firstCol;col<=lastCol;col+=directStride){
        const img=skyBoxResolvedImage(resolved,sky,col,row,1024)||first.image,turns=sky.randomRotation?skyBoxCellHash(col,row,0xa511e9b3)%4:0;
        drawSkyBoxTileCell(ctx,img,col*tileW,row*tileH,tileW*directStride,tileH*directStride,sky,sky.renderMode==='Repeat'?'Stretch':sky.renderMode,turns,directPad);
      }
      ctx.restore();return;
    }
    for(let chunkRow=firstChunkRow;chunkRow<=lastChunkRow;chunkRow++)for(let chunkCol=firstChunkCol;chunkCol<=lastChunkCol;chunkCol++){
      const key=`${chunkCol},${chunkRow}`,startCol=chunkCol*chunkCols,startRow=chunkRow*chunkRows;
      let piece=cache.chunks.get(key);
      if(!piece){
        const worldW=chunkCols*tileW,worldH=chunkRows*tileH,scale=Math.min(1,1024/worldW,1024/worldH);
        const canvas=skyBoxCreateCanvas(worldW*scale,worldH*scale),cctx=canvas.getContext('2d');
        if(!cctx)continue;
        cctx.setTransform(canvas.width/worldW,0,0,canvas.height/worldH,0,0);cctx.clearRect(0,0,worldW,worldH);cctx.beginPath();cctx.rect(0,0,worldW,worldH);cctx.clip();skyBoxSmoothing(cctx,sky);const chunkPad=skyBoxGapPadding(cctx,sky);
        for(let localRow=0;localRow<chunkRows;localRow++)for(let localCol=0;localCol<chunkCols;localCol++){
          const col=startCol+localCol,row=startRow+localRow,img=skyBoxResolvedImage(resolved,sky,col,row,1024)||first.image;
          const turns=sky.randomRotation?skyBoxCellHash(col,row,0xa511e9b3)%4:0;
          drawSkyBoxTileCell(cctx,img,localCol*tileW,localRow*tileH,tileW,tileH,sky,sky.renderMode==='Repeat'?'Stretch':sky.renderMode,turns,chunkPad);
        }
        piece={canvas,width:worldW,height:worldH};cache.chunks.set(key,piece);
        while(cache.chunks.size>Math.max(chunkLimit,chunksNeeded))cache.chunks.delete(cache.chunks.keys().next().value);
      }else{cache.chunks.delete(key);cache.chunks.set(key,piece);}
      ctx.drawImage(piece.canvas,startCol*tileW,startRow*tileH,piece.width,piece.height);
    }
    ctx.restore();
  }
  function drawSkyBoxFixedCoordinateWorldTiles(ctx,sky,camera,resolved,first,tileW,tileH,reachX,reachY,now){
    const opacity=skyBoxOpacity(sky);if(opacity<=0)return;
    const cx=Number(camera.x)||0,cy=Number(camera.y)||0,travel=(now/1000)*(Number(sky.speed)||0);
    const firstCol=Math.floor((cx-reachX)/tileW)-1,lastCol=Math.ceil((cx+reachX)/tileW)+1;
    const firstRow=Math.floor((cy-reachY)/tileH)-1,lastRow=Math.ceil((cy+reachY)/tileH)+1;
    const maxCells=12000,estimated=Math.max(1,lastCol-firstCol+1)*Math.max(1,lastRow-firstRow+1),stride=estimated>maxCells?Math.ceil(Math.sqrt(estimated/maxCells)):1;
    const seamPad=skyBoxGapPadding(ctx,sky),drawMode=sky.renderMode==='Repeat'?'Stretch':sky.renderMode;
    ctx.save();ctx.globalAlpha*=opacity;skyBoxSmoothing(ctx,sky);
    for(let row=firstRow;row<=lastRow;row+=stride)for(let col=firstCol;col<=lastCol;col+=stride){
      const img=skyBoxResolvedImage(resolved,sky,col,row,1024)||first.image,turns=sky.randomRotation?skyBoxCellHash(col,row,0xa511e9b3)%4:0,v=skyBoxMovingVector(sky,turns);
      const x=col*tileW,y=row*tileH,shiftX=(((v.x*travel)%tileW+tileW)%tileW),shiftY=(((v.y*travel)%tileH+tileH)%tileH),cw=tileW*stride,ch=tileH*stride;
      ctx.save();ctx.beginPath();ctx.rect(x-seamPad,y-seamPad,cw+seamPad*2,ch+seamPad*2);ctx.clip();
      for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++)drawSkyBoxTileCell(ctx,img,x+shiftX+ox*cw,y+shiftY+oy*ch,cw,ch,sky,drawMode,turns,seamPad);
      ctx.restore();
    }
    ctx.restore();
  }
  function drawSkyBoxMovingWorldTiles(ctx,sky,camera,resolved,first,tileW,tileH,reachX,reachY,now){
    const opacity=skyBoxOpacity(sky);if(opacity<=0)return;
    const cx=Number(camera.x)||0,cy=Number(camera.y)||0,viewW=Math.max(1,Number(camera.viewW)||1280),viewH=Math.max(1,Number(camera.viewH)||720),angle=Number(camera.angle)||0;
    const c=Math.abs(Math.cos(angle)),sn=Math.abs(Math.sin(angle)),speed=Number(sky.speed)||0,travel=now/1000*speed;
    ctx.save();ctx.globalAlpha*=opacity;skyBoxSmoothing(ctx,sky);
    if(sky.scope==='All'){
      const v=skyBoxMovingVector({...sky,scope:'All'},0),offX=v.x*travel,offY=v.y*travel,movePad=skyBoxGapPadding(ctx,sky);
      const firstCol=Math.floor((cx-reachX-offX)/tileW),lastCol=Math.ceil((cx+reachX-offX)/tileW),firstRow=Math.floor((cy-reachY-offY)/tileH),lastRow=Math.ceil((cy+reachY-offY)/tileH);
      for(let row=firstRow;row<=lastRow;row++)for(let col=firstCol;col<=lastCol;col++){
        const img=skyBoxResolvedImage(resolved,sky,col,row,1024)||first.image,turns=sky.randomRotation?skyBoxCellHash(col,row,0xa511e9b3)%4:0;
        drawSkyBoxTileCell(ctx,img,col*tileW+offX,row*tileH+offY,tileW,tileH,sky,sky.renderMode==='Repeat'?'Stretch':sky.renderMode,turns,movePad);
      }
    }else{
      // Each tile is an independent moving object. Its source stays tied to its
      // initial world-cell coordinate, so Random does not reshuffle at runtime.
      const span=Math.max(viewW,viewH)+Math.max(tileW,tileH),bounded=span>0?((travel%span)+span)%span:0;
      const firstCol=Math.floor((cx-reachX-bounded)/tileW)-1,lastCol=Math.ceil((cx+reachX+bounded)/tileW)+1;
      const firstRow=Math.floor((cy-reachY-bounded)/tileH)-1,lastRow=Math.ceil((cy+reachY+bounded)/tileH)+1;
      const maxCells=12000,estimated=Math.max(1,lastCol-firstCol+1)*Math.max(1,lastRow-firstRow+1),stride=estimated>maxCells?Math.ceil(Math.sqrt(estimated/maxCells)):1,movePad=skyBoxGapPadding(ctx,sky);
      for(let row=firstRow;row<=lastRow;row+=stride)for(let col=firstCol;col<=lastCol;col+=stride){
        const img=skyBoxResolvedImage(resolved,sky,col,row,1024)||first.image,turns=sky.randomRotation?skyBoxCellHash(col,row,0xa511e9b3)%4:0,v=skyBoxMovingVector(sky,turns);
        const offX=v.x*bounded,offY=v.y*bounded;
        drawSkyBoxTileCell(ctx,img,col*tileW+offX,row*tileH+offY,tileW*stride,tileH*stride,sky,sky.renderMode==='Repeat'?'Stretch':sky.renderMode,turns,movePad);
      }
    }
    ctx.restore();
  }
  function drawEditorWorldSkyBox(ctx,sky,camera,now=performance.now()){
    if(!ctx||!camera)return;
    const angle=Number(camera.angle)||0,corners=[[-camera.w/2,-camera.h/2],[camera.w/2,-camera.h/2],[camera.w/2,camera.h/2],[-camera.w/2,camera.h/2]].map(([x,y])=>{const p=rotatePoint(x,y,angle);return{x:camera.x+p.x,y:camera.y+p.y};});
    ctx.save();ctx.beginPath();ctx.moveTo(corners[0].x,corners[0].y);for(let i=1;i<corners.length;i++)ctx.lineTo(corners[i].x,corners[i].y);ctx.closePath();ctx.clip();
    const base=cameraReferenceWorldSize(state.camera);
    drawSceneSkyBoxWorldTiles(ctx,sky,{x:camera.x,y:camera.y,viewW:camera.w,viewH:camera.h,angle,referenceW:base.w,referenceH:base.h},now);
    ctx.restore();
  }
  function normalizeSkyBoxForRender(sky){
    if(!sky||typeof sky!=='object')return;
    sky.mode=['Tile','Tiled Screen'].includes(sky.mode)?sky.mode:'Fixed';sky.source=sky.source==='Animation'?'Animation':'Sprite';
    sky.renderMode=['Crop','Stretch','Contain','Repeat'].includes(sky.renderMode)?sky.renderMode:'Crop';sky.pixelated=sky.pixelated!==false;sky.closedGap=sky.closedGap!==false;sky.directionalMovement=!!sky.directionalMovement;sky.scope=sky.scope==='All'?'All':'Individual';sky.fixedCoordinates=!!sky.fixedCoordinates;sky.orientationAware=!!sky.orientationAware;sky.directionDeg=Number(sky.directionDeg)||0;sky.speed=Number(sky.speed)||0;
    if(!Array.isArray(sky.sprites))sky.sprites=[];if(!Array.isArray(sky.animations))sky.animations=[];
  }
  function hasAnimatedVisuals(){
    const skies=sceneSkyBoxes(currentScene());
    const animatedSky=skies.some(sky=>sky?.enabled!==false&&(skyBoxMovementEnabled(sky)||(sky?.source==='Animation'&&(sky.animations||[]).some(a=>(a.frames||[]).length>1))));
    return animatedSky||allNodes().some(({node})=>{if(node.type!=='node')return false;const visual=nodeVisualSource(node);return !!visual?.animated;});
  }
  function ensureEditorAnimationLoop(){
    if(state.runtime.running || !hasAnimatedVisuals() || editorAnimationRAF)return;
    editorAnimationRAF=requestAnimationFrame(()=>{
      editorAnimationRAF=0;
      drawWorkplace();
    });
  }
  function getNodeVisualBounds(node,ctx){
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    const add=(x,y,w,h)=>{const cx=Number(x)||0,cy=Number(y)||0,hw=Math.max(0,Number(w)||0)/2,hh=Math.max(0,Number(h)||0)/2;minX=Math.min(minX,cx-hw);maxX=Math.max(maxX,cx+hw);minY=Math.min(minY,cy-hh);maxY=Math.max(maxY,cy+hh);};
    const text=component(node,'text');if(text){const p=text.position||[0,0],m=getTextMetrics(node,text,ctx);add(p[0],p[1],m.w,m.h);}
    const input=component(node,'input');if(input){const p=Array.isArray(input.position)?input.position:[0,0],sc=Array.isArray(input.scale)?input.scale:[1,1];add(p[0],p[1],(Number(input.width)||260)*Math.abs(Number(sc[0])||1),(Number(input.height)||48)*Math.abs(Number(sc[1])||1));}
    const colorInput=component(node,'colorinput');if(colorInput){const p=colorInput.position||[0,0],s=colorInput.scale||[1,1];add(p[0],p[1],(Number(colorInput.width)||72)*Math.abs(Number(s[0])||1),(Number(colorInput.height)||42)*Math.abs(Number(s[1])||1));}
    const source=nodeVisualSource(node),sprite=component(node,'sprite');
    if(sprite){
      const sp=Array.isArray(sprite.position)?sprite.position:[0,0];
      let sw=Number(sprite.size?.[0])>0?Number(sprite.size[0]):220;
      let sh=Number(sprite.size?.[1])>0?Number(sprite.size[1]):160;
      if(source.src){
        const img=getAssetImage(source.src);
        if(img?.complete&&img.naturalWidth>0&&img.naturalHeight>0){
          const base=constrainImageSize(img),m=spriteLocalGeometry(node);
          if(m){sw=m.w;sh=m.h;}
          else if(base){sw=Number(sprite.size?.[0])>0?Number(sprite.size[0]):base.w;sh=Number(sprite.size?.[1])>0?Number(sprite.size[1]):base.h;}
        }
      }
      add(sp[0],sp[1],sw,sh);
    }
    const progress=component(node,'progressbar');if(progress){const p=progress.position||[0,0];add(p[0],p[1],Math.max(1,Number(progress.width)||1),Math.max(1,Number(progress.height)||1));}
    const canvas=component(node,'canvas');if(canvas){const p=canvas.position||[0,0],s=canvas.scale||[1,1];add(p[0],p[1],(Number(canvas.width)||320)*Math.abs(Number(s[0])||1),(Number(canvas.height)||180)*Math.abs(Number(s[1])||1));}
    if(!Number.isFinite(minX))return {minX:-45,minY:-27,maxX:45,maxY:27,w:90,h:54};
    return {minX,minY,maxX,maxY,w:Math.max(1,maxX-minX),h:Math.max(1,maxY-minY)};
  }
  function getNodeVisualSize(node,ctx){const b=getNodeVisualBounds(node,ctx);return {w:b.w,h:b.h};}
  let imageSizeCache=new WeakMap();
  function constrainImageSize(img){
    if(!img||!img.complete||!img.naturalWidth||!img.naturalHeight)return null;
    const cached=imageSizeCache.get(img);if(cached)return cached;
    const maxW=220,maxH=160,scale=Math.min(1,maxW/img.naturalWidth,maxH/img.naturalHeight);
    const out={w:Math.max(1,img.naturalWidth*scale),h:Math.max(1,img.naturalHeight*scale)};
    imageSizeCache.set(img,out);return out;
  }
  function nodeVisualCacheKey(node){
    if(!node)return '';
    const parts=[];
    for(const type of ['canvas','text','colorinput','input','sprite','animationsprite','progressbar']){
      const comp=component(node,type);if(!comp)continue;
      try{parts.push(type,JSON.stringify(comp));}catch{parts.push(type,String(comp));}
    }
    return parts.join('|');
  }
  function editorNodeCullRadius(node,sx=1,sy=1){
    const rev=Number(state.ui.editorVisualCacheRevision)||0;
    let cached=editorCullRadiusCache.get(node);
    if(!cached||cached.rev!==rev){
      const ctx=workspaceContext||$('#workplaceCanvas')?.getContext?.('2d');
      const bounds=getNodeVisualBounds(node,ctx);
      const ex=Math.max(Math.abs(Number(bounds.minX)||0),Math.abs(Number(bounds.maxX)||0));
      const ey=Math.max(Math.abs(Number(bounds.minY)||0),Math.abs(Number(bounds.maxY)||0));
      const base=Math.max(32,Math.hypot(ex,ey));
      cached={rev,base};
      editorCullRadiusCache.set(node,cached);
    }
    return cached.base*Math.max(Math.abs(Number(sx)||1),Math.abs(Number(sy)||1));
  }
  function buildEditorVisualCache(node,probeCtx){
    if(!node||node.type!=='node')return null;
    const visual=nodeVisualSource(node);
    if(visual.src){
      const img=getAssetImage(visual.src);
      if(!img?.complete||!img.naturalWidth||!img.naturalHeight)return null;
    }
    const anim=component(node,'animationsprite');
    if(visual.animated||((anim?.animations||[]).some(a=>(a?.sprites||[]).length>1&&a?.name===visual.animation)))return null;
    const bounds=getNodeVisualBounds(node,probeCtx);
    const pad=6,w=Math.max(1,Math.ceil(bounds.w+pad*2)),h=Math.max(1,Math.ceil(bounds.h+pad*2));
    const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d',{alpha:true,willReadFrequently:false})||canvas.getContext('2d');
    if(!ctx)return null;
    ctx.clearRect(0,0,w,h);ctx.translate(-bounds.minX+pad,-bounds.minY+pad);drawNodeVisual(ctx,node,0,0,1,1,0);
    return {rev:Number(state.ui.editorVisualCacheRevision)||0,canvas,x:bounds.minX-pad,y:bounds.minY-pad,pixelated:!!visual.pixelated,texture:component(node,'sprite')?.renderType==='Texture'};
  }
  function drawWorkplace(){
    
    if(liveValueMutationDepth>0){
      scheduleLiveWorkplaceRender();
      return;
    }
    const canvas=$('#workplaceCanvas');if(!canvas||canvas.width===0)return;
    const ctx=workspaceContext||(workspaceContext=canvas.getContext('2d',{alpha:false,willReadFrequently:false})||canvas.getContext('2d'));
    if(!ctx)return;
    const rect=getWorkplaceRect();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='copy';ctx.globalAlpha=1;ctx.clearRect(0,0,canvas.width,canvas.height);ctx.globalCompositeOperation='source-over';ctx.setTransform(dpr,0,0,dpr,0,0);
    // Editor Workplace stays neutral; camera BG Color is runtime-only.
    ctx.fillStyle='#202020';ctx.fillRect(0,0,rect.width,rect.height);drawGrid(ctx,rect);
    ctx.save();ctx.translate(rect.width/2+state.pan.x,rect.height/2+state.pan.y);ctx.scale(state.zoom,state.zoom);
    const skyCam=cameraEditorFrame(),skies=sceneSkyBoxes(currentScene()),skyNow=performance.now();
    for(const sky of skies){if(sky?.enabled===false)continue;if(sky.mode==='Tile')drawEditorWorldSkyBox(ctx,sky,skyCam,skyNow);else drawEditorScreenSkyBoxPreview(ctx,sky,skyCam,skyNow);}
    drawAxes(ctx);drawCameraViewport(ctx,rect);drawSelectedSubCameraViewports(ctx,selectedSceneNodes().filter(n=>runtimeNodeVisible(n)));
    const renderNodes=sortedRenderNodes();
    const halfW=rect.width/(2*Math.max(.01,state.zoom))+220,stateHalfH=rect.height/(2*Math.max(.01,state.zoom))+180;
    const centerX=-state.pan.x/state.zoom,centerY=-state.pan.y/state.zoom;
    renderNodes.forEach(node=>{
      if(component(node,'node')?.visible===false)return;
      const t=component(node,'transform');
      const pos=editorNodeWorldPosition(node),x=pos.x,y=pos.y,sx=Number(t?.scale?.[0]||1),sy=Number(t?.scale?.[1]||1),angle=Number(t?.angle?.[0]||0);
      const bounds=getNodeVisualBounds(node,ctx);
      const rad=angle*Math.PI/180,c=Math.cos(rad),sn=Math.sin(rad);
      const corners=[[bounds.minX,bounds.minY],[bounds.maxX,bounds.minY],[bounds.maxX,bounds.maxY],[bounds.minX,bounds.maxY]];
      let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
      for(const [lx,ly] of corners){const px=lx*sx,py=ly*sy,wx=px*c-py*sn+x,wy=px*sn+py*c+y;minX=Math.min(minX,wx);maxX=Math.max(maxX,wx);minY=Math.min(minY,wy);maxY=Math.max(maxY,wy);}
      const margin=96;
      if(maxX<centerX-halfW-margin||minX>centerX+halfW+margin||maxY<centerY-stateHalfH-margin||minY>centerY+stateHalfH+margin)return;
      let cache=editorVisualCache.get(node),rev=Number(state.ui.editorVisualCacheRevision)||0;
      const liveTexture=!!(component(node,'sprite')||component(node,'input'));
      if(liveTexture)cache=null;
      else if(!cache||cache.rev!==rev){cache=buildEditorVisualCache(node,ctx);if(cache)editorVisualCache.set(node,cache);}
      if(cache){
        const wantedPixelated=!!cache.pixelated;
        if(ctx.imageSmoothingEnabled===wantedPixelated)ctx.imageSmoothingEnabled=!wantedPixelated;
        if(wantedPixelated&&ctx.imageSmoothingQuality!=='nearest')ctx.imageSmoothingQuality='nearest';
        if(!wantedPixelated&&ctx.imageSmoothingQuality==='nearest')ctx.imageSmoothingQuality='low';
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(angle*Math.PI/180);
        ctx.scale(sx,sy);
        ctx.drawImage(cache.canvas,cache.x,cache.y);
        ctx.restore();
      }else drawNodeVisual(ctx,node,x,y,sx,sy,angle);
    });
    ctx.imageSmoothingEnabled=true;
    if(ctx.imageSmoothingQuality==='nearest')ctx.imageSmoothingQuality='low';
    const selectedNodes=selectedSceneNodes().filter(n=>runtimeNodeVisible(n));if(selectedNodes.length>1){drawMultiSelectionGizmo(ctx,selectedNodes);selectedNodes.forEach(node=>drawSelectedCollider(ctx,node));}else{const selected=selectedNodes[0]||selectedNode();if(selected&&runtimeNodeVisible(selected))drawGizmo(ctx,selected);if(selected&&runtimeNodeVisible(selected))drawSelectedCollider(ctx,selected);}drawSelectedJoints(ctx,selectedNodes.length?selectedNodes:[selectedNode()].filter(Boolean));drawEditorUIComponents(ctx);ctx.restore();
    updateZoomLabel();
    ensureEditorAnimationLoop();
  }
  window.drawWorkplace=drawWorkplace;


  function applyEditorJointTransforms(){
    return;
    const all=allNodes().map(x=>x.node).filter(n=>n?.type==='node');
    if(!all.length)return;
    const byId=new Map(all.map(n=>[n.id,n]));
    const passes=Math.min(8,Math.max(1,all.length));
    for(let pass=0;pass<passes;pass++){
      let changed=false;
      for(const owner of all){
        const jointsComp=component(owner,'joints');
        for(const joint of (jointsComp?.joints||[])){
          const target=byId.get(String(joint.object||''));
          if(!target||target===owner)continue;
          const ownerLocal=joint.type==='Revolute'?(joint.parent||[0,0]):(joint.anchorA||[0,0]);
          const childLocal=joint.type==='Revolute'?(joint.child||[0,0]):(joint.anchorB||[0,0]);
          const ownerAnchor=jointWorldAnchor(owner,ownerLocal);
          const tt=component(target,'transform');
          if(!tt)continue;
          const ta=Number(tt.angle?.[0]||0)*Math.PI/180;
          const lx=Number(childLocal?.[0])||0,ly=Number(childLocal?.[1])||0;
          const c=Math.cos(ta),sn=Math.sin(ta);
          const childOffset={x:lx*c-ly*sn,y:lx*sn+ly*c};
          let desired=ownerAnchor;
          if(joint.type==='Wheel'){
            const axisAngle=Number(component(owner,'transform')?.angle?.[0]||0)*Math.PI/180;
            const axis={x:Math.cos(axisAngle),y:Math.sin(axisAngle)};
            const current=jointWorldAnchor(target,childLocal);
            const along=(current.x-ownerAnchor.x)*axis.x+(current.y-ownerAnchor.y)*axis.y;
            desired={x:ownerAnchor.x+axis.x*along,y:ownerAnchor.y+axis.y*along};
          }
          const nx=desired.x-childOffset.x,ny=desired.y-childOffset.y;
          const ox=Number(tt.position?.[0])||0,oy=Number(tt.position?.[1])||0;
          if(Math.abs(nx-ox)>1e-7||Math.abs(ny-oy)>1e-7){
            tt.position=[nx,ny];
            changed=true;
          }
        }
      }
      if(!changed)break;
    }
  }

  function nodeEffectiveTransform(node){return component(node,'transform')||{position:[0,0],scale:[1,1],angle:[0]};}
  function jointWorldAnchor(node, local){
    const t=nodeEffectiveTransform(node)||{position:[0,0],angle:[0]};const a=Number(t.angle?.[0]||0)*Math.PI/180;const base=editorNodeWorldPosition(node),x=Number(local?.[0])||0,y=Number(local?.[1])||0,c=Math.cos(a),sn=Math.sin(a);return{x:base.x+x*c-y*sn,y:base.y+x*sn+y*c};
  }

  function drawSelectedJoints(ctx,selected){
    if(getEditorSettings().showJoints===false)return;
    const ids=new Set((selected||[]).map(n=>n?.id).filter(Boolean));
    if(!ids.size)return;
    const all=allNodes().map(x=>x.node).filter(n=>n?.type==='node');
    for(const owner of all){
      const jc=component(owner,'joints');
      for(const j of (jc?.joints||[])){
        if(!j||typeof j!=='object')continue;
        const target=all.find(n=>n?.id===j.object)||null;
        if(!target)continue;
        if(!runtimeNodeVisible(owner)||!runtimeNodeVisible(target)||(!ids.has(owner.id)&&!ids.has(target.id)))continue;
        const aLocal=j.type==='Revolute'?(j.parent||[0,0]):(j.anchorA||[0,0]);
        const bLocal=j.type==='Revolute'?(j.child||[0,0]):(j.anchorB||[0,0]);
        const a=jointWorldAnchor(owner,aLocal),b=jointWorldAnchor(target,bLocal);
        const r=Math.max(4,7/state.zoom);
        ctx.save();ctx.strokeStyle='rgba(255,255,255,.72)';ctx.lineWidth=1.5/state.zoom;ctx.setLineDash(j.type==='Rope'?[6/state.zoom,4/state.zoom]:[]);
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);
        for(const [point,fill] of [[a,'#67bd67'],[b,'#e487ff']]){ctx.beginPath();ctx.arc(point.x,point.y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle='#fff';ctx.stroke();}
        if(j.type==='Wheel'||j.type==='Prismatic'){const t=component(owner,'transform');const aa=Number(t?.angle?.[0]||0)*Math.PI/180;const ax0=Number(j.axis?.[0]??1),ay0=Number(j.axis?.[1]??0),al=Math.hypot(ax0,ay0)||1,ax=ax0/al,ay=ay0/al,ca=Math.cos(aa),sa=Math.sin(aa),wx=(ax*ca-ay*sa)*28/state.zoom,wy=(ax*sa+ay*ca)*28/state.zoom;ctx.strokeStyle='#ffd166';ctx.beginPath();ctx.moveTo(a.x-wx,a.y-wy);ctx.lineTo(a.x+wx,a.y+wy);ctx.stroke();}
        if(j.type==='Pulley'){const ga=j.groundA||[-100,0],gb=j.groundB||[100,0];ctx.strokeStyle='rgba(255,215,102,.85)';ctx.beginPath();ctx.moveTo(ga[0],ga[1]);ctx.lineTo(a.x,a.y);ctx.moveTo(gb[0],gb[1]);ctx.lineTo(b.x,b.y);ctx.stroke();for(const p of [{x:Number(ga[0])||0,y:Number(ga[1])||0},{x:Number(gb[0])||0,y:Number(gb[1])||0}]){ctx.beginPath();ctx.arc(p.x,p.y,r*.8,0,Math.PI*2);ctx.stroke();}}
        const mx=(a.x+b.x)*.5,my=(a.y+b.y)*.5;ctx.font=`${Math.max(8,10/state.zoom)}px monospace`;ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillStyle='rgba(255,255,255,.88)';ctx.fillText(JOINT_TYPE_LABELS[j.type]||j.type,mx,my-6/state.zoom);ctx.restore();
      }
    }
  }

  function nodeRelativeMode(node){
    const mode=component(node,'node')?.relative;
    return mode==='Screen'?'Screen':'World';
  }
  function setNodeRelativeModePreservingPosition(node,value){
    const next=value==='Screen'?'Screen':'World';
    const selected=selectedSceneNodes();
    const targets=selected.length>1&&selected.includes(node)?selected:[node];
    for(const target of targets){
      const nodeComp=component(target,'node'),transform=component(target,'transform');
      if(!nodeComp||!transform)continue;
      const previous=nodeRelativeMode(target);
      if(previous===next)continue;
      const currentWorld=editorNodeWorldPosition(target);
      nodeComp.relative=next;
      const raw=editorWorldPositionToTransformPosition(target,currentWorld);
      transform.position=[Number(raw.x.toFixed(12)),Number(raw.y.toFixed(12))];
    }
  }

  function cameraEditorFrame(){
    const pos=getEditorCameraWorldPosition();
    const canvas=$('#workplaceCanvas');
    const rect=canvas?.getBoundingClientRect?.()||{width:1280,height:720};
    const type=normalizeScreenType(state.game.screenType);
    // Smart Camera and Crop depend on the actual output viewport aspect ratio,
    // not the editor's narrower center column between its side panels.
    const display=(type==='Smart Camera'||type==='Crop')?editorRuntimeViewportSize():{width:rect.width,height:rect.height};
    const view=cameraVisibleViewForDisplay(state.camera,type,display.width,display.height);
    return {x:pos.x,y:pos.y,w:view.w,h:view.h,angle:Number(state.camera.transform?.angle?.[0]||0)*Math.PI/180,type,aspect:view.w/view.h,logicalW:1280,logicalH:720};
  }
  function editorNodeWorldPositionFromTransform(node,rawTransform){
    const raw=rawTransform||component(node,'transform')||{position:[0,0]};
    const px=Number(raw.position?.[0]||0),py=Number(raw.position?.[1]||0);
    if(nodeRelativeMode(node)!=='Screen')return{x:px,y:py};
    // Screen-relative transform values use the canonical 1280×720 screen
    // coordinate system. Scale them to the camera outline's visible box so
    // edge/center placement is proportional and remains correct for Smart
    // Camera, camera zoom/aspect changes, and portrait output.
    const cam=cameraEditorFrame();
    const q=rotatePoint(px*(cam.w/1280),py*(cam.h/720),cam.angle);
    return{x:Number(cam.x||0)+q.x,y:Number(cam.y||0)+q.y};
  }
  function editorNodeWorldPosition(node){return editorNodeWorldPositionFromTransform(node,component(node,'transform')||{position:[0,0]});}
  function editorWorldPositionToTransformPosition(node,worldPosition){
    if(nodeRelativeMode(node)!=='Screen')return{x:Number(worldPosition?.x)||0,y:Number(worldPosition?.y)||0};
    const cam=cameraEditorFrame();
    const local=inverseRotatePoint(Number(worldPosition?.x||0)-cam.x,Number(worldPosition?.y||0)-cam.y,cam.angle);
    return {x:local.x*1280/Math.max(1e-6,cam.w),y:local.y*720/Math.max(1e-6,cam.h)};
  }
  function rotatePoint(x,y,a){const c=Math.cos(a),s=Math.sin(a);return {x:x*c-y*s,y:x*s+y*c};}
  function inverseRotatePoint(x,y,a){return rotatePoint(x,y,-a);}
  function editorJoystickLayout(j){
    const cam=cameraEditorFrame(),w=Math.max(1,Number(j.size?.[0]||110)),h=Math.max(1,Number(j.size?.[1]||110)),p=j.position||{};
    const hasL=p.left!==null&&p.left!==undefined&&p.left!=='';const hasR=p.right!==null&&p.right!==undefined&&p.right!=='';const hasT=p.top!==null&&p.top!==undefined&&p.top!=='';const hasB=p.bottom!==null&&p.bottom!==undefined&&p.bottom!=='';
    const lx=hasL?Number(p.left)+w/2:hasR?cam.w-Number(p.right)-w/2:cam.w/2;
    const ly=hasT?Number(p.top)+h/2:hasB?cam.h-Number(p.bottom)-h/2:cam.h/2;
    const localX=-cam.w/2+lx,localY=-cam.h/2+ly,worldOffset=rotatePoint(localX,localY,cam.angle);
    return {x:cam.x+worldOffset.x,y:cam.y+worldOffset.y,w,h,angle:cam.angle};
  }
  function joystickAtEditorPoint(world,rect){
    for(const j of sceneJoysticks().slice().reverse()){const r=editorJoystickLayout(j);const local=inverseRotatePoint(world.x-r.x,world.y-r.y,r.angle);if(Math.abs(local.x)<=r.w/2&&Math.abs(local.y)<=r.h/2)return{j,r,local};}
    return null;
  }
  function drawEditorUIComponents(ctx){
    sceneJoysticks().forEach(j=>{
      const r=editorJoystickLayout(j);ctx.save();ctx.translate(r.x,r.y);ctx.rotate(r.angle);
      ctx.fillStyle=colorCss(j.bgColor,'rgba(50,50,50,.8)');ctx.beginPath();ctx.ellipse(0,0,r.w/2,r.h/2,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=colorCss(j.knobColor,'#fff');ctx.beginPath();ctx.ellipse(0,0,r.w*.18,r.h*.18,0,0,Math.PI*2);ctx.fill();
      if(state.selectedId===j.id){ctx.strokeStyle='#d8c35a';ctx.lineWidth=2/state.zoom;ctx.setLineDash([5/state.zoom,4/state.zoom]);ctx.strokeRect(-r.w/2-4/state.zoom,-r.h/2-4/state.zoom,r.w+8/state.zoom,r.h+8/state.zoom);ctx.setLineDash([]);}
      ctx.restore();
    });
  }
  function drawGrid(ctx,rect){
    const worldStep=32,step=Math.max(8,worldStep*state.zoom),ox=rect.width/2+state.pan.x,oy=rect.height/2+state.pan.y;
    ctx.strokeStyle='#2b2b2b';ctx.lineWidth=1;ctx.beginPath();
    for(let x=((ox%step)+step)%step;x<rect.width;x+=step){ctx.moveTo(x+.5,0);ctx.lineTo(x+.5,rect.height);}
    for(let y=((oy%step)+step)%step;y<rect.height;y+=step){ctx.moveTo(0,y+.5);ctx.lineTo(rect.width,y+.5);}
    ctx.stroke();
  }
  function drawAxes(ctx){ctx.save();ctx.globalAlpha=.35;ctx.strokeStyle='#555';ctx.lineWidth=1/state.zoom;ctx.beginPath();ctx.moveTo(-10000,0);ctx.lineTo(10000,0);ctx.moveTo(0,-10000);ctx.lineTo(0,10000);ctx.stroke();ctx.restore();}
  function getEditorCameraWorldPosition(){
    const x=Number(state.camera.transform?.position?.[0]||0)+Number(state.camera.horizontal||0);
    const y=Number(state.camera.transform?.position?.[1]||0)+Number(state.camera.vertical||0);
    return {x,y};
  }
  function drawCameraViewport(ctx,rect){
    const cam=cameraEditorFrame();
    ctx.save();ctx.translate(cam.x,cam.y);ctx.rotate(cam.angle);
    ctx.strokeStyle=cam.type==='Smart Camera'?'#d8c35a':'#555';
    ctx.lineWidth=1/state.zoom;ctx.setLineDash([8/state.zoom,5/state.zoom]);
    ctx.strokeRect(-cam.w/2,-cam.h/2,cam.w,cam.h);ctx.setLineDash([]);
    ctx.fillStyle=cam.type==='Smart Camera'?'#d8c35a':'#555';ctx.globalAlpha=.7;ctx.fillRect(-3/state.zoom,-3/state.zoom,6/state.zoom,6/state.zoom);
    ctx.restore();
  }
  function drawSelectedSubCameraViewports(ctx,selected){
    const list=Array.isArray(selected)?selected:[];
    if(!list.length)return;
    for(const node of list){
      const sub=component(node,'subcamera');
      if(!sub)continue;
      const x=Number(sub.camX)||0,y=Number(sub.camY)||0,w=Math.max(1,Number(sub.camSizeX)||320),h=Math.max(1,Number(sub.camSizeY)||180),a=Number(sub.camAngle||0)*Math.PI/180;
      ctx.save();ctx.translate(x,y);ctx.rotate(a);
      ctx.strokeStyle='#fff';ctx.lineWidth=1.5/state.zoom;ctx.setLineDash([8/state.zoom,5/state.zoom]);
      ctx.strokeRect(-w/2,-h/2,w,h);ctx.setLineDash([]);
      ctx.fillStyle='#fff';ctx.globalAlpha=.85;ctx.fillRect(-3/state.zoom,-3/state.zoom,6/state.zoom,6/state.zoom);
      ctx.restore();
    }
  }
  function roundRectPath(ctx,x,y,w,h,r){r=Array.isArray(r)?r:[r,r,r,r];const [tl,tr,br,bl]=r.map(v=>Math.max(0,Number(v)||0));const max=Math.min(Math.abs(w)/2,Math.abs(h)/2);const a=Math.min(tl,max),b=Math.min(tr,max),c=Math.min(br,max),d=Math.min(bl,max);ctx.beginPath();ctx.moveTo(x+a,y);ctx.lineTo(x+w-b,y);ctx.quadraticCurveTo(x+w,y,x+w,y+b);ctx.lineTo(x+w,y+h-c);ctx.quadraticCurveTo(x+w,y+h,x+w-c,y+h);ctx.lineTo(x+d,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-d);ctx.lineTo(x,y+a);ctx.quadraticCurveTo(x,y,x+a,y);ctx.closePath();}
  function findCanvasSource(canvasComp){
    const source=String(canvasComp?.source||'');
    if(source==='main')return {type:'main',key:'main',node:null,sub:null};
    if(!source)return null;
    const found=allNodes().find(({node})=>String(node.id)===source&&component(node,'subcamera'));
    if(!found)return null;
    return {type:'subcamera',key:String(found.node.id),node:found.node,sub:component(found.node,'subcamera')};
  }
  function drawCanvasFrame(ctx,canvasComp,sourceSurface=null){
    const p=canvasComp.position||[0,0],w=Math.max(1,Number(canvasComp.width)||320),h=Math.max(1,Number(canvasComp.height)||180),sx=Math.abs(Number(canvasComp.scale?.[0]??1)||1),sy=Math.abs(Number(canvasComp.scale?.[1]??1)||1);
    const x=Number(p[0]||0),y=Number(p[1]||0);
    ctx.save();ctx.translate(x,y);ctx.scale(sx,sy);
    const bg=colorCss(canvasComp.bgCol,'#101010');ctx.fillStyle=bg;ctx.fillRect(-w/2,-h/2,w,h);
    if(sourceSurface){
      const sw=Math.max(1,sourceSurface.width||w),sh=Math.max(1,sourceSurface.height||h);
      const mode=String(canvasComp.render||'windowboxing').toLowerCase();
      const fit=mode==='stretch'?0:mode==='crop'?Math.max(w/sw,h/sh):Math.min(w/sw,h/sh);
      let dw=w,dh=h,dx=-w/2,dy=-h/2;
      if(mode!=='stretch'){dw=sw*fit;dh=sh*fit;dx=-dw/2;dy=-dh/2;}
      ctx.save();ctx.beginPath();ctx.rect(-w/2,-h/2,w,h);ctx.clip();ctx.imageSmoothingEnabled=canvasComp.pixelated!==false?false:true;ctx.imageSmoothingQuality=canvasComp.pixelated!==false?'nearest':'low';ctx.drawImage(sourceSurface,dx,dy,dw,dh);ctx.restore();
    }
    ctx.strokeStyle=sourceSurface?'rgba(255,255,255,.72)':'rgba(255,255,255,.32)';ctx.lineWidth=1/Math.max(1,Math.abs(sx));ctx.strokeRect(-w/2,-h/2,w,h);
    if(!sourceSurface){
      ctx.fillStyle='rgba(255,255,255,.55)';ctx.font='12px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      const source=String(canvasComp.source||'');ctx.fillText(source==='main'?'Main Cam':source?'Sub Camera':'Canvas',0,0);
    }
    ctx.restore();
  }
  // Scroll offsets (content-space px) per Input component; follows the caret, and the mouse wheel in Play.
  const inputScrollStore=new WeakMap();
  function inputScrollFor(input){let st=inputScrollStore.get(input);if(!st){st={x:0,y:0};inputScrollStore.set(input,st);}return st;}
  function drawEditorInputVisual(ctx,input,node){
    if(!ctx||!input)return;
    let saved=false;
    try{
      const pos=Array.isArray(input.position)?input.position:[0,0];
      const scale=Array.isArray(input.scale)?input.scale:[1,1];
      const w=Math.max(1,Number(input.width)||260),h=Math.max(1,Number(input.height)||48),pad=Math.max(0,Number(input.padding)||0);
      const sx=Number.isFinite(Number(scale[0]))?Number(scale[0]):1,sy=Number.isFinite(Number(scale[1]))?Number(scale[1]):1;
      const fontSize=Math.max(1,Number(input.fontSize)||24);
      const justify=['Left','Center','Right'].includes(input.justify)?input.justify:'Left';
      const align=['Top','Center','Bottom'].includes(input.align)?input.align:'Center';
      const multiline=!!input.multiline;
      const display=String(input.txt??'')||String(input.placeholder??'');
      const lines=(multiline?display.split('\n'):[display.replace(/\n/g,' ')]).slice(0,2048);
      const lineH=fontSize*1.25,maxW=Math.max(1,w-pad*2),contentH=Math.max(1,h-pad*2);
      const cx0=-w/2+pad,cy0=-h/2+pad;
      ctx.save();saved=true;
      ctx.translate(Number(pos[0])||0,Number(pos[1])||0);
      ctx.scale(sx,sy);
      roundRectPath(ctx,-w/2,-h/2,w,h,input.borderRadius||0);
      ctx.fillStyle=colorCss(input.bgCol,'#202020');ctx.fill();
      const outline=Number(input.outlineWidth)||0;
      if(outline>0){ctx.strokeStyle=colorCss(input.outlineCol,'#fff');ctx.lineWidth=outline;ctx.stroke();}
      ctx.font=`${fontSize}px ${String(input.fontFamily||'sans-serif')}`;
      ctx.textAlign='left';ctx.textBaseline='middle';
      // Live editor state (Play only): selection + caret come from the hidden DOM element.
      const ed=node&&state.runtime?.running?state.runtime.textInputEditors?.get?.(node.id):null;
      const focused=!!(ed?.el&&document.activeElement===ed.el);
      let vlines=null,s0=0,s1=0;
      if(focused){const val=String(ed.el.value??'');s0=ed.el.selectionStart??val.length;s1=ed.el.selectionEnd??s0;vlines=multiline?val.split('\n'):[val];}
      const widths=lines.map(l=>ctx.measureText(l).width);
      let widest=0;for(const v of widths)if(v>widest)widest=v;
      if(vlines)for(const l of vlines){const v=ctx.measureText(l).width;if(v>widest)widest=v;}
      const contentW=Math.max(maxW,widest+2);
      const lineCount=Math.max(1,vlines?Math.max(lines.length,vlines.length):lines.length),textH=lineCount*lineH;
      const extra=Math.max(0,contentH-textH);
      const topOffset=align==='Top'?0:(align==='Bottom'?extra:extra/2);
      const offFor=wd=>justify==='Left'?0:(justify==='Right'?contentW-wd:(contentW-wd)/2);
      // Caret / selection geometry in content space (before scrolling).
      let caret=null;const sel=[];
      if(vlines){
        const a=Math.min(s0,s1),b=Math.max(s0,s1);
        let off=0,found=false;
        for(let i=0;i<vlines.length;i++){
          const ln=vlines[i],ls=off,le=off+ln.length;off=le+1;
          const lw=ctx.measureText(ln).width,l0=offFor(lw),yy=topOffset+i*lineH;
          if(a!==b&&b>ls&&a<=le){
            const sa=Math.max(a,ls)-ls,sb=Math.min(b,le)-ls;
            const x0=l0+ctx.measureText(ln.slice(0,sa)).width,x1=l0+ctx.measureText(ln.slice(0,sb)).width;
            sel.push([x0,yy,Math.max(2,x1-x0),lineH]);
          }
          if(!found&&s0<=le){caret={x:l0+ctx.measureText(ln.slice(0,s0-ls)).width,y:yy};found=true;}
        }
        if(!found){const ln=vlines.at(-1)||'';caret={x:offFor(ctx.measureText(ln).width)+ctx.measureText(ln).width,y:topOffset+(vlines.length-1)*lineH};}
      }
      // Scroll: keep the caret inside the visible content box, clamp to content size.
      const st=inputScrollFor(input),maxSX=Math.max(0,contentW-maxW),maxSY=Math.max(0,textH-contentH);
      if(caret){
        if(caret.x-st.x>maxW-1)st.x=caret.x-maxW+1;
        if(caret.x-st.x<0)st.x=caret.x;
        if(caret.y+lineH-st.y>contentH)st.y=caret.y+lineH-contentH;
        if(caret.y-st.y<0)st.y=caret.y;
      }
      st.x=clamp(st.x,0,maxSX);st.y=clamp(st.y,0,maxSY);
      // Everything below is clipped to the padded content box so text/caret never leave the container.
      ctx.save();
      ctx.beginPath();ctx.rect(cx0,cy0,maxW,contentH);ctx.clip();
      ctx.translate(cx0-st.x,cy0-st.y);
      ctx.fillStyle='rgba(80,140,255,.45)';
      for(const r of sel)ctx.fillRect(r[0],r[1],r[2],r[3]);
      ctx.globalAlpha=String(input.txt??'')?1:.58;
      ctx.fillStyle=colorCss(input.fgCol,'#fff');
      for(let i=0;i<lines.length;i++){
        const y=topOffset+i*lineH+lineH/2;
        if(y+lineH<st.y||y-lineH>st.y+contentH)continue;
        ctx.fillText(lines[i],offFor(widths[i]),y);
      }
      ctx.globalAlpha=1;
      if(caret&&s0===s1&&Math.floor(performance.now()/530)%2===0){
        ctx.fillStyle=colorCss(input.fgCol,'#fff');ctx.fillRect(caret.x-.75,caret.y+2,1.5,Math.max(2,lineH-4));
      }
      ctx.restore();
    }catch{
      // Input is an editor visual only; a malformed legacy value must never stop the node/sprite render.
      if(!saved){try{ctx.save();saved=true;}catch{}}
    }finally{if(saved)try{ctx.restore();}catch{}}
  }

  // ---- Shared sprite fitting / texture tiling (used by editor AND runtime) ----
  // Crop: keep aspect ratio, fill the box, centre, cut off the overflow. Stretch: fill exactly.
  function spriteDrawFitted(c,img,dx,dy,dw,dh,scaleType){
    const iw=img.naturalWidth,ih=img.naturalHeight;
    if(!(dw>0&&dh>0&&iw>0&&ih>0))return;
    if(scaleType==='Crop'){
      const fit=Math.max(dw/iw,dh/ih),sw=dw/fit,sh=dh/fit;
      c.drawImage(img,(iw-sw)/2,(ih-sh)/2,sw,sh,dx,dy,dw,dh);
    }else c.drawImage(img,dx,dy,dw,dh);
  }
  const spriteTileCache=new WeakMap();
  // Builds ONE tile (Texture Size) with Scale Type + modulate applied, plus a repeating pattern for it.
  function spriteTileEntry(img,tileW,tileH,scaleType,modulate,strength,pixelated){
    const key=[tileW,tileH,scaleType,modulate,strength,pixelated?1:0,img.naturalWidth,img.naturalHeight].join('|');
    let list=spriteTileCache.get(img);if(!list){list=new Map();spriteTileCache.set(img,list);}
    let e=list.get(key);if(e)return e;
    if(list.size>8)list.clear();
    const oversample=Math.max(1,Math.ceil(img.naturalWidth/tileW),Math.ceil(img.naturalHeight/tileH));
    let cw=Math.max(1,Math.round(tileW*oversample)),ch=Math.max(1,Math.round(tileH*oversample));
    const cap=2048,k=Math.min(1,cap/cw,cap/ch);cw=Math.max(1,Math.round(cw*k));ch=Math.max(1,Math.round(ch*k));
    const tile=document.createElement('canvas');tile.width=cw;tile.height=ch;
    const tc=tile.getContext('2d');
    tc.imageSmoothingEnabled=!pixelated;tc.imageSmoothingQuality=pixelated?'low':'high';
    spriteDrawFitted(tc,img,0,0,cw,ch,scaleType);
    if(modulate&&modulate!=='#FFFFFFFF'&&strength>0){
      // Match Sprite Editor modulation: lerp every RGBA channel between the original
      // pixel and (original * modulationColor). This preserves the same alpha math.
      try{
        const rgba=tc.getImageData(0,0,cw,ch),d=rgba.data;let tint=[1,1,1,1];
        try{tint=parseColor(modulate);}catch{}
        const amount=clamp(Number(strength)||0,0,1),fr=1-amount+clamp(tint[0],0,1)*amount,fg=1-amount+clamp(tint[1],0,1)*amount,fb=1-amount+clamp(tint[2],0,1)*amount,fa=1-amount+clamp(tint[3],0,1)*amount;
        for(let i=0;i<d.length;i+=4){d[i]=Math.round(d[i]*fr);d[i+1]=Math.round(d[i+1]*fg);d[i+2]=Math.round(d[i+2]*fb);d[i+3]=Math.round(d[i+3]*fa);}
        tc.putImageData(rgba,0,0);
      }catch{
        // Cross-origin/tainted sources cannot be pixel-read; retain a best-effort tint.
        const tintCanvas=document.createElement('canvas');tintCanvas.width=cw;tintCanvas.height=ch;const xc=tintCanvas.getContext('2d');xc.drawImage(tile,0,0);xc.globalCompositeOperation='source-in';xc.fillStyle=colorCss(modulate,'rgba(255,255,255,1)');xc.fillRect(0,0,cw,ch);tc.globalAlpha=strength;tc.drawImage(tintCanvas,0,0);tc.globalAlpha=1;
      }
    }
    let pattern=null;
    try{pattern=document.createElement('canvas').getContext('2d').createPattern(tile,'repeat');if(pattern&&pattern.setTransform)pattern.setTransform(new DOMMatrix().scale(tileW/cw,tileH/ch));}catch{pattern=null;}
    e={tile,pattern,cw,ch};list.set(key,e);return e;
  }
  // Rasterises the WHOLE textured region once (tiles pixel-aligned, no seams) and caches it.
  // Editor and runtime both blit this exact bitmap, so they cannot render differently.
  function spriteRegionCanvas(img,regionW,regionH,tileW,tileH,sprite,pixelated){
    const strength=clamp(Number(sprite?.strength??1),0,1);
    const e=spriteTileEntry(img,tileW,tileH,sprite?.scaleType==='Crop'?'Crop':'Stretch',sprite?.modulate||'#FFFFFFFF',strength,pixelated);
    if(e.region&&e.regionKey===regionW+'|'+regionH)return e.region;
    const own=e.cw/tileW;
    const k=Math.min(own,4096/regionW,4096/regionH);
    const RW=Math.max(1,Math.round(regionW*k)),RH=Math.max(1,Math.round(regionH*k));
    const rc=document.createElement('canvas');rc.width=RW;rc.height=RH;
    const rx=rc.getContext('2d');rx.imageSmoothingEnabled=!pixelated;
    const cols=Math.ceil(regionW/tileW),rows=Math.ceil(regionH/tileH);
    if(cols*rows<=40000){
      for(let r=0;r<rows;r++){
        const y0=Math.round(r*tileH*k),y1=Math.round((r+1)*tileH*k);
        for(let c=0;c<cols;c++){
          const x0=Math.round(c*tileW*k),x1=Math.round((c+1)*tileW*k);
          if(x0>=RW||y0>=RH)continue;
          rx.drawImage(e.tile,x0,y0,Math.max(1,x1-x0),Math.max(1,y1-y0));
        }
      }
    }else if(e.pattern){
      rx.fillStyle=e.pattern;rx.setTransform(k,0,0,k,0,0);rx.fillRect(0,0,regionW,regionH);
    }
    e.region=rc;e.regionKey=regionW+'|'+regionH;return rc;
  }
  function drawSpriteTexture(ctx,img,x,y,regionW,regionH,tileW,tileH,sprite,pixelated){
    const rc=spriteRegionCanvas(img,regionW,regionH,tileW,tileH,sprite,pixelated);
    // Region origin = top-left of the sprite box; tiles start at (0,0) and repeat every tileW / tileH.
    ctx.drawImage(rc,x,y,regionW,regionH);
  }
  function drawNodeVisual(ctx,node,x,y,sx,sy,angle){
    if(!runtimeNodeVisible(node))return;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle*Math.PI/180);ctx.scale(sx,sy);
    const drawCanvas=canvas=>{
      let surface=null;
      if(state.runtime?.running&&!runtimeSubCameraStack.has(String(canvas.source||''))){try{surface=runtimeCameraSurfaceForCanvas(canvas);}catch{surface=null;}}
      drawCanvasFrame(ctx,canvas,surface);
    };
    const drawText=text=>{
      const p=text.position||[0,0];ctx.save();ctx.translate(Number(p[0]||0),Number(p[1]||0));
      const m=getTextMetrics(node,text,ctx);ctx.font=`${Number(text.fontSize)||32}px ${text.fontFamily||'sans-serif'}`;ctx.textAlign=text.justify==='Left'?'left':text.justify==='Right'?'right':'center';ctx.textBaseline='middle';const left=-m.w/2,top=-m.h/2;
      if(text.bg&&text.bg!=='#00000000'){roundRectPath(ctx,left,top,m.w,m.h,text.border?.radius||[0,0,0,0]);ctx.fillStyle=colorCss(text.bg,'rgba(0,0,0,0)');ctx.fill();}
      if(text.border?.enabled){roundRectPath(ctx,left,top,m.w,m.h,text.border.radius);ctx.strokeStyle=colorCss(text.border.color,'#fff');ctx.lineWidth=Number(text.border.width)||1;ctx.stroke();}
      ctx.fillStyle=colorCss(text.fgcol,'#fff');const lines=String(text.txt||'').split('\n'),lh=(Number(text.fontSize)||32)*1.25;const padX=8;let firstCenter;if(text.align==='Top')firstCenter=top+lh/2;else if(text.align==='Bottom')firstCenter=top+(lines.length-.5)*lh;else firstCenter=-(lines.length-1)*lh/2;const tx=text.justify==='Left'?left+padX:text.justify==='Right'?(-left-padX):0;lines.forEach((line,i)=>ctx.fillText(line,tx,firstCenter+i*lh));ctx.restore();
    };
    const drawColorInput=colorInput=>{
      const p=colorInput.position||[0,0],w=Math.max(1,Number(colorInput.width)||72),h=Math.max(1,Number(colorInput.height)||42),csx=Number(colorInput.scale?.[0]??1)||1,csy=Number(colorInput.scale?.[1]??1)||1;
      ctx.save();ctx.translate(Number(p[0]||0),Number(p[1]||0));ctx.scale(csx,csy);
      roundRectPath(ctx,-w/2,-h/2,w,h,Math.min(8,Math.min(w,h)*.18));ctx.fillStyle=colorCss(colorInput.color,'#FFFFFFFF');ctx.fill();
      ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=1;ctx.stroke();
      ctx.font=`${Math.max(9,Math.min(15,h*.32))}px ui-monospace,SFMono-Regular,Consolas,monospace`;ctx.textAlign='center';ctx.textBaseline='middle';
      let hex=String(colorInput.color||'#FFFFFFFF');try{hex=rgbaToHex(parseColor(hex));}catch{}
      const [r,g,b]=parseColorSafeRgb(colorInput.color||'#FFFFFFFF');ctx.fillStyle=((r*299+g*587+b*114)/1000)<.5?'#fff':'#111';ctx.fillText(hex,0,0);
      ctx.restore();
    };
    const drawSprite=()=>{
      const sprite=component(node,'sprite'),visual=nodeVisualSource(node);
      if(!visual.src)return;
      const img=getAssetImage(visual.src);
      if(!img?.complete||!img.naturalWidth)return;
      const m=spriteLocalGeometry(node);
      const base=m||(()=>{const auto=constrainImageSize(img);return{x:0,y:0,w:auto.w,h:auto.h};})();
      const prevSmooth=ctx.imageSmoothingEnabled,prevAlpha=ctx.globalAlpha;
      const modulate=sprite?.modulate||'#FFFFFFFF';
      const modulateStrength=clamp(Number(sprite?.strength??1),0,1);
      const needsModulate=modulate!=='#FFFFFFFF' && modulateStrength>0;
      if(ctx.imageSmoothingEnabled!==!visual.pixelated)ctx.imageSmoothingEnabled=!visual.pixelated;
      if(!visual.pixelated&&ctx.imageSmoothingQuality!=='low')ctx.imageSmoothingQuality='low';
      ctx.globalAlpha=clamp(Number(sprite?.opacity??1),0,1)*prevAlpha;
      const drawOne=(dx,dy,dw,dh)=>{
        if(!(dw>0&&dh>0))return;
        if(!needsModulate){spriteDrawFitted(ctx,img,dx,dy,dw,dh,sprite?.scaleType);return;}
        const e=spriteTileEntry(img,dw,dh,sprite?.scaleType==='Crop'?'Crop':'Stretch',modulate,modulateStrength,visual.pixelated);
        ctx.drawImage(e.tile,dx,dy,dw,dh);
      };
      if(m){
        const dx=m.x-m.w/2,dy=m.y-m.h/2;
        if(sprite?.renderType==='Texture'){
          const regionW=Math.max(1,Math.abs(Number(m.w)||1)),regionH=Math.max(1,Math.abs(Number(m.h)||1));
          const tile=spriteTextureTile(img,sprite),tileW=tile.w,tileH=tile.h;
          drawSpriteTexture(ctx,img,dx,dy,regionW,regionH,tileW,tileH,sprite,visual.pixelated);
        }else drawOne(dx,dy,m.w,m.h);
      }else drawOne(base.x-base.w/2,base.y-base.h/2,base.w,base.h);
      ctx.globalAlpha=prevAlpha;ctx.imageSmoothingEnabled=prevSmooth;
    };
    const drawProgress=progress=>{
      const p=progress.position||[0,0],w=Math.max(1,Number(progress.width)||1),h=Math.max(1,Number(progress.height)||1),min=Number(progress.min)||0,max=Number(progress.max)||100,val=clamp(Number(progress.value)||0,min,max),ratio=max===min?1:(val-min)/(max-min);
      ctx.save();ctx.translate(Number(p[0]||0),Number(p[1]||0));roundRectPath(ctx,-w/2,-h/2,w,h,progress.cornerRadius||[0,0,0,0]);ctx.fillStyle=colorCss(progress.bgCol,'#303030');ctx.fill();
      const fillW=w*ratio;if(fillW>0){ctx.save();roundRectPath(ctx,-w/2,-h/2,w,h,progress.cornerRadius||[0,0,0,0]);ctx.clip();ctx.fillStyle=colorCss(progress.fillCol,'#fff');if(progress.direction==='right')ctx.fillRect(-w/2+w-fillW,-h/2,fillW,h);else ctx.fillRect(-w/2,-h/2,fillW,h);ctx.restore();}
      if(Number(progress.outline?.size||0)>0){roundRectPath(ctx,-w/2,-h/2,w,h,progress.cornerRadius||[0,0,0,0]);ctx.strokeStyle=colorCss(progress.outline.color,'#000');ctx.lineWidth=Number(progress.outline.size)||1;ctx.stroke();}ctx.restore();
    };

    // components[] is the editor's layer stack. Later-added visual components are
    // painted later, so they naturally sit above every earlier visual component.
    // The Sprite and Animation Sprite entries share one visual source and are drawn once.
    let spriteLayerDrawn=false;
    const components=Array.isArray(node.components)?node.components:[];
    for(const entry of components){
      if(!entry||typeof entry!=='object')continue;
      switch(entry.type){
        case 'canvas': drawCanvas(entry); break;
        case 'text': drawText(entry); break;
        case 'colorinput': drawColorInput(entry); break;
        case 'input': drawEditorInputVisual(ctx,entry,node); break;
        case 'sprite':
        case 'animationsprite':
          if(!spriteLayerDrawn){drawSprite();spriteLayerDrawn=true;}
          break;
        case 'progressbar': drawProgress(entry); break;
      }
    }
    ctx.restore();
  }
  const colliderAlphaCache=new Map();
  function spriteFrameSources(node){const out=[];const sprite=component(node,'sprite'),anim=component(node,'animationsprite');if(sprite){if((sprite.sourceType||'Sprite')==='Animation'&&anim){const a=anim.animations?.find(x=>x.name===sprite.animation)||anim.animations?.[0];(a?.sprites||[]).forEach(f=>{if(f?.src)out.push(f.src);});}else if(sprite.src)out.push(sprite.src);}if(anim&&!out.length){const a=anim.animations?.find(x=>x.name===anim.activeAnimation)||anim.animations?.[0];(a?.sprites||[]).forEach(f=>{if(f?.src)out.push(f.src);});}return [...new Set(out)];}
  function alphaBoundsForSource(src){if(!src)return null;if(colliderAlphaCache.has(src))return colliderAlphaCache.get(src);const img=getAssetImage(src);if(!img?.complete||!img.naturalWidth)return null;try{const oc=document.createElement('canvas'),ox=oc.getContext('2d',{willReadFrequently:true});oc.width=img.naturalWidth;oc.height=img.naturalHeight;ox.drawImage(img,0,0);const d=ox.getImageData(0,0,oc.width,oc.height).data;let minX=oc.width,minY=oc.height,maxX=-1,maxY=-1;for(let y=0;y<oc.height;y++)for(let x=0;x<oc.width;x++)if(d[(y*oc.width+x)*4+3]!==0){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}const b=maxX<0?null:{x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1,nw:oc.width,nh:oc.height};colliderAlphaCache.set(src,b);return b;}catch{return null;}}
  function spriteWrapperSize(node){const frames=spriteFrameSources(node);let union=null,maxW=1,maxH=1;const bounds=[];for(const src of frames){const b=alphaBoundsForSource(src);if(!b)continue;maxW=Math.max(maxW,b.nw);maxH=Math.max(maxH,b.nh);bounds.push(b);}for(const b of bounds){const sx=maxW/b.nw,sy=maxH/b.nh;const part={x:b.x*sx-maxW/2,y:b.y*sy-maxH/2,w:b.w*sx,h:b.h*sy};if(!union)union=part;else{const l=Math.min(union.x,part.x),t=Math.min(union.y,part.y),r=Math.max(union.x+union.w,part.x+part.w),bb=Math.max(union.y+union.h,part.y+part.h);union={x:l,y:t,w:r-l,h:bb-t};}}if(!union)return getNodeVisualSize(node,$('#workplaceCanvas')?.getContext?.('2d'));const visual=getNodeVisualSize(node,$('#workplaceCanvas')?.getContext?.('2d'));const visualMax=Math.max(1,Math.max(visual.w,visual.h));const visualScale=Math.max(1,Math.min(visual.w/maxW,visual.h/maxH));return {w:Math.max(1,union.w*visualScale),h:Math.max(1,union.h*visualScale)};}
  function colliderGeometry(node,c){
    const nt=nodeEffectiveTransform(node)||{position:[0,0],scale:[1,1],angle:[0]};
    const ct=c.transform||{position:[0,0],scale:[1,1],angle:[0]};
    const type=['Rect','Circle','Triangle'].includes(c.shapeType)?c.shapeType:'Rect';
    const base=editorNodeWorldPosition(node),nx=base.x,ny=base.y;
    const nsx=Number(nt.scale?.[0]??1),nsy=Number(nt.scale?.[1]??1),na=Number(nt.angle?.[0]||0)*Math.PI/180;
    const localX=Number(ct.position?.[0]||0)*nsx,localY=Number(ct.position?.[1]||0)*nsy;
    const cos=Math.cos(na),sin=Math.sin(na);
    const x=nx+localX*cos-localY*sin,y=ny+localX*sin+localY*cos;
    const w=90*Math.abs(Number(ct.scale?.[0]??1)*nsx),h=54*Math.abs(Number(ct.scale?.[1]??1)*nsy);
    const size=type==='Circle'?Math.max(w,h):w;
    return {x,y,w:type==='Circle'?size:w,h:type==='Circle'?size:h,angle:na+Number(ct.angle?.[0]||0)*Math.PI/180,type};
  }
  function drawSelectedCollider(ctx,node){
    if(getEditorSettings().showCollider===false)return;
    if(!runtimeNodeVisible(node))return;
    const c=component(node,'collider');if(!c||c.collidable===false)return;
    const g=colliderGeometry(node,c);ctx.save();ctx.translate(g.x,g.y);ctx.rotate(g.angle);
    ctx.strokeStyle='#4b8dff';ctx.fillStyle='rgba(75,141,255,.08)';ctx.lineWidth=2/state.zoom;ctx.setLineDash([6/state.zoom,4/state.zoom]);ctx.beginPath();
    if(g.type==='Circle')ctx.ellipse(0,0,g.w/2,g.h/2,0,0,Math.PI*2);
    else if(g.type==='Triangle'){ctx.moveTo(0,-g.h/2);ctx.lineTo(g.w/2,g.h/2);ctx.lineTo(-g.w/2,g.h/2);ctx.closePath();}
    else ctx.rect(-g.w/2,-g.h/2,g.w,g.h);
    ctx.fill();ctx.stroke();ctx.setLineDash([]);ctx.restore();
  }

  function gizmoTarget(node){const t=component(node,'transform')||{position:[0,0],scale:[1,1],angle:[0]},size=getNodeVisualSize(node,$('#workplaceCanvas').getContext('2d')),pos=editorNodeWorldPosition(node);return {kind:'node',node,component:t,transform:t,center:[pos.x,pos.y],w:Math.max(70,size.w*Math.abs(t.scale?.[0]||1)),h:Math.max(45,size.h*Math.abs(t.scale?.[1]||1)),angle:Number(t.angle?.[0]||0)*Math.PI/180,baseW:size.w,baseH:size.h};}
  function drawGizmo(ctx,node){const g=gizmoTarget(node);ctx.save();ctx.translate(g.center[0],g.center[1]);ctx.rotate(g.angle);ctx.strokeStyle='#e4ca4e';ctx.lineWidth=1.5/state.zoom;ctx.strokeRect(-g.w/2,-g.h/2,g.w,g.h);if(state.mode==='move'||state.mode==='transform'){const handle=66/state.zoom;drawArrow(ctx,0,0,handle,0,'#d85c5c');drawArrow(ctx,0,0,0,-handle,'#67bd67');drawCenter(ctx,'#e4ca4e');}if(state.mode==='scale'||state.mode==='transform'){if(getEditorSettings().scaleGizmo==='Full'){const handles=[[-g.w/2,-g.h/2,'tl'],[0,-g.h/2,'top'],[g.w/2,-g.h/2,'tr'],[-g.w/2,0,'left'],[g.w/2,0,'right'],[-g.w/2,g.h/2,'bl'],[0,g.h/2,'bottom'],[g.w/2,g.h/2,'br']];handles.forEach(([x,y,id])=>drawScaleHandle(ctx,x,y,id));drawCenter(ctx,'#e4ca4e');}else{const handle=66/state.zoom;drawScaleArrowHandle(ctx,handle,0,'right','#d85c5c');drawScaleArrowHandle(ctx,0,-handle,'top','#67bd67');drawCenter(ctx,'#e4ca4e');}}if(state.mode==='rotate'||state.mode==='transform'){const r=58/state.zoom;ctx.beginPath();ctx.arc(0,0,r,-Math.PI*.88,-Math.PI*.12);ctx.stroke();ctx.fillStyle='#e4ca4e';ctx.beginPath();ctx.arc(0,-r,5/state.zoom,0,Math.PI*2);ctx.fill();}ctx.restore();}

  function drawArrow(ctx,x1,y1,x2,y2,color){ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2/state.zoom;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();const ang=Math.atan2(y2-y1,x2-x1);const s=7/state.zoom;ctx.beginPath();ctx.moveTo(x2,y2);ctx.lineTo(x2-Math.cos(ang-.55)*s,y2-Math.sin(ang-.55)*s);ctx.lineTo(x2-Math.cos(ang+.55)*s,y2-Math.sin(ang+.55)*s);ctx.closePath();ctx.fill();ctx.restore();}
  function drawScaleHandle(ctx,x,y){const s=11/state.zoom;ctx.fillStyle='#e4ca4e';ctx.fillRect(x-s/2,y-s/2,s,s);}
  function drawScaleArrowHandle(ctx,x,y,id,color){const s=12/state.zoom;const c=color||'#e4ca4e';ctx.save();ctx.strokeStyle=c;ctx.fillStyle=c;ctx.lineWidth=2/state.zoom;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(x,y);ctx.stroke();ctx.strokeRect(x-s/2,y-s/2,s,s);ctx.fillRect(x-s/3,y-s/3,2*s/3,2*s/3);ctx.restore();}
  function drawCenter(ctx,color){ctx.fillStyle=color;ctx.fillRect(-3/state.zoom,-3/state.zoom,6/state.zoom,6/state.zoom);}

  function drawMultiSelectionGizmo(ctx,nodes){
    const b=selectionBounds(nodes);if(!b)return;
    const mode=state.mode;
    ctx.save();ctx.strokeStyle='#e4ca4e';ctx.lineWidth=1.5/state.zoom;ctx.setLineDash([6/state.zoom,4/state.zoom]);ctx.strokeRect(b.left,b.top,b.w,b.h);ctx.setLineDash([]);
    if(mode==='move'||mode==='transform'){const active=findNode(state.selectedId)||nodes.at(-1),ga=Number(component(active,'transform')?.angle?.[0]||0)*Math.PI/180,handle=66/state.zoom;ctx.save();ctx.translate(b.x,b.y);ctx.rotate(ga);drawArrow(ctx,0,0,handle,0,'#d85c5c');drawArrow(ctx,0,0,0,-handle,'#67bd67');drawCenter(ctx,'#e4ca4e');ctx.restore();}
    if(mode==='scale'||mode==='transform'){if(getEditorSettings().scaleGizmo==='Full'){[[b.left,b.top,'tl'],[b.x,b.top,'top'],[b.right,b.top,'tr'],[b.left,b.y,'left'],[b.right,b.y,'right'],[b.left,b.bottom,'bl'],[b.x,b.bottom,'bottom'],[b.right,b.bottom,'br']].forEach(([x,y,id])=>{drawScaleHandle(ctx,x,y);if(workspace.gizmoDrag?.multi&&workspace.gizmoDrag.type==='scale'&&workspace.gizmoDrag.corner===id){const z=12/state.zoom;ctx.strokeStyle='#fff';ctx.lineWidth=1/state.zoom;ctx.strokeRect(x-z/2-2/state.zoom,y-z/2-2/state.zoom,z+4/state.zoom,z+4/state.zoom);}});drawCenterAt(ctx,b.x,b.y,'#e4ca4e');}else{const active=findNode(state.selectedId)||nodes.at(-1),ga=Number(component(active,'transform')?.angle?.[0]||0)*Math.PI/180,handle=66/state.zoom;ctx.save();ctx.translate(b.x,b.y);ctx.rotate(ga);drawScaleArrowHandle(ctx,handle,0,'right','#d85c5c');drawScaleArrowHandle(ctx,0,-handle,'top','#67bd67');drawCenter(ctx,'#e4ca4e');ctx.restore();}}
    if(mode==='rotate'||mode==='transform'){const active=findNode(state.selectedId)||nodes.at(-1),ga=Number(component(active,'transform')?.angle?.[0]||0)*Math.PI/180,r=58/state.zoom;ctx.save();ctx.translate(b.x,b.y);ctx.rotate(ga);ctx.beginPath();ctx.arc(0,0,r,-Math.PI*.88,-Math.PI*.12);ctx.stroke();ctx.fillStyle='#e4ca4e';ctx.beginPath();ctx.arc(0,-r,5/state.zoom,0,Math.PI*2);ctx.fill();ctx.restore();}
    ctx.restore();
  }
  function drawCenterAt(ctx,x,y,color){ctx.save();ctx.fillStyle=color;ctx.fillRect(x-3/state.zoom,y-3/state.zoom,6/state.zoom,6/state.zoom);ctx.restore();}
  function getSelectionGizmoHit(nodes,world){
    const b=selectionBounds(nodes);if(!b)return null;const mode=state.mode,hit=10/state.zoom,active=findNode(state.selectedId)||nodes.at(-1),ga=Number(component(active,'transform')?.angle?.[0]||0)*Math.PI/180,local=rotatePoint(world.x-b.x,world.y-b.y,-ga);
    if(mode==='scale'||mode==='transform'){if(getEditorSettings().scaleGizmo==='Full'){for(const p of [[-b.w/2,-b.h/2,'tl'],[0,-b.h/2,'top'],[b.w/2,-b.h/2,'tr'],[-b.w/2,0,'left'],[b.w/2,0,'right'],[-b.w/2,b.h/2,'bl'],[0,b.h/2,'bottom'],[b.w/2,b.h/2,'br']])if(Math.hypot(local.x-p[0],local.y-p[1])<hit)return {type:'scale',corner:p[2],gizmoAngle:ga};}else{const handle=66/state.zoom;if(Math.hypot(local.x-handle,local.y)<hit*1.5)return {type:'scale',corner:'right',gizmoAngle:ga};if(Math.hypot(local.x,local.y+handle)<hit*1.5)return {type:'scale',corner:'top',gizmoAngle:ga};}if(mode==='scale'&&Math.hypot(local.x,local.y)<hit*1.5)return {type:'scale',corner:'center',gizmoAngle:ga};}
    if(mode==='rotate'||mode==='transform'){const r=58/state.zoom;if(Math.abs(Math.hypot(local.x,local.y)-r)<hit&&local.y<0)return {type:'rotate',gizmoAngle:ga};}
    if(mode==='move'||mode==='transform'){const mx=66/state.zoom,my=66/state.zoom;if(Math.hypot(local.x,local.y)<=hit*1.25)return {type:'move',axis:'free',gizmoAngle:ga};if(Math.abs(local.y)<hit&&local.x>8/state.zoom&&local.x<mx+hit)return {type:'move',axis:'x',gizmoAngle:ga};if(Math.abs(local.x)<hit&&local.y<-8/state.zoom&&local.y>-my-hit)return {type:'move',axis:'y',gizmoAngle:ga};}
    return null;
  }

  function getGizmoHit(node, world){const g=gizmoTarget(node),dx=world.x-g.center[0],dy=world.y-g.center[1],c=Math.cos(-g.angle),s=Math.sin(-g.angle),lx=dx*c-dy*s,ly=dx*s+dy*c,mode=state.mode;if(mode==='scale'||mode==='transform'){const hit=10/state.zoom;if(getEditorSettings().scaleGizmo==='Full'){for(const p of [[-g.w/2,-g.h/2,'tl'],[0,-g.h/2,'top'],[g.w/2,-g.h/2,'tr'],[-g.w/2,0,'left'],[g.w/2,0,'right'],[-g.w/2,g.h/2,'bl'],[0,g.h/2,'bottom'],[g.w/2,g.h/2,'br']])if(Math.hypot(lx-p[0],ly-p[1])<hit)return {type:'scale',corner:p[2]};}else{const handle=66/state.zoom;if(Math.hypot(lx-handle,ly)<hit*1.5)return {type:'scale',corner:'right'};if(Math.hypot(lx,ly+handle)<hit*1.5)return {type:'scale',corner:'top'};}if(mode==='scale'&&Math.hypot(lx,ly)<hit*1.5)return {type:'scale',corner:'center'};}if(mode==='rotate'||mode==='transform'){const r=58/state.zoom;if(Math.abs(Math.hypot(lx,ly)-r)<10/state.zoom&&ly<0)return {type:'rotate',gizmoAngle:g.angle};}if(mode==='move'||mode==='transform'){const hit=12/state.zoom,mx=66/state.zoom,my=66/state.zoom;if(Math.hypot(lx,ly)<=hit*1.25)return {type:'move',axis:'free',gizmoAngle:g.angle};if(Math.abs(ly)<hit&&lx>8/state.zoom&&lx<mx+hit)return {type:'move',axis:'x',gizmoAngle:g.angle};if(Math.abs(lx)<hit&&ly<-8/state.zoom&&ly>-my-hit)return {type:'move',axis:'y',gizmoAngle:g.angle};}return null;}

  function nodeAt(world){
    const ctx=$('#workplaceCanvas').getContext('2d');for(const {node} of allNodes().slice().reverse()){if(node.type!=='node'||!runtimeNodeVisible(node))continue;const t=component(node,'transform');if(!t)continue;const pos=editorNodeWorldPosition(node);let dx=world.x-pos.x,dy=world.y-pos.y,rad=Number(t.angle?.[0]||0)*Math.PI/180,c=Math.cos(-rad),s=Math.sin(-rad),lx=dx*c-dy*s,ly=dx*s+dy*c,sx=Math.abs(Number(t.scale?.[0]||1)),sy=Math.abs(Number(t.scale?.[1]||1));
      const geo=spriteLocalGeometry(node);
      if(geo){if(Math.abs(lx/sx-geo.x)<=geo.w/2&&Math.abs(ly/sy-geo.y)<=geo.h/2)return node;continue;}
      const size=getNodeVisualSize(node,ctx),bw=Math.max(70,size.w*sx),bh=Math.max(45,size.h*sy);if(Math.abs(lx)<=bw/2&&Math.abs(ly)<=bh/2)return node;}return null;
  }

  function moveMainSelection(delta){const list=visibleTreeItems(),id=state.selectedId,i=list.findIndex(n=>n.id===id);if(!list.length)return;const next=list[clamp((i<0?0:i)+delta,0,list.length-1)];setNodeSelection(next,{});renderAll();}
  function snapSelectedMainNode(){
    const n=selectedNode() || findNode(state.selectedIds?.at(-1));
    if(!n)return status('Select a Node to snap');
    const t=gizmoTarget(n)?.effectiveTransform||gizmoTarget(n)?.transform||component(n,'transform')?.transform||component(n,'transform')||{};
    const p=t.position||n.position||[0,0];
    state.pan.x=-Number(p[0]||0)*state.zoom;state.pan.y=-Number(p[1]||0)*state.zoom;drawWorkplace();status(`Snapped to ${n.name}`);
  }
  function mainNodeContextMenu(node,x,y){
    if(node){if(!state.selectedIds.includes(node.id)){clearNodeSelection(node.id);}else state.selectedId=node.id;renderSelectionTree();renderComponentPanel();drawWorkplace();}
    const many=topLevelSelectedItems().length>1;
    showContextMenu([
      ...(many?[{label:`${topLevelSelectedItems().length} selected`,icon:'selectall',disabled:true}]:[]),
      {label:'Cut',icon:'cut',shortcut:window.UIXKeyBinds?.shortcutFor('cut','editor'),disabled:!topLevelSelectedItems().length,action:()=>cutNode()},
      {label:'Copy',icon:'copy',shortcut:window.UIXKeyBinds?.shortcutFor('copy','editor'),disabled:!topLevelSelectedItems().length,action:()=>copyNode()},
      {label:'Paste',icon:'paste',shortcut:window.UIXKeyBinds?.shortcutFor('paste','editor'),disabled:!state.nodeClipboard,action:()=>pasteNode()},
      {label:'Duplicate',icon:'duplicate',shortcut:window.UIXKeyBinds?.shortcutFor('duplicate','editor'),disabled:!topLevelSelectedItems().length,action:()=>duplicateNodes()},
      {label:'Delete',icon:'delete',shortcut:window.UIXKeyBinds?.shortcutFor('delete','editor'),disabled:!topLevelSelectedItems().length,action:()=>deleteSelectedNodes()},
      {label:'Snap to Node',icon:'snap',shortcut:window.UIXKeyBinds?.shortcutFor('snap','editor'),disabled:!selectedNode(),action:()=>snapSelectedMainNode()},
      {label:'Select All',icon:'selectall',shortcut:window.UIXKeyBinds?.shortcutFor('selectAll','editor'),action:()=>window.UIXKeyBinds?.runCommand?.('selectAll',{scope:'editor'})},
      ...(node?[{label:`Select All - ${node.name}`,icon:'selectall',action:()=>selectAllNodesWithName(node.name)}]:[]),
      {label:'Deselect All',icon:'selectall',shortcut:window.UIXKeyBinds?.shortcutFor('deselectAll','editor'),action:()=>window.UIXKeyBinds?.runCommand?.('deselectAll',{scope:'editor'})},
      {label:'Add Node',icon:'node',action:()=>addNode()},
      ...(node?[{label:'? Documentation',icon:'help',action:()=>openDocumentation(node.name)}]:[])
    ],x,y);
  }

  function editorTransformStep(){
    const value=Math.max(0,Number(getEditorSettings().moveScaleSnap)||0);
    return value>0?value:1;
  }

  function editorRotateStep(){
    const value=Math.max(0,Number(getEditorSettings().rotateSnap)||0);
    return value>0?value:1;
  }

  function nudgeSelectedNodes(dxUnits,dyUnits){
    if(state.mode!=='move')return false;
    const nodes=selectedSceneNodes();
    if(!nodes.length)return false;
    const step=editorTransformStep();
    const dx=Number(dxUnits||0)*step,dy=Number(dyUnits||0)*step;
    pushHistory('Move Node');
    nodes.forEach(n=>{
      const t=component(n,'transform');
      if(!t)return;
      const px=Number(t.position?.[0]||0),py=Number(t.position?.[1]||0);
      t.position=[Number((px+dx).toFixed(12)),Number((py+dy).toFixed(12))];
    });
    renderComponentPanel();
    requestWorkplaceDraw();
    return true;
  }

  function rotateSelectedNodesBy(direction){
    if(state.mode!=='rotate')return false;
    const nodes=selectedSceneNodes();
    if(!nodes.length)return false;
    const delta=Number(direction||0)*editorRotateStep();
    const unified=getEditorSettings().multiSelectionUnifiedEditing!==false;
    const bounds=nodes.length>1&&unified?selectionBounds(nodes):null;
    pushHistory('Rotate Node');
    if(bounds){
      const rad=delta*Math.PI/180;
      nodes.forEach(n=>{
        const t=component(n,'transform');
        if(!t)return;
        const px=Number(t.position?.[0]||0),py=Number(t.position?.[1]||0);
        const q=rotatePoint(px-bounds.x,py-bounds.y,rad);
        t.position=[Number((bounds.x+q.x).toFixed(12)),Number((bounds.y+q.y).toFixed(12))];
        t.angle=[Number((Number(t.angle?.[0]||0)+delta).toFixed(12))];
      });
    }else{
      nodes.forEach(n=>{
        const t=component(n,'transform');
        if(t)t.angle=[Number((Number(t.angle?.[0]||0)+delta).toFixed(12))];
      });
    }
    renderComponentPanel();
    requestWorkplaceDraw();
    return true;
  }

  function enableWorkplace(){
    const canvas=$('#workplaceCanvas');const pointers=new Map();let pinch=null;
    const startPan=e=>{workspace.panDrag={x:e.clientX,y:e.clientY,panX:state.pan.x,panY:state.pan.y};canvas.setPointerCapture(e.pointerId);$('#workplace').classList.add('panning');};
    canvas.addEventListener('pointerdown',e=>{
      if(state.runtime.running)return;if(e.pointerType==='mouse'&&e.button!==0)return;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pointers.size===2){const[a,b]=[...pointers.values()];pinch={lastDistance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),lastMidX:(a.x+b.x)/2,lastMidY:(a.y+b.y)/2};workspace.panDrag=null;workspace.joystickDrag=null;workspace.gizmoDrag=null;return;}
      const rect=canvas.getBoundingClientRect(),world=screenToWorld(e.clientX,e.clientY),joystickHit=joystickAtEditorPoint(world,rect);
      if(joystickHit){
        state.selectedId=joystickHit.j.id;
        const cam=cameraEditorFrame(),offsetLocal=inverseRotatePoint(world.x-joystickHit.r.x,world.y-joystickHit.r.y,cam.angle);workspace.joystickDrag={joystick:joystickHit.j,offsetX:offsetLocal.x,offsetY:offsetLocal.y,historyPushed:false};
        canvas.setPointerCapture(e.pointerId);renderSelectionTree();renderComponentPanel();drawWorkplace();return;
      }
      const worldPoint=screenToWorld(e.clientX,e.clientY),selectionMods=resolvedEditorModifiers(e),selectionIntent=selectionMods.shiftKey||selectionMods.ctrlKey||selectionMods.metaKey||state.multiSelectionMode,selectedNodes=selectedSceneNodes();
      const nodeUnderPointer=nodeAt(worldPoint);
      // A modifier selection gesture must win over the gizmo. This is important in Chrome/WebView,
      // where a Ctrl/Shift click can otherwise enter a drag path before the canvas selection runs.
      if(!selectionIntent){
        if(selectedNodes.length>1){const giz=getSelectionGizmoHit(selectedNodes,worldPoint);if(giz){workspace.gizmoDrag={multi:true,nodes:selectedNodes.slice(),type:giz.type,axis:giz.axis,corner:giz.corner,gizmoAngle:Number(giz.gizmoAngle||0),startWorld:world,startPointerX:e.clientX,startPointerY:e.clientY,startTransforms:Object.fromEntries(selectedNodes.map(n=>[n.id,clone(component(n,'transform')||{})])),startBounds:selectionBounds(selectedNodes),historyPushed:false,settings:getEditorSettings()};canvas.setPointerCapture(e.pointerId);return;}}
        const selected=selectedNode();
        if(selected){const giz=getGizmoHit(selected,worldPoint);if(giz){{const target=gizmoTarget(selected);workspace.gizmoDrag={node:selected,type:giz.type,axis:giz.axis,corner:giz.corner,gizmoAngle:Number(giz.gizmoAngle||target.angle||0),startWorld:world,startPointerX:e.clientX,startPointerY:e.clientY,startTransform:clone(target.transform)};}canvas.setPointerCapture(e.pointerId);return;}}
      }
      if(nodeUnderPointer){setNodeSelection(nodeUnderPointer,selectionMods);renderSelectionTree();renderComponentPanel();drawWorkplace();status(state.selectedIds.length>1?`${state.selectedIds.length} items selected`:`Selected ${nodeUnderPointer.name}`);return;}
      if(state.multiSelectionMode){
        clearTimeout(longPressTimer);startPan(e);return;
      }
      if(selectionMods.shiftKey||selectionMods.ctrlKey||selectionMods.metaKey){
        clearTimeout(longPressTimer);return;
      }
      // Empty workspace is a pan surface, not a selection-clearing surface.
      // Keep the current Inspector target until another actual node is selected.
      clearTimeout(longPressTimer);startPan(e);
    });
    canvas.addEventListener('pointermove',e=>{
      if(pointers.has(e.pointerId))pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pointers.size>=2&&pinch){
        const [a,b]=[...pointers.values()],midX=(a.x+b.x)/2,midY=(a.y+b.y)/2,dist=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
        const before=screenToWorld(pinch.lastMidX,pinch.lastMidY),rect=canvas.getBoundingClientRect();
        state.zoom=clamp(state.zoom*(dist/pinch.lastDistance),.2,5);
        state.pan.x=(midX-rect.left-rect.width/2)-before.x*state.zoom;
        state.pan.y=(midY-rect.top-rect.height/2)-before.y*state.zoom;
        pinch.lastDistance=dist;pinch.lastMidX=midX;pinch.lastMidY=midY;requestWorkplaceDraw();return;
      }
      if(workspace.joystickDrag){
        if(!workspace.joystickDrag.historyPushed){beginHistoryTransaction('Move Joystick');workspace.joystickDrag.historyPushed=true;}
        const j=workspace.joystickDrag.joystick,world=screenToWorld(e.clientX,e.clientY),cam=cameraEditorFrame();
        const local=inverseRotatePoint(world.x-cam.x,world.y-cam.y,cam.angle);const w=Math.max(1,Number(j.size?.[0]||110)),h=Math.max(1,Number(j.size?.[1]||110));
        const localX=local.x-workspace.joystickDrag.offsetX,localY=local.y-workspace.joystickDrag.offsetY;
        j.position.left=Math.round(clamp(localX+cam.w/2-w/2,0,Math.max(0,cam.w-w)));j.position.top=Math.round(clamp(localY+cam.h/2-h/2,0,Math.max(0,cam.h-h)));j.position.right=null;j.position.bottom=null;requestWorkplaceDraw();return;
      }
      if(workspace.gizmoDrag){updateGizmoDrag(e);return;}
      if(workspace.panDrag){state.pan.x=workspace.panDrag.panX+e.clientX-workspace.panDrag.x;state.pan.y=workspace.panDrag.panY+e.clientY-workspace.panDrag.y;requestWorkplaceDraw();}
    });
    const end=e=>{
      if(e?.pointerId!==undefined)pointers.delete(e.pointerId);if(pointers.size<2)pinch=null;
      if(workspace.joystickDrag){endHistoryTransaction();workspace.joystickDrag=null;renderComponentPanel();}
      if(workspace.gizmoDrag){endHistoryTransaction();workspace.gizmoDrag=null;renderComponentPanel();}
      workspace.panDrag=null;$('#workplace').classList.remove('panning');
    };
    canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
    canvas.addEventListener('wheel',e=>{e.preventDefault();const rect=canvas.getBoundingClientRect(),before=screenToWorld(e.clientX,e.clientY),next=clamp(state.zoom*Math.exp(-e.deltaY*.0012),.2,5);state.zoom=next;const screenAfter=worldToScreen(before.x,before.y);state.pan.x+=e.clientX-rect.left-screenAfter.x;state.pan.y+=e.clientY-rect.top-screenAfter.y;drawWorkplace();},{passive:false});
    canvas.addEventListener('dblclick',()=>{state.pan={x:0,y:0};state.zoom=1;drawWorkplace();});
    canvas.addEventListener('contextmenu',e=>{e.preventDefault();const world=screenToWorld(e.clientX,e.clientY),node=nodeAt(world);mainNodeContextMenu(node,e.clientX,e.clientY);});
    // Resize handling is centralized in installWorkplaceResizeObserver().
  }

  function updateGizmoDrag(e){
    const d=workspace.gizmoDrag;
    if(!d)return;
    if(!d.historyPushed){beginHistoryTransaction(d.type==='move'?'Move Node':d.type==='rotate'?'Rotate Node':'Scale Node');d.historyPushed=true;}
    if(d.multi)return updateMultiGizmoDrag(e);
    const n=d.node,g=gizmoTarget(n),t=g.transform,current=screenToWorld(e.clientX,e.clientY),dx=current.x-d.startWorld.x,dy=current.y-d.startWorld.y,settings=d.settings||getEditorSettings(),snap=Math.max(0,Number(settings.moveScaleSnap)||0),rotateSnap=Math.max(0,Number(settings.rotateSnap)||0);
    if(d.type==='move'){
      const ga=Number(d.gizmoAngle||g.angle||0),local=rotatePoint(dx,dy,-ga);let lx=local.x,ly=local.y;if(d.axis==='x')ly=0;if(d.axis==='y')lx=0;if(snap>0){if(d.axis!=='y')lx=snapEditorValue(lx,snap);if(d.axis!=='x')ly=snapEditorValue(ly,snap);}const worldDelta=rotatePoint(lx,ly,ga),startPos=editorNodeWorldPositionFromTransform(n,d.startTransform),next=editorWorldPositionToTransformPosition(n,{x:startPos.x+worldDelta.x,y:startPos.y+worldDelta.y}),px=next.x,py=next.y;t.position=[Number(snapEditorValue(px,snap).toFixed(12)),Number(snapEditorValue(py,snap).toFixed(12))];
    }else if(d.type==='rotate'){
      const r=$('#workplaceCanvas').getBoundingClientRect(),center=worldToScreen(g.center[0],g.center[1]),cx=r.left+center.x,cy=r.top+center.y,startA=Math.atan2(d.startPointerY-cy,d.startPointerX-cx),nowA=Math.atan2(e.clientY-cy,e.clientX-cx);
      const raw=d.startTransform.angle[0]+(nowA-startA)*180/Math.PI;t.angle=[rotateSnap?snapEditorValue(raw,rotateSnap):raw];
    }else if(d.type==='scale'){
      const a=g.angle,L=rotatePoint(dx,dy,-a),baseX=Math.max(1,g.baseW),baseY=Math.max(1,g.baseH),left=['left','tl','bl'].includes(d.corner),right=['right','tr','br'].includes(d.corner),top=['top','tl','tr'].includes(d.corner),bottom=['bottom','bl','br'].includes(d.corner),sx=Number(d.startTransform.scale?.[0]??1),sy=Number(d.startTransform.scale?.[1]??1);
      let nx=sx,ny=sy;
      if(d.corner==='center'){
        const currentW=Math.max(1,g.w),currentH=Math.max(1,g.h);
        const useX=Math.abs(L.x/currentW)>=Math.abs(L.y/currentH);
        const factor=1+(useX?(L.x/currentW):(L.y/currentH))*2;
        nx=sx*factor;ny=sy*factor;
      }else if(d.corner==='left'||d.corner==='right') nx=sx+(L.x/baseX)*(right?1:-1)*2;
      else if(d.corner==='top'||d.corner==='bottom') ny=sy+(L.y/baseY)*(bottom?1:-1)*2;
      else {
        const rawX=sx+(L.x/baseX)*(right?1:-1)*2,rawY=sy+(L.y/baseY)*(bottom?1:-1)*2;
        const fx=rawX/sx,fy=rawY/sy;
        const factor=Math.abs(fx-1)>=Math.abs(fy-1)?fx:fy;
        nx=sx*factor;ny=sy*factor;
      }
      nx=Math.max(0.01,nx);ny=Math.max(0.01,ny);
      if(snap>0&&d.corner!=='left'&&d.corner!=='right'&&d.corner!=='top'&&d.corner!=='bottom'){const dominant=Math.abs(nx-sx)>=Math.abs(ny-sy)?'x':'y';if(dominant==='x'){nx=snapEditorValue(nx,snap);ny=Math.max(0.01,sx!==0?sy*(nx/sx):ny);}else{ny=snapEditorValue(ny,snap);nx=Math.max(0.01,sy!==0?sx*(ny/sy):nx);}}else{nx=snapEditorValue(nx,snap);ny=snapEditorValue(ny,snap);}
      t.scale[0]=Number(nx.toFixed(12));t.scale[1]=Number(ny.toFixed(12));
    }
    requestWorkplaceDraw();
  }

  let assetImageHost=null;
  function ensureAssetImageHost(){
    if(assetImageHost&&document.contains(assetImageHost))return assetImageHost;
    assetImageHost=document.createElement('div');
    assetImageHost.id='uixAssetImageHost';
    assetImageHost.setAttribute('aria-hidden','true');
    Object.assign(assetImageHost.style,{position:'fixed',left:'0',top:'0',width:'1px',height:'1px',overflow:'hidden',pointerEvents:'none',opacity:'0.001',zIndex:'2147483647'});
    document.body.append(assetImageHost);
    return assetImageHost;
  }
  function applyAssetImage(src){
    if(!src)return null;
    if(assetImageCache.has(src))return assetImageCache.get(src);
    const img=new Image();
    img.decoding='async';
    img.loading='eager';
    img.setAttribute('aria-hidden','true');
    Object.assign(img.style,{width:'1px',height:'1px',display:'block',pointerEvents:'none'});
    try{ensureAssetImageHost().append(img);}catch{}
    img.onload=()=>{
      imageSizeCache.delete(img);
      colliderAlphaCache.delete(src);
      state.ui.editorVisualCacheRevision=(Number(state.ui.editorVisualCacheRevision)||0)+1;
      if(state.runtime?.renderBodies){
        state.runtime.renderBodies.forEach(body=>{if(body?._renderCache)body._renderCache=null;});
      }
      drawWorkplace();
    };
    img.onerror=()=>{try{img.remove();}catch{};};
    assetImageCache.set(src,img);
    img.src=src;
    return img;
  }
  const getAssetImage=applyAssetImage;

  // ---------------- Modals / menus ----------------
  function refreshModalBackdrop(){const any=$$('.modal').some(m=>!m.hidden);$('#modalBackdrop').hidden=!any;}
  function syncModalLayerState(){document.documentElement.classList.toggle('uix-modal-open',modalStack.length>0);}
  function showModal(modal){if(!modal)return;closeMenus();closeContextMenu();modal.hidden=false;modalStack=modalStack.filter(id=>id!==modal.id);modalStack.push(modal.id);modal.style.zIndex=String(200010+modalStack.length);modal.classList.add('modal-stack-active');refreshModalBackdrop();syncModalLayerState();}
  function hideAllModals(){closeContextMenu();$$('.modal').forEach(x=>x.hidden=true);$('#modalBackdrop').hidden=true;modalStack=[];syncModalLayerState();}
  function closeModal(target=null){const modal=typeof target==='string'?$('#'+target):target||$('#'+modalStack.at(-1));if(!modal)return;modal.hidden=true;modal.classList.remove('modal-stack-active');modalStack=modalStack.filter(id=>id!==modal.id);if(modal.id==='expressionModal')state.script.editingInput=null;if(modal.id==='scriptModal'){saveScriptViewport();resetScriptCanvasInteraction?.();}refreshModalBackdrop();const topId=modalStack.at(-1),top=topId?$('#'+topId):null;if(top)top.style.zIndex=String(200010+modalStack.length);syncModalLayerState();if(modal.dataset.removeOnClose==='true')queueMicrotask(()=>modal.remove());}
  function closeMenus(){ $$('.context-menu.open').forEach(x=>{x.classList.remove('open');x.style.display='';x.style.visibility='';x.style.left='';x.style.top='';});if(activeSelectMenu){activeSelectMenu.remove();activeSelectMenu=null;}if(activeNativeSelect){activeNativeSelect.select.setAttribute('aria-expanded','false');activeNativeSelect.menu.remove();activeNativeSelect=null;}$$('.select-menu').forEach(x=>{x.hidden=true;if(x.classList.contains('floating-select-menu'))x.remove();}); }
  function toggleMenu(id,anchor=null){const m=$('#'+id);if(!m)return;const open=!m.classList.contains('open');closeMenus();if(open){m.classList.add('open');positionMenu(m,anchor||m.previousElementSibling||m.parentElement);}}
  function hideMenuElement(menu){if(!menu)return;menu.classList.remove('open');menu.style.display='';menu.style.visibility='';menu.style.left='';menu.style.top='';}
  function toggleSubMenu(id,anchor){const m=$('#'+id);if(!m)return;const open=!m.classList.contains('open');$$('.context-menu.nested-menu').forEach(x=>{if(x!==m)hideMenuElement(x);});if(!open){hideMenuElement(m);return;}m.classList.add('open');positionSubMenu(m,anchor);}
  function positionMenu(menu,anchor){menu.style.position='fixed';menu.style.visibility='hidden';menu.style.display='block';const ar=anchor?.getBoundingClientRect?.()||{left:0,right:0,top:0,bottom:0},mr=menu.getBoundingClientRect(),pad=6;let left=ar.left,top=ar.bottom+2;if(top+mr.height>innerHeight-pad)top=ar.top-mr.height-2;if(left+mr.width>innerWidth-pad)left=innerWidth-mr.width-pad;if(left<pad)left=pad;if(top<pad)top=pad;menu.style.left=`${left}px`;menu.style.top=`${top}px`;menu.style.visibility='visible';}
  function positionSubMenu(menu,anchor){menu.style.position='fixed';menu.style.visibility='hidden';menu.style.display='block';const ar=anchor.getBoundingClientRect(),mr=menu.getBoundingClientRect(),pad=6;let left=ar.right+2,top=ar.top;if(left+mr.width>innerWidth-pad)left=ar.left-mr.width-2;if(top+mr.height>innerHeight-pad)top=innerHeight-mr.height-pad;if(top<pad)top=pad;menu.style.left=`${Math.max(pad,left)}px`;menu.style.top=`${top}px`;menu.style.visibility='visible';}
  function openDocumentation(query=''){
    const value=String(query??'').trim();
    const frame=$('#helpFrame');
    if(!frame)return;
    const url=new URL('./help/index.html',location.href);
    if(value)url.searchParams.set('search',value); else url.searchParams.delete('search');
    url.searchParams.delete('topic');
    frame.src=url.href;
    showModal($('#helpModal'));
  }

  function showContextMenu(items,x,y){const menu=$('#floatingContextMenu');menu.innerHTML='';items.forEach(item=>{const b=document.createElement('button');b.type='button';b.disabled=!!item.disabled;b.classList.toggle('disabled-menu-item',!!item.disabled);const shortcut=item.shortcut||'';b.innerHTML=`<span>${window.UIXIcons?.get(item.icon,'svg-menu-icon')||''}</span><span>${esc(item.label)}</span>${shortcut?`<span class="shortcut-hint">${esc(window.UIXKeyBinds?.display?.(shortcut)||shortcut)}</span>`:''}`;b.addEventListener('click',()=>{if(item.disabled)return;closeContextMenu();item.action?.();});menu.append(b);});menu.hidden=false;menu.classList.add('open');menu.style.position='fixed';menu.style.zIndex='2147483646';menu.style.pointerEvents='auto';menu.style.visibility='hidden';menu.style.left='0px';menu.style.top='0px';const r=menu.getBoundingClientRect(),pad=6;const left=clamp(x,pad,innerWidth-r.width-pad),top=clamp(y,pad,innerHeight-r.height-pad);menu.style.left=`${left}px`;menu.style.top=`${top}px`;menu.style.visibility='visible';}
  function closeContextMenu(){const m=$('#floatingContextMenu');m.hidden=true;m.classList.remove('open');m.innerHTML='';}
  function askConfirm(title,text,onConfirm,okText='Delete'){ $('#confirmModalTitle').textContent=title;$('#confirmModalText').textContent=text;$('#confirmModalOk').textContent=okText;confirmAction=onConfirm;showModal($('#confirmModal')); }
  function doConfirm(){const fn=confirmAction;confirmAction=null;closeModal($('#confirmModal'));fn?.();}
  function promptModal(title,label,value,onSubmit){
    const modal=document.createElement('section');modal.className='modal';modal.id=`prompt-${Date.now()}`;modal.innerHTML=`<div class="modal-header"><div><h3>${esc(title)}</h3><p>${esc(label)}</p></div><button class="modal-close"><i class="ui-svg" data-icon="close"></i></button></div><div class="prompt-body"><input></div><div class="modal-actions"><button class="btn cancel">Cancel</button><button class="btn primary apply">Apply</button></div>`;document.body.append(modal);showModal(modal);const input=$('input',modal);input.value=value||'';input.focus();$('.cancel',modal).onclick=()=>{closeModal(modal);modal.remove();};$('.modal-close',modal).onclick=()=>{closeModal(modal);modal.remove();};$('.apply',modal).onclick=()=>{const v=input.value;closeModal(modal);modal.remove();onSubmit(v);};
  }

  function showInfo(title,text){askConfirm(title,text,()=>{},'Close');}
  function resetToProjectMenu(){
    hideAllModals(); closeMenus(); stopRuntime();
    state.project={name:'Untitled Node2D',created:false};
    state.scenes=[]; state.currentSceneId=''; state.selectedId='scene-camera'; state.selectedIds=[]; state.selectionAnchorId=null;
    state.nextNodeId=1; state.nextFolderId=1; state.nextVariableId=1; state.globalVariables=[]; state.serverVariables=[]; state.sceneVariablesByScene=Object.create(null); state.localVarsByNode=Object.create(null); state.uiComponentsByScene=Object.create(null);
    state.pan={x:0,y:0}; state.zoom=1; state.camera=defaultCamera(); state.game={preferredSceneId:'',screenType:'Windowboxing',requirements:{'Use Mic':false},mic:{speechLanguage:'en-US',continuous:true,interimResults:true}};
    state.script={nodeId:null,selectedNodeId:null,selectedNodeIds:[],selectionAnchorId:null,pan:{x:0,y:0},zoom:1,nodesByNode:Object.create(null),connectionsByNode:Object.create(null),viewsByNode:Object.create(null),editingInput:null,clipboard:null};
    clearProjectAssets();
    state.history={root:null,currentId:null,nodes:Object.create(null),busy:false,pending:null,pendingSeq:0}; state.nodeClipboard=null; state.componentClipboard=null; state.ui.selectedComponentKey='';
    $('#appShell').classList.add('exited');
    clearCurrentProjectSession();
    showModal($('#projectModal'));
  }

  function openEditorSettings(){
    const host=$('#editorKeybindList');if(!host)return;host.innerHTML='';
    const old=$('#editorSnapSettings');old?.remove();
    const settings=getEditorSettings();
    const settingsWrap=document.createElement('div');settingsWrap.id='editorSnapSettings';settingsWrap.className='editor-snap-settings';
    const heading=document.createElement('div');heading.className='editor-snap-heading';heading.textContent='Editing Snap';settingsWrap.append(heading);
    const makeRow=(label,value,options={})=>{const row=document.createElement('div');row.className='editor-snap-row';const name=document.createElement('div');name.className='keybind-name';name.textContent=label;const control=document.createElement('div');control.className='editor-snap-control';if(options.select){const select=document.createElement('select');select.className='editor-snap-input';options.select.forEach(v=>{const opt=document.createElement('option');opt.value=String(v);opt.textContent=v===0?'0° (Off)':`${v}°`;opt.selected=Number(v)===Number(value);select.append(opt);});select.addEventListener('change',()=>{const next=getEditorSettings();const key=options.key||'rotateSnap';next[key]=Math.max(0,Number(select.value)||0);saveEditorSettings(next);});control.append(select);}else{const input=document.createElement('input');input.className='editor-snap-input';input.type='number';input.min='0';input.step='0.01';input.value=String(value);input.addEventListener('change',()=>{const next=getEditorSettings();const key=options.key||'moveScaleSnap';next[key]=Math.max(0,Number(input.value)||0);input.value=String(next[key]);saveEditorSettings(next);});control.append(input);}row.append(name,control);settingsWrap.append(row);};
    makeRow('Move / Scale Snap',settings.moveScaleSnap,{key:'moveScaleSnap'});
    makeRow('Rotate Snap',settings.rotateSnap,{key:'rotateSnap'});
    const gizmoRow=document.createElement('div');gizmoRow.className='editor-snap-row';const gizmoName=document.createElement('div');gizmoName.className='keybind-name';gizmoName.textContent='Scale Gizmo';const gizmoControl=document.createElement('div');gizmoControl.className='editor-snap-control';const gizmoSelect=document.createElement('select');gizmoSelect.className='editor-snap-input';['Full','Arrow'].forEach(v=>{const opt=document.createElement('option');opt.value=v;opt.textContent=v;opt.selected=settings.scaleGizmo===v;gizmoSelect.append(opt);});gizmoSelect.addEventListener('change',()=>{const next=getEditorSettings();next.scaleGizmo=gizmoSelect.value==='Full'?'Full':'Arrow';saveEditorSettings(next);drawWorkplace();});gizmoControl.append(gizmoSelect);gizmoRow.append(gizmoName,gizmoControl);settingsWrap.append(gizmoRow);
    const multiRow=document.createElement('div');multiRow.className='editor-snap-row';const multiLabel=document.createElement('label');multiLabel.className='game-setting-check';const multiCheck=document.createElement('input');multiCheck.type='checkbox';multiCheck.checked=settings.multiSelectionUnifiedEditing!==false;const multiText=document.createElement('span');multiText.textContent='Multiselection Unified Editing';multiLabel.append(multiCheck,multiText);multiRow.append(multiLabel);settingsWrap.append(multiRow);
    const missingRow=document.createElement('div');missingRow.className='editor-snap-row';const missingLabel=document.createElement('label');missingLabel.className='game-setting-check';const missingCheck=document.createElement('input');missingCheck.type='checkbox';missingCheck.checked=!!settings.createNewMissingComponent;const missingText=document.createElement('span');missingText.textContent='Create New Missing Component';missingLabel.append(missingCheck,missingText);missingRow.append(missingLabel);settingsWrap.append(missingRow);missingCheck.addEventListener('change',()=>{const next=getEditorSettings();next.createNewMissingComponent=missingCheck.checked;saveEditorSettings(next);});
    multiCheck.addEventListener('change',()=>{const next=getEditorSettings();next.multiSelectionUnifiedEditing=multiCheck.checked;saveEditorSettings(next);drawWorkplace();});
    const debugHeading=document.createElement('div');debugHeading.className='editor-snap-heading';debugHeading.textContent='Debugging';settingsWrap.append(debugHeading);
    const debugToggle=(label,key)=>{const row=document.createElement('div');row.className='editor-snap-row';const lab=document.createElement('label');lab.className='game-setting-check';const chk=document.createElement('input');chk.type='checkbox';chk.checked=settings[key]!==false;const txt=document.createElement('span');txt.textContent=label;lab.append(chk,txt);row.append(lab);settingsWrap.append(row);chk.addEventListener('change',()=>{const next=getEditorSettings();next[key]=chk.checked;saveEditorSettings(next);drawWorkplace();});};
    debugToggle('Show Collider','showCollider');
    debugToggle('Show Joints','showJoints');
    debugToggle('Move Recently Updated Variable to Top','debugVariableRecentFirst');
    const opacityRow=document.createElement('div');opacityRow.className='editor-snap-row';
    const opacityName=document.createElement('div');opacityName.className='keybind-name';opacityName.textContent='Debug Overlay Opacity';
    const opacityControl=document.createElement('div');opacityControl.className='editor-snap-control';
    const opacityInput=document.createElement('input');opacityInput.className='editor-snap-input';opacityInput.type='range';opacityInput.min='0';opacityInput.max='100';opacityInput.step='1';opacityInput.value=String(settings.debugOverlayOpacity);
    const opacityValue=document.createElement('span');opacityValue.className='editor-snap-unit';opacityValue.textContent=`${settings.debugOverlayOpacity}%`;
    opacityControl.append(opacityInput,opacityValue);opacityRow.append(opacityName,opacityControl);settingsWrap.append(opacityRow);
    opacityInput.addEventListener('input',()=>{const value=clamp(Number(opacityInput.value)||0,0,100),next=getEditorSettings();next.debugOverlayOpacity=value;saveEditorSettings(next);opacityValue.textContent=`${value}%`;const debugHost=$('#runtimeDebug');if(debugHost)debugHost.style.opacity=String(value/100);});
    const saveHeading=document.createElement('div');saveHeading.className='editor-snap-heading';saveHeading.textContent='Saving';settingsWrap.append(saveHeading);
    const autoRow=document.createElement('div');autoRow.className='editor-snap-row';const autoLabel=document.createElement('label');autoLabel.className='game-setting-check';const autoCheck=document.createElement('input');autoCheck.type='checkbox';autoCheck.checked=!!settings.autoSave;const autoText=document.createElement('span');autoText.textContent='Auto Save';autoLabel.append(autoCheck,autoText);autoRow.append(autoLabel);settingsWrap.append(autoRow);
    const intervalRow=document.createElement('div');intervalRow.className='editor-snap-row';const intervalName=document.createElement('div');intervalName.className='keybind-name';intervalName.textContent='Auto Save Interval';const intervalControl=document.createElement('div');intervalControl.className='editor-snap-control';const intervalInput=document.createElement('input');intervalInput.className='editor-snap-input';intervalInput.type='number';intervalInput.min='1';intervalInput.step='1';intervalInput.value=String(settings.autoSaveIntervalSec);const intervalUnit=document.createElement('span');intervalUnit.className='editor-snap-unit';intervalUnit.textContent='Seconds';intervalControl.append(intervalInput,intervalUnit);intervalRow.append(intervalName,intervalControl);settingsWrap.append(intervalRow);
    const syncSaveUI=()=>{intervalRow.hidden=!autoCheck.checked;};syncSaveUI();
    autoCheck.addEventListener('change',()=>{const next=getEditorSettings();next.autoSave=autoCheck.checked;next.autoSaveIntervalSec=clamp(Number(intervalInput.value)||30,1,86400);saveEditorSettings(next);syncSaveUI();});
    intervalInput.addEventListener('change',()=>{const next=getEditorSettings();next.autoSave=autoCheck.checked;next.autoSaveIntervalSec=clamp(Number(intervalInput.value)||30,1,86400);intervalInput.value=String(next.autoSaveIntervalSec);saveEditorSettings(next);});
    host.parentElement?.insertBefore(settingsWrap,host);
    const defs=window.UIXKeyBinds?.getAll?.()||[];const groups={editor:'Editor',all:'Global / All Editors',script:'Script Editor',sprite:'Sprite Editor',midi:'MIDI Editor'};
    defs.forEach((def,i)=>{
      if(i===0||defs[i-1].scope!==def.scope){const g=document.createElement('div');g.className='keybind-group';g.textContent=groups[def.scope]||def.scope;host.append(g);}
      const row=document.createElement('div');row.className='keybind-row';
      const name=document.createElement('div');name.className='keybind-name';name.textContent=def.name;
      const scope=document.createElement('div');scope.className='keybind-scope';scope.textContent=def.scope;
      const input=document.createElement('input');input.className='keybind-input';input.value=def.keys||'';input.placeholder='Example: Ctrl+Shift+K';input.dataset.command=def.command;input.dataset.name=def.name;input.readOnly=true;
      const reset=document.createElement('button');reset.className='btn keybind-reset';reset.type='button';reset.textContent='Clear';
      const commit=()=>{def.keys=input.value.trim();window.UIXKeyBinds?.save?.();renderKeybindHints();};
      input.addEventListener('keydown',e=>{e.preventDefault();e.stopPropagation();if(e.key==='Escape'){input.blur();return;}if(e.key==='Backspace'){input.value='';commit();return;}const parts=[];if(e.ctrlKey)parts.push('Ctrl');if(e.metaKey)parts.push('Meta');if(e.altKey)parts.push('Alt');if(e.shiftKey)parts.push('Shift');let k=e.key;if(k===' ')k='Space';else if(k==='Escape')k='Escape';else if(k.length===1)k=k.toUpperCase();else k=k.charAt(0).toUpperCase()+k.slice(1);if(!['Control','Meta','Alt','Shift'].includes(k)){parts.push(k);input.value=parts.join('+');commit();input.blur();}});
      reset.onclick=()=>{def.keys='';input.value='';window.UIXKeyBinds?.save?.();renderKeybindHints();};
      row.append(name,scope,input,reset);host.append(row);
    });
    showModal($('#editorSettingsModal'));
  }
  function renderKeybindHints(){
    const defs=window.UIXKeyBinds?.getAll?.()||[];const map=new Map(defs.map(d=>[d.command,d.keys]));
    $$('[data-action]').forEach(b=>{
      if(b.closest('#topbar')||b.id==='scriptUndoButton'||b.id==='scriptRedoButton'){
        b.querySelector('.shortcut-hint')?.remove();
        return;
      }
      const cmdMap={'save':'save','new-project':'new','load-local':'open','import-project':'open','undo':'undo','redo':'redo','cut-node':'cut','copy-node':'copy','paste-node':'paste','delete-selection':'delete','toggle-fullscreen':'fullscreen'};const cmd=cmdMap[b.dataset.action];if(!cmd)return;let h=b.querySelector('.shortcut-hint');if(!h){h=document.createElement('span');h.className='shortcut-hint';b.append(h);}h.textContent=window.UIXKeyBinds?.display?.(map.get(cmd)||'')||'';h.hidden=!h.textContent;});
  }
  function importEditorPreferences(){
    let input=$('#editorPreferencesImportInput');
    if(!input){
      input=document.createElement('input');
      input.type='file';
      input.accept='application/json,.json';
      input.id='editorPreferencesImportInput';
      input.hidden=true;
      document.body.append(input);
      input.addEventListener('change',()=>{
        const file=input.files?.[0];
        input.value='';
        if(!file)return;
        const reader=new FileReader();
        reader.onload=()=>{
          try{
            const payload=JSON.parse(String(reader.result||''));
            if(!payload||typeof payload!=='object')throw new Error('Invalid preferences file.');
            if(payload.localStorage&&typeof payload.localStorage==='object'){
              Object.entries(payload.localStorage).forEach(([key,value])=>{
                if(typeof key!=='string')return;
                if(value===null)localStorage.removeItem(key);
                else localStorage.setItem(key,String(value));
              });
            }
            if(payload.editorSettings&&typeof payload.editorSettings==='object'){
              const next={...getEditorSettings(),...payload.editorSettings};
              saveEditorSettings(next);
            }
            const imported=payload.shortcuts&&typeof payload.shortcuts==='object'?payload.shortcuts:null;
            if(imported){
              const defs=window.UIXKeyBinds?.getAll?.()||[];
              defs.forEach(def=>{
                const key=def.command+'|'+def.name;
                if(typeof imported[key]==='string')def.keys=imported[key];
              });
              window.UIXKeyBinds?.save?.();
            }
            openEditorSettings();
            renderKeybindHints();
            status('Editor preferences imported');
          }catch(err){
            showInfo('Import Preferences',err?.message||'Could not import the preferences file.');
          }
        };
        reader.onerror=()=>showInfo('Import Preferences','Could not read the preferences file.');
        reader.readAsText(file);
      });
    }
    input.click();
  }

  function downloadEditorPreferences(){
    const storage={};
    try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key)storage[key]=localStorage.getItem(key);}}catch{}
    let keybinds={};
    try{const defs=window.UIXKeyBinds?.getAll?.()||[];keybinds=Object.fromEntries(defs.map(k=>[k.command+'|'+k.name,k.keys||'']));}catch{}
    const payload={
      format:'Node2D Editor Preferences',
      version:2,
      editorSettings:getEditorSettings(),
      shortcuts:keybinds,
      localStorage:storage
    };
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='node2d-editor-preferences.json';a.style.display='none';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
    status('Editor preferences downloaded');
  }
  function action(name,source=null){
    closeMenus();
    switch(name){
      case 'new-project': askConfirm('Create New Project','Create a new Node2D project? The current editor state will be reset.',openProjectNameModal,'Create'); break;
      case 'load-project': openLoadChoice(); break;
      case 'load-local': openLocalNDCModal(); break;
      case 'load-flappybird-sample': loadFlappyBirdSample(); break;
      case 'import-project': openProjectImport(); break;
      case 'import-json': openProjectJSONImport(); break;
      case 'export-json': exportProjectJSON(); break;
      case 'view-json': openProjectJSONViewer(); break;
      case 'addon-management': window.UIXAddons?.openManagement?.(); break;
      case 'save-project': saveProjectToProjectStorage(); break;
      case 'export-project': openExportProjectModal(); break;
      case 'open-history': openHistory(); break;
      case 'help': {
        const frame=$('#helpFrame');
        if(frame && !frame.getAttribute('src')) frame.src='help/index.html';
        showModal($('#helpModal'));
        break;
      }
      case 'export-ndc': exportProjectNDC(); break;
      case 'copy-entire-project': copyEntireProjectToClipboard(); break;
      case 'paste-entire-project': pasteEntireProjectFromClipboard(); break;
      case 'game-settings': openGameSettings(); break;
      case 'editor-settings': openEditorSettings(); break;
      case 'reset-keybinds': {
        window.UIXKeyBinds?.reset?.();
        saveEditorSettings(DEFAULT_EDITOR_SETTINGS);
        openEditorSettings();
        status('Editor defaults restored');
        break;
      }
      case 'download-preferences': downloadEditorPreferences(); break;
      case 'import-preferences': importEditorPreferences(); break;
      case 'exit': askConfirm('Exit Editor','Close the current Node2D editor session?',resetToProjectMenu,'Exit'); break;
      case 'add-scene': addScene(); break;
      case 'add-node': addNode(); break;
      case 'add-folder': addFolder(); break;
      case 'group-selection': groupSelectedNodes(); break;
      case 'ungroup-selection': ungroupSelectedNodes(); break;
      case 'play-scene': startRuntime(false); break;
      case 'debug-scene': startRuntime(true); break;
      case 'play-current-scene': startRuntime(false, state.currentSceneId); break;
      case 'debug-current-scene': startRuntime(true, state.currentSceneId); break;
      case 'open-add-component': openAddComponent(); break;
      case 'undo': undo(); break;
      case 'redo': redo(); break;
      case 'cut-node': cutNode(selectedNode()); break;
      case 'copy-node': copyNode(selectedNode()); break;
      case 'paste-node': pasteNode(); break;
      case 'toggle-multi-selection': setMultiSelectionMode(!state.multiSelectionMode); break;
      case 'delete-selection': deleteSelectedNodes(); break;
      case 'snap-node': snapSelectedMainNode(); break;
      case 'add-local-variable': addVariable(false); break;
      case 'collapse-selection': toggleEditorPanelCollapse('selection'); break;
      case 'collapse-components': toggleEditorPanelCollapse('component'); break;
      case 'toggle-fullscreen': toggleFullscreen(); break;
      case 'install-node2d': installNode2DApp(); break;
      case 'open-assets': openAssetManager(); break;
      case 'import-assets': $('#assetFileInput').click(); break;
      case 'asset-copy-selected': copySelectedAssets(); break;
      case 'asset-paste': pasteSelectedAssets(); break;
      case 'asset-multiselect-toggle': setAssetManagerSelectMode(!state.assetManagerSelectMode); break;
      case 'asset-remove-selected': removeSelectedAssets(true); break;
      case 'asset-edit-selected': importSelectedAssetManager(); break;
      case 'asset-import-local-projects': openAssetImportFromLocalProjects(); break;
      case 'create-asset': showModal($('#assetCreateModal')); break;
      case 'new-sprite-editor': closeModal($('#assetCreateModal')); window.UIXSpriteEditor?.openCreate(); break;
      case 'new-audio-editor': closeModal($('#assetCreateModal')); window.UIXAudioEditor?.openCreate(); break;
      case 'new-midi-editor': closeModal($('#assetCreateModal')); window.UIXMIDIEditor?.openCreate(); break;
      case 'apply-color': applyColor(); break;
      case 'apply-expression': applyExpression(); break;
      case 'clear-expression': clearExpression(); break;
      case 'open-expression-replace': openExpressionReplace(); break;
      case 'close-expression-replace': closeExpressionReplace(); break;
      case 'replace-current-expression': expressionReplaceApply(new Set([expressionReplaceState.currentIndex])); break;
      case 'replace-selected-expression': expressionReplaceApply(expressionReplaceState.selected); break;
      case 'replace-all-expression': expressionReplaceApply(new Set(expressionReplaceState.matches.map((_,i)=>i))); break;
      case 'close-modal': closeModal(source?.closest?.('.modal')||null); break;
      case 'cancel-confirm': confirmAction=null;closeModal($('#confirmModal')); break;
      case 'submit-project-name': { const input=$('#projectNameInput'); const name=String(input?.value||'').trim(); if(!name){ input?.focus(); status('Project Name is required'); break; } closeModal($('#projectNameModal')); createProject(name); break; }
    }
  }
  function projectAction(a){
    if(a==='create') openProjectNameModal();
    else if(a==='load') openLoadChoice();
    else if(a==='load-local') openLocalNDCModal();
    else if(a==='import') openProjectImport();
    else if(a==='save') saveProjectToProjectStorage();
    else if(a==='export') exportProjectNDC();
    else status(`${a} is not implemented yet`);
  }

  function collectProjectData(){
    const project={...state.project};
    delete project.localNdcId;
    return {
      project,
      scenes:state.scenes,
      currentSceneId:state.currentSceneId,
      selectedId:state.selectedId,
      mode:state.mode,
      nextNodeId:state.nextNodeId,
      nextFolderId:state.nextFolderId,
      nextVariableId:state.nextVariableId,
      globalVariables:state.globalVariables,
      serverVariables:state.serverVariables,
      sceneVariablesByScene:state.sceneVariablesByScene,
      localVarsByNode:state.localVarsByNode,
      uiComponentsByScene:state.uiComponentsByScene,
      script:{nodesByNode:state.script.nodesByNode,connectionsByNode:state.script.connectionsByNode,viewsByNode:state.script.viewsByNode},
      game:state.game,
      camera:state.camera,
      addons:window.UIXAddons?.getProjectConfig?.()||{active:[]},
      assets:state.assets
    };
  }

  function cloneSaveValue(value,dropFunctions=false){
    if(!dropFunctions && typeof structuredClone==='function'){
      try{return structuredClone(value);}catch{}
    }
    const seen=new WeakMap();
    const copy=v=>{
      if(typeof v==='function')return undefined;
      if(v===null||typeof v!=='object')return v;
      if(seen.has(v))return seen.get(v);
      if(v instanceof Date)return new Date(v.getTime());
      if(v instanceof ArrayBuffer)return v.slice(0);
      if(ArrayBuffer.isView(v)){try{return new v.constructor(v);}catch{return v.slice?v.slice(0):v;}}
      if(v instanceof Map){const m=new Map();seen.set(v,m);for(const [k,val] of v){const cv=copy(val);if(cv!==undefined)m.set(copy(k),cv);}return m;}
      if(v instanceof Set){const st=new Set();seen.set(v,st);for(const val of v){const cv=copy(val);if(cv!==undefined)st.add(cv);}return st;}
      const out=Array.isArray(v)?[]:{};seen.set(v,out);
      for(const k of Object.keys(v)){const cv=copy(v[k]);if(cv!==undefined)out[k]=cv;}
      return out;
    };
    return copy(value);
  }

  function saveBackgroundYield(){
    return new Promise(resolve=>{
      if(typeof scheduler!=='undefined'&&scheduler.postTask){scheduler.postTask(resolve,{priority:'background'}).catch(()=>setTimeout(resolve,0));return;}
      if(typeof requestIdleCallback==='function'){requestIdleCallback(()=>resolve(),{timeout:120});return;}
      setTimeout(resolve,16);
    });
  }

  async function applyProjectData(data,meta={}){
    if(!data || !Array.isArray(data.scenes) || !data.scenes.length) throw new Error('NDC project contains no scenes');
    try{await window.UIXAddons?.restoreProject?.(data.addons||{active:[]},data.__addonPackages||[]);}
    catch(addonError){console.error('[Node2D Addons] Could not restore project Addons:',addonError);status(`Project Addons could not be restored: ${addonError.message||addonError}`);}
    projectMutationRevision++;
    projectGeneration++;
    stopRuntime();
    const project=clone(data.project||{name:'Untitled Node2D',created:true});
    state.project={name:String(project.name||'Untitled Node2D'),created:true,...project};
    state.project.localNdcId=meta.localNdcId||null;
    state.scenes=clone(data.scenes);
    ensureFolderIds();
    const legacySceneVars=clone(data.sceneVariablesByScene||{});
    state.scenes.forEach(scene=>{
      if(!Array.isArray(scene.variables))scene.variables=Array.isArray(legacySceneVars[scene.id])?legacySceneVars[scene.id]:[];
      normalizeWorldScene(scene);
    });
    state.currentSceneId=data.currentSceneId&&state.scenes.some(s=>s.id===data.currentSceneId)?data.currentSceneId:state.scenes[0].id;
    state.selectedId=data.selectedId||'scene-camera';
    state.selectedIds=[];state.selectionAnchorId=null;
    state.mode=data.mode||'select';
    state.nextNodeId=Number(data.nextNodeId)||1;
    state.nextFolderId=Number(data.nextFolderId)||1;
    state.nextVariableId=Number(data.nextVariableId)||1;
    state.globalVariables=clone(data.globalVariables||[]);
    state.serverVariables=clone(data.serverVariables||[]);
    state.sceneVariablesByScene=Object.create(null);
    state.scenes.forEach(scene=>{state.sceneVariablesByScene[scene.id]=scene.variables;});
    state.localVarsByNode=clone(data.localVarsByNode||{});
    enforceVariableUniqueness();
    state.uiComponentsByScene=clone(data.uiComponentsByScene||{});
    state.script={nodeId:null,selectedNodeId:null,pan:{x:0,y:0},zoom:1,nodesByNode:restoreScriptNodeDefinitions(data.script?.nodesByNode||{}),connectionsByNode:clone(data.script?.connectionsByNode||{}),viewsByNode:clone(data.script?.viewsByNode||{}),editingInput:null};
    state.game=clone(data.game||{preferredSceneId:'',screenType:'Windowboxing'});
    ensureGameSettings();
    state.camera=clone(data.camera||defaultCamera()); state.camera.aspectRatio=normalizeCameraAspect(state.camera.aspectRatio);
    if(!state.game.preferredSceneId||!state.scenes.some(s=>s.id===state.game.preferredSceneId)) state.game.preferredSceneId=state.scenes[0].id;
    Object.keys(state.assets).forEach(k=>{state.assets[k].length=0;});
    const savedAssets=data.assets||{};
    ['Sprite','Audio','MIDI','Font'].forEach(k=>{if(Array.isArray(savedAssets[k])) state.assets[k].push(...clone(savedAssets[k]));});
    (state.assets.Font||[]).forEach(asset=>loadFontAsset(asset));
    normalizeAssetFilenames();
    syncEmbeddedAssetsFromValue({scenes:state.scenes,script:{nodesByNode:state.script.nodesByNode,connectionsByNode:state.script.connectionsByNode,viewsByNode:state.script.viewsByNode},game:state.game});
    normalizeAssetFilenames();
    ensureAssetIds();
    state.assetManagerSelection=new Set();
    state.assetManagerSelectMode=false;
    assetImageCache.clear();
    state.history={root:null,currentId:null,nodes:Object.create(null),busy:false,pending:null,pendingSeq:0};
    state.nodeClipboard=null; state.componentClipboard=null; state.ui.selectedComponentKey='';
    if(!window.__UIX_STANDALONE__){
      $('#appShell')?.classList.remove('exited');
      hideAllModals();
      syncSceneCamera(); renderAll();
    }
    reconcileStoredScriptExpressionVariables();
    rememberCurrentProjectSession(); resetAutoSaveTimer();
  }

  function downloadBytes(bytes,name,type='application/octet-stream'){
    const blob=new Blob([bytes],{type});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=url; a.download=name; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }

  async function buildProjectNDC(){
    if(!window.UIXNDCCodec) throw new Error('NDC codec is not loaded');
    flushPendingValueEditors();
    flushPendingHistory();
    const addonPackages=await window.UIXAddons?.getActivePackages?.()||[];
    return window.UIXNDCCodec.encode(collectProjectData(),addonPackages);
  }

  function hasLoadedProject(){return !!state.project.created&&Array.isArray(state.scenes)&&state.scenes.length>0;}
  function openLoadChoice(){showModal($('#loadModal'));}

  let projectMutationRevision=0;
  let projectGeneration=0;
  let ndcSaveWorker=null;let ndcSaveRequestId=0;let ndcSaveBusy=false;let ndcSavePending=false;let ndcSavePendingSilent=true;let ndcSavePromise=Promise.resolve();let nativeClipboardPasteGeneration=0;
  let ndcLoadWorker=null;let ndcLoadRequestId=0;let ndcTransferCancelled=false;
  function openNdcTransferModal(title,subtitle){
    ndcTransferCancelled=false;
    const t=$('#ndcTransferTitle'),sub=$('#ndcTransferSubtitle');if(t)t.textContent=title||'NDC Transfer';if(sub)sub.textContent=subtitle||'Working in the background so the editor stays responsive.';
    setNdcTransferProgress(0,'Preparing…');showModal($('#ndcTransferModal'));
  }
  function setNdcTransferProgress(pct,text){
    const bar=$('#ndcTransferBar'),label=$('#ndcTransferText'),num=$('#ndcTransferPct');
    if(bar)bar.style.width=`${clamp(Number(pct)||0,0,100)}%`;if(label)label.textContent=text||'';if(num)num.textContent=`${Math.round(clamp(Number(pct)||0,0,100))}%`;
  }
  function closeNdcTransferModal(){ndcTransferCancelled=true;closeModal($('#ndcTransferModal'));}
  function getNdcLoadWorker(){
    if(ndcLoadWorker)return ndcLoadWorker;
    try{
      ndcLoadWorker=new Worker(new URL('./js/ndcLoadWorker.js',document.baseURI));
      ndcLoadWorker.addEventListener('error',()=>{try{ndcLoadWorker?.terminate();}catch{}ndcLoadWorker=null;});
      return ndcLoadWorker;
    }catch{return null;}
  }
  function decodeProjectInWorker(bytes,onProgress){
    return new Promise((resolve,reject)=>{
      const worker=getNdcLoadWorker();if(!worker){reject(Error('Import worker unavailable'));return;}
      const id=++ndcLoadRequestId;
      const cleanup=()=>{worker.removeEventListener('message',onMessage);worker.removeEventListener('error',onError);};
      const onMessage=e=>{
        if(e.data?.id!==id)return;
        if(e.data.progress!=null)onProgress?.(e.data.progress,e.data.text||'Decoding NDC…');
        if(e.data.error){cleanup();reject(Error(e.data.error));return;}
        if(e.data.done){cleanup();resolve(e.data.data);}
      };
      const onError=e=>{cleanup();reject(e.error||Error(e.message||'Import worker failed'));};
      worker.addEventListener('message',onMessage);worker.addEventListener('error',onError);
      try{const copy=bytes.slice();worker.postMessage({id,type:'decode',bytes:copy},[copy.buffer]);}
      catch(err){cleanup();reject(err);}
    });
  }
  function applyDecodedProjectData(data,label,meta={}){
    const apply=()=>{
      if(ndcTransferCancelled)return;
      setNdcTransferProgress(96,'Applying project…');
      setTimeout(async()=>{if(ndcTransferCancelled)return;try{await applyProjectData(data,meta);setNdcTransferProgress(100,'Import complete.');status(`${label||'Project'} imported`);setTimeout(closeNdcTransferModal,300);}catch(err){closeNdcTransferModal();status(`Import failed: ${err.message||err}`);}},0);
    };
    if(hasLoadedProject()&&!meta.force&&!window.__UIX_STANDALONE__){
      closeNdcTransferModal();
      askConfirm('Replace Current Project',`Import “${label||'Project'}” and replace the current project?`,()=>{openNdcTransferModal('Import NDC','Applying the decoded project…');apply();},'Import');
    }else apply();
  }

  function getNdcSaveWorker(){
    if(ndcSaveWorker)return ndcSaveWorker;
    try{ndcSaveWorker=new Worker(new URL('./js/ndcSaveWorker.js',document.baseURI));ndcSaveWorker.addEventListener('error',()=>{try{ndcSaveWorker?.terminate();}catch{}ndcSaveWorker=null;});return ndcSaveWorker;}catch{return null;}
  }
  function encodeProjectInWorkerParts(data,onProgress=null){
    return new Promise(async (resolve,reject)=>{
      const worker=getNdcSaveWorker();if(!worker){reject(Error('Save worker unavailable'));return;}
      const id=++ndcSaveRequestId;
      const cleanup=()=>{worker.removeEventListener('message',onMessage);worker.removeEventListener('error',onError);};
      const onMessage=e=>{if(e.data?.id!==id)return;cleanup();if(e.data?.error){reject(Error(e.data.error));return;}resolve(new Uint8Array(e.data.bytes));};
      const onError=e=>{cleanup();reject(e.error||Error(e.message||'Save worker failed'));};
      worker.addEventListener('message',onMessage);worker.addEventListener('error',onError);
      try{
        worker.postMessage({id,type:'start',name:String(data.project?.name||'Untitled Node2D')});
        onProgress?.(4,'Preparing project data…');
        const parts=[
          ['project',data.project],['scenes',data.scenes],['currentSceneId',data.currentSceneId],['selectedId',data.selectedId],['mode',data.mode],
          ['nextNodeId',data.nextNodeId],['nextFolderId',data.nextFolderId],['nextVariableId',data.nextVariableId],['globalVariables',data.globalVariables],['serverVariables',data.serverVariables],
          ['sceneVariablesByScene',data.sceneVariablesByScene],['localVarsByNode',data.localVarsByNode],['uiComponentsByScene',data.uiComponentsByScene],
          ['game',data.game],['camera',data.camera],['addons',data.addons||{active:[]} ]
        ];
        for(let i=0;i<parts.length;i++){
          const [key,value]=parts[i];
          await saveBackgroundYield();
          if(ndcTransferCancelled)throw Error('Transfer cancelled');
          worker.postMessage({id,type:'part',key,value:cloneSaveValue(value,false)});
          onProgress?.(6+Math.round((i+1)/parts.length*54),`Preparing ${key}…`);
        }
        await saveBackgroundYield();
        if(ndcTransferCancelled)throw Error('Transfer cancelled');
        worker.postMessage({id,type:'part',key:'script',value:cloneSaveValue(data.script,true)});
        onProgress?.(66,'Preparing scripts…');
        const addonPackages=await window.UIXAddons?.getActivePackages?.()||[];
        await saveBackgroundYield();
        if(ndcTransferCancelled)throw Error('Transfer cancelled');
        worker.postMessage({id,type:'part',key:'__addonPackages',value:cloneSaveValue(addonPackages,false)});
        const assets=data.assets||{};
        const assetKeys=Object.keys(assets);
        for(let i=0;i<assetKeys.length;i++){
          const key=assetKeys[i];
          await saveBackgroundYield();
          if(ndcTransferCancelled)throw Error('Transfer cancelled');
          worker.postMessage({id,type:'assetPart',key,value:cloneSaveValue(assets[key],false)});
          onProgress?.(68+Math.round((i+1)/Math.max(1,assetKeys.length)*24),`Preparing ${key}…`);
        }
        await saveBackgroundYield();
        if(ndcTransferCancelled)throw Error('Transfer cancelled');
        onProgress?.(94,'Encoding NDC in background…');
        worker.postMessage({id,type:'finish'});
      }catch(err){cleanup();reject(err);}
    });
  }
  async function runProjectSaveSnapshot(silent){
    let capturedRevision=projectMutationRevision;
    let capturedGeneration=projectGeneration;
    try{
      ensureProject();
      flushPendingValueEditors();
      flushPendingHistory();
      syncEmbeddedAssetsFromValue({scenes:state.scenes,script:{nodesByNode:state.script.nodesByNode,connectionsByNode:state.script.connectionsByNode,viewsByNode:state.script.viewsByNode},game:state.game});
      normalizeAssetFilenames();
      ensureAssetIds();
      capturedRevision=projectMutationRevision;
      capturedGeneration=projectGeneration;
      if(!silent)status('Saving in background…');
      const source=collectProjectData();
      const sourceName=String(source.project?.name||'Untitled Node2D');
      const sourceId=state.project.localNdcId||null;
      let bytes;
      try{bytes=await encodeProjectInWorkerParts(source);}
      catch{await saveBackgroundYield();const addonPackages=await window.UIXAddons?.getActivePackages?.()||[];bytes=window.UIXNDCCodec.encode(cloneSaveValue(source,true),addonPackages);}
      const saved=await window.UIXNDCCodec.saveCurrent(bytes,sourceName,sourceId);
      const sameProject=projectGeneration===capturedGeneration;
      if(sameProject){
        state.project.localNdcId=saved?.id||state.project.localNdcId||null;
        rememberCurrentProjectSession();
      }else{
        ndcSavePending=true;
        ndcSavePendingSilent=ndcSavePendingSilent&&!!silent;
      }
      if(projectMutationRevision!==capturedRevision){ndcSavePending=true;ndcSavePendingSilent=ndcSavePendingSilent&&!!silent;}
      if(!silent&&sameProject)status(`Saved in Project · ${Math.round(bytes.length/1024)} KB`);
    }catch(err){console.error(err);if(!silent)status(`Save failed: ${err.message||err}`);}
  }
  function saveProjectToProjectStorage(silent=false){
    flushPendingValueEditors();
    flushPendingHistory();
    ndcSavePending=true;
    ndcSavePendingSilent=ndcSavePendingSilent&&!!silent;
    if(!ndcSaveBusy){
      ndcSaveBusy=true;
      ndcSavePromise=(async()=>{
        try{
          while(ndcSavePending){
            const nextSilent=ndcSavePendingSilent;
            ndcSavePending=false;
            ndcSavePendingSilent=true;
            await saveBackgroundYield();
            await runProjectSaveSnapshot(nextSilent);
          }
        }finally{ndcSaveBusy=false;}
      })();
    }
    return ndcSavePromise;
  }

  async function loadProjectBytes(bytes,label,meta={}){
    try{
      const data=window.UIXNDCCodec.decode(bytes);
      const apply=async()=>{try{await applyProjectData(data,meta);status(`${label||'Project'} loaded`);}catch(err){console.error(err);status(`Load failed: ${err.message||err}`);}};
      if(hasLoadedProject()&&!meta.force&&!window.__UIX_STANDALONE__)askConfirm('Replace Current Project',`Load “${label||'Project'}” and replace the current project?`,apply,'Load');
      else await apply();
    }catch(err){console.error(err);status(`Load failed: ${err.message||err}`);}
  }

  async function loadProjectFromProjectStorage(){
    try{
      await ndcSavePromise;
      const saved=await window.UIXNDCCodec.loadCurrent();
      if(!saved){status('No saved project in Project storage');return;}
      await loadProjectBytes(saved.bytes,saved.name||'Local NDC',{localNdcId:saved.id||null});
    }catch(err){console.error(err);status(`Load failed: ${err.message||err}`);}
  }

  function hasFlappyBirdSample(){try{return localStorage.getItem(FLAPPY_BIRD_SAMPLE_FLAG)==='true';}catch{return false;}}
  function setFlappyBirdSampleUsed(){try{localStorage.setItem(FLAPPY_BIRD_SAMPLE_FLAG,'true');}catch{}}
  async function fetchFlappyBirdSampleBytes(){
    const urls=[FLAPPY_BIRD_SAMPLE_ROOT,new URL(FLAPPY_BIRD_SAMPLE_RELATIVE,location.href).href];
    let lastError=null;
    for(const url of urls){
      try{const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw new Error(`HTTP ${response.status}`);return new Uint8Array(await response.arrayBuffer());}
      catch(err){lastError=err;}
    }
    throw lastError||new Error('Could not fetch Flappy Bird sample');
  }
  async function loadFlappyBirdSample(){
    if(hasFlappyBirdSample()){status('Flappy Bird sample is already in Local NDC');openLocalNDCModal();return;}
    const host=$('#localNdcList');
    try{
      const btn=host?.querySelector('[data-action="load-flappybird-sample"]');
      if(btn){btn.disabled=true;btn.textContent='Loading…';}
      const bytes=await fetchFlappyBirdSampleBytes();
      const saved=await window.UIXNDCCodec.saveCurrent(bytes,'Flappy Bird Sample',null);
      setFlappyBirdSampleUsed();
      await loadProjectBytes(bytes,'Flappy Bird Sample',{localNdcId:saved?.id||null});
      closeModal($('#localNdcModal'));
      status('Flappy Bird sample added to Local NDC');
    }catch(err){console.error(err);status(`Could not load Flappy Bird sample: ${err.message||err}`);openLocalNDCModal();}
  }

  async function openDuplicateLocalProject(record){
    const existing=document.querySelector('#localNdcDuplicateModal');if(existing)existing.remove();
    const sourceName=String(record?.name||'Untitled Node2D').trim()||'Untitled Node2D';
    const list=await window.UIXNDCCodec.listLocal();
    const taken=new Set(list.map(x=>String(x.name||'').trim().toLowerCase()));
    let x=1,name;
    do{name=`${sourceName} (Copy ${x++})`;}while(taken.has(name.toLowerCase()));
    const modal=document.createElement('section');modal.id='localNdcDuplicateModal';modal.className='modal';modal.innerHTML=`<div class="modal-header"><div><h3>Duplicate Project</h3><p>Create a backup copy of this Local NDC.</p></div></div><div class="modal-body"><label class="field-label">Name<input data-duplicate-name type="text" value="${esc(name)}" autocomplete="off"></label></div><div class="modal-actions"><button class="btn" data-duplicate-cancel type="button">Cancel</button><button class="btn primary" data-duplicate-confirm type="button">Duplicate</button></div>`;document.body.append(modal);showModal(modal);
    const close=()=>{closeModal(modal);modal.remove();};
    modal.querySelector('[data-duplicate-cancel]').onclick=close;
    modal.querySelector('[data-duplicate-confirm]').onclick=async()=>{const newName=String(modal.querySelector('[data-duplicate-name]').value||'').trim()||name;const btn=modal.querySelector('[data-duplicate-confirm]');btn.disabled=true;try{const saved=await window.UIXNDCCodec.loadLocal(record.id);if(!saved)throw new Error('Project not found');const result=await window.UIXNDCCodec.saveCurrent(saved.bytes,newName,null);close();openLocalNDCModal();status(`Project duplicated as ${result?.name||newName}`);}catch(err){btn.disabled=false;status(`Duplicate failed: ${err.message||err}`);}};
    const input=modal.querySelector('[data-duplicate-name]');input.focus();input.select();
  }

  async function openLocalNDCModal(){
    const host=$('#localNdcList');if(!host)return;
    host.innerHTML='<div class="local-ndc-empty">Loading local projects…</div>';showModal($('#localNdcModal'));
    try{
      await ndcSavePromise;
      const list=await window.UIXNDCCodec.listLocal();
      host.innerHTML='';
      if(!hasFlappyBirdSample()){
        const sample=document.createElement('div');sample.className='local-ndc-sample';
        const info=document.createElement('div');info.className='local-ndc-sample-info';
        const title=document.createElement('strong');title.textContent='Load Sample Flappy Bird';
        const note=document.createElement('small');note.textContent='Fetches samples/flappybird.ndc once and saves it to Local NDC.';
        info.append(title,note);
        const btn=document.createElement('button');btn.type='button';btn.className='btn primary';btn.dataset.action='load-flappybird-sample';btn.textContent='Load Sample';btn.addEventListener('click',()=>loadFlappyBirdSample());
        sample.append(info,btn);host.append(sample);
      }
      if(!list.length){const empty=document.createElement('div');empty.className='local-ndc-empty';empty.textContent='No Local NDC projects saved yet.';host.append(empty);return;}
      list.sort((a,b)=>(b.savedAt||0)-(a.savedAt||0));
      for(const record of list){
        const row=document.createElement('div');row.className='local-ndc-row';
        const open=document.createElement('button');open.type='button';open.className='local-ndc-name';open.textContent=record.name||'Untitled Node2D';open.title='Load this project';open.onclick=()=>loadLocalNDC(record.id);
        const dup=document.createElement('button');dup.type='button';dup.className='local-ndc-edit';UIXIcons.set(dup,'copy');dup.title='Duplicate Project';
        dup.onclick=()=>openDuplicateLocalProject(record);
        const edit=document.createElement('button');edit.type='button';edit.className='local-ndc-edit';UIXIcons.set(edit,'pencil');edit.title='Rename';
        edit.onclick=()=>promptModal('Rename Local NDC','Edit the saved project name.',record.name||'',async value=>{
          const name=String(value||'').trim();if(!name){status('Name is required');return;}
          try{await window.UIXNDCCodec.renameLocal(record.id,name);if(state.project.localNdcId===record.id)state.project.name=name;openLocalNDCModal();status(`Renamed to ${name}`);}catch(err){status(`Rename failed: ${err.message||err}`);}
        });
        const del=document.createElement('button');del.type='button';del.className='local-ndc-delete';UIXIcons.set(del,'close');del.title='Delete';
        del.onclick=()=>askConfirm('Delete Local NDC',`Delete “${record.name||'Untitled Node2D'}” from this device?`,async()=>{
          try{await window.UIXNDCCodec.deleteLocal(record.id);openLocalNDCModal();status('Local NDC deleted');}catch(err){status(`Delete failed: ${err.message||err}`);}
        },'Delete');
        row.append(open,edit,del);host.append(row);
      }
    }catch(err){host.innerHTML=`<div class="local-ndc-empty">Could not read Local NDC: ${esc(err.message||err)}</div>`;}
  }

  async function restoreCurrentProjectFromSession(){
    const remembered=readCurrentProjectSession();
    if(!remembered.name&&!remembered.id)return false;
    try{
      if(remembered.id){const saved=await window.UIXNDCCodec.loadLocal(remembered.id);if(saved){await loadProjectBytes(saved.bytes,saved.name||remembered.name,{localNdcId:saved.id||remembered.id,force:true});return true;}}
      const list=await window.UIXNDCCodec.listLocal();
      const match=list.find(x=>(remembered.id&&String(x.id)===String(remembered.id))||(remembered.name&&String(x.name||'')===String(remembered.name)));
      if(match){const saved=await window.UIXNDCCodec.loadLocal(match.id);if(saved){await loadProjectBytes(saved.bytes,saved.name||match.name,{localNdcId:saved.id||match.id,force:true});return true;}}
    }catch(err){console.error(err);}
    return false;
  }

  async function loadLocalNDC(id){
    try{await ndcSavePromise;const saved=await window.UIXNDCCodec.loadLocal(id);if(!saved){status('Local NDC was not found');return;}await loadProjectBytes(saved.bytes,saved.name||'Local NDC',{localNdcId:saved.id||id});}
    catch(err){console.error(err);status(`Load failed: ${err.message||err}`);}
  }

  function openProjectImport(){const input=$('#projectFileInput');if(input)input.click();}

  function chooseNdcImportMode(name){
    return new Promise(resolve=>{
      const previous=document.getElementById('ndcImportModeModal');
      if(previous){closeModal(previous);previous.remove();}
      const modal=document.createElement('section');
      modal.id='ndcImportModeModal';
      modal.className='modal ndc-import-modal';
      modal.dataset.closeOutside='false';
      modal.innerHTML=`<div class="modal-header"><div><h3>Import NDC</h3><p>Choose how to import “${esc(name||'project.ndc')}”.</p></div><button class="modal-close" type="button" aria-label="Cancel"><i class="ui-svg" data-icon="close"></i></button></div><div class="modal-body"><p><strong>Load</strong> replaces the current project.</p><p><strong>Merge</strong> adds the imported scenes and project content to your current project.</p></div><div class="modal-actions"><button class="btn" type="button" data-import-mode="cancel">Cancel</button><button class="btn" type="button" data-import-mode="merge">Merge</button><button class="btn primary" type="button" data-import-mode="load">Load</button></div>`;
      document.body.append(modal);
      let finished=false;
      const finish=value=>{if(finished)return;finished=true;document.removeEventListener('keydown',onKey,true);closeModal(modal);modal.remove();resolve(value);};
      const onKey=e=>{if(e.key==='Escape'&&!finished){e.preventDefault();e.stopImmediatePropagation();finish(null);}};
      document.addEventListener('keydown',onKey,true);
      modal.querySelectorAll('[data-import-mode]').forEach(button=>button.addEventListener('click',()=>finish(button.dataset.importMode==='cancel'?null:button.dataset.importMode)));
      modal.querySelector('.modal-close').addEventListener('click',()=>finish(null));
      showModal(modal);
    });
  }

  async function importProjectFile(file){
    try{
      const bytes=new Uint8Array(await file.arrayBuffer());
      const mode=await chooseNdcImportMode(file.name);
      if(!mode)return;
      if(mode==='load'){
        await loadProjectBytes(bytes,file.name,{localNdcId:null,force:true});
        return;
      }
      const data=window.UIXNDCCodec?.decode?.(bytes);
      await mergeProjectData(data,file.name);
    }catch(err){console.error(err);status(`Import failed: ${err.message||err}`);}
  }

  function openProjectJSONImport(){
    const input=$('#projectJsonFileInput');
    if(input)input.click();
  }

  async function importProjectJSONFile(file){
    try{
      const jsonText=(await file.text()).replace(/^\uFEFF/,'');
      const parsed=JSON.parse(jsonText);
      if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('The JSON root must be a Node2D project object.');
      if(!Array.isArray(parsed.scenes)||!parsed.scenes.length)throw new Error('This JSON does not contain a valid Node2D scenes array.');
      const data={...parsed};
      delete data.__ndc;
      if(!data.project||typeof data.project!=='object'||Array.isArray(data.project))data.project={name:String(file.name||'Imported JSON').replace(/\.json$/i,'')};
      const importedName=String(data.project.name||file.name||'Imported JSON');
      const apply=async()=>{
        try{
          await applyProjectData(data,{localNdcId:null});
          status(`Imported raw JSON · ${importedName}`);
        }catch(error){console.error(error);status(`JSON import failed: ${error.message||error}`);}
      };
      if(hasLoadedProject()&&!window.__UIX_STANDALONE__){
        askConfirm('Replace Current Project',`Import “${importedName}” from raw JSON and replace the current project?`,apply,'Import');
      }else apply();
    }catch(err){console.error(err);status(`JSON import failed: ${err.message||err}`);}
  }

  async function loadProjectFromURL(urlText){
    try{
      const url=new URL(urlText,location.href);
      const response=await fetch(url.href,{cache:'no-store'});
      if(!response.ok)throw new Error(`HTTP ${response.status}`);
      const bytes=new Uint8Array(await response.arrayBuffer());
      await loadProjectBytes(bytes,url.pathname.split('/').pop()||'URL NDC',{localNdcId:null});
    }catch(err){console.error(err);status(`URL load failed: ${err.message||err}`);}
  }

  function mergeUniqueId(prefix,used){
    let id;
    do{id=`${prefix}-merge-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;}while(used.has(id));
    used.add(id);
    return id;
  }

  function walkProjectTree(items,callback){
    (Array.isArray(items)?items:[]).forEach(item=>{if(!item||typeof item!=='object')return;callback(item);if(item.type==='folder')walkProjectTree(item.children,callback);});
  }

  async function mergeProjectData(data,label='NDC Project'){
    if(!data||!Array.isArray(data.scenes)||!data.scenes.length)throw new Error('NDC project contains no scenes');
    const embeddedAddonResults=await window.UIXAddons?.importEmbeddedPackages?.(data.__addonPackages||[])||[];
    const currentAddonConfig=window.UIXAddons?.getProjectConfig?.()||{active:[]};
    const importedAddonConfig=data.addons?.active||[];
    const mergedAddonConfig=currentAddonConfig.active.slice();
    const knownAddonUuids=new Set(mergedAddonConfig.map(x=>String(x.uuid||'').toLowerCase()));
    importedAddonConfig.forEach(item=>{const uuid=String(item?.uuid||'').toLowerCase();if(uuid&&!knownAddonUuids.has(uuid)){mergedAddonConfig.push({uuid,version:String(item.version||'')});knownAddonUuids.add(uuid);}});
    await window.UIXAddons?.restoreProject?.({active:mergedAddonConfig},[]);
    ensureProject();
    flushPendingValueEditors();
    flushPendingHistory();
    const imported=cloneSaveValue(data,false);
    delete imported.__addonPackages;
    const importedScenes=Array.isArray(imported.scenes)?imported.scenes:[];
    const sceneIdMap=new Map(),nodeIdMap=new Map(),assetIdMap=new Map(),scriptIdMap=new Map(),variableIdMap=new Map(),referenceMap=new Map(),displayLabelMap=new Map();
    const usedSceneIds=new Set(state.scenes.map(scene=>String(scene.id||'')));
    const usedNodeIds=new Set();
    const usedAssetIds=new Set(allProjectAssets().map(asset=>String(asset?.id||'')));
    const usedScriptIds=new Set(Object.values(state.script.nodesByNode||{}).flat().map(sn=>String(sn?.id||'')));
    state.scenes.forEach(scene=>walkProjectTree(scene?.nodes,node=>{if(node.id!=null)usedNodeIds.add(String(node.id));}));
    importedScenes.forEach(scene=>{const old=String(scene?.id||'');if(old)sceneIdMap.set(old,mergeUniqueId('scene',usedSceneIds));});
    importedScenes.forEach(scene=>walkProjectTree(scene?.nodes,node=>{const old=String(node?.id??'');if(old)nodeIdMap.set(old,mergeUniqueId(node.type==='folder'?'folder':'node',usedNodeIds));}));
    const savedAssets=imported.assets||{};
    ['Sprite','Audio','MIDI','Font'].forEach(type=>{(Array.isArray(savedAssets[type])?savedAssets[type]:[]).forEach(asset=>{const old=String(asset?.id||'');if(old&&!assetIdMap.has(old))assetIdMap.set(old,mergeUniqueId('asset',usedAssetIds));});});

    const usedFolderIds=new Set();
    state.scenes.forEach(scene=>walkProjectTree(scene?.nodes,node=>{if(node.type==='folder'&&Number.isInteger(Number(node.folderId)))usedFolderIds.add(Number(node.folderId));}));
    let nextFolder=Math.max(Number(state.nextFolderId)||1,...[...usedFolderIds].map(value=>value+1),1);
    const usedNumericIds=new Set();
    state.scenes.forEach(scene=>walkProjectTree(scene?.nodes,node=>{if(node.type==='node'&&Number.isFinite(Number(node.numericId)))usedNumericIds.add(Number(node.numericId));}));
    let nextNumeric=Math.max(Number(state.nextNodeId)||1,...[...usedNumericIds].map(value=>value+1),1);
    importedScenes.forEach(scene=>walkProjectTree(scene?.nodes,node=>{
      if(node.type==='folder'){
        const oldFolder=String(node.folderId??'');
        const oldFolderLabel=oldFolder!==''&&Number.isFinite(Number(oldFolder))?`${node.name||'Folder'} [${Number(oldFolder)}]`:'';
        while(usedFolderIds.has(nextFolder))nextFolder++;
        node.folderId=nextFolder;usedFolderIds.add(nextFolder++);
        if(oldFolderLabel)displayLabelMap.set(oldFolderLabel,`${node.name||'Folder'} [${node.folderId}]`);
      }else if(node.type==='node'){
        const oldNumeric=Number(node.numericId);
        const oldLabel=Number.isFinite(oldNumeric)?`${node.name||'Node'} [${oldNumeric}]`:'';
        while(usedNumericIds.has(nextNumeric))nextNumeric++;
        node.numericId=nextNumeric;usedNumericIds.add(nextNumeric++);
        if(oldLabel){displayLabelMap.set(oldLabel,`${node.name||'Node'} [${node.numericId}]`);const sub=node.components?.find(component=>component?.type==='subcamera');if(sub?.name)displayLabelMap.set(`${sub.name} [${oldNumeric}]`,`${sub.name} [${node.numericId}]`);}
      }
      const oldId=String(node.id??'');if(oldId&&nodeIdMap.has(oldId))node.id=nodeIdMap.get(oldId);
    }));
    importedScenes.forEach(scene=>{const oldId=String(scene.id||'');if(oldId&&sceneIdMap.has(oldId))scene.id=sceneIdMap.get(oldId);});

    const remapReferences=(value,seen=new WeakMap())=>{
      if(typeof value==='string')return referenceMap.get(value)||displayLabelMap.get(value)||value;
      if(value===null||typeof value!=='object')return value;
      if(seen.has(value))return seen.get(value);
      if(value instanceof ArrayBuffer)return value.slice(0);
      if(ArrayBuffer.isView(value)){try{return new value.constructor(value);}catch{return value.slice?.(0)||value;}}
      const out=Array.isArray(value)?[]:{};seen.set(value,out);
      Object.keys(value).forEach(key=>{out[key]=remapReferences(value[key],seen);});
      return out;
    };
    sceneIdMap.forEach((newId,oldId)=>referenceMap.set(oldId,newId));
    nodeIdMap.forEach((newId,oldId)=>referenceMap.set(oldId,newId));
    assetIdMap.forEach((newId,oldId)=>referenceMap.set(oldId,newId));

    const assetCounts={Sprite:0,Audio:0,MIDI:0,Font:0};
    ['Sprite','Audio','MIDI','Font'].forEach(type=>{
      const source=Array.isArray(savedAssets[type])?savedAssets[type]:[];
      source.forEach((original,index)=>{
        const asset=cloneSaveValue(original,false);
        const oldId=String(asset.id||'');
        if(oldId&&assetIdMap.has(oldId))asset.id=assetIdMap.get(oldId);else asset.id=mergeUniqueId('asset',usedAssetIds);
        const fallbackExt=type==='MIDI'?'.mid':type==='Audio'?'.uixaudio':type==='Font'?'.ttf':'.png';
        asset.filename=uniqueAssetFilename(asset.filename||`${asset.name||type}${fallbackExt}`);
        asset.name=splitAssetFilename(asset.filename).base;
        asset.type=asset.type|| (type==='Font'?'font/ttf':type==='MIDI'?'audio/midi':type==='Audio'?'application/octet-stream':'image/png');
        state.assets[type].push(asset);assetCounts[type]++;
        if(type==='Font')loadFontAsset(asset);
      });
    });

    const sourceGlobals=Array.isArray(imported.globalVariables)?imported.globalVariables:[];
    const sourceServers=Array.isArray(imported.serverVariables)?imported.serverVariables:[];
    const variableNameMaps={Global:new Map(),Server:new Map()};
    const addVariables=(source,target,scope)=>{
      const used=new Set(target.map(variable=>String(variable?.name||'').toLowerCase()));
      source.forEach(original=>{
        const variable=cloneSaveValue(original,false);const oldName=String(variable.name||'Variable');let name=oldName,i=2;
        while(used.has(name.toLowerCase()))name=`${oldName}${i++}`;
        used.add(name.toLowerCase());if(name!==oldName)variableNameMaps[scope].set(oldName,name);
        const oldId=String(variable.id||'');variable.id=`var-merge-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;if(oldId)variableIdMap.set(oldId,variable.id);
        variable.name=name;variable.access=scope;target.push(variable);
      });
    };
    addVariables(sourceGlobals,state.globalVariables,'Global');
    addVariables(sourceServers,state.serverVariables,'Server');
    variableIdMap.forEach((newId,oldId)=>referenceMap.set(oldId,newId));

    const importedNodeVars=imported.localVarsByNode||{};
    Object.keys(importedNodeVars).forEach(oldNodeId=>{
      const newNodeId=nodeIdMap.get(String(oldNodeId));if(!newNodeId)return;
      state.localVarsByNode[newNodeId]=(Array.isArray(importedNodeVars[oldNodeId])?cloneSaveValue(importedNodeVars[oldNodeId],false):[]).map(variable=>{const v=variable;const old=String(v?.id||'');v.id=`var-merge-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;if(old)variableIdMap.set(old,v.id);return v;});
    });
    importedScenes.forEach(scene=>{
      const oldVarsKey=Object.keys(imported.sceneVariablesByScene||{}).find(key=>sceneIdMap.get(String(key))===scene.id);
      const legacyVars=oldVarsKey?imported.sceneVariablesByScene[oldVarsKey]:null;
      if(!Array.isArray(scene.variables))scene.variables=Array.isArray(legacyVars)?cloneSaveValue(legacyVars,false):[];
      scene.variables=scene.variables.map(variable=>{const v=variable;const old=String(v?.id||'');v.id=`var-merge-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;if(old)variableIdMap.set(old,v.id);return v;});
    });
    variableIdMap.forEach((newId,oldId)=>referenceMap.set(oldId,newId));

    const srcScript=imported.script||{};
    const mappedNodesByNode=Object.create(null),mappedConnectionsByNode=Object.create(null),mappedViewsByNode=Object.create(null);
    Object.entries(srcScript.nodesByNode||{}).forEach(([oldOwnerId,sourceNodes])=>{
      const newOwnerId=nodeIdMap.get(String(oldOwnerId));if(!newOwnerId)return;
      mappedNodesByNode[newOwnerId]=cloneSaveValue(Array.isArray(sourceNodes)?sourceNodes:[],false).map(sn=>{
        const oldId=String(sn?.id||'');sn.id=mergeUniqueId('snode',usedScriptIds);if(oldId)scriptIdMap.set(oldId,sn.id);return sn;
      });
    });
    scriptIdMap.forEach((newId,oldId)=>referenceMap.set(oldId,newId));
    const remapScopedVariableValues=sn=>{
      const values=Array.isArray(sn?.values)?sn.values:[];
      const readEntryValue=entry=>entry?.type==='selector'?(Object.prototype.hasOwnProperty.call(entry,'selected')?entry.selected:entry.value):entry?.value;
      const readValue=name=>readEntryValue(values.find(entry=>String(entry?.name||'')===name));
      const scope=String(readValue('Type')||readValue('Scope')||'');
      const map=variableNameMaps[scope];
      if(map){const field=values.find(entry=>String(entry?.name||'')==='Name');if(field){const oldName=String(readEntryValue(field)??'');if(map.has(oldName)){if(field.type==='selector')field.selected=map.get(oldName);else field.value=map.get(oldName);}}}
      if(sn?.expressions&&typeof sn.expressions==='object')Object.keys(sn.expressions).forEach(path=>{
        let expression=String(sn.expressions[path]??'');
        for(const [oldName,newName] of variableNameMaps.Global){
          const escaped=String(oldName).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
          const pattern=new RegExp('(ctx\\s*\\.\\s*(?:global|globals|globalVariables)\\s*\\.\\s*)'+escaped+'\\b','g');
          expression=expression.replace(pattern,(match,prefix)=>prefix+newName);
        }
        for(const [oldName,newName] of variableNameMaps.Server){
          const escaped=String(oldName).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
          const pattern=new RegExp('(ctx\\s*\\.\\s*(?:server|servers|serverVariables)\\s*\\.\\s*)'+escaped+'\\b','g');
          expression=expression.replace(pattern,(match,prefix)=>prefix+newName);
        }
        sn.expressions[path]=expression;
      });
    };
    Object.values(mappedNodesByNode).forEach(list=>list.forEach(remapScopedVariableValues));
    Object.entries(srcScript.connectionsByNode||{}).forEach(([oldOwnerId,connections])=>{
      const newOwnerId=nodeIdMap.get(String(oldOwnerId));if(!newOwnerId)return;
      mappedConnectionsByNode[newOwnerId]=cloneSaveValue(Array.isArray(connections)?connections:[],false).map(connection=>({...connection,from:scriptIdMap.get(String(connection.from))||connection.from,to:scriptIdMap.get(String(connection.to))||connection.to}));
    });
    Object.entries(srcScript.viewsByNode||{}).forEach(([oldOwnerId,view])=>{const newOwnerId=nodeIdMap.get(String(oldOwnerId));if(newOwnerId)mappedViewsByNode[newOwnerId]=cloneSaveValue(view,false);});

    const importedUiComponents=imported.uiComponentsByScene||{};
    Object.entries(importedUiComponents).forEach(([oldSceneId,items])=>{const newSceneId=sceneIdMap.get(String(oldSceneId));if(newSceneId)state.uiComponentsByScene[newSceneId]=remapReferences(cloneSaveValue(items,false));});
    importedScenes.forEach(scene=>{
      scene.nodes=remapReferences(scene.nodes||[]);
      scene.worldScene=remapReferences(scene.worldScene||{skyBox:null,skyBoxes:[]});
      scene.variables=remapReferences(scene.variables||[]);
      normalizeWorldScene(scene);
      state.scenes.push(scene);
      state.sceneVariablesByScene[scene.id]=scene.variables;
    });
    Object.entries(mappedNodesByNode).forEach(([owner,nodes])=>{state.script.nodesByNode[owner]=remapReferences(nodes);});
    Object.entries(mappedConnectionsByNode).forEach(([owner,connections])=>{state.script.connectionsByNode[owner]=remapReferences(connections);});
    Object.entries(mappedViewsByNode).forEach(([owner,view])=>{state.script.viewsByNode[owner]=remapReferences(view);});
    Object.keys(imported.sceneVariablesByScene||{}).forEach(oldSceneId=>{
      const newSceneId=sceneIdMap.get(String(oldSceneId));if(!newSceneId)return;
      const scene=state.scenes.find(item=>item.id===newSceneId);if(scene&&Array.isArray(scene.variables))state.sceneVariablesByScene[newSceneId]=scene.variables;
    });
    state.nextNodeId=Math.max(nextNumeric,Number(imported.nextNodeId)||1);
    state.nextFolderId=Math.max(nextFolder,Number(imported.nextFolderId)||1);
    const importedVariableCount=sourceGlobals.length+sourceServers.length+Object.values(importedNodeVars).reduce((sum,list)=>sum+(Array.isArray(list)?list.length:0),0)+importedScenes.reduce((sum,scene)=>sum+(Array.isArray(scene.variables)?scene.variables.length:0),0);
    state.nextVariableId=Math.max(Number(state.nextVariableId)||1,Number(imported.nextVariableId)||1)+importedVariableCount;
    enforceVariableUniqueness();
    syncEmbeddedAssetsFromValue({scenes:state.scenes,script:{nodesByNode:state.script.nodesByNode,connectionsByNode:state.script.connectionsByNode,viewsByNode:state.script.viewsByNode},game:state.game});
    normalizeAssetFilenames();ensureAssetIds();
    Object.values(mappedNodesByNode).forEach(list=>list.forEach(sn=>remapScopedVariableValues(sn)));
    normalizeSelectionState();syncSceneCamera();
    projectMutationRevision++;
    renderAll();
    flushPendingHistory();
    rememberCurrentProjectSession();resetAutoSaveTimer();
    const totalAssets=Object.values(assetCounts).reduce((sum,count)=>sum+count,0);
    status(`Merged ${label}: ${importedScenes.length} scene${importedScenes.length===1?'':'s'} and ${totalAssets} asset${totalAssets===1?'':'s'} added`);
  }

  async function copyEntireProjectToClipboard(){
    try{
      ensureProject();flushPendingValueEditors();flushPendingHistory();
      syncEmbeddedAssetsFromValue({scenes:state.scenes,script:{nodesByNode:state.script.nodesByNode,connectionsByNode:state.script.connectionsByNode,viewsByNode:state.script.viewsByNode},game:state.game});
      normalizeAssetFilenames();ensureAssetIds();
      const source=cloneSaveValue(collectProjectData(),false);
      const bytesPromise=encodeProjectInWorkerParts(source);
      window.UIXClipboard?.setProjectNdc?.(source,bytesPromise);
      const bytes=await bytesPromise;
      const systemWritten=await (window.UIXClipboard?.lastWrite||Promise.resolve(false));
      status(systemWritten?`Copied entire project NDC · ${Math.round(bytes.length/1024)} KB`:`Copied entire project internally · ${Math.round(bytes.length/1024)} KB (system clipboard unavailable)`);
    }catch(err){console.error(err);status(`Copy entire project failed: ${err.message||err}`);}
  }

  async function pasteEntireProjectFromClipboard(){
    try{
      await window.UIXClipboard?.readExternal?.();
      const record=window.UIXClipboard?.getRecord?.();
      if(record?.type!=='project'||!record.payload||!Array.isArray(record.payload.scenes))return status(record?`Clipboard contains ${record.type}, not an entire NDC project`:'Clipboard does not contain an NDC project');
      await mergeProjectData(record.payload,'Clipboard NDC');
    }catch(err){console.error(err);status(`Paste entire project failed: ${err.message||err}`);}
  }

  async function exportProjectNDC(){
    openNdcTransferModal('Export NDC','Encoding project data and active Addon packages.');
    try{
      ensureProject();
      const source=collectProjectData();
      const bytes=await encodeProjectInWorkerParts(source,(p,t)=>setNdcTransferProgress(p,t));
      if(ndcTransferCancelled)return;
      const filename=`${String(state.project.name||'project').replace(/[^a-z0-9._-]+/gi,'_')}.ndc`;
      setNdcTransferProgress(98,'Starting download…');
      downloadBytes(bytes,filename,'application/x-ndc');
      setNdcTransferProgress(100,'Export complete.');
      status(`Exported .ndc · ${Math.round(bytes.length/1024)} KB`);
      setTimeout(closeNdcTransferModal,300);
    }catch(err){if(!ndcTransferCancelled){console.error(err);setNdcTransferProgress(0,`Export failed: ${err.message||err}`);status(`Export failed: ${err.message||err}`);setTimeout(closeNdcTransferModal,600);}}
  }


  function prepareRawProjectJSON(){
    ensureProject();
    flushPendingValueEditors();
    flushPendingHistory();
    syncEmbeddedAssetsFromValue({scenes:state.scenes,script:{nodesByNode:state.script.nodesByNode,connectionsByNode:state.script.connectionsByNode,viewsByNode:state.script.viewsByNode},game:state.game});
    normalizeAssetFilenames();
    ensureAssetIds();
    return cloneSaveValue(collectProjectData(),true);
  }

  function rawProjectJSONText(){
    const source=prepareRawProjectJSON();
    return JSON.stringify(source,null,2);
  }

  function rawProjectJSONFilename(){
    const base=String(state.project?.name||'Node2D Project').trim().replace(/[^a-z0-9._-]+/gi,'_').replace(/^\.+|\.+$/g,'')||'Node2D_Project';
    return `${base}.json`;
  }

  function exportProjectJSON(){
    try{
      const json=rawProjectJSONText();
      const bytes=new TextEncoder().encode(json);
      downloadBytes(bytes,rawProjectJSONFilename(),'application/json;charset=utf-8');
      status(`Exported raw JSON · ${Math.round(bytes.length/1024)} KB`);
    }catch(err){console.error(err);status(`JSON export failed: ${err.message||err}`);}
  }

  function highlightJSONLine(line){
    const tokenPattern=/"(?:\\.|[^"\\])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b|[{}\[\],:]/g;
    let html='',last=0,match;
    while((match=tokenPattern.exec(line))){
      html+=esc(line.slice(last,match.index));
      const token=match[0];
      let type='json-punctuation';
      if(token[0]==='"'){
        const tail=line.slice(tokenPattern.lastIndex);
        type=/^\s*:/.test(tail)?'json-key':'json-string';
      }else if(token==='true'||token==='false')type='json-boolean';
      else if(token==='null')type='json-null';
      else if(token[0]==='-'||/\d/.test(token[0]))type='json-number';
      html+=`<span class="${type}">${esc(token)}</span>`;
      last=tokenPattern.lastIndex;
    }
    return html+esc(line.slice(last));
  }

  function openProjectJSONViewer(){
    try{
      const json=rawProjectJSONText();
      const lines=json.split('\n');
      const host=$('#jsonViewerContent');
      const stats=$('#jsonViewerStats');
      if(!host)throw new Error('JSON viewer is unavailable');
      host.innerHTML=`<div class="json-viewer-lines">${lines.map((line,index)=>`<div class="json-view-line"><span class="json-line-no">${index+1}</span><code>${highlightJSONLine(line)}</code></div>`).join('')}</div>`;
      if(stats){
        const size=new TextEncoder().encode(json).length;
        const prettySize=size<1024?`${size} B`:`${(size/1024).toFixed(1)} KB`;
        stats.textContent=`${lines.length.toLocaleString()} lines · ${prettySize} · ${state.project?.name||'Untitled Node2D'}`;
      }
      showModal($('#jsonViewerModal'));
      if(host)host.scrollTop=0;
    }catch(err){console.error(err);status(`Could not open JSON viewer: ${err.message||err}`);}
  }

  let exportPwaManifest={};
  function getExportSettings(){
    const s=state.project.exportSettings||{};
    return {name:String(s.name||state.project.name||'My Project'),version:String(s.version||'1.0.0'),iconAssetId:s.iconAssetId||'',iconName:s.iconName||'',pwa:!!s.pwa,manifest:clone(s.manifest||{}),splashEnabled:s.splashEnabled!==false,splashIconAssetId:s.splashIconAssetId||'',splashIconName:s.splashIconName||'',splashTitle:String(s.splashTitle||'Node2D')};
  }
  function defaultPwaManifest(name,version){
    return {name,short_name:String(name).slice(0,32),version,start_url:'./',display:'fullscreen',orientation:'landscape',theme_color:state.camera?.bgColor||'#202020',background_color:state.camera?.bgColor||'#202020',description:`${name} — Node2D Project`};
  }
  function getExportIconAsset(){
    const s=getExportSettings();return (state.assets.Sprite||[]).find(a=>a.id===s.iconAssetId)||null;
  }
  function getExportSplashAsset(){
    const s=getExportSettings();return (state.assets.Sprite||[]).find(a=>a.id===s.splashIconAssetId)||null;
  }
  function syncExportPwaFields(){
    const m=exportPwaManifest||defaultPwaManifest(String($('#exportProjectName')?.value||state.project.name||'My Project'),String($('#exportProjectVersion')?.value||'1.0.0'));
    $('#pwaName').value=m.name||'';$('#pwaShortName').value=m.short_name||'';$('#pwaStartUrl').value=m.start_url||'./';$('#pwaDisplay').value=m.display||'standalone';$('#pwaOrientation').value=m.orientation||'any';$('#pwaThemeColor').value=m.theme_color||'#202020';$('#pwaBackgroundColor').value=m.background_color||'#202020';$('#pwaDescription').value=m.description||'';$('#pwaManifestJson').value=JSON.stringify(m,null,2);$('#pwaJsonError').textContent='';
  }
  function readExportPwaFields(){
    return {name:String($('#pwaName')?.value||$('#exportProjectName')?.value||'My Project').trim(),short_name:String($('#pwaShortName')?.value||'').trim(),version:String($('#exportProjectVersion')?.value||'1.0.0').trim()||'1.0.0',start_url:String($('#pwaStartUrl')?.value||'./').trim()||'./',display:String($('#pwaDisplay')?.value||'standalone'),orientation:String($('#pwaOrientation')?.value||'any'),theme_color:String($('#pwaThemeColor')?.value||'#202020').trim(),background_color:String($('#pwaBackgroundColor')?.value||'#202020').trim(),description:String($('#pwaDescription')?.value||'').trim()};
  }
  function updateExportPwaJson(){
    const m={...(exportPwaManifest||{}) ,...readExportPwaFields()};if(m.display==='browser')delete m.display;const icon=getExportIconAsset();if(icon){m.icons=[{src:'assets/icon'+(String(icon.filename||'').toLowerCase().endsWith('.svg')?'.svg':'.png'),sizes:'any',type:icon.type||'image/png'}];} else delete m.icons;exportPwaManifest=m;$('#pwaManifestJson').value=JSON.stringify(m,null,2);$('#pwaJsonError').textContent='';
  }
  function setExportProgress(pct,text,visible=true){const box=$('#exportProgressBox'),bar=$('#exportProgressBar'),label=$('#exportProgressText'),num=$('#exportProgressPct');if(!box)return;box.hidden=!visible;if(bar)bar.style.width=`${Math.max(0,Math.min(100,pct))}%`;if(label)label.textContent=text||'';if(num)num.textContent=`${Math.round(Math.max(0,Math.min(100,pct)))}%`;}
  function openExportProjectModal(){
    ensureProject();
    const s=getExportSettings();
    const name=$('#exportProjectName');
    const version=$('#exportProjectVersion');
    const pwa=$('#exportPwaEnabled');
    const editor=$('#exportPwaEditor');
    const iconButton=$('#exportProjectIcon');
    const splashEnabled=$('#exportSplashEnabled'),splashIconButton=$('#exportSplashIcon'),splashTitle=$('#exportSplashTitle');
    if(name) name.value=s.name||state.project.name||'My Project';
    if(version) version.value=s.version||'1.0.0';
    if(pwa) pwa.checked=!!s.pwa;
    if(editor) editor.hidden=!s.pwa;
    const icon=getExportIconAsset();
    if(iconButton) iconButton.textContent=icon?.name||s.iconName||'Select Sprite';
    const splashIcon=getExportSplashAsset();
    if(splashEnabled) splashEnabled.checked=s.splashEnabled!==false;
    if(splashIconButton) splashIconButton.textContent=splashIcon?.name||s.splashIconName||'Select Sprite';
    if(splashTitle) splashTitle.value=s.splashTitle||'Node2D';
    exportPwaManifest=clone(s.manifest&&typeof s.manifest==='object' ? s.manifest : defaultPwaManifest(name?.value||state.project.name||'My Project',version?.value||'1.0.0'));
    if(s.pwa) syncExportPwaFields();
    else if($('#pwaManifestJson')) $('#pwaManifestJson').value=JSON.stringify(exportPwaManifest,null,2);
    setExportProgress(0,'Ready to download',false);
    showModal($('#exportProjectModal'));
  }
  function applyPwaJson(){
    try{const raw=JSON.parse($('#pwaManifestJson').value||'{}');if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('manifest must be a JSON object');exportPwaManifest=raw;syncExportPwaFields();status('manifest.json applied');}catch(err){$('#pwaJsonError').textContent=String(err.message||err);}
  }
  async function downloadExportProject(){
    const btn=$('#exportProjectDownload');
    if(btn)btn.disabled=true;
    try{
      ensureProject();
      const name=String($('#exportProjectName').value||state.project.name||'My Project').trim()||'My Project';
      const version=String($('#exportProjectVersion').value||'1.0.0').trim()||'1.0.0';
      const pwa=!!$('#exportPwaEnabled').checked;
      const icon=getExportIconAsset();
      const splashEnabled=$('#exportSplashEnabled')?.checked!==false;
      const splashIcon=getExportSplashAsset();
      const splashTitle=String($('#exportSplashTitle')?.value||'Node2D').trim()||'Node2D';
      let manifest=null;
      if(pwa){
        manifest={...(exportPwaManifest||{}),...readExportPwaFields()};
        manifest.name=manifest.name||name;manifest.version=version;
        if(icon)manifest.icons=[{src:'assets/icon'+(String(icon.filename||'').toLowerCase().endsWith('.svg')?'.svg':'.png'),sizes:'any',type:icon.type||'image/png'}];
        else delete manifest.icons;
      }
      state.project.exportSettings={name,version,iconAssetId:icon?.id||'',iconName:icon?.name||'',pwa,manifest:clone(manifest||{}),splashEnabled,splashIconAssetId:splashIcon?.id||'',splashIconName:splashIcon?.name||'',splashTitle};
      setExportProgress(2,'Building project data…',true);
      const ndc=await buildProjectNDC();
      setExportProgress(8,'Packaging existing Playtime files…',true);
      const result=await window.UIXProjectExporter.exportProject({name,version,pwa,manifest,iconAsset:icon,splash:{enabled:splashEnabled,iconAsset:splashIcon,title:splashTitle},screenType:state.game.screenType,projectNdc:ndc,needMidi:(state.assets.MIDI||[]).length>0,needAddons:(window.UIXAddons?.getProjectConfig?.().active||[]).length>0,onProgress:(p,t)=>setExportProgress(Math.max(8,p),t,true)});
      setExportProgress(100,`Download started · ${result.name}`,true);
      status(`Exported Project · ${name}`);
      setTimeout(()=>closeModal($('#exportProjectModal')),350);
    }catch(err){
      console.error(err);
      setExportProgress(0,`Export failed: ${err.message||err}`,true);
      status(`Export Project failed: ${err.message||err}`);
    }finally{if(btn)btn.disabled=false;}
  }
  async function toggleFullscreen(){
    try{
      if(!document.fullscreenElement){
        await document.body.requestFullscreen();
      }else{
        await document.exitFullscreen();
      }
    }catch{
      status('Fullscreen is unavailable');
    }
    updateFullscreenButton();
  }
  function updateFullscreenButton(){const f=!!document.fullscreenElement;$('#fullscreenButton').title=f?'Unfullscreen':'Fullscreen';}

  function openGameSettings(){
    ensureGameSettings();
    const host=$('#preferredSceneControl');
    if(host){
      host.innerHTML='';
      const options=state.scenes.map(s=>s.name);
      const selected=state.scenes.find(s=>s.id===state.game.preferredSceneId)||state.scenes[0];
      state.game.preferredSceneId=selected?.id||'';
      const wrap=customSelect(selected?.name||'No Scene',options,name=>{const scene=state.scenes.find(s=>s.name===name);if(scene){state.game.preferredSceneId=scene.id;resetAutoSaveTimer();status(`Preferred Scene: ${scene.name}`);}},null,null,'Preferred Scene',()=>state.scenes.find(s=>s.id===state.game.preferredSceneId)?.name||'No Scene');
      wrap.classList.add('preferred-scene-custom-select');host.append(wrap);
    }
    const screenHost=$('#screenTypeControl');
    if(screenHost){
      screenHost.innerHTML='';
      const wrap=customSelect(state.game.screenType,SCREEN_TYPES,value=>{
        state.game.screenType=normalizeScreenType(value);
        drawWorkplace();requestWorkplaceDraw();updateGameScreenPreview();resetAutoSaveTimer();
        status(`Screen Type: ${state.game.screenType}`);
      },null,null,'Screen Type',()=>state.game.screenType);
      wrap.classList.add('screen-type-custom-select');screenHost.append(wrap);
    }
    const reqHost=$('#gameRequirementsControl');
    if(reqHost){
      reqHost.innerHTML='';
      const reqs=[...new Set(scriptNodes.map(n=>n.require).filter(Boolean))];
      if(!reqs.length)reqHost.innerHTML='<span class="game-settings-muted">No optional features required by the current ScriptNode library.</span>';
      reqs.forEach(req=>{
        const label=document.createElement('label');label.className='game-setting-check';
        const input=document.createElement('input');input.type='checkbox';input.checked=state.game.requirements[req]===true;
        input.addEventListener('change',()=>enableScriptNodeRequirement(req,input.checked));
        const text=document.createElement('span');text.textContent=req;label.append(input,text);reqHost.append(label);
      });
    }
    const micSection=$('#micSettingsSection');
    if(micSection){
      micSection.hidden=state.game.requirements['Use Mic']!==true;
      const lang=$('#micSpeechLanguage');if(lang){lang.value=state.game.mic.speechLanguage||'en-US';lang.onchange=()=>{state.game.mic.speechLanguage=lang.value.trim()||'en-US';resetAutoSaveTimer();};}
      const continuous=$('#micSpeechContinuous');if(continuous){continuous.checked=state.game.mic.continuous!==false;continuous.onchange=()=>{state.game.mic.continuous=continuous.checked;resetAutoSaveTimer();};}
      const interim=$('#micSpeechInterim');if(interim){interim.checked=state.game.mic.interimResults!==false;interim.onchange=()=>{state.game.mic.interimResults=interim.checked;resetAutoSaveTimer();};}
    }
    showModal($('#gameSettingsModal'));
    updateGameScreenPreview();
  }

  // ---------------- Assets ----------------
  function openAudioPreview(asset){
    if(!asset?.value)return;
    const existing=$('#audioPreviewModal');existing?.remove();
    const modal=document.createElement('section');modal.id='audioPreviewModal';modal.className='modal audio-preview-modal';modal.dataset.closeOutside='true';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
    modal.innerHTML=`<div class="modal-header"><div><h3>Audio Preview</h3><p>${esc(asset.name||asset.filename||'Audio')}</p></div><button class="modal-close" type="button"><i class="ui-svg" data-icon="close"></i></button></div><div class="audio-preview-body"></div><div class="modal-actions"><button class="btn" type="button">Close</button></div>`;
    document.body.append(modal);
    const body=$('.audio-preview-body',modal),audio=document.createElement('audio');audio.controls=true;audio.preload='metadata';audio.src=asset.value;audio.style.width='100%';body.append(audio);
    Object.assign(body.style,{padding:'18px',minHeight:'88px',display:'grid',placeItems:'center'});
    Object.assign(modal.style,{width:'min(520px,calc(100vw - 24px))'});
    const close=()=>{try{audio.pause();audio.currentTime=0;}catch{}closeModal(modal);modal.remove();};$('.modal-close',modal).onclick=close;$('.modal-actions .btn',modal).onclick=close;
    showModal(modal);
  }
  function openAssetManager(){state.assetManagerSelection=new Set();state.assetManagerSelectionAnchorKey='';state.assetManagerSelectMode=false;renderAssetManager();showModal($('#assetModal'));}
  function updateAssetManagerSelectionUI(){
    const modal=$('#assetModal');if(!modal)return;
    const set=state.assetManagerSelection instanceof Set?state.assetManagerSelection:new Set();
    const order=new Map([...set].map((k,i)=>[k,i+1]));
    modal.querySelectorAll('.asset-card[data-asset-key]').forEach(card=>{
      const selected=set.has(card.dataset.assetKey);card.classList.toggle('asset-selected',selected);
      const preview=card.querySelector('.asset-preview');if(!preview)return;
      let badge=preview.querySelector('.selection-order-badge');
      if(selected){if(!badge){badge=document.createElement('span');badge.className='selection-order-badge';preview.append(badge);}badge.textContent=String(order.get(card.dataset.assetKey)||'');badge.hidden=false;}
      else if(badge)badge.remove();
      const mark=preview.querySelector('.asset-selection-mark');if(mark)UIXIcons.set(mark,selected?'check':'add');
      card.title=selected?`Selected ${order.get(card.dataset.assetKey)}`:'Tap or drag to select';
    });
    const title=modal.querySelector('.asset-section-title .selection-count');if(title)title.textContent=`${set.size} selected`;
  }
  function selectAssetManagerAsset(asset,e={},dragAdd=false){
    const list=state.assets[state.activeAssetTab]||[],key=assetKey(asset),keys=list.map(assetKey),set=state.assetManagerSelection instanceof Set?state.assetManagerSelection:new Set(),mods=resolvedEditorModifiers(e);
    const anchor=state.assetManagerSelectionAnchorKey;
    if(state.assetManagerSelectMode&&!mods.shiftKey&&!mods.ctrlKey&&!mods.metaKey&&!dragAdd){
      set.has(key)?set.delete(key):set.add(key);
      state.assetManagerSelection=set;state.assetManagerSelectionAnchorKey=key;
    }else{
      const result=explorerSelection(keys,set,key,anchor,mods,{dragAdd});
      state.assetManagerSelection=result.selected;state.assetManagerSelectionAnchorKey=result.anchorKey;
    }
    updateAssetManagerSelectionUI();
  }
  function toggleAssetManagerSelection(asset){selectAssetManagerAsset(asset,{},false);renderAssetManager();}
  function copySelectedAssets(){
    const selected=selectedAssetManagerAssets();
    if(!selected.length)return status('Select one or more assets first');
    const type=state.activeAssetTab;
    const payload={source:'asset-manager',assets:selected.map(asset=>({category:type,asset:clone(asset)}))};
    const representations={};
    if(type==='Sprite'&&selected.length===1&&/^data:image\/png;base64,/i.test(String(selected[0]?.value||'')))representations['image/png']=selected[0].value;
    window.UIXClipboard?.set?.('assets',payload,{representations});
    status(`${selected.length} ${type.toLowerCase()} asset${selected.length===1?'':'s'} copied`);
  }
  async function pasteSelectedAssets(clipboardAlreadyRead=false){
    if(!clipboardAlreadyRead)await window.UIXClipboard?.readExternal?.();
    const record=window.UIXClipboard?.getRecord?.();
    if(!record)return status('Clipboard is empty or unavailable');
    if(record.type==='image'||record.type==='file'||record.type==='spriteSelection'||record.type==='spriteLayer'){
      const dataUrl=record.type==='image'||record.type==='file'?record.payload?.dataUrl:record.payload?.imageDataUrl;
      const result=importClipboardAssetData({dataUrl,mime:record.payload?.mime,filename:record.payload?.filename||''});
      if(!result.ok)return status(result.message||'The clipboard binary could not be imported');
      renderAssetManager();drawWorkplace();
      status(result.duplicate?`${result.category} is already in the Asset Manager`:`Clipboard ${result.category.toLowerCase()} imported as an asset`);return;
    }
    if(record.type!=='assets')return status(`Clipboard contains ${record.type}, not project assets`);
    const entries=Array.isArray(record.payload?.assets)?record.payload.assets:[];
    if(!entries.length)return status('No assets found in the clipboard');
    let imported=0;const types=new Set();
    for(const entry of entries){
      const category=['Sprite','Audio','MIDI','Font'].includes(entry?.category)?entry.category:state.activeAssetTab;
      const source=entry?.asset;
      if(!source||typeof source!=='object'||!Array.isArray(state.assets[category]))continue;
      const copy=clone(source);copy.id='';
      const fallbackExt=category==='MIDI'?'.mid':category==='Audio'?'.uixaudio':category==='Font'?'.ttf':'.png';
      copy.filename=uniqueAssetFilename(copy.filename||`${copy.name||category}${fallbackExt}`);
      copy.name=splitAssetFilename(copy.filename).base;
      if(category==='Font'){copy.fontFamily=copy.fontFamily||copy.name;loadFontAsset(copy);}
      state.assets[category].push(copy);types.add(category);imported++;
    }
    if(!imported)return status('No compatible assets found in the clipboard');
    syncEmbeddedAssetsFromValue(entries);
    ensureAssetIds();resetAutoSaveTimer();state.assetManagerSelection=new Set();state.assetManagerSelectionAnchorKey='';state.assetManagerSelectMode=false;
    if(types.size===1)state.activeAssetTab=[...types][0];
    renderAssetManager();drawWorkplace();status(`${imported} asset${imported===1?'':'s'} pasted into the project`);
  }
  function selectedAssetManagerAssets(type=state.activeAssetTab){
    const set=state.assetManagerSelection instanceof Set?state.assetManagerSelection:new Set();
    const order=new Map([...set].map((k,i)=>[k,i]));
    return (state.assets[type]||[]).filter(a=>set.has(assetKey(a))).sort((a,b)=>(order.get(assetKey(a))??0)-(order.get(assetKey(b))??0));
  }
  function setAssetManagerSelectMode(enabled){
    state.assetManagerSelectMode=!!enabled;
    if(!enabled){state.assetManagerSelection=new Set();state.assetManagerSelectionAnchorKey='';}
    renderAssetManager();
  }
  function importSelectedAssetManager(){
    const selected=selectedAssetManagerAssets();
    if(!selected.length)return status('Select assets first');
    if(state.activeAssetTab==='Sprite'){
      setAssetManagerSelectMode(false);
      window.UIXSpriteEditor?.openEditMany?.(selected);
      return;
    }
    removeSelectedAssets(false);
  }
  function removeSelectedAssets(withConfirm=true){
    const selected=selectedAssetManagerAssets();if(!selected.length)return status('Select assets first');
    const remove=()=>{
      const values=new Set(selected.map(a=>a.value));
      if(state.activeAssetTab==='Sprite'){
        const list=state.assets.Sprite;selected.forEach(old=>{
          const idx=list.findIndex(a=>a===old||a.value===old.value);if(idx>=0)list.splice(idx,1);
          for(const {node} of allNodes()){
            const sprite=component(node,'sprite');if(sprite&&sprite.src===old.value)sprite.src='';
            const anim=component(node,'animationsprite');if(anim?.animations)anim.animations.forEach(a=>{if(a?.sprites)a.sprites=a.sprites.filter(x=>!values.has(x.src));});
          }
        });
      }else if(state.activeAssetTab==='MIDI'){
        state.assets.MIDI=state.assets.MIDI.filter(a=>!values.has(a.value));
      }else{
        state.assets.Audio=state.assets.Audio.filter(a=>!values.has(a.value));
      }
      state.assetManagerSelection=new Set();state.assetManagerSelectionAnchorKey='';state.assetManagerSelectMode=false;renderAssetManager();drawWorkplace();status(`${selected.length} asset${selected.length===1?'':'s'} removed`);
    };
    if(withConfirm)askConfirm('Remove Selected Assets',`Remove ${selected.length} selected ${state.activeAssetTab.toLowerCase()} asset${selected.length===1?'':'s'}?`,remove,'Remove');else remove();
  }
  function openSpriteAssetActionModal(asset){
    const existing=$('#spriteAssetActionModal');if(existing)existing.remove();
    const modal=document.createElement('section');modal.id='spriteAssetActionModal';modal.className='modal';modal.dataset.closeOutside='true';
    modal.innerHTML=`<div class="modal-header"><div><h3>Sprite Asset</h3><p>${esc(asset?.filename||asset?.name||'Image')}</p></div><button class="modal-close" type="button"><i class="ui-svg" data-icon="close"></i></button></div><div style="padding:18px;display:grid;gap:12px"><button class="btn primary" type="button" data-sprite-action="edit">Edit Image</button><button class="btn" type="button" data-sprite-action="rename">Rename Image</button></div>`;
    document.body.append(modal);
    const close=()=>{closeModal(modal);modal.remove();};
    modal.querySelector('.modal-close').onclick=close;
    modal.querySelectorAll('[data-sprite-action]').forEach(button=>button.onclick=()=>{
      const action=button.dataset.spriteAction;close();
      if(action==='edit'){window.UIXSpriteEditor?.openEdit(asset);return;}
      promptModal('Rename Sprite','Asset name',asset.name||splitAssetFilename(asset.filename||'Sprite.png').base,value=>{
        const raw=String(value||'').trim();if(!raw)return;
        const currentExt=(String(asset.filename||'').match(/\.[^.]+$/)||[''])[0]||'.png';
        const filename=uniqueAssetFilename(`${raw}${currentExt}`,asset);
        asset.filename=filename;asset.name=splitAssetFilename(filename).base;
        renderAssetManager();drawWorkplace();status(`Sprite renamed to ${asset.name}`);
      });
    });
    showModal(modal);
  }
  function renderAssetManager(){
    ensureAssetIds();
    $$('.asset-tab').forEach(tab=>tab.classList.toggle('active',tab.dataset.assetTab===state.activeAssetTab));
    const host=$('#assetContent'); host.innerHTML=''; const type=state.activeAssetTab; const list=state.assets[type]||[];
    const selected=new Set(state.assetManagerSelection||[]);
    const selectionOrder=new Map([...selected].map((key,index)=>[key,index+1]));
    const toolbarActions=document.querySelector('#assetModal .asset-actions');
    if(toolbarActions){
      toolbarActions.innerHTML='';
      const left=document.createElement('div');left.className='asset-toolbar-group asset-toolbar-group-left';
      const importButton=document.createElement('button');importButton.className='btn';importButton.type='button';importButton.dataset.action='import-assets';importButton.textContent='Import';
      const createButton=document.createElement('button');createButton.className='btn';createButton.type='button';createButton.dataset.action='create-asset';createButton.textContent='Create';
      const hint=document.createElement('span');hint.id='assetDropHint';hint.className='asset-drop-hint';hint.textContent='Drag & Drop your file';
      left.append(importButton,createButton,hint);
      const center=document.createElement('div');center.className='asset-toolbar-group asset-toolbar-group-center';
      const select=document.createElement('button');select.className='btn';select.type='button';select.dataset.action='asset-multiselect-toggle';select.textContent=state.assetManagerSelectMode?'Done':'Select';
      center.append(select);
      const right=document.createElement('div');right.className='asset-toolbar-group asset-toolbar-group-right';
      const paste=document.createElement('button');paste.className='btn';paste.type='button';paste.dataset.action='asset-paste';paste.textContent='Paste';
      right.append(paste);
      if(selected.size){const copy=document.createElement('button');copy.className='btn';copy.type='button';copy.dataset.action='asset-copy-selected';copy.textContent=`Copy (${selected.size})`;right.append(copy);}
      const local=document.createElement('button');local.className='btn';local.type='button';local.dataset.action='asset-import-local-projects';local.textContent='Import Assets from Local Projects';
      right.append(local);
      if(state.assetManagerSelectMode&&selected.size){
        if(type==='Sprite'){const edit=document.createElement('button');edit.className='btn';edit.type='button';edit.dataset.action='asset-edit-selected';edit.textContent=`Edit Selected (${selected.size})`;right.append(edit);}
        const rem=document.createElement('button');rem.className='btn';rem.type='button';rem.dataset.action='asset-remove-selected';rem.textContent=`Remove (${selected.size})`;right.append(rem);
      }
      toolbarActions.append(left,center,right);
    }
    const title=document.createElement('div'); title.className='asset-section-title'; title.innerHTML=`<span>${type==='Sprite'?'Sprites':type==='MIDI'?'MIDI':type==='Font'?'Fonts':'Audio'}</span>${state.assetManagerSelectMode?`<span class="selection-count">${selected.size} selected</span>`:''}`; host.append(title);
    if(!list.length){host.append(Object.assign(document.createElement('div'),{className:'asset-empty',textContent:`No ${type.toLowerCase()} assets imported yet.`}));return;}
    const grid=document.createElement('div'); grid.className='asset-grid';
    list.forEach(asset=>{
      const key=assetKey(asset),isSelected=selected.has(key);
      const card=document.createElement('article'); card.className=`asset-card${isSelected?' asset-selected':''}`; card.dataset.assetKey=key;
      const preview=document.createElement('div'); preview.className=`asset-preview ${type==='Audio'?'audio-preview':''} ${type==='MIDI'?'midi-preview':''} ${type==='Font'?'font-preview':''}`;
      if(type==='Sprite'){const img=document.createElement('img');img.src=asset.value;img.alt=asset.name||'Sprite';preview.append(img);} else if(type==='MIDI'){preview.innerHTML='<span class="midi-asset-symbol"><i class="ui-svg" data-icon="music"></i></span><span class="midi-asset-meta">MIDI</span>';} else if(type==='Font'){const sample=document.createElement('span');sample.textContent='Aa';sample.style.fontFamily=asset.fontFamily||asset.name||'sans-serif';sample.style.fontSize='38px';sample.style.lineHeight='1';preview.append(sample);} else if(type==='Audio'){preview.innerHTML='<span class="audio-asset-symbol"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 10v4M7 7v10M11 4v16M15 8v8M19 10v4"></path></svg></span><span class="audio-asset-meta">'+esc(String(asset.type||'audio').replace(/^audio\//,'').toUpperCase())+'</span>';} else UIXIcons.set(preview,'camera');
      if(state.assetManagerSelectMode){
        const mark=document.createElement('span');mark.className='asset-selection-mark';UIXIcons.set(mark,isSelected?'check':'add');preview.append(mark);
        if(isSelected){const order=document.createElement('span');order.className='selection-order-badge';order.textContent=String(selectionOrder.get(key)||'');preview.append(order);}
        card.title=isSelected?`Selected ${selectionOrder.get(key)}`:'Tap to select';
      }
      const actions=document.createElement('div'); actions.className='asset-card-actions';
      const edit=document.createElement('button'); edit.type='button'; edit.className='asset-edit'; edit.title='Edit'; edit.setAttribute('aria-label','Edit asset'); UIXIcons.set(edit,'pencil');
      edit.onclick=e=>{
        e.stopPropagation();
        if(type==='Sprite')openSpriteAssetActionModal(asset);
        else if(type==='MIDI')window.UIXMIDIEditor?.openEdit(asset);
        else if(type==='Audio'&&window.UIXAudioEditor)window.UIXAudioEditor.openEdit(asset);
        else if(type==='Audio'||type==='Font')promptModal(`Rename ${type}`,'Asset name',asset.name||asset.filename||type,value=>{const raw=String(value||'').trim();if(!raw)return;const currentExt=(String(asset.filename||'').match(/\.[^.]+$/)||[''])[0];const filename=uniqueAssetFilename(`${raw}${currentExt}`,asset);asset.filename=filename;asset.name=splitAssetFilename(filename).base;if(type==='Font'){asset.fontFamily=raw;loadFontAsset(asset);}renderAssetManager();status(`${type} renamed to ${asset.name}`);});
      };
      const del=document.createElement('button'); del.type='button'; del.className='asset-edit danger'; del.title='Delete'; del.setAttribute('aria-label','Delete asset'); UIXIcons.set(del,'close');
      del.onclick=e=>{e.stopPropagation();if(type==='Sprite')deleteSpriteAsset(asset);else if(type==='MIDI')deleteMIDIAsset(asset);else{const remove=()=>{state.assets[type]=state.assets[type].filter(a=>a!==asset);state.assetManagerSelection=new Set();renderAssetManager();status(`${type} removed`);};askConfirm(`Remove ${type}`,`Remove ${asset.name||type}?`,remove,'Remove');}};
      actions.append(edit,del);preview.append(actions);
      const name=document.createElement('div'); name.className='asset-name'; name.textContent=asset.filename||`${asset.name||type}.asset`;
      card.append(preview,name); grid.append(card);
      if(state.assetManagerSelectMode){
        let dragState=null,holdTimer=null,autoScrollFrame=0;
        const scrollHost=()=>host;
        const stopAutoScroll=()=>{if(autoScrollFrame)cancelAnimationFrame(autoScrollFrame);autoScrollFrame=0;};
        const autoScroll=()=>{if(!dragState?.dragging)return;const r=scrollHost().getBoundingClientRect(),edge=42,speed=14,x=dragState.x,y=dragState.y;if(y<r.top+edge)scrollHost().scrollTop-=speed;else if(y>r.bottom-edge)scrollHost().scrollTop+=speed;if(x<r.left+edge)scrollHost().scrollLeft-=speed;else if(x>r.right-edge)scrollHost().scrollLeft+=speed;autoScrollFrame=requestAnimationFrame(autoScroll);};
        card.addEventListener('pointerdown',e=>{
          if(e.target.closest('.asset-edit'))return;if(e.pointerType==='mouse'&&e.button!==0)return;
          dragState={pointerId:e.pointerId,key,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,moved:false,longPressed:false,dragging:false};card.setPointerCapture?.(e.pointerId);
          holdTimer=setTimeout(()=>{if(!dragState||dragState.pointerId!==e.pointerId)return;dragState.longPressed=true;selectAssetManagerAsset(asset,{shiftKey:false,ctrlKey:false,metaKey:false},true);dragState.dragging=true;autoScroll();},450);
        },{passive:false});
        card.addEventListener('pointermove',e=>{
          if(!dragState||dragState.pointerId!==e.pointerId)return;dragState.x=e.clientX;dragState.y=e.clientY;if(e.pointerType==='mouse'&&e.buttons!==1){clearTimeout(holdTimer);dragState=null;stopAutoScroll();return;}
          const dist=Math.hypot(e.clientX-dragState.startX,e.clientY-dragState.startY);if(!dragState.longPressed){if(dist>8){clearTimeout(holdTimer);dragState.moved=true;}return;}
          e.preventDefault();e.stopPropagation();const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('.asset-card[data-asset-key]');if(!el||el.dataset.assetKey===dragState.key)return;const target=(state.assets[state.activeAssetTab]||[]).find(a=>assetKey(a)===el.dataset.assetKey);if(target){dragState.key=el.dataset.assetKey;selectAssetManagerAsset(target,{shiftKey:false,ctrlKey:false,metaKey:false},true);}
        },{passive:false});
        const finish=e=>{if(!dragState||dragState.pointerId!==e.pointerId)return;clearTimeout(holdTimer);stopAutoScroll();const done=dragState;dragState=null;if(!done.longPressed&&!done.moved)selectAssetManagerAsset(asset,e,false);renderAssetManager();};
        card.addEventListener('pointerup',finish,{passive:false});card.addEventListener('pointercancel',e=>{if(dragState?.pointerId===e.pointerId){clearTimeout(holdTimer);dragState=null;stopAutoScroll();}},{passive:false});
      
      }else{
        card.addEventListener('pointerup',e=>{
          if(e.target.closest('.asset-edit'))return;
          e.preventDefault();
          if(type==='Audio')openAudioPreview(asset); else if(type==='Sprite'){closeModal($('#assetModal'));addNodeFromSprite(asset);}
        });
      }
    });
    host.append(grid);
  }

  function allProjectAssets(){
    return ['Sprite','Audio','MIDI','Font'].flatMap(type=>Array.isArray(state.assets[type])?state.assets[type]:[]);
  }
  async function openAssetImportFromLocalProjects(){
    const existing=$('#assetLocalProjectsModal');if(existing)existing.remove();
    const modal=document.createElement('section');modal.id='assetLocalProjectsModal';modal.className='modal asset-local-projects-modal';modal.dataset.closeOutside='true';modal.innerHTML=`<div class="modal-header"><div><h3>Import Assets from Local Projects</h3><p>Select a local project to browse its assets.</p></div><button class="modal-close" type="button"><i class="ui-svg" data-icon="close"></i></button></div><div class="asset-local-project-list"></div>`;document.body.append(modal);showModal(modal);
    const host=modal.querySelector('.asset-local-project-list');host.innerHTML='<div class="local-ndc-empty">Loading local projects…</div>';
    modal.querySelector('.modal-close').onclick=()=>{closeModal(modal);modal.remove();};
    try{
      const list=await window.UIXNDCCodec.listLocal();host.innerHTML='';
      if(!list.length){host.innerHTML='<div class="local-ndc-empty">No Local NDC projects saved yet.</div>';return;}
      list.sort((a,b)=>(b.savedAt||0)-(a.savedAt||0));
      list.forEach(record=>{
        const row=document.createElement('button');row.type='button';row.className='local-ndc-name asset-local-project-row';row.textContent=record.name||'Untitled Node2D';
        row.onclick=async()=>{
          try{const saved=await window.UIXNDCCodec.loadLocal(record.id);if(!saved)throw new Error('Project not found');showLocalProjectAssetPicker(modal,saved);}catch(err){status(`Could not open local project: ${err.message||err}`);}
        };host.append(row);
      });
    }catch(err){host.innerHTML=`<div class="local-ndc-empty">Could not read Local NDC: ${esc(err.message||err)}</div>`;}
  }
  function showLocalProjectAssetPicker(parentModal,saved){
    const data=window.UIXNDCCodec.decode(saved.bytes), assets=data?.assets||{};
    parentModal.hidden=true;
    const picker=document.createElement('section');picker.id='assetLocalProjectPicker';picker.className='modal asset-local-picker-modal';picker.dataset.closeOutside='true';picker.innerHTML=`<div class="modal-header"><div><h3>${esc(saved.name||'Local Project')} Assets</h3><p>Select assets to import into the current project.</p></div><button class="modal-close" type="button"><i class="ui-svg" data-icon="close"></i></button></div><div class="asset-local-picker-tabs"><button type="button" class="asset-local-picker-tab active" data-type="Sprite">Sprites</button><button type="button" class="asset-local-picker-tab" data-type="Audio">Audio</button><button type="button" class="asset-local-picker-tab" data-type="MIDI">MIDI</button><button type="button" class="asset-local-picker-tab" data-type="Font">Fonts</button></div><div class="asset-local-picker-grid"></div><div class="modal-actions"><button class="btn" type="button" data-local-back>Back</button><button class="btn" type="button" data-local-close>Cancel</button><button class="btn primary" type="button" data-local-import>Import Selected</button></div>`;document.body.append(picker);showModal(picker);
    const selection=new Map([['Sprite',new Set()],['Audio',new Set()],['MIDI',new Set()],['Font',new Set()]]);
    const selectionAnchor=new Map([['Sprite',''],['Audio',''],['MIDI',''],['Font','']]);
    const selectionOrder=new Map();let nextSelectionOrder=1;let type='Sprite';
    const key=a=>String(a?.id||a?.value||a?.filename||a?.name||'');
    const selectionKey=(t,k)=>`${t}::${k}`;
    const grid=picker.querySelector('.asset-local-picker-grid');
    const render=()=>{
      grid.innerHTML='';
      const list=Array.isArray(assets[type])?assets[type]:[];
      if(!list.length){grid.innerHTML='<div class="asset-empty">No assets of this type in this project.</div>';return;}
      const set=selection.get(type);
      list.forEach(asset=>{
        const k=key(asset),sk=selectionKey(type,k),chosen=set.has(k),b=document.createElement('button');
        b.type='button';b.className=`asset-selector-item${chosen?' selected':''}`;b.dataset.assetKey=k;
        const p=document.createElement('div');p.className='asset-selector-preview';
        if(type==='Sprite'){const img=document.createElement('img');img.src=asset.value||'';p.append(img);}else if(type==='Font'){const sample=document.createElement('span');sample.textContent='Aa';sample.style.fontFamily=asset.fontFamily||asset.name||'sans-serif';p.append(sample);}else UIXIcons.set(p,type==='MIDI'?'music':'camera');
        const order=document.createElement('span');order.className='selection-order-badge asset-selector-order';order.hidden=!chosen;order.textContent=chosen?String(selectionOrder.get(sk)||''):'';p.append(order);
        const n=document.createElement('div');n.className='asset-selector-name';n.textContent=asset.filename||asset.name||type;b.append(p,n);
        const selectLocalAsset=(ev,targetAsset=asset,forceAdd=false,refresh=true)=>{
          const targetKey=key(targetAsset),mods=resolvedEditorModifiers(ev||{}),anchor=selectionAnchor.get(type),keys=list.map(key);
          let result;
          if(forceAdd)result={selected:new Set([...set,targetKey]),anchorKey:targetKey};
          else if(!mods.shiftKey&&!mods.ctrlKey&&!mods.metaKey){const next=new Set(set);if(next.has(targetKey))next.delete(targetKey);else next.add(targetKey);result={selected:next,anchorKey:targetKey};}
          else result=explorerSelection(keys,set,targetKey,anchor,mods,{dragAdd:false});
          set.clear();result.selected.forEach(k=>set.add(k));
          set.forEach(k=>{const sk=selectionKey(type,k);if(!selectionOrder.has(sk))selectionOrder.set(sk,nextSelectionOrder++);});
          for(const sk of [...selectionOrder.keys()]){if(sk.startsWith(type+'::')){const raw=sk.slice(type.length+2);if(!set.has(raw))selectionOrder.delete(sk);}}
          selectionAnchor.set(type,result.anchorKey);if(refresh)render();
        };
        let dragState=null,holdTimer=null,autoScrollFrame=0;
        const stopAutoScroll=()=>{if(autoScrollFrame)cancelAnimationFrame(autoScrollFrame);autoScrollFrame=0;};
        const autoScroll=()=>{if(!dragState?.dragging)return;const r=grid.getBoundingClientRect(),edge=42,speed=14,x=dragState.x,y=dragState.y;if(y<r.top+edge)grid.scrollTop-=speed;else if(y>r.bottom-edge)grid.scrollTop+=speed;autoScrollFrame=requestAnimationFrame(autoScroll);};
        b.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;dragState={pointerId:e.pointerId,key:k,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,moved:false,longPressed:false,dragging:false};b.setPointerCapture?.(e.pointerId);holdTimer=setTimeout(()=>{if(!dragState||dragState.pointerId!==e.pointerId)return;dragState.longPressed=true;selectLocalAsset({},asset,true,false);dragState.dragging=true;autoScroll();},450);},{passive:false});
        b.addEventListener('pointermove',e=>{if(!dragState||dragState.pointerId!==e.pointerId)return;dragState.x=e.clientX;dragState.y=e.clientY;if(e.pointerType==='mouse'&&e.buttons!==1){clearTimeout(holdTimer);dragState=null;stopAutoScroll();return;}const dist=Math.hypot(e.clientX-dragState.startX,e.clientY-dragState.startY);if(!dragState.longPressed){if(dist>8){clearTimeout(holdTimer);dragState.moved=true;}return;}e.preventDefault();e.stopPropagation();const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('.asset-selector-item[data-asset-key]');if(!el||el.dataset.assetKey===dragState.key)return;const target=list.find(a=>key(a)===el.dataset.assetKey);if(target){dragState.key=el.dataset.assetKey;selectLocalAsset({},target,true,false);}}, {passive:false});
        const finish=e=>{if(!dragState||dragState.pointerId!==e.pointerId)return;clearTimeout(holdTimer);stopAutoScroll();const done=dragState;dragState=null;if(!done.longPressed&&!done.moved)selectLocalAsset(e,asset,false,false);else render();};
        b.addEventListener('pointerup',finish,{passive:false});b.addEventListener('pointercancel',e=>{if(dragState?.pointerId===e.pointerId){clearTimeout(holdTimer);dragState=null;stopAutoScroll();}}, {passive:false});
        grid.append(b);
      });
    };
    picker.querySelectorAll('[data-type]').forEach(tab=>tab.onclick=()=>{type=tab.dataset.type;picker.querySelectorAll('[data-type]').forEach(x=>x.classList.toggle('active',x===tab));render();});
    const close=()=>{closeModal(picker);picker.remove();parentModal.hidden=false;showModal(parentModal);};
    picker.querySelector('[data-local-back]').onclick=close;
    picker.querySelector('[data-local-close]').onclick=()=>{closeModal(picker);picker.remove();closeModal(parentModal);parentModal.remove();};
    picker.querySelector('.modal-close').onclick=()=>{closeModal(picker);picker.remove();closeModal(parentModal);parentModal.remove();};
    picker.querySelector('[data-local-import]').onclick=()=>{
      let count=0;
      ['Sprite','Audio','MIDI','Font'].forEach(t=>{const source=Array.isArray(assets[t])?assets[t]:[];const chosen=selection.get(t);source.forEach(asset=>{if(!chosen.has(key(asset)))return;const copy=clone(asset);copy.id='';copy.filename=uniqueAssetFilename(copy.filename||`${copy.name||t}${t==='MIDI'?'.mid':t==='Audio'?'.uixaudio':t==='Font'?'.ttf':'.png'}`);copy.name=splitAssetFilename(copy.filename).base;if(t==='Font'){copy.fontFamily=copy.fontFamily||copy.name;loadFontAsset(copy);}state.assets[t].push(copy);count++;});});
      ensureAssetIds();state.assetManagerSelection=new Set();state.assetManagerSelectMode=false;renderAssetManager();drawWorkplace();status(`${count} asset${count===1?'':'s'} imported from ${saved.name||'Local Project'}`);closeModal(picker);picker.remove();closeModal(parentModal);parentModal.remove();
    };
    render();
  }

  function splitAssetFilename(value){
    const raw=String(value||'Asset').trim()||'Asset';
    const m=raw.match(/^(.*?)(\.[^.]+)?$/);
    return {base:m?.[1]||raw,ext:m?.[2]||''};
  }
  function uniqueAssetFilename(base,ignore=null){
    const parts=splitAssetFilename(base);
    const clean=parts.base||'Asset',ext=parts.ext||'';
    const used=()=>allProjectAssets().some(a=>a!==ignore&&String(a?.filename||'').toLowerCase()===`${candidate.base}${candidate.ext}`.toLowerCase());
    let candidate={base:clean,ext};
    if(!used())return `${candidate.base}${candidate.ext}`;
    for(let i=2;i<100000;i++){candidate={base:`${clean} (${i})`,ext};if(!used())return `${candidate.base}${candidate.ext}`;}
    return `${clean} (${Date.now()})${ext}`;
  }
  function uniqueAssetName(base,type,ignore=null){
    const source=String(base||'Asset').trim()||'Asset';
    const parts=splitAssetFilename(source),ext=parts.ext;
    const filename=uniqueAssetFilename(`${parts.base}${ext}`,ignore);
    return filename.endsWith(ext)&&ext?filename.slice(0,-ext.length):filename;
  }
  function normalizeAssetFilenames(){
    const seen=new Set();
    allProjectAssets().forEach(asset=>{
      let filename=String(asset?.filename||'').trim();
      if(!filename){
        const ext=asset?.kind==='SVG'?'.svg':asset?.kind==='Font'?'.ttf':asset?.type==='audio/midi'?'.mid':asset?.type?.startsWith('audio/')?'.uixaudio':asset?.kind==='MIDI'?'.mid':'.png';
        filename=`${asset?.name||'Asset'}${ext}`;
      }
      const parts=splitAssetFilename(filename);
      let candidate=filename,base=parts.base,ext=parts.ext,i=2;
      while(seen.has(candidate.toLowerCase())) candidate=`${base} (${i++})${ext}`;
      asset.filename=candidate;
      asset.name=splitAssetFilename(candidate).base;
      seen.add(candidate.toLowerCase());
    });
  }
  function clipboardDataUrlBytes(value){
    const match=String(value||'').match(/^data:([^;,]*)(?:;charset=[^;,]*)?;base64,([\s\S]*)$/i);
    if(!match)return new Uint8Array();
    try{
      const raw=atob(match[2].replace(/\s+/g,'')),bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      return bytes;
    }catch{return new Uint8Array();}
  }
  function inferClipboardAsset(mime='',filename='',dataUrl=''){
    let type=String(mime||'').toLowerCase().split(';')[0].trim();
    const ext=(String(filename||'').split(/[\\/]/).pop().match(/\.[^.]+$/)?.[0]||'').toLowerCase();
    const bytes=dataUrl?clipboardDataUrlBytes(dataUrl):new Uint8Array();
    const ascii=(start,length)=>Array.from(bytes.subarray(start,start+length),b=>String.fromCharCode(b)).join('');
    const starts=(signature,offset=0)=>ascii(offset,signature.length)===signature;
    const fontMimeByExt={'.ttf':'font/ttf','.otf':'font/otf','.woff':'font/woff','.woff2':'font/woff2','.eot':'application/vnd.ms-fontobject'};
    const audioMimeByExt={'.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.oga':'audio/ogg','.flac':'audio/flac','.m4a':'audio/mp4','.aac':'audio/aac','.mid':'audio/midi','.midi':'audio/midi'};
    const imageMimeByExt={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.webp':'image/webp','.svg':'image/svg+xml','.bmp':'image/bmp','.avif':'image/avif'};
    if(!type||type==='application/octet-stream'||type==='binary/octet-stream'){
      if(starts('OTTO'))type='font/otf';
      else if(bytes.length>=4&&bytes[0]===0&&bytes[1]===1&&bytes[2]===0&&bytes[3]===0)type='font/ttf';
      else if(starts('true'))type='font/ttf';
      else if(starts('wOFF'))type='font/woff';
      else if(starts('wOF2'))type='font/woff2';
      else if(starts('MThd'))type='audio/midi';
      else if(starts('RIFF')&&ascii(8,4)==='WAVE')type='audio/wav';
      else if(starts('OggS'))type='audio/ogg';
      else if(starts('fLaC'))type='audio/flac';
      else if(starts('ID3')||(bytes.length>1&&bytes[0]===0xff&&(bytes[1]&0xe0)===0xe0))type='audio/mpeg';
      else if(starts('RIFF')&&ascii(8,4)==='WEBP')type='image/webp';
      else if(starts('GIF87a')||starts('GIF89a'))type='image/gif';
      else if(bytes.length>=8&&bytes[0]===137&&starts('PNG',1))type='image/png';
      else if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)type='image/jpeg';
      else if(ext&&fontMimeByExt[ext])type=fontMimeByExt[ext];
      else if(ext&&audioMimeByExt[ext])type=audioMimeByExt[ext];
      else if(ext&&imageMimeByExt[ext])type=imageMimeByExt[ext];
      else if(ext==='.mp4'||ext==='.m4v'||ext==='.mov')type='video/mp4';
      else if(ext==='.pdf')type='application/pdf';
      else if(ext==='.json')type='application/json';
    }
    if(type.startsWith('image/'))return {category:'Sprite',mime:type,ext:imageMimeByExt[ext]&&imageMimeByExt[ext]===type?ext:(type.includes('svg')?'.svg':type.includes('webp')?'.webp':type.includes('gif')?'.gif':type.includes('jpeg')?'.jpg':type.includes('bmp')?'.bmp':type.includes('avif')?'.avif':'.png'),kind:/svg/i.test(type)?'SVG':'Raster'};
    if(type==='audio/midi'||type==='audio/x-midi'||type==='application/x-midi'||type==='application/midi'||/midi/i.test(type)||ext==='.mid'||ext==='.midi'||starts('MThd'))return {category:'MIDI',mime:'audio/midi',ext:'.mid',kind:'MIDI'};
    if(type.startsWith('audio/'))return {category:'Audio',mime:type,ext:audioMimeByExt[ext]&&audioMimeByExt[ext]===type?ext:(type.includes('wav')?'.wav':type.includes('ogg')?'.ogg':type.includes('flac')?'.flac':type.includes('mp4')?'.m4a':type.includes('aac')?'.aac':'.mp3'),kind:'Audio'};
    if(type.startsWith('font/')||/font|woff|truetype|opentype|sfnt|ms-fontobject/i.test(type)||!!fontMimeByExt[ext]||starts('OTTO')||starts('wOFF')||starts('wOF2')||(bytes.length>=4&&bytes[0]===0&&bytes[1]===1&&bytes[2]===0&&bytes[3]===0)||starts('true')){
      const inferred=type.includes('woff2')||starts('wOF2')?'.woff2':type.includes('woff')||starts('wOFF')?'.woff':type.includes('opentype')||type==='font/otf'||starts('OTTO')?'.otf':type.includes('ms-fontobject')||ext==='.eot'?'.eot':'.ttf';
      return {category:'Font',mime:inferred==='.woff2'?'font/woff2':inferred==='.woff'?'font/woff':inferred==='.otf'?'font/otf':inferred==='.eot'?'application/vnd.ms-fontobject':'font/ttf',ext:inferred,kind:'Font'};
    }
    return null;
  }
  function normalizeClipboardDataUrl(dataUrl,mime){
    const value=String(dataUrl||'');
    const match=value.match(/^data:([^;,]*)(?:;charset=([^;,]*))?(;base64)?,([\s\S]*)$/i);
    if(!match)return value;
    if(!mime||match[1]===mime)return value;
    const charset=match[2]?`;charset=${match[2]}`:'';
    return `data:${mime}${charset}${match[3]||''},${match[4]}`;
  }
  function importClipboardAssetData(payload,options={}){
    const dataUrl=String(payload?.dataUrl||'');
    if(!dataUrl.startsWith('data:'))return {ok:false,message:'The clipboard binary could not be read'};
    const originalMime=String(payload?.mime||dataUrl.match(/^data:([^;,]+)/i)?.[1]||'application/octet-stream');
    const detected=inferClipboardAsset(originalMime,payload?.filename||'',dataUrl);
    if(!detected)return {ok:false,message:`Clipboard file type ${originalMime} is not a supported project asset`};
    const normalizedUrl=normalizeClipboardDataUrl(dataUrl,detected.mime);
    const existing=(state.assets[detected.category]||[]).find(asset=>asset?.value===normalizedUrl||asset?.value===dataUrl);
    if(existing){
      if(options.focus!==false){state.activeAssetTab=detected.category;state.assetManagerSelection=new Set([assetKey(existing)]);state.assetManagerSelectionAnchorKey=assetKey(existing);}
      return {ok:true,duplicate:true,asset:existing,category:detected.category};
    }
    const rawName=String(payload?.filename||'').split(/[\\/]/).pop().trim();
    const rawParts=splitAssetFilename(rawName),hasMatchingExtension=!!rawName&&rawParts.ext.toLowerCase()===detected.ext;
    const preferred=hasMatchingExtension?rawName:`${rawParts.base&&rawName?rawParts.base:`Pasted ${detected.category}`}${detected.ext}`;
    const filename=uniqueAssetFilename(preferred);
    const asset={id:'',name:splitAssetFilename(filename).base,value:normalizedUrl,type:detected.mime,filename,kind:detected.kind,editable:true};
    if(detected.category==='Font'){asset.fontFamily=asset.name;loadFontAsset(asset);}
    state.assets[detected.category].push(asset);
    ensureAssetIds();
    if(options.focus!==false){state.activeAssetTab=detected.category;state.assetManagerSelection=new Set([assetKey(asset)]);state.assetManagerSelectionAnchorKey=assetKey(asset);state.assetManagerSelectMode=false;resetAutoSaveTimer();}
    return {ok:true,duplicate:false,asset,category:detected.category};
  }
  function syncEmbeddedAssetsFromValue(value){
    const seenObjects=new WeakSet(),seenValues=new Set();let added=0;
    const visit=(v,hint='')=>{
      if(typeof v==='string'){
        if(!/^data:/i.test(v)||seenValues.has(v))return;
        seenValues.add(v);
        const detected=inferClipboardAsset(v.match(/^data:([^;,]+)/i)?.[1]||'',hint,v);
        if(!detected)return;
        const before=(state.assets[detected.category]||[]).length;
        const result=importClipboardAssetData({dataUrl:v,mime:detected.mime,filename:`Embedded ${detected.category}${detected.ext}`},{focus:false});
        if(result.ok&&!result.duplicate&&before<(state.assets[detected.category]||[]).length)added++;
        return;
      }
      if(!v||typeof v!=='object'||seenObjects.has(v))return;
      seenObjects.add(v);
      if(Array.isArray(v)){v.forEach(item=>visit(item,hint));return;}
      for(const [key,child] of Object.entries(v))visit(child,key);
    };
    visit(value);
    if(added)ensureAssetIds();
    return added;
  }
  async function dataUrlFromClipboardFile(file){
    const bytes=new Uint8Array(await file.arrayBuffer());let raw='';
    for(let i=0;i<bytes.length;i+=0x8000)raw+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
    return `data:${file.type||'application/octet-stream'};base64,${btoa(raw)}`;
  }
  function addSpriteAsset(asset){
    const next={...asset,type:asset.type||'image/png',kind:asset.kind||((asset.type||'').includes('svg')?'SVG':'Raster'),editable:asset.editable!==false};
    next.id=next.id||`asset-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
    next.filename=uniqueAssetFilename(next.filename||`${next.name||'Sprite'}.${next.kind==='SVG'?'svg':'png'}`);
    next.name=splitAssetFilename(next.filename).base;
    state.assets.Sprite.push(next); renderAssetManager(); return next;
  }
  function replaceSpriteAsset(oldAsset,nextAsset){
    const list=state.assets.Sprite,idx=list.findIndex(a=>a===oldAsset||a.value===oldAsset?.value);
    const replacement={...nextAsset,type:nextAsset.type||'image/png',kind:nextAsset.kind||((nextAsset.type||'').includes('svg')?'SVG':'Raster'),editable:nextAsset.editable!==false};
    replacement.id=replacement.id||list[idx]?.id||`asset-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
    replacement.filename=uniqueAssetFilename(nextAsset.filename||nextAsset.name||list[idx]?.filename||oldAsset?.filename||'Sprite.png',idx>=0?list[idx]:null);
    replacement.name=splitAssetFilename(replacement.filename).base;
    if(idx>=0)list[idx]=replacement; else list.push(replacement);
    for(const {node} of allNodes()){
      const sprite=component(node,'sprite'); if(sprite&&sprite.src===oldAsset?.value)sprite.src=replacement.value;
      const anim=component(node,'animationsprite');
      if(anim?.sprites)anim.sprites.forEach(x=>{if(x.src===oldAsset?.value)x.src=replacement.value;});
      if(anim?.animations)anim.animations.forEach(a=>{if(a?.sprites)a.sprites.forEach(x=>{if(x.src===oldAsset?.value)x.src=replacement.value;});});
    }
    renderAssetManager();drawWorkplace();return replacement;
  }
  function deleteSpriteAsset(asset){
    askConfirm('Delete Sprite',`Delete “${asset?.name||'Sprite'}”?`,()=>{
      const list=state.assets.Sprite,idx=list.findIndex(a=>a===asset||a.value===asset?.value);
      if(idx<0)return; const old=list[idx]; list.splice(idx,1);
      for(const {node} of allNodes()){
        const sprite=component(node,'sprite'); if(sprite&&sprite.src===old.value)sprite.src='';
        const anim=component(node,'animationsprite');
        if(anim?.sprites)anim.sprites=anim.sprites.filter(x=>x.src!==old.value);
        if(anim?.animations)anim.animations.forEach(a=>{if(a?.sprites)a.sprites=a.sprites.filter(x=>x.src!==old.value);});
      }
      state.assetManagerSelection?.delete?.(assetKey(asset));renderAssetManager();drawWorkplace();
    },'Delete');
  }
  function deleteMIDIAsset(asset){
    askConfirm('Delete MIDI',`Delete “${asset?.name||'MIDI'}”?`,()=>{const list=state.assets.MIDI,idx=list.findIndex(a=>a===asset||a.value===asset?.value);if(idx<0)return;list.splice(idx,1);renderAssetManager();},'Delete');
  }
  function saveSpriteFrames(oldAssets,frames,frameSources=null){
    const old=Array.isArray(oldAssets)?oldAssets.slice():[],oldSet=new Set(old),list=state.assets.Sprite,used=new Set();
    frames.forEach((frame,i)=>{
      const source=Array.isArray(frameSources)?frameSources[i]:old[i];
      if(source&&oldSet.has(source)&&list.includes(source)){replaceSpriteAsset(source,frame);used.add(source);}
      else addSpriteAsset(frame);
    });
    // Any source frame not represented after Delete or Merge Down is removed.
    old.forEach(source=>{if(used.has(source))return;const idx=list.findIndex(a=>a===source);if(idx>=0)list.splice(idx,1);});
    renderAssetManager();drawWorkplace();
  }

  function openAssetSelector(type,onSelect,options={}){
    const isMulti=options===true||!!options.isMulti;
    state.assetSelection={type,onSelect,isMulti,selected:new Set(),anchorKey:''};
    $('#assetSelectorTitle').textContent=`Select ${type}${isMulti?'s':''}`;
    $('#assetSelectorSubtitle').textContent=isMulti?'Click assets in order, or press and drag to add several.':'Select an imported asset.';
    const modal=$('#assetSelectorModal'),header=modal.querySelector('.modal-header'),host=$('#assetSelectorGrid');
    header?.querySelector('[data-asset-selector-select]')?.remove();
    if(isMulti&&header){
      const select=document.createElement('button');
      select.type='button';select.className='btn primary';select.dataset.assetSelectorSelect='true';select.textContent='Select';
      select.onclick=()=>{
        const sel=state.assetSelection?.selected?Array.from(state.assetSelection.selected):[];
        const fn=state.assetSelection?.onSelect;state.assetSelection=null;closeModal(modal);
        const byKey=new Map((state.assets[type]||[]).map(asset=>[assetKey(asset),asset]));
        const list=sel.map(key=>byKey.get(key)).filter(Boolean);
        fn?.(list);renderComponentPanel();drawWorkplace();
      };
      header.querySelector('.modal-close')?.before(select);
    }
    host.innerHTML='';
    const list=state.assets[type]||[];
    if(!list.length)host.append(Object.assign(document.createElement('div'),{className:'asset-empty',textContent:`No ${type.toLowerCase()} assets available.`}));
    list.forEach(asset=>{
      const key=assetKey(asset);
      const b=document.createElement('button');b.type='button';b.className='asset-selector-item';b.dataset.assetKey=key;
      const p=document.createElement('div');p.className='asset-selector-preview';
      if(type==='Sprite'){const img=document.createElement('img');img.src=asset.value;p.append(img);}else if(type==='Font'){const sample=document.createElement('span');sample.textContent='Aa';sample.style.fontFamily=fontFamilyCss(asset.fontFamily||asset.name||'sans-serif');sample.style.fontSize='28px';sample.style.lineHeight='1';p.append(sample);}else UIXIcons.set(p,'camera');
      if(isMulti){const order=document.createElement('span');order.className='selection-order-badge asset-selector-order';order.hidden=true;p.append(order);}
      const n=document.createElement('div');n.className='asset-selector-name';n.textContent=asset.name;b.append(p,n);
      const updateSelectorUI=()=>{
        const set=state.assetSelection?.selected||new Set();const orderMap=new Map([...set].map((k,index)=>[k,index+1]));
        host.querySelectorAll('.asset-selector-item').forEach(item=>{
          const selected=orderMap.has(item.dataset.assetKey);item.classList.toggle('selected',selected);
          const badge=item.querySelector('.asset-selector-order');
          if(badge){badge.hidden=!selected;badge.textContent=selected?String(orderMap.get(item.dataset.assetKey)):'';}
        });
      };
      const selectAsset=(ev,targetAsset=asset,forceAdd=false)=>{
        const targetKey=assetKey(targetAsset);
        if(!isMulti){const fn=state.assetSelection?.onSelect;state.assetSelection=null;closeModal(modal);fn?.(targetAsset);renderComponentPanel();drawWorkplace();return;}
        const current=state.assetSelection;if(!current)return;
        const listKeys=(state.assets[type]||[]).map(assetKey),mods=resolvedEditorModifiers(ev||{});
        if(forceAdd){current.selected.add(targetKey);current.anchorKey=targetKey;updateSelectorUI();return;}
        if(!mods.shiftKey&&!mods.ctrlKey&&!mods.metaKey){
          if(current.selected.has(targetKey))current.selected.delete(targetKey);else current.selected.add(targetKey);
          current.anchorKey=targetKey;updateSelectorUI();return;
        }
        const result=explorerSelection(listKeys,current.selected,targetKey,current.anchorKey,mods,{dragAdd:false});
        current.selected=result.selected;current.anchorKey=result.anchorKey;updateSelectorUI();
      };
      let dragState=null,holdTimer=null,autoScrollFrame=0;
      const selectorScrollHost=()=>host;
      const stopAutoScroll=()=>{if(autoScrollFrame)cancelAnimationFrame(autoScrollFrame);autoScrollFrame=0;};
      const autoScroll=()=>{
        if(!dragState?.dragging)return;
        const r=selectorScrollHost().getBoundingClientRect(),edge=42,speed=14,x=dragState.lastX,y=dragState.lastY;
        if(y<r.top+edge)selectorScrollHost().scrollTop-=speed;else if(y>r.bottom-edge)selectorScrollHost().scrollTop+=speed;
        if(x<r.left+edge)selectorScrollHost().scrollLeft-=speed;else if(x>r.right-edge)selectorScrollHost().scrollLeft+=speed;
        autoScrollFrame=requestAnimationFrame(autoScroll);
      };
      b.addEventListener('pointerdown',e=>{
        if(e.pointerType==='mouse'&&e.button!==0)return;
        dragState={pointerId:e.pointerId,lastKey:key,startX:e.clientX,startY:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false,longPressed:false,dragging:false};
        b.setPointerCapture?.(e.pointerId);
        clearTimeout(holdTimer);holdTimer=setTimeout(()=>{
          if(!dragState||dragState.pointerId!==e.pointerId)return;
          dragState.longPressed=true;
          if(isMulti)selectAsset({shiftKey:false,ctrlKey:false,metaKey:false},asset,true);
          if(isMulti){dragState.dragging=true;autoScroll();}
        },450);
      },{passive:false});
      b.addEventListener('pointermove',e=>{
        if(!dragState||dragState.pointerId!==e.pointerId)return;
        dragState.lastX=e.clientX;dragState.lastY=e.clientY;
        if(e.pointerType==='mouse'&&e.buttons!==1){clearTimeout(holdTimer);dragState=null;stopAutoScroll();return;}
        const dist=Math.hypot(e.clientX-(dragState.startX||e.clientX),e.clientY-(dragState.startY||e.clientY));
        if(!dragState.longPressed){if(dist>8){clearTimeout(holdTimer);dragState.moved=true;}return;}
        if(!isMulti||!dragState.dragging)return;
        e.preventDefault();e.stopPropagation();
        const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('.asset-selector-item[data-asset-key]');
        if(el&&el.dataset.assetKey!==dragState.lastKey){const target=(state.assets[type]||[]).find(a=>assetKey(a)===el.dataset.assetKey);if(target){dragState.lastKey=el.dataset.assetKey;selectAsset({shiftKey:false,ctrlKey:false,metaKey:false},target,true);}}
      },{passive:false});
      const finish=e=>{
        if(!dragState||dragState.pointerId!==e.pointerId)return;
        clearTimeout(holdTimer);stopAutoScroll();const done=dragState;dragState=null;
        if(!done.longPressed&&!done.moved)selectAsset(e);
        try{b.releasePointerCapture?.(e.pointerId);}catch{}
      };
      b.addEventListener('pointerup',finish,{passive:false});
      b.addEventListener('pointercancel',e=>{if(dragState?.pointerId!==e.pointerId)return;clearTimeout(holdTimer);dragState=null;stopAutoScroll();try{b.releasePointerCapture?.(e.pointerId);}catch{}},{passive:false});
      b.addEventListener('pointerleave',()=>{});
      b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();selectAsset(e);}});
      host.append(b);
    });
    showModal(modal);
  }

  async function importAssets(files){
    const accepted=[],rejected=[];
    [...files].forEach(file=>{
      const name=String(file?.name||''),typeName=String(file?.type||'').toLowerCase();
      const isGif=/\.gif$/i.test(name)||typeName==='image/gif';
      const isMIDI=/\.(mid|midi)$/i.test(name)||typeName.includes('midi');
      const isFont=typeName.includes('font/')||/\.(ttf|otf|woff|woff2|eot)$/i.test(name);
      const isAudio=typeName.startsWith('audio/')||/\.(mp3|wav|ogg|m4a|uixaudio)$/i.test(name);
      const isImage=(typeName.startsWith('image/')||/\.svg$/i.test(name))||isGif;
      if(isGif||isImage||isAudio||isMIDI||isFont)accepted.push(file);else rejected.push(name||'Unnamed file');
    });
    if(rejected.length)status(`Rejected: ${rejected.join(', ')}`);
    if(!accepted.length)return;
    try{
      let importedCount=0,gifCount=0,gifFrameCount=0;
      const results=[];
      for(const file of accepted) results.push(await fileToDataUrl(file));
      for(const result of results){
        const {file,value,gifFrames}=result;
        const isMIDI=/\.(mid|midi)$/i.test(file.name)||/midi/i.test(file.type);
        const isFont=/\.(ttf|otf|woff|woff2|eot)$/i.test(file.name)||/font\//i.test(file.type);
        const type=isMIDI?'MIDI':isFont?'Font':(file.type.startsWith('audio/')||/\.(mp3|wav|ogg|m4a|uixaudio)$/i.test(file.name))?'Audio':'Sprite';
        const stem=file.name.replace(/\.[^.]+$/,'');
        if(type==='Sprite' && Array.isArray(gifFrames) && gifFrames.length){
          gifCount++;
          for(let frameIndex=0;frameIndex<gifFrames.length;frameIndex++){
            const frame=gifFrames[frameIndex];
            const filename=uniqueAssetFilename(`${stem}${frameIndex+1}.png`);
            const name=splitAssetFilename(filename).base;
            state.assets.Sprite.push({name,value:frame.value,type:'image/png',filename,kind:'Raster',staticImage:true,gifSource:file.name,gifFrame:frameIndex+1,gifFrameCount:gifFrames.length,width:frame.width,height:frame.height,opacity:1,alphaPreserved:frame.alphaPreserved!==false,editable:true});
            importedCount++;gifFrameCount++;
          }
          continue;
        }
        const filename=uniqueAssetFilename(file.name);
        const name=splitAssetFilename(filename).base;
        const asset={id:`asset-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,name,value:value||'',type:file.type|| (type==='MIDI'?'audio/midi':type==='Font'?'font/ttf':'application/octet-stream'),filename,kind:type==='Sprite' ? (/\.svg$/i.test(file.name)||file.type==='image/svg+xml'?'SVG':'Raster') : type,editable:type==='Sprite'||type==='MIDI'||type==='Font'||/\.uixaudio$/i.test(file.name),width:result.width,height:result.height};
        if(type==='Font'){asset.fontFamily=stem||name;await loadFontAsset(asset);}
        state.assets[type].push(asset);
        importedCount++;
      }
      renderAssetManager();
      resetAutoSaveTimer();
      status(`${importedCount} asset${importedCount===1?'':'s'} imported${gifCount?` · ${gifCount} GIF${gifCount===1?'':'s'} converted to ${gifFrameCount} individual PNG frame${gifFrameCount===1?'':'s'}`:''}`);
    }catch(err){
      console.error(err);
      status(err?.message||'Could not import assets');
    }
  }
  let gifImportProgressModal=null;
  function ensureGifImportProgressModal(){
    if(gifImportProgressModal&&document.contains(gifImportProgressModal))return gifImportProgressModal;
    const modal=document.createElement('section');modal.className='modal gif-import-progress-modal';modal.hidden=true;modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
    modal.innerHTML='<div class="modal-header"><div><h3>Importing GIF</h3><p class="gif-import-progress-label">Preparing…</p></div></div><div class="gif-import-progress-track"><div class="gif-import-progress-bar"></div></div><div class="gif-import-progress-percent">0%</div>';
    document.body.append(modal);gifImportProgressModal=modal;return modal;
  }
  function updateGifImportProgress(name,percent,label){
    const modal=ensureGifImportProgressModal();modal.hidden=false;modal.querySelector('h3').textContent=`Importing GIF: ${name||'GIF'}`;modal.querySelector('.gif-import-progress-label').textContent=label||'Decoding frames…';const p=clamp(Number(percent)||0,0,100);modal.querySelector('.gif-import-progress-bar').style.width=`${p}%`;modal.querySelector('.gif-import-progress-percent').textContent=`${Math.round(p)}%`;
  }
  function closeGifImportProgress(){if(!gifImportProgressModal)return;gifImportProgressModal.hidden=true;gifImportProgressModal.querySelector('.gif-import-progress-bar').style.width='0%';}

  function fileToDataUrl(file){
    return new Promise((resolve,reject)=>{
      const r=new FileReader();
      r.onload=async()=>{
        try{
          const value=r.result;
          const isGif=/\.gif$/i.test(file?.name||'')||/image\/gif/i.test(file?.type||'');
          if(!isGif){
            if(/^image\//i.test(file?.type||'')){
              const img=new Image();
              img.onload=()=>resolve({file,value,width:img.naturalWidth||img.width,height:img.naturalHeight||img.height});
              img.onerror=()=>resolve({file,value});
              img.src=value;
            }else resolve({file,value});
            return;
          }
          if(!window.UIXGifConvert?.convertDataUrlToPngFrames)throw new Error('GIF converter is unavailable');
          updateGifImportProgress(file.name,0,'Decoding GIF frames…');
          const frames=await window.UIXGifConvert.convertDataUrlToPngFrames(value,(percent,label)=>updateGifImportProgress(file.name,percent,label));
          updateGifImportProgress(file.name,100,`Finished ${frames.length} frame${frames.length===1?'':'s'}`);
          await new Promise(requestAnimationFrame);
          closeGifImportProgress();
          resolve({file,value,gifFrames:frames,width:frames[0]?.width,height:frames[0]?.height});
        }catch(err){closeGifImportProgress();reject(err);}
      };
      r.onerror=err=>{closeGifImportProgress();reject(err);};
      r.readAsDataURL(file);
    });
  }
  function openScriptEditor(node){
    if(!Object.prototype.hasOwnProperty.call(state.ui,'localVariablesCollapsed'))state.ui.localVariablesCollapsed=true;
    resetScriptCanvasInteraction?.();
    saveScriptViewport();
    state.script.nodeId=node.id;state.script.selectedNodeId=null;state.script.selectedNodeIds=[];state.script.selectionAnchorId=null;
    const view=state.script.viewsByNode?.[node.id];
    state.script.pan={x:Number(view?.pan?.x)||0,y:Number(view?.pan?.y)||0};state.script.zoom=Number.isFinite(Number(view?.zoom))?clamp(Number(view.zoom),.25,4):1;
    state.script.nodesByNode[node.id] ||= [];state.script.connectionsByNode[node.id] ||= [];
    $('#scriptTarget').textContent=node.name;renderLocalVariables();renderScriptLibrary();renderScriptCanvas();renderScriptInspector();applyScriptPanelState();showModal($('#scriptModal'));setTimeout(()=>{applyScriptPanelState();resetScriptCanvasInteraction?.();renderScriptConnections();},0);
  }
  function renderLocalVariables(){
    const host=$('#localVariablesContent'); if(!host)return; host.innerHTML='';
    const vars=Array.isArray(state.localVarsByNode[state.script.nodeId]) ? state.localVarsByNode[state.script.nodeId] : (state.localVarsByNode[state.script.nodeId]=[]);
    const section=document.createElement('section'); section.className='local-variable-group';
    const head=document.createElement('button'); head.className='library-group-header'; head.type='button';
    const body=document.createElement('div'); body.className='local-variable-body';
    const collapsed=!!state.ui.localVariablesCollapsed;
    body.classList.toggle('hidden',collapsed);
    head.innerHTML=`<span>${UIXIcons.get(collapsed?'add':'minus','ui-svg')}</span>Local Variables`;
    head.onclick=()=>{state.ui.localVariablesCollapsed=!state.ui.localVariablesCollapsed;body.classList.toggle('hidden',state.ui.localVariablesCollapsed);UIXIcons.set(head.firstElementChild,state.ui.localVariablesCollapsed?'add':'minus');};
    if(!vars.length) body.append(empty('No local variables yet.'));
    vars.forEach(v=>body.append(variableEditor(v,'Local')));
    const add=document.createElement('button'); add.className='add-component-button local-add-variable'; add.innerHTML='<span><i class="ui-svg" data-icon="add"></i></span>Add Variable'; add.onclick=()=>addVariable(false); body.append(add);
    section.append(head,body); host.append(section);
  }
  function renderScriptScopeVariables(){
    const host=document.getElementById('scriptScopeVariablesContent');
    if(!host)return;
    host.innerHTML='';
    renderVariableSection(host,'Global Variables','Global','globalVariablesCollapsed');
    renderVariableSection(host,'Server Variables','Server','serverVariablesCollapsed');
    renderVariableSection(host,'Scene Variables','Scene','sceneVariablesCollapsed');
  }

  function applyScriptLibraryFilter(host){
    if(!host)return;
    const query=String(state.ui.scriptLibraryFilter||'').trim().toLocaleLowerCase();
    let visible=0;
    host.querySelectorAll('.library-node').forEach(button=>{
      const match=!query||String(button.dataset.librarySearch||'').includes(query);
      button.hidden=!match;
      if(match)visible++;
    });
    host.querySelectorAll('.script-library-group').forEach(section=>{
      const hasVisible=!!section.querySelector('.library-node:not([hidden])');
      section.hidden=!hasVisible;
    });
    const empty=host.querySelector('.script-library-no-results');
    if(empty)empty.hidden=visible!==0;
  }

  function renderScriptLibrary(){
    const host=$('#scriptNodeLibrary'); if(!host)return; host.innerHTML='';
    const groups={}; scriptNodes.forEach(n=>(groups[n.group] ||= []).push(n));

    // Keep the search/sort controls fixed above the scrollable library sections.
    const toolbar=document.createElement('div'); toolbar.className='script-library-toolbar';
    const search=document.createElement('input'); search.type='search'; search.className='script-library-search';
    search.placeholder='Filter / Search ScriptNodes'; search.setAttribute('aria-label','Filter or search ScriptNodes');
    search.value=String(state.ui.scriptLibraryFilter||'');
    search.addEventListener('input',()=>{state.ui.scriptLibraryFilter=search.value;applyScriptLibraryFilter(host);});

    const sortBy=state.ui.scriptLibrarySortBy==='Name'?'Name':'Group';
    const sortDirection=state.ui.scriptLibrarySortDirection==='Descending'?'Descending':'Ascending';
    const sort=document.createElement('details'); sort.className='script-library-sort';
    const sortSummary=document.createElement('summary'); sortSummary.className='script-library-sort-summary';
    const sortTitle=document.createElement('span'); sortTitle.textContent='Sort';
    const sortValue=document.createElement('span'); sortValue.className='script-library-sort-value';
    sortValue.textContent=`${sortBy} · ${sortDirection}`;
    sortSummary.append(sortTitle,sortValue); sort.append(sortSummary);
    const sortMenu=document.createElement('div'); sortMenu.className='script-library-sort-menu';
    sortMenu.setAttribute('role','group'); sortMenu.setAttribute('aria-label','ScriptNode sort options');
    const addSortOption=(label,kind,value,active)=>{
      const option=document.createElement('button'); option.type='button'; option.className='script-library-sort-option';
      option.textContent=label; option.setAttribute('aria-pressed',active?'true':'false');
      option.addEventListener('click',()=>{
        if(kind==='by')state.ui.scriptLibrarySortBy=value;
        else state.ui.scriptLibrarySortDirection=value;
        renderScriptLibrary();
      });
      sortMenu.append(option);
    };
    addSortOption('Name','by','Name',sortBy==='Name');
    addSortOption('Group','by','Group',sortBy==='Group');
    const sortDivider=document.createElement('hr'); sortDivider.className='script-library-sort-divider'; sortMenu.append(sortDivider);
    addSortOption('Ascending','direction','Ascending',sortDirection==='Ascending');
    addSortOption('Descending','direction','Descending',sortDirection==='Descending');
    sort.append(sortMenu); toolbar.append(search,sort); host.append(toolbar);

    ['Events','Actions','Controls'].forEach(group=>{
      const nodes=(groups[group]||[]).slice();
      if(sortBy==='Name')nodes.sort((a,b)=>String(a.label||a.name).localeCompare(String(b.label||b.name),undefined,{numeric:true,sensitivity:'base'}));
      if(sortDirection==='Descending')nodes.reverse();
      const section=document.createElement('section'); section.className='script-library-group'; section.dataset.libraryGroup=group;
      const head=document.createElement('button'); head.className='library-group-header';
      const body=document.createElement('div'); body.className='library-group-body';
      const collapsed=!!state.ui.scriptGroupCollapsed[group];
      body.classList.toggle('hidden',collapsed);
      head.innerHTML=`<span>${UIXIcons.get(collapsed?'add':'minus','ui-svg')}</span>${group}`;
      if(!nodes.length) body.append(Object.assign(document.createElement('div'),{className:'library-empty',textContent:'No ScriptNodes'}));
      nodes.forEach(def=>{
        const b=document.createElement('button'); b.className=`library-node script-group-${String(def.group||'').toLowerCase().replace(/[^a-z0-9]+/g,'-')}`;
        b.dataset.scriptGroup=String(def.group||'');
        b.dataset.librarySearch=`${def.name||''} ${def.label||''} ${def.group||''}`.toLocaleLowerCase();
        b.textContent=def.label||def.name; const enabled=scriptRequirementEnabled(def); b.draggable=enabled;
        b.classList.toggle('script-node-require-disabled',!enabled); b.setAttribute('aria-disabled',enabled?'false':'true'); b.title=enabled?def.name:`Requires ${def.require}`;
        b.addEventListener('click',()=>enabled?addScriptNode(def):showScriptRequirementPrompt(def));
        b.addEventListener('dragstart',e=>{if(!enabled){e.preventDefault();showScriptRequirementPrompt(def);return;}e.dataTransfer.setData('application/x-uix-script-node',def.name);e.dataTransfer.effectAllowed='copy';});
        body.append(b);
      });
      head.onclick=()=>{state.ui.scriptGroupCollapsed[group]=!state.ui.scriptGroupCollapsed[group];body.classList.toggle('hidden',state.ui.scriptGroupCollapsed[group]);UIXIcons.set(head.firstElementChild,state.ui.scriptGroupCollapsed[group]?'add':'minus');};
      section.append(head,body); host.append(section);
    });
    const noResults=document.createElement('div'); noResults.className='script-library-no-results library-empty';
    noResults.textContent='No ScriptNodes match your search.'; noResults.hidden=true; host.append(noResults);
    applyScriptLibraryFilter(host);
  }

  function normalizeEditor(entry){
    if(Array.isArray(entry)) return entry.map(normalizeEditor);
    const e=entry && typeof entry==='object' ? {...entry} : {name:String(entry??''),type:'str',value:''};
    e.name=e.name ?? 'Value';
    e.type=String(e.type??'str').toLowerCase();
    if(!['str','bool','int','number','col','selector','list'].includes(e.type)) e.type='str';
    if(e.value===undefined){e.value=e.type==='bool'?false:(e.type==='int'||e.type==='number')?0:e.type==='col'?'#FFFFFFFF':e.type==='selector'?(() => []):e.type==='list'?[]:'';}
    return e;
  }
  function restoreSelectorDefinition(saved,template){
    if(Array.isArray(saved)){
      const t=Array.isArray(template)?template:[];
      return saved.map((entry,i)=>restoreSelectorDefinition(entry,t[i]));
    }
    if(!saved||typeof saved!=='object') return saved;
    const out={...saved};
    if(out.type==='selector'&&template&&typeof template==='object'){
      // JSON cannot serialize the selector option generator function. Restore the live
      // definition from scriptNodes.js while preserving the user's selected value.
      if(typeof template.value==='function' || Array.isArray(template.value)) out.value=template.value;
      if(!Object.prototype.hasOwnProperty.call(out,'selected') && Object.prototype.hasOwnProperty.call(template,'selected')) out.selected=clone(template.selected);
    }
    return out;
  }
  function migrateCreateParticlesScriptNode(sn,def){
    if(!sn||sn.defName!=='createParticles'||!def)return;
    const oldValues=Array.isArray(sn.values)?sn.values:[];
    const oldFlat=flattenEditor(oldValues),oldByName=new Map();
    // Already the Particle1..N layout (has the Particle selector): nothing to convert.
    if(oldFlat.some(item=>item?.entry?.name==='Particle'&&item.entry.type==='selector'))return;
    oldFlat.forEach(item=>{const name=String(item?.entry?.name||'');if(name&&!oldByName.has(name))oldByName.set(name,item);});
    const nextValues=cloneEditorDefinition(def.editor||[]).map(normalizeEditor),nextFlat=flattenEditor(nextValues),pathMap=new Map();
    for(const item of nextFlat){const old=oldByName.get(String(item.entry?.name||''));if(!old)continue;if(Object.prototype.hasOwnProperty.call(old.entry,'value'))item.entry.value=clone(old.entry.value);if(Object.prototype.hasOwnProperty.call(old.entry,'selected'))item.entry.selected=clone(old.entry.selected);pathMap.set(old.path,item.path);}
    const oldExpressions=sn.expressions&&typeof sn.expressions==='object'?sn.expressions:{},nextExpressions={};
    for(const oldPath of Object.keys(oldExpressions)){const nextPath=pathMap.get(oldPath);if(nextPath!==undefined)nextExpressions[nextPath]=oldExpressions[oldPath];}
    sn.values=nextValues;sn.expressions=nextExpressions;
  }
  function migrateSetSpriteScriptNode(sn,def){
    if(!sn||sn.defName!=='setSprite'||!def)return;
    const oldFlat=flattenEditor(Array.isArray(sn.values)?sn.values:[]),oldByName=new Map();
    oldFlat.forEach(item=>{const name=String(item?.entry?.name||'');if(name&&!oldByName.has(name))oldByName.set(name,item);});
    const aliases={'Texture Size X':'Texture Width','Texture Size Y':'Texture Height'};
    const nextValues=cloneEditorDefinition(def.editor||[]).map(normalizeEditor),nextFlat=flattenEditor(nextValues),pathMap=new Map();
    for(const item of nextFlat){
      const name=String(item.entry?.name||''),old=oldByName.get(name)||oldByName.get(aliases[name]);
      if(!old)continue;
      if(item.entry.type==='selector'){
        if(Object.prototype.hasOwnProperty.call(old.entry,'selected'))item.entry.selected=clone(old.entry.selected);
        if((name==='Type'||name==='Scale Type')&&item.entry.selected==='Keep')item.entry.selected=null;
      }else if(Object.prototype.hasOwnProperty.call(old.entry,'value'))item.entry.value=clone(old.entry.value);
      pathMap.set(old.path,item.path);
    }
    const oldExpressions=sn.expressions&&typeof sn.expressions==='object'?sn.expressions:{},nextExpressions={};
    for(const oldPath of Object.keys(oldExpressions)){const nextPath=pathMap.get(oldPath);if(nextPath!==undefined)nextExpressions[nextPath]=oldExpressions[oldPath];}
    sn.values=nextValues;sn.expressions=nextExpressions;
  }

  // ---- createParticles: Particle1..N editor state ----------------------------------------------------------------
  function particleStateBase(){return window.UIXScriptNodes?.particleStateBase??4;}
  function particleStateCount(sn){return Math.max(1,(Array.isArray(sn?.values)?sn.values.length:0)-particleStateBase());}
  function particleSelectedIndex(sn){
    const entry=Array.isArray(sn?.values)?sn.values[particleStateBase()-1]:null;
    const match=/^Particle(\d+)$/.exec(String(entry?.selected??''));
    return clamp(match?Number(match[1]):1,1,particleStateCount(sn));
  }
  // Which particle an editor item belongs to (1-based); 0 for the global inputs and the selector.
  function particleItemState(item){
    const path=String(item?.path??''),dot=path.indexOf('.');
    if(dot<0)return 0;
    const head=Number(path.slice(0,dot)),base=particleStateBase();
    return Number.isFinite(head)&&head>=base?head-base+1:0;
  }
  // Saved projects cannot store the selector option functions of extra particles: restore them from Particle1's template.
  function restoreParticleStateDefinitions(sn,def){
    const base=particleStateBase(),template=Array.isArray(def?.editor)?def.editor[base]:null;
    if(!template||!Array.isArray(sn?.values))return;
    for(let i=base;i<sn.values.length;i++)if(Array.isArray(sn.values[i]))sn.values[i]=restoreSelectorDefinition(sn.values[i],template);
    const selector=sn.values[base-1];
    if(selector&&selector.type==='selector'&&typeof selector.value!=='function'&&!Array.isArray(selector.value))selector.value=()=>['Particle1'];
  }
  function particleAddState(sn){
    const base=particleStateBase(),count=particleStateCount(sn),next=cloneEditorDefinition(sn.values[base+count-1]);
    // The new particle starts as a copy of the last one; its Transition is left empty (automatic).
    const transition=next.find(entry=>entry?.name==='Transition');if(transition)transition.value=null;
    sn.values.push(next);sn.values[base-1].selected=`Particle${count+1}`;
    return count+1;
  }
  function particleDeleteState(sn,index){
    const base=particleStateBase(),count=particleStateCount(sn);
    if(count<=1)return false;
    const removeAt=base+index-1;
    sn.values.splice(removeAt,1);
    // Expression paths are positional ("5.3" = fifth array, fourth input): drop the deleted particle's and shift the rest.
    const old=sn.expressions||(sn.expressions={}),keep=[];
    for(const path of Object.keys(old)){
      const parts=path.split('.'),head=Number(parts[0]);
      if(parts.length>1&&Number.isFinite(head)&&head>=base){
        if(head===removeAt)continue;
        if(head>removeAt)parts[0]=String(head-1);
      }
      keep.push([parts.join('.'),old[path]]);
    }
    for(const path of Object.keys(old))delete old[path];
    for(const [path,source] of keep)old[path]=source;
    sn.values[base-1].selected=`Particle${Math.min(index,count-1)}`;
    return true;
  }

  // setVariable: List operations show only the inputs required by the selected operation.
  const SET_VARIABLE_ORDER=['Type','Name','Operation','Index','Value Type','Value'];
  function scriptTypeForVariableDataType(dataType){
    return ({Bool:'bool',Int:'int',String:'str',Color:'col',List:'list'})[String(dataType||'String')]||'str';
  }
  function setVariableListState(sn){
    const flat=flattenEditor(sn.values),typeItem=flat.find(x=>x.entry.name==='Type'),nameItem=flat.find(x=>x.entry.name==='Name'),opItem=flat.find(x=>x.entry.name==='Operation');
    const scope=String(typeItem?scriptEditorValue(sn,typeItem):'Global'),name=String(nameItem?scriptEditorValue(sn,nameItem):'');
    const variable=variableList(scope).find(v=>String(v.name)===name);
    return {isList:variable?.dataType==='List',operation:String(opItem?scriptEditorValue(sn,opItem)||'Set':'Set')};
  }
  function restoreScriptNodeDefinitions(nodesByNode){
    const out=clone(nodesByNode||{});
    Object.keys(out).forEach(nodeId=>{
      if(!Array.isArray(out[nodeId])) return;
      out[nodeId].forEach(sn=>{
        const def=scriptNodeDefinition(sn?.defName);
        if(def&&Array.isArray(sn.values)) sn.values=restoreSelectorDefinition(sn.values,def.editor||[]);
        if(def?.name==='createParticles'){migrateCreateParticlesScriptNode(sn,def);restoreParticleStateDefinitions(sn,def);}
        if(def?.name==='setSprite')migrateSetSpriteScriptNode(sn,def);
        if(def?.name==='setVariable'&&Array.isArray(sn.values)){
          // Older setVariable nodes have no list Operation/Index/Value Type inputs: append them (paths of existing inputs stay valid).
          for(const template of def.editor||[])if(!sn.values.some(e=>e?.name===template.name))sn.values.push(cloneEditorDefinition(template));
        }
      });
    });
    return out;
  }
  function cloneEditorDefinition(entries){
    if(Array.isArray(entries)) return entries.map(cloneEditorDefinition);
    if(!entries||typeof entries!=='object') return entries;
    const out={};Object.keys(entries).forEach(k=>{out[k]=typeof entries[k]==='function'?entries[k]:clone(entries[k]);});return out;
  }
  function scriptClientToWorld(clientX,clientY){
    const canvas=$('#scriptCanvas');
    if(!canvas)return{x:0,y:0};
    if(!Number.isFinite(state.script.pan.x))state.script.pan.x=0;
    if(!Number.isFinite(state.script.pan.y))state.script.pan.y=0;
    if(!Number.isFinite(state.script.zoom))state.script.zoom=1;
    const rect=canvas.getBoundingClientRect(),zoom=Math.max(.000001,state.script.zoom||1);
    return {x:((clientX-rect.left)-rect.width/2-state.script.pan.x)/zoom,y:((clientY-rect.top)-rect.height/2-state.script.pan.y)/zoom};
  }
  function updateScriptGrid(){
    const canvas=$('#scriptCanvas');if(!canvas)return;
    const zoom=Math.max(.25,Number(state.script.zoom)||1),size=32*zoom;
    canvas.style.setProperty('--script-grid-size',`${size}px`);
    canvas.style.setProperty('--script-grid-x',`${rectMod(state.script.pan.x,size)}px`);
    canvas.style.setProperty('--script-grid-y',`${rectMod(state.script.pan.y,size)}px`);
  }
  function rectMod(value,size){if(!size)return 0;const r=value%size;return r<0?r+size:r;}
  function addScriptNode(def){
    if(!def||!state.script.nodeId)return;
    if(!scriptRequirementEnabled(def)){showScriptRequirementPrompt(def);return null;}
    const canvas=$('#scriptCanvas');if(!canvas)return null;
    const rect=canvas.getBoundingClientRect(),point=scriptClientToWorld(rect.left+rect.width/2,rect.top+rect.height/2);
    const list=state.script.nodesByNode[state.script.nodeId] ||= [];
    const sn={id:`snode-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,defName:def.name,x:point.x,y:point.y,values:cloneEditorDefinition(def.editor||[]).map(normalizeEditor),expressions:{}};
    pushHistory(`Add ${def.name} ScriptNode`); list.push(sn);renderScriptCanvas();status(`${def.name} ScriptNode added`);return sn;
  }
  function flattenEditor(entries,path='',out=[]){
    (Array.isArray(entries)?entries:[entries]).forEach((entry,i)=>{
      const next=path===''?String(i):`${path}.${i}`;
      if(Array.isArray(entry)) flattenEditor(entry,next,out); else if(entry&&typeof entry==='object') out.push({entry,path:next});
    });return out;
  }
  function scriptEditorValue(sn,item){
    if(Object.prototype.hasOwnProperty.call(sn.expressions,item.path)) return sn.expressions[item.path];
    if(item.entry.type==='selector') return Object.prototype.hasOwnProperty.call(item.entry,'selected') ? item.entry.selected : (evaluateSelector(item.entry.value)[0] ?? '');
    return item.entry.value;
  }
  function scriptEntryTypeForSetVariable(sn,item){
    if(sn?.defName!=='setVariable') return String(item.entry.type||'str').toLowerCase();
    if(item.entry.name!=='Value') return String(item.entry.type||'str').toLowerCase();
    const flat=flattenEditor(sn.values);
    const typeItem=flat.find(x=>x.entry.name==='Type');
    const nameItem=flat.find(x=>x.entry.name==='Name');
    const operationItem=flat.find(x=>x.entry.name==='Operation');
    const scope=String(typeItem?scriptEditorValue(sn,typeItem):'Global');
    const name=String(nameItem?scriptEditorValue(sn,nameItem):'');
    const variable=variableList(scope).find(v=>String(v.name)===name);
    if(variable?.dataType==='List'&&String(operationItem?scriptEditorValue(sn,operationItem):'Set')==='Replace At'){
      const valueTypeItem=flat.find(x=>x.entry.name==='Value Type');
      return scriptTypeForVariableDataType(valueTypeItem?scriptEditorValue(sn,valueTypeItem):'Int');
    }
    return scriptTypeForVariableDataType(variable?.dataType||'String');
  }
  function syncSetVariableValueEditor(sn){
    if(sn?.defName!=='setVariable') return;
    const flat=flattenEditor(sn.values),typeItem=flat.find(x=>x.entry.name==='Type'),nameItem=flat.find(x=>x.entry.name==='Name'),operationItem=flat.find(x=>x.entry.name==='Operation'),valueTypeItem=flat.find(x=>x.entry.name==='Value Type'),valueItem=flat.find(x=>x.entry.name==='Value');
    if(!valueItem) return;
    const scope=String(typeItem?scriptEditorValue(sn,typeItem):'Global'),name=String(nameItem?scriptEditorValue(sn,nameItem):'');
    const variable=variableList(scope).find(v=>String(v.name)===name);
    const operation=String(operationItem?scriptEditorValue(sn,operationItem):'Set');
    const dataType=variable?.dataType==='List'&&operation==='Replace At'
      ?String(valueTypeItem?scriptEditorValue(sn,valueTypeItem):'Int')
      :(variable?.dataType||'String');
    const next=scriptTypeForVariableDataType(dataType);
    const prev=String(valueItem.entry.type||'str').toLowerCase();
    if(prev!==next){
      const old=valueItem.entry.value;
      if(old===null||old===undefined) valueItem.entry.value=null;
      else if(next==='bool') valueItem.entry.value=typeof old==='boolean'?old:['true','1','yes','on'].includes(String(old).toLowerCase());
      else if(next==='int'){const source=Array.isArray(old)?old[0]:old;const n=typeof source==='boolean'?(source?1:0):Number(source);valueItem.entry.value=Number.isFinite(n)?n:0;}
      else if(next==='list') valueItem.entry.value=parseListValueOrEmpty(old);
      else if(next==='col') valueItem.entry.value=normalizeVariableColor(old);
      else valueItem.entry.value=Array.isArray(old)?formatListValue(old):String(old);
      valueItem.entry.type=next;
      delete sn.expressions[valueItem.path];
    }
  }
  function variableStorageScopeNameOptions(sn,scopeItem){
    const scope=String(scopeItem?scriptEditorValue(sn,scopeItem):'Global');
    return variableList(scope).map(v=>String(v.name));
  }
  function syncVariableStorageSelector(sn,changedEntryName=''){
    if(!['saveVariable','loadVariable'].includes(sn?.defName)) return;
    const flat=flattenEditor(sn.values);
    const scopeItem=flat.find(x=>x.entry.name==='Scope');
    const nameItem=flat.find(x=>x.entry.name==='Name');
    if(!scopeItem||!nameItem)return;
    const options=variableStorageScopeNameOptions(sn,scopeItem);
    const current=String(scriptEditorValue(sn,nameItem)||'');
    if(current&&!options.includes(current)) nameItem.entry.selected='';
  }
  function openScriptInlineEdit(sn,item){
    const entry=item.entry,type=scriptEntryTypeForSetVariable(sn,item),wrap=document.createElement('div');wrap.className='script-inline-editor';
    const finish=(value,cancel=false)=>{
      if(cancel)return renderScriptCanvas();
      const oldValue=scriptEditorValue(sn,item);
      let nextValue=value;
      if(type==='list'){
        try{nextValue=parseListValue(value);}
        catch(err){flashValidationError(input);status(err?.message||'Invalid List value');return;}
      }
      const same=type==='list'?JSON.stringify(oldValue??[])===JSON.stringify(nextValue??[]):String(oldValue??'')===String(nextValue??'');
      if(same)return renderScriptCanvas();
      pushHistory(`Edit ${item.name||'ScriptNode input'}`);
      entry.value=nextValue;delete sn.expressions[item.path];syncSetVariableValueEditor(sn);renderScriptCanvas();
    };
    if(type==='col'){
      openColorModal(String(entry.value||'#FFFFFFFF'),v=>{
        if(String(scriptEditorValue(sn,item)??'')===String(v??''))return;
        pushHistory('Edit ScriptNode Color');entry.value=v;delete sn.expressions[item.path];renderScriptCanvas();
      },entry.name);return;
    }
    if(/font\s*family/i.test(String(entry.name||''))){
      const options=fontFamilyOptions(scriptEditorValue(sn,item)||'sans-serif');
      return customSelect(String(scriptEditorValue(sn,item)||'sans-serif'),options,v=>{
        if(normalizeFontFamilyName(scriptEditorValue(sn,item)).toLocaleLowerCase()===normalizeFontFamilyName(v).toLocaleLowerCase())return;
        pushHistory(`Edit ${item.name||'ScriptNode input'}`);entry.value=v;delete sn.expressions[item.path];renderScriptCanvas();
      },null,null,item.name||'Font Family');
    }
    if(type==='selector'){
      let options=evaluateSelector(entry.value);
      if(['onCollideWith','isCollidedWith'].includes(sn.defName)&&entry.name==='Target'){
        const typeItem=flattenEditor(sn.values).find(x=>x.entry.name==='Type'),ctx=expressionContext();
        options=String(typeItem?scriptEditorValue(sn,typeItem):'Name')==='Tag'?(ctx.tagNames||[]):(ctx.allNodeNames||[]);
      }
      const select=customSelect(String(scriptEditorValue(sn,item)??''),options,v=>{
        if(String(scriptEditorValue(sn,item)??'')===String(v??''))return;
        pushHistory(`Edit ${item.name||'ScriptNode input'}`);
        entry.selected=v;delete sn.expressions[item.path];
        if(['onCollideWith','isCollidedWith'].includes(sn.defName)&&entry.name==='Type'){
          const targetItem=flattenEditor(sn.values).find(x=>x.entry.name==='Target');if(targetItem)targetItem.entry.selected='';
        }
        if(sn.defName==='setVariable'&&['Type','Name','Operation','Value Type'].includes(entry.name))syncSetVariableValueEditor(sn);
        renderScriptCanvas();
      });return select;
    }
    if(type==='bool'){
      const current=entry.value===null||entry.value===undefined?'':(entry.value?'true':'false');
      const select=customSelect(current,['','true','false'],v=>finish(v===''?null:v==='true'));return select;
    }
    const isScriptTextEntry=type==='str'&&/^(text|placeholder)$/i.test(String(entry.name||''));
    const input=document.createElement(isScriptTextEntry?'textarea':'input');input.className='script-inline-editor-input';input.type=(input.tagName==='INPUT'&&(type==='int'||type==='number'))?'number':'text';input.value=type==='list'?listEditorText(scriptEditorValue(sn,item)):String(scriptEditorValue(sn,item)??'');input.step=type==='int'?'1':'any';if(type==='list')input.placeholder='[0, 0] — strings need double quotes';
    if(isScriptTextEntry){input.rows=3;input.style.resize='vertical';}
    input.onkeydown=e=>{if(e.key==='Enter'&&e.shiftKey)return;if(e.key==='Enter'){e.preventDefault();finish((type==='int'||type==='number')?(Number(input.value)||0):input.value);}else if(e.key==='Escape'){e.preventDefault();finish('',true);}};
    input.onblur=()=>finish((type==='int'||type==='number')?(Number(input.value)||0):input.value);
    wrap.append(input);setTimeout(()=>{input.focus();input.select?.();},0);return wrap;
  }
  function scriptInputButton(sn,item){
    const entry=item.entry,isExpression=Object.prototype.hasOwnProperty.call(sn.expressions,item.path);
    let value=scriptEditorValue(sn,item);
    const isFontFamilyEntry=/font\s*family/i.test(String(entry.name||''));
    if(isFontFamilyEntry&&!isExpression){
      const options=fontFamilyOptions(value||'sans-serif');
      const normalized=normalizeFontFamilyName(value||'sans-serif').toLocaleLowerCase();
      if(value!==''&&!options.some(v=>normalizeFontFamilyName(v).toLocaleLowerCase()===normalized)){entry.value='';value='';}
      const wrap=document.createElement('div');wrap.className='script-selector-wrap';
      const select=customSelect(String(value||'sans-serif'),options,choice=>{
        const oldChoice=scriptEditorValue(sn,item);if(normalizeFontFamilyName(oldChoice).toLocaleLowerCase()===normalizeFontFamilyName(choice).toLocaleLowerCase())return;
        pushHistory(`Edit ${item.name||'ScriptNode input'}`);entry.value=choice;delete sn.expressions[item.path];renderScriptCanvas();
      },null,null,item.name||'Font Family');
      wrap.append(select);return wrap;
    }
    if(sn.defName==='createParticles'&&entry.name==='Particle'&&entry.type==='selector'&&particleItemState(item)===0){
      const count=particleStateCount(sn),current=particleSelectedIndex(sn);
      const options=[...Array.from({length:count},(_,i)=>`Particle${i+1}`),'+ Add Particle','Delete Particle'];
      const wrap=document.createElement('div');wrap.className='script-selector-wrap';
      const select=customSelect(`Particle${current}`,options,choice=>{
        if(choice===`Particle${current}`)return;
        if(choice==='Delete Particle'){
          if(count<=1){status('createParticles needs at least one particle');return;}
          pushHistory(`Delete Particle${current}`);particleDeleteState(sn,current);
        }else if(choice==='+ Add Particle'){
          pushHistory('Add Particle');particleAddState(sn);
        }else{
          pushHistory(`Edit ${item.name||'Particle'}`);entry.selected=choice;
        }
        renderScriptCanvas();
      });wrap.append(select);return wrap;
    }
    if(entry.type==='selector'&&!isExpression){
      let options=evaluateSelector(entry.value);
      if(sn.defName==='setVariable'&&entry.name==='Name'){
        const typeItem=flattenEditor(sn.values).find(x=>x.entry.name==='Type');
        const selectedType=String(typeItem?scriptEditorValue(sn,typeItem):'Global');
        options=variableList(selectedType).map(v=>v.name);
      }
      if(['onCollideWith','isCollidedWith'].includes(sn.defName)&&entry.name==='Target'){
        const typeItem=flattenEditor(sn.values).find(x=>x.entry.name==='Type');
        const targetType=String(typeItem?scriptEditorValue(sn,typeItem):'Name');
        const ctx=expressionContext();
        options=targetType==='Tag'?(ctx.tagNames||[]):(ctx.allNodeNames||[]);
      }
      if((sn.defName==='saveVariable'||sn.defName==='loadVariable')&&entry.name==='Name'){
        const scopeItem=flattenEditor(sn.values).find(x=>x.entry.name==='Scope');
        const selectedScope=String(scopeItem?scriptEditorValue(sn,scopeItem):'Global');
        options=variableList(selectedScope).map(v=>v.name);
      }
      if(value!=='' && !options.includes(String(value))) { entry.selected=''; value=''; }
      const wrap=document.createElement('div');wrap.className='script-selector-wrap';
      const select=customSelect(String(value??''),options,choice=>{
        const oldChoice=scriptEditorValue(sn,item);
        if(String(oldChoice??'')===String(choice??''))return;
        pushHistory(`Edit ${item.name||'ScriptNode input'}`);
        entry.selected=choice;delete sn.expressions[item.path];
        if(sn.defName==='setVariable'&&entry.name==='Type'){
          const nameItem=flattenEditor(sn.values).find(x=>x.entry.name==='Name');if(nameItem)nameItem.entry.selected='';
        }
        if(['onCollideWith','isCollidedWith'].includes(sn.defName)&&entry.name==='Type'){
          const targetItem=flattenEditor(sn.values).find(x=>x.entry.name==='Target');if(targetItem)targetItem.entry.selected='';
        }
        if(sn.defName==='setVariable'&&['Type','Name','Operation','Value Type'].includes(entry.name)) syncSetVariableValueEditor(sn);
        if((sn.defName==='saveVariable'||sn.defName==='loadVariable')&&entry.name==='Scope'){
          const nameItem=flattenEditor(sn.values).find(x=>x.entry.name==='Name');if(nameItem)nameItem.entry.selected='';
          syncVariableStorageSelector(sn,'Scope');
        }
        renderScriptCanvas();
      });wrap.append(select);return wrap;
    }
    const b=document.createElement('button');b.type='button';b.className='script-input';
    const effectiveType=scriptEntryTypeForSetVariable(sn,item);
    let sliding=false,slideStartX=0,slideLastX=0,slideAccum=0,slideValue=0,slideStep=1,slideHistoryPushed=false;
    const decimalPlaces=n=>{const text=String(n??'');const m=text.toLowerCase().match(/(?:\.(\d+))?(?:e([+-]?\d+))?$/);if(!m)return 0;const decimals=(m[1]||'').length,exp=Number(m[2]||0);return Math.max(0,decimals-exp);};
    const calcStep=n=>{const d=decimalPlaces(n);return d>0?Math.pow(10,-d):1;};
    if(effectiveType==='int'&&!isExpression){
      let suppressClick=false, pointerPressed=false, activePointerId=null;
      const begin=e=>{
        if(e.button!==undefined&&e.button!==0)return;
        pointerPressed=true;activePointerId=e.pointerId;
        slideStartX=e.clientX;slideLastX=e.clientX;slideAccum=0;
        slideValue=Number(scriptEditorValue(sn,item));if(!Number.isFinite(slideValue))slideValue=0;
        slideStep=calcStep(slideValue);sliding=false;suppressClick=false;slideHistoryPushed=false;
        try{b.setPointerCapture?.(e.pointerId);}catch{}
      };
      const move=e=>{
        // Pointer-move events also fire while merely hovering. Never treat them as
        // numeric drags unless this exact pointer started a pressed interaction.
        if(!pointerPressed||activePointerId!==e.pointerId)return;
        if(e.pointerType==='mouse'&&!(e.buttons&1)){end(e);return;}
        const dx=e.clientX-slideLastX;
        if(!sliding&&Math.abs(e.clientX-slideStartX)<8){slideLastX=e.clientX;return;}
        if(!sliding){
          if(!slideHistoryPushed){pushHistory(`Edit ${item.name||'ScriptNode input'}`);slideHistoryPushed=true;}
          sliding=true;suppressClick=true;b.classList.add('sliding');
        }
        e.preventDefault();e.stopPropagation();slideAccum+=dx;
        const units=Math.trunc(slideAccum/20);
        if(units!==0){
          slideAccum-=units*20;slideValue+=units*slideStep;
          const places=decimalPlaces(slideStep);slideValue=places?Number(slideValue.toFixed(places)):Math.round(slideValue);
          entry.value=slideValue;delete sn.expressions[item.path];syncSetVariableValueEditor(sn);
          const label=b.querySelector('.script-input-value');if(label)label.textContent=String(slideValue);
        }
        slideLastX=e.clientX;
      };
      const end=e=>{
        if(e&&activePointerId!==null&&e.pointerId!==undefined&&e.pointerId!==activePointerId)return;
        if(sliding)b.classList.remove('sliding');
        sliding=false;pointerPressed=false;activePointerId=null;
        // A drag can suppress its synthetic click, but must not suppress a later click
        // when the browser does not dispatch one for the completed pointer gesture.
        if(suppressClick)setTimeout(()=>{suppressClick=false;},0);
      };
      b.addEventListener('pointerdown',begin);b.addEventListener('pointermove',move);
      b.addEventListener('pointerup',end);b.addEventListener('pointercancel',end);b.addEventListener('lostpointercapture',end);
      b.addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopPropagation();suppressClick=false;}});
    }
    const addColorPresentation=(target,labelValue)=>{
      if(effectiveType!=='col')return;
      const sw=document.createElement('span');sw.className='script-input-color-swatch';sw.style.background=colorCss(labelValue,'#FFFFFF');
      let hex=String(labelValue??'');try{hex=rgbaToHex(parseColor(labelValue));}catch{}
      target.append(sw);labelValue=hex;return labelValue;
    };
    if(isExpression){
      const label=document.createElement('span');label.className='script-input-value';
      let display=String(value??'');
      let unrecognized=!display.trim()||expressionVariableMissingReferences(display,state.script.nodeId).length>0;
      if(!unrecognized){try{validateIIFEExpressionSource(display);const executable=runtimeRewriteOntickBreakStatements(display);new Function('ctx','Math','scriptHere','"use strict";return ('+executable+');');}catch{unrecognized=true;}}
      if(unrecognized)display='<expression>';
      if(effectiveType==='col'&&!unrecognized){const sw=document.createElement('span');sw.className='script-input-color-swatch';sw.style.background=colorCss(value,'#FFFFFF');b.append(sw);try{display=rgbaToHex(parseColor(value));}catch{}}
      label.textContent=display;
      const type=document.createElement('span');type.className='script-input-type';type.textContent='expr';b.append(label,type);
      b.addEventListener('click',e=>{e.stopPropagation();openExpressionEditor(sn,item.path,entry);});
    }else{
      if(effectiveType==='bool') value=entry.value===null||entry.value===undefined?'':!!entry.value;
      const label=document.createElement('span');label.className='script-input-value';
      if(effectiveType==='col'){const sw=document.createElement('span');sw.className='script-input-color-swatch';sw.style.background=colorCss(value,'#FFFFFF');b.append(sw);try{label.textContent=rgbaToHex(parseColor(value));}catch{label.textContent=value===null||value===undefined?'':String(value);}}
      else label.textContent=value===null||value===undefined?'':String(value);
      const type=document.createElement('span');type.className='script-input-type';type.textContent=effectiveType;b.append(label,type);
      b.addEventListener('click',e=>{e.stopPropagation();const editor=openScriptInlineEdit(sn,item);if(editor){b.replaceWith(editor);}});
    }
    const showContext=(x,y)=>{showContextMenu([{label:'Expression',action:()=>openExpressionEditor(sn,item.path,entry)},{label:'Clear',action:()=>{pushHistory(`Clear ${item.name||'ScriptNode input'}`);delete sn.expressions[item.path];entry.value=null;if(Object.prototype.hasOwnProperty.call(entry,'selected'))entry.selected=null;renderScriptCanvas();}}],x,y);};
    b.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();showContext(e.clientX,e.clientY);});
    setupLongPress(b,e=>showContext(e.clientX,e.clientY));
    return b;
  }
  function renderScriptNodeCard(sn,def){
    const enabled=scriptRequirementEnabled(def);
    const group=String(def.group||'').trim();
    const card=document.createElement('article');card.className=`script-node-card script-group-${group.toLowerCase().replace(/[^a-z0-9]+/g,'-')}${state.script.selectedNodeIds?.includes(sn.id)?' selected':''}${state.script.selectedNodeIds?.length>1&&state.script.selectedNodeIds.includes(sn.id)?' multi-selected':''}${enabled?'':' script-node-require-disabled'}`;card.dataset.scriptNodeId=sn.id;card.dataset.scriptGroup=group;card.style.left=`${sn.x}px`;card.style.top=`${sn.y}px`;card.setAttribute('aria-disabled',enabled?'false':'true');card.title=enabled?'':`Requires ${def.require}`;
    if(!enabled)card.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();showScriptRequirementPrompt(def);},true);
    const title=document.createElement('div');title.className='script-node-title';title.textContent=def.label||def.name;card.append(title);
    if(def.receiver){const input=document.createElement('button');input.className='script-input-port';input.title='Input';input.setAttribute('aria-label','Input');input.style.setProperty('--script-port-color','#8a8a8a');input.addEventListener('click',e=>e.stopPropagation());card.append(input);}
    const fields=document.createElement('div');fields.className='script-editor-fields';
    const cardItems=flattenEditor(sn.values),selectedParticle=sn.defName==='createParticles'?particleSelectedIndex(sn):0;
    const orderedItems=sn.defName==='setVariable'?[...cardItems].sort((a,b)=>SET_VARIABLE_ORDER.indexOf(a.entry.name)-SET_VARIABLE_ORDER.indexOf(b.entry.name)):cardItems;
    const listState=sn.defName==='setVariable'?setVariableListState(sn):null;
    orderedItems.forEach(item=>{
      if(listState){
        const n=item.entry.name,op=listState.operation;
        if((n==='Operation'||n==='Index'||n==='Value Type')&&!listState.isList)return;
        if(listState.isList){
          if(n==='Index'&&!['Insert','Set At','Replace At','Remove At'].includes(op))return;
          if(n==='Value Type'&&op!=='Replace At')return;
          if(n==='Value'&&['Pop','Shift','Clear','Reverse','Sort','Remove At'].includes(op))return;
        }
      }
      if(sn.defName==='setSprite'){
        const spriteOwner=findNode(state.script.nodeId),currentSprite=component(spriteOwner,'sprite');
        const typeItem=cardItems.find(x=>x.entry.name==='Type'),sourceItem=cardItems.find(x=>x.entry.name==='Source');
        const isDynamic=item=>!!item&&Object.prototype.hasOwnProperty.call(sn.expressions||{},item.path);
        const typeDynamic=isDynamic(typeItem),sourceDynamic=isDynamic(sourceItem);
        const typeValue=typeItem&&!typeDynamic?scriptEditorValue(sn,typeItem):(currentSprite?.renderType||'Image');
        const sourceValue=sourceItem&&!sourceDynamic?scriptEditorValue(sn,sourceItem):(currentSprite?.sourceType||'Sprite');
        if(['Texture Size X','Texture Size Y'].includes(item.entry.name)&&!typeDynamic&&typeValue!=='Texture')return;
        if(item.entry.name==='Sprite'&&!sourceDynamic&&sourceValue!=='Sprite')return;
        if(item.entry.name==='Animation'&&!sourceDynamic&&sourceValue!=='Animation')return;
      }
      if(sn.defName==='createParticles'){
        // Global inputs and the Particle selector are always shown; below them only the selected particle's inputs.
        const owner=particleItemState(item);
        if(owner>0){
          if(owner!==selectedParticle)return;
          const flat=cardItems.filter(x=>particleItemState(x)===owner);
          const typeItem=flat.find(x=>x.entry.name==='Type');
          const sourceItem=flat.find(x=>x.entry.name==='Source');
          const currentType=String(typeItem?scriptEditorValue(sn,typeItem):'Circle');
          const currentSource=String(sourceItem?scriptEditorValue(sn,sourceItem):'Sprite');
          if(['Source','Sprite','Animation','Strength'].includes(item.entry.name)&&currentType!=='Sprite')return;
          if(item.entry.name==='Sprite'&&currentSource!=='Sprite')return;
          if(item.entry.name==='Animation'&&currentSource!=='Animation')return;
          if(item.entry.name==='Transition'&&owner===1)return;
        }
      }
      const row=document.createElement('div');row.className='script-editor-row';const label=document.createElement('div');label.className='script-editor-label';label.textContent=item.entry.name;row.append(label,scriptInputButton(sn,item));fields.append(row);
    });
    if(fields.children.length)card.append(fields);
    const outputs=document.createElement('div');outputs.className='script-output-list';(Array.isArray(def.output)?def.output:[]).forEach(out=>{
      const outputId=String(out.id||'');
      const row=document.createElement('div');row.className='script-output';row.dataset.outputId=outputId;
      const label=document.createElement('span');label.textContent=outputId;
      const port=document.createElement('button');port.className='script-output-port';port.dataset.outputId=outputId;port.dataset.outputKind=outputId;port.dataset.timingOutput=(def.name==='Interval'||def.name==='Timeout')?'true':'false';port.title=`Output ${outputId}`;
      const semanticColor=scriptOutputColor(def.name,outputId,out)||'#8a8a8a';
      port.style.background=semanticColor;
      port.style.setProperty('--script-port-color',semanticColor);
      attachOutputDrag(port);row.append(label,port);outputs.append(row);
    });if(outputs.children.length)card.append(outputs);
    card.addEventListener('click',e=>{if(e.target.closest('.script-input,.script-input-port,.script-output-port'))return;selectScriptNode(sn,e);renderScriptCanvas();});
    card.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();scriptContextMenu(sn,e.clientX,e.clientY);});
    attachScriptDrag(card,sn);return card;
  }
  function deleteScriptNodeNow(id){
    const list=state.script.nodesByNode[state.script.nodeId]||[];
    pushHistory();
    const target=list.find(n=>n.id===id);
    state.script.nodesByNode[state.script.nodeId]=list.filter(n=>n.id!==id);
    const con=state.script.connectionsByNode[state.script.nodeId]||[];
    state.script.connectionsByNode[state.script.nodeId]=con.filter(c=>c.from!==id&&c.to!==id);
    state.script.selectedNodeIds=(state.script.selectedNodeIds||[]).filter(x=>x!==id);if(state.script.selectedNodeId===id)state.script.selectedNodeId=state.script.selectedNodeIds.at(-1)||null;
    renderScriptCanvas(); status(`${target?.defName||'ScriptNode'} removed`);
  }
  function removeScriptNode(id){
    const list=state.script.nodesByNode[state.script.nodeId]||[];
    const target=list.find(n=>n.id===id);
    if(!target)return;
    const def=scriptNodeDefinition(target.defName);
    askConfirm('Delete ScriptNode',`Delete “${def?.name||target.defName}”?`,()=>deleteScriptNodeNow(id));
  }
  function scriptList(){return state.script.nodeId?(state.script.nodesByNode[state.script.nodeId]||[]):[];}
  function selectScriptNode(sn,e={}){
    const list=scriptList(),ids=list.map(x=>x.id);
    if(!ids.includes(sn.id))return;
    const mods=resolvedEditorModifiers(e),result=explorerSelection(ids,new Set(state.script.selectedNodeIds||[]),sn.id,state.script.selectionAnchorId,mods);
    const nextIds=ids.filter(id=>result.selected.has(id));
    const nextAnchor=result.anchorKey;
    const nextPrimary=nextIds.includes(sn.id)?sn.id:(nextIds.at(-1)||sn.id);
    const changed=String(state.script.selectedNodeId||'')!==String(nextPrimary||'')||JSON.stringify(state.script.selectedNodeIds||[])!==JSON.stringify(nextIds||[])||String(state.script.selectionAnchorId||'')!==String(nextAnchor||'');
    if(changed)pushHistory('Select ScriptNodes');
    state.script.selectedNodeIds=nextIds;state.script.selectionAnchorId=nextAnchor;state.script.selectedNodeId=nextPrimary;
  }
  function selectedScriptNodes(){const set=new Set(state.script.selectedNodeIds||[]);return scriptList().filter(x=>set.has(x.id));}
  function copyScriptNodes(){const nodes=selectedScriptNodes();if(!nodes.length)return status('Nothing selected to copy');const set=new Set(nodes.map(n=>n.id));const con=(state.script.connectionsByNode[state.script.nodeId]||[]).filter(c=>set.has(c.from)&&set.has(c.to));state.script.clipboard={nodes:clone(nodes),connections:clone(con)};window.UIXClipboard?.set?.('scriptNodes',state.script.clipboard);status(nodes.length===1?`${nodes[0].defName} copied`:`${nodes.length} ScriptNodes copied`);}
  function cutScriptNodes(){const nodes=selectedScriptNodes();if(!nodes.length)return status('Nothing selected to cut');copyScriptNodes();requestDeleteScriptNodes(nodes.map(n=>n.id),'Cut');}
  function pasteScriptNodes(){const sharedRecord=window.UIXClipboard?.getRecord?.();const clip=sharedRecord?(sharedRecord.type==='scriptNodes'?window.UIXClipboard?.get?.('scriptNodes'):null):state.script.clipboard;if(sharedRecord&&sharedRecord.type!=='scriptNodes')return status(`Clipboard contains ${sharedRecord.type}, not ScriptNodes`);if(!clip?.nodes?.length)return status('Nothing to paste');const list=scriptList(),map=new Map();pushHistory('Paste ScriptNodes');const pasted=restoreScriptNodeDefinitions({clipboardNodes:clone(clip.nodes)}).clipboardNodes||[];pasted.forEach(sn=>{const old=sn.id;sn.id=`snode-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;sn.x=Number(sn.x||0)+24;sn.y=Number(sn.y||0)+24;map.set(old,sn.id);list.push(sn);});const con=(clip.connections||[]).map(c=>({...c,from:map.get(c.from),to:map.get(c.to)})).filter(c=>c.from&&c.to);state.script.connectionsByNode[state.script.nodeId]=(state.script.connectionsByNode[state.script.nodeId]||[]).concat(con);state.script.selectedNodeIds=pasted.map(x=>x.id);state.script.selectedNodeId=pasted.at(-1)?.id||null;state.script.selectionAnchorId=state.script.selectedNodeId;renderScriptCanvas();status(`${pasted.length} ScriptNodes pasted`);}
  function duplicateScriptNodes(){const source=selectedScriptNodes();if(!source.length)return status('Nothing selected to duplicate');const list=scriptList(),map=new Map();pushHistory(source.length===1?`Duplicate ${source[0].defName}`:`Duplicate ${source.length} ScriptNodes`);const duplicated=restoreScriptNodeDefinitions({duplicateNodes:clone(source)}).duplicateNodes||[];duplicated.forEach(sn=>{const old=sn.id;sn.id=`snode-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;sn.x=Number(sn.x||0)+24;sn.y=Number(sn.y||0)+24;map.set(old,sn.id);list.push(sn);});const set=new Set(source.map(x=>x.id));const con=(state.script.connectionsByNode[state.script.nodeId]||[]).filter(c=>set.has(c.from)&&set.has(c.to)).map(c=>({...c,from:map.get(c.from),to:map.get(c.to)})).filter(c=>c.from&&c.to);state.script.connectionsByNode[state.script.nodeId]=(state.script.connectionsByNode[state.script.nodeId]||[]).concat(con);state.script.selectedNodeIds=duplicated.map(x=>x.id);state.script.selectedNodeId=duplicated.at(-1)?.id||null;state.script.selectionAnchorId=state.script.selectedNodeId;renderScriptCanvas();renderScriptConnections();status(`${duplicated.length} ScriptNodes duplicated`);}
  function deleteScriptNodesNow(ids){const set=new Set(ids||[]);if(!set.size)return;const list=scriptList();pushHistory('Delete ScriptNodes');state.script.nodesByNode[state.script.nodeId]=list.filter(sn=>!set.has(sn.id));state.script.connectionsByNode[state.script.nodeId]=(state.script.connectionsByNode[state.script.nodeId]||[]).filter(c=>!set.has(c.from)&&!set.has(c.to));state.script.selectedNodeIds=(state.script.selectedNodeIds||[]).filter(id=>!set.has(id));state.script.selectedNodeId=state.script.selectedNodeIds.at(-1)||null;renderScriptCanvas();status(`${set.size} ScriptNode${set.size===1?'':'s'} deleted`);}
  function requestDeleteScriptNodes(ids,action='Delete'){const set=new Set(ids||[]);if(!set.size)return;const targets=scriptList().filter(sn=>set.has(sn.id));if(!targets.length)return;const names=targets.map(sn=>{const d=scriptNodeDefinition(sn.defName);return d?.name||sn.defName||'ScriptNode';});const label=names.length===1?`“${names[0]}”`:`${names.length} selected ScriptNodes`;askConfirm(action==='Cut'?'Cut ScriptNodes':'Delete ScriptNodes',`${action==='Cut'?'Cut':'Delete'} ${label}?`,()=>deleteScriptNodesNow([...set]),action);}
  function disconnectScriptNode(id){const con=state.script.connectionsByNode[state.script.nodeId]||[];if(!con.some(c=>c.from===id||c.to===id))return;pushHistory('Disconnect ScriptNode');state.script.connectionsByNode[state.script.nodeId]=con.filter(c=>c.from!==id&&c.to!==id);renderScriptCanvas();status('ScriptNode disconnected');}
  function defForScriptDoc(sn){return scriptNodeDefinition(sn?.defName)?.name||sn?.defName||'ScriptNode';}
  function scriptContextMenu(sn,x,y){selectScriptNode(sn,{shiftKey:false,ctrlKey:false,metaKey:false});renderScriptCanvas();const many=selectedScriptNodes().length>1;const selected=selectedScriptNodes();showContextMenu([{label:`${selected.length} selected`,icon:'selectall',disabled:!many},{label:'Cut',icon:'cut',shortcut:window.UIXKeyBinds?.shortcutFor('cut','script'),action:()=>cutScriptNodes()},{label:'Copy',icon:'copy',shortcut:window.UIXKeyBinds?.shortcutFor('copy','script'),action:()=>copyScriptNodes()},{label:'Paste',icon:'paste',shortcut:window.UIXKeyBinds?.shortcutFor('paste','script'),disabled:!state.script.clipboard,action:()=>pasteScriptNodes()},{label:'Duplicate',icon:'duplicate',shortcut:window.UIXKeyBinds?.shortcutFor('duplicate','script'),action:()=>duplicateScriptNodes()},{label:'Snap',icon:'snap',shortcut:window.UIXKeyBinds?.shortcutFor('snap','script'),action:()=>snapScriptToNode(sn)},{label:'Disconnect',icon:'disconnect',action:()=>disconnectScriptNode(sn.id)},{label:'Delete',icon:'delete',shortcut:window.UIXKeyBinds?.shortcutFor('delete','script'),action:()=>requestDeleteScriptNodes(selectedScriptNodes().map(x=>x.id))},{label:'Select All',icon:'selectall',shortcut:window.UIXKeyBinds?.shortcutFor('selectAll','script'),action:()=>{const ids=scriptList().map(x=>x.id);if(JSON.stringify(state.script.selectedNodeIds||[])!==JSON.stringify(ids))pushHistory('Select All ScriptNodes');state.script.selectedNodeIds=ids;state.script.selectedNodeId=ids.at(-1)||null;state.script.selectionAnchorId=state.script.selectedNodeId;renderScriptCanvas();}},{label:'? Documentation',icon:'help',action:()=>openDocumentation(defForScriptDoc(sn))}],x,y);}
  function applyScriptPanelState(){
    const layout=$('#scriptModal .script-layout'),left=$('#scriptModal .script-left'),right=$('#scriptInspector');
    if(!layout||!left||!right)return;
    const lw=clamp(Number(state.script.panelWidths?.left)||260,120,420);
    const rw=clamp(Number(state.script.panelWidths?.right)||250,160,420);
    state.script.panelWidths={left:lw,right:rw};
    left.classList.toggle('script-panel-collapsed',!!state.script.leftCollapsed);
    right.classList.toggle('script-panel-collapsed',!!state.script.rightCollapsed);
    const lc=!!state.script.leftCollapsed,rc=!!state.script.rightCollapsed;
    layout.style.setProperty('--script-left-width',`${lc?34:lw}px`);
    layout.style.setProperty('--script-right-width',`${rc?34:rw}px`);
    const lb=$('[data-script-panel-collapse="left"]',left),rb=$('[data-script-panel-collapse="right"]',right);
    if(lb){UIXIcons.set(lb,lc?'next':'prev');lb.title=lc?'Expand':'Collapse';}
    if(rb){UIXIcons.set(rb,rc?'prev':'next');rb.title=rc?'Expand':'Collapse';}
  }
  function enableScriptPanelControls(){
    const modal=$('#scriptModal');if(!modal||modal.dataset.scriptPanelControls==='1')return;
    modal.dataset.scriptPanelControls='1';
    let active=null;
    modal.addEventListener('click',e=>{const b=e.target.closest('[data-script-panel-collapse]');if(!b)return;e.preventDefault();e.stopPropagation();if(b.dataset.scriptPanelCollapse==='left')state.script.leftCollapsed=!state.script.leftCollapsed;else state.script.rightCollapsed=!state.script.rightCollapsed;applyScriptPanelState();requestAnimationFrame(renderScriptConnections);});
    modal.addEventListener('pointerdown',e=>{const h=e.target.closest('[data-resize-script-panel]');if(!h)return;if(e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();e.stopPropagation();const side=h.dataset.resizeScriptPanel;active={side,startX:e.clientX,left:Number(state.script.panelWidths.left)||260,right:Number(state.script.panelWidths.right)||250,pointerId:e.pointerId};h.setPointerCapture?.(e.pointerId);document.documentElement.classList.add('resizing-panels');});
    const move=e=>{if(!active||e.pointerId!==active.pointerId)return;e.preventDefault();if(active.side==='left')state.script.panelWidths.left=clamp(active.left+e.clientX-active.startX,120,420);else state.script.panelWidths.right=clamp(active.right-(e.clientX-active.startX),160,420);applyScriptPanelState();renderScriptConnections();};
    const end=e=>{if(!active)return;if(e?.pointerId!=null&&e.pointerId!==active.pointerId)return;active=null;document.documentElement.classList.remove('resizing-panels');};
    document.addEventListener('pointermove',move,{passive:false});document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
  }

  function renderScriptInspector(){
    const host=$('#scriptInspector');
    if(!host)return;
    host.innerHTML='';
    const resize=document.createElement('div');
    resize.className='script-panel-resize script-panel-resize-right';
    resize.dataset.resizeScriptPanel='right';
    const header=document.createElement('div');
    header.className='script-panel-header';
    const heading=document.createElement('div');
    heading.className='script-panel-heading';
    const strong=document.createElement('strong');
    strong.textContent='Script Inspector';
    const sub=document.createElement('span');
    sub.textContent='ScriptNodes in this script';
    heading.append(strong,sub);
    const collapse=document.createElement('button');
    collapse.type='button';collapse.className='script-panel-collapse';collapse.dataset.scriptPanelCollapse='right';
    collapse.title=state.script.rightCollapsed?'Expand':'Collapse';UIXIcons.set(collapse,state.script.rightCollapsed?'prev':'next');
    header.append(heading,collapse);
    host.append(resize,header);
    host.classList.toggle('script-panel-collapsed',!!state.script.rightCollapsed);
    const list=document.createElement('div');
    list.className='script-inspector-list';
    const nodes=state.script.nodeId?(state.script.nodesByNode[state.script.nodeId]||[]):[];
    if(!nodes.length){
      const empty=document.createElement('div');
      empty.className='script-inspector-empty';
      empty.textContent='No ScriptNodes added yet.';
      list.append(empty);
    }
    const disconnectNode=id=>{
      const con=state.script.connectionsByNode[state.script.nodeId]||[];
      if(!con.some(c=>c.from===id||c.to===id))return;
      pushHistory();
      state.script.connectionsByNode[state.script.nodeId]=con.filter(c=>c.from!==id&&c.to!==id);
      renderScriptCanvas();
      status('ScriptNode disconnected');
    };
    const snapNode=sn=>{
      const canvas=$('#scriptCanvas');
      if(!canvas)return;
      snapScriptToNode(sn);
    };
    nodes.forEach(sn=>{
      const def=scriptNodes.find(x=>x.name===sn.defName);
      if(!def)return;
      const row=document.createElement('div');
      row.className=`script-inspector-row script-group-${String(def.group||'').toLowerCase().replace(/[^a-z0-9]+/g,'-')}${state.script.selectedNodeIds?.includes(sn.id)?' selected':''}${state.script.selectedNodeIds?.length>1&&state.script.selectedNodeIds.includes(sn.id)?' multi-selected':''}`;
      const name=document.createElement('button');
      name.type='button';
      name.className='script-inspector-name';
      name.textContent=def.name;
      name.title=def.name;
      name.addEventListener('click',e=>{selectScriptNode(sn,e);renderScriptCanvas();});
      const actions=document.createElement('div');
      actions.className='script-inspector-actions';
      const makeIcon=(title,key,fn,cls='icon-action')=>{
        const b=document.createElement('button'); b.type='button'; b.className=cls; b.title=title;
        const markup=window.UIXIcons?.get(key)||'';
        const holder=document.createElement('span'); holder.innerHTML=markup;
        const svg=holder.querySelector('svg');
        if(svg){svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');b.append(svg);}
        b.addEventListener('click',e=>{e.stopPropagation();fn();}); return b;
      };
      actions.append(
        makeIcon('Snap','snap',()=>snapNode(sn)),
        makeIcon('Disconnect','disconnect',()=>disconnectNode(sn.id)),
        makeIcon('Delete','delete',()=>removeScriptNode(sn.id))
      );
      row.append(name,actions);
      row.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();scriptContextMenu(sn,e.clientX,e.clientY);});
      setupLongPress(row,e=>{e.stopPropagation();scriptContextMenu(sn,e.clientX,e.clientY);});
      list.append(row);
    });
    host.append(list);
    applyScriptPanelState();
  }

  function renderScriptCanvas(){
    const host=$('#scriptCanvasWorld');if(!host)return;host.innerHTML='';
    const list=state.script.nodesByNode[state.script.nodeId]||[];
    list.forEach(sn=>{const def=scriptNodes.find(x=>x.name===sn.defName);if(def)host.append(renderScriptNodeCard(sn,def));});
    renderScriptInspector();
    applyScriptTransform();requestAnimationFrame(renderScriptConnections);
  }
  function snapScriptToNode(sn){const canvas=$('#scriptCanvas');if(!canvas||!sn)return;state.script.pan.x=-sn.x*state.script.zoom;state.script.pan.y=-sn.y*state.script.zoom;state.script.selectedNodeId=sn.id;if(!state.script.selectedNodeIds.includes(sn.id))state.script.selectedNodeIds=[sn.id];state.script.selectionAnchorId=sn.id;applyScriptTransform();renderScriptCanvas();status(`Snapped to ${sn.defName}`);}
  function applyScriptTransform(){
    const world=$('#scriptCanvasWorld');if(!world)return;
    world.style.transform=`translate(${state.script.pan.x}px,${state.script.pan.y}px) scale(${state.script.zoom})`;
    updateScriptGrid();
    const label=$('#scriptZoomLabel');if(label)label.textContent=`${Math.round(state.script.zoom*100)}%`;
    requestAnimationFrame(renderScriptConnections);
  }
  const expressionReplaceState={target:'',replaceWith:'',matches:[],selected:new Set(),currentIndex:0,caseSensitive:true,wholeWord:false,selectionStart:0,selectionEnd:0};
  function expressionReplaceEscapeRegExp(value){return String(value).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
  function expressionReplaceBuildMatches(){
    const input=$('#expressionInput'),targetEl=$('#replaceTarget');
    if(!input||!targetEl)return [];
    const target=String(targetEl.value||'');
    expressionReplaceState.target=target;
    expressionReplaceState.matches=[];
    expressionReplaceState.currentIndex=0;
    if(!target)return [];
    let flags='g'+(expressionReplaceState.caseSensitive?'':'i');
    let pattern=expressionReplaceState.wholeWord?`(?<![A-Za-z0-9_])${expressionReplaceEscapeRegExp(target)}(?![A-Za-z0-9_])`:expressionReplaceEscapeRegExp(target);
    try{
      const re=new RegExp(pattern,flags);
      let m;
      while((m=re.exec(input.value))){
        expressionReplaceState.matches.push({start:m.index,end:m.index+m[0].length,text:m[0]});
        if(m[0].length===0)re.lastIndex++;
      }
    }catch{expressionReplaceState.matches=[];}
    const valid=new Set(expressionReplaceState.matches.map((_,i)=>i));
    expressionReplaceState.selected=new Set([...expressionReplaceState.selected].filter(i=>valid.has(i)));
    return expressionReplaceState.matches;
  }
  function expressionReplaceSelectOccurrence(index,focusInput=true){
    const input=$('#expressionInput');
    const match=expressionReplaceState.matches[index];
    if(!input||!match)return;
    expressionReplaceState.currentIndex=index;
    if(focusInput){
      input.focus();
      input.setSelectionRange(match.start,match.end);
    }
    renderExpressionReplaceMatches();
  }
  function expressionReplaceToggle(index,checked){
    if(checked)expressionReplaceState.selected.add(index);else expressionReplaceState.selected.delete(index);
    renderExpressionReplaceMatches();
  }
  function expressionReplaceSelectAll(){
    expressionReplaceBuildMatches();
    expressionReplaceState.selected=new Set(expressionReplaceState.matches.map((_,i)=>i));
    renderExpressionReplaceMatches();
  }
  function expressionReplaceClearSelection(){expressionReplaceState.selected.clear();renderExpressionReplaceMatches();}
  function expressionReplaceMove(delta){
    const total=expressionReplaceState.matches.length;if(!total)return;
    let next=(expressionReplaceState.currentIndex+delta)%total;if(next<0)next+=total;
    expressionReplaceSelectOccurrence(next,true);
  }
  function expressionReplaceRefreshFromInputSelection(){
    const input=$('#expressionInput'),target=$('#replaceTarget');
    if(!input||!target)return;
    const start=input.selectionStart??0,end=input.selectionEnd??start;
    if(end>start){target.value=input.value.slice(start,end);expressionReplaceState.selectionStart=start;expressionReplaceState.selectionEnd=end;}
    expressionReplaceBuildMatches();
    if(expressionReplaceState.matches.length){
      let idx=expressionReplaceState.matches.findIndex(m=>m.start===start&&m.end===end);
      if(idx<0)idx=0;
      expressionReplaceState.currentIndex=idx;
    }
    renderExpressionReplaceMatches();
  }
  function expressionReplaceApply(indices){
    const input=$('#expressionInput');
    if(!input)return;
    const target=String($('#replaceTarget')?.value||'');
    const replacement=String($('#replaceWith')?.value||'');
    if(!target)return status('Target is required');
    expressionReplaceBuildMatches();
    const chosen=[...indices].filter(i=>Number.isInteger(i)&&i>=0&&i<expressionReplaceState.matches.length).sort((a,b)=>b-a);
    if(!chosen.length)return status('Select at least one match');
    let value=input.value;
    chosen.forEach(i=>{const m=expressionReplaceState.matches[i];value=value.slice(0,m.start)+replacement+value.slice(m.end);});
    const edit=state.script.editingInput;
    input.value=value;
    validateExpression();
    if(edit){
      pushHistory(`Replace expression text in ${edit.entry.name||'ScriptNode input'}`);
      const next=String(value||'').trim();
      if(next)edit.sn.expressions[edit.path]=next; else delete edit.sn.expressions[edit.path];
    }
    expressionReplaceState.selected.clear();
    expressionReplaceBuildMatches();
    const nextCurrent=Math.min(expressionReplaceState.currentIndex,Math.max(0,expressionReplaceState.matches.length-1));
    expressionReplaceState.currentIndex=nextCurrent;
    renderExpressionReplaceMatches();
    input.focus();
    if(expressionReplaceState.matches[nextCurrent]){
      const m=expressionReplaceState.matches[nextCurrent];input.setSelectionRange(m.start,m.end);
    }
    renderScriptCanvas();
    status(`Replaced ${chosen.length} occurrence${chosen.length===1?'':'s'}`);
  }
  function renderExpressionReplaceMatches(){
    const host=$('#replaceMatches'),count=$('#replaceCount'),replaceSelected=$('#replaceSelectedButton'),replaceAll=$('#replaceAllButton');
    if(!host)return;
    expressionReplaceBuildMatches();
    const matches=expressionReplaceState.matches;
    if(count)count.textContent=`${matches.length} match${matches.length===1?'':'es'} · ${expressionReplaceState.selected.size} selected`;
    if(replaceSelected)replaceSelected.disabled=expressionReplaceState.selected.size===0;
    if(replaceAll)replaceAll.disabled=matches.length===0;
    host.innerHTML='';
    if(!matches.length){host.append(Object.assign(document.createElement('div'),{className:'replace-empty',textContent:expressionReplaceState.target?'No matches':'Select text or enter a target to find matches.'}));return;}
    const input=$('#expressionInput');const source=input?.value||'';
    matches.forEach((m,i)=>{
      const row=document.createElement('div');row.className='replace-match-row';if(i===expressionReplaceState.currentIndex)row.classList.add('current');
      const check=document.createElement('input');check.type='checkbox';check.checked=expressionReplaceState.selected.has(i);check.addEventListener('change',e=>{e.stopPropagation();expressionReplaceToggle(i,check.checked);});
      const button=document.createElement('button');button.type='button';button.className='replace-match-main';
      const from=Math.max(0,m.start-26),to=Math.min(source.length,m.end+26),prefix=source.slice(from,m.start),hit=source.slice(m.start,m.end),suffix=source.slice(m.end,to);
      button.innerHTML=`<span class="replace-match-location">${i+1} · ${m.start}–${m.end}</span><span class="replace-match-preview">${esc(prefix)}<mark>${esc(hit)}</mark>${esc(suffix)}</span>`;
      button.addEventListener('click',e=>{e.stopPropagation();expressionReplaceSelectOccurrence(i,true);});
      row.append(check,button);host.append(row);
    });
  }
  function openExpressionReplace(){
    const input=$('#expressionInput');if(!input)return;
    expressionReplaceState.target='';expressionReplaceState.replaceWith='';expressionReplaceState.matches=[];expressionReplaceState.selected.clear();expressionReplaceState.currentIndex=0;
    const target=$('#replaceTarget'),withInput=$('#replaceWith');
    if(target)target.value='';if(withInput)withInput.value='';
    const start=input.selectionStart??0,end=input.selectionEnd??start;
    if(end>start&&target)target.value=input.value.slice(start,end);
    if($('#replaceCaseSensitive'))$('#replaceCaseSensitive').checked=expressionReplaceState.caseSensitive;
    if($('#replaceWholeWord'))$('#replaceWholeWord').checked=expressionReplaceState.wholeWord;
    expressionReplaceBuildMatches();
    if(expressionReplaceState.matches.length){
      let idx=expressionReplaceState.matches.findIndex(m=>m.start===start&&m.end===end);if(idx<0)idx=0;expressionReplaceState.currentIndex=idx;
    }
    renderExpressionReplaceMatches();showModal($('#expressionReplaceModal'));setTimeout(()=>target?.focus(),0);
  }
  function closeExpressionReplace(){closeModal($('#expressionReplaceModal'));}
  function openExpressionEditor(sn,path,entry){
    const hadExpression=Object.prototype.hasOwnProperty.call(sn.expressions,path);
    state.script.editingInput={sn,path,entry,hadExpression,originalExpression:hadExpression?String(sn.expressions[path]??''):null};
    $('#expressionTitle').textContent=entry.name||'Input';
    let value=hadExpression?String(sn.expressions[path]??''):String(entry.value??'');
    // Preserve existing expressions exactly; only apply the string-literal fallback to plain values.
    if(!hadExpression&&String(entry?.type||'').toLowerCase()==='str'&&value.trim()){
      try{inferExpressionValue(value,entry?.value);}
      catch{if(!(value.startsWith('`')&&value.endsWith('`')))value='`'+value.replace(/`/g,'\\`')+'`';}
    }
    $('#expressionInput').value=value;
    renderExpressionLibrary();
    validateExpression();
    showModal($('#expressionModal'));
    setTimeout(()=>$('#expressionInput')?.focus(),0);
  }
  function maskExpressionLiterals(source){
    const out=String(source??'').split('');let i=0;
    while(i<out.length){
      const c=out[i],n=out[i+1];
      if(c==="'"||c==='"'||c==='`'){
        const quote=c;out[i]=' ';i++;
        while(i<out.length){const q=out[i];if(q==='\\'){out[i]=' ';if(i+1<out.length&&out[i+1]!=='\n')out[i+1]=' ';i+=2;continue;}if(q===quote){out[i]=' ';i++;break;}if(q!=='\n'&&q!=='\r')out[i]=' ';i++;}
        continue;
      }
      if(c==='/'&&n==='/'){out[i]=out[i+1]=' ';i+=2;while(i<out.length&&out[i]!=='\n'){out[i]=' ';i++;}continue;}
      if(c==='/'&&n==='*'){out[i]=out[i+1]=' ';i+=2;while(i<out.length&&!(out[i]==='*'&&out[i+1]==='/')){if(out[i]!=='\n'&&out[i]!=='\r')out[i]=' ';i++;}if(i<out.length){out[i]=out[i+1]=' ';i+=2;}continue;}
      i++;
    }
    return out.join('');
  }
  function expressionBraceEnd(mask,open){let depth=0;for(let i=open;i<mask.length;i++){if(mask[i]==='{')depth++;else if(mask[i]==='}'&&--depth===0)return i;}return -1;}
  function expressionIIFEBlockRanges(source){
    const mask=maskExpressionLiterals(source),ranges=[],seen=new Set();
    const add=(open)=>{const end=expressionBraceEnd(mask,open);if(end<0||seen.has(open))return;const tail=mask.slice(end+1);if(!/^\s*\)\s*\(/.test(tail))return;seen.add(open);ranges.push({start:open,end});};
    const arrow=/=>\s*\{/g;let m;while((m=arrow.exec(mask))){const open=mask.indexOf('{',m.index+m[0].length-1);if(open>=0)add(open);}
    const fn=/\bfunction\b/g;while((m=fn.exec(mask))){let i=m.index+m[0].length;while(/\s/.test(mask[i]||''))i++;if(mask[i]==='*'){i++;while(/\s/.test(mask[i]||''))i++;}if(/[$\w]/.test(mask[i]||'')){while(/[$\w]/.test(mask[i]||''))i++;while(/\s/.test(mask[i]||''))i++;}if(mask[i]!=='(')continue;let d=0,j=i;for(;j<mask.length;j++){if(mask[j]==='(')d++;else if(mask[j]===')'&&--d===0)break;}if(j<0||j>=mask.length)continue;j++;while(/\s/.test(mask[j]||''))j++;if(mask[j]==='{')add(j);}
    ranges.sort((a,b)=>a.start-b.start||b.end-a.end);return ranges;
  }
  function tokenizeIIFEBody(source){
    const s=String(source??''),out=[];let i=0;
    while(i<s.length){const c=s[i],n=s[i+1];if(/\s/.test(c)){i++;continue;}
      if(c==='/'&&n==='/'){i+=2;while(i<s.length&&s[i]!=='\n')i++;continue;}
      if(c==='/'&&n==='*'){i+=2;while(i<s.length&&!(s[i]==='*'&&s[i+1]==='/'))i++;i=Math.min(s.length,i+2);continue;}
      if(c==="'"||c==='"'||c==='`'){const start=i,q=c;i++;while(i<s.length){if(s[i]==='\\'){i+=2;continue;}if(s[i]===q){i++;break;}i++;}out.push({v:'LITERAL',start,end:i});continue;}
      if(/[A-Za-z_$]/.test(c)){const start=i++;while(i<s.length&&/[\w$]/.test(s[i]))i++;out.push({v:s.slice(start,i),start,end:i});continue;}
      if(/[0-9]/.test(c)){const start=i++;while(i<s.length&&/[\w.]/.test(s[i]))i++;out.push({v:'NUMBER',start,end:i});continue;}
      const op=['===','!==','=>','==','!=','<=','>=','&&','||','??','?.','++','--','**','+=','-=','*=','/='].find(x=>s.startsWith(x,i));if(op){out.push({v:op,start:i,end:i+op.length});i+=op.length;continue;}
      out.push({v:c,start:i,end:i+1});i++;
    }
    return out;
  }
  function checkIIFEHasValueReturn(body){
    const t=tokenizeIIFEBody(body);
    const matching=(open,left,right)=>{let d=0;for(let i=open;i<t.length;i++){if(t[i].v===left)d++;else if(t[i].v===right){d--;if(d===0)return i;}}return -1;};
    const continuation=new Set(['.','?.','(','[',',','?',':','+','-','*','/','%','&&','||','??','===','==','!==','!=','<','>','<=','>=','**','&','|','^','in','of','instanceof']);
    const hasLineBreak=(a,b)=>a>=0&&b>=0&&/\r?\n/.test(body.slice(a,b));
    const skipStatement=(i)=>{
      let p=0,b=0,c=0;
      for(let j=i;j<t.length;j++){
        const v=t[j].v;
        if(j>i&&p===0&&b===0&&c===0&&hasLineBreak(t[j-1].end,t[j].start)&&!continuation.has(v)&&!continuation.has(t[j-1].v))return j;
        if(v==='(')p++;else if(v===')'){if(p===0)return j;p--;}else if(v==='[')b++;else if(v===']')b=Math.max(0,b-1);else if(v==='{')c++;else if(v==='}'){if(c===0&&p===0&&b===0)return j;c=Math.max(0,c-1);}else if(v===';'&&p===0&&b===0&&c===0)return j+1;
      }
      return t.length;
    };
    const parseSequence=(begin,stopAtBrace=false)=>{
      let i=begin,guaranteesReturn=false;
      while(i<t.length&&!(stopAtBrace&&t[i].v==='}')){
        const statement=parse(i);
        if(statement.next<=i)break;
        if(!guaranteesReturn&&statement.guaranteesReturn)guaranteesReturn=true;
        i=statement.next;
      }
      return {next:i,guaranteesReturn};
    };
    const parse=(i)=>{
      if(i>=t.length)return {next:i,guaranteesReturn:false};
      if(t[i].v===';')return {next:i+1,guaranteesReturn:false};
      if(t[i].v==='{'){
        const inner=parseSequence(i+1,true),close=inner.next<t.length&&t[inner.next].v==='}'?inner.next+1:inner.next;
        return {next:close,guaranteesReturn:inner.guaranteesReturn};
      }
      if(t[i].v==='return'){
        const next=t[i+1];
        if(!next||next.v===';'||next.v==='}'||hasLineBreak(t[i].end,next.start))throw new SyntaxError('IIFE lambda must return a value on every return path');
        return {next:skipStatement(i+1),guaranteesReturn:true};
      }
      if(t[i].v==='if'){
        let open=i+1;while(open<t.length&&t[open].v!=='('&&t[open].v!==';'&&t[open].v!=='{')open++;
        const close=matching(open,'(',')');if(open>=t.length||close<0)return {next:skipStatement(i),guaranteesReturn:false};
        const yes=parse(close+1);let k=yes.next,no=null;
        if(t[k]?.v==='else')no=parse(k+1);
        return {next:no?no.next:k,guaranteesReturn:!!(no&&yes.guaranteesReturn&&no.guaranteesReturn)};
      }
      if(t[i].v==='else')return parse(i+1);
      // Loops, switch, try/catch and throwing paths do not prove a value return.
      return {next:skipStatement(i),guaranteesReturn:false};
    };
    if(!parseSequence(0,false).guaranteesReturn)throw new SyntaxError('IIFE lambda must return a value on every control-flow path');
  }
  function validateIIFEExpressionSource(source){
    const text=String(source??''),ranges=expressionIIFEBlockRanges(text);
    for(const range of ranges)checkIIFEHasValueReturn(text.slice(range.start+1,range.end));
    const masked=maskExpressionLiterals(text).split('');
    for(const range of ranges)for(let i=range.start+1;i<range.end;i++)if(masked[i]!=='\n'&&masked[i]!=='\r')masked[i]=' ';
    if(/(^|[^.\w$])let\b/.test(masked.join('')))throw new SyntaxError('let is reserved outside an immediately invoked lambda (IIFE); declare it inside (() => { ... })()');
    return true;
  }
  function expressionUsesAsync(source){
    const mask=maskExpressionLiterals(source);
    return /\basync\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/.test(mask)||/\basync\s+function(?:\s+[$A-Za-z_][$\w]*)?\s*\(/.test(mask);
  }
  function inferExpressionValue(source,currentValue=0){validateIIFEExpressionSource(source);const preview=expressionContext(currentValue),executable=runtimeRewriteOntickBreakStatements(source);return Function('ctx','Math','scriptHere','"use strict";return ('+executable+');')(preview,Math,preview.scriptHere);}
  function expressionVariableScope(scopeKey){return scopeKey==='local'?'Local':scopeKey==='global'?'Global':scopeKey==='server'?'Server':scopeKey==='sceneVariables'?'Scene':'';}
  function sceneForScriptOwnerNode(ownerNodeId){
    const wanted=String(ownerNodeId??'');if(!wanted)return currentScene();
    for(const scene of state.scenes||[]){
      const stack=Array.isArray(scene?.nodes)?scene.nodes.slice():[];
      while(stack.length){const node=stack.pop();if(!node||typeof node!=='object')continue;if(String(node.id??'')===wanted)return scene;if(node.type==='folder'&&Array.isArray(node.children))stack.push(...node.children);}
    }
    return currentScene();
  }
  function expressionVariableList(scope,ownerNodeId=state.script.nodeId){
    if(scope==='Local')return (state.localVarsByNode[ownerNodeId] ||= []);
    if(scope==='Scene')return sceneVariableList(sceneForScriptOwnerNode(ownerNodeId));
    if(scope==='Server')return state.serverVariables ||= [];
    return state.globalVariables ||= [];
  }
  function expressionVariableReferences(source){
    const refs=[],seen=new Set(),text=String(source??''),masked=maskExpressionLiterals(text);
    const add=(scopeKey,name)=>{const scope=expressionVariableScope(scopeKey);if(!scope||!name)return;const key=scope+'\0'+name;if(seen.has(key))return;seen.add(key);refs.push({scope,scopeKey,name});};
    const dot=/\bctx\.(local|global|server|sceneVariables)\.([A-Za-z_$][\w$]*)/g;let m;
    while((m=dot.exec(masked)))add(m[1],m[2]);
    const bracket=/\bctx\.(local|global|server|sceneVariables)\s*\[\s*(['"])([A-Za-z_$][\w$]*)\2\s*\]/g;
    while((m=bracket.exec(text))){const prefix=`ctx.${m[1]}`;if(masked.slice(m.index,m.index+prefix.length)===prefix)add(m[1],m[3]);}
    return refs;
  }
  function expressionVariableMissingReferences(source,ownerNodeId=state.script.nodeId){
    return expressionVariableReferences(source).filter(ref=>!expressionVariableList(ref.scope,ownerNodeId).some(v=>String(v?.name)===ref.name));
  }
  function expressionVariableWarnings(source,ownerNodeId=state.script.nodeId){
    return expressionVariableMissingReferences(source,ownerNodeId).map(ref=>{
      if(!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(ref.name))return `WARNING: ${ref.scope} variable "${ref.name}" does not exist and cannot be auto-created because variable names must start with a letter, underscore, or dollar sign and contain only letters, numbers, underscores, or dollar signs.`;
      return `WARNING: ${ref.scope} variable "${ref.name}" does not exist yet. It will be created when you save this expression.`;
    });
  }
  function expressionVariableDefault(entry,source,ref){
    const resultType=String(entry?.type||'str').toLowerCase(),text=String(source??'');
    let token=ref?`ctx.${ref.scopeKey}.${ref.name}`:'',pos=token?text.indexOf(token):-1;
    if(pos<0&&ref){
      const escaped=ref.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      const bracket=new RegExp(`ctx\\.${ref.scopeKey}\\s*\\[\\s*(['\"])${escaped}\\1\\s*\\]`).exec(text);
      if(bracket){token=bracket[0];pos=bracket.index;}
    }
    const before=pos>=0?text.slice(Math.max(0,pos-32),pos):'';
    const after=pos>=0?text.slice(pos+token.length,pos+token.length+32):'';
    const context=before+' '+after;
    let type=resultType==='int'||resultType==='number'?'Int':resultType==='bool'?'Bool':resultType==='list'?'List':'String';
    let value=type==='Int'?0:type==='Bool'?false:type==='List'?[]:resultType==='col'?'#FFFFFFFF':'';
    if(/\.(?:length|map|filter|reduce|find|findIndex|some|every|includes|join|push|pop|shift|unshift)\b/.test(after)){type='List';value=[];}
    else if(/\.(?:toLowerCase|toUpperCase|trim|substring|slice|replace|startsWith|endsWith)\s*\(/.test(after)){type='String';value='';}
    else if(/^\s*(?:\*\*|[+\-*/%]|>=|<=|>|<)\s*(?:-?\d|ctx\.|\()/.test(after)||/(?:\*\*|[+\-*/%]|>=|<=|>|<)\s*$/.test(before)){type='Int';value=0;}
    else if(/^\s*(?:===|!==|==|!=)/.test(after)||/(?:===|!==|==|!=)\s*$/.test(before)){
      if(/\b(?:true|false)\b/.test(context)){type='Bool';value=false;}
      else if(/\b\d+(?:\.\d+)?\b/.test(context)){type='Int';value=0;}
      else {type='String';value='';}
    }
    else if(/(?:&&|\|\|)\s*$/.test(before)||/^\s*(?:&&|\|\|)/.test(after)||/!\s*$/.test(before)){type='Bool';value=false;}
    return {type,value};
  }
  function createMissingExpressionVariables(source,entry,ownerNodeId=state.script.nodeId){
    const created=[],warnings=[];
    for(const ref of expressionVariableMissingReferences(source,ownerNodeId)){
      const list=expressionVariableList(ref.scope,ownerNodeId);
      if(list.some(v=>String(v?.name)===ref.name))continue;
      if(!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(ref.name)){warnings.push(`Could not create ${ref.scope} variable "${ref.name}": variable names must start with a letter, underscore, or dollar sign and contain only letters, numbers, underscores, or dollar signs.`);continue;}
      const caseConflict=list.find(v=>String(v?.name||'').toLowerCase()===ref.name.toLowerCase());
      if(caseConflict){warnings.push(`Could not create ${ref.scope} variable "${ref.name}": "${caseConflict.name}" already exists with different capitalization.`);continue;}
      const defaults=expressionVariableDefault(entry,source,ref);
      list.push(makeVariable(ref.name,defaults.type,clone(defaults.value),ref.scope,true));
      created.push({scope:ref.scope,name:ref.name});
    }
    return {created,warnings};
  }
  function reconcileStoredScriptExpressionVariables(sceneId=null){
    const created=[];
    for(const [ownerNodeId,scripts] of Object.entries(state.script?.nodesByNode||{})){
      if(sceneId){const ownerScene=sceneForScriptOwnerNode(ownerNodeId);if(String(ownerScene?.id||'')!==String(sceneId))continue;}
      for(const sn of Array.isArray(scripts)?scripts:[]){
        if(!sn?.expressions||typeof sn.expressions!=='object')continue;
        const inputs=flattenEditor(sn.values||[]);
        for(const [path,source] of Object.entries(sn.expressions)){
          if(typeof source!=='string'||!source.trim())continue;
          const item=inputs.find(x=>x.path===path),entry=item?.entry||{type:'str',name:'Input'};
          const result=createMissingExpressionVariables(source,entry,ownerNodeId);
          created.push(...result.created.map(v=>({...v,ownerNodeId,scriptNodeId:sn.id})));
        }
      }
    }
    if(created.length)resetAutoSaveTimer();
    return created;
  }
  function expressionTypeError(entry,value){
    const type=String(entry?.type||'str').toLowerCase();
    if(value&&typeof value.then==='function')return null;
    if(type==='str') return null;
    if(value===null)return null;
    if(type==='int'||type==='number') return typeof value==='number'&&Number.isFinite(value)?null:'Expected a numeric expression (the evaluated result must be a number).';
    if(type==='bool') return typeof value==='boolean'?null:'Expected a bool expression (the evaluated result must be true or false).';
    if(type==='col'){if(typeof value!=='string')return 'Expected a color string.';try{parseColor(value);return null;}catch{return 'Expected a valid RGBA/hex color string.';}}
    if(type==='selector'){if(typeof value!=='string')return 'Expected a selector value (string).';const options=evaluateSelector(entry.value);if(options.length&&!options.includes(value))return 'Value is not one of the selector options.';return null;}
    if(type==='list')return Array.isArray(value)?null:'Expected a List expression (the evaluated result must be an array).';
    return null;
  }
  function coerceExpressionValue(entry,value){const type=String(entry?.type||'str').toLowerCase();if(type==='str')return String(value??'');if(type==='int'||type==='number')return Number(value);if(type==='bool')return !!value;if(type==='col')return String(value);if(type==='selector')return String(value);if(type==='list')return Array.isArray(value)?value:parseListValue(value);return value;}
  function validateExpression(){
    const input=$('#expressionInput'),error=$('#expressionError'),save=$('#expressionModal [data-action="apply-expression"]');
    if(!input||!error)return true;
    const source=input.value.trim(),edit=state.script.editingInput;
    const warnings=source?expressionVariableWarnings(source,edit?.sn?.ownerNodeId||state.script.nodeId):[];
    let fatalMessage='',typeMessage='',literalFallback=false,hasMissing=warnings.length>0;
    if(source){
      try{
        validateIIFEExpressionSource(source);
        const executable=runtimeRewriteOntickBreakStatements(source);
        new Function('ctx','Math','scriptHere','"use strict";return ('+executable+');');
        const value=inferExpressionValue(source,edit?.entry?.value);
        if(edit&&!hasMissing){typeMessage=expressionTypeError(edit.entry,value)||'';}
      }catch(err){
        const isExistingExpression=!!edit?.hadExpression;
        const isString=String(edit?.entry?.type||'').toLowerCase()==='str';
        if(isString&&!isExistingExpression){literalFallback=true;}
        else fatalMessage=String(err?.message||'Syntax Error');
      }
    }
    const messages=[...warnings];
    if(fatalMessage)messages.push(`ERROR: ${fatalMessage}`);
    else if(typeMessage)messages.push(`ERROR: ${typeMessage}`);
    else if(literalFallback)messages.push('The value will be treated as a string literal.');
    else if(!messages.length)messages.push('No error.');
    const valid=!fatalMessage&&!typeMessage;
    error.textContent=messages.join('\n');error.classList.toggle('valid',valid&&!warnings.length);error.classList.toggle('has-warnings',!!warnings.length);
    // Validation is diagnostic only: users may save an expression before it is valid.
    if(save)save.disabled=false;
    return valid;
  }
  function applyExpression(){
    // Keep the validation result for feedback, but never use it to block saving.
    const expressionValid=validateExpression();
    const edit=state.script.editingInput;if(!edit)return;
    const value=$('#expressionInput').value.trim(),hasStoredExpression=Object.prototype.hasOwnProperty.call(edit.sn.expressions,edit.path);
    const oldExpression=hasStoredExpression?String(edit.sn.expressions[edit.path]??''):'';
    const missingBefore=value?expressionVariableMissingReferences(value,state.script.nodeId):[];
    const expressionChanged=value?(hasStoredExpression?value!==oldExpression:value!==String(edit.entry.value??'')):hasStoredExpression;
    if(expressionChanged||missingBefore.length){
      pushHistory(`Edit ${edit.entry.name||'ScriptNode input'}`);
      const result=value?createMissingExpressionVariables(value,edit.entry,state.script.nodeId):{created:[],warnings:[]};
      if(value){if(expressionChanged||!hasStoredExpression)edit.sn.expressions[edit.path]=value;}
      else delete edit.sn.expressions[edit.path];
      if(result.created.length){
        const summary=result.created.map(v=>`${v.scope}.${v.name}`).join(', ');
        status(`Created missing variables: ${summary}`);
      }
      if(result.warnings.length)status(result.warnings.join('\n'));
      resetAutoSaveTimer();
      if(state.script.nodeId){renderLocalVariables();renderScriptScopeVariables();}
    }
    state.script.editingInput=null;closeModal($('#expressionModal'));renderScriptCanvas();
    if(!expressionValid)status('Expression saved with errors. Review the expression diagnostics before running the project.');
  }
  function clearExpression(){
    const edit=state.script.editingInput;if(edit&&Object.prototype.hasOwnProperty.call(edit.sn.expressions,edit.path)){pushHistory(`Clear ${edit.entry.name||'ScriptNode input'}`);delete edit.sn.expressions[edit.path];}
    if(edit)$('#expressionInput').value=String(edit.entry.value??'');
    validateExpression();renderScriptCanvas();
  }

  function renderExpressionLibraryInto(host){
    if(!host) return; host.innerHTML='';
    const groups=expressionGroups();
    Object.entries(groups).forEach(([name,items])=>{
      if(!Object.prototype.hasOwnProperty.call(state.ui.expressionGroupCollapsed,name)) state.ui.expressionGroupCollapsed[name]=true;
      const sec=document.createElement('section'); sec.className='helper-group';
      const h=document.createElement('button'); h.className='library-group-header';
      const body=document.createElement('div'); body.className='helper-body';
      const collapsed=!!state.ui.expressionGroupCollapsed[name];
      body.classList.toggle('hidden',collapsed);
      h.innerHTML=`<span>${UIXIcons.get(collapsed?'add':'minus','ui-svg')}</span>${name}`;
      if(!items.length) body.append(Object.assign(document.createElement('div'),{className:'library-empty',textContent:'No items'}));
      items.forEach(item=>{const b=document.createElement('button');b.className='helper-item';b.textContent=item.label;b.title=item.title||`Insert ${item.label}`;b.onclick=e=>{e.stopPropagation();insertExpression(item.value);};body.append(b);});
      h.onclick=e=>{e.stopPropagation();state.ui.expressionGroupCollapsed[name]=!state.ui.expressionGroupCollapsed[name];body.classList.toggle('hidden',state.ui.expressionGroupCollapsed[name]);UIXIcons.set(h.firstElementChild,state.ui.expressionGroupCollapsed[name]?'add':'minus');};
      sec.append(h,body); host.append(sec);
    });
  }
  function renderExpressionLibrary(){ renderExpressionLibraryInto($('#expressionSideLibrary')); }
  function renderExpressionSideLibrary(){ renderExpressionLibraryInto($('#expressionSideLibrary')); }
  function insertExpressionByLabel(label){const found=Object.values(expressionGroups()).flat().find(x=>x.label===label);if(found)insertExpression(found.value);}
  function insertExpression(value){const input=$('#expressionInput');const start=input.selectionStart??input.value.length;const end=input.selectionEnd??start;input.value=input.value.slice(0,start)+value+input.value.slice(end);input.focus();input.selectionStart=input.selectionEnd=start+value.length;validateExpression();}
  function evaluateSelector(fn){try{const ctx=expressionContext();const value=typeof fn==='function'?fn(ctx):Array.isArray(fn)?fn:[];return Array.isArray(value)?value.map(v=>String(v)):[];}catch{return [];}}
  function expressionCameraSnapshot(canvas,cam){
    if(state.runtime?.running){
      const map=runtimeCameraMapping(canvas||$('#runtimeCanvas'),cam||state.runtime.camera||state.camera);
      const live=cam||state.runtime.camera||state.camera;
      const fallback=cameraViewBaseSize(live);
      const w=Number.isFinite(Number(map.viewW))&&Number(map.viewW)>0?Number(map.viewW):(Number(fallback.w)>0?Number(fallback.w):1280);
      const h=Number.isFinite(Number(map.viewH))&&Number(map.viewH)>0?Number(map.viewH):(Number(fallback.h)>0?Number(fallback.h):720);
      return {x:Number(live?.x)||0,y:Number(live?.y)||0,ratio:{x:w/Math.max(1,Number(map.baseW)||1280),y:h/Math.max(1,Number(map.baseH)||720)},scale:Number(live?.scale)||1,speed:Number(live?.speed)||0,h,w,col:String(live?.bgColor||'#202020'),angle:Number(live?.angle)||0};
    }
    const frame=cameraEditorFrame(),live=state.camera;
    const fallback=cameraViewBaseSize(live);
    const w=Number.isFinite(Number(frame.w))&&Number(frame.w)>0?Number(frame.w):(Number(fallback.w)>0?Number(fallback.w):1280);
    const h=Number.isFinite(Number(frame.h))&&Number(frame.h)>0?Number(frame.h):(Number(fallback.h)>0?Number(fallback.h):720);
    return {x:Number(frame.x)||0,y:Number(frame.y)||0,ratio:{x:w/1280,y:h/720},scale:Number(live?.scale)||1,speed:Number(live?.speed)||0,h,w,col:String(live?.bgColor||'#202020'),angle:Number(live?.transform?.angle?.[0])||0};
  }
  function expressionScreenView(canvas,cam){
    const rtv=state.runtime;let rect;
    if(rtv?.running&&canvas&&canvas===rtv.renderCanvas){
      if(rtv._svRectFrame===rtv.frameCounter&&rtv._svRect)rect=rtv._svRect;
      else{const r=canvas.getBoundingClientRect();rect={width:r.width,height:r.height};rtv._svRect=rect;rtv._svRectFrame=rtv.frameCounter;}
    }else rect=canvas?.getBoundingClientRect?.()||{};
    const width=Math.max(1,Number(rect.width)||Number(canvas?.width)||Number(window.visualViewport?.width)||Number(window.innerWidth)||1280);
    const height=Math.max(1,Number(rect.height)||Number(canvas?.height)||Number(window.visualViewport?.height)||Number(window.innerHeight)||720);
    const view=cameraVisibleViewForDisplay(cam,normalizeScreenType(state.game?.screenType),width,height);
    const base=cameraViewBaseSize(cam);
    const w=Number.isFinite(Number(view?.w))&&Number(view.w)>0?Number(view.w):(Number.isFinite(Number(base.w))&&Number(base.w)>0?Number(base.w):1280);
    const h=Number.isFinite(Number(view?.h))&&Number(view.h)>0?Number(view.h):(Number.isFinite(Number(base.h))&&Number(base.h)>0?Number(base.h):720);
    return {W:w,H:h,w,h,width:w,height:h};
  }
  function runtimeExpressionScreenSnapshot(canvas=null,cam=null){
    const liveCanvas=canvas||state.runtime?.renderCanvas||$('#runtimeCanvas');
    const liveCamera=cam||state.runtime?.camera||state.camera;
    return expressionScreenView(liveCanvas,liveCamera);
  }
  function expressionContext(currentValue=0){
    const node=selectedNode(),sceneVars=sceneVariableList(),body=runtimeBodyForNode(node);
    const keybinds=keybindOptions();
    const screenCanvas=state.runtime?.running?($('#runtimeCanvas')||state.runtime.renderCanvas):$('#workplaceCanvas');
    const screenCamera=state.runtime?.running?state.runtime.camera:state.camera;
    const screenView=expressionScreenView(screenCanvas,screenCamera);
    const expressionColorHelpers={
      rgb:(r,g,b)=>rgbaToHex([Number(r)/255,Number(g)/255,Number(b)/255,1]),
      rgba:(r,g,b,a)=>{const alpha=Number(a);return rgbaToHex([Number(r)/255,Number(g)/255,Number(b)/255,alpha>1?alpha/255:alpha]);}
    };
    const velocity={velocityX:Number(body?.vx)||0,velocityY:Number(body?.vy)||0,angularVelocity:Number(body?.omega||0)*180/Math.PI,x:Number(body?.vx)||0,y:Number(body?.vy)||0,vx:Number(body?.vx)||0,vy:Number(body?.vy)||0,omega:Number(body?.omega)||0,angularX:Number(body?.omega||0)*180/Math.PI};
    const inputState=state.runtime?.inputs||{};
    const eventNumericNames=['TouchX','TouchY','MouseX','MouseY','PointerX','PointerY','ScreenX','ScreenY','TouchUpX','TouchUpY','TouchDownX','TouchDownY','TouchMoveX','TouchMoveY','TouchPressedX','TouchPressedY','TouchDblClickX','TouchDblClickY','MouseUpX','MouseUpY','MouseDownX','MouseDownY','MouseMoveX','MouseMoveY','MousePressedX','MousePressedY','MouseDblClickX','MouseDblClickY','PointerUpX','PointerUpY','PointerDownX','PointerDownY','PointerMoveX','PointerMoveY','PointerPressedX','PointerPressedY','PointerDblClickX','PointerDblClickY','ScreenUpX','ScreenUpY','ScreenDownX','ScreenDownY','ScreenMoveX','ScreenMoveY','ScreenDblClickX','ScreenDblClickY','DblClickX','DblClickY','PointerId','ScreenPointerCount'];
    const eventBooleanNames=['Pressed','Unpressed','DblClick','MousePressed','MouseUnpressed','MouseDblClick','TouchPressed','TouchUnpressed','TouchDblClick','PointerPressed','PointerUnpressed','PointerDblClick','ScreenPressed','ScreenUnpressed','ScreenDblClick'];
    const eventInputContext=Object.create(null);
    for(const name of eventNumericNames){const value=Number(inputState[name]);eventInputContext[name]=Number.isFinite(value)?value:0;}
    for(const name of eventBooleanNames){const value=inputState[name];eventInputContext[name]=value===undefined?name.endsWith('Unpressed'):!!value;}
    eventInputContext.PointerType=String(inputState.PointerType||'mouse');
    const context={
      local:Object.fromEntries((state.localVarsByNode[state.script.nodeId]||[]).map(v=>[v.name,v.value])),
      global:Object.fromEntries(state.globalVariables.map(v=>[v.name,v.value])),
      server:Object.fromEntries(state.serverVariables.map(v=>[v.name,v.value])),
      serverClient:(window.UIXNetwork?.getClients?.()||[]),
      sceneVariables:Object.fromEntries(sceneVars.map(v=>[v.name,v.value])),
      screen:{W:screenView.W,H:screenView.H},
      camera:expressionCameraSnapshot(screenCanvas,screenCamera),
      variableNames:(state.globalVariables||[]).map(v=>v.name),
      variableDataTypes:VARIABLE_DATA_TYPES.slice(),
      serverVariableNames:(state.serverVariables||[]).map(v=>v.name),
      sceneVariableNames:sceneVars.map(v=>v.name),
      localVariableNames:(state.localVarsByNode[state.script.nodeId]||[]).map(v=>v.name),
      transform:node?component(node,'transform')||{}:{},
      input:(()=>{const c=node?component(node,'input'):null;return {get value(){return String(c?.txt??'');},get align(){return c?.align||'Center';},get justify(){return c?.justify||'Left';}};})(),
      get color_value(){const raw=String(component(node,'colorinput')?.color||'#FFFFFF');try{return rgbaToHex(parseColor(raw)).slice(0,7).toUpperCase();}catch{return raw; }},
      col:expressionColorHelpers,
      list:{pickRandom:arr=>{const values=Array.isArray(arr)?arr:[];return values.length?values[Math.floor(Math.random()*values.length)]:null;}},
      velocity,
      velocityX:velocity.velocityX,velocityY:velocity.velocityY,angularVelocity:velocity.angularVelocity,
      text:node?component(node,'text')||{}:{},
      scriptStart:0,
      scriptHere:null,
      ontick:{exec:(callback)=>{if(typeof callback!=='function')throw new TypeError('ctx.ontick.exec requires a lambda function');const value=callback(currentValue,context,Math);return value===RUNTIME_ONTICK_BREAK?currentValue:value;}},
      sceneData:currentScene(),sceneList:state.scenes,
      audioAssets:[...(state.assets.Audio||[]), ...(state.assets.MIDI||[])],midiAssets:state.assets.MIDI||[],spriteAssets:state.assets.Sprite||[],
      allNodes:allNodes().map(x=>x.node),
      allNodeNames:[...new Set(allNodes().filter(x=>x.node?.type==='node').map(x=>String(x.node.name||'').trim()).filter(Boolean))],
      jointNames:(node?component(node,'joints')?.joints||[]:[]).map(j=>String(j.name||'')).filter(Boolean),
      joints:{},
      tagNames:[...new Set(allNodes().filter(x=>x.node?.type==='node').flatMap(x=>component(x.node,'tag')?.tags||[]).map(tag=>String(tag||'').trim()).filter(Boolean))],
      folderOptions:allNodes().filter(x=>x.node?.type==='folder').map(x=>`${x.node.name} [${x.node.folderId}]`),
      animations:(component(node,'animationsprite')?.animations||[]),
      inputs:state.runtime?.inputs||{},keybinds,events:{key:Object.fromEntries(keybindOptions().map(k=>[k,false]))},mic:{decibel:-100,speech:'',active:false,speechActive:false},get isVisible(){return !!node&&component(node,'node')?.visible!==false;},node,
      TouchUpX:Number(state.runtime?.inputs?.TouchUpX)||0,TouchUpY:Number(state.runtime?.inputs?.TouchUpY)||0,
      TouchDownX:Number(state.runtime?.inputs?.TouchDownX)||0,TouchDownY:Number(state.runtime?.inputs?.TouchDownY)||0,
      TouchMoveX:Number(state.runtime?.inputs?.TouchMoveX)||0,TouchMoveY:Number(state.runtime?.inputs?.TouchMoveY)||0,
      MouseUpX:Number(state.runtime?.inputs?.MouseUpX)||0,MouseUpY:Number(state.runtime?.inputs?.MouseUpY)||0,
      MouseDownX:Number(state.runtime?.inputs?.MouseDownX)||0,MouseDownY:Number(state.runtime?.inputs?.MouseDownY)||0,
      MouseMoveX:Number(state.runtime?.inputs?.MouseMoveX)||0,MouseMoveY:Number(state.runtime?.inputs?.MouseMoveY)||0,
      ScreenUpX:Number(state.runtime?.inputs?.ScreenUpX)||0,ScreenUpY:Number(state.runtime?.inputs?.ScreenUpY)||0,
      ScreenDownX:Number(state.runtime?.inputs?.ScreenDownX)||0,ScreenDownY:Number(state.runtime?.inputs?.ScreenDownY)||0,
      ScreenMoveX:Number(state.runtime?.inputs?.ScreenMoveX)||0,ScreenMoveY:Number(state.runtime?.inputs?.ScreenMoveY)||0,
      joystick:Object.fromEntries((state.runtime?.joysticks||sceneJoysticks()).map(st=>[st.variable,{distance:Number(st.distance)||0,angle:Number(st.angle)||0,value_x:Number(st.value_x)||0,value_y:Number(st.value_y)||0}])),
      joysticksList: sceneJoysticks().map(j=>({variable:j.variable})),
      ...Object.fromEntries(sceneJoysticks().flatMap(j=>{const base=j.variable||'joystick';const r=(state.runtime?.joysticks||[]).find(x=>x.variable===base)||{};return [[`${base}_distance`,Number(r.distance)||0],[`${base}_angle`,Number(r.angle)||0],[`${base}_value_x`,Number(r.value_x)||0],[`${base}_value_y`,Number(r.value_y)||0]];})),
      ...eventInputContext
    };
    return context;
  }
  function expressionGroups(){
    const node=selectedNode();
    const customMath=[
      ['lerp','a, b, t'],['clamp','value, min, max'],['map','value, inMin, inMax, outMin, outMax'],
      ['moveTowards','current, target, maxDelta'],['smoothstep','edge0, edge1, x'],['wrap','value, min, max'],
      ['degToRad','degrees'],['radToDeg','radians'],['distance','a, b'],['pow','base, exponent'],
      ['min','a, b, ...values'],['max','a, b, ...values'],['abs','value'],['sign','value'],
      ['floor','value'],['ceil','value'],['round','value'],['trunc','value'],['sqrt','value'],['cbrt','value'],
      ['exp','value'],['log','value'],['log10','value'],['sin','radians'],['cos','radians'],['tan','radians'],
      ['asin','value'],['acos','value'],['atan','value'],['atan2','y, x'],['hypot','a, b, ...values'],
      ['randInt','min, max'],['random',''],['PI',null],['E',null]
    ].map(([name,args])=>({
      label:`Math.${name}${args===null?'':'('+args+')'}`,
      value:args===null?`Math.${name}`:`Math.${name}(${args||''})`,
      title:args===null?`Math.${name}`:`Parameters: ${args}`
    }));
    const list={
      'Local Vars':(state.localVarsByNode[state.script.nodeId]||[]).map(v=>({label:v.name,value:`ctx.local.${v.name}`,title:'Local variable scoped to this ScriptNode.'})),
      'Scene Vars':sceneVariableList().map(v=>({label:v.name,value:`ctx.sceneVariables.${v.name}`,title:'Variable scoped to the current scene.'})),
      'Global Vars':state.globalVariables.map(v=>({label:v.name,value:`ctx.global.${v.name}`,title:'Project-wide global variable.'})),
      'Server Vars':state.serverVariables.map(v=>({label:v.name,value:`ctx.server.${v.name}`,title:'Server/shared variable.'})),
      Camera:[
        {label:'ctx.camera.x',value:'ctx.camera.x',title:'Camera center X in world coordinates.'},
        {label:'ctx.camera.y',value:'ctx.camera.y',title:'Camera center Y in world coordinates.'},
        {label:'ctx.camera.ratio.x',value:'ctx.camera.ratio.x',title:'Visible width ratio relative to the camera reference frame.'},
        {label:'ctx.camera.ratio.y',value:'ctx.camera.ratio.y',title:'Visible height ratio relative to the camera reference frame.'},
        {label:'ctx.camera.scale',value:'ctx.camera.scale',title:'Current camera zoom scale.'},
        {label:'ctx.camera.speed',value:'ctx.camera.speed',title:'Camera follow/movement speed setting.'},
        {label:'ctx.camera.h',value:'ctx.camera.h',title:'Visible camera height in world coordinates.'},
        {label:'ctx.camera.w',value:'ctx.camera.w',title:'Visible camera width in world coordinates.'},
        {label:'ctx.camera.col',value:'ctx.camera.col',title:'Camera background color.'},
        {label:'ctx.camera.angle',value:'ctx.camera.angle',title:'Camera angle in degrees.'}
      ],
      Node:[{label:'Visible',value:'ctx.isVisible',title:'Whether the current Node is visible.'},{label:'Node',value:'ctx.node',title:'The current Node object.'},{label:'Name',value:'ctx.node.name',title:'Name of the current Node.'},{label:'ID',value:'ctx.node.id',title:'Unique ID of the current Node.'},{label:'Type',value:'ctx.node.type',title:'Type of the current Node.'}],
      Joints:[{label:'Joints',value:'ctx.joints',title:'This Node\'s joints by name. Each has angle (deg from start pose), speed (deg/s), load, enabled and broken, e.g. ctx.joints["Knee"].angle'}],
      Input:[{label:'Value',value:'ctx.input.value',title:'Current Input Component text value.'},{label:'Align',value:'ctx.input.align',title:'Vertical Input alignment: Top, Center, or Bottom.'},{label:'Justify',value:'ctx.input.justify',title:'Horizontal Input justification: Left, Center, or Right.'}],
      'Color Input':[{label:'Value',value:'ctx.color_value',title:'Current Color Input component color as a hex string.'}],
      Screen:[{label:'W',value:'ctx.screen.W',title:'Current visible screen/camera width in scene coordinates.'},{label:'H',value:'ctx.screen.H',title:'Current visible screen/camera height in scene coordinates.'}],
      Events:keybindOptions().map(k=>({label:k,value:/^\d$/.test(k)?`ctx.events.key[\"${k}\"]`:`ctx.events.key.${k}`})),
      Touch:['X','Y','UpX','UpY','DownX','DownY','MoveX','MoveY','PressedX','PressedY','DblClickX','DblClickY','Pressed','Unpressed','DblClick'].map(k=>({label:`Touch${k}`,value:`ctx.Touch${k}`})),
      Mouse:['X','Y','UpX','UpY','DownX','DownY','MoveX','MoveY','PressedX','PressedY','DblClickX','DblClickY','Pressed','Unpressed','DblClick'].map(k=>({label:`Mouse${k}`,value:`ctx.Mouse${k}`})),
      Pointer:['X','Y','UpX','UpY','DownX','DownY','MoveX','MoveY','PressedX','PressedY','DblClickX','DblClickY','Pressed','Unpressed','DblClick'].map(k=>({label:`Pointer${k}`,value:`ctx.Pointer${k}`})).concat([{label:'PointerType',value:'ctx.PointerType'},{label:'PointerId',value:'ctx.PointerId'}]),
      'Screen Input':['X','Y','UpX','UpY','DownX','DownY','MoveX','MoveY','DblClickX','DblClickY','Pressed','Unpressed','DblClick'].map(k=>({label:`Screen${k}`,value:`ctx.Screen${k}`})),
      Joystick:sceneJoysticks().flatMap(st=>{const base=st.variable||'joystick';return [{label:`${base}_distance`,value:`ctx.${base}_distance`},{label:`${base}_angle`,value:`ctx.${base}_angle`},{label:`${base}_value_x`,value:`ctx.${base}_value_x`},{label:`${base}_value_y`,value:`ctx.${base}_value_y`}];}),
      Mic:[{label:'decibel',value:'ctx.mic.decibel',title:'Current microphone level in decibels'},{label:'speech',value:'ctx.mic.speech',title:'Live speech-recognition text'},{label:'active',value:'ctx.mic.active',title:'Whether the microphone is active'},{label:'speechActive',value:'ctx.mic.speechActive',title:'Whether speech recognition is running'}],
      transforms:[{label:'Position X',value:'ctx.transform.position[0]'},{label:'Position Y',value:'ctx.transform.position[1]'},{label:'Scale X',value:'ctx.transform.scale[0]'},{label:'Scale Y',value:'ctx.transform.scale[1]'},{label:'Angle',value:'ctx.transform.angle[0]'}],
      Velocity:[{label:'VelocityX',value:'ctx.velocity.velocityX'},{label:'VelocityY',value:'ctx.velocity.velocityY'},{label:'AngularVelocity',value:'ctx.velocity.angularVelocity'}],
      Physics:[{label:'Body',value:'ctx.physics.body',title:'Physics body type: Static, Kinematic, or Dynamic.'},{label:'Mass',value:'ctx.physics.mass',title:'Physics body mass.'},{label:'Gravity',value:'ctx.physics.gravity',title:'Gravity acceleration applied to Dynamic bodies.'},{label:'Friction',value:'ctx.physics.friction',title:'Surface friction.'},{label:'Bounciness',value:'ctx.physics.bounciness',title:'Collision restitution from 0 to 1.'},{label:'Fixed Rotation',value:'ctx.physics.fixedRotation',title:'Whether the body is prevented from rotating.'},{label:'isCollider',value:'ctx.physics.isCollider',title:'Whether this Physics body participates in physical collision response.'}],
      List:[
        {label:'.some(item => condition)',value:'.some(item => item === 1)',title:'Append .some(...) to the list expression you already wrote.'},
        {label:'.every(item => condition)',value:'.every(item => item !== null)',title:'Append .every(...) to the list expression you already wrote.'},
        {label:'.find(item => condition)',value:'.find(item => item === 1)',title:'Append .find(...) to the list expression you already wrote.'},
        {label:'.findIndex(item => condition)',value:'.findIndex(item => item === 1)',title:'Append .findIndex(...) to the list expression you already wrote.'},
        {label:'.filter(item => condition)',value:'.filter(item => item > 0)',title:'Append .filter(...) to the list expression you already wrote.'},
        {label:'.map(item => value)',value:'.map(item => item * 2)',title:'Append .map(...) to the list expression you already wrote.'},
        {label:'.forEach(item => value)',value:'.forEach(item => item)',title:'Append .forEach(...) to the list expression you already wrote.'},
        {label:'.includes(value)',value:'.includes(1)',title:'Append .includes(...) to the list expression you already wrote.'},
        {label:'.indexOf(value)',value:'.indexOf(1)',title:'Append .indexOf(...) to the list expression you already wrote.'},
        {label:'.join(separator)',value:'.join(", ")',title:'Append .join(...) to the list expression you already wrote.'},
        {label:'.slice(start, end)',value:'.slice(0, 3)',title:'Append .slice(...) to the list expression you already wrote.'},
        {label:'.concat(otherList)',value:'.concat([4, 5])',title:'Append .concat(...) to the list expression you already wrote.'},
        {label:'.reduce((total, item) => total + item, 0)',value:'.reduce((total, item) => total + item, 0)',title:'Append .reduce(...) to the list expression you already wrote.'},
        {label:'.push(value)',value:'.push(1)',title:'Append .push(...) to the list expression you already wrote.'},
        {label:'.pop()',value:'.pop()',title:'Append .pop() to the list expression you already wrote.'},
        {label:'.shift()',value:'.shift()',title:'Append .shift() to the list expression you already wrote.'},
        {label:'.unshift(value)',value:'.unshift(1)',title:'Append .unshift(...) to the list expression you already wrote.'},
        {label:'ctx.list.pickRandom([])',value:'ctx.list.pickRandom([])',title:'Pick and return a random value from an array. Returns null for an empty array.'}
      ],
      Misc:[
        {label:'performance.now()',value:'performance.now()',title:'High-resolution elapsed time in milliseconds for timing code during the current page lifetime.'},
        {label:'Date.now()',value:'Date.now()',title:'Current Unix timestamp in milliseconds.'},
        {label:'Number(value)',value:'Number(value)',title:'Convert a value to a number.'},
        {label:'String(value)',value:'String(value)',title:'Convert a value to a string.'},
        {label:'Boolean(value)',value:'Boolean(value)',title:'Convert a value to a boolean.'},
        {label:'ctx.serverClient[x]',value:'ctx.serverClient[x]',title:'Client/peer IDs in the current room. x starts at 0.'},
        {label:'parseInt(value)',value:'parseInt(value)',title:'Parse an integer from text.'},
        {label:'parseFloat(value)',value:'parseFloat(value)',title:'Parse a floating-point number from text.'},
        {label:'isNaN(value)',value:'isNaN(value)',title:'Check whether a value is NaN after numeric coercion.'},
        {label:'ctx.col.rgb(r, g, b)',value:'ctx.col.rgb(r, g, b)',title:'Returns a #RRGGBB hex color. r, g, b are 0–255.'},
        {label:'ctx.col.rgba(r, g, b, a)',value:'ctx.col.rgba(r, g, b, a)',title:'Returns a #RRGGBBAA hex color. r, g, b are 0–255 and a is 0–1.'},
        {label:'ctx.scriptStart',value:'ctx.scriptStart',title:'performance.now() timestamp in milliseconds when the current ScriptNode started or was called.'},
        {label:'IIFE Lambda',value:'(()=>{ return "code here" })()',title:'A return-valued immediately invoked lambda. Use let inside the IIFE. Every control-flow path must return a value.'},
        {label:'Function IIFE',value:'(function(){ return "code here"; })()',title:'Function-expression form of a return-valued IIFE.'},
        {label:'ctx.ontick.exec(this => this - 1)',value:'ctx.ontick.exec(this => this - 1)',title:'The callback parameter receives the current applied value of this input. The whole expression, including surrounding operators, is re-evaluated every runtime tick. Use value or another parameter name if preferred.'}
      ],
      Operators:[
        {label:'&&',value:'&&',title:'Logical AND. Example: a && b'},
        {label:'||',value:'||',title:'Logical OR. Example: a || b'},
        {label:'<',value:'<',title:'Less than'},
        {label:'>',value:'>',title:'Greater than'},
        {label:'<=',value:'<=',title:'Less than or equal'},
        {label:'>=',value:'>=',title:'Greater than or equal'},
        {label:'==',value:'==',title:'Loose equality'},
        {label:'===',value:'===',title:'Strict equality'},
        {label:'+',value:'+',title:'Addition or string concatenation'},
        {label:'-',value:'-',title:'Subtraction'},
        {label:'*',value:'*',title:'Multiplication'},
        {label:'/',value:'/',title:'Division'},
        {label:'(condition) ? true : false',value:'(condition) ? true : false',title:'Ternary conditional expression'}
      ],
      Math:customMath,
      Vectors:[
        {label:'vec2(x, y)',value:'[x, y]',title:'Parameters: x, y'},
        {label:'length(v)',value:'Math.hypot(v[0], v[1])',title:'Parameter: v'},
        {label:'dot(a, b)',value:'a[0]*b[0]+a[1]*b[1]',title:'Parameters: a, b'},
        {label:'normalize(v)',value:'[v[0]/Math.max(1e-9,Math.hypot(v[0],v[1])),v[1]/Math.max(1e-9,Math.hypot(v[0],v[1]))]',title:'Parameter: v'}
      ]
    };
    if(node&&component(node,'text'))list.Text=[{label:'Text Value',value:'ctx.text.txt'},{label:'Font Size',value:'ctx.text.fontSize'},{label:'Font Family',value:'ctx.text.fontFamily'}];
    if(node&&component(node,'sprite'))list.Sprite=[{label:'Sprite Name',value:'ctx.sprite.name'},{label:'Sprite Source',value:'ctx.sprite.src'}];
    if(node&&component(node,'animationsprite'))list.Animation=[{label:'Animation Name',value:'ctx.animations'}];
    if(node&&component(node,'progressbar'))list['Progress Bar']=[{label:'Value',value:'ctx.progressBar.value'},{label:'Min',value:'ctx.progressBar.min'},{label:'Max',value:'ctx.progressBar.max'},{label:'Width',value:'ctx.progressBar.width'},{label:'Height',value:'ctx.progressBar.height'},{label:'Position X',value:'ctx.progressBar.position[0]'},{label:'Position Y',value:'ctx.progressBar.position[1]'}];
    return list;
  }
  function attachScriptDrag(card,sn){
    card.addEventListener('pointerdown',e=>{
      if(e.target.closest('button,.script-input,.script-input-port,.script-output-port'))return;
      if(e.button!==undefined&&e.button!==0)return;
      e.preventDefault();e.stopPropagation();
      const pointerId=e.pointerId,zoom=Math.max(.25,Number(state.script.zoom)||1);
      const start={x:e.clientX,y:e.clientY,sx:sn.x,sy:sn.y,historyPushed:false};
      card.dataset.scriptDragging='true';
      try{card.setPointerCapture?.(pointerId);}catch{}
      function move(ev){
        if(ev.pointerId!==pointerId)return;
        ev.preventDefault();ev.stopPropagation();
        if(!start.historyPushed&&Math.hypot(ev.clientX-start.x,ev.clientY-start.y)>2){beginHistoryTransaction('Move ScriptNode');start.historyPushed=true;}
        sn.x=start.sx+(ev.clientX-start.x)/zoom;sn.y=start.sy+(ev.clientY-start.y)/zoom;
        card.style.left=`${sn.x}px`;card.style.top=`${sn.y}px`;renderScriptConnections();
      }
      function end(ev){
        if(ev?.pointerId!==undefined&&ev.pointerId!==pointerId)return;
        if(start.historyPushed)endHistoryTransaction();
        delete card.dataset.scriptDragging;
        card.removeEventListener('pointermove',move);card.removeEventListener('pointerup',end);card.removeEventListener('pointercancel',end);card.removeEventListener('lostpointercapture',end);
        try{if(card.hasPointerCapture?.(pointerId))card.releasePointerCapture(pointerId);}catch{}
      }
      card.addEventListener('pointermove',move);card.addEventListener('pointerup',end);card.addEventListener('pointercancel',end);card.addEventListener('lostpointercapture',end);
    });
  }
  function attachOutputDrag(port){
    port.addEventListener('pointerdown',e=>{
      e.stopPropagation();e.preventDefault();
      const svg=$('#scriptConnections'),canvas=$('#scriptCanvas');
      const temp=document.createElementNS('http://www.w3.org/2000/svg','path');temp.setAttribute('class','temp-connection');svg.append(temp);
      function move(ev){const a=port.getBoundingClientRect(),cr=canvas.getBoundingClientRect();const x1=a.left+a.width/2-cr.left,y1=a.top+a.height/2-cr.top,x2=ev.clientX-cr.left,y2=ev.clientY-cr.top;temp.setAttribute('d',scriptWirePath(x1,y1,x2,y2));}
      function up(ev){
        const target=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.script-input-port');
        const outputNode=port.closest('.script-node-card')?.dataset.scriptNodeId, outputId=port.dataset.outputId;
        const list=state.script.connectionsByNode[state.script.nodeId] ||= [];
        pushHistory(); const before=JSON.stringify(list);
        // This output owns at most one connection. Releasing it on empty space disconnects it.
        for(let i=list.length-1;i>=0;i--) if(list[i].from===outputNode&&list[i].output===outputId) list.splice(i,1);
        if(target && outputNode){
          const nodeId=target.closest('.script-node-card')?.dataset.scriptNodeId;
          if(nodeId) list.push({from:outputNode,output:outputId,to:nodeId});
        }
        
        temp.remove();document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);renderScriptConnections();
      }
      move(e);document.addEventListener('pointermove',move);document.addEventListener('pointerup',up,{once:true});
    });
  }

  function scriptOutputColor(defName,outputId,descriptor=null){
    if(descriptor&&descriptor.col)return String(descriptor.col);
    const id=String(outputId||'').toLowerCase();
    if(id==='truth')return '#3c9cff';
    if(id==='falsy'||id==='false')return '#ff4d4d';
    if(id==='success')return '#4cd97b';
    if(id==='err'||id==='error')return '#ff9d45';
    if((defName==='Interval'||defName==='Timeout')&&id==='out')return '#d56cff';
    return '';
  }
  function scriptWirePath(x1,y1,x2,y2){
    const dx=x2-x1,dy=y2-y1;
    const dir=dx>=0?1:-1;
    const lead=Math.max(14,Math.min(28,Math.abs(dx)*0.12));
    const sx=x1+dir*lead;
    const ex=x2-dir*lead;
    const span=Math.max(24,Math.min(180,Math.abs(ex-sx)*0.5));
    if(Math.abs(dy)<2 && dir>0){
      return `M ${x1} ${y1} L ${sx} ${y1} L ${ex} ${y2} L ${x2} ${y2}`;
    }
    return `M ${x1} ${y1} L ${sx} ${y1} C ${sx+dir*span} ${y1}, ${ex-dir*span} ${y2}, ${ex} ${y2} L ${x2} ${y2}`;
  }
  function renderScriptConnections(){
    const svg=$('#scriptConnections');if(!svg)return;svg.innerHTML='';
    const canvasEl=$('#scriptCanvas');if(!canvasEl)return;
    canvasEl.querySelectorAll('.script-input-port').forEach(port=>port.style.setProperty('--script-port-color','#8a8a8a'));
    const canvas=canvasEl.getBoundingClientRect();
    (state.script.connectionsByNode[state.script.nodeId]||[]).forEach((c,index)=>{
      const fromCard=$(`[data-script-node-id="${c.from}"]`,canvasEl);
      const from=fromCard?.querySelector(`.script-output-port[data-output-id="${CSS.escape(String(c.output||''))}"]`);
      const toCard=$(`[data-script-node-id="${c.to}"]`,canvasEl);
      const to=toCard?.querySelector('.script-input-port');
      if(!from||!to)return;
      const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();
      const x1=a.left+a.width/2-canvas.left,y1=a.top+a.height/2-canvas.top;
      const x2=b.left+b.width/2-canvas.left,y2=b.top+b.height/2-canvas.top;
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d',scriptWirePath(x1,y1,x2,y2));
      path.setAttribute('class','script-connection');
      path.dataset.connectionIndex=index;
      const defName=fromCard?.querySelector('.script-node-title')?.textContent||'';
      const outDef=scriptNodeDefinition(defName)?.output?.find(o=>String(o?.id||'')===String(c.output||''));
      const color=scriptOutputColor(defName,String(c.output||''),outDef);
      if(color){
        path.style.stroke=color;
        path.dataset.semanticColor=color;
        to.style.setProperty('--script-port-color',color);
      }else{
        to.style.setProperty('--script-port-color','#8a8a8a');
      }
      path.addEventListener('pointerdown',e=>{e.stopPropagation();const list=state.script.connectionsByNode[state.script.nodeId]||[];const i=list.indexOf(c);if(i>=0){pushHistory('Disconnect ScriptNode');list.splice(i,1);}renderScriptConnections();});
      svg.append(path);
    });
  }
  function enableScriptCanvas(){
    enableScriptPanelControls();
    const canvas=$('#scriptCanvas'); let pan=null;const pointers=new Map();let pinch=null;
    resetScriptCanvasInteraction=()=>{pointers.clear();pan=null;pinch=null;canvas.classList.remove('panning');};
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      if(e.target.closest('.script-node-card,.script-input,.script-input-port,.script-output-port'))return;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pointers.size===2){
        const [a,b]=[...pointers.values()],midX=(a.x+b.x)/2,midY=(a.y+b.y)/2;
        if(!Number.isFinite(state.script.pan.x))state.script.pan.x=0;
        if(!Number.isFinite(state.script.pan.y))state.script.pan.y=0;
        if(!Number.isFinite(state.script.zoom))state.script.zoom=1;
        pinch={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),zoom:state.script.zoom,lastMidX:midX,lastMidY:midY};
        pan=null;canvas.classList.remove('panning');return;
      }
      pan={x:e.clientX,y:e.clientY,px:state.script.pan.x,py:state.script.pan.y};
      canvas.setPointerCapture?.(e.pointerId);canvas.classList.add('panning');
    });
    canvas.addEventListener('pointermove',e=>{
      if(pointers.has(e.pointerId))pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pointers.size>=2&&pinch){
        const [a,b]=[...pointers.values()],midX=(a.x+b.x)/2,midY=(a.y+b.y)/2,dist=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
        const before=scriptClientToWorld(pinch.lastMidX,pinch.lastMidY),rect=canvas.getBoundingClientRect();
        state.script.zoom=clamp(pinch.zoom*(dist/pinch.distance),.25,4);
        state.script.pan.x=(midX-rect.left-rect.width/2)-before.x*state.script.zoom;
        state.script.pan.y=(midY-rect.top-rect.height/2)-before.y*state.script.zoom;
        if(!Number.isFinite(state.script.pan.x))state.script.pan.x=0;
        if(!Number.isFinite(state.script.pan.y))state.script.pan.y=0;
        pinch.lastMidX=midX;pinch.lastMidY=midY;applyScriptTransform();return;
      }
      if(!pan)return;
      state.script.pan.x=pan.px+e.clientX-pan.x;state.script.pan.y=pan.py+e.clientY-pan.y;
      if(!Number.isFinite(state.script.pan.x))state.script.pan.x=0;
      if(!Number.isFinite(state.script.pan.y))state.script.pan.y=0;
      applyScriptTransform();
    });
    const end=e=>{
      if(e?.pointerId!==undefined)pointers.delete(e.pointerId);
      if(pointers.size<2)pinch=null;
      if(pointers.size===0){pan=null;canvas.classList.remove('panning');}
    };
    canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('pointerleave',()=>{});
    canvas.addEventListener('lostpointercapture',()=>resetScriptCanvasInteraction?.());
    canvas.addEventListener('contextmenu',e=>{if(e.target.closest('.script-node-card'))return;e.preventDefault();showContextMenu([{label:'Paste',icon:'paste',shortcut:window.UIXKeyBinds?.shortcutFor('paste','script'),disabled:!state.script.clipboard,action:()=>pasteScriptNodes()},{label:'Select All',icon:'selectall',shortcut:window.UIXKeyBinds?.shortcutFor('selectAll','script'),action:()=>{const ids=scriptList().map(x=>x.id);if(JSON.stringify(state.script.selectedNodeIds||[])!==JSON.stringify(ids))pushHistory('Select All ScriptNodes');state.script.selectedNodeIds=ids;state.script.selectedNodeId=ids.at(-1)||null;state.script.selectionAnchorId=state.script.selectedNodeId;renderScriptCanvas();}},{label:'Deselect All',icon:'selectall',shortcut:window.UIXKeyBinds?.shortcutFor('deselectAll','script'),action:()=>{if((state.script.selectedNodeIds||[]).length)pushHistory('Deselect ScriptNodes');state.script.selectedNodeIds=[];state.script.selectedNodeId=null;state.script.selectionAnchorId=null;renderScriptCanvas();}}],e.clientX,e.clientY);});
    canvas.addEventListener('wheel',e=>{e.preventDefault();if(canvas.querySelector('.script-node-card[data-script-dragging="true"]'))return;const rect=canvas.getBoundingClientRect(),before=scriptClientToWorld(e.clientX,e.clientY),next=clamp(state.script.zoom*Math.exp(-e.deltaY*.0012),.25,4);state.script.zoom=next;state.script.pan.x=e.clientX-rect.left-rect.width/2-before.x*next;state.script.pan.y=e.clientY-rect.top-rect.height/2-before.y*next;applyScriptTransform();},{passive:false});
    canvas.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('application/x-uix-script-node'))e.preventDefault();});
    canvas.addEventListener('drop',e=>{const name=e.dataTransfer.getData('application/x-uix-script-node');if(!name)return;e.preventDefault();const def=scriptNodes.find(x=>x.name===name);if(!def)return;if(!scriptRequirementEnabled(def)){showScriptRequirementPrompt(def);return;}addScriptNodeAt(def,e.clientX,e.clientY);});
    new ResizeObserver(renderScriptConnections).observe(canvas);
  }

  function addScriptNodeAt(def,clientX,clientY){
    if(!scriptRequirementEnabled(def)){showScriptRequirementPrompt(def);return null;}
    const point=scriptClientToWorld(clientX,clientY);
    const list=state.script.nodesByNode[state.script.nodeId] ||= [];
    const sn={id:`snode-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,defName:def.name,x:point.x,y:point.y,values:cloneEditorDefinition(def.editor||[]).map(normalizeEditor),expressions:{}};
    list.push(sn); renderScriptCanvas(); status(`${def.name} ScriptNode added`);
  }

  // Custom Math helpers are still regular JavaScript and are available inside expressions.
  Math.lerp ||= (a,b,t)=>a+(b-a)*t;
  Math.clamp ||= (v,min,max)=>Math.max(min,Math.min(max,v));
  Math.map ||= (v,inMin,inMax,outMin,outMax)=>outMin+(v-inMin)*(outMax-outMin)/(inMax-inMin||1);
  Math.moveTowards ||= (current,target,maxDelta)=>Math.abs(target-current)<=maxDelta?target:current+Math.sign(target-current)*maxDelta;
  Math.smoothstep ||= (a,b,t)=>{t=Math.clamp(t,0,1);return t*t*(3-2*t);};
  Math.wrap ||= (v,min,max)=>{const range=max-min||1;return ((v-min)%range+range)%range+min;};
  Math.degToRad ||= deg=>deg*Math.PI/180;
  Math.radToDeg ||= rad=>rad*180/Math.PI;
  Math.distance ||= (a,b)=>Math.hypot((b?.[0]??0)-(a?.[0]??0),(b?.[1]??0)-(a?.[1]??0));
  Math.randInt ||= (min,max)=>{
    min=Math.ceil(Number(min));max=Math.floor(Number(max));
    if(!Number.isFinite(min)||!Number.isFinite(max))return NaN;
    if(max<min)[min,max]=[max,min];
    return Math.floor(Math.random()*(max-min+1))+min;
  };

  function keybindOptions(){
    const numbers=Array.from({length:10},(_,i)=>String(i));
    const letters=Array.from({length:26},(_,i)=>String.fromCharCode(65+i));
    return ['Enter',...numbers,...letters,'Space','Escape','Tab','Shift','Control','Alt','Backspace','Delete','Insert','Home','End','PageUp','PageDown','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
  }

  // ---------------- Runtime preview ----------------
  let runtimeOutputRestore=null;
  function runtimeOutputValue(v){
    if(v instanceof Error)return v.stack||v.message||String(v);
    if(typeof v==='string')return v;
    try{return JSON.stringify(v);}catch{return String(v);}
  }
  function runtimeOutput(level,message){
    const rt=state.runtime;if(!rt)return;
    rt.output ||= [];
    rt.output.push({level:String(level||'log'),message:String(message??''),time:new Date().toLocaleTimeString()});
    if(rt.output.length>500)rt.output.splice(0,rt.output.length-500);
    renderRuntimeOutput();
  }
  function renderRuntimeOutput(){
    const host=$('#runtimeOutputList');if(!host)return;
    const items=state.runtime?.output||[];
    host.innerHTML='';
    for(const item of items){
      const row=document.createElement('div');row.className=`runtime-output-item ${item.level==='error'?'error':item.level==='warn'?'warn':'log'}`;
      const meta=document.createElement('span');meta.className='runtime-output-meta';meta.textContent=`${String(item.level||'log').toUpperCase()} · ${item.time||''}`;
      const msg=document.createElement('pre');msg.className='runtime-output-message';msg.textContent=String(item.message??'');
      row.append(meta,msg);host.append(row);
    }
    host.scrollTop=host.scrollHeight;
    const button=$('#runtimeOutputButton');if(button){const errors=items.filter(x=>x.level==='error').length,warns=items.filter(x=>x.level==='warn').length;button.textContent=(errors||warns)?`Output · ${errors||0}${warns?` / ${warns}`:''}`:'Output';}
  }
  function setRuntimeOutputOpen(open){
    const panel=$('#runtimeOutputPanel');if(!panel)return;panel.hidden=!open;state.runtime.outputOpen=!!open;if(open)renderRuntimeOutput();
  }
  function runtimeErrorMessage(error,source='Runtime'){
    if(error instanceof Error){
      const stack=String(error.stack||'').trim();
      return stack || String(error.message||error);
    }
    return String(error?.message||error||`${source} error`);
  }

  function runtimeShowFatalState(message){
    const rt=state.runtime;
    const text='Runtime Exit; An error occurred — check Output.';
    if(!window.__UIX_STANDALONE__){
      const overlay=$('#runtimeOverlay');
      overlay?.classList.add('runtime-error-frozen');
      const frozenCanvas=overlay?.querySelector('#runtimeCanvas');
      if(frozenCanvas)frozenCanvas.style.pointerEvents='none';
      const title=overlay?.querySelector('.runtime-toolbar strong');
      if(title)title.textContent=text;
      const stop=$('#runtimeStopButton',overlay);
      if(stop){stop.innerHTML='<i class="ui-svg" data-icon="stop"></i> Runtime Exit';stop.title='Runtime stopped because an error occurred. Check Output.';}
    }else{
      const root=$('#runtimeRoot')||document.body;
      let banner=$('#runtimeFatalStatus');
      if(!banner){
        banner=document.createElement('div');
        banner.id='runtimeFatalStatus';
        banner.style.cssText='position:fixed;left:0;right:0;top:0;padding:9px 12px;box-sizing:border-box;background:#7b1f1f;color:#fff;font:600 13px system-ui,sans-serif;text-align:center;z-index:2147483646;pointer-events:none;';
        root.appendChild(banner);
      }
      banner.textContent=text;
      const frozenCanvas=root.querySelector?.('#runtimeCanvas');
      if(frozenCanvas)frozenCanvas.style.pointerEvents='none';
      root.classList.add('runtime-error-frozen');
    }
    return message;
  }

  function runtimeFail(error,source='Runtime'){
    const rt=state.runtime;
    if(!rt)return;
    if(rt.runtimeFailed)return;
    rt.runtimeFailed=true;
    rt.running=false;
    rt.lastError=runtimeErrorMessage(error,source);
    if(runtimeFrame){cancelAnimationFrame(runtimeFrame);runtimeFrame=0;}
    closeRuntimeTextInput();
    const report=`${source}: ${rt.lastError}`;
    try{console.error('[UIX Runtime Error]',error);}catch{}
    runtimeOutput('error',report);
    runtimeShowFatalState(report);
  }

  function updateRuntimeFps(now){
    const rt=state.runtime;if(!rt||!rt.running)return;
    rt.fpsFrames=Number(rt.fpsFrames||0)+1;
    const start=Number(rt.fpsWindowStart||now);
    if(now-start>=500){
      rt.fps=Math.max(0,Math.round(rt.fpsFrames*1000/(now-start)));
      rt.fpsFrames=0;rt.fpsWindowStart=now;
    }
    const label=$('#runtimeFpsLabel');if(label)label.textContent=`FPS: ${Math.max(0,Number(rt.fps)||0)}`;
  }
  function installRuntimeOutputCapture(){
    if(runtimeOutputRestore)runtimeOutputRestore();
    if(!state.runtime?.running)return;
    const originals={log:console.log,warn:console.warn,error:console.error};
    const wrap=(level,fn)=>(...args)=>{fn.apply(console,args);runtimeOutput(level,args.map(runtimeOutputValue).join(' '));};
    console.log=wrap('log',originals.log);console.warn=wrap('warn',originals.warn);console.error=wrap('error',originals.error);
    const onError=e=>{
      const error=e?.error||new Error(e?.message||String(e));
      runtimeFail(error,'Unhandled runtime error');
    };
    const onRejection=e=>{
      const reason=e?.reason instanceof Error?e.reason:new Error(String(e?.reason?.message||e?.reason||'Unhandled promise rejection'));
      runtimeFail(reason,'Unhandled runtime promise rejection');
    };
    window.addEventListener('error',onError);window.addEventListener('unhandledrejection',onRejection);
    runtimeOutputRestore=()=>{console.log=originals.log;console.warn=originals.warn;console.error=originals.error;window.removeEventListener('error',onError);window.removeEventListener('unhandledrejection',onRejection);runtimeOutputRestore=null;};
  }
  function runtimeScene(){ return state.runtime.scene || null; }
  function runtimeAllNodes(scene=runtimeScene()){
    const rt=state.runtime;
    if(scene===rt.scene && Array.isArray(rt.nodeEntries) && rt.nodeEntries.length){
      return rt.nodeEntries.filter(entry=>entry?.node&&typeof entry.node==='object'&&entry.node.id!==undefined&&entry.node.id!==null);
    }
    const out=[];const walk=(items,parent=null)=> (Array.isArray(items)?items:[]).forEach(node=>{if(!node||typeof node!=='object'||node.id===undefined||node.id===null)return;if(node.type==='folder')normalizeFolder(node);out.push({node,parent});if(node.type==='folder')walk(node.children,node);});walk(scene?.nodes);return out;
  }
  function runtimeSetIdMap(map,id,value){
    if(!map||id===null||id===undefined)return;
    map.set(id,value);
    map.set(String(id),value);
  }
  function runtimeDeleteIdMap(map,id){
    if(!map||id===null||id===undefined)return;
    map.delete(id);map.delete(String(id));
  }
  function runtimeFindNode(id){
    if(id===null||id===undefined||id==='')return null;
    const rt=state.runtime,key=String(id);
    if(rt?.nodeById){if(rt.nodeById.has(id))return rt.nodeById.get(id)||null;if(rt.nodeById.has(key))return rt.nodeById.get(key)||null;}
    return runtimeAllNodes().find(x=>x?.node?.id!==null&&x?.node?.id!==undefined&&String(x.node.id)===key)?.node||null;
  }
  function runtimeRebuildCaches(){
    const rt=state.runtime;if(!rt)return;
    const entries=[],nodes=[],nodeById=new Map(),parentById=new Map(),folderByLabel=new Map();
    const walk=(items,parent=null)=>{for(const node of (Array.isArray(items)?items:[])){if(!node||typeof node!=='object'||node.id===null||node.id===undefined)continue;entries.push({node,parent});runtimeSetIdMap(parentById,node.id,parent||null);if(node.type==='node'){nodes.push(node);runtimeSetIdMap(nodeById,node.id,node);}else if(node.type==='folder'){normalizeFolder(node);folderByLabel.set(`${node.name} [${node.folderId}]`,node);walk(node.children,node);}}};
    walk(rt.scene?.nodes);
    const bodyById=new Map(),bodyByNumericId=new Map(),bodiesByName=new Map(),physicsBodies=[],joints=[];
    const originalPhysics=new Map(),originalColliders=new Map();
    for(const body of (rt.bodies||[])){
      if(body?.node?.id===null||body?.node?.id===undefined)continue;
      // Start from each Node's own components every rebuild; joint overrides are runtime-only.
      const ownPhysics=component(body.node,'physics'),ownCollider=component(body.node,'collider');
      body.physics=ownPhysics?clone(ownPhysics):null;body.collider=ownCollider?clone(ownCollider):null;
      originalPhysics.set(body,body.physics?clone(body.physics):null);originalColliders.set(body,body.collider?clone(body.collider):null);
      body._scriptShapeCache=null;body._scriptShapeKey='';
      runtimeSetIdMap(bodyById,body.node.id,body);
      const numericId=Number(body.node.numericId);
      if(Number.isFinite(numericId))bodyByNumericId.set(numericId,body);
      const bodyName=String(body.node.name||'');
      if(!bodiesByName.has(bodyName))bodiesByName.set(bodyName,[]);
      bodiesByName.get(bodyName).push(body);
      if(body.physics||body.collider)physicsBodies.push(body);
    }
    for(const owner of (rt.bodies||[])){
      if(owner?.node?.id===null||owner?.node?.id===undefined)continue;
      for(const j of (owner.joints?.joints||[])){
        const targetId=String(j.object||''),target=bodyById.get(targetId);
        if(!target||target===owner)continue;
        const entry={owner,def:j,bodyA:owner,bodyB:target,targetId};
        joints.push(entry);
        if(j.overridePhysics){
          const ownerPhysics=originalPhysics.get(owner),ownerCollider=originalColliders.get(owner);
          target.physics=ownerPhysics?clone(ownerPhysics):null;
          target.collider=ownerCollider?clone(ownerCollider):null;
          target._scriptShapeCache=null;target._scriptShapeKey='';target._massCache=null;target._massKey='';
        }
        if(!physicsBodies.includes(owner))physicsBodies.push(owner);
        if(!physicsBodies.includes(target))physicsBodies.push(target);
      }
    }
    const renderBodies=(rt.bodies||[]).filter(Boolean).slice().sort((a,b)=>(a.renderIndex??0)-(b.renderIndex??0));
    const scriptById=new Map(),scriptOwnerById=new Map(),eventScriptsByName=new Map(),eventScriptsByNode=new Map(),routesByScriptOutput=new Map();
    const defByName=new Map(scriptNodes.filter(Boolean).map(def=>[def.name,def]));
    for(const node of nodes){
      const scripts=Array.isArray(rt.dynamicScriptsByNode?.[node.id])?rt.dynamicScriptsByNode[node.id]:[];
      const byDef=Object.create(null);
      for(const sn of scripts){
        if(!sn?.id)continue;
        scriptById.set(sn.id,sn);
        scriptOwnerById.set(sn.id,node.id);
        const name=String(sn.defName||'');
        if(!byDef[name])byDef[name]=[];
        byDef[name].push(sn);
        if(name){
          const list=eventScriptsByName.get(name)||[];
          list.push({node,sn});
          eventScriptsByName.set(name,list);
        }
      }
      runtimeSetIdMap(eventScriptsByNode,node.id,byDef);
      const connections=Array.isArray(rt.dynamicConnectionsByNode?.[node.id])?rt.dynamicConnectionsByNode[node.id]:[];
      for(const c of connections){
        if(!c?.from||!c?.to||!c?.output)continue;
        const byOut=routesByScriptOutput.get(c.from)||new Map();
        const list=byOut.get(c.output)||[];
        list.push(c);
        byOut.set(c.output,list);
        routesByScriptOutput.set(c.from,byOut);
      }
    }
    const joyList=sceneJoysticks(rt.scene).map(j=>({variable:j.variable}));
    const joystickObject=Object.create(null);
    for(const j of joyList)joystickObject[j.variable]={distance:0,angle:0,value_x:0,value_y:0};
    rt.nodeEntries=entries;
    rt.nodeList=nodes;
    rt.nodeById=nodeById;
    rt.bodyById=bodyById;
    rt.bodyByNumericId=bodyByNumericId;
    rt.bodiesByName=bodiesByName;
    rt.joints=joints.filter(j=>j.bodyA&&j.bodyB);
    rt.physicsBodies=physicsBodies;
    rt.renderBodies=renderBodies;
    rt.renderOrderDirty=false;
    rt.numericIds=new Set(nodes.map(n=>Number(n.numericId)).filter(Number.isFinite));
    let next=1;while(rt.numericIds.has(next))next++;
    rt.nextNumericId=Math.max(next,...nodes.map(n=>Number(n.numericId)+1).filter(Number.isFinite),1);
    rt.scriptById=scriptById;
    rt.scriptOwnerById=scriptOwnerById;
    rt.eventScriptsByName=eventScriptsByName;
    rt.eventScriptsByNode=eventScriptsByNode;
    rt.routesByScriptOutput=routesByScriptOutput;
    rt.defByName=defByName;
    const allNodeNames=[...new Set(nodes.map(n=>String(n.name||'').trim()).filter(Boolean))];
    const tagNames=[...new Set(nodes.flatMap(n=>component(n,'tag')?.tags||[]).map(tag=>String(tag||'').trim()).filter(Boolean))];
    rt.shared={allNodes:nodes,allNodeNames,tagNames,folderOptions:[...folderByLabel.keys()],folderByLabel,spriteAssets:state.assets.Sprite||[],audioAssets:[...(state.assets.Audio||[]),...(state.assets.MIDI||[])],midiAssets:state.assets.MIDI||[],joysticksList:joyList,joystickObject};
    runtimeBuildExecutionCaches();
  }

  function runtimeSortRenderBodies(){const rt=state.runtime;if(!rt?.renderOrderDirty)return;rt.renderBodies.sort((a,b)=>(a.renderIndex??0)-(b.renderIndex??0));rt.renderOrderDirty=false;}
  function runScriptGraphForNode(node){
    if(!node)return;
    runtimeScriptList(node.id).filter(sn=>sn.defName==='onLoad').forEach(sn=>executeRuntimeScriptNode(sn,scriptNodeDefinition(sn.defName),node,true));
  }
  function runtimeSceneVariables(sceneId=state.runtime.sceneId){ return state.runtime.sceneVariablesByScene?.[sceneId] || []; }
  function buildRuntimeBody(node){
    normalizeNode(node);
    const rawT=component(node,'transform')||{position:[0,0],scale:[1,1],angle:[0]}; const t=nodeEffectiveTransform(node); const p=component(node,'physics'); const c=component(node,'collider');
    const j=component(node,'joints');
    const renderRadius=editorNodeCullRadius(node,1,1);
    return {node,relative:component(node,'node')?.relative==='Screen'?'Screen':'World',t:{position:[...t.position],scale:[...t.scale],angle:[...t.angle]},localTransform:{position:[...rawT.position],scale:[...rawT.scale],angle:[...rawT.angle]},physics:p?clone(p):null,collider:c?{...clone(c),transform:{...c.transform,position:[...c.transform.position],scale:[...c.transform.scale],angle:[...c.transform.angle]}}:null,joints:j?clone(j):null,vx:0,vy:0,omega:0,colliding:false,renderIndex:nodeIndex(node),renderRadius};
  }
  function buildRuntimeState(scene){return runtimeAllNodes(scene).filter(({node})=>node.type==='node').map(({node})=>buildRuntimeBody(node));}
  function runtimeContainerForNode(id,items=state.runtime.scene?.nodes){if(!Array.isArray(items))return null;for(const item of items){if(!item||typeof item!=='object')continue;if(item.id===id)return items;if(item.type==='folder'){const found=runtimeContainerForNode(id,item.children);if(found)return found;}}return null;}
  function cloneRuntimeScripts(sourceScripts){
    const used=new Set();return (Array.isArray(sourceScripts)?sourceScripts:[]).map(sn=>{const copy=runtimeClone(sn);let id;do{id=`snode-runtime-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;}while(used.has(id));used.add(id);copy.id=id;return copy;});
  }
  function runtimeRegisterScripts(ownerNode,scripts,connections){
    const rt=state.runtime;if(!ownerNode?.id)return;
    const byDef=rt.eventScriptsByNode.get(ownerNode.id)||Object.create(null);
    for(const sn of scripts||[]){if(!sn?.id)continue;rt.scriptById.set(sn.id,sn);rt.scriptOwnerById.set(sn.id,ownerNode.id);const name=String(sn.defName||'');if(!byDef[name])byDef[name]=[];byDef[name].push(sn);if(name){const list=rt.eventScriptsByName.get(name)||[];list.push({node:ownerNode,sn});rt.eventScriptsByName.set(name,list);}}rt.eventScriptsByNode.set(ownerNode.id,byDef);
    for(const c of connections||[]){const byOut=rt.routesByScriptOutput.get(c.from)||new Map();const list=byOut.get(c.output)||[];list.push(c);byOut.set(c.output,list);rt.routesByScriptOutput.set(c.from,byOut);}
  }
  function runtimeCloneFullNode(source){
    if(!source||typeof source!=='object')return null;
    const copy=runtimeClone(source);
    if(copy&&typeof copy==='object'){
      delete copy.id;
      delete copy.numericId;
      delete copy.runtime;
    }
    return copy;
  }
  function runtimeFolderNodeList(folder){
    const out=[];
    const walk=item=>{
      if(!item)return;
      if(item.type==='node')out.push(item);
      else if(item.type==='folder')for(const child of (Array.isArray(item.children)?item.children:[]))walk(child);
    };
    walk(folder);
    return out;
  }
  function runtimeFolderBounds(nodes){
    if(!Array.isArray(nodes)||!nodes.length)return null;
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    const ctx=$('#workplaceCanvas')?.getContext?.('2d')||null;
    for(const n of nodes){
      if(!n||n.type!=='node')continue;
      const t=component(n,'transform');
      if(!t)continue;
      const tx=Number(t.position?.[0]??0),ty=Number(t.position?.[1]??0);
      const sx=Number(t.scale?.[0]??1),sy=Number(t.scale?.[1]??1);
      const angle=Number(t.angle?.[0]??0)*Math.PI/180;
      const cs=Math.cos(angle),sn=Math.sin(angle);
      let b;
      try{b=getNodeVisualBounds(n,ctx);}catch{b=null;}
      if(!b||![b.minX,b.minY,b.maxX,b.maxY].every(Number.isFinite))b={minX:-45,minY:-27,maxX:45,maxY:27};
      // The group pivot is the center of the actual combined world-space
      // placement + size.  Component-local offsets are included, then the
      // node transform (scale/rotation/translation) is applied to every corner.
      for(const [lx,ly] of [[b.minX,b.minY],[b.maxX,b.minY],[b.maxX,b.maxY],[b.minX,b.maxY]]){
        const qx=lx*sx,qy=ly*sy;
        const px=tx+qx*cs-qy*sn,py=ty+qx*sn+qy*cs;
        left=Math.min(left,px);right=Math.max(right,px);top=Math.min(top,py);bottom=Math.max(bottom,py);
      }
    }
    if(!Number.isFinite(left))return null;
    return {left,right,top,bottom,x:(left+right)/2,y:(top+bottom)/2,w:right-left,h:bottom-top};
  }
  function runtimeFolderPivot(nodes){
    const bounds=runtimeFolderBounds(nodes);
    return bounds?{x:bounds.x,y:bounds.y}:{x:0,y:0};
  }
  function runtimeApplyFolderTransform(folder,nodes,positionX='',positionY='',scaleX='',scaleY='',angle='',mue=true){
    const list=(nodes||runtimeFolderNodeList(folder)).filter(n=>n&&n.type==='node');
    if(!list.length)return false;
    const nonEmpty=v=>v!==null&&v!==undefined&&String(v).trim()!=='';
    const finite=(v,fallback)=>{if(!nonEmpty(v))return fallback;const n=Number(v);return Number.isFinite(n)?n:fallback;};
    const hasX=nonEmpty(positionX),hasY=nonEmpty(positionY),hasSX=nonEmpty(scaleX),hasSY=nonEmpty(scaleY),hasA=nonEmpty(angle);
    if(!hasX&&!hasY&&!hasSX&&!hasSY&&!hasA)return false;
    const pivot=runtimeFolderPivot(list);
    const targetX=hasX?finite(positionX,pivot.x):pivot.x;
    const targetY=hasY?finite(positionY,pivot.y):pivot.y;
    const factorX=hasSX?finite(scaleX,1):1;
    const factorY=hasSY?finite(scaleY,1):1;
    const deltaAngle=hasA?finite(angle,0):0;
    const rad=deltaAngle*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad);
    const moveX=hasX?targetX-pivot.x:0,moveY=hasY?targetY-pivot.y:0;
    const starts=list.map(node=>{
      const t=component(node,'transform');
      if(!t)return null;
      return {node,t,pos:[Number(t.position?.[0]??0),Number(t.position?.[1]??0)],scale:[Number(t.scale?.[0]??1),Number(t.scale?.[1]??1)],angle:Number(t.angle?.[0]??0)};
    }).filter(Boolean);
    for(const st of starts){
      let nx=st.pos[0]+moveX,ny=st.pos[1]+moveY;
      if(mue!==false){
        const relX=(st.pos[0]-pivot.x)*factorX,relY=(st.pos[1]-pivot.y)*factorY;
        nx=pivot.x+relX*cos-relY*sin+moveX;
        ny=pivot.y+relX*sin+relY*cos+moveY;
      }
      st.t.position=[Number(nx.toFixed(12)),Number(ny.toFixed(12))];
      st.t.scale=[Number((st.scale[0]*factorX).toFixed(12)),Number((st.scale[1]*factorY).toFixed(12))];
      st.t.angle=[Number((st.angle+deltaAngle).toFixed(12))];
    }
    const rt=state.runtime;
    if(rt?.running){
      for(const st of starts){
        const b=rt.bodyById?.get(st.node.id);if(!b)continue;
        b.t={position:[...(st.t.position||[0,0])],scale:[...(st.t.scale||[1,1])],angle:[...(st.t.angle||[0]) ]};
        b.localTransform={position:[...(st.t.position||[0,0])],scale:[...(st.t.scale||[1,1])],angle:[...(st.t.angle||[0]) ]};
        b._renderCache=null;b._shapeDirty=true;b._scriptShapeCache=null;b._scriptShapeKey='';
      }
      rt.renderOrderDirty=true;
      rt.renderBodies=(rt.bodies||[]).filter(Boolean).slice().sort((a,b)=>(a.renderIndex??0)-(b.renderIndex??0));
      runtimeCameraSurfaceCache.clear?.();
      state.runtime.renderCtx?.setTransform?.(1,0,0,1,0,0);
      requestAnimationFrame(()=>{if(state.runtime?.running)drawRuntime();});
    }
    state.ui.editorVisualCacheRevision=(Number(state.ui.editorVisualCacheRevision)||0)+1;
    editorVisualCache.clear?.();
    requestWorkplaceDraw();
    return true;
  }
  function runtimeTransformFolder(folder,positionX='',positionY='',scaleX='',scaleY='',angle='',mue=true){
    if(!folder?.type||folder.type!=='folder')return false;
    return runtimeApplyFolderTransform(folder,runtimeFolderNodeList(folder),positionX,positionY,scaleX,scaleY,angle,mue===true);
  }
  function runtimeDuplicateFolder(labelOrId,positionX='',positionY='',scaleX='',scaleY='',angle='',mue=true){
    const rt=state.runtime;if(!rt?.running)return null;
    const label=String(labelOrId??'').trim();let source=null;
    if(label){
      const all=runtimeAllNodes();
      const direct=runtimeFindNode(label);if(direct)source=direct.type==='folder'?direct:rt.parentById?.get(direct.id)||null;
      if(!source)source=all.map(x=>x?.node).find(n=>n?.type==='folder'&&(String(n.id)===label||String(n.folderId)===label||`${n.name} [${n.folderId}]`===label))||null;
    }
    if(!source)return null;
    const parent=rt.parentById?.get(source.id)||null,container=parent?.children||rt.scene?.nodes;if(!Array.isArray(container))return null;
    const context={idMap:new Map(),usedFolderIds:new Set(runtimeAllNodes().filter(x=>x?.node?.type==='folder').map(x=>Number(x.node.folderId)).filter(Number.isFinite))},pairs=[];
    const makeId=type=>`${type==='folder'?'folder':'node'}-runtime-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
    const allocFolder=()=>{let n=1;while(context.usedFolderIds.has(n))n++;context.usedFolderIds.add(n);return n;};
    const cloneRuntimeTree=(orig,parentFolder=null)=>{
      if(!orig||typeof orig!=='object')return null;
      const c=runtimeClone(orig),oldId=orig.id;c.id=makeId(orig.type);context.idMap.set(oldId,c.id);
      if(orig.type==='folder'){c.folderId=allocFolder();c.children=(Array.isArray(orig.children)?orig.children:[]).map(ch=>cloneRuntimeTree(ch,c)).filter(Boolean);}
      else{let n=Math.max(1,Number(rt.nextNumericId)||1);while(rt.numericIds.has(n))n++;c.numericId=n;rt.numericIds.add(n);rt.nextNumericId=n+1;normalizeNode(c);pairs.push({old:orig,new:c,parentFolder});}
      return c;
    };
    const copy=cloneRuntimeTree(source,parent);if(!copy)return null;remapTreeInternalReferences(copy,context.idMap);
    // Apply the transform to the clone as one hierarchy, using the same
    // group-pivot/MUE rules as the editor gizmo.
    runtimeApplyFolderTransform(copy,pairs.map(pair=>pair.new),positionX,positionY,scaleX,scaleY,angle,mue===true);
    const at=Math.max(0,container.findIndex(x=>x?.id===source.id)+1);container.splice(at,0,copy);
    const oldBodies=new Map((rt.bodies||[]).map(b=>[b?.node?.id,b]));
    for(const pair of pairs){
      const {old,new:node}=pair,body=oldBodies.get(old);
      if(!node?.id)continue;
      const sourceScripts=Array.isArray(rt.dynamicScriptsByNode?.[old])?rt.dynamicScriptsByNode[old]:[],scripts=cloneRuntimeScripts(sourceScripts),sm=new Map();
      sourceScripts.forEach((sn,i)=>{if(sn?.id&&scripts[i]?.id)sm.set(sn.id,scripts[i].id);});
      rt.dynamicScriptsByNode[node.id]=scripts;rt.dynamicConnectionsByNode[node.id]=runtimeClone(rt.dynamicConnectionsByNode?.[old]||[]).map(c=>({...c,from:sm.get(c.from)||c.from,to:sm.get(c.to)||c.to}));
      rt.localVarsByNode[node.id]=runtimeClone(rt.localVarsByNode?.[old]||[]);
      rt.followTargets[node.id]=remapTreeInternalReferences(runtimeClone(rt.followTargets?.[old]||null),context.idMap);
      rt.aiTargets[node.id]=remapTreeInternalReferences(runtimeClone(rt.aiTargets?.[old]||null),context.idMap);
      // The duplicated node's component transform is the source of truth.
      // Do not copy the source body's cached transform here, because the Folder
      // group transform may have already moved/scaled/rotated the cloned tree.
      let b=buildRuntimeBody(node);
      if(body){
        b.vx=Number(body.vx)||0;b.vy=Number(body.vy)||0;b.omega=Number(body.omega)||0;b.colliding=false;
        b.renderIndex=Number(body.renderIndex)||0;b.renderRadius=Number(body.renderRadius)||b.renderRadius||0;
        b.joints=remapTreeInternalReferences(runtimeClone(body.joints),context.idMap);
      }
      rt.bodies.push(b);rt.renderBodies.push(b);if(b.physics||b.collider)rt.physicsBodies.push(b);
    }
    runtimeRebuildCaches();
    runtimeSetReactiveTarget(copy,(label,x,y,sx,sy,angle,mue)=>{if(copy?.type==='folder')runtimeApplyFolderTransform(copy,runtimeFolderNodeList(copy),x,y,sx,sy,angle,mue===true);});
    return copy;
  }

  function runtimeAddObject(sourceId,x,y,angle,scaleX,scaleY,vx,vy,angularVelocity){
    const rt=state.runtime,source=runtimeFindNode(sourceId);
    if(!source)return null;
    const oldId=source.id;
    const copy=runtimeCloneFullNode(source);
    if(!copy)return null;
    normalizeNode(copy);
    copy.id=`node-runtime-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
    let n=Math.max(1,Number(rt.nextNumericId)||1);
    while(rt.numericIds.has(n))n++;
    copy.numericId=n;
    rt.numericIds.add(n);
    rt.nextNumericId=n+1;
    const t=component(copy,'transform');
    if(t){
      if(x!==null&&x!==undefined)t.position[0]=Number(x)||0;
      if(y!==null&&y!==undefined)t.position[1]=Number(y)||0;
      if(angle!==null&&angle!==undefined)t.angle[0]=Number(angle)||0;
      if(scaleX!==null&&scaleX!==undefined)t.scale[0]=Number.isFinite(Number(scaleX))?Number(scaleX):t.scale[0];
      if(scaleY!==null&&scaleY!==undefined)t.scale[1]=Number.isFinite(Number(scaleY))?Number(scaleY):t.scale[1];
    }
    const originalScripts=Array.isArray(rt.dynamicScriptsByNode?.[oldId])?rt.dynamicScriptsByNode[oldId]:[];
    const sourceScripts=cloneRuntimeScripts(originalScripts);
    const scriptMap=new Map();
    for(let i=0;i<sourceScripts.length;i++){const old=originalScripts[i]?.id;if(old)scriptMap.set(old,sourceScripts[i].id);}
    const sourceConnections=runtimeClone(rt.dynamicConnectionsByNode?.[oldId]||[]).map(c=>({...c,from:scriptMap.get(c.from)||c.from,to:scriptMap.get(c.to)||c.to}));
    const parent=rt.parentById.get(oldId)||null;
    const container=parent?.children||rt.scene?.nodes;
    if(!Array.isArray(container))return null;
    container.push(copy);
    rt.dynamicScriptsByNode[copy.id]=sourceScripts;
    rt.dynamicConnectionsByNode[copy.id]=sourceConnections;
    rt.localVarsByNode[copy.id]=runtimeClone(rt.localVarsByNode?.[oldId]||[]);
    rt.followTargets[copy.id]=runtimeClone(rt.followTargets?.[oldId]||null);
    rt.aiTargets[copy.id]=runtimeClone(rt.aiTargets?.[oldId]||null);
    const body=buildRuntimeBody(copy);
    body.vx=Number(vx)||0;
    body.vy=Number(vy)||0;
    body.omega=Number(angularVelocity||0)*Math.PI/180;
    rt.bodies.push(body);
    rt.renderBodies.push(body);
    if(body.physics||body.collider)rt.physicsBodies.push(body);
    runtimeSetIdMap(rt.bodyById,copy.id,body);
    rt.bodyByNumericId?.set(copy.numericId,body);
    const copyName=String(copy.name||'');
    if(!rt.bodiesByName?.has(copyName))rt.bodiesByName?.set(copyName,[]);
    rt.bodiesByName?.get(copyName)?.push(body);
    runtimeSetIdMap(rt.nodeById,copy.id,copy);
    rt.nodeEntries.push({node:copy,parent});
    rt.nodeList.push(copy);
    runtimeSetIdMap(rt.parentById,copy.id,parent);
    if(rt.shared?.allNodes&&!rt.shared.allNodes.includes(copy))rt.shared.allNodes.push(copy);
    rt.renderOrderDirty=true;
    runtimeRegisterScripts(copy,sourceScripts,sourceConnections);
    const compiledScripts=sourceScripts.map(runtimeCompileScriptDescriptor).filter(Boolean);
    let instance=rt.compiledPlanByNode?.get(oldId);
    if(instance){
      runtimeBuildExecutionCaches();
    }else{
      runtimeBuildExecutionCaches();
    }
    rt.pendingOnLoad.push(copy);
    runtimeSetReactiveTarget(copy,(label,x,y,angle,scaleX,scaleY,vx,vy,angular)=>{
      const target=copy,body=runtimeBodyForNode(target),t=component(target,'transform');
      if(t){if(x!==null&&x!==undefined)t.position[0]=Number(x)||0;if(y!==null&&y!==undefined)t.position[1]=Number(y)||0;if(angle!==null&&angle!==undefined)t.angle[0]=Number(angle)||0;if(scaleX!==null&&scaleX!==undefined)t.scale[0]=Number(scaleX)||0;if(scaleY!==null&&scaleY!==undefined)t.scale[1]=Number(scaleY)||0;}
      if(body){if(vx!==null&&vx!==undefined)body.vx=Number(vx)||0;if(vy!==null&&vy!==undefined)body.vy=Number(vy)||0;if(angular!==null&&angular!==undefined)body.omega=(Number(angular)||0)*Math.PI/180;body._shapeDirty=true;body._renderCache=null;body._aabbCache=null;}
    });
    return copy;
  }
  function runtimeDestroyNode(node){
    const rt=state.runtime;if(!node||!rt||node.id===null||node.id===undefined)return false;const rawId=node.id,id=String(rawId),body=rt.bodyById.get(rawId)||rt.bodyById.get(id);if(!rt.nodeById.has(rawId)&&!rt.nodeById.has(id)&&!body)return false;runtimeDeactivateValueTickSlotsForNode(id);runtimeDeactivateReactiveBindingsForNode(id);
    // Capture every owned script before removing the node so compiled/context memory is released too.
    const ownedScriptIds=new Set();
    for(const [sid,ownerId] of rt.scriptOwnerById||[])if(String(ownerId)===id)ownedScriptIds.add(String(sid));
    for(const sn of rt.dynamicScriptsByNode?.[id]||[])if(sn?.id)ownedScriptIds.add(String(sn.id));
    const parent=rt.parentById.get(rawId)||rt.parentById.get(id)||null,container=parent?.children||rt.scene?.nodes;if(Array.isArray(container)){const i=container.findIndex(x=>x?.id!==null&&x?.id!==undefined&&String(x.id)===id);if(i>=0)container.splice(i,1);}
    const deadScripts=ownedScriptIds;for(const sid of deadScripts){rt.scriptById.delete(sid);rt.scriptOwnerById.delete(sid);delete rt.intervalStates[sid];}
    for(const [name,list] of rt.eventScriptsByName){const next=list.filter(x=>String(x.node?.id??'')!==id&&!deadScripts.has(String(x.sn?.id??'')));if(next.length)rt.eventScriptsByName.set(name,next);else rt.eventScriptsByName.delete(name);}
    runtimeDeleteIdMap(rt.eventScriptsByNode,rawId);
    for(const [from,byOut] of rt.routesByScriptOutput){for(const [out,list] of byOut){const next=list.filter(c=>!deadScripts.has(c.from)&&!deadScripts.has(c.to));if(next.length)byOut.set(out,next);else byOut.delete(out);}if(!byOut.size)rt.routesByScriptOutput.delete(from);}
    rt.timers=(rt.timers||[]).filter(t=>String(t?.nodeId??'')!==id&&!deadScripts.has(String(t?.key??'')));rt.pendingOnLoad=(rt.pendingOnLoad||[]).filter(n=>String(n?.id??'')!==id);
    delete rt.dynamicScriptsByNode[id];delete rt.dynamicConnectionsByNode[id];delete rt.localVarsByNode[id];delete rt.followTargets[id];delete rt.aiTargets[id];Object.values(rt.followTargets||{}).forEach(v=>{if(v?.targetId===id)v.targetId='';});Object.values(rt.aiTargets||{}).forEach(v=>{if(v?.targetId===id)v.targetId='';});
    for(const other of rt.nodeList||[]){
      if(!other||String(other.id||'')===id)continue;
      const jc=component(other,'joints');
      if(jc?.joints)jc.joints=jc.joints.filter(j=>String(j?.object||'')!==id);
      const cc=component(other,'canvas');if(cc&&String(cc.source||'')===id)cc.source='';
      const cam=component(other,'camera');if(cam&&String(cam.followId||'')===id)cam.followId='';
    }

    const pairContainsDestroyedNode=pair=>[pair?.[0]?.node?.id,pair?.[1]?.node?.id].some(value=>String(value??'')===id);
    const previousCollisionMap=new Map(rt.activeCollisionPairMap||[]);
    rt.activeCollisionPairMap=new Map([...previousCollisionMap].filter(([,pair])=>!pairContainsDestroyedNode(pair)));
    rt.activeCollisionPairs=new Set(rt.activeCollisionPairMap.keys());
    rt.frameCollisionPairs=new Map(Array.from((rt.frameCollisionPairs||new Map()).entries()).filter(([,pair])=>!pairContainsDestroyedNode(pair)));
    // The removed body ends contact for the surviving side. Evaluate the
    // selected target as a whole so another matching contact keeps it truthy.
    runtimeDispatchCollisionTransitions(previousCollisionMap,rt.activeCollisionPairMap,rawId);
    rt.joints=(rt.joints||[]).filter(j=>String(j?.bodyA?.node?.id??'')!==id&&String(j?.bodyB?.node?.id??'')!==id&&String(j?.targetId??'')!==id);
    rt.timers=(rt.timers||[]).filter(t=>!deadScripts.has(String(t?.key||''))&&String(t?.nodeId||'')!==id);
    rt.intervalStates=Object.fromEntries(Object.entries(rt.intervalStates||{}).filter(([sid,st])=>!deadScripts.has(String(sid))&&String(st?.nodeId||'')!==id));
    rt.pendingOnLoad=(rt.pendingOnLoad||[]).filter(n=>String(n?.id||'')!==id);
    rt.signalQueue=(rt.signalQueue||[]).filter(q=>String(q?.nodeId||q?.ownerId||'')!==id&&!deadScripts.has(String(q?.scriptId||q?.key||'')));
    runtimeDeleteIdMap(rt.contextByNode,rawId);
    for(const sid of deadScripts)runtimeDeactivateValueTickDescriptorForScript(rt.compiledScriptById?.get(String(sid)));
    rt.scriptStartById?.delete?.(id);
    for(const sid of deadScripts)rt.scriptStartById?.delete?.(sid);
    runtimeDeleteIdMap(rt.compiledPlanByNode,rawId);
    for(const sid of deadScripts){rt.compiledScriptById?.delete(String(sid));rt.scriptStartById?.delete(String(sid));}
    runtimeDeleteIdMap(rt.textInputEditors,rawId);
    if(String(rt.textInputEditor?.nodeId??'')===id)rt.textInputEditor=null;
    if(body){let i=rt.bodies.indexOf(body);if(i>=0)rt.bodies.splice(i,1);i=rt.renderBodies.indexOf(body);if(i>=0)rt.renderBodies.splice(i,1);i=rt.physicsBodies.indexOf(body);if(i>=0)rt.physicsBodies.splice(i,1);runtimeDeleteIdMap(rt.bodyById,rawId);rt.bodyByNumericId?.delete(Number(node.numericId));const arr=rt.bodiesByName?.get(String(node.name||''));if(arr){const ai=arr.indexOf(body);if(ai>=0)arr.splice(ai,1);if(!arr.length)rt.bodiesByName.delete(String(node.name||''));}}
    let i=rt.nodeList.findIndex(n=>n?.id!==null&&n?.id!==undefined&&String(n.id)===id);if(i>=0)rt.nodeList.splice(i,1);i=rt.nodeEntries.findIndex(e=>e.node?.id!==null&&e.node?.id!==undefined&&String(e.node.id)===id);if(i>=0)rt.nodeEntries.splice(i,1);runtimeDeleteIdMap(rt.nodeById,rawId);runtimeDeleteIdMap(rt.parentById,rawId);if(rt.shared?.allNodes){i=rt.shared.allNodes.findIndex(n=>n?.id!==null&&n?.id!==undefined&&String(n.id)===id);if(i>=0)rt.shared.allNodes.splice(i,1);}rt.numericIds.delete(Number(node.numericId));
    if(body){body.node=null;body.physics=null;body.collider=null;body.t=null;body._shapeCache=null;body._shapeKey=null;body._scriptShapeCache=null;body._scriptShapeKey=null;body._aabbCache=null;body._aabbCacheKey=null;body._massCache=null;}
    return true;
  }
  function vec(x=0,y=0){return{x:Number(x)||0,y:Number(y)||0};}
  function addV(a,b){return{x:a.x+b.x,y:a.y+b.y};}
  function subV(a,b){return{x:a.x-b.x,y:a.y-b.y};}
  function mulV(a,k){return{x:a.x*k,y:a.y*k};}
  function dotV(a,b){return a.x*b.x+a.y*b.y;}
  function lenV(a){return Math.hypot(a.x,a.y);}
  function normV(a){const l=lenV(a);return l>1e-9?{x:a.x/l,y:a.y/l}:{x:1,y:0};}
  function perpV(a){return{x:-a.y,y:a.x};}
  function crossV(a,b){return a.x*b.y-a.y*b.x;}
  function crossSV(s,v){return{x:-s*v.y,y:s*v.x};}
  function clampPointToSegment(p,a,b){const ab=subV(b,a),den=dotV(ab,ab)||1,t=clamp(dotV(subV(p,a),ab)/den,0,1);return addV(a,mulV(ab,t));}
  function polygonCenter(vertices){
    if(!vertices.length)return{x:0,y:0};let x=0,y=0;for(const v of vertices){x+=v.x;y+=v.y;}return{x:x/vertices.length,y:y/vertices.length};
  }
  function rotateLocalPoint(x,y,angle){const c=Math.cos(angle),s=Math.sin(angle);return{x:x*c-y*s,y:x*s+y*c};}
  function runtimeColliderShape(body){
    if(!body)return null;
    const c=body.collider;
    const physicsCollider=body.physics?.isCollider===true;
    const hasComponent=!!c;
    const detectable=hasComponent ? c.collidable!==false : false;
    const enabled=(hasComponent&&detectable)||(!hasComponent&&physicsCollider);
    if(!enabled){body._scriptShapeCache=null;body._scriptShapeKey='disabled';return null;}
    const nt=body.t||{position:[0,0],scale:[1,1],angle:[0]};
    const posX=Number(nt.position?.[0]||0),posY=Number(nt.position?.[1]||0);
    const sx=Number(nt.scale?.[0]??1),sy=Number(nt.scale?.[1]??1),angleDeg=Number(nt.angle?.[0]||0);
    const ct=c?.transform||null;
    const shapeType=hasComponent&&['Rect','Circle','Triangle'].includes(c.shapeType)?c.shapeType:'Rect';
    const key=hasComponent
      ? `${posX}|${posY}|${sx}|${sy}|${angleDeg}|${shapeType}|${Number(ct?.position?.[0]||0)}|${Number(ct?.position?.[1]||0)}|${Number(ct?.scale?.[0]??1)}|${Number(ct?.scale?.[1]??1)}|${Number(ct?.angle?.[0]||0)}`
      : `${posX}|${posY}|${sx}|${sy}|${angleDeg}|Rect`;
    if(body._scriptShapeKey===key&&body._scriptShapeCache)return body._scriptShapeCache;
    const na=angleDeg*Math.PI/180;
    let type=shapeType,w=90*Math.abs(sx),h=54*Math.abs(sy),lx=0,ly=0,la=0;
    if(hasComponent){
      const transform=ct||{position:[0,0],scale:[1,1],angle:[0]};
      lx=Number(transform.position?.[0]||0)*sx;
      ly=Number(transform.position?.[1]||0)*sy;
      la=Number(transform.angle?.[0]||0)*Math.PI/180;
      w=90*Math.abs(Number(transform.scale?.[0]??1)*sx);
      h=54*Math.abs(Number(transform.scale?.[1]??1)*sy);
    }
    const cos=Math.cos(na),sin=Math.sin(na);
    const x=posX+lx*cos-ly*sin,y=posY+lx*sin+ly*cos,shapeAngle=na+la;
    if(type==='Circle'){const d=Math.max(w,h);w=d;h=d;}
    const shape={type,x,y,angle:shapeAngle,w:Math.max(.01,w),h:Math.max(.01,h),vertices:null,radius:null};
    if(type==='Circle')shape.radius=shape.w/2;
    else {
      const hw=shape.w/2,hh=shape.h/2;
      const local=type==='Triangle'?[{x:0,y:-hh},{x:hw,y:hh},{x:-hw,y:hh}]:[{x:-hw,y:-hh},{x:hw,y:-hh},{x:hw,y:hh},{x:-hw,y:hh}];
      shape.vertices=local.map(v=>{const q=rotateLocalPoint(v.x,v.y,shapeAngle);return {x:x+q.x,y:y+q.y};});
    }
    body._scriptShapeKey=key;
    body._scriptShapeCache=shape;
    return shape;
  }
  function shapeAABB(shape){
    if(shape.type==='Circle')return{x:shape.x-shape.radius,y:shape.y-shape.radius,w:shape.radius*2,h:shape.radius*2,l:shape.x-shape.radius,r:shape.x+shape.radius,t:shape.y-shape.radius,b:shape.y+shape.radius};
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(const v of shape.vertices||[]) {minX=Math.min(minX,v.x);minY=Math.min(minY,v.y);maxX=Math.max(maxX,v.x);maxY=Math.max(maxY,v.y);}return{x:(minX+maxX)/2,y:(minY+maxY)/2,w:maxX-minX,h:maxY-minY,l:minX,r:maxX,t:minY,b:maxY};
  }
  function runtimeBounds(body){const g=runtimeColliderShape(body);if(!g)return null;const a=shapeAABB(g);return {...a,w:a.w,h:a.h};}
  function polygonAxes(vertices){const axes=[];for(let i=0;i<vertices.length;i++){const a=vertices[i],b=vertices[(i+1)%vertices.length],e=subV(b,a);axes.push(normV(perpV(e)));}return axes;}
  function projectPolygon(vertices,axis){let min=Infinity,max=-Infinity;for(const v of vertices){const d=dotV(v,axis);if(d<min)min=d;if(d>max)max=d;}return{min,max};}
  function projectCircle(shape,axis){const c={x:shape.x,y:shape.y},r=shape.radius,center=dotV(c,axis);return{min:center-r,max:center+r};}
  function closestPolygonPoint(shape,p){
    // v46: identical arithmetic to clampPointToSegment/subV/dotV, without allocating objects per edge.
    const vs=shape.vertices,n=vs.length;let bx=0,by=0,bestD=Infinity,found=false;
    for(let i=0;i<n;i++){
      const a=vs[i],b=vs[(i+1)%n],abx=b.x-a.x,aby=b.y-a.y,den=(abx*abx+aby*aby)||1;
      let t=((p.x-a.x)*abx+(p.y-a.y)*aby)/den;t=t<0?0:t>1?1:t;
      const qx=a.x+abx*t,qy=a.y+aby*t,dx=qx-p.x,dy=qy-p.y,d=dx*dx+dy*dy;
      if(d<bestD){bestD=d;bx=qx;by=qy;found=true;}
    }
    return{point:found?{x:bx,y:by}:null,distance:Math.sqrt(bestD)};
  }
  function polygonDistanceOnly(vs,p){
    const n=vs.length;let bestD=Infinity;
    for(let i=0;i<n;i++){
      const a=vs[i],b=vs[(i+1)%n],abx=b.x-a.x,aby=b.y-a.y,den=(abx*abx+aby*aby)||1;
      let t=((p.x-a.x)*abx+(p.y-a.y)*aby)/den;t=t<0?0:t>1?1:t;
      const dx=a.x+abx*t-p.x,dy=a.y+aby*t-p.y,d=dx*dx+dy*dy;if(d<bestD)bestD=d;
    }
    return Math.sqrt(bestD);
  }
  function supportPoints(shape,dir){
    if(shape.type==='Circle')return[{x:shape.x+dir.x*shape.radius,y:shape.y+dir.y*shape.radius}];
    const verts=shape.vertices||[];if(!verts.length)return[];let best=-Infinity;for(const v of verts)best=Math.max(best,dotV(v,dir));const eps=1e-6,pts=verts.filter(v=>Math.abs(dotV(v,dir)-best)<=eps);return pts.length?pts:[verts[0]];
  }
  function supportPoint(shape,dir){const pts=supportPoints(shape,dir);if(!pts.length)return{x:shape.x||0,y:shape.y||0};const inv=1/pts.length;return pts.reduce((a,v)=>({x:a.x+v.x*inv,y:a.y+v.y*inv}),{x:0,y:0});}
  function collisionCircleCircle(A,B){const ab=subV({x:B.x,y:B.y},{x:A.x,y:A.y}),d=lenV(ab),r=A.radius+B.radius;if(d>=r)return null;const n=d>1e-8?mulV(ab,1/d):{x:1,y:0};return{normal:n,penetration:r-d,point:addV({x:A.x,y:A.y},mulV(n,A.radius-(r-d)*.5))};}
  function collisionPolygonPolygon(A,B){const axes=[...polygonAxes(A.vertices),...polygonAxes(B.vertices)];let best={penetration:Infinity,normal:null};for(const axis0 of axes){const axis=normV(axis0),pa=projectPolygon(A.vertices,axis),pb=projectPolygon(B.vertices,axis),over=Math.min(pa.max,pb.max)-Math.max(pa.min,pb.min);if(over<=0)return null;if(over<best.penetration)best={penetration:over,normal:axis};}const ca=polygonCenter(A.vertices),cb=polygonCenter(B.vertices);if(dotV(subV(cb,ca),best.normal)<0)best.normal=mulV(best.normal,-1);const n=best.normal,t=perpV(n);const paN=projectPolygon(A.vertices,n),pbN=projectPolygon(B.vertices,n);const ta=projectPolygon(A.vertices,t),tb=projectPolygon(B.vertices,t);const tMin=Math.max(ta.min,tb.min),tMax=Math.min(ta.max,tb.max);const tn=(paN.max+pbN.min)*0.5,tt=(tMin+tMax)*0.5;const point={x:n.x*tn+t.x*tt,y:n.y*tn+t.y*tt};return{normal:n,penetration:best.penetration,point};}
  function collisionCirclePolygon(circle,poly){const axes=polygonAxes(poly.vertices),cp=closestPolygonPoint(poly,{x:circle.x,y:circle.y});if(cp.point){const diff=subV(cp.point,{x:circle.x,y:circle.y}),d=lenV(diff);if(d>1e-7)axes.push(mulV(diff,1/d));}let best={penetration:Infinity,normal:null};for(const axis0 of axes){const axis=normV(axis0),pc=projectCircle(circle,axis),pp=projectPolygon(poly.vertices,axis),over=Math.min(pc.max,pp.max)-Math.max(pc.min,pp.min);if(over<=0)return null;if(over<best.penetration)best={penetration:over,normal:axis};}const toward=cp.point?subV(cp.point,{x:circle.x,y:circle.y}):subV(polygonCenter(poly.vertices),{x:circle.x,y:circle.y});if(lenV(toward)>1e-7&&dotV(toward,best.normal)<0)best.normal=mulV(best.normal,-1);const circleContact={x:circle.x+best.normal.x*circle.radius,y:circle.y+best.normal.y*circle.radius};const polyContact=cp.point||supportPoint(poly,mulV(best.normal,-1));return{normal:best.normal,penetration:best.penetration,point:mulV(addV(circleContact,polyContact),.5)};}
  function collideShapes(A,B){if(!A||!B)return null;if(A.type==='Circle'&&B.type==='Circle')return collisionCircleCircle(A,B);if(A.type==='Circle'&&B.type!=='Circle')return collisionCirclePolygon(A,B);if(A.type!=='Circle'&&B.type==='Circle'){const hit=collisionCirclePolygon(B,A);if(!hit)return null;return{normal:mulV(hit.normal,-1),penetration:hit.penetration,point:hit.point};}return collisionPolygonPolygon(A,B);}
  function bodyMassProperties(body,shape){const p=body.physics?.body;if(p!=='Dynamic')return{mass:Infinity,invMass:0,inertia:Infinity,invInertia:0};const raw=Number(body.physics?.mass);let area=1,inertiaFactor=1;if(shape.type==='Circle'){area=Math.PI*shape.radius*shape.radius;inertiaFactor=.5*shape.radius*shape.radius;}else if(shape.type==='Triangle'){area=Math.max(.01,.5*shape.w*shape.h);inertiaFactor=(shape.w*shape.w+shape.h*shape.h)/24;}else{area=Math.max(.01,shape.w*shape.h);inertiaFactor=(shape.w*shape.w+shape.h*shape.h)/12;}const mass=Number.isFinite(raw)&&raw>0?raw:Math.max(.001,area/1000);const inertia=Math.max(1e-6,mass*inertiaFactor);return{mass,invMass:1/mass,inertia,invInertia:body.physics?.fixedRotation?0:1/inertia};}
  function torqueScreen(r,f){return-crossV(r,f);}
  function contactState(A,B,hit){const As=runtimeColliderShape(A),Bs=runtimeColliderShape(B);if(!As||!Bs)return null;const ap=bodyMassProperties(A,As),bp=bodyMassProperties(B,Bs);if(ap.invMass===0&&bp.invMass===0)return null;const ac=A.t?.position||[0,0],bc=B.t?.position||[0,0],ra=subV(hit.point,{x:Number(ac[0])||0,y:Number(ac[1])||0}),rb=subV(hit.point,{x:Number(bc[0])||0,y:Number(bc[1])||0});return{A,B,hit,ra,rb,n:normV(hit.normal),ap,bp,friction:Math.sqrt(Math.max(0,Number(A.physics?.friction)||0)*Math.max(0,Number(B.physics?.friction)||0)),restitution:clamp(Math.max(Number(A.physics?.bounciness)||0,Number(B.physics?.bounciness)||0),0,1),normalImpulse:0,tangentImpulse:0};}
  function pointVelocity(body,r){return addV({x:Number(body.vx)||0,y:Number(body.vy)||0},crossSV(Number(body.omega)||0,r));}
  function applyImpulse(body,impulse,r,sign){const props=bodyMassProperties(body,runtimeColliderShape(body));if(props.invMass===0)return;body.vx+=impulse.x*props.invMass*sign;body.vy+=impulse.y*props.invMass*sign;body.omega+=torqueScreen(r,impulse)*props.invInertia*sign;}
  function relativeVelocityDelta(c,J){
    const {A,B,ra,rb,ap,bp}=c;
    const invA=ap.invMass,invB=bp.invMass,iiA=ap.invInertia,iiB=bp.invInertia;
    const dVA={x:-J.x*invA,y:-J.y*invA},dVB={x:J.x*invB,y:J.y*invB};
    const dOA=torqueScreen(ra,mulV(J,-1))*iiA,dOB=torqueScreen(rb,J)*iiB;
    const dVAp=addV(dVA,crossSV(dOA,ra)),dVBp=addV(dVB,crossSV(dOB,rb));
    return subV(dVBp,dVAp);
  }
  function kineticEnergy(body,props){if(!props||props.invMass===0)return 0;const vx=Number(body.vx)||0,vy=Number(body.vy)||0,w=Number(body.omega)||0;return .5*(vx*vx+vy*vy)/props.invMass + .5*(w*w)/Math.max(1e-12,props.invInertia);}
  function solveVelocityContact(c){
    const {A,B,ra,rb,n,ap,bp}=c;
    if(ap.invMass===0&&bp.invMass===0)return;
    const tangent=perpV(n);
    const beforeA=kineticEnergy(A,ap),beforeB=kineticEnergy(B,bp);
    let rv=subV(pointVelocity(B,rb),pointVelocity(A,ra)),vn=dotV(rv,n),vt=dotV(rv,tangent);
    if(vn>=0&&Math.abs(vt)<1e-7)return;
    const knVec=relativeVelocityDelta(c,n),ktVec=relativeVelocityDelta(c,tangent);
    const knn=dotV(n,knVec),knt=dotV(n,ktVec),ktn=dotV(tangent,knVec),ktt=dotV(tangent,ktVec);
    const det=knn*ktt-knt*ktn;
    if(Math.abs(det)<=1e-10)return;
    const bounce=(c.restitution>0&&vn<-.75)?c.restitution:0;
    const targetN=vn<0?-bounce*vn:0;
    let jn=((targetN-vn)*ktt-knt*(-vt))/det;
    let jt=(knn*(-vt)-ktn*(targetN-vn))/det;
    if(jn<0)jn=0;
    jt=clamp(jt,-c.friction*jn,c.friction*jn);
    if(knn>1e-10)jn=Math.max(0,(targetN-vn-knt*jt)/knn);
    if(jn<=1e-12)jt=0;
    const impulse=addV(mulV(n,jn),mulV(tangent,jt));
    if(lenV(impulse)<=1e-12)return;
    applyImpulse(A,impulse,ra,-1);
    applyImpulse(B,impulse,rb,1);
    // A collision should not create kinetic energy. Numerical error in a custom solver
    // can otherwise turn repeated contacts into the “physics explosion” seen in games.
    const before=beforeA+beforeB;
    const after=kineticEnergy(A,ap)+kineticEnergy(B,bp);
    if(Number.isFinite(before)&&Number.isFinite(after)&&after>before*(1.000001)){
      const factor=Math.sqrt(Math.max(0,before*(1.000001)/(after||1)));
      for(const body of [A,B]){const props=body===A?ap:bp;if(props.invMass===0)continue;body.vx*=factor;body.vy*=factor;body.omega*=factor;}
    }
  }
  function solvePositionContacts(contacts){for(let iter=0;iter<6;iter++){let changed=false;for(const c of contacts){const fresh=collideShapes(runtimeColliderShape(c.A),runtimeColliderShape(c.B));if(!fresh)continue;c.hit=fresh;c.n=normV(fresh.normal);const total=c.ap.invMass+c.bp.invMass;if(total<=0)continue;const correction=Math.min(1.0,Math.max(fresh.penetration-0.25,0)*0.22);if(correction<=0)continue;const move=mulV(c.n,correction/total);if(c.ap.invMass){c.A.t.position[0]-=move.x*c.ap.invMass;c.A.t.position[1]-=move.y*c.ap.invMass;}if(c.bp.invMass){c.B.t.position[0]+=move.x*c.bp.invMass;c.B.t.position[1]+=move.y*c.bp.invMass;}changed=true;}if(!changed)break;}}
  function runtimeCollisionFiltersOverlap(a,b){
    const left=Array.isArray(a?.collider?.collisionFilter)?a.collider.collisionFilter:[];
    const right=Array.isArray(b?.collider?.collisionFilter)?b.collider.collisionFilter:[];
    if(!left.length||!right.length)return false;
    const set=new Set(left.map(Number).filter(Number.isInteger));
    return right.some(value=>Number.isInteger(Number(value))&&set.has(Number(value)));
  }
  function updateRuntimeCollisions(dt=1/120){const bodies=(state.runtime.bodies||[]).filter(b=>runtimeNodeVisible(b?.node));bodies.forEach(b=>b.colliding=false);const contacts=[],detected=[];const entries=[];const shapes=new Array(bodies.length),aabbs=new Array(bodies.length),props=new Array(bodies.length);for(let i=0;i<bodies.length;i++){const shape=runtimeColliderShape(bodies[i]);shapes[i]=shape;if(!shape)continue;const box=shapeAABB(shape);aabbs[i]=box;entries.push(i);}entries.sort((i,j)=>aabbs[i].l-aabbs[j].l);for(let ai=0;ai<entries.length;ai++){const i=entries[ai],A=shapes[i],aa=aabbs[i];for(let aj=ai+1;aj<entries.length;aj++){const j=entries[aj],bb=aabbs[j];if(bb.l>aa.r)break;if(aa.r<bb.l||aa.l>bb.r||aa.b<bb.t||aa.t>bb.b)continue;if(runtimeCollisionFiltersOverlap(bodies[i],bodies[j]))continue;const hit=collideShapes(A,shapes[j]);if(!hit)continue;bodies[i].colliding=true;bodies[j].colliding=true;detected.push([bodies[i],bodies[j]]);if((bodies[i].physics?.isCollider===false)||(bodies[j].physics?.isCollider===false))continue;const c=contactState(bodies[i],bodies[j],hit);if(c)contacts.push(c);}}for(let iter=0;iter<6;iter++)for(const c of contacts)solveVelocityContact(c);solvePositionContacts(contacts);for(const body of bodies){if(!Number.isFinite(body.vx))body.vx=0;if(!Number.isFinite(body.vy))body.vy=0;if(!Number.isFinite(body.omega))body.omega=0;if(Math.abs(body.vx)>100000||Math.abs(body.vy)>100000){body.vx=clamp(body.vx,-100000,100000);body.vy=clamp(body.vy,-100000,100000);}if(Math.abs(body.omega)>10000)body.omega=clamp(body.omega,-10000,10000);}return detected;}
  function drawRuntimeColliders(ctx){if(!state.runtime.debug||getEditorSettings().showCollider===false)return;for(const b of state.runtime.bodies||[]){if(!runtimeNodeVisible(b?.node))continue;const g=runtimeColliderShape(b);if(!g)continue;ctx.save();ctx.strokeStyle=b.colliding?'#ff4d4d':'#4b8dff';ctx.fillStyle=b.colliding?'rgba(255,77,77,.08)':'rgba(75,141,255,.08)';ctx.lineWidth=2;ctx.setLineDash([7,4]);ctx.beginPath();if(g.type==='Circle'){ctx.arc(g.x,g.y,g.radius,0,Math.PI*2);}else{g.vertices.forEach((v,i)=>{if(i===0)ctx.moveTo(v.x,v.y);else ctx.lineTo(v.x,v.y);});ctx.closePath();}ctx.fill();ctx.stroke();ctx.setLineDash([]);ctx.restore();}}
  function runtimeFindFolderByLabel(label){return state.runtime?.shared?.folderByLabel?.get(String(label||''))||null;}
  function runtimeFolderColliderBodies(label,bodyById=null){
    const folder=runtimeFindFolderByLabel(label);if(!folder)return [];const map=bodyById||state.runtime.bodyById,ids=[];const walk=items=>{for(const item of (Array.isArray(items)?items:[])){if(item.type==='node'){const body=map?.get(item.id);if(runtimeNodeVisible(item)&&body?.collider?.collidable!==false&&body?.collider)ids.push(body);}else if(item.type==='folder')walk(item.children);}};walk(folder.children);return ids;
  }
  function runtimeBodyRadius(body){const g=runtimeColliderShape(body);if(!g)return 0;const a=shapeAABB(g);return Math.max(a.w,a.h)*.5;}
  function pointInPolygon(p,vertices){
    let inside=false;
    for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
      const a=vertices[i],b=vertices[j],cross=((a.y>p.y)!==(b.y>p.y))&&(p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y||1e-12)+a.x);
      if(cross)inside=!inside;
    }
    return inside;
  }
  function runtimeShapeClearance(shape,p){
    if(!shape)return Infinity;
    if(shape.type==='Circle')return Math.max(0,Math.hypot(p.x-shape.x,p.y-shape.y)-shape.radius);
    if(pointInPolygon(p,shape.vertices||[]))return 0;
    const vs=shape.vertices;if(!vs||!vs.length)return Infinity;
    return polygonDistanceOnly(vs,p);
  }
  // True if the point could be within `pad` of the shape. Exact: the shape lies inside its bounding box,
  // so a point farther than `pad` from the box is farther than `pad` from the shape.
  function runtimeShapeBounds(shape){return shape._bb||(shape._bb=shapeAABB(shape));}
  function runtimeShapeWithin(shape,p,pad){
    const b=runtimeShapeBounds(shape);
    if(p.x<b.l-pad||p.x>b.r+pad||p.y<b.t-pad||p.y>b.b+pad)return false;
    return runtimeShapeClearance(shape,p)<=pad;
  }
  function runtimeSegmentHitsShape(a,b,shape,pad=0){
    if(!shape)return false;
    const steps=Math.max(3,Math.min(7,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/Math.max(24,pad+18))));
    for(let i=1;i<=steps;i++){const t=i/steps,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};if(runtimeShapeClearance(shape,p)<=pad)return true;}
    return false;
  }
  function runtimeObstacleSignature_unused(obstacles){
    return obstacles.map(o=>{const t=o.t||{};const c=o.collider||{};const tr=c.transform||{};return `${o.node?.id||''}:${Number(t.position?.[0]||0).toFixed(2)},${Number(t.position?.[1]||0).toFixed(2)},${Number(t.angle?.[0]||0).toFixed(2)},${Number(t.scale?.[0]??1).toFixed(2)},${Number(t.scale?.[1]??1).toFixed(2)}:${String(c.shapeType||'')}:${Number(tr.position?.[0]||0).toFixed(2)},${Number(tr.position?.[1]||0).toFixed(2)},${Number(tr.angle?.[0]||0).toFixed(2)},${Number(tr.scale?.[0]??1).toFixed(2)},${Number(tr.scale?.[1]??1).toFixed(2)}`}).join('|');
  }
  function runtimeFillObstacleSig(list,scratch){
    const n=list.length*11;if(!scratch||scratch.length!==n)scratch=new Float64Array(n);
    let k=0;const r=v=>Math.round(v*100);
    for(const o of list){const t=o.t||{},c=o.collider||{},tr=c.transform||{};
      scratch[k++]=r(Number(t.position?.[0]||0));scratch[k++]=r(Number(t.position?.[1]||0));scratch[k++]=r(Number(t.angle?.[0]||0));scratch[k++]=r(Number(t.scale?.[0]??1));scratch[k++]=r(Number(t.scale?.[1]??1));
      scratch[k++]=r(Number(tr.position?.[0]||0));scratch[k++]=r(Number(tr.position?.[1]||0));scratch[k++]=r(Number(tr.angle?.[0]||0));scratch[k++]=r(Number(tr.scale?.[0]??1));scratch[k++]=r(Number(tr.scale?.[1]??1));
      scratch[k++]=String(c.shapeType||'').length;}
    return scratch;
  }
  function runtimeObstacleSigChanged(ai,list,nums){
    const ids=ai.mapSigIds,old=ai.mapSigNums;
    if(!ids||!old||ids.length!==list.length||old.length!==nums.length)return true;
    for(let i=0;i<list.length;i++)if(ids[i]!==(list[i].node?.id||''))return true;
    for(let i=0;i<nums.length;i++)if(old[i]!==nums[i])return true;
    return false;
  }
  function runtimePathBlocked(a,b,obstacles,pad){
    // Only obstacles whose (padded) bounds touch the segment's bounds can block it; the rest are skipped exactly.
    const minX=Math.min(a.x,b.x)-pad,maxX=Math.max(a.x,b.x)+pad,minY=Math.min(a.y,b.y)-pad,maxY=Math.max(a.y,b.y)+pad;
    let near=null;
    for(const sh of obstacles){const bb=runtimeShapeBounds(sh);if(bb.r<minX||bb.l>maxX||bb.b<minY||bb.t>maxY)continue;(near||(near=[])).push(sh);}
    if(!near)return false;
    const d=Math.hypot(b.x-a.x,b.y-a.y),steps=Math.max(4,Math.min(96,Math.ceil(d/Math.max(6,Math.min(18,pad*.35+4)))));
    const p={x:0,y:0};
    for(let i=0;i<=steps;i++){const t=i/steps;p.x=a.x+(b.x-a.x)*t;p.y=a.y+(b.y-a.y)*t;for(const sh of near){if(runtimeShapeWithin(sh,p,pad))return true;}}
    return false;
  }
  function runtimePlanChasePath(body,target,obstacles,bodyRadius){
    const start={x:Number(body.t?.position?.[0])||0,y:Number(body.t?.position?.[1])||0};
    const goal={x:Number(target.t?.position?.[0])||0,y:Number(target.t?.position?.[1])||0};
    const pad=Math.max(2,bodyRadius+3);
    if(!obstacles.length||!runtimePathBlocked(start,goal,obstacles,pad))return[start,goal];
    let minX=Math.min(start.x,goal.x),maxX=Math.max(start.x,goal.x),minY=Math.min(start.y,goal.y),maxY=Math.max(start.y,goal.y);
    for(const sh of obstacles){const a=shapeAABB(sh);const e=pad+24;minX=Math.min(minX,a.l-e);maxX=Math.max(maxX,a.r+e);minY=Math.min(minY,a.t-e);maxY=Math.max(maxY,a.b+e);}
    const extent=Math.max(maxX-minX,maxY-minY,64),cell=Math.max(18,Math.min(64,Math.max(bodyRadius*1.75,extent/56)));
    const cols=Math.max(8,Math.min(64,Math.ceil((maxX-minX)/cell)+1)),rows=Math.max(8,Math.min(64,Math.ceil((maxY-minY)/cell)+1));
    const ox=minX,oy=minY;
    const idx=(x,y)=>y*cols+x;
    const points=new Array(cols*rows);const blocked=new Uint8Array(cols*rows);
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      const p={x:ox+x*cell,y:oy+y*cell};points[idx(x,y)]=p;for(const sh of obstacles){if(runtimeShapeWithin(sh,p,pad)){blocked[idx(x,y)]=1;break;}}
    }
    function nearestFree(p,force=false){
      let bx=clamp(Math.round((p.x-ox)/cell),0,cols-1),by=clamp(Math.round((p.y-oy)/cell),0,rows-1),best=null;
      for(let r=0;r<Math.max(cols,rows);r++)for(let yy=Math.max(0,by-r);yy<=Math.min(rows-1,by+r);yy++)for(let xx=Math.max(0,bx-r);xx<=Math.min(cols-1,bx+r);xx++){
        const id=idx(xx,yy),q=points[id];if(!force&&blocked[id])continue;const d=(q.x-p.x)*(q.x-p.x)+(q.y-p.y)*(q.y-p.y);if(!best||d<best.d)best={x:xx,y:yy,d};
      }
      return best;
    }
    const s=nearestFree(start,true),g=nearestFree(goal,false)||nearestFree(goal,true);if(!s||!g)return[start,goal];
    // Binary min-heap ordered by (f, insertion order), which pops in exactly the order the old
    // "stable sort then shift" produced, without re-sorting the whole list on every pop.
    const heap=[];let seq=0;
    const less=(a,b)=>a.f<b.f||(a.f===b.f&&a.q<b.q);
    const hpush=n=>{n.q=seq++;let i=heap.length;heap.push(n);while(i>0){const par=(i-1)>>1;if(!less(heap[i],heap[par]))break;const t=heap[i];heap[i]=heap[par];heap[par]=t;i=par;}};
    const hpop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;for(;;){const l=i*2+1,r=l+1;let m=i;if(l<heap.length&&less(heap[l],heap[m]))m=l;if(r<heap.length&&less(heap[r],heap[m]))m=r;if(m===i)break;const t=heap[i];heap[i]=heap[m];heap[m]=t;i=m;}}return top;};
    hpush({x:s.x,y:s.y,g:0,f:Math.hypot(g.x-s.x,g.y-s.y)});const came=new Map(),cost=new Map([[idx(s.x,s.y),0]]),closed=new Set();
    const dirs=[[-1,0,1],[1,0,1],[0,-1,1],[0,1,1],[-1,-1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[1,1,Math.SQRT2]];
    let goalId=idx(g.x,g.y);
    while(heap.length){const cur=hpop(),cid=idx(cur.x,cur.y);if(closed.has(cid))continue;closed.add(cid);if(cid===goalId)break;
      for(const [dx,dy,m] of dirs){const nx=cur.x+dx,ny=cur.y+dy;if(nx<0||ny<0||nx>=cols||ny>=rows)continue;const nid=idx(nx,ny);if(closed.has(nid)||blocked[nid])continue;if(dx&&dy&&(blocked[idx(cur.x+dx,cur.y)]||blocked[idx(cur.x,cur.y+dy)]))continue;const a=points[cid],b=points[nid];const abx={x:(a.x+b.x)*.5,y:(a.y+b.y)*.5},ab1={x:a.x+(b.x-a.x)*.25,y:a.y+(b.y-a.y)*.25},ab3={x:a.x+(b.x-a.x)*.75,y:a.y+(b.y-a.y)*.75};let edgeBlocked=false;for(const sh of obstacles){if(runtimeShapeWithin(sh,ab1,pad)||runtimeShapeWithin(sh,abx,pad)||runtimeShapeWithin(sh,ab3,pad)){edgeBlocked=true;break;}}if(edgeBlocked)continue;const ng=cur.g+m;if(ng>=(cost.get(nid)??Infinity))continue;cost.set(nid,ng);came.set(nid,cid);hpush({x:nx,y:ny,g:ng,f:ng+Math.hypot(g.x-nx,g.y-ny)});}
    }
    if(!came.has(goalId)&&goalId!==idx(s.x,s.y))return[start,goal];
    const ids=[];let at=goalId;ids.push(at);while(at!==idx(s.x,s.y)){at=came.get(at);if(at==null)return[start,goal];ids.push(at);}ids.reverse();
    const raw=ids.map(id=>points[id]);raw[0]=start;raw[raw.length-1]=goal;
    const smooth=[raw[0]];let i=0;while(i<raw.length-1){let j=raw.length-1;for(;j>i+1;j--)if(!runtimePathBlocked(raw[i],raw[j],obstacles,pad))break;smooth.push(raw[j]);i=j;}
    return smooth;
  }
  function runtimeSteeringForAI(body,ai,dt,bodyById){
    if(!body?.physics||!ai)return null;
    const target=bodyById.get(ai.targetId);if(!target)return null;
    const speed=Math.max(0,Number(ai.speed)||0);if(speed<=0)return{x:0,y:0,face:null};
    const pos={x:Number(body.t?.position?.[0])||0,y:Number(body.t?.position?.[1])||0};
    const targetPos={x:Number(target.t?.position?.[0])||0,y:Number(target.t?.position?.[1])||0};
    const bodyRadius=runtimeBodyRadius(body),obstacleBodies=runtimeFolderColliderBodies(ai.map,bodyById).filter(o=>o!==body&&o!==target),obstacles=obstacleBodies.map(runtimeColliderShape).filter(Boolean);
    if(ai.kind!=='chase'){
      const base=normV(subV(pos,targetPos));
      return{x:base.x*speed,y:base.y*speed,face:base};
    }
    const targetMoved=Math.hypot(targetPos.x-(ai.lastTargetX??targetPos.x),targetPos.y-(ai.lastTargetY??targetPos.y));
    ai._sigScratch=runtimeFillObstacleSig(obstacleBodies,ai._sigScratch);const sigNums=ai._sigScratch;
    const cellHint=Math.max(24,bodyRadius*2+18),now=performance.now();
    if(!ai.path||!ai.path.length||now-(ai.lastPlanAt||0)>260||targetMoved>cellHint||runtimeObstacleSigChanged(ai,obstacleBodies,sigNums)){
      ai.path=runtimePlanChasePath(body,target,obstacles,bodyRadius);ai.pathIndex=ai.path.length>1?1:0;ai.lastPlanAt=now;ai.lastTargetX=targetPos.x;ai.lastTargetY=targetPos.y;ai.mapSigNums=Float64Array.from(sigNums);ai.mapSigIds=obstacleBodies.map(o=>o.node?.id||'');
    }
    while(ai.pathIndex<ai.path.length-1&&Math.hypot(ai.path[ai.pathIndex].x-pos.x,ai.path[ai.pathIndex].y-pos.y)<=Math.max(10,bodyRadius*.7+10))ai.pathIndex++;
    let waypoint=ai.path[Math.min(ai.pathIndex,ai.path.length-1)]||targetPos;
    if(runtimePathBlocked(pos,waypoint,obstacles,Math.max(2,bodyRadius+3))){ai.path=null;ai.lastPlanAt=now;return{x:0,y:0,face:null};}
    const dir=normV(subV(waypoint,pos));return{x:dir.x*speed,y:dir.y*speed,face:dir};
  }
  function runtimeApproachVelocity(body,desired,dt,maxAccel){
    const cvx=Number(body.vx)||0,cvy=Number(body.vy)||0,dx=desired.x-cvx,dy=desired.y-cvy,d=Math.hypot(dx,dy);if(d<1e-6)return{x:desired.x,y:desired.y};
    const step=Math.min(d,Math.max(1,maxAccel)*Math.max(0,dt));return{x:cvx+dx*(step/d),y:cvy+dy*(step/d)};
  }
  function runtimeAngleApproach(body,face,dt){
    if(body.physics?.fixedRotation){body.omega=0;return;}
    if(!face||(!face.x&&!face.y))return;
    const targetDeg=Math.atan2(face.y,face.x)*180/Math.PI,currentDeg=Number(body.t?.angle?.[0])||0,delta=((targetDeg-currentDeg+540)%360)-180;
    const maxTurn=720,turnAccel=2400,desiredOmega=clamp(delta/Math.max(0.06,dt),-maxTurn,maxTurn),omega=Number(body.omega)||0,od=desiredOmega-omega,step=Math.min(Math.abs(od),turnAccel*Math.max(0,dt));body.omega=omega+(od<0?-step:step);
  }
  function updateRuntimeMovementControllers(dt){
    const bodyById=state.runtime.bodyById||new Map();
    Object.entries(state.runtime.followTargets||{}).forEach(([ownerId,info])=>{const owner=bodyById.get(ownerId),target=bodyById.get(info?.targetId);if(!owner||!target||!runtimeNodeVisible(owner.node)||!runtimeNodeVisible(target.node)||!owner.physics)return;const speed=Math.max(0,Number(info.speed)||0),dx=(Number(target.t?.position?.[0])||0)-(Number(owner.t?.position?.[0])||0),dy=(Number(target.t?.position?.[1])||0)-(Number(owner.t?.position?.[1])||0),d=Math.hypot(dx,dy);const desired=d<=Math.max(2,speed*dt)?{x:0,y:0}:{x:dx/d*speed,y:dy/d*speed};const accel=Math.max(120,speed*8);const v=runtimeApproachVelocity(owner,desired,dt,accel);owner.vx=v.x;owner.vy=v.y;if(d>1e-6)runtimeAngleApproach(owner,{x:dx,y:dy},dt);else if(owner.physics.fixedRotation)owner.omega=0;});
    Object.entries(state.runtime.aiTargets||{}).forEach(([ownerId,ai])=>{const owner=bodyById.get(ownerId);if(!owner||!owner.physics)return;const steer=runtimeSteeringForAI(owner,ai,dt,bodyById);if(!steer)return;owner.vx=steer.x;owner.vy=steer.y;if(!owner.physics.fixedRotation&&steer.face)owner.t.angle[0]=Math.atan2(steer.face.y,steer.face.x)*180/Math.PI;});
  }
  function runtimeLocalVariablesForScene(scene){
    const out=Object.create(null);
    runtimeAllNodes(scene).forEach(({node})=>{
      if(node?.type==='node')out[node.id]=runtimeClone(state.localVarsByNode?.[node.id]||[]);
    });
    return out;
  }
  function resetRuntimeScene(scene,runUnload=true){
    const rt=state.runtime;if(!rt||!scene)return false;
    if(runUnload)runRuntimeUnloadScripts();
    closeRuntimeTextInput();
    runtimeStopAudio();

    const sceneClone=runtimeClone(scene);
    ensureSceneCamera(sceneClone);
    const hydrated=hydrateRuntimeVariables(sceneClone.id);
    const dynamicScriptsByNode=Object.create(null);
    const dynamicConnectionsByNode=Object.create(null);
    runtimeAllNodes(sceneClone).filter(({node})=>node.type==='node').forEach(({node})=>{
      dynamicScriptsByNode[node.id]=runtimeClone(state.script.nodesByNode[node.id]||[]);
      dynamicConnectionsByNode[node.id]=runtimeClone(state.script.connectionsByNode[node.id]||[]);
    });

    const savedStates=rt.savedStates||Object.create(null);
    const debug=!!rt.debug;
    const output=Array.isArray(rt.output)?rt.output:[];
    const outputOpen=!!rt.outputOpen;
    const mic=rt.mic||{enabled:false,decibel:-100,speech:'',stream:null,audioContext:null,source:null,analyser:null,buffer:null,speechRecognition:null,speechActive:false,pickupActive:false};
    const audioContextState=runtimeAudioContext;
    const audioMasterState=runtimeAudioMaster;

    rt.running=true;
    rt.runtimeFailed=false;
    rt.debug=debug;
    rt.scene=sceneClone;
    rt.sceneId=sceneClone.id;
    rt.pendingSceneId='';
    rt.pendingSceneRequest=null;
    rt.bodies=[];
    rt.physicsBodies=[];
    rt.renderBodies=[];
    rt.renderOrderDirty=false;
    rt.nodeEntries=[];
    rt.nodeList=[];
    rt.nodeById=new Map();
    rt.bodyById=new Map();
    rt.parentById=new Map();
    rt.numericIds=new Set();
    rt.nextNumericId=1;
    rt.scriptById=new Map();
    rt.scriptOwnerById=new Map();
    rt.eventScriptsByName=new Map();
    rt.eventScriptsByNode=new Map();
    rt.routesByScriptOutput=new Map();
    rt.defByName=new Map();
    rt.compiledScriptById=new Map();
    rt.compiledPlanByNode=new Map();
    rt.compiledPlanCache=new Map();
    rt.compiledRunnerCache=new Map();
    rt.expressionCache=new Map();
    rt.contextByNode=new Map();
    rt.scriptStartById=new Map();
    rt.valueTickPool=[];rt.valueTickCompactCounter=0;rt.nextValueTickSessionId=1;rt.fixedTickCounter=0;rt.inOnTickDispatch=false;rt.liveChangedScripts=new Set();rt.activeValueTickRegistration=null;rt.activeValueTickSlot=null;rt.reactiveBindings=new Set();rt.dirtyReactiveBindings=new Set();rt.reactiveBindingIndex=new Map();rt.liveContextByNode=new Map()
    rt.variableMaps={global:new Map(),server:new Map(),scene:new Map(),local:new Map()};
    rt.activeSceneVariableOverlayMap=null;
    rt.activeSceneVariableOverlayIndexMap=null;
    rt.activeSceneVariableOverlayDirty=[];
    rt.activeSceneVariableOverlayBase=null;
    rt.executionPool={stackPc:[],stackNode:[],top:0,maxOps:20000};
    rt.shared=null;
    rt.pendingOnLoad=[];
    rt.renderCtx=null;
    rt.renderCanvas=null;
    rt.renderSurface=null;
    rt.camera=runtimeCameraFromScene(sceneClone);
    rt.timers=[];
    rt.intervalStates=Object.create(null);
    rt.signalQueue=[];
    rt.audio=[];
    rt.output=output;
    rt.outputOpen=outputOpen;
    rt.fps=0;
    rt.fpsFrames=0;
    rt.fpsWindowStart=performance.now();
    rt.debugLastDraw=0;
    rt.lastError='';
    rt.globalVariables=hydrated.globalVariables;
    rt.sceneVariablesByScene=hydrated.sceneVariablesByScene;
    rt.localVarsByNode=hydrated.localVarsByNode;
    rt.inputs={};
    rt.events={key:createRuntimeKeyEventState(),lastKey:''};
    rt.mic=mic;
    rt.dynamicScriptsByNode=dynamicScriptsByNode;
    rt.dynamicConnectionsByNode=dynamicConnectionsByNode;
    rt.followTargets=Object.create(null);
    rt.aiTargets=Object.create(null);
    rt.savedStates=savedStates;
    rt.activeCollisionPairs=new Set();
    rt.activeCollisionPairMap=new Map();
    rt.frameCollisionPairs=new Map();
    rt.activeInputPointers?.clear?.();
    rt.joysticks=sceneJoysticks(sceneClone).map(j=>({variable:j.variable,distance:0,angle:0,value_x:0,value_y:0}));
    rt.joystickDefs=sceneJoysticks(sceneClone);
    rt.activeJoystickPointers={};
    rt.particles=[];
    rt.particleGroups=[];
    rt.nextParticleRenderSerial=1;
    runtimeAudioContext=audioContextState;
    runtimeAudioMaster=audioMasterState;

    rt.bodies=buildRuntimeState(sceneClone);
    runtimeRebuildCaches();
    updateRuntimeCamera(0);
    if(runtimeOutputRestore)runtimeOutputRestore();
    installRuntimeOutputCapture();
    runtimeWarmParticleAssets();
    runRuntimeSceneScripts();
    runtimeWarmAudioAssets();
    return true;
  }
  function stepRuntime(dt){const now=performance.now();if(state.runtime.pendingSceneId){const pending=state.runtime.pendingSceneId;state.runtime.pendingSceneId='';state.runtime.pendingSceneRequest=null;const next=state.scenes.find(s=>s.id===pending);if(next)resetRuntimeScene(next,true);}
    updateRuntimeMic();
    state.runtime.fixedTickCounter=(Number(state.runtime.fixedTickCounter)||0)+1;
    // Refresh held input state before value evaluators and onTick read ctx.inputs.
    if(state.runtime.running)dispatchRuntimeInputStateEvents();
    // Persistent ctx.ontick values run in the same fixed-step clock as onTick.
    // They are value evaluators, not ScriptNode dispatches.
    if(state.runtime.running)runtimeRunValueTickPool();
    if(state.runtime.running)dispatchRuntimeEvent('onTick','tick',{delta:dt,time:now});
    updateRuntimeAnimations(dt);
    processRuntimeSpawnQueue(16);
    updateRuntimeParticles(dt);
    const activePhysics=(state.runtime.physicsBodies||[]).filter(body=>runtimeNodeVisible(body?.node));
    const activeJoints=(state.runtime.joints||[]).filter(j=>runtimeNodeVisible(j?.bodyA?.node)&&runtimeNodeVisible(j?.bodyB?.node));
    const physicsCount=activePhysics.length;
    const touchDevice=('ontouchstart' in window)||Number(navigator.maxTouchPoints||0)>0;
    const lowPower=Number(navigator.hardwareConcurrency||8)<=4;
    const substeps=touchDevice?(lowPower?1:Math.min(2,physicsCount>40?1:2)):(physicsCount>40?1:2);
    const subDt=dt/substeps;
    // Collect contacts across every physics substep, then compare once per
    // rendered frame. Contact solvers can separate/re-touch bodies by tiny
    // amounts between substeps; treating each substep as a full frame caused
    // repeated Falsy exits while objects were still visibly colliding.
    state.runtime.frameCollisionPairs=new Map();
    for(let sub=0;sub<substeps;sub++){
      updateRuntimeMovementControllers(subDt);
      if(window.UIXRuntimeEngine?.stepPhysics) window.UIXRuntimeEngine.stepPhysics(activePhysics,subDt,pairs=>queueRuntimeCollisionPairs(pairs),activeJoints);
      else queueRuntimeCollisionPairs(updateRuntimeCollisions(subDt));
    }
    flushRuntimeCollisionEvents();
    processRuntimeTimers(now);updateRuntimeCamera(dt);clearRuntimeKeyEvents();}
  function runtimeCameraFromScene(scene){const cam=clone(ensureSceneCamera(scene));const baseX=Number(cam.transform.position?.[0]||0),baseY=Number(cam.transform.position?.[1]||0),baseAngle=Number(cam.transform.angle?.[0]||0);return {x:baseX,y:baseY,baseX,baseY,baseAngle,angle:baseAngle,enabled:!!cam.enabled,followId:cam.followId,followAnimation:cam.animation,speed:Number(cam.speed)||0,scale:Number(cam.scale)||1,aspectRatio:normalizeCameraAspect(cam.aspectRatio),bgColor:cam.bgColor,horizontal:Number(cam.horizontal)||0,vertical:Number(cam.vertical)||0};}
  function runtimeFollowTarget(){const id=state.runtime.camera?.followId;if(!id||id==='this'||id==='This')return null;const body=state.runtime.bodyById?.get(id);return body?body.t:null;}
  function updateRuntimeCamera(dt){
    const cam=state.runtime.camera;if(!cam)return;
    const target=runtimeFollowTarget();
    const baseX=Number(cam.baseX||0),baseY=Number(cam.baseY||0);
    const tx=(target?Number(target.position?.[0]||0):baseX)+Number(cam.horizontal||0);
    const ty=(target?Number(target.position?.[1]||0):baseY)+Number(cam.vertical||0);
    const speed=Math.max(0,Number(cam.speed)||0);
    const mode=CAMERA_ANIMATIONS.includes(cam.followAnimation)?cam.followAnimation:'Smooth';
    if(mode==='Quick'||speed<=0){cam.x=tx;cam.y=ty;}
    else {
      const raw=clamp(1-Math.exp(-speed*Math.max(0,dt)/100),0,1);
      const eased=mode==='Linear'?raw
        :mode==='Ease In'?raw*raw
        :mode==='Ease Out'?1-(1-raw)*(1-raw)
        :mode==='Ease In Out'?raw*raw*(3-2*raw)
        :mode==='Sine In'?1-Math.cos((raw*Math.PI)/2)
        :mode==='Sine Out'?Math.sin((raw*Math.PI)/2)
        :mode==='Sine In Out'?-(Math.cos(Math.PI*raw)-1)/2
        :mode==='Back In Out'?(raw<.5?((Math.pow(2*raw,2)*((1.70158*1.525+1)*2*raw-1.70158*1.525))/2):((Math.pow(2*raw-2,2)*((1.70158*1.525+1)*(raw*2-2)+1.70158*1.525)+2)/2))
        :raw;
      cam.x+=(tx-cam.x)*eased;cam.y+=(ty-cam.y)*eased;
    }
    cam.angle=Number(cam.baseAngle||0);
  }
  function hydrateRuntimeVariables(sceneId){
    const scene=state.scenes.find(s=>s.id===sceneId)||currentScene();
    return {
      globalVariables:runtimeClone(state.globalVariables||[]),
      serverVariables:runtimeClone(state.serverVariables||[]),
      sceneVariablesByScene:Object.fromEntries(state.scenes.map(s=>[s.id,runtimeClone(sceneVariableList(s))])),
      localVarsByNode:runtimeLocalVariablesForScene(scene)
    };
  }
  let runtimeLast=0,runtimeFrame=0,runtimeAccumulator=0,runtimeFrameCounter=0;

  function scriptNodeDefinition(name){
    const runtimeDef=state.runtime?.defByName?.get(String(name||''));
    return runtimeDef || scriptNodes.find(def=>def && def.name===name) || null;
  }
  function runtimeScriptList(nodeId){
    const list=state.runtime?.dynamicScriptsByNode?.[nodeId];
    return Array.isArray(list)?list:[];
  }
  function runtimeConnectionList(){
    const list=state.runtime?.dynamicConnectionsByNode?.[state.runtime?.sceneId];
    return Array.isArray(list)?list:[];
  }
  function runtimeConnectionsForNode(nodeId){
    const all=state.runtime?.dynamicConnectionsByNode?.[state.runtime?.sceneId];
    if(Array.isArray(all))return all;
    const out=[];
    Object.values(state.runtime?.dynamicConnectionsByNode||{}).forEach(list=>{if(Array.isArray(list))out.push(...list.filter(c=>c.from===nodeId||c.to===nodeId));});
    return out;
  }
  function runtimeFindScriptConnection(nodeId,outputId){
    for(const list of Object.values(state.runtime?.dynamicConnectionsByNode||{})){
      if(!Array.isArray(list))continue;
      const hit=list.find(c=>c.from===nodeId&&c.output===outputId);
      if(hit)return hit;
    }
    return null;
  }
  function runtimeExpressionKey(source,type){return `${String(type||'str')}|${String(source??'')}`;}
  function runtimeRewriteOntickCurrentValueParameter(source){
    const text=String(source??'');
    if(!text.includes('ctx.ontick.exec')||!(/\bthis\b/.test(text)))return text;
    const edits=[];
    const call=/ctx\.ontick\.exec\s*\(/g;
    let match;
    while((match=call.exec(text))){
      const open=text.indexOf('(',match.index+match[0].lastIndexOf('('));
      if(open<0)continue;
      let p=open+1;while(/\s/.test(text[p]||''))p++;
      let paramStart=p,paramEnd=p;
      if(text.startsWith('this',p)&&!/[\w$]/.test(text[p+4]||'')){
        paramEnd=p+4;
      }else if(text[p]==='('){
        let q=p+1;while(/\s/.test(text[q]||''))q++;
        if(text.startsWith('this',q)&&!/[\w$]/.test(text[q+4]||'')){
          q+=4;while(/\s/.test(text[q]||''))q++;
          if(text[q]===')')paramEnd=q+1;
        }
      }
      if(paramEnd===paramStart)continue;
      let arrow=paramEnd;while(/\s/.test(text[arrow]||''))arrow++;
      if(text.slice(arrow,arrow+2)!=='=>')continue;
      const close=findCallEnd(text,open);
      if(close<0)continue;
      const bodyStart=arrow+2;
      const body=text.slice(bodyStart,close);
      edits.push({start:paramStart,end:paramEnd,value:'__node2dCurrentValue'});
      edits.push({start:bodyStart,end:close,value:replaceCurrentValueIdentifiers(body)});
      call.lastIndex=close+1;
    }
    if(!edits.length)return text;
    let result=text;
    edits.sort((a,b)=>b.start-a.start);
    for(const edit of edits)result=result.slice(0,edit.start)+edit.value+result.slice(edit.end);
    return result;

    function findCallEnd(source,open){
      let depth=0,quote='',lineComment=false,blockComment=false,escape=false;
      for(let i=open;i<source.length;i++){
        const ch=source[i],next=source[i+1];
        if(lineComment){if(ch==='\n')lineComment=false;continue;}
        if(blockComment){if(ch==='*'&&next==='/'){blockComment=false;i++;}continue;}
        if(quote){if(escape){escape=false;continue;}if(ch==='\\'){escape=true;continue;}if(ch===quote)quote='';continue;}
        if(ch==='/'&&next==='/'){lineComment=true;i++;continue;}
        if(ch==='/'&&next==='*'){blockComment=true;i++;continue;}
        if(ch==='"'||ch==="'"||ch==='`'){quote=ch;continue;}
        if(ch==='(')depth++;
        else if(ch===')'&&--depth===0)return i;
      }
      return -1;
    }
    function replaceCurrentValueIdentifiers(source){
      let out='',quote='',lineComment=false,blockComment=false,escape=false;
      for(let i=0;i<source.length;){
        const ch=source[i],next=source[i+1];
        if(lineComment){out+=ch;i++;if(ch==='\n')lineComment=false;continue;}
        if(blockComment){out+=ch;i++;if(ch==='*'&&next==='/'){out+='/';i++;blockComment=false;}continue;}
        if(quote){out+=ch;i++;if(escape){escape=false;continue;}if(ch==='\\'){escape=true;continue;}if(ch===quote)quote='';continue;}
        if(ch==='/'&&next==='/'){out+='//';i+=2;lineComment=true;continue;}
        if(ch==='/'&&next==='*'){out+='/*';i+=2;blockComment=true;continue;}
        if(ch==='"'||ch==="'"||ch==='`'){quote=ch;out+=ch;i++;continue;}
        if(source.startsWith('this',i)&&!/[\w$]/.test(source[i-1]||'')&&!/[\w$]/.test(source[i+4]||'')&&source[i-1]!=='.'){
          out+='__node2dCurrentValue';i+=4;continue;
        }
        out+=ch;i++;
      }
      return out;
    }
  }

  function runtimeRewriteOntickBreakStatements(source){
    let text=runtimeRewriteOntickCurrentValueParameter(source);
    if(!text.includes('ctx.ontick.exec')||!/\bbreak\s*;/.test(text))return text;
    const out=[];let i=0;
    while(i<text.length){
      const hit=text.indexOf('ctx.ontick.exec',i);
      if(hit<0){out.push(text.slice(i));break;}
      out.push(text.slice(i,hit));
      let p=hit+'ctx.ontick.exec'.length;
      while(p<text.length&&/\s/.test(text[p]))p++;
      if(text[p]!=='('){out.push(text.slice(hit,p));i=p;continue;}
      let depth=0,q=null,esc=false,arrow=-1,bodyStart=-1;
      for(;p<text.length;p++){
        const ch=text[p];
        if(q){if(esc)esc=false;else if(ch==='\\')esc=true;else if(ch===q)q=null;continue;}
        if(ch==='"'||ch==="'"||ch==='`'){q=ch;continue;}
        if(ch==='(')depth++;
        else if(ch===')'){depth--;if(depth===0){out.push(rewriteCallbackBody(text.slice(hit,p+1),bodyStart,arrow,hit));i=p+1;break;}}
        else if(ch==='='&&text[p+1]==='>'&&arrow<0){arrow=p;}
        else if(arrow>=0&&ch==='{'&&bodyStart<0){bodyStart=p;}
      }
      if(i<=hit){out.push(text.slice(hit));break;}
    }
    return out.join('');
    function rewriteCallbackBody(chunk,bs,ar,offset){
      if(bs<0||ar<0)return chunk;
      const localStart=bs-offset;
      if(localStart<0||localStart>=chunk.length)return chunk;
      const prefix=chunk.slice(0,localStart+1),body=chunk.slice(localStart+1,-1),suffix=chunk.slice(-1);
      return prefix+body.replace(/\bbreak\s*;/g,'return __NODE2D_ONTICK_BREAK__;')+suffix;
    }
  }

  function runtimeCompileExpression(source,type='str'){
    const rt=state.runtime,text=String(source??'');
    if(!text.trim())return null;
    rt.expressionCache ||= new Map();
    const rewritten=runtimeRewriteOntickBreakStatements(text);
    const key=runtimeExpressionKey(rewritten,type);
    const cached=rt.expressionCache.get(key);
    if(cached)return cached;
    const compiled={fn:null,error:null,text,type};
    try{
      validateIIFEExpressionSource(text);
      validateRuntimeExpressionSafety(rewritten);
      compiled.fn=Function('ctx','Math','scriptHere','__NODE2D_ONTICK_BREAK__',`"use strict"; return (${rewritten});`);
      compiled.source=rewritten;
    }catch(error){
      compiled.error=error;
    }
    rt.expressionCache.set(key,compiled);
    return compiled;
  }
  function runtimeValidateExpressionValue(value,type){
    value=runtimeUnwrapReactiveValue(value);
    if(value===null)return null;
    if(type==='int'||type==='number'){
      if(typeof value!=='number'||!Number.isFinite(value))throw new Error(`Type error: ${type} requires a finite number`);
      return value;
    }
    if(type==='bool'){
      if(typeof value!=='boolean')throw new Error('Type error: bool requires true or false');
      return value;
    }
    if(type==='col'){
      if(typeof value!=='string')throw new Error('Type error: col requires a color string');
      parseColor(value);return value;
    }
    if(type==='selector'){
      if(typeof value!=='string')throw new Error('Type error: selector requires a string');
      return value;
    }
    if(type==='list'){
      if(!Array.isArray(value))throw new Error('Type error: list requires an array');
      return value;
    }
    return String(value);
  }
  // Values of a ScriptNode are keyed by input name. createParticles has the same input names once per
  // particle state, so those get a "p<N>." prefix to stay independent of each other.
  function runtimeScriptSpecName(sn,item){
    const entry=item.entry;
    if(sn?.defName==='createParticles'){
      const dot=String(item.path).indexOf('.');
      if(dot>0){
        const base=window.UIXScriptNodes?.particleStateBase??4,head=Number(String(item.path).slice(0,dot));
        if(Number.isFinite(head)&&head>=base)return `p${head-base+1}.${entry.name}`;
      }
    }
    return entry.name;
  }
  function runtimeCompileScriptDescriptor(sn){
    const rt=state.runtime;
    if(!sn?.id)return null;
    const cached=rt.compiledScriptById?.get(sn.id);
    if(cached){
      const currentValues=sn.values;
      const currentExpressions=sn.expressions;
      const currentExpressionKeys=Object.keys(currentExpressions||{}).sort();
      const currentFirst=flattenEditor(currentValues||[])[0]?.entry;
      const currentEventType=currentFirst?.type==='selector'?String(currentFirst?.name||''):'';
      const currentEventSelected=currentFirst?.type==='selector'?String(currentFirst?.selected??''):'';
      let fresh=cached.valuesRoot===currentValues&&cached.expressionsRoot===currentExpressions&&Array.isArray(cached.specs);
      if(fresh&&JSON.stringify(cached.expressionKeys||[])!==JSON.stringify(currentExpressionKeys))fresh=false;
      if(fresh&&String(cached.eventFilter?.type||'')!==currentEventType)fresh=false;
      if(fresh&&String(cached.eventFilter?.selected??'')!==currentEventSelected)fresh=false;
      if(fresh){
        for(const spec of cached.specs){
          if(spec.kind!=='expr')continue;
          const current=String(currentExpressions?.[spec.path]??'');
          if(current!==spec.source){fresh=false;break;}
        }
      }
      if(fresh)return cached;
      rt.compiledScriptById.delete(sn.id);
    }
    const def=scriptNodeDefinition(sn.defName);
    const expressionMap=sn.expressions||{};
    const specs=[];
    const flat=flattenEditor(sn.values||[]);
    for(const item of flat){
      const entry=item.entry;
      if(!entry)continue;
      const specName=runtimeScriptSpecName(sn,item);
      const hasExpression=Object.prototype.hasOwnProperty.call(expressionMap,item.path);
      if(hasExpression){
        const source=String(expressionMap[item.path]??'');
        const compiled=runtimeCompileExpression(source,entry.type);
        // liveInstance nodes (createParticles) never share a live slot: each execution owns its own.
        let liveSlot=def?.liveInstance?null:(entry?.[VALUE_TICK_SLOT]||null);
        if(liveSlot&&String(liveSlot.source??'')!==source){
          runtimeDeactivateValueTickSlot(liveSlot);
          try{delete entry[VALUE_TICK_SLOT];}catch{try{entry[VALUE_TICK_SLOT]=null;}catch{}}
          liveSlot=null;
        }
        specs.push({kind:'expr',name:specName,type:entry.type,path:item.path,source,compiled,fallback:entry.value,entry,liveSlot});
      }else if(entry.type==='selector'){
        if(Object.prototype.hasOwnProperty.call(entry,'selected')){
          specs.push({kind:'const',name:specName,value:entry.selected,entry,sourceKey:'selected'});
        }else{
          specs.push({kind:'selector',name:specName,type:entry.type,valueFn:entry.value,entry});
        }
      }else{
        specs.push({kind:'const',name:specName,value:entry.value,entry,sourceKey:'value'});
      }
    }
    const first=flat[0]?.entry;
    const eventFilter=first?.type==='selector'?{type:first.name,selected:first.selected??''}:null;
    const keySpec=specs.map(x=>({k:x.kind,n:x.name,t:x.type,v:x.kind==='const'?x.value:x.kind==='expr'?x.source:(typeof x.valueFn==='function'?'@fn':'@arr')}));
    const desc={
      id:sn.id,
      sn,
      def,
      specs,
      values:Object.create(null),
      reuseValues:def?.func?.constructor?.name!=='AsyncFunction'&&!specs.some(spec=>spec.kind==='expr'&&expressionUsesAsync(spec.source||'')),
      liveSlotCount:0,
      nodeId:null,
      eventFilter,
      valuesRoot:sn.values,
      expressionsRoot:sn.expressions,
      expressionKeys:Object.keys(expressionMap).sort(),
      signature:JSON.stringify({def:def?.name||sn.defName,spec:keySpec})
    };
    rt.compiledScriptById.set(sn.id,desc);
    return desc;
  }
  function runtimeFillCompiledValues(desc,node,ctx){
    if(desc&&node)desc.nodeId=String(node.id||'');
    const values=desc.reuseValues?desc.values:Object.create(null);
    if(!desc.reuseValues)desc.values=values;
    const specs=desc.specs;
    const expressionMap=desc.sn?.expressions||{};
    const pending=[];
    for(let i=0;i<specs.length;i++){
      const spec=specs[i];
      if(spec.kind==='const'){
        values[spec.name]=spec.entry ? spec.entry[spec.sourceKey||'value'] : spec.value;
        continue;
      }
      if(spec.kind==='selector'){
        try{
          const raw=typeof spec.valueFn==='function'?spec.valueFn(ctx):Array.isArray(spec.valueFn)?spec.valueFn:[];
          const arr=Array.isArray(raw)?raw.map(v=>String(v)):[];
          const current=spec.entry&&Object.prototype.hasOwnProperty.call(spec.entry,'selected')?String(spec.entry.selected??''):'';
          values[spec.name]=current&&arr.includes(current)?current:(current&&!arr.length?current:(arr[0]??''));
        }catch(error){
          values[spec.name]='';
          state.runtime.lastError=String(error?.message||error);
        }
        continue;
      }
      try{
        const currentSource=String(expressionMap[spec.path]??'');
        if(currentSource!==spec.source){
          spec.source=currentSource;
          spec.compiled=runtimeCompileExpression(currentSource,spec.type);
          runtimeDeactivateValueTickSlot(spec.liveSlot);
          if(spec.entry){try{delete spec.entry[VALUE_TICK_SLOT];}catch{try{spec.entry[VALUE_TICK_SLOT]=null;}catch{}}}
          spec.liveSlot=null;
        }
        if(!currentSource){
          values[spec.name]=spec.entry?.value ?? spec.fallback;
          continue;
        }

        // liveInstance ScriptNodes (createParticles) get a brand new live slot on every execution, so
        // each created object keeps its own ctx.ontick state instead of sharing one with earlier calls.
        const instanced=!!desc.def?.liveInstance;
        // A value registered through ctx.ontick.exec is evaluated by the
        // dedicated value pool. The ScriptNode must not re-evaluate it.
        if(spec.liveSlot&&!instanced){
          const slot=spec.liveSlot;
          if(!Object.prototype.hasOwnProperty.call(values,'__liveSlots'))Object.defineProperty(values,'__liveSlots',{configurable:true,enumerable:false,writable:true,value:Object.create(null)});
          values.__liveSlots[spec.name]=slot;
          values[spec.name]=runtimeMakeReactiveValue(slot);
          continue;
        }

        if(!spec.compiled?.fn)throw spec.compiled?.error||new Error('Expression compile failed');
        const previousLive=state.runtime.activeValueTickSlot;
        const previousRegistration=state.runtime.activeValueTickRegistration;
        const registration={type:spec.type,spec,desc,node,ctx,phase:'initial',slot:null,callIndex:0,stopRequested:false,instance:instanced};
        state.runtime.activeValueTickRegistration=registration;
        state.runtime.activeValueTickSlot=null;
        let value;
        try{value=spec.compiled.fn(ctx,Math,ctx?.scriptHere,RUNTIME_ONTICK_BREAK);}finally{
          state.runtime.activeValueTickRegistration=previousRegistration;
          state.runtime.activeValueTickSlot=previousLive;
        }
        const resolvedLiveSlot=instanced?registration.slot:spec.liveSlot;
        if(resolvedLiveSlot){
          const slot=resolvedLiveSlot;
          const initialValue=runtimeValidateExpressionValue(value,spec.type);
          slot.value=initialValue;slot.initialized=true;slot.version=(Number(slot.version)||0)+1;
          if(registration.stopRequested)runtimeDeactivateValueTickSlot(slot);
          if(!Object.prototype.hasOwnProperty.call(values,'__liveSlots'))Object.defineProperty(values,'__liveSlots',{configurable:true,enumerable:false,writable:true,value:Object.create(null)});
          values.__liveSlots[spec.name]=slot;
          values[spec.name]=runtimeMakeReactiveValue(slot);
        }else if(value&&typeof value.then==='function'){
          values[spec.name]=spec.entry?.value??spec.fallback;
          pending.push(Promise.resolve(value).then(resolved=>{values[spec.name]=runtimeValidateExpressionValue(resolved,spec.type);}));
        }else{
          values[spec.name]=runtimeValidateExpressionValue(value,spec.type);
        }
      }catch(error){
        values[spec.name]=spec.entry?.value ?? spec.fallback;
        state.runtime.lastError=String(error?.message||error);
      }
    }
    return pending.length?Promise.all(pending).then(()=>values):values;
  }
  function runtimeRefreshCachedContext(ctx,node){
    const rt=state.runtime;
    if(!ctx)return;
    ctx.inputs=rt.inputs||{};
    ctx.events=rt.events||ctx.events;
    ctx.scene=rt.scene;
    const joystickObject=rt.shared?.joystickObject||ctx.joystick||Object.create(null);
    for(const st of rt.joysticks||[]){
      const base=String(st?.variable||'joystick');
      const row=joystickObject[base] ||= {distance:0,angle:0,value_x:0,value_y:0};
      row.distance=Number(st.distance)||0;row.angle=Number(st.angle)||0;row.value_x=Number(st.value_x)||0;row.value_y=Number(st.value_y)||0;
    }
    ctx.joystick=joystickObject;
    ctx.allNodes=rt.shared?.allNodes||ctx.allNodes;
    ctx.folderOptions=rt.shared?.folderOptions||ctx.folderOptions;
    ctx.spriteAssets=rt.shared?.spriteAssets||ctx.spriteAssets;
    ctx.audioAssets=rt.shared?.audioAssets||ctx.audioAssets;
    ctx.midiAssets=rt.shared?.midiAssets||ctx.midiAssets;
  }
  function runtimeSetScriptStart(sn){
    const rt=state.runtime;if(!rt||!sn?.id)return 0;
    rt.scriptStartById ||= new Map();const now=performance.now();rt.scriptStartById.set(String(sn.id),now);return now;
  }
  function runtimeDeactivateValueTickSlot(slot){
    if(!slot)return;
    slot.active=false;
    slot.stopped=true;
  }
  function runtimeDeactivateValueTickDescriptorForScript(desc){
    if(!desc?.specs)return;
    for(const spec of desc.specs)if(spec?.kind==='expr')runtimeDeactivateValueTickSlot(spec.liveSlot);
  }
  function runtimeDeactivateValueTickSlotsForNode(nodeId){
    const rt=state.runtime,nid=String(nodeId||'');
    if(!rt||!nid)return;
    const pool=rt.valueTickPool;
    if(!Array.isArray(pool))return;
    for(const slot of pool){
      if(slot?.active&&String(slot.ownerNodeId||'')===nid)runtimeDeactivateValueTickSlot(slot);
    }
  }
  function runtimeLiveValueEqual(a,b){
    if(Object.is(a,b))return true;
    if(typeof a==='number'&&typeof b==='number'&&Number.isNaN(a)&&Number.isNaN(b))return true;
    if(Array.isArray(a)&&Array.isArray(b)){
      if(a.length!==b.length)return false;
      for(let i=0;i<a.length;i++)if(!runtimeLiveValueEqual(a[i],b[i]))return false;
      return true;
    }
    if(a&&b&&typeof a==='object'&&typeof b==='object'){
      const ak=Object.keys(a),bk=Object.keys(b);
      if(ak.length!==bk.length)return false;
      for(const k of ak)if(!Object.prototype.hasOwnProperty.call(b,k)||!runtimeLiveValueEqual(a[k],b[k]))return false;
      return true;
    }
    return false;
  }
  const RUNTIME_ONTICK_BREAK = Symbol('node2d.ontick.break');
  const RUNTIME_REACTIVE_VALUE = Symbol('node2d.reactiveValue');
  const RUNTIME_REACTIVE_TARGET = Symbol('node2d.reactiveTarget');

  function runtimeIsReactiveValue(value){return !!(value&&typeof value==='object'&&value[RUNTIME_REACTIVE_VALUE]);}
  function runtimeMakeReactiveValue(slot){
    if(!slot)return null;
    if(slot.reactiveValue)return slot.reactiveValue;
    const cell={
      get value(){return slot.value;},
      get active(){return !!slot.active;},
      get version(){return Number(slot.version)||0;},
      valueOf(){return slot.value;},
      toString(){return String(slot.value??'');},
      [Symbol.toPrimitive](hint){const value=slot.value;if(hint==='number')return Number(value);return value==null?'':String(value);}
    };
    Object.defineProperty(cell,RUNTIME_REACTIVE_VALUE,{value:true,enumerable:false,configurable:false});
    Object.defineProperty(cell,'slot',{value:slot,enumerable:false,configurable:false});
    slot.reactiveValue=cell;
    return cell;
  }
  function runtimeUnwrapReactiveValue(value){return runtimeIsReactiveValue(value)?value.slot?.value:value;}
  function runtimeCollectReactiveValues(value,out=[],seen=new WeakSet()){
    if(runtimeIsReactiveValue(value)){if(value.slot?.active&&!out.includes(value.slot))out.push(value.slot);return out;}
    if(!value||typeof value!=='object')return out;
    if(seen.has(value))return out;seen.add(value);
    if(Array.isArray(value)){for(const item of value)runtimeCollectReactiveValues(item,out,seen);return out;}
    const proto=Object.getPrototypeOf(value);
    if(proto!==Object.prototype&&proto!==null)return out;
    for(const k of Object.keys(value))runtimeCollectReactiveValues(value[k],out,seen);
    return out;
  }
  function runtimeUnwrapReactiveArgument(value,seen=new WeakMap()){
    if(runtimeIsReactiveValue(value))return value.slot?.value;
    if(!value||typeof value!=='object')return value;
    if(Array.isArray(value))return value.map(v=>runtimeUnwrapReactiveArgument(v,seen));
    const proto=Object.getPrototypeOf(value);
    if(proto!==Object.prototype&&proto!==null)return value;
    if(seen.has(value))return seen.get(value);
    const copy={};seen.set(value,copy);
    for(const k of Object.keys(value))copy[k]=runtimeUnwrapReactiveArgument(value[k],seen);
    return copy;
  }
  function runtimeSetReactiveTarget(target,updater){
    if(!target||typeof updater!=='function')return target;
    try{Object.defineProperty(target,RUNTIME_REACTIVE_TARGET,{configurable:true,enumerable:false,writable:true,value:updater});}
    catch{try{target[RUNTIME_REACTIVE_TARGET]=updater;}catch{}}
    return target;
  }
  const RUNTIME_REACTIVE_HANDLE = Symbol('node2d.reactiveHandle');
  function runtimeReleaseReactiveHandle(handle){
    const rt=state.runtime;
    if(!handle||!handle.active)return;
    handle.active=false;handle.changedSlots?.clear?.();
    rt?.reactiveBindings?.delete(handle);rt?.dirtyReactiveBindings?.delete(handle);
    if(handle.key&&rt?.reactiveBindingIndex?.get(handle.key)===handle)rt.reactiveBindingIndex.delete(handle.key);
    for(const slot of handle.slots||[]){
      slot.consumers?.delete(handle);
      // A per-call (instance) slot has no other reader once its object is gone: stop evaluating it.
      if(slot.instance&&!slot.consumers?.size)runtimeDeactivateValueTickSlot(slot);
    }
    if(handle.result&&typeof handle.result==='object'){try{handle.result[RUNTIME_REACTIVE_HANDLE]=null;}catch{}}
  }
  // Called by the owner of a reactive object (e.g. a particle group) when that object is gone.
  function runtimeReleaseReactiveTarget(target){
    const handle=target?.[RUNTIME_REACTIVE_HANDLE];
    if(handle)runtimeReleaseReactiveHandle(handle);
  }
  function runtimeInvokeReactiveContextMethod(target,fn,args,prop){
    const rt=state.runtime;
    const slots=runtimeCollectReactiveValues(args);
    const invokeArgs=runtimeUnwrapReactiveArgument(args);
    const result=fn.apply(target,invokeArgs);
    if(!rt||!slots.length||!rt.running)return result;
    const updater=result&&typeof result==='object'?result[RUNTIME_REACTIVE_TARGET]:null;
    const nodeId=String(target?.node?.id||'');
    let key='';
    if(!updater){
      // The same ScriptNode input running again (setTransform every tick, ...) refreshes its one
      // binding. Before, every run stacked another binding that was re-applied on each change forever.
      key=`${nodeId}|${String(prop??'')}|${slots.map(slot=>slot.sessionId).join(',')}`;
      const index=rt.reactiveBindingIndex||(rt.reactiveBindingIndex=new Map());
      const existing=index.get(key);
      if(existing?.active){existing.args=args;existing.result=result;return result;}
    }
    const handle={fn,target,args,slots,result,updater,active:true,changedSlots:new Set(),nodeId,key};
    for(const slot of slots){slot.consumers ||= new Set();slot.consumers.add(handle);}
    (rt.reactiveBindings ||= new Set()).add(handle);
    if(key)(rt.reactiveBindingIndex||(rt.reactiveBindingIndex=new Map())).set(key,handle);
    if(updater&&result&&typeof result==='object'){try{Object.defineProperty(result,RUNTIME_REACTIVE_HANDLE,{configurable:true,enumerable:false,writable:true,value:handle});}catch{}}
    return result;
  }
  const RUNTIME_REACTIVE_CONTEXT_CACHE=new WeakMap();
  function runtimeCreateReactiveContext(ctx){
    if(!ctx||typeof ctx!=='object')return ctx;
    const cached=RUNTIME_REACTIVE_CONTEXT_CACHE.get(ctx);
    if(cached)return cached;
    const cache=new Map();
    const proxy=new Proxy(ctx,{
      get(target,prop,receiver){
        const value=Reflect.get(target,prop,receiver);
        if(prop==='ontick'||typeof value!=='function')return value;
        let wrapped=cache.get(prop);
        if(!wrapped){wrapped=(...args)=>runtimeInvokeReactiveContextMethod(target,value,args,prop);cache.set(prop,wrapped);}
        return wrapped;
      }
    });
    RUNTIME_REACTIVE_CONTEXT_CACHE.set(ctx,proxy);
    return proxy;
  }

  function runtimeValueTickExec(callback){
    if(typeof callback!=='function')throw new TypeError('ctx.ontick.exec requires a lambda function');
    const rt=state.runtime,active=rt?.activeValueTickRegistration;
    if(!rt||!active?.spec)return callback(0,active?.ctx||null,Math,active?.ctx?.scriptHere);
    const spec=active.spec;
    let slot=active.slot||(active.instance?null:(spec.liveSlot||spec.entry?.[VALUE_TICK_SLOT]))||null;
    if(!slot){
      const entryValue=spec.entry&&Object.prototype.hasOwnProperty.call(spec.entry,'value')?spec.entry.value:spec.fallback;
      const seedValue=runtimeUnwrapReactiveValue(entryValue);
      slot={type:String(active.type||spec.type||'str'),source:String(spec.source??''),callback:null,callbacks:[],value:undefined,seedValue,initialized:false,active:true,stopped:false,
        ownerSpec:spec,ownerDesc:active.desc||null,ownerDescScript:active.desc||null,ownerNodeId:String(active.node?.id||''),ownerScriptId:String(active.desc?.id||''),ownerContext:active.ctx||null,reactiveContext:active.ctx||null,passive:true,expressionBased:true,version:0,evaluating:false,lastFixedTick:-1,sessionId:0,consumers:new Set(),instance:!!active.instance};
      slot.sessionId=Number(rt.nextValueTickSessionId)||1;rt.nextValueTickSessionId=slot.sessionId+1;
      active.slot=slot;slot.lastFixedTick=Number(rt.fixedTickCounter)||0;
      if(!slot.instance){
        spec.liveSlot=slot;spec.nodeId=String(active.node?.id||'');
        if(active.desc){active.desc.liveSlotCount=(Number(active.desc.liveSlotCount)||0)+1;}
        if(spec.entry){try{Object.defineProperty(spec.entry,VALUE_TICK_SLOT,{configurable:true,enumerable:false,writable:true,value:slot});}catch{try{spec.entry[VALUE_TICK_SLOT]=slot;}catch{}}}
      }
      (rt.valueTickPool ||= []).push(slot);
    }
    active.slot=slot;
    const callIndex=Number(active.callIndex)||0;active.callIndex=callIndex+1;
    slot.callback=callback;slot.callbacks ||= [];slot.callbacks[callIndex]=callback;
    const currentValue=slot.initialized?slot.value:slot.seedValue;
    const value=callback(currentValue,active.ctx,Math,active.ctx?.scriptHere);
    if(value===RUNTIME_ONTICK_BREAK){active.stopRequested=true;return currentValue;}
    return runtimeUnwrapReactiveValue(value);
  }

  function runtimeApplyValueTickChanges(slot,value){
    const rt=state.runtime;
    if(!slot?.active)return false;
    if(slot.initialized&&runtimeLiveValueEqual(value,slot.value))return false;
    slot.value=value;
    slot.initialized=true;
    slot.version=(Number(slot.version)||0)+1;
    const spec=slot.ownerSpec,desc=slot.ownerDesc;
    if(!slot.instance){
      if(spec?.entry){try{spec.entry.value=value;}catch{}}
      if(desc?.values&&spec?.name)try{desc.values[spec.name]=value;}catch{}
    }
    if(slot.consumers?.size){
      const dirty=rt.dirtyReactiveBindings||(rt.dirtyReactiveBindings=new Set());
      for(const handle of slot.consumers)if(handle?.active){handle.changedSlots.add(slot);dirty.add(handle);}
    }
    return true;
  }

  function runtimeRefreshLiveOwnerContext(slot){
    const rt=state.runtime,nodeId=String(slot.ownerNodeId||'');
    const ownerNode=rt.nodeById?.get(nodeId);
    if(!ownerNode)return null;
    const ownerScript=slot.ownerDescScript?.sn||null,tick=Number(rt.fixedTickCounter)||0;
    const cache=rt.liveContextByNode||(rt.liveContextByNode=new Map());
    let entry=cache.get(nodeId);
    if(!entry||entry.tick!==tick||entry.node!==ownerNode){
      // Refreshing a node context walks joysticks, inputs and shared lists: do it once per node per tick.
      const ctx=runtimeGetCachedContext(ownerNode,ownerScript||null);
      entry={tick,node:ownerNode,ctx,reactive:runtimeCreateReactiveContext(ctx)};
      cache.set(nodeId,entry);
    }else if(ownerScript?.id){
      entry.ctx.__scriptId=String(ownerScript.id);entry.ctx.__terminalScriptId='';
    }
    slot.ownerContext=entry.ctx;
    slot.reactiveContext=entry.reactive;
    return entry.reactive;
  }

  // Generic reactive call layer. ctx.ontick has no knowledge of any action.
  function runtimeDeactivateReactiveBindingsForNode(nodeId){
    const rt=state.runtime,nid=String(nodeId||'');if(!rt||!nid)return;
    for(const handle of Array.from(rt.reactiveBindings||[]))if(String(handle?.nodeId||'')===nid)runtimeReleaseReactiveHandle(handle);
  }
  function runtimeFlushReactiveBindings(){
    const rt=state.runtime,dirty=rt?.dirtyReactiveBindings;if(!rt?.running||!(dirty instanceof Set)||!dirty.size)return;
    // Only bindings whose slots changed this tick are visited (not every binding ever created).
    const handles=Array.from(dirty);dirty.clear();
    for(const handle of handles){
      if(!handle?.active||!handle.changedSlots?.size)continue;
      try{const args=runtimeUnwrapReactiveArgument(handle.args);if(typeof handle.updater==='function')handle.updater(...args);else handle.fn.apply(handle.target,args);}
      catch(err){const msg=String(err?.message||err);rt.lastError=msg;runtimeOutput('error',`Reactive value update: ${msg}`);}
      finally{handle.changedSlots.clear();}
    }
  }

  function runtimeCompactValueTicks(){
    const rt=state.runtime,pool=rt?.valueTickPool;if(!Array.isArray(pool)||!pool.length)return;
    let dead=0;for(const slot of pool)if(!slot?.active)dead++;
    if(!dead||dead*2<pool.length)return;
    rt.valueTickPool=pool.filter(slot=>slot?.active);
  }

  function runtimeRunValueTickPool(){
    const rt=state.runtime,pool=rt?.valueTickPool;
    if(!rt?.running||!Array.isArray(pool)||!pool.length)return;
    const length=pool.length, tickId=Number(rt.fixedTickCounter)||0;
    for(let i=0;i<length;i++){
      const slot=pool[i];
      if(!slot?.active||typeof slot.callback!=='function')continue;
      if(slot.lastFixedTick===tickId)continue;
      const node=rt.nodeById?.get(String(slot.ownerNodeId||''));
      if(!node){runtimeDeactivateValueTickSlot(slot);continue;}
      slot.lastFixedTick=tickId;
      const liveCtx=runtimeRefreshLiveOwnerContext(slot)||slot.ownerContext;
      const spec=slot.ownerSpec;
      if(!spec?.compiled?.fn){runtimeDeactivateValueTickSlot(slot);continue;}
      const previous=rt.activeValueTickSlot,previousRegistration=rt.activeValueTickRegistration;
      const registration={type:slot.type,spec,desc:slot.ownerDesc,node,ctx:liveCtx,phase:'tick',slot,callIndex:0,stopRequested:false};
      let raw;
      try{
        rt.activeValueTickSlot=slot;rt.activeValueTickRegistration=registration;
        raw=spec.compiled.fn(liveCtx,Math,liveCtx?.scriptHere,RUNTIME_ONTICK_BREAK);
      }catch(err){
        const msg=String(err?.message||err);rt.lastError=msg;runtimeOutput('error',`ctx.ontick.exec: ${msg}`);continue;
      }finally{rt.activeValueTickSlot=previous;rt.activeValueTickRegistration=previousRegistration;}
      if(registration.stopRequested||raw===RUNTIME_ONTICK_BREAK){runtimeDeactivateValueTickSlot(slot);continue;}
      try{runtimeApplyValueTickChanges(slot,runtimeValidateExpressionValue(raw,slot.type));}
      catch(err){const msg=String(err?.message||err);rt.lastError=msg;runtimeOutput('error',`ctx.ontick.exec: ${msg}`);}
    }
    runtimeFlushReactiveBindings();
    runtimeCompactValueTicks();
  }

  // Compatibility hook for runtime-created values. Live updates are handled
  // by the generic reactive-value binding layer.
  function runtimeRegisterLiveObject(node,slots){
    return node&&slots ? node : null;
  }

  function runtimeGetCachedContext(node,sn=null){
    const rt=state.runtime;
    if(!node)return runtimeContext(node);
    rt.contextByNode ||= new Map();
    const id=node.id;
    let ctx=rt.contextByNode.get(id);
    if(!ctx){ctx=runtimeContext(node);runtimeInstallDynamicContextGetters(ctx,node);rt.contextByNode.set(id,ctx);}
    runtimeRefreshCachedContext(ctx,node);
    if(sn?.id){ctx.__scriptId=String(sn.id);ctx.__terminalScriptId='';} 
    return ctx;
  }
  function runtimeInstallDynamicContextGetters(ctx,node){
    const rt=state.runtime,body=runtimeBodyForNode(node);
    if(!Object.prototype.hasOwnProperty.call(ctx,'__scriptId'))ctx.__scriptId='';
    const getScript=()=>rt.scriptById?.get(String(ctx.__scriptId||''))||null;
    const getScriptHere=()=>{const sn=getScript();if(!sn)return null;return ()=>{const ownerId=rt.scriptOwnerById?.get(sn.id),owner=ownerId?rt.nodeById?.get(ownerId):node;if(!owner||!rt.nodeById?.has(owner.id))return null;return executeRuntimeScriptNode(sn,scriptNodeDefinition(sn.defName),owner,false);};};
    const ontick=Object.create(null);
    ontick.exec=(callback)=>runtimeValueTickExec(callback);
    ontick.break=()=>{
      const target=rt.activeValueTickSlot||rt.activeValueTickRegistration?.spec?.liveSlot||null;
      if(target)runtimeDeactivateValueTickSlot(target);
      return RUNTIME_ONTICK_BREAK;
    };
    ontick.clear=()=>{
      const nodeId=String(node?.id||'');
      runtimeDeactivateValueTickSlotsForNode(nodeId);
      return true;
    };
    try{Object.defineProperty(ctx,'pushOutput',{configurable:true,enumerable:false,writable:true,value:(type,message)=>{
      const levels={Log:'log',Warn:'warn',Err:'error',Debug:'debug',Info:'info'};
      const level=levels[String(type||'Log')]||'log';
      runtimeOutput(level,runtimeOutputValue(message));
      return true;
    }});}catch{ctx.pushOutput=(type,message)=>{const levels={Log:'log',Warn:'warn',Err:'error',Debug:'debug',Info:'info'};runtimeOutput(levels[String(type||'Log')]||'log',runtimeOutputValue(message));return true;};}
    try{Object.defineProperty(ctx,'scriptStart',{configurable:true,enumerable:true,get:()=>Number(rt.scriptStartById?.get(String(ctx.__scriptId||''))||0)});}catch{}
    try{Object.defineProperty(ctx,'scriptHere',{configurable:true,enumerable:false,get:getScriptHere});}catch{}
    try{Object.defineProperty(ctx,'ontick',{configurable:true,enumerable:false,value:ontick,writable:false});}catch{}
    if(!ctx.list||typeof ctx.list!=='object')ctx.list={};ctx.list.pickRandom=arr=>{const values=Array.isArray(arr)?arr:[];return values.length?values[Math.floor(Math.random()*values.length)]:null;};
    const inputNames=['TouchX','TouchY','MouseX','MouseY','PointerX','PointerY','ScreenX','ScreenY','TouchUpX','TouchUpY','TouchDownX','TouchDownY','TouchMoveX','TouchMoveY','TouchPressedX','TouchPressedY','TouchDblClickX','TouchDblClickY','MouseUpX','MouseUpY','MouseDownX','MouseDownY','MouseMoveX','MouseMoveY','MousePressedX','MousePressedY','MouseDblClickX','MouseDblClickY','PointerUpX','PointerUpY','PointerDownX','PointerDownY','PointerMoveX','PointerMoveY','PointerPressedX','PointerPressedY','PointerDblClickX','PointerDblClickY','ScreenUpX','ScreenUpY','ScreenDownX','ScreenDownY','ScreenMoveX','ScreenMoveY','ScreenDblClickX','ScreenDblClickY','DblClickX','DblClickY','PointerId','ScreenPointerCount'];
    for(const name of inputNames){
      try{Object.defineProperty(ctx,name,{configurable:true,enumerable:true,get:()=>Number(rt.inputs?.[name])||0});}catch{}
    }
    const inputBoolNames=['Pressed','Unpressed','DblClick','MousePressed','MouseUnpressed','MouseDblClick','TouchPressed','TouchUnpressed','TouchDblClick','PointerPressed','PointerUnpressed','PointerDblClick','ScreenPressed','ScreenUnpressed','ScreenDblClick'];
    for(const name of inputBoolNames){
      try{Object.defineProperty(ctx,name,{configurable:true,enumerable:true,get:()=>{const value=rt.inputs?.[name];return value===undefined?name.endsWith('Unpressed'):!!value;}});}catch{}
    }
    const numeric={
      velocityX:()=>Number(body?.vx)||0,
      velocityY:()=>Number(body?.vy)||0,
      angularVelocity:()=>Number(body?.omega||0)*180/Math.PI,
      angularX:()=>Number(body?.omega||0)*180/Math.PI,
      omega:()=>Number(body?.omega)||0
    };
    for(const [name,getter] of Object.entries(numeric)){
      try{Object.defineProperty(ctx,name,{configurable:true,enumerable:true,get:getter,set:v=>{if(!body)return;if(name==='velocityX')body.vx=Number(v)||0;else if(name==='velocityY')body.vy=Number(v)||0;else if(name==='angularVelocity'||name==='angularX')body.omega=(Number(v)||0)*Math.PI/180;else body.omega=Number(v)||0;}});}catch{}
    }
    try{Object.defineProperty(ctx,'PointerType',{configurable:true,enumerable:true,get:()=>String(rt.inputs?.PointerType||'mouse')});}catch{}
    for(const j of rt.shared?.joysticksList||[]){
      const base=String(j?.variable||'joystick');
      const row=()=>((rt.joysticks||[]).find(st=>String(st?.variable||'')===base)||{});
      for(const [suffix,key] of [['distance','distance'],['angle','angle'],['value_x','value_x'],['value_y','value_y']]){
        const name=`${base}_${suffix}`;
        try{Object.defineProperty(ctx,name,{configurable:true,enumerable:true,get:()=>Number(row()[key])||0});}catch{}
      }
    }
    // Component/state reads must always resolve the current runtime objects.
    // runtimeContext() creates the initial shape, but physics, transforms and
    // components can replace their objects while the runtime is running.
    const live=(name,getter)=>{try{Object.defineProperty(ctx,name,{configurable:true,enumerable:true,get:getter});}catch{}};
    live('transform',()=>runtimeBodyForNode(node)?.t||component(node,'transform')||{});
    live('camera',()=>expressionCameraSnapshot($('#runtimeCanvas'),state.runtime.camera||state.camera));
    live('screen',()=>runtimeExpressionScreenSnapshot($('#runtimeCanvas'),state.runtime.camera||state.camera));
    live('text',()=>component(node,'text')||{});
    live('input',()=>{const c=component(node,'input')||{};return {get value(){return String(c.txt??'');},get align(){return c.align||'Center';},get justify(){return c.justify||'Left';}};});
    live('colorInput',()=>component(node,'colorinput')||{});
    live('inputComponent',()=>component(node,'input')||{});
    live('sprite',()=>component(node,'sprite')||{});
    live('animations',()=>component(node,'animationsprite')?.animations||[]);
    live('progressBar',()=>component(node,'progressbar')||{});
    live('physics',()=>{const current=runtimeBodyForNode(node);return current?(current.physics||{}):(component(node,'physics')||{});});
    live('collider',()=>{const current=runtimeBodyForNode(node);return current?(current.collider||{}):(component(node,'collider')||{});});
    live('runtime',()=>state.runtime);
  }
  function runtimeVariableRecord(scope,name,node){
    const rt=state.runtime,n=String(name??'');
    if(scope==='Scene'&&rt.activeSceneVariableOverlayMap)return rt.activeSceneVariableOverlayMap.get(n)||null;
    if(scope==='Global')return rt.variableMaps?.global?.get(n)||null;
    if(scope==='Server')return rt.variableMaps?.server?.get(n)||null;
    if(scope==='Scene')return rt.variableMaps?.scene?.get(String(rt.sceneId||''))?.get(n)||null;
    if(scope==='Local')return rt.variableMaps?.local?.get(String(node?.id||''))?.get(n)||null;
    return null;
  }
  function runtimeSetActiveSceneOverlay(base){
    const rt=state.runtime;
    if(!Array.isArray(base)){
      rt.activeSceneVariableOverlay=null;
      rt.activeSceneVariableOverlayMap=null;
      rt.activeSceneVariableOverlayIndexMap=null;
      rt.activeSceneVariableOverlayDirty=[];
      return null;
    }
    let rebuild=false;
    if(!Array.isArray(rt.activeSceneVariableOverlay)||rt.activeSceneVariableOverlay.length!==base.length||rt.activeSceneVariableOverlayBase!==base)rebuild=true;
    if(rebuild){
      rt.activeSceneVariableOverlay=base.map(v=>({...v}));
      rt.activeSceneVariableOverlayBase=base;
      rt.activeSceneVariableOverlayMap=new Map();
      rt.activeSceneVariableOverlayIndexMap=new Map();
      for(let i=0;i<rt.activeSceneVariableOverlay.length;i++){
        const v=rt.activeSceneVariableOverlay[i];
        if(v?.name!=null){const name=String(v.name);rt.activeSceneVariableOverlayMap.set(name,v);rt.activeSceneVariableOverlayIndexMap.set(name,i);}
      }
      rt.activeSceneVariableOverlayDirty=[];
    }else{
      const dirty=rt.activeSceneVariableOverlayDirty||[];
      const out=rt.activeSceneVariableOverlay;
      for(let i=0;i<dirty.length;i++){
        const index=dirty[i],src=base[index],dst=out[index];
        if(!src||!dst)continue;
        src.value=dst.value;
        for(const k in dst)if(k!=='value')src[k]=dst[k];
      }
      dirty.length=0;
      for(let i=0;i<base.length;i++){
        const src=base[i],dst=out[i];
        if(!src||!dst)continue;
        dst.value=src.value;
        for(const k in src)if(k!=='value')dst[k]=src[k];
      }
    }
    return rt.activeSceneVariableOverlay;
  }

  function runtimeCompilePlanRunner(plan){
    if(!plan||!Array.isArray(plan.ops)||!plan.ops.length)return null;
    if(plan.ops.length>96)return null;
    const stateByNode=new Uint8Array(plan.ops.length);
    let cyclic=false;
    const visit=(pc)=>{
      if(cyclic)return;
      if(stateByNode[pc]===1){cyclic=true;return;}
      if(stateByNode[pc]===2)return;
      stateByNode[pc]=1;
      for(const route of plan.ops[pc]?.routes||[])for(const target of route.targets||[])visit(target);
      stateByNode[pc]=2;
    };
    for(let pc=0;pc<plan.ops.length&&!cyclic;pc++)visit(pc);
    if(cyclic){plan.cyclic=true;return null;}
    plan.cyclic=false;

    const lines=[];
    lines.push('let instance=null,owner=null,scriptArray=null,last=null;');
    lines.push('const clearRun=()=>{instance=null;owner=null;scriptArray=null;last=null;};');
    for(let pc=0;pc<plan.ops.length;pc++){
      const op=plan.ops[pc];
      lines.push(`function p${pc}(){`);
      lines.push(`const actual=scriptArray[${pc}];if(!actual||!actual.def||!REQ(actual.def))return;START(actual);`);
      if(op.staticEventResult){
        lines.push(`const result=EVENTS[${pc}];last=result;`);
      }else{
        lines.push('const rawCtx=C(owner,actual);V(actual,owner,rawCtx);const ctx=RX(rawCtx);');
        lines.push("try{Object.defineProperty(ctx,'__activeValueSlots',{configurable:true,enumerable:false,writable:true,value:actual.values});}catch{ctx.__activeValueSlots=actual.values;}");
        lines.push(`if(actual.def.receiver&&actual.def.name==='Interval'){H.receiver(actual,owner);return;}`);
        lines.push(`if(actual.def.receiver&&actual.def.name==='Timeout'){H.receiver(actual,owner);return;}`);
        lines.push('let result;');
        lines.push(`try{result=F${pc}(ctx,actual.values);}catch(err){H.error(actual,owner,err);return;}`);
        lines.push(`if(ctx&&ctx.__terminalScriptId===String(actual.id)){last=result||{};return;}`);
        lines.push('if(result&&typeof result.then===\'function\'){Promise.resolve(result).then(v=>{if(ctx&&ctx.__terminalScriptId===String(actual.id))return v;return R(instance,'+pc+',owner,v)}).catch(err=>H.asyncError(actual,owner,err));return;}');
        lines.push('last=result||{};');
      }
      for(const route of op.routes||[]){
        const out=JSON.stringify(String(route.out));
        lines.push(`if(result&&result[${out}]){`);
        for(const target of route.targets||[])lines.push(`M(instance.scriptsByPc[${target}],owner);p${target}();`);
        lines.push('}');
      }
      lines.push('}');
    }
    lines.push('return function(comp,node){instance=comp&&comp.instance;owner=node;scriptArray=instance&&instance.scriptsByPc;last=null;if(!instance||!scriptArray){clearRun();return null;}');
    lines.push('const root=planRoot(comp.id);if(root<0){clearRun();return null;}');
    lines.push('switch(root){');
    for(let pc=0;pc<plan.ops.length;pc++)lines.push(`case ${pc}:p${pc}();break;`);
    lines.push('default:clearRun();return null;}const out=last;clearRun();return out;};');

    const src=lines.join('');
    try{
      const funcParams=plan.ops.map((_,i)=>`F${i}`);
      const argNames=['C','V','R','H','REQ','M','START','RX','planRoot','EVENTS',...funcParams];
      const factory=new Function(...argNames,src);
      const args=[
        runtimeGetCachedContext,
        runtimeFillCompiledValues,
        runtimeRouteCompiledOutputs,
        {
          receiver:(actual,owner)=>{
            const v=actual.values;
            if(actual.def.name==='Interval'){
              const key=actual.id,cancellable=!!(v.cancellable??v.Cancellable);
              state.runtime.intervalStates[key] ||= {active:false,next:0,ms:1000,cancellable:false,fired:false,nodeId:owner.id,lastInputFrame:-1};
              const st=state.runtime.intervalStates[key];st.active=true;st.ms=Math.max(1,Number(v.Milliseconds)||1000);st.cancellable=cancellable;st.fired=false;st.nodeId=owner.id;st.lastInputFrame=state.runtime.frameCounter||0;st.next=performance.now()+st.ms;
            }else{
              const now=performance.now(),ms=Math.max(0,Number(v.Milliseconds)||0),cancellable=!!(v.cancellable??v.Cancellable);
              state.runtime.timers.push({kind:'timeout',key:actual.id,nodeId:owner.id,at:now+ms,cancellable,inputFrame:state.runtime.frameCounter||0});
            }
          },
          error:(actual,owner,err)=>{const msg=String(err?.message||err);state.runtime.lastError=msg;runtimeOutput('error',`ScriptNode ${actual.def.name} on ${owner.name}: ${msg}`);},
          asyncError:(actual,owner,err)=>{const msg=String(err?.message||err);state.runtime.lastError=msg;runtimeOutput('error',`ScriptNode ${actual.def.name} on ${owner.name}: ${msg}`);},
        },
        scriptRequirementEnabled,
        runtimeMarkCompiledInput,
        runtimeSetScriptStart,
        runtimeCreateReactiveContext,
        (id)=>plan.pcByScriptId.get(id)??-1,
        plan.ops.map(op=>op.staticEventResult||null),
        ...plan.ops.map(op=>op.def?.func||(()=>({})))
      ];
      return factory(...args);
    }catch(error){
      plan.runnerCompileError=String(error?.message||error);
      return null;
    }
  }

  function runtimeCompilePlanPoolRunner(plan){
    if(!plan?.runner)return null;
    if(plan.poolRunner)return plan.poolRunner;
    plan.poolRunner=function(entries,before,after){
      let last=null;
      for(let i=0;i<entries.length;i++){
        const item=entries[i];
        if(!item?.compiled||!item?.node)continue;
        before?.(item);
        last=plan.runner(item.compiled,item.node)||last;
        after?.(item);
      }
      return last;
    };
    return plan.poolRunner;
  }
  function runtimeBuildExecutionCaches(){
    const rt=state.runtime;if(!rt)return;
    rt.compiledScriptById=new Map();
    rt.compiledPlanByNode=new Map();
    rt.compiledPlanCache ||= new Map();
    const localMaps=new Map();
    for(const [id,list] of Object.entries(rt.localVarsByNode||{}))localMaps.set(String(id),new Map((list||[]).map(v=>[String(v.name),v])));
    rt.variableMaps={
      global:new Map((rt.globalVariables||[]).map(v=>[String(v.name),v])),
      server:new Map((rt.serverVariables||[]).map(v=>[String(v.name),v])),
      scene:new Map(Object.entries(rt.sceneVariablesByScene||{}).map(([id,list])=>[String(id),new Map((list||[]).map(v=>[String(v.name),v]))])),
      local:localMaps
    };
    rt.activeSceneVariableOverlayMap=null;
    rt.activeSceneVariableOverlayIndexMap=null;
    rt.activeSceneVariableOverlayDirty=[];
    rt.activeSceneVariableOverlayBase=null;
    const ownerPlans=new Map();
    for(const node of (rt.nodeList||[])){
      if(!node?.id)continue;
      const scripts=Array.isArray(rt.dynamicScriptsByNode?.[node.id])?rt.dynamicScriptsByNode[node.id]:[];
      if(!scripts.length)continue;
      const compiled=scripts.map(runtimeCompileScriptDescriptor);
      const pcByScriptId=new Map();
      for(let i=0;i<compiled.length;i++)if(compiled[i])pcByScriptId.set(compiled[i].id,i);
      const connections=Array.isArray(rt.dynamicConnectionsByNode?.[node.id])?rt.dynamicConnectionsByNode[node.id]:[];
      const routeMap=new Array(compiled.length);
      for(let i=0;i<routeMap.length;i++)routeMap[i]=Object.create(null);
      for(const c of connections){
        const from=pcByScriptId.get(c?.from),to=pcByScriptId.get(c?.to);if(from==null||to==null||!c?.output)continue;
        (routeMap[from][c.output] ||= []).push(to);
      }
      const signature=JSON.stringify({nodes:compiled.map(c=>c?.signature||''),routes:routeMap});
      let plan=rt.compiledPlanCache.get(signature);
      if(!plan){
        const ops=compiled.map((c,i)=>({def:c?.def||null,defName:c?.def?.name||'',specs:c?.specs||[],eventFilter:c?.eventFilter||null,staticEventResult:(c?.def?.receiver===false&&c?.def?.group==='Events')?Object.fromEntries((c?.def?.output||[]).map(o=>[String(o.id||''),true]).filter(([k])=>k)):null,routes:[],outputs:(c?.def?.output||[]).map(o=>String(o.id||'')).filter(Boolean)}));
        for(let i=0;i<ops.length;i++){
          const route=routeMap[i]||{};
          const ordered=[];
          const outputs=ops[i].outputs.length?ops[i].outputs:Object.keys(route);
          for(const out of outputs){const targets=route[out];if(targets?.length)ordered.push({out,targets:targets.slice()});}
          for(const out of Object.keys(route))if(!outputs.includes(out))ordered.push({out,targets:route[out].slice()});
          ops[i].routes=ordered;
        }
        plan={signature,ops,pcByScriptId:new Map(),startByEvent:Object.create(null),asyncValues:compiled.some(c=>(c?.specs||[]).some(spec=>spec.kind==='expr'&&expressionUsesAsync(spec.source||'')))};
        rt.compiledPlanCache.set(signature,plan);
      }
      if(!plan.runner&&!plan.cyclic&&!plan.asyncValues)plan.runner=runtimeCompilePlanRunner(plan);
      if(plan.runner&&!plan.poolRunner)plan.poolRunner=runtimeCompilePlanPoolRunner(plan);
      for(let i=0;i<compiled.length;i++){
        plan.pcByScriptId.set(compiled[i].id,i);
        rt.compiledScriptById.set(compiled[i].id,compiled[i]);
      }
      const instance={node,plan,scriptsByPc:compiled};
      for(const c of compiled){if(c)c.instance=instance;}
      rt.compiledPlanByNode.set(node.id,instance);
      ownerPlans.set(node.id,instance);
    }
    for(const [name,list] of rt.eventScriptsByName||[]){
      for(const item of list){
        const comp=rt.compiledScriptById.get(item.sn?.id);if(comp){item.compiled=comp;item.instance=ownerPlans.get(item.node?.id)||null;}
      }
    }
  }
  function runtimeExecutionPush(pc,node,stack){
    if(!stack||pc==null)return;
    if(stack.top>=stack.stackPc.length){stack.stackPc.push(pc);stack.stackNode.push(node);stack.top++;return;}
    stack.stackPc[stack.top]=pc;stack.stackNode[stack.top]=node;stack.top++;
  }
  async function runtimeExecuteCompiledAsync(instance,rootPc,node){
    const rt=state.runtime,stack=[{pc:rootPc,owner:node}];let ops=0,lastResult=null;
    const report=(actual,owner,error)=>{const msg=String(error?.message||error);rt.lastError=msg;runtimeOutput('error',`ScriptNode ${actual?.def?.name||'Unknown'} on ${owner?.name||'Node'}: ${msg}`);};
    while(stack.length){
      if(++ops>20000)throw new Error(`Script execution limit exceeded on ${node.name}`);
      const {pc,owner}=stack.pop(),op=instance.plan.ops[pc],actual=instance.scriptsByPc[pc];
      if(!op||!actual||!actual.def||!scriptRequirementEnabled(actual.def))continue;
      runtimeSetScriptStart(actual);
      const rawCtx=runtimeGetCachedContext(owner,actual),ctx=runtimeCreateReactiveContext(rawCtx);
      try{Object.defineProperty(ctx,'__activeValueSlots',{configurable:true,enumerable:false,writable:true,value:actual.values});}catch{ctx.__activeValueSlots=actual.values;}
      try{
        const filled=runtimeFillCompiledValues(actual,owner,ctx);
        if(filled&&typeof filled.then==='function')await filled;
      }catch(error){report(actual,owner,error);continue;}
      if(actual.def.receiver&&actual.def.name==='Interval'){
        const v=actual.values,key=actual.id,cancellable=!!(v.cancellable??v.Cancellable);
        rt.intervalStates[key] ||= {active:false,next:0,ms:1000,cancellable:false,fired:false,nodeId:owner.id,lastInputFrame:-1};
        const st=rt.intervalStates[key];st.active=true;st.ms=Math.max(1,Number(v.Milliseconds)||1000);st.cancellable=cancellable;st.fired=false;st.nodeId=owner.id;st.lastInputFrame=rt.frameCounter||0;st.next=performance.now()+st.ms;continue;
      }
      if(actual.def.receiver&&actual.def.name==='Timeout'){
        const v=actual.values,now=performance.now(),ms=Math.max(0,Number(v.Milliseconds)||0),cancellable=!!(v.cancellable??v.Cancellable);
        rt.timers.push({kind:'timeout',key:actual.id,nodeId:owner.id,at:now+ms,cancellable,inputFrame:rt.frameCounter||0});continue;
      }
      let result;
      try{result=actual.def.func(ctx,actual.values);if(result&&typeof result.then==='function')result=await result;}
      catch(error){report(actual,owner,error);continue;}
      if(ctx?.__terminalScriptId===String(actual.id))return lastResult;
      lastResult=result||{};
      const routes=op.routes||[];
      for(let ri=routes.length-1;ri>=0;ri--){const route=routes[ri];if(!result?.[route.out])continue;const targets=route.targets||[];for(let ti=targets.length-1;ti>=0;ti--){const targetPc=targets[ti],targetDesc=instance.scriptsByPc[targetPc];if(!targetDesc)continue;runtimeMarkCompiledInput(targetDesc,owner);stack.push({pc:targetPc,owner});}}
    }
    return lastResult;
  }
  function runtimeExecuteCompiled(comp,node){
    const rt=state.runtime;if(!comp||!node||!rt)return null;
    const instance=comp.instance||rt.compiledPlanByNode?.get(node.id);
    if(!instance)return null;
    const plan=instance.plan,rootPc=plan.pcByScriptId.get(comp.id);
    if(rootPc==null)return null;
    if(plan.asyncValues)return runtimeExecuteCompiledAsync(instance,rootPc,node).catch(error=>{const msg=String(error?.message||error);state.runtime.lastError=msg;runtimeOutput('error',`Async ScriptNode execution on ${node?.name||'Node'}: ${msg}`);return null;});
    if(plan.runner)return plan.runner(comp,node);
    const stack=rt.executionPool||{stackPc:[],stackNode:[],top:0,maxOps:20000};rt.executionPool=stack;stack.top=0;
    runtimeExecutionPush(rootPc,node,stack);
    let ops=0,lastResult=null;
    while(stack.top>0){
      if(++ops>stack.maxOps){throw new Error(`Script execution limit exceeded on ${node.name}`);}
      stack.top--;
      const pc=stack.stackPc[stack.top],owner=stack.stackNode[stack.top];
      const op=plan.ops[pc],actual=instance.scriptsByPc[pc];
      if(!op||!actual||!actual.def||!scriptRequirementEnabled(actual.def))continue;
      
      runtimeSetScriptStart(actual);
      if(actual.def.receiver&&actual.def.name==='Interval'){
        const key=actual.id,v=runtimeFillCompiledValues(actual,owner,runtimeGetCachedContext(owner,actual)),cancellable=!!(v.cancellable??v.Cancellable);
        state.runtime.intervalStates[key] ||= {active:false,next:0,ms:1000,cancellable:false,fired:false,nodeId:owner.id,lastInputFrame:-1};
        const st=state.runtime.intervalStates[key];st.active=true;st.ms=Math.max(1,Number(v.Milliseconds)||1000);st.cancellable=cancellable;st.fired=false;st.nodeId=owner.id;st.lastInputFrame=state.runtime.frameCounter||0;st.next=performance.now()+st.ms;
        continue;
      }
      if(actual.def.receiver&&actual.def.name==='Timeout'){
        const now=performance.now(),v=runtimeFillCompiledValues(actual,owner,runtimeGetCachedContext(owner,actual)),ms=Math.max(0,Number(v.Milliseconds)||0),cancellable=!!(v.cancellable??v.Cancellable);
        state.runtime.timers.push({kind:'timeout',key:actual.id,nodeId:owner.id,at:now+ms,cancellable,inputFrame:state.runtime.frameCounter||0});
        continue;
      }
      const rawCtx=runtimeGetCachedContext(owner,actual);
      const ctx=runtimeCreateReactiveContext(rawCtx);
      runtimeFillCompiledValues(actual,owner,ctx);
      try{Object.defineProperty(ctx,'__activeValueSlots',{configurable:true,enumerable:false,writable:true,value:actual.values});}catch{ctx.__activeValueSlots=actual.values;}
      let result;
      try{result=actual.def.func(ctx,actual.values);}
      catch(err){const msg=String(err?.message||err);state.runtime.lastError=msg;runtimeOutput('error',`ScriptNode ${actual.def.name} on ${owner.name}: ${msg}`);continue;}
      if(ctx?.__terminalScriptId===String(actual.id))return lastResult;
      if(result&&typeof result.then==='function'){
        const routeAfter=promiseResult=>{
          runtimeRouteCompiledOutputs(instance,pc,owner,promiseResult);
          return promiseResult;
        };
        Promise.resolve(result).then(routeAfter).catch(err=>{const msg=String(err?.message||err);state.runtime.lastError=msg;runtimeOutput('error',`ScriptNode ${actual.def.name} on ${owner.name}: ${msg}`);});
        continue;
      }
      lastResult=result||{};
      const routes=op.routes||[];
      for(let ri=routes.length-1;ri>=0;ri--){
        const route=routes[ri];
        if(!result?.[route.out])continue;
        const targets=route.targets||[];
        for(let ti=targets.length-1;ti>=0;ti--){const targetPc=targets[ti],targetDesc=instance.scriptsByPc[targetPc];if(!targetDesc)continue;runtimeMarkCompiledInput(targetDesc,owner);runtimeExecutionPush(targetPc,owner,stack);}
      }
    }
    return lastResult;
  }
  function runtimeMarkCompiledInput(targetDesc,owner){
    const rt=state.runtime,frame=rt.frameCounter||0;
    if(targetDesc?.sn){targetDesc.sn._lastInputFrame=frame;}
    const interval=rt.intervalStates?.[targetDesc?.id];if(interval)interval.lastInputFrame=frame;
    for(const t of rt.timers||[])if(t.kind==='timeout'&&t.key===targetDesc?.id)t.inputFrame=frame;
  }
  function runtimeRouteCompiledOutputs(instance,pc,node,result){
    const sourceDesc=instance?.scriptsByPc?.[pc];if(sourceDesc?.sn?.__terminated)return;
    const op=instance?.plan?.ops?.[pc];if(!op||!result)return;
    const routes=op.routes||[];
    for(let ri=0;ri<routes.length;ri++){
      const route=routes[ri];if(!result?.[route.out])continue;
      const targets=route.targets||[];
      for(let ti=0;ti<targets.length;ti++){
        const targetPc=targets[ti],targetDesc=instance.scriptsByPc[targetPc];
        if(!targetDesc)continue;
        runtimeMarkCompiledInput(targetDesc,node);
        runtimeExecuteCompiled(targetDesc,node);
      }
    }
  }
  function runtimeNodeForScript(sn){
    if(!sn)return null;
    const ownerId=state.runtime?.scriptOwnerById?.get(sn.id);
    return ownerId?runtimeFindNode(ownerId):null;
  }
  function runtimeValuesForScript(sn,node){
    const desc=state.runtime?.compiledScriptById?.get(sn?.id)||runtimeCompileScriptDescriptor(sn);
    if(desc){
      const ctx=runtimeGetCachedContext(node,sn);
      return runtimeFillCompiledValues(desc,node,ctx);
    }
    const values={};
    flattenEditor(sn?.values||[]).forEach(item=>{
      const entry=item.entry;if(!entry)return;
      if(Object.prototype.hasOwnProperty.call(sn.expressions||{},item.path)){
        try{values[entry.name]=evaluateRuntimeExpression(sn.expressions[item.path],node,entry.type,sn);}catch(err){values[entry.name]=entry.value;state.runtime.lastError=String(err?.message||err);}
      }else if(entry.type==='selector') values[entry.name]=Object.prototype.hasOwnProperty.call(entry,'selected') ? entry.selected : (evaluateSelectorRuntime(entry.value,node)[0] ?? '');
      else values[entry.name]=entry.value;
    });
    return values;
  }

  function validateRuntimeExpressionSafety(text){
    const source=String(text||'');
    const blocked=[
      /\bdocument\b/,/\bwindow\b/,/\bglobalThis\b/,/\bself\b/,/\bparent\b/,/\btop\b/,
      /\bappendChild\s*\(/,/\bappend\s*\(/,/\bprepend\s*\(/,/\binsertBefore\s*\(/,/\binsertAdjacentHTML\s*\(/,
      /\bremoveChild\s*\(/,/\breplaceWith\s*\(/,/\binnerHTML\b/,/\bouterHTML\b/,/\binsertAdjacentText\s*\(/,
      /\beval\s*\(/,/\bFunction\s*\(/,/\bsetTimeout\s*\(/,/\bsetInterval\s*\(/,/\bfetch\s*\(/,
      /\bXMLHttpRequest\b/,/\bWebSocket\b/,/\bMutationObserver\b/,/\bWorker\b/
    ];
    if(blocked.some(re=>re.test(source)))throw new Error('Expression blocked: browser/DOM code is not allowed');
  }
  function evaluateRuntimeExpression(source,node,type='str',sn=null){
    const text=String(source??'');
    if(!text.trim())return type==='bool'?false:(type==='int'||type==='number')?0:'';
    const compiled=runtimeCompileExpression(text,type);
    if(!compiled?.fn)throw new Error(`Expression error: ${compiled?.error?.message||'compile failed'}`);
    const ctx=runtimeGetCachedContext(node,sn);
    let value;
    try{value=compiled.fn(ctx,Math,ctx?.scriptHere,RUNTIME_ONTICK_BREAK);}catch(err){throw new Error(`Expression error: ${err.message}`);}
    return runtimeValidateExpressionValue(value,type);
  }

  function evaluateSelectorRuntime(fn,node){
    try{
      const value=typeof fn==='function'?fn(runtimeContext(node)):Array.isArray(fn)?fn:[];
      return Array.isArray(value)?value.map(v=>String(v)):[];
    }catch(err){state.runtime.lastError=String(err?.message||err);return[];}
  }
  function runtimeBodyForNode(node){return state.runtime?.bodyById?.get(node?.id)||null;}
  function runtimeVariableArray(scope,node){
    if(scope==='Global')return state.runtime.globalVariables||[];
    if(scope==='Server')return state.runtime.serverVariables||[];
    if(scope==='Scene'){
      const overlay=state.runtime?.activeSceneVariableOverlay;
      if(Array.isArray(overlay))return overlay;
      return runtimeSceneVariables(state.runtime.sceneId);
    }
    return state.runtime.localVarsByNode?.[node?.id]||[];
  }
  let variableStorageDbPromise=null;
  function variableStorageProjectKey(){
    const id=state.project?.localNdcId||state.project?.id||'';
    const name=String(state.project?.name||'Untitled Node2D').trim();
    return encodeURIComponent(String(id||name||'untitled')).slice(0,180);
  }
  function variableStorageKey(scope,name,node){
    const sceneId=scope==='Scene'?String(state.runtime?.sceneId||state.currentSceneId||''):'-';
    const nodeId=scope==='Local'?String(node?.id||state.runtime?.scriptOwnerById?.get?.(state.runtime?.activeScriptId)||''):'-';
    return `node2d.var.v1|${variableStorageProjectKey()}|${scope}|${encodeURIComponent(sceneId)}|${encodeURIComponent(nodeId)}|${encodeURIComponent(String(name||''))}`;
  }
  function openVariableStorageDb(){
    if(variableStorageDbPromise)return variableStorageDbPromise;
    variableStorageDbPromise=new Promise((resolve,reject)=>{
      if(!('indexedDB' in window)){reject(new Error('IndexedDB is not supported by this browser.'));return;}
      const req=indexedDB.open('Node2DVariableStorage',1);
      req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('variables'))db.createObjectStore('variables',{keyPath:'key'});};
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error||new Error('Could not open IndexedDB variable storage.'));
    });
    return variableStorageDbPromise;
  }
  function writeIndexedVariable(record){
    return openVariableStorageDb().then(db=>new Promise((resolve,reject)=>{
      const tx=db.transaction('variables','readwrite');
      tx.objectStore('variables').put(record);
      tx.oncomplete=()=>resolve(true);
      tx.onerror=()=>reject(tx.error||new Error('Could not save variable to IndexedDB.'));
      tx.onabort=()=>reject(tx.error||new Error('IndexedDB variable save was aborted.'));
    }));
  }
  function readIndexedVariable(key){
    return openVariableStorageDb().then(db=>new Promise((resolve,reject)=>{
      const tx=db.transaction('variables','readonly'),req=tx.objectStore('variables').get(key);
      req.onsuccess=()=>resolve(req.result||null);
      req.onerror=()=>reject(req.error||new Error('Could not load variable from IndexedDB.'));
    }));
  }
  function removeIndexedVariable(key){
    return openVariableStorageDb().then(db=>new Promise((resolve,reject)=>{
      const tx=db.transaction('variables','readwrite');tx.objectStore('variables').delete(key);
      tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error||new Error('Could not remove variable from IndexedDB.'));
    }));
  }
  function persistentVariableRecord(scope,name,v,node){
    return {key:variableStorageKey(scope,name,node),scope:String(scope),name:String(name),dataType:String(v?.dataType||'String'),value:runtimeClone(v?.value),savedAt:Date.now()};
  }
  async function runtimeSaveVariable(scope,name,storageType,node){
    const allowed=['Global','Local','Scene','Server'];
    if(!allowed.includes(String(scope))||!name)return false;
    const list=runtimeVariableArray(String(scope),node),v=list.find(x=>String(x.name)===String(name));
    if(!v)return false;
    const type=String(storageType||'local');
    if(!['local','session','indexedDB'].includes(type))return false;
    const rec=persistentVariableRecord(scope,name,v,node);
    try{
      if(type==='indexedDB')return !!await writeIndexedVariable(rec);
      const storage=type==='session'?sessionStorage:localStorage;
      storage.setItem(rec.key,JSON.stringify({value:rec.value,dataType:rec.dataType,savedAt:rec.savedAt}));
      return true;
    }catch(err){state.runtime.lastError=String(err?.message||err);runtimeOutput('error',`saveVariable: ${state.runtime.lastError}`);return false;}
  }
  function parseStoredVariable(raw){
    try{return raw&&typeof raw==='object'&&Object.prototype.hasOwnProperty.call(raw,'value')?raw:JSON.parse(String(raw||''));}catch{return null;}}
  async function runtimeLoadVariable(scope,name,storageType,node){
    const allowed=['Global','Local','Scene','Server'];
    if(!allowed.includes(String(scope))||!name)return false;
    const list=runtimeVariableArray(String(scope),node),v=list.find(x=>String(x.name)===String(name));
    if(!v)return false;
    const type=String(storageType||'local');
    if(!['local','session','indexedDB'].includes(type))return false;
    const key=variableStorageKey(scope,name,node);
    try{
      let rec=null;
      if(type==='indexedDB') rec=await readIndexedVariable(key);
      else{const storage=type==='session'?sessionStorage:localStorage;rec=parseStoredVariable(storage.getItem(key));}
      if(!rec)return false;
      return !!runtimeSetVariable(scope,name,rec.value,node);
    }catch(err){state.runtime.lastError=String(err?.message||err);runtimeOutput('error',`loadVariable: ${state.runtime.lastError}`);return false;}
  }
  const LIST_VARIABLE_OPERATIONS=['Set','Push','Pop','Shift','Unshift','Insert','Set At','Replace At','Remove At','Remove Value','Clear','Reverse','Sort'];
  function runtimeCoerceListElement(value,dataType){
    switch(String(dataType||'String')){
      case 'Int':{const source=Array.isArray(value)?value[0]:value;const number=typeof source==='boolean'?(source?1:0):Number(source);return Number.isFinite(number)?number:0;}
      case 'Bool':{
        if(typeof value==='boolean')return value;
        if(typeof value==='number')return value!==0;
        return ['true','1','yes','on'].includes(String(value??'').trim().toLowerCase());
      }
      case 'Color':return normalizeVariableColor(value);
      case 'List':return parseListValue(value);
      case 'String':return String(value??'');
      default:return value;
    }
  }
  // Returns the new list for a List variable operation (never mutates `list`).
  function runtimeListOperation(list,operation,value,index,valueType='String'){
    const out=Array.isArray(list)?list.slice():[];
    const at=(fallback)=>{const n=Number.isFinite(Number(index))&&index!==null&&index!==''?Math.trunc(Number(index)):fallback;return n<0?Math.max(0,out.length+n):Math.min(n,out.length);};
    if(operation==='Replace At'){
      const i=at(out.length);
      if(i>=0&&i<out.length&&value!==null&&value!==undefined)out[i]=runtimeCoerceListElement(value,valueType);
      return out;
    }
    const items=value===null||value===undefined?[]:parseListValue(value);
    switch(operation){
      case 'Push':out.push(...items);break;
      case 'Pop':out.pop();break;
      case 'Shift':out.shift();break;
      case 'Unshift':out.unshift(...items);break;
      case 'Insert':out.splice(at(out.length),0,...items);break;
      case 'Set At':{const i=at(out.length);if(items.length&&i<out.length)out[i]=items[0];break;}
      case 'Remove At':{const i=at(-1);if(i>=0&&i<out.length)out.splice(i,1);break;}
      case 'Remove Value':for(const item of items){const i=out.findIndex(x=>x===item||String(x)===String(item));if(i>=0)out.splice(i,1);}break;
      case 'Clear':out.length=0;break;
      case 'Reverse':out.reverse();break;
      case 'Sort':out.sort((a,b)=>(typeof a==='number'&&typeof b==='number')?a-b:String(a).localeCompare(String(b),undefined,{numeric:true}));break;
      default:return items;
    }
    return out;
  }
  function runtimeSetVariable(scope,name,value,node,operation='Set',index=null,valueType='Int'){
    if(name===null||name===undefined)return false;
    const record=runtimeVariableRecord(scope,name,node);
    if(record?.dataType==='List'&&LIST_VARIABLE_OPERATIONS.includes(operation)&&operation!=='Set'){
      value=runtimeListOperation(parseListValue(record.value),operation,value,index,valueType);
    }else if(value===null||value===undefined)return false;
    if(scope==='Server'&&window.UIXNetwork?.setServerVariable)return !!window.UIXNetwork.setServerVariable(name,value);
    const v=record;if(!v)return false;
    if(v.dataType==='Bool')v.value=!!value;
    else if(v.dataType==='Int')v.value=Number(value);
    else if(v.dataType==='List')v.value=parseListValue(value);
    else if(v.dataType==='Color')v.value=normalizeVariableColor(value);
    else v.value=String(value);
    if(scope==='Scene'&&state.runtime?.activeSceneVariableOverlayIndexMap){
      const rt=state.runtime,index=rt.activeSceneVariableOverlayIndexMap.get(String(name));
      if(Number.isInteger(index)){
        const base=rt.sceneVariablesByScene?.[String(rt.sceneId||'')]?.[index];
        if(base)base.value=v.value;
        const dirty=rt.activeSceneVariableOverlayDirty||[];
        if(!dirty.includes(index))dirty.push(index);
      }
    }
    return true;
  }
function runtimeActiveAnimation(node){
    const anim=getAnimationForNode(node);
    if(!anim||!Array.isArray(anim.sprites)||!anim.sprites.filter(f=>f?.src).length)return null;
    return anim;
  }

function runtimeEnsureAnimationState(node,activate=false){
    const rt=state.runtime;if(!rt?.running||!node)return null;
    const anim=runtimeActiveAnimation(node);if(!anim)return null;
    rt.animationStates=rt.animationStates||Object.create(null);
    const frames=anim.sprites.filter(f=>f?.src);
    if(!frames.length)return null;
    let st=rt.animationStates[node.id];
    if(!st||st.animation!==anim.name){
      const current=getAnimationFrame(anim,performance.now(),null);
      st={animation:anim.name,frame:current?.index||0,playing:true,accumulator:0};
      rt.animationStates[node.id]=st;
    }
    if(activate)st.active=true;
    return {state:st,animation:anim,frames};
  }

function runtimeStopAnimation(node){
    const info=runtimeEnsureAnimationState(node,true);if(!info)return false;
    const current=getAnimationFrame(info.animation,performance.now(),null);
    if(!state.runtime.animationStates?.[node.id]||state.runtime.animationStates[node.id].animation!==info.animation.name){
      info.state.frame=current?.index||0;
    }
    info.state.playing=false;info.state.accumulator=0;
    return true;
  }

function runtimeStartAnimation(node){
    const info=runtimeEnsureAnimationState(node,true);if(!info)return false;
    info.state.playing=true;
    return true;
  }

function runtimeStepAnimation(node,forward=true){
    const info=runtimeEnsureAnimationState(node,true);if(!info)return false;
    const len=info.frames.length;
    const delta=forward?1:-2;
    info.state.frame=((Math.floor(Number(info.state.frame)||0)+delta)%len+len)%len;
    info.state.accumulator=0;
    return true;
  }

function updateRuntimeAnimations(dt){
    const rt=state.runtime;if(!rt?.running)return;
    const seconds=Math.max(0,Number(dt)||0);
    for(const body of rt.bodies||[]){
      const node=body?.node;if(!node||!runtimeNodeVisible(node)||!rt.animationStates?.[node.id])continue;
      const info=runtimeEnsureAnimationState(node,true);if(!info||!info.state.playing)continue;
      const fps=Math.max(1,Number(info.animation.fps)||8),len=info.frames.length;
      info.state.accumulator+=seconds*fps;
      const steps=Math.floor(info.state.accumulator);
      if(steps>0){info.state.frame=(Math.floor(Number(info.state.frame)||0)+steps)%len;info.state.accumulator-=steps;}
    }
  }

  function runtimeNodeVisible(node){return component(node,'node')?.visible!==false;}
  function runtimeSetVisible(node,value){
    if(!node)return false;
    const c=component(node,'node')||createComponent('node');
    if(!Array.isArray(node.components))node.components=[];
    if(!node.components.includes(c))node.components.push(c);
    c.visible=!!value;
    const body=state.runtime.bodyById?.get(node.id);
    if(body)body._renderCache=null;
    return c.visible;
  }
  // ---------------------------------------------------------------------------------------------------
  // Particles
  //
  // One createParticles call is one emission "group". Every one of its `Count` particles is created
  // with identical values and ages in lock-step, so they always overlap exactly. The group is therefore
  // simulated and drawn ONCE; Count only raises the opacity of translucent particles (stacked draws
  // composite to 1-(1-a)^Count, which is reproduced exactly). Cost no longer grows with Count.
  //
  // A group owns a list of particle "states" (Particle1..N in the ScriptNode). State N+1 is blended in
  // from state N during its Transition time. Numbers and colors blend smoothly; Type/Source/Sprite/
  // Animation switch halfway through a transition. Position and velocity of later states are applied as
  // the change from the previous state, spread over the transition, so they combine with the motion
  // integration instead of fighting it.
  // ---------------------------------------------------------------------------------------------------
  const PARTICLE_TYPES=['Circle','Trail','Box','Sprite'];
  const PARTICLE_TINT_LIMIT=48;
  const particleTintCache=new Map(),particleImageIds=new WeakMap();
  let particleImageSerial=1;

  function runtimeParticleAnimation(node,name){
    const wanted=String(name??'').trim();
    if(!wanted)return null;
    const anim=component(node,'animationsprite');
    return (anim?.animations||[]).find(a=>String(a?.name||'')===wanted)||null;
  }
  function runtimeParticleSpriteSource(value){
    if(value&&typeof value==='object')value=value.value??value.src??value.url??value.name??value.id??'';
    const key=String(value??'').trim();
    if(!key)return '';
    if(/^(?:data:image\/|blob:|https?:\/\/)/i.test(key))return key;
    const assets=state.runtime?.shared?.spriteAssets||state.assets.Sprite||[];
    const exact=assets.find(a=>String(a?.name??'')===key||String(a?.id??'')===key||String(a?.filename??'')===key);
    const insensitive=exact||assets.find(a=>String(a?.name??'').trim().toLocaleLowerCase()===key.toLocaleLowerCase()||String(a?.filename??'').trim().toLocaleLowerCase()===key.toLocaleLowerCase());
    const src=insensitive?.value??insensitive?.src??'';
    return typeof src==='string'?src:'';
  }
  function runtimeParticleColorAlpha(value){try{return clamp(Number(parseColor(value)[3]),0,1);}catch{return 1;}}
  function runtimeParticleNumber(value,fallback){
    if(value===null||value===undefined||value==='')return fallback;
    const n=Number(value);
    return Number.isFinite(n)?n:fallback;
  }

  // Turns the raw inputs of one particle into a plain, fully resolved state. An empty (null) input
  // keeps the value of `prev` (the previous particle, or the current state when updating live).
  function runtimeParticleResolveState(raw,prev,emitter,spawn){
    const type=PARTICLE_TYPES.includes(String(raw?.Type))?String(raw.Type):(prev?.type||'Circle');
    const source=String(raw?.Source||prev?.source||'Sprite')==='Animation'?'Animation':'Sprite';
    const src=type==='Sprite'&&source==='Sprite'?runtimeParticleSpriteSource(raw?.Sprite):'';
    const animation=type==='Sprite'&&source==='Animation'?runtimeParticleAnimation(emitter,raw?.Animation):null;
    const frames=Array.isArray(animation?.sprites)?animation.sprites.filter(f=>f?.src).map(f=>f.src):(type==='Sprite'&&source==='Animation'&&prev?.frames?prev.frames:[]);
    // An empty (null) Color means "no color": nothing is modulated and the sprite keeps its own colors.
    // A later particle with an empty Color keeps the previous particle's choice.
    const hasColor=raw?.Color!==null&&raw?.Color!==undefined&&raw?.Color!=='';
    const colorOn=hasColor?true:!!prev?.colorOn;
    const color=hasColor?String(raw.Color):(prev?.color||'#FFFFFFFF');
    let rgba;try{rgba=colorOn?parseColor(color).slice(0,4):[1,1,1,1];}catch{rgba=[1,1,1,1];}
    const strengthIn=clamp(runtimeParticleNumber(raw?.Strength,prev?prev.strengthIn*100:100)/100,0,1);
    const num=runtimeParticleNumber;
    const transition=raw?.Transition===null||raw?.Transition===undefined||raw?.Transition===''?null:Math.max(0,num(raw.Transition,0));
    return {
      type,source,src,frames,fps:Number(animation?.fps)||prev?.fps||8,
      color,colorOn,rgba,strengthIn,strength:colorOn?strengthIn:0,
      sx:num(raw?.ScaleX,prev?prev.sx:1),sy:num(raw?.ScaleY,prev?prev.sy:1),angle:num(raw?.Angle,prev?prev.angle:0),
      vx:num(raw?.VelocityX,prev?prev.vx:0),vy:num(raw?.VelocityY,prev?prev.vy:0),
      ax:num(raw?.AccelerationX,prev?prev.ax:0),ay:num(raw?.AccelerationY,prev?prev.ay:0),
      rx:num(raw?.PosX,prev?prev.rx:spawn.x),ry:num(raw?.PosY,prev?prev.ry:spawn.y),
      transition
    };
  }
  function runtimeParticleStatesFromValues(values,emitter,spawn,base){
    const raws=Array.isArray(values?.Particles)&&values.Particles.length?values.Particles:[values||{}];
    const states=[];
    for(let i=0;i<raws.length;i++)states.push(runtimeParticleResolveState(raws[i],i===0?base:states[i-1],emitter,spawn));
    return states;
  }
  // Segment i blends state i into state i+1. Transitions that are left empty share what is left of
  // Lifetime evenly.
  function runtimeParticleBuildTimeline(group){
    const states=group.states,timeline=[];
    group.timeline=timeline;group.sampled=null;
    if(states.length<2)return;
    let explicit=0,auto=0;
    for(let i=1;i<states.length;i++){const t=states[i].transition;if(t===null)auto++;else explicit+=t;}
    const autoMs=auto?Math.max(0,group.lifetime-explicit)/auto:0;
    let cursor=0;
    for(let i=1;i<states.length;i++){
      const from=states[i-1],to=states[i],dur=to.transition===null?autoMs:to.transition;
      timeline.push({start:cursor,end:cursor+dur,dur,from,to,dx:to.rx-from.rx,dy:to.ry-from.ry,dvx:to.vx-from.vx,dvy:to.vy-from.vy});
      cursor+=dur;
    }
  }
  // Writes the look of the group at `age` (scale, angle, acceleration, color, discrete choices).
  function runtimeParticleSample(group,age){
    const states=group.states,timeline=group.timeline;
    let from=states[0],to=from,t=0;
    if(timeline.length){
      let seg=timeline[timeline.length-1];
      for(let i=0;i<timeline.length;i++){if(age<timeline[i].end){seg=timeline[i];break;}}
      if(age>=seg.end){from=to=seg.to;}
      else{from=seg.from;to=seg.to;t=seg.dur>0?clamp((age-seg.start)/seg.dur,0,1):1;}
    }
    if(from===to){
      if(group.sampled===from)return;
      group.sampled=from;
    }else group.sampled=null;
    const rgba=group.rgba,a=from.rgba,b=to.rgba,k=t;
    group.sx=from.sx+(to.sx-from.sx)*k;group.sy=from.sy+(to.sy-from.sy)*k;group.angle=from.angle+(to.angle-from.angle)*k;
    group.ax=from.ax+(to.ax-from.ax)*k;group.ay=from.ay+(to.ay-from.ay)*k;
    group.strength=from.strength+(to.strength-from.strength)*k;
    rgba[0]=a[0]+(b[0]-a[0])*k;rgba[1]=a[1]+(b[1]-a[1])*k;rgba[2]=a[2]+(b[2]-a[2])*k;rgba[3]=a[3]+(b[3]-a[3])*k;
    const cur=t>=.5?to:from;
    group.type=cur.type;group.source=cur.source;group.frames=cur.frames;group.fps=cur.fps;
    group.src=cur.src||(cur.frames.length?cur.frames[0]:'');
    group.cssDirty=true;
  }
  // Position/velocity of later states: apply the part of the change that falls inside [a0,a1].
  function runtimeParticleAdvanceTransitions(group,a0,a1){
    const timeline=group.timeline;
    for(let i=0;i<timeline.length;i++){
      const s=timeline[i];
      if(s.dur<=0){
        if((a0<s.start&&a1>=s.start)||(s.start===0&&a0===0)){group.x+=s.dx;group.y+=s.dy;group.vx+=s.dvx;group.vy+=s.dvy;}
        continue;
      }
      const lo=a0>s.start?a0:s.start,hi=a1<s.end?a1:s.end;
      if(hi<=lo)continue;
      const f=(hi-lo)/s.dur;
      group.x+=s.dx*f;group.y+=s.dy*f;group.vx+=s.dvx*f;group.vy+=s.dvy*f;
    }
  }
  function runtimeParticleRefreshCss(group){
    const c=group.rgba,a=clamp(c[3],0,1),n=group.count;
    // `n` identical translucent particles stacked on each other composite to 1-(1-a)^n.
    // Sprites follow the Sprite component: alpha is lerped by Strength toward the color's alpha.
    const base=group.type==='Sprite'?1-group.strength+a*group.strength:a;
    const alpha=n>1?1-Math.pow(1-base,n):base;
    group.alpha=alpha;
    group.css=`rgba(${Math.round(clamp(c[0],0,1)*255)},${Math.round(clamp(c[1],0,1)*255)},${Math.round(clamp(c[2],0,1)*255)},${alpha})`;
    group.cssDirty=false;
  }
  function runtimeInsertParticleGroup(rt,group){
    const list=rt.particleGroups||(rt.particleGroups=[]);
    if(!list.length||list[list.length-1].renderIndex<=group.renderIndex){list.push(group);return;}
    let lo=0,hi=list.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(list[mid].renderIndex<=group.renderIndex)lo=mid+1;else hi=mid;}
    list.splice(lo,0,group);
  }
  function runtimeCreateParticles(values,node){
    const rt=state.runtime;if(!rt)return null;
    const tc=component(node,'transform')||{position:[0,0]};
    const spawn={x:Number(tc.position?.[0])||0,y:Number(tc.position?.[1])||0};
    const count=clamp(Math.floor(Number(values?.Count)||1),1,10000),lifetime=Math.max(1,Number(values?.Lifetime)||1000);
    const index=Number.isFinite(Number(values?.Index))?Number(values.Index):0;
    const states=runtimeParticleStatesFromValues(values,node,spawn,null),s0=states[0];
    const group={
      active:true,count,lifetime,age:0,renderIndex:index,renderSerial:Number(rt.nextParticleRenderSerial)||1,emitterNodeId:node?.id||null,
      spawnX:spawn.x,spawnY:spawn.y,states,timeline:[],sampled:null,
      x:s0.rx,y:s0.ry,px:s0.rx,py:s0.ry,vx:s0.vx,vy:s0.vy,ax:s0.ax,ay:s0.ay,
      sx:s0.sx,sy:s0.sy,angle:s0.angle,strength:s0.strength,rgba:[0,0,0,1],css:'',alpha:1,cssDirty:true,
      type:s0.type,source:s0.source,src:s0.src,frames:s0.frames,fps:s0.fps,trail:null
    };
    rt.nextParticleRenderSerial=group.renderSerial+1;
    runtimeParticleBuildTimeline(group);runtimeParticleSample(group,0);
    if(group.type==='Trail')group.trail=[{x:group.x,y:group.y}];
    runtimeSetReactiveTarget(group,next=>runtimeUpdateParticleGroup(group,next||{}));
    runtimeInsertParticleGroup(rt,group);
    return group;
  }
  // Called when a live (ctx.ontick) input of this exact emission changed.
  function runtimeUpdateParticleGroup(group,values){
    if(!group?.active)return;
    const rt=state.runtime,emitter=group.emitterNodeId?rt?.nodeById?.get(group.emitterNodeId):null;
    const previous=group.states[0],spawn={x:group.spawnX,y:group.spawnY};
    const states=runtimeParticleStatesFromValues(values,emitter,spawn,previous),s0=states[0];
    const raw0=Array.isArray(values?.Particles)&&values.Particles.length?values.Particles[0]:values||{};
    const set=(v)=>v!==null&&v!==undefined;
    // Particle1 position/velocity are absolute: a changed value moves the whole emission there.
    if(set(raw0.PosX)&&s0.rx!==previous.rx)group.x=s0.rx;
    if(set(raw0.PosY)&&s0.ry!==previous.ry)group.y=s0.ry;
    if(set(raw0.VelocityX)&&s0.vx!==previous.vx)group.vx=s0.vx;
    if(set(raw0.VelocityY)&&s0.vy!==previous.vy)group.vy=s0.vy;
    if(set(values?.Lifetime))group.lifetime=Math.max(1,Number(values.Lifetime)||1);
    if(set(values?.Index)&&Number.isFinite(Number(values.Index))&&Number(values.Index)!==group.renderIndex){group.renderIndex=Number(values.Index);rt.particleOrderDirty=true;}
    group.states=states;
    runtimeParticleBuildTimeline(group);runtimeParticleSample(group,group.age);
  }
  function updateRuntimeParticles(dt){
    const rt=state.runtime,groups=rt?.particleGroups;if(!Array.isArray(groups)||!groups.length)return;
    const seconds=Math.max(0,Number(dt)||0),ms=seconds*1000;let write=0;
    for(let i=0;i<groups.length;i++){
      const g=groups[i];if(!g||!g.active)continue;
      const a0=g.age,a1=a0+ms;
      g.px=g.x;g.py=g.y;
      if(g.timeline.length){runtimeParticleAdvanceTransitions(g,a0,a1);runtimeParticleSample(g,a1);}
      g.vx+=g.ax*seconds;g.vy+=g.ay*seconds;g.x+=g.vx*seconds;g.y+=g.vy*seconds;g.age=a1;
      if(g.type==='Trail'){
        const pts=g.trail||(g.trail=[{x:g.px,y:g.py}]),last=pts[pts.length-1];
        if(!last||Math.hypot(last.x-g.x,last.y-g.y)>=.75)pts.push({x:g.x,y:g.y});
        const maxPoints=Math.max(2,Math.min(240,Math.ceil(g.lifetime/16.6667)));
        while(pts.length>maxPoints)pts.shift();
      }
      if(g.type==='Sprite'&&g.source==='Animation'&&g.frames.length){
        g.src=g.frames[Math.floor((g.age/1000)*Math.max(1,Number(g.fps)||8))%g.frames.length]||g.src;
      }
      if(g.age<g.lifetime)groups[write++]=g;
      else{g.active=false;runtimeReleaseReactiveTarget(g);}
    }
    groups.length=write;
  }

  // Sprites are tinted on a small offscreen canvas. Tinting with source-atop directly on the game canvas
  // only clips to what is already painted there (the whole scene), which filled the sprite's whole
  // rectangle with the color. Offscreen, source-atop clips to the sprite's own opaque pixels.
  function runtimeTintedParticleSprite(img,rgba,strength){
    let id=particleImageIds.get(img);if(!id){id=particleImageSerial++;particleImageIds.set(img,id);}
    const r=Math.round(clamp(rgba[0],0,1)*255),g=Math.round(clamp(rgba[1],0,1)*255),b=Math.round(clamp(rgba[2],0,1)*255),st=Math.round(clamp(strength,0,1)*255);
    const key=`${id}|${r},${g},${b},${st}`;
    let canvas=particleTintCache.get(key);
    if(canvas){particleTintCache.delete(key);particleTintCache.set(key,canvas);return canvas;}
    if(particleTintCache.size>=PARTICLE_TINT_LIMIT){
      const oldest=particleTintCache.keys().next().value;canvas=particleTintCache.get(oldest);particleTintCache.delete(oldest);
    }
    if(!canvas)canvas=document.createElement('canvas');
    const natural=Math.max(img.naturalWidth,img.naturalHeight),k=natural>512?512/natural:1;
    canvas.width=Math.max(1,Math.round(img.naturalWidth*k));canvas.height=Math.max(1,Math.round(img.naturalHeight*k));
    const c=canvas.getContext('2d',{willReadFrequently:true});
    if(!c)return null;
    c.imageSmoothingEnabled=false;
    c.drawImage(img,0,0,canvas.width,canvas.height);
    const amount=st/255,fr=1-amount+(r/255)*amount,fg=1-amount+(g/255)*amount,fb=1-amount+(b/255)*amount;
    try{
      // Same math as the Sprite component: each channel goes from the original pixel toward pixel*color by Strength.
      // Alpha is applied when drawing, so transparent pixels stay transparent.
      const image=c.getImageData(0,0,canvas.width,canvas.height),d=image.data;
      for(let i=0;i<d.length;i+=4){d[i]=Math.round(d[i]*fr);d[i+1]=Math.round(d[i+1]*fg);d[i+2]=Math.round(d[i+2]*fb);}
      c.putImageData(image,0,0);
    }catch{
      c.globalCompositeOperation='source-atop';c.globalAlpha=amount;c.fillStyle=`rgb(${r},${g},${b})`;c.fillRect(0,0,canvas.width,canvas.height);
    }
    particleTintCache.set(key,canvas);
    return canvas;
  }
  function runtimeDrawParticleSprite(ctx,group){
    const src=group.src;
    if(!src)return false;
    const img=getAssetImage(src);
    if(!img?.complete||!img.naturalWidth||!img.naturalHeight)return false;
    const size=constrainImageSize(img);
    if(!size)return false;
    const sx=Number.isFinite(group.sx)?group.sx:1,sy=Number.isFinite(group.sy)?group.sy:1;
    const width=size.w*Math.abs(sx),height=size.h*Math.abs(sy);
    if(!(width>0&&height>0))return false;
    ctx.globalAlpha=clamp(group.alpha,0,1);
    ctx.imageSmoothingEnabled=false;
    if(sx<0||sy<0)ctx.scale(sx<0?-1:1,sy<0?-1:1);
    const tinted=group.strength>0.001?runtimeTintedParticleSprite(img,group.rgba,group.strength):null;
    ctx.drawImage(tinted||img,-width/2,-height/2,width,height);
    return true;
  }
  function drawRuntimeParticleGroup(ctx,group,cam,halfWorldX,halfWorldY){
    if(!group?.active)return;
    if(group.emitterNodeId){const emitter=state.runtime?.nodeById?.get?.(group.emitterNodeId);if(emitter&&!runtimeNodeVisible(emitter))return;}
    const anchorX=group.x,anchorY=group.y;
    if(Math.abs(anchorX-(Number(cam?.x)||0))>halfWorldX+64||Math.abs(anchorY-(Number(cam?.y)||0))>halfWorldY+64)return;
    if(group.cssDirty)runtimeParticleRefreshCss(group);
    const type=group.type;
    ctx.save();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    if(type==='Trail'){
      const points=group.trail;
      if(points&&points.length>1){
        ctx.strokeStyle=group.css;ctx.lineWidth=Math.max(.5,4*Math.max(Math.abs(group.sx||0),Math.abs(group.sy||0)));ctx.lineCap='round';ctx.lineJoin='round';
        ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
        for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);
        ctx.stroke();
      }
    }else{
      ctx.translate(anchorX,anchorY);ctx.rotate((group.angle||0)*Math.PI/180);
      if(type==='Circle'){ctx.fillStyle=group.css;ctx.beginPath();ctx.ellipse(0,0,4*Math.abs(group.sx||0),4*Math.abs(group.sy||0),0,0,Math.PI*2);ctx.fill();}
      else if(type==='Box'){ctx.fillStyle=group.css;ctx.fillRect(-4*(group.sx||0),-4*(group.sy||0),8*(group.sx||0),8*(group.sy||0));}
      else if(type==='Sprite')runtimeDrawParticleSprite(ctx,group);
    }
    ctx.restore();
  }
  function drawRuntimeParticles(ctx,cam,halfWorldX,halfWorldY){for(const group of state.runtime?.particleGroups||[])drawRuntimeParticleGroup(ctx,group,cam,halfWorldX,halfWorldY);}
  // Keeps the (renderIndex, creation order) draw order without sorting every frame.
  function runtimeParticleDrawList(rt){
    const list=rt.particleGroups||(rt.particleGroups=[]);
    if(rt.particleOrderDirty){list.sort((a,b)=>(a.renderIndex-b.renderIndex)||(a.renderSerial-b.renderSerial));rt.particleOrderDirty=false;}
    return list;
  }
  function runtimeSnapshotParticleGroups(){return (state.runtime?.particleGroups||[]).filter(g=>g?.active).map(g=>runtimeClone(g));}
  function runtimeRestoreParticleGroups(saved){
    const rt=state.runtime;
    for(const g of rt.particleGroups||[])runtimeReleaseReactiveTarget(g);
    rt.particleGroups=Array.isArray(saved)?saved.filter(g=>g&&Array.isArray(g.states)&&g.states.length):[];
    rt.particleOrderDirty=true;
  }
  // Decodes sprite assets used by createParticles when play starts, so the first particles do not
  // stall the first frames waiting for image decoding.
  function runtimeWarmParticleAssets(){
    const rt=state.runtime;if(!rt)return;
    const seen=new Set(),base=window.UIXScriptNodes?.particleStateBase??4;
    const warm=src=>{if(!src||seen.has(src))return;seen.add(src);try{const img=getAssetImage(src);img?.decode?.().catch(()=>{});}catch{}};
    for(const list of Object.values(rt.dynamicScriptsByNode||{})){
      for(const sn of Array.isArray(list)?list:[]){
        if(sn?.defName!=='createParticles'||!Array.isArray(sn.values))continue;
        for(let i=base;i<sn.values.length;i++){
          const flat=flattenEditor(sn.values[i]),pick=name=>flat.find(x=>x.entry?.name===name)?.entry?.selected;
          if(pick('Type')==='Sprite'){
            if(pick('Source')==='Animation'){
              for(const node of rt.nodeList||[])for(const a of component(node,'animationsprite')?.animations||[])if(String(a?.name||'')===String(pick('Animation')||''))for(const f of a.sprites||[])warm(f?.src);
            }else warm(runtimeParticleSpriteSource(pick('Sprite')));
          }
        }
      }
    }
  }
  function runtimeSubCameraNameError(node,value){
    const name=String(value??'').trim();
    const normalized=name.toLowerCase().replace(/\s+/g,'');
    if(!name)return 'Sub Camera name is required';
    if(['none','maincam','maincamera'].includes(normalized))return 'None and Main Cam are reserved names';
    const duplicate=runtimeAllNodes().find(({node:other})=>other.id!==node?.id&&String(component(other,'subcamera')?.name||'').trim().toLowerCase()===name.toLowerCase());
    return duplicate?'Sub Camera name already exists':'';
  }
  function runtimeSetSubCamera(node,values={}){
    const c=runtimeSetComponent(node,'subcamera',sub=>{
      if(values.Name!==undefined){const err=runtimeSubCameraNameError(node,values.Name);if(!err)sub.name=String(values.Name).trim();}
      if(values.camX!==undefined||values.CamX!==undefined)sub.camX=Number(values.camX??values.CamX)||0;
      if(values.camY!==undefined||values.CamY!==undefined)sub.camY=Number(values.camY??values.CamY)||0;
      if(values.camSizeX!==undefined||values.CamSizeX!==undefined)sub.camSizeX=Math.max(1,Number(values.camSizeX??values.CamSizeX)||1);
      if(values.camSizeY!==undefined||values.CamSizeY!==undefined)sub.camSizeY=Math.max(1,Number(values.camSizeY??values.CamSizeY)||1);
      if(values.camAngle!==undefined||values.CamAngle!==undefined)sub.camAngle=Number(values.camAngle??values.CamAngle)||0;
    });
    return !!c;
  }
  function runtimeSetCanvas(node,values={}){
    const c=runtimeSetComponent(node,'canvas',canvas=>{
      const sourceValue=values.source??values.Source??values['Sub Camera'];
      if(sourceValue!==undefined){
        let source=String(sourceValue||'');
        if(source==='None')source='';
        else if(source==='Main Cam'||source==='main')source='main';
        else {
          const match=runtimeAllNodes().find(({node:other})=>String(other.id)===source||`${component(other,'subcamera')?.name||''} [${other.numericId}]`===source);
          if(match&&component(match.node,'subcamera'))source=match.node.id; else source='';
        }
        canvas.source=source;
      }
      const num=(...keys)=>{for(const key of keys){if(values[key]!==undefined)return Number(values[key]);}return undefined;};
      const width=num('Width','width'),height=num('Height','height'),px=num('PosX','positionX'),py=num('PosY','positionY'),sx=num('ScaleX','scaleX'),sy=num('ScaleY','scaleY');
      if(width!==undefined&&Number.isFinite(width))canvas.width=Math.max(1,width);
      if(height!==undefined&&Number.isFinite(height))canvas.height=Math.max(1,height);
      if(px!==undefined&&Number.isFinite(px))canvas.position[0]=px;
      if(py!==undefined&&Number.isFinite(py))canvas.position[1]=py;
      if(sx!==undefined&&Number.isFinite(sx))canvas.scale[0]=sx;
      if(sy!==undefined&&Number.isFinite(sy))canvas.scale[1]=sy;
      if(values.Render!==undefined||values.render!==undefined)canvas.render=String(values.Render??values.render).toLowerCase();
      if(values.Pixelated!==undefined||values.pixelated!==undefined)canvas.pixelated=!!(values.Pixelated??values.pixelated);
      if(values['BG Color']!==undefined||values.bgCol!==undefined)canvas.bgCol=values['BG Color']??values.bgCol;
    });
    return !!c;
  }
  function runtimeSetComponent(node,type,mutator){
    if(!node)return null;let c=component(node,type);if(!c){try{c=createComponent(type);node.components.push(c);}catch{return null;}}const renderOnlyType=type==='sprite'||type==='text'||type==='colorinput'||type==='input'||type==='progressbar'||type==='animationsprite';let beforeJson=null;if(renderOnlyType&&state.runtime?.running){try{beforeJson=JSON.stringify(c);}catch{beforeJson=null;}}
    mutator(c);
    if(beforeJson!==null){let unchanged=false;try{unchanged=JSON.stringify(c)===beforeJson;}catch{unchanged=false;}if(unchanged)return c;}
    normalizeNode(node);const body=state.runtime.bodyById?.get(node.id);if(body){if(type==='physics'){body.physics=clone(c);body._massCache=null;body._massKey='';}if(type==='collider')body.collider=clone(c);if(type==='joints'){body.joints=clone(c);runtimeRebuildCaches();}if(['sprite','text','colorinput','input','progressbar','animationsprite'].includes(type))body._renderCache=null;body._shapeDirty=true;body._massDirty=true;const inList=state.runtime.physicsBodies.includes(body),jointed=Array.isArray(state.runtime.joints)&&state.runtime.joints.some(j=>j.bodyA===body||j.bodyB===body),should=!!body.physics||!!body.collider||jointed;if(should&&!inList)state.runtime.physicsBodies.push(body);if(!should&&inList)state.runtime.physicsBodies.splice(state.runtime.physicsBodies.indexOf(body),1);}return c;
  }
  async function prepareRuntimeMic(){
    ensureGameSettings();
    if(state.game.requirements?.['Use Mic']!==true)return null;
    if(!window.UIXRuntimeEngine?.prepareMicrophone)throw new Error('Microphone runtime support is unavailable');
    const stream=await window.UIXRuntimeEngine.prepareMicrophone(state.game);
    const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)throw new Error('Web Audio is unavailable');
    const audioContext=new AudioContext();const source=audioContext.createMediaStreamSource(stream);const analyser=audioContext.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.15;source.connect(analyser);
    return {enabled:true,decibel:-100,speech:'',stream,audioContext,source,analyser,buffer:new Uint8Array(analyser.fftSize),speechRecognition:null,speechActive:false,pickupActive:false};
  }
  function cleanupRuntimeMic(){
    const mic=state.runtime?.mic;if(!mic)return;
    try{if(mic.speechRecognition){mic.speechActive=false;mic.speechRecognition.onend=null;mic.speechRecognition.stop();}}catch{}
    try{mic.source?.disconnect();}catch{}
    try{mic.audioContext?.close();}catch{}
    try{mic.stream?.getTracks?.().forEach(t=>t.stop());}catch{}
    if(state.runtime?.mic)state.runtime.mic={enabled:false,decibel:-100,speech:'',stream:null,audioContext:null,source:null,analyser:null,buffer:null,speechRecognition:null,speechActive:false,pickupActive:false};
  }
  function updateRuntimeMic(){
    const mic=state.runtime?.mic;if(!mic?.enabled||!mic.analyser||!mic.buffer)return;
    mic.analyser.getByteTimeDomainData(mic.buffer);let sum=0;for(const v of mic.buffer){const d=(v-128)/128;sum+=d*d;}
    const rms=Math.sqrt(sum/mic.buffer.length);mic.decibel=rms>0?Math.max(-100,20*Math.log10(rms)):-100;
    const picked=mic.decibel>-55;if(picked&&!mic.pickupActive)dispatchRuntimeEvent('onAudioPickup','pickup',{decibel:mic.decibel});mic.pickupActive=picked;
  }
  function runtimeStartSpeechRecognition(){
    const mic=state.runtime?.mic;if(!mic?.enabled)return false;
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Recognition){state.runtime.lastError='Speech recognition is not supported by this browser';return false;}
    try{if(mic.speechRecognition)runtimeStopSpeechRecognition();const rec=new Recognition();rec.lang=state.game.mic?.speechLanguage||'en-US';rec.continuous=state.game.mic?.continuous!==false;rec.interimResults=state.game.mic?.interimResults!==false;rec.onresult=e=>{let text='';for(let i=0;i<e.results.length;i++)text+=e.results[i][0]?.transcript||'';mic.speech=text.trim();};rec.onerror=e=>{if(e?.error!=='no-speech')state.runtime.lastError=`Speech recognition: ${e?.error||'error'}`;};rec.onend=()=>{mic.speechRecognition=null;if(mic.speechActive){setTimeout(()=>{if(mic.speechActive)runtimeStartSpeechRecognition();},50);}};mic.speechRecognition=rec;mic.speechActive=true;rec.start();return true;}catch(err){state.runtime.lastError=String(err?.message||err);return false;}
  }
  function runtimeStopSpeechRecognition(){const mic=state.runtime?.mic;if(!mic)return false;mic.speechActive=false;try{mic.speechRecognition?.stop();}catch{}mic.speechRecognition=null;return true;}

  function runtimeVariableProxy(scope,node){
    const target=Object.create(null),rt=state.runtime;
    return new Proxy(target,{
      get(_target,prop){
        if(typeof prop!=='string')return undefined;
        if(prop==='toJSON')return ()=>Object.fromEntries(runtimeVariableArray(scope,node).map(v=>[v.name,v.value]));
        return runtimeVariableRecord(scope,prop,node)?.value;
      },
      has(_target,prop){return typeof prop==='string'&&!!runtimeVariableRecord(scope,prop,node);},
      ownKeys(){return runtimeVariableArray(scope,node).map(v=>String(v.name));},
      getOwnPropertyDescriptor(_target,prop){
        if(typeof prop!=='string')return undefined;
        const rec=runtimeVariableRecord(scope,prop,node);
        return rec?{enumerable:true,configurable:true,get(){return rec.value}}:undefined;
      },
      set(_target,prop,value){
        if(typeof prop!=='string')return false;
        const rec=runtimeVariableRecord(scope,prop,node);if(!rec)return false;
        if(scope==='Server'&&window.UIXNetwork?.setServerVariable)return !!window.UIXNetwork.setServerVariable(prop,value);
        if(rec.dataType==='Bool')rec.value=!!value;
        else if(rec.dataType==='Int')rec.value=Number(value);
        else if(rec.dataType==='List')rec.value=Array.isArray(value)?value:parseListValue(value);
        else if(rec.dataType==='Color')rec.value=normalizeVariableColor(value);
        else rec.value=String(value);
        if(scope==='Scene'&&rt.activeSceneVariableOverlayIndexMap){
          const index=rt.activeSceneVariableOverlayIndexMap.get(prop);
          if(Number.isInteger(index)){
            const base=rt.sceneVariablesByScene?.[String(rt.sceneId||'')]?.[index];
            if(base)base.value=rec.value;
            const dirty=rt.activeSceneVariableOverlayDirty||[];
            if(!dirty.includes(index))dirty.push(index);
          }
        }
        return true;
      }
    });
  }

  function runtimeContext(node){
    const body=runtimeBodyForNode(node),text=node?component(node,'text'):null,input=node?component(node,'input'):null,sprite=node?component(node,'sprite'):null,anim=node?component(node,'animationsprite'):null,progress=node?component(node,'progressbar'):null,physics=body?(body.physics||{}):(node?component(node,'physics'):null),collider=body?(body.collider||{}):(node?component(node,'collider'):null);
    const locals=runtimeVariableProxy('Local',node),globals=runtimeVariableProxy('Global',node),serverVars=runtimeVariableProxy('Server',node),sceneVars=runtimeVariableProxy('Scene',node);
    const joy=state.runtime.shared?.joystickObject||Object.create(null);
    const expressionColorHelpers={
      rgb:(r,g,b)=>rgbaToHex([Number(r)/255,Number(g)/255,Number(b)/255,1]),
      rgba:(r,g,b,a)=>{const alpha=Number(a);return rgbaToHex([Number(r)/255,Number(g)/255,Number(b)/255,alpha>1?alpha/255:alpha]);}
    };
    const velocity={};
    const setVX=v=>{if(body&&v!==null&&v!==undefined)body.vx=Number(v)||0;};
    const setVY=v=>{if(body&&v!==null&&v!==undefined)body.vy=Number(v)||0;};
    const setOmega=v=>{if(body&&v!==null&&v!==undefined)body.omega=(Number(v)||0)*Math.PI/180;};
    Object.defineProperties(velocity,{
      velocityX:{enumerable:true,get:()=>Number(body?.vx)||0,set:setVX},
      velocityY:{enumerable:true,get:()=>Number(body?.vy)||0,set:setVY},
      angularVelocity:{enumerable:true,get:()=>Number(body?.omega||0)*180/Math.PI,set:setOmega},
      x:{enumerable:true,get:()=>Number(body?.vx)||0,set:setVX},
      y:{enumerable:true,get:()=>Number(body?.vy)||0,set:setVY},
      vx:{enumerable:true,get:()=>Number(body?.vx)||0,set:setVX},
      vy:{enumerable:true,get:()=>Number(body?.vy)||0,set:setVY},
      omega:{enumerable:true,get:()=>Number(body?.omega)||0,set:v=>{if(body&&v!==null&&v!==undefined)body.omega=Number(v)||0;}},
      angularX:{enumerable:true,get:()=>Number(body?.omega||0)*180/Math.PI,set:setOmega},
      angular_velocity:{enumerable:true,get:()=>Number(body?.omega||0)*180/Math.PI,set:setOmega}
    });
    const colorInput=node?component(node,'colorinput'):null;
    const applySetVisible=value=>runtimeSetVisible(node,!!value);
    const applySetVariable=(v)=>runtimeSetVariable(v?.Type,v?.Name,v?.Value,node,v?.Operation,v?.Index,v?.ValueType);
    const applySetTransform=(v)=>{
      const b=runtimeBodyForNode(node);if(!b)return;
      const num=(x,f)=>{if(x===null||x===undefined||x==='')return f;const n=Number(x);return Number.isFinite(n)?n:f;};
      const t=b.t||component(node,'transform');if(!t)return;
      if(v?.PosX!==null&&v?.PosX!==undefined)t.position[0]=num(v.PosX,Number(t.position?.[0])||0);
      if(v?.PosY!==null&&v?.PosY!==undefined)t.position[1]=num(v.PosY,Number(t.position?.[1])||0);
      if(v?.ScaleX!==null&&v?.ScaleX!==undefined)t.scale[0]=num(v.ScaleX,Number(t.scale?.[0])||1);
      if(v?.ScaleY!==null&&v?.ScaleY!==undefined)t.scale[1]=num(v.ScaleY,Number(t.scale?.[1])||1);
      if(v?.Angle!==null&&v?.Angle!==undefined)t.angle[0]=num(v.Angle,Number(t.angle?.[0])||0);
      b.t={position:[...(t.position||[0,0])],scale:[...(t.scale||[1,1])],angle:[...(t.angle||[0]) ]};b._shapeDirty=true;b._aabbCache=null;b._aabbCacheKey=null;
    };
    const applySetVelocity=(v)=>{
      const b=runtimeBodyForNode(node);if(!b)return;
      const num=(x,f)=>{if(x===null||x===undefined||x==='')return f;const n=Number(x);return Number.isFinite(n)?n:f;};
      if(v?.VelocityX!==null&&v?.VelocityX!==undefined)b.vx=num(v.VelocityX,Number(b.vx)||0);
      if(v?.VelocityY!==null&&v?.VelocityY!==undefined)b.vy=num(v.VelocityY,Number(b.vy)||0);
      if(v?.AngularVelocity!==null&&v?.AngularVelocity!==undefined)b.omega=num(v.AngularVelocity,Number(b.omega||0)*180/Math.PI)*Math.PI/180;
    };
    const applySetText=v=>runtimeSetComponent(node,'text',c=>{Object.keys(v||{}).forEach(k=>{if(v[k]===null||v[k]===undefined)return;const map={'Text':'txt','FG Color':'fgcol','BG Color':'bg','Font Size':'fontSize','Font Family':'fontFamily','Align':'align','Justify':'justify','PosX':'positionX','PosY':'positionY','Border':'border','Border Color':'borderColor','Border Width':'borderWidth'};const dest=map[k];if(dest==='positionX')c.position[0]=Number(v[k]);else if(dest==='positionY')c.position[1]=Number(v[k]);else if(dest==='borderColor'){c.border=c.border||{};c.border.color=v[k];}else if(dest==='borderWidth'){c.border=c.border||{};c.border.width=Number(v[k]);}else if(dest)c[dest]=v[k];});});
    const applySetSprite=v=>runtimeSetComponent(node,'sprite',c=>{
      const has=(key)=>Object.prototype.hasOwnProperty.call(v||{},key)&&v[key]!==null&&v[key]!==undefined&&v[key]!=='';
      const setAxis=(key,property,index,minimum=-Infinity)=>{
        if(!has(key))return;
        const number=Number(v[key]);if(!Number.isFinite(number))return;
        if(!Array.isArray(c[property]))c[property]=[0,0];
        c[property][index]=Math.max(minimum,number);
      };
      if(has('Type')&&['Image','Texture'].includes(v.Type))c.renderType=v.Type;
      if(has('Source')&&['Sprite','Animation'].includes(v.Source))c.sourceType=v.Source;
      if(has('Scale Type')&&['Stretch','Crop'].includes(v['Scale Type']))c.scaleType=v['Scale Type'];
      if(has('Modulate'))c.modulate=v.Modulate;
      if(has('Strength')){const strength=Number(v.Strength);if(Number.isFinite(strength))c.strength=clamp(strength/100,0,1);}
      if(has('Opacity')){const opacity=Number(v.Opacity);if(Number.isFinite(opacity))c.opacity=clamp(opacity/100,0,1);}
      if(has('Pixelated'))c.pixelated=!!v.Pixelated;
      setAxis('Position X','position',0);setAxis('Position Y','position',1);
      setAxis('Size X','size',0,0);setAxis('Size Y','size',1,0);
      setAxis('Texture Size X','textureSize',0,0);setAxis('Texture Size Y','textureSize',1,0);
      const source=has('Source')?v.Source:null;
      if(source!=='Animation'&&has('Sprite')){
        const asset=(state.assets.Sprite||[]).find(a=>a.name===v.Sprite);
        if(asset){c.name=asset.name;c.src=asset.value;c.sourceType='Sprite';}
      }
      if(source!=='Sprite'&&has('Animation')){c.animation=v.Animation;c.sourceType='Animation';}
    });
    const applySetInputComponent=v=>runtimeSetComponent(node,'input',c=>{const map={'Text':'txt','Placeholder':'placeholder','Width':'width','Height':'height','Multiline':'multiline','FG Color':'fgCol','BG Color':'bgCol','Outline Color':'outlineCol','Font Size':'fontSize','Font Family':'fontFamily','Align':'align','Justify':'justify','Padding':'padding','Outline Width':'outlineWidth','Border Radius':'borderRadius','Max Length':'maxLength','PosX':'positionX','PosY':'positionY','ScaleX':'scaleX','ScaleY':'scaleY'};Object.keys(v||{}).forEach(k=>{if(v[k]===null||v[k]===undefined)return;const d=map[k];if(d==='positionX')c.position[0]=Number(v[k]);else if(d==='positionY')c.position[1]=Number(v[k]);else if(d==='scaleX')c.scale[0]=Number(v[k]);else if(d==='scaleY')c.scale[1]=Number(v[k]);else if(d)c[d]=d==='multiline'?!!v[k]:d==='width'||d==='height'||d==='fontSize'||d==='padding'||d==='outlineWidth'||d==='borderRadius'||d==='maxLength'?Number(v[k]):v[k];});});
    const applySetPhysics=v=>{
      if(!node)return;
      const map={'Fixed Rotation':'fixedRotation','isCollider':'isCollider','Body':'body','Mass':'mass','Gravity':'gravity','Friction':'friction','Bounciness':'bounciness'};
      const entries=Object.entries(v||{}).filter(([key,value])=>map[key]&&value!==null&&value!==undefined);
      if(!entries.length)return;
      let c=component(node,'physics'),created=false;
      if(!c){
        try{c=createComponent('physics');node.components.push(c);normalizeNode(node);c=component(node,'physics');created=true;}catch{return;}
      }
      if(!c)return;
      let changed=created,massChanged=created;
      for(const [key,value] of entries){
        const dest=map[key];let next=value;
        if(dest==='body'){
          next=String(value);
          if(!['Static','Kinematic','Dynamic'].includes(next))continue;
        }else if(dest==='fixedRotation'||dest==='isCollider')next=!!value;
        else{
          next=Number(value);if(!Number.isFinite(next))continue;
          if(dest==='mass'||dest==='friction')next=Math.max(0,next);
          if(dest==='bounciness')next=clamp(next,0,1);
        }
        if(Object.is(c[dest],next))continue;
        c[dest]=next;changed=true;
        if(dest==='mass'||dest==='fixedRotation'||dest==='body')massChanged=true;
      }
      if(!changed)return;
      const body=state.runtime.bodyById?.get(node.id);
      if(!body)return;
      body.physics=clone(c);
      if(massChanged){body._massCache=null;body._massKey='';body._massDirty=true;}
      const list=state.runtime.physicsBodies||(state.runtime.physicsBodies=[]);
      const inList=list.includes(body),jointed=Array.isArray(state.runtime.joints)&&state.runtime.joints.some(j=>j.bodyA===body||j.bodyB===body);
      const should=!!body.physics||!!body.collider||jointed;
      if(should&&!inList)list.push(body);
      if(!should&&inList)list.splice(list.indexOf(body),1);
    };
    const applySetCollider=v=>runtimeSetComponent(node,'collider',c=>{if(v?.Collider!==null&&v?.Collider!==undefined)c.collidable=!!v.Collider;if(v?.Type!==null&&v?.Type!==undefined)c.shapeType=v.Type;c.transform=c.transform||{position:[0,0],scale:[1,1],angle:[0]};if(v?.PosX!==null&&v?.PosX!==undefined)c.transform.position[0]=Number(v.PosX);if(v?.PosY!==null&&v?.PosY!==undefined)c.transform.position[1]=Number(v.PosY);if(v?.ScaleX!==null&&v?.ScaleX!==undefined)c.transform.scale[0]=Number(v.ScaleX);if(v?.ScaleY!==null&&v?.ScaleY!==undefined)c.transform.scale[1]=Number(v.ScaleY);if(v?.Angle!==null&&v?.Angle!==undefined)c.transform.angle[0]=Number(v.Angle);if(v?.['Collision Filter']!==null&&v?.['Collision Filter']!==undefined){const raw=v['Collision Filter'];const values=Array.isArray(raw)?raw:(typeof raw==='string'?(()=>{const text=raw.trim();if(!text)return [];try{const parsed=JSON.parse(text);return Array.isArray(parsed)?parsed:text.split(',');}catch{return text.replace(/^\s*\[|\]\s*$/g,'').split(',');}})():[]);c.collisionFilter=[...new Set(values.map(Number).filter(Number.isInteger))];}});
    const applySetProgressBar=v=>runtimeSetComponent(node,'progressbar',c=>Object.keys(v||{}).forEach(k=>{if(v[k]===null||v[k]===undefined)return;const map={'Width':'width','Height':'height','Value':'value','Min':'min','Max':'max','PosX':'positionX','PosY':'positionY','BG Color':'bgCol','Fill Color':'fillCol','TL':'tl','TR':'tr','BR':'br','BL':'bl','Outline Color':'outlineColor','Outline Size':'outlineSize','Direction':'direction'};const d=map[k];if(d==='positionX')c.position[0]=Number(v[k]);else if(d==='positionY')c.position[1]=Number(v[k]);else if(d)c[d]=v[k];if(d==='tl'||d==='tr'||d==='br'||d==='bl')c.cornerRadius[['tl','tr','br','bl'].indexOf(d)]=Number(v[k]);}));
    const applySetCamera=v=>{const c=state.runtime.camera||{};if(v?.Enabled!==null&&v?.Enabled!==undefined)c.enabled=!!v.Enabled;if(v?.PosX!==null&&v?.PosX!==undefined)c.x=Number(v.PosX),c.baseX=c.x;if(v?.PosY!==null&&v?.PosY!==undefined)c.y=Number(v.PosY),c.baseY=c.y;if(v?.Angle!==null&&v?.Angle!==undefined)c.angle=Number(v.Angle),c.baseAngle=c.angle;if(v?.Horizontal!==null&&v?.Horizontal!==undefined)c.horizontal=Number(v.Horizontal);if(v?.Vertical!==null&&v?.Vertical!==undefined)c.vertical=Number(v.Vertical);if(v?.Animation!==null&&v?.Animation!==undefined)c.followAnimation=v.Animation;if(v?.Speed!==null&&v?.Speed!==undefined)c.speed=Number(v.Speed);if(v?.Scale!==null&&v?.Scale!==undefined)c.scale=Math.max(.01,Number(v.Scale));if(v?.['BG Color']!==null&&v?.['BG Color']!==undefined)c.bgColor=v['BG Color'];if(v?.Follow!==null&&v?.Follow!==undefined){const t=runtimeAllNodes().find(({node:n})=>`${n.name} [${n.numericId}]`===String(v.Follow));c.followId=t?.node.id||((String(v.Follow).toLowerCase()==='this')?node?.id:'this');}};
    const applyFollowObject=v=>{const t=runtimeAllNodes().find(({node:n})=>`${n.name} [${n.numericId}]`===String(v?.Target));if(t)state.runtime.followTargets[node.id]={targetId:t.node.id,speed:Math.max(0,Number(v?.Speed)||0)};};
    const applyChase=v=>{const t=runtimeAllNodes().find(({node:n})=>`${n.name} [${n.numericId}]`===String(v?.Target));if(t){const old=state.runtime.aiTargets[node.id];const next={...(old||{}),kind:'chase',map:String(v?.Map||''),targetId:t.node.id,speed:Math.max(0,Number(v?.Speed)||0)};if(old&&(old.map!==next.map||old.targetId!==next.targetId||old.speed!==next.speed)){next.path=null;next.pathIndex=0;}state.runtime.aiTargets[node.id]=next;}};
    const applyAvoid=v=>{const t=runtimeAllNodes().find(({node:n})=>`${n.name} [${n.numericId}]`===String(v?.Target));if(t)state.runtime.aiTargets[node.id]={kind:'avoid',map:String(v?.Map||''),targetId:t.node.id,speed:Math.max(0,Number(v?.Speed)||0)};};
    const applySetSubCam=v=>runtimeSetSubCamera(node,{Name:v?.Name,camX:v?.['Cam X'],camY:v?.['Cam Y'],camSizeX:v?.['Cam Size X'],camSizeY:v?.['Cam Size Y'],camAngle:v?.['Cam Angle']});
    const applySetCanvas=v=>runtimeSetCanvas(node,v||{});
    const applySetNode=v=>{if(node){if(v?.Name!==null&&v?.Name!==undefined)node.name=String(v.Name);if(v?.Id!==null&&v?.Id!==undefined){const n=Number(v.Id);if(Number.isFinite(n))node.numericId=n;}}};
    const applyTag=(value,remove=false)=>{const tag=String(value??'').trim();if(!tag)return false;const c=runtimeSetComponent(node,'tag',comp=>{comp.tags=Array.isArray(comp.tags)?comp.tags:[];const index=comp.tags.findIndex(x=>String(x).toLocaleLowerCase()===tag.toLocaleLowerCase());if(remove){if(index>=0)comp.tags.splice(index,1);}else if(index<0)comp.tags.push(tag);});if(c&&state.runtime.shared){state.runtime.shared.tagNames=[...new Set((state.runtime.nodeList||[]).flatMap(n=>component(n,'tag')?.tags||[]).map(x=>String(x||'').trim()).filter(Boolean))];}return !!c;};
    // ---- Joint control (ScriptNodes: setJoint / breakJoint / getJoint, and ctx.joints) ----
    const jointDefs=()=>{const b=state.runtime.bodyById?.get(node?.id);return Array.isArray(b?.joints?.joints)?b.joints.joints:[];};
    const findJointDef=name=>{const list=jointDefs(),want=String(name??'').trim();if(!list.length)return null;if(!want)return list.length===1?list[0]:null;return list.find(j=>String(j.name||'')===want)||null;};
    const jointEntry=def=>(state.runtime.joints||[]).find(j=>j.def===def)||null;
    const jointStateOf=def=>{const e=jointEntry(def);return window.UIXRuntimeEngine?.jointState?window.UIXRuntimeEngine.jointState(e||{def}):{enabled:def.enabled!==false,broken:!!def.broken,angle:0,speed:0,load:0};};
    const applySetJoint=v=>{
      const d=findJointDef(v?.Joint);if(!d)return false;
      const has=x=>x!==null&&x!==undefined&&x!=='';
      const num=x=>{const n=Number(x);return Number.isFinite(n)?n:null;};
      const setNum=(key,x,min=-Infinity,max=Infinity)=>{if(!has(x))return;const n=num(x);if(n!==null)d[key]=Math.min(max,Math.max(min,n));};
      const setBool=(key,x)=>{if(has(x))d[key]=!!x;};
      if(has(v.Enabled)){d.enabled=!!v.Enabled;if(d.enabled)d.broken=false;}
      setBool('enableMotor',v.Motor);setNum('motorSpeed',v['Motor Speed']);setNum('maxMotorTorque',v['Motor Torque'],0);
      setBool('enableLimit',v.Limit);setNum('lowerAngle',v['Lower Angle'],-180,180);setNum('upperAngle',v['Upper Angle'],-180,180);
      setNum('frictionTorque',v['Friction Torque'],0);setNum('angularFrequency',v['Return Spring'],0);setNum('angularDamping',v['Return Damp'],0);
      if(has(v['Target Angle'])){const n=num(v['Target Angle']);if(n!==null){d.targetAngle=n;if(!(Number(d.angularFrequency)>0)){d.angularFrequency=4;d.angularDamping=.8;}}}
      setNum('frequency',v.Frequency,0);setNum('dampingRatio',v.Damping,0,1);setNum('distance',v.Distance,0);setNum('maxLength',v['Max Length'],0);setNum('breakForce',v['Break Force'],0);
      if(has(v['Anchor Speed'])){const n=num(v['Anchor Speed']);if(n!==null&&n>0)d._moveSpeed=n;}
      const setAnchor=(key,x,y)=>{if(!has(x)&&!has(y))return;const cur=(d._anchorTarget&&d._anchorTarget[key])||d[key]||[0,0];const nx=has(x)&&num(x)!==null?num(x):cur[0],ny=has(y)&&num(y)!==null?num(y):cur[1];d._anchorTarget=d._anchorTarget||{};d._anchorTarget[key]=[nx,ny];};
      const rev=d.type==='Revolute';
      setAnchor(rev?'parent':'anchorA',v['Anchor A X'],v['Anchor A Y']);setAnchor(rev?'child':'anchorB',v['Anchor B X'],v['Anchor B Y']);
      return true;
    };
    const applyBreakJoint=name=>{const d=findJointDef(name);if(!d)return false;d.enabled=false;d.broken=true;return true;};
    const applyGetJoint=name=>{const d=findJointDef(name);return d?jointStateOf(d):null;};
    const ctx={
      jointNames:jointDefs().map(j=>String(j.name||'')).filter(Boolean),
      get joints(){const out={};for(const d of jointDefs())out[d.name]=jointStateOf(d);return out;},
      setJoint:applySetJoint,breakJoint:applyBreakJoint,getJoint:applyGetJoint,
      local:locals,global:globals,server:serverVars,serverClient:(window.UIXNetwork?.getClients?.()||[]),network:window.UIXNetwork||null,scene:sceneVars,sceneVariables:sceneVars,
      transform:body?.t||component(node,'transform')||{},camera:expressionCameraSnapshot($('#runtimeCanvas'),state.runtime.camera||state.camera),screen:runtimeExpressionScreenSnapshot($('#runtimeCanvas'),state.runtime.camera||state.camera),col:expressionColorHelpers,list:{pickRandom:arr=>{const values=Array.isArray(arr)?arr:[];return values.length?values[Math.floor(Math.random()*values.length)]:null;}},velocity,events:state.runtime.events||{key:createRuntimeKeyEventState(),lastKey:''},velocityX:Number(body?.vx)||0,velocityY:Number(body?.vy)||0,angularVelocity:Number(body?.omega||0)*180/Math.PI,angularX:Number(body?.omega||0)*180/Math.PI,text:text||{},input:{get value(){return String(input?.txt??'');},get align(){return input?.align||'Center';},get justify(){return input?.justify||'Left';}},get color_value(){const raw=String(colorInput?.color||'#FFFFFF');try{return rgbaToHex(parseColor(raw)).slice(0,7).toUpperCase();}catch{return raw;}},colorInput:colorInput||{},inputComponent:input||{},sprite:sprite||{},animations:anim?.animations||[],progressBar:progress||{},physics:physics||{},collider:collider||{},get isVisible(){return runtimeNodeVisible(node);},node,scene:state.runtime.scene,sceneList:state.scenes,keybinds:keybindOptions(),inputs:state.runtime.inputs||{},joystick:joy,joysticksList:state.runtime.shared?.joysticksList||[],mic:{get decibel(){return Number(state.runtime.mic?.decibel)||-100;},get speech(){return String(state.runtime.mic?.speech||'');},get active(){return !!state.runtime.mic?.enabled;},get speechActive(){return !!state.runtime.mic?.speechActive;}},startSpeechRecognition:runtimeStartSpeechRecognition,stopSpeechRecognition:runtimeStopSpeechRecognition,allNodes:state.runtime.shared?.allNodes||[],allNodeNames:state.runtime.shared?.allNodeNames||[],tagNames:state.runtime.shared?.tagNames||[],folderOptions:state.runtime.shared?.folderOptions||[],spriteAssets:state.runtime.shared?.spriteAssets||[],audioAssets:state.runtime.shared?.audioAssets||[],midiAssets:state.runtime.shared?.midiAssets||[],
      TouchUpX:Number(state.runtime.inputs?.TouchUpX)||0,TouchUpY:Number(state.runtime.inputs?.TouchUpY)||0,TouchDownX:Number(state.runtime.inputs?.TouchDownX)||0,TouchDownY:Number(state.runtime.inputs?.TouchDownY)||0,TouchMoveX:Number(state.runtime.inputs?.TouchMoveX)||0,TouchMoveY:Number(state.runtime.inputs?.TouchMoveY)||0,
      MouseUpX:Number(state.runtime.inputs?.MouseUpX)||0,MouseUpY:Number(state.runtime.inputs?.MouseUpY)||0,MouseDownX:Number(state.runtime.inputs?.MouseDownX)||0,MouseDownY:Number(state.runtime.inputs?.MouseDownY)||0,MouseMoveX:Number(state.runtime.inputs?.MouseMoveX)||0,MouseMoveY:Number(state.runtime.inputs?.MouseMoveY)||0,
      PointerUpX:Number(state.runtime.inputs?.PointerUpX)||0,PointerUpY:Number(state.runtime.inputs?.PointerUpY)||0,PointerDownX:Number(state.runtime.inputs?.PointerDownX)||0,PointerDownY:Number(state.runtime.inputs?.PointerDownY)||0,PointerMoveX:Number(state.runtime.inputs?.PointerMoveX)||0,PointerMoveY:Number(state.runtime.inputs?.PointerMoveY)||0,PointerId:Number(state.runtime.inputs?.PointerId)||0,PointerType:String(state.runtime.inputs?.PointerType||'mouse'),
      ScreenUpX:Number(state.runtime.inputs?.ScreenUpX)||0,ScreenUpY:Number(state.runtime.inputs?.ScreenUpY)||0,ScreenDownX:Number(state.runtime.inputs?.ScreenDownX)||0,ScreenDownY:Number(state.runtime.inputs?.ScreenDownY)||0,ScreenMoveX:Number(state.runtime.inputs?.ScreenMoveX)||0,ScreenMoveY:Number(state.runtime.inputs?.ScreenMoveY)||0,
      isVisible:()=>runtimeNodeVisible(node),
      setVisible:value=>{applySetVisible(value);return true;},
      createParticles:values=>runtimeCreateParticles(values,node),
      setVariable:(scope,name,value,operation,index,valueType)=>applySetVariable({Type:scope,Name:name,Value:value,Operation:operation,Index:index,ValueType:valueType}),
      saveVariable:(scope,name,storageType)=>runtimeSaveVariable(scope,name,storageType,node),
      loadVariable:(scope,name,storageType)=>runtimeLoadVariable(scope,name,storageType,node),
      setTransform:(x,y,sx,sy,angle)=>{applySetTransform({PosX:x,PosY:y,ScaleX:sx,ScaleY:sy,Angle:angle});return true;},
      setNode:(name,id)=>{applySetNode({Name:name,Id:id});return true;},
      setText:(v)=>applySetText(v),
      setSprite:(v)=>applySetSprite(v),
      setInputComponent:(v)=>applySetInputComponent(v),
      focusInput:()=>{const canvas=state.runtime?.renderCanvas||$('#runtimeCanvas');if(canvas&&node)openRuntimeTextInput(node,canvas);},
      blurInput:()=>{const ed=state.runtime?.textInputEditor;if(ed?.nodeId===node?.id)ed.el?.blur?.();},
      setPhysics:(v)=>applySetPhysics(v),
      setCollider:(v)=>applySetCollider(v),
      addTag:value=>applyTag(value,false),
      removeTag:value=>applyTag(value,true),
      setProgressBar:(v)=>applySetProgressBar(v),
      setVelocity:(x,y,angular)=>{applySetVelocity({VelocityX:x,VelocityY:y,AngularVelocity:angular});return true;},
      setCamera:(v)=>{applySetCamera(v);return true;},
      setSubCam:(v)=>applySetSubCam(v),
      setCanvas:(v)=>applySetCanvas(v),
      followObject:(label,speed)=>{applyFollowObject({Target:label,Speed:speed});return true;},
      chase:(mapLabel,label,speed)=>{applyChase({Map:mapLabel,Target:label,Speed:speed});return true;},
      avoid:(mapLabel,label,speed)=>{applyAvoid({Map:mapLabel,Target:label,Speed:speed});return true;},
      destroyObject:()=>{runtimeTerminateCurrentScript(ctx);return runtimeDestroyNode(node);},
      createObject:(label,x,y,angle,scaleX,scaleY,vx,vy,angular)=>{const t=runtimeAllNodes().find(({node:n})=>`${n.name} [${n.numericId}]`===String(label));if(!t)return null;return runtimeAddObject(t.node.id,x,y,angle,scaleX,scaleY,vx,vy,angular);},
      duplicateFolder:(label,x,y,sx,sy,angle,mue)=>runtimeDuplicateFolder(label||node?.id||'',x,y,sx,sy,angle,mue!==false),
      setTransformFolder:(label,x,y,sx,sy,angle,mue)=>{const rt=state.runtime;let folder=null;const wanted=String(label??'').trim();if(wanted){folder=(rt?.nodeEntries||[]).map(e=>e?.node).find(n=>n?.type==='folder'&&(String(n.folderId)===wanted||String(n.id)===wanted||`${n.name} [${n.folderId}]`===wanted))||null;}if(!folder)folder=rt?.parentById?.get(node?.id)||null;if(!folder?.type||folder.type!=='folder')return false;runtimeTransformFolder(folder,x,y,sx,sy,angle,mue!==false);return true;},
      playAudio:(v)=>runtimePlayAudio(v),stopAudio:()=>runtimeStopAudio(),clearAudio:()=>runtimeClearAudio(),
      isCollidedWith:(label,targetType)=>runtimeIsCollided(node,label,targetType),
      saveState:(name)=>runtimeSaveState(name),loadState:(name)=>{const ok=runtimeLoadState(name);if(ok)runtimeTerminateCurrentScript(ctx);return ok;},removeState:(name)=>runtimeRemoveState(name),clearState:()=>runtimeClearState(),
      runtime:state.runtime,
      loadScene:(name)=>{const ok=requestRuntimeSceneLoad(name);if(ok)runtimeTerminateCurrentScript(ctx);return ok;},
    };
    Object.defineProperties(ctx,{
      angularVelocity:{enumerable:true,configurable:true,get:()=>Number(body?.omega||0)*180/Math.PI,set:v=>{if(body&&v!==null&&v!==undefined)body.omega=Number(v||0)*Math.PI/180;}},
      omega:{enumerable:true,configurable:true,get:()=>Number(body?.omega)||0,set:v=>{if(body&&v!==null&&v!==undefined)body.omega=Number(v)||0;}}
    });
    for(const j of state.runtime.shared?.joysticksList||[]){const st=(state.runtime.joysticks||[]).find(x=>x.variable===j.variable)||{};const base=j.variable||'joystick';ctx[`${base}_distance`]=Number(st.distance)||0;ctx[`${base}_angle`]=Number(st.angle)||0;ctx[`${base}_value_x`]=Number(st.value_x)||0;ctx[`${base}_value_y`]=Number(st.value_y)||0;}
    return ctx;
  }
  let runtimeAudioContext=null,runtimeAudioMaster=null;
  const runtimeAudioBuffers=new Map(),runtimeAudioLoading=new Map();
  let runtimeMIDIContext=null;
  function runtimeMIDIBytes(value){
    if(value instanceof Uint8Array)return value;
    if(value instanceof ArrayBuffer)return new Uint8Array(value);
    if(typeof value!=='string')throw new Error('Invalid MIDI asset data');
    const comma=value.indexOf(',');
    const encoded=comma>=0?value.slice(comma+1):value;
    const bin=atob(encoded);
    const out=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
    return out;
  }
  function runtimeMIDISecondsMap(song){
    const ppq=Math.max(1,Number(song?.ppq||song?.ticksPerQuarter||480));
    const tempos=Array.isArray(song?.tempos)?song.tempos.slice().sort((a,b)=>Number(a.tick)-Number(b.tick)):[];
    const firstUs=60000000/Math.max(1,Number(song?.bpm)||120);
    return tick=>{
      let lastTick=0,lastSec=0,us=firstUs;
      for(const ev of tempos){
        const et=Math.max(0,Number(ev.tick)||0);
        if(et>tick)break;
        if(et>lastTick)lastSec+=(et-lastTick)*us/1000000/ppq;
        lastTick=et;
        const bpm=Number(ev.bpm);if(Number.isFinite(bpm)&&bpm>0)us=60000000/bpm;
      }
      return lastSec+Math.max(0,tick-lastTick)*us/1000000/ppq;
    };
  }
  function runtimePlayMIDI(asset,v){
    const parser=window.UIXMIDIParser;
    if(!parser?.parse)throw new Error('Offline MIDI parser is unavailable');
    const song=parser.parse(runtimeMIDIBytes(asset.value));
    const notes=[];
    const tickToSec=runtimeMIDISecondsMap(song);
    (song.tracks||[]).forEach((track,ti)=>{
      (track.notes||[]).forEach(note=>{
        const tick=Number(note.tick)||0,durTicks=Math.max(1,Number(note.duration)||1);
        const start=tickToSec(tick),end=tickToSec(tick+durTicks);
        notes.push({start,end:Math.max(start+0.01,end),pitch:Math.max(0,Math.min(127,Number(note.pitch)||0)),velocity:Math.max(1,Math.min(127,Number(note.velocity)||100)),track:ti});
      });
    });
    notes.sort((a,b)=>a.start-b.start||a.pitch-b.pitch);
    const songDuration=notes.reduce((m,n)=>Math.max(m,n.end),0);
    if(!songDuration)return null;
    if(!runtimeMIDIContext)runtimeMIDIContext=new (window.AudioContext||window.webkitAudioContext)();
    const audio=runtimeMIDIContext;
    if(audio.state==='suspended')audio.resume();
    const volume=clamp(Number(v?.volume??100),0,100)/100;const master=audio.createGain();master.gain.value=volume;master.connect(audio.destination);
    const oscillators=new Set();let timer=0,cursor=0,loops=0,stopped=false;
    const lookAhead=0.18,intervalMs=40,startAt=Math.min(songDuration,Math.max(0,Number(v?.start)||0)/1000),maxDuration=Math.max(0,Number(v?.duration)||0)/1000;
    const stopAt=maxDuration>0?Math.min(songDuration,startAt+maxDuration):songDuration;
    let base=audio.currentTime-startAt;
    while(cursor<notes.length&&notes[cursor].end<=startAt)cursor++;
    const fadeIn=Math.max(0,Number(v?.fadein)||0)/1000,fadeOut=Math.max(0,Number(v?.fadeout)||0)/1000;
    const wave=['sine','triangle','square','sawtooth'];
    let player;
    const cleanup=()=>{if(stopped)return;stopped=true;if(timer)clearTimeout(timer);oscillators.forEach(o=>{try{o.stop();}catch{}});oscillators.clear();try{master.disconnect();}catch{}};
    if(fadeIn>0){master.gain.setValueAtTime(0,base);master.gain.linearRampToValueAtTime(volume,base+fadeIn);}
    else master.gain.setValueAtTime(volume,base);
    const finish=()=>{cleanup();state.runtime.audio=state.runtime.audio.filter(x=>x!==player);};
    const scheduleNote=(n,when)=>{
      const osc=audio.createOscillator(),gain=audio.createGain(),dur=Math.max(0.01,n.end-Math.max(n.start,startAt)),vol=0.2*(n.velocity/127);
      osc.type=wave[n.track%wave.length];osc.frequency.value=440*Math.pow(2,(n.pitch-69)/12);
      gain.gain.setValueAtTime(0,when);gain.gain.linearRampToValueAtTime(vol,when+Math.min(0.008,dur*.25));
      gain.gain.setValueAtTime(vol,when+Math.max(0.009,dur-Math.min(0.012,dur*.2)));gain.gain.linearRampToValueAtTime(0,when+dur);
      osc.connect(gain).connect(master);osc.start(when);osc.stop(when+dur+0.02);oscillators.add(osc);osc.onended=()=>oscillators.delete(osc);
    };
    player={type:'midi',pause:()=>{cleanup();state.runtime.audio=state.runtime.audio.filter(x=>x!==player);}};
    const schedule=()=>{
      if(stopped)return;
      const now=audio.currentTime-base;
      if(now>=stopAt){
        if(v?.loop&&maxDuration<=0){loops++;base=audio.currentTime-startAt;cursor=0;while(cursor<notes.length&&notes[cursor].end<=startAt)cursor++;master.gain.cancelScheduledValues(audio.currentTime);master.gain.setValueAtTime(volume,audio.currentTime);timer=setTimeout(()=>{timer=0;schedule();},0);return;}
        if(fadeOut>0){const t=audio.currentTime;master.gain.cancelScheduledValues(t);master.gain.setValueAtTime(master.gain.value,t);master.gain.linearRampToValueAtTime(0,t+fadeOut);setTimeout(finish,fadeOut*1000+60);}else finish();
        return;
      }
      const horizon=Math.min(stopAt,now+lookAhead);
      while(cursor<notes.length&&notes[cursor].start<=horizon){const n=notes[cursor++];if(n.end<=startAt||n.end<=now)continue;const when=base+Math.max(n.start,startAt);if(when<audio.currentTime-0.01)continue;scheduleNote({...n,end:Math.min(n.end,stopAt)},when);}
      timer=setTimeout(()=>{timer=0;schedule();},intervalMs);
    };
    state.runtime.audio.push(player);schedule();return player;
  }
  function runtimeEnsureAudioContext(){
    const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return null;
    if(!runtimeAudioContext){
      try{runtimeAudioContext=new AudioContext({latencyHint:'interactive'});}catch{runtimeAudioContext=new AudioContext();}
      runtimeAudioMaster=runtimeAudioContext.createGain();runtimeAudioMaster.gain.value=1;runtimeAudioMaster.connect(runtimeAudioContext.destination);
    }
    if(runtimeAudioContext.state==='suspended')runtimeAudioContext.resume?.().catch?.(()=>{});
    return runtimeAudioContext;
  }
  async function runtimeDecodeAudio(asset){
    const key=asset?.name||asset?.value||'';if(!key)throw new Error('Invalid audio asset');
    if(runtimeAudioBuffers.has(key))return runtimeAudioBuffers.get(key);
    if(runtimeAudioLoading.has(key))return runtimeAudioLoading.get(key);
    const ctx=runtimeEnsureAudioContext();if(!ctx)throw new Error('Web Audio is unavailable');
    const promise=(async()=>{
      const response=await fetch(asset.value);if(!response.ok)throw new Error(`Audio load failed (${response.status})`);
      const data=await response.arrayBuffer();const buffer=await ctx.decodeAudioData(data.slice(0));if(ctx!==runtimeAudioContext)return buffer;runtimeAudioBuffers.set(key,buffer);return buffer;
    })().catch(err=>{runtimeAudioLoading.delete(key);throw err;});
    runtimeAudioLoading.set(key,promise);
    try{return await promise;}finally{runtimeAudioLoading.delete(key);}
  }
  function runtimeFallbackPlayAudio(asset,v){
    const audio=new Audio();audio.preload='auto';audio.src=asset.value;audio.loop=!!v?.loop;audio.volume=clamp(Number(v?.volume??100),0,100)/100;
    const pan=clamp(Number(v?.panValue??0),-1,1);let mediaSource=null,panner=null,usingGraph=false;try{const ac=runtimeEnsureAudioContext();if(ac?.createMediaElementSource&&runtimeAudioMaster){mediaSource=ac.createMediaElementSource(audio);panner=ac.createStereoPanner();panner.pan.value=pan;mediaSource.connect(panner).connect(runtimeAudioMaster);usingGraph=true;}}catch{}
    const start=Math.max(0,Number(v?.start)||0),duration=Math.max(0,Number(v?.duration)||0);let stopped=false,timer=0;
    const player={type:'audio-media',pause:()=>{if(stopped)return;stopped=true;if(timer)clearTimeout(timer);try{audio.pause();}catch{}try{if(usingGraph){panner?.disconnect();mediaSource?.disconnect();}}catch{}state.runtime.audio=state.runtime.audio.filter(a=>a!==player);}};
    const begin=()=>{if(stopped)return;try{audio.currentTime=start;}catch{}audio.play?.().catch?.(err=>{state.runtime.lastError=String(err?.message||err);});if(duration>0)timer=setTimeout(()=>player.pause(),duration);};
    audio.addEventListener('loadedmetadata',begin,{once:true});audio.addEventListener('error',()=>{if(!stopped)state.runtime.lastError='Audio playback failed';},{once:true});state.runtime.audio.push(player);try{audio.load();}catch{}if(audio.readyState>=1)begin();return player;
  }
  function runtimeWarmAudioAssets(){
    const assets=[...(state.assets.Audio||[])].filter(a=>a?.value&&String(a.value).length<=3000000);
    const warm=()=>{let i=0;const next=()=>{if(i>=assets.length)return;runtimeDecodeAudio(assets[i++]).catch(()=>{});if(window.requestIdleCallback)window.requestIdleCallback(next,{timeout:250});else setTimeout(next,40);};next();};
    if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:1200});else setTimeout(warm,200);
  }
  function runtimePlayAudio(v){
    const name=typeof v==='string'?v:v?.src;const asset=[...(state.assets.Audio||[]),...(state.assets.MIDI||[])].find(a=>a.name===name);if(!asset?.value)return;
    try{
      const isMIDI=asset.kind==='MIDI'||asset.type==='audio/midi'||/\.(mid|midi)$/i.test(asset.filename||'');if(isMIDI){runtimePlayMIDI(asset,v);return;}
      const ctx=runtimeEnsureAudioContext();if(!ctx||String(asset.value).length>8000000){runtimeFallbackPlayAudio(asset,v);return;}
      const key=asset?.name||asset?.value||'';if(!runtimeAudioBuffers.has(key)){runtimeDecodeAudio(asset).catch(()=>{});runtimeFallbackPlayAudio(asset,v);return;}
      const volume=clamp(Number(v?.volume??100),0,100)/100,start=Math.max(0,Number(v?.start)||0),duration=Math.max(0,Number(v?.duration)||0),fadeIn=Math.max(0,Number(v?.fadein)||0)/1000,fadeOut=Math.max(0,Number(v?.fadeout)||0)/1000,loop=!!v?.loop,panValue=clamp(Number(v?.panValue??0),-1,1);
      let stopped=false,source=null,gain=null,panner=null;
      const player={type:'audio',pause:()=>{if(stopped)return;stopped=true;try{source?.stop();}catch{}try{source?.disconnect();gain?.disconnect();panner?.disconnect();}catch{}state.runtime.audio=state.runtime.audio.filter(a=>a!==player);}};state.runtime.audio.push(player);
      runtimeDecodeAudio(asset).then(buffer=>{
        if(stopped)return;source=ctx.createBufferSource();source.buffer=buffer;source.loop=loop;gain=ctx.createGain();panner=ctx.createStereoPanner();panner.pan.value=panValue;source.connect(gain).connect(panner).connect(runtimeAudioMaster);
        const when=ctx.currentTime+0.005,offset=Math.min(start,Math.max(0,buffer.duration-0.001)),playLength=duration>0?duration:(loop?0:Math.max(0,buffer.duration-offset));
        if(fadeIn>0){gain.gain.setValueAtTime(0,when);gain.gain.linearRampToValueAtTime(volume,when+fadeIn);}else gain.gain.setValueAtTime(volume,when);
        if(fadeOut>0&&playLength>0){const from=Math.max(0,playLength-fadeOut);gain.gain.setValueAtTime(volume,when+from);gain.gain.linearRampToValueAtTime(0,when+playLength);}
        source.onended=()=>{if(stopped)return;stopped=true;try{source.disconnect();gain.disconnect();panner?.disconnect();}catch{}state.runtime.audio=state.runtime.audio.filter(a=>a!==player);};
        if(playLength>0)source.start(when,offset,Math.min(playLength,Math.max(0,buffer.duration-offset)));else source.start(when,offset);
      }).catch(err=>{if(!stopped){state.runtime.audio=state.runtime.audio.filter(a=>a!==player);runtimeFallbackPlayAudio(asset,v);}state.runtime.lastError=String(err?.message||err);});
    }catch(err){state.runtime.lastError=String(err?.message||err);}
  }
  function runtimeStopAudio(){[...(state.runtime.audio||[])].forEach(a=>{try{a.pause();}catch{}});}
  function runtimeClearAudio(){runtimeStopAudio();state.runtime.audio=[];}
  function runtimeCloseAudio(){runtimeStopAudio();runtimeAudioBuffers.clear();runtimeAudioLoading.clear();try{runtimeAudioMaster?.disconnect();}catch{}try{runtimeAudioContext?.close();}catch{}runtimeAudioMaster=null;runtimeAudioContext=null;try{runtimeMIDIContext?.close();}catch{}runtimeMIDIContext=null;}
  function runtimeTerminateCurrentScript(ctx){
    if(!ctx)return false;
    const sid=String(ctx.__scriptId||'');
    if(!sid)return false;
    try{ctx.__terminalScriptId=sid;}catch{}
    const sn=state.runtime?.scriptById?.get(sid);
    if(sn)sn.__terminated=true;
    return true;
  }

  function routeRuntimeOutput(sourceSn,outputId){
    const rt=state.runtime;if(!sourceSn||!rt||sourceSn.__terminated)return;
    const comp=rt.compiledScriptById?.get(sourceSn.id),instance=comp?.instance;
    if(comp&&instance){
      runtimeRouteCompiledOutputs(instance,instance.plan.pcByScriptId.get(comp.id),instance.node,resultObjectForOutput(outputId));
      return;
    }
    for(const c of rt.routesByScriptOutput?.get(sourceSn.id)?.get(outputId)||[]){
      const targetScript=rt.scriptById.get(c.to),ownerId=rt.scriptOwnerById.get(c.to),targetNode=ownerId?rt.nodeById.get(ownerId):null;
      if(targetScript&&targetNode){
        runtimeMarkCompiledInput(rt.compiledScriptById?.get(targetScript)||{sn:targetScript,id:targetScript.id},targetNode);
        executeRuntimeScriptNode(targetScript,scriptNodeDefinition(targetScript.defName),targetNode,false);
      }
    }
  }
  function resultObjectForOutput(outputId){const out={};out[String(outputId)]=true;return out;}

  function executeRuntimeScriptNode(sn,def,node,isEvent=false){
    if(!sn||!def||!node)return null;
    if(!scriptRequirementEnabled(def))return null;
    runtimeSetScriptStart(sn);
    if(def.receiver&&!isEvent&&def.name==='Interval'){
      const key=sn.id,v=runtimeValuesForScript(sn,node),cancellable=!!(v.cancellable??v.Cancellable);
      state.runtime.intervalStates[key] ||= {active:false,next:0,ms:1000,cancellable:false,fired:false,nodeId:node.id,lastInputFrame:-1};
      const st=state.runtime.intervalStates[key];
      st.active=true;st.ms=Math.max(1,Number(v.Milliseconds)||1000);st.cancellable=cancellable;st.fired=false;st.nodeId=node.id;st.lastInputFrame=state.runtime.frameCounter||0;st.next=performance.now()+st.ms;
      return null;
    }
    if(def.receiver&&!isEvent&&def.name==='Timeout'){
      const key=sn.id,now=performance.now(),v=runtimeValuesForScript(sn,node),ms=Math.max(0,Number(v.Milliseconds)||0),cancellable=!!(v.cancellable??v.Cancellable);
      state.runtime.timers.push({kind:'timeout',key,nodeId:node.id,at:now+ms,cancellable,inputFrame:state.runtime.frameCounter||0});
      return null;
    }
    const comp=state.runtime.compiledScriptById?.get(sn.id)||runtimeCompileScriptDescriptor(sn);
    if(comp?.instance)return runtimeExecuteCompiled(comp,node);
    const rawCtx=runtimeGetCachedContext(node,sn);
    const ctx=runtimeCreateReactiveContext(rawCtx);
    const values=runtimeValuesForScript(sn,node);
    try{Object.defineProperty(ctx,'__activeValueSlots',{configurable:true,enumerable:false,writable:true,value:values});}catch{ctx.__activeValueSlots=values;}
    let result;
    try{result=def.func(ctx,values);}catch(err){const msg=String(err?.message||err);state.runtime.lastError=msg;runtimeOutput('error',`ScriptNode ${def.name} on ${node.name}: ${msg}`);return null;}
    if(ctx?.__terminalScriptId===String(sn.id))return result||{};
    if(result&&typeof result.then==='function')return Promise.resolve(result).then(v=>{if(ctx?.__terminalScriptId===String(sn.id))return v;return v;}).catch(err=>{const msg=String(err?.message||err);state.runtime.lastError=msg;runtimeOutput('error',`ScriptNode ${def.name} on ${node.name}: ${msg}`);return null;});
    return result||{};
  }

  function runRuntimeSceneScripts(){for(const item of state.runtime.eventScriptsByName?.get('onLoad')||[]){if(!item?.node?.id||!item?.sn?.id)continue;executeRuntimeScriptNode(item.sn,scriptNodeDefinition(item.sn.defName),item.node,true);}
    // onSceneLoad: fires only when the current Scene loads (Play, Rerun, or a Scene change), after every onLoad above.
    // Nodes created later by Create Object never fire it, unlike onLoad.
    for(const item of state.runtime.eventScriptsByName?.get('onSceneLoad')||[]){if(!item?.node?.id||!item?.sn?.id)continue;executeRuntimeScriptNode(item.sn,scriptNodeDefinition(item.sn.defName),item.node,true);}
  }
  function runRuntimeUnloadScripts(){for(const item of state.runtime.eventScriptsByName?.get('onUnload')||[]){if(!item?.node?.id||!item?.sn?.id)continue;executeRuntimeScriptNode(item.sn,scriptNodeDefinition(item.sn.defName),item.node,true);}}
  function processRuntimeSpawnQueue(limit=64){const rt=state.runtime;let count=0;while(rt.pendingOnLoad?.length&&count<limit){const node=rt.pendingOnLoad.shift();if(!node||!rt.nodeById.has(node.id))continue;for(const sn of rt.eventScriptsByNode.get(node.id)?.onLoad||[])executeRuntimeScriptNode(sn,scriptNodeDefinition(sn.defName),node,true);count++;}}
  function runtimeCollisionKey(a,b){const ai=String(a?.node?.id||''),bi=String(b?.node?.id||'');return ai<bi?`${ai}|${bi}`:`${bi}|${ai}`;}
  function queueRuntimeCollisionPairs(pairs){const current=state.runtime.frameCollisionPairs||(state.runtime.frameCollisionPairs=new Map());for(const pair of (Array.isArray(pairs)?pairs:[])){const a=pair?.[0],b=pair?.[1];if(!a?.node||!b?.node||a===b)continue;const key=runtimeCollisionKey(a,b);if(!key)continue;current.set(key,[a,b]);}}
  function runtimeTargetMatches(target,label,applyByName){
    if(!target)return false;
    if(!applyByName)return String(`${target.name} [${target.numericId}]`)===String(label||'');
    return String(target.name||'').trim()===String(label||'').replace(/\s*\[\d+\]\s*$/,'').trim();
  }
  function runtimeIsCollided(node,targetLabel,targetType='Name'){
    const rt=state.runtime;if(!node?.id)return false;
    const body=runtimeBodyForNode(node);if(!body)return false;
    const aShape=runtimeColliderShape(body);if(!aShape)return false;
    const raw=String(targetLabel||'').trim();if(!raw)return false;
    let candidates=[];
    if(typeof targetType==='boolean'){
      if(targetType)candidates=rt.bodiesByName?.get(raw.replace(/\s*\[\d+\]\s*$/,'').trim())||[];
      else {const idBody=rt.bodyById?.get(raw);if(idBody)candidates=[idBody];else{const match=raw.match(/\[(\d+)\]\s*$/);if(match){const target=rt.bodyByNumericId?.get(Number(match[1]));if(target)candidates=[target];}else candidates=(rt.bodies||[]).filter(other=>other!==body&&runtimeTargetMatches(other.node,raw,false));}}
    }else if(String(targetType||'Name').toLowerCase()==='tag'){
      candidates=(rt.bodies||[]).filter(other=>other!==body&&(component(other.node,'tag')?.tags||[]).some(tag=>String(tag).toLocaleLowerCase()===raw.toLocaleLowerCase()));
    }else{
      candidates=rt.bodiesByName?.get(raw.replace(/\s*\[\d+\]\s*$/,'').trim())||[];
    }
    for(const other of candidates){
      if(!other||other===body||runtimeCollisionFiltersOverlap(body,other))continue;
      const bShape=runtimeColliderShape(other);if(bShape&&collideShapes(aShape,bShape))return true;
    }
    return false;
  }
  function runtimeScriptHasTargetCollision(item,pairs){
    const node=item?.node,sn=item?.sn;if(!node?.id||!sn)return false;
    const values=runtimeValuesForScript(sn,node)||{},entries=flattenEditor(sn.values);
    const targetEntry=entries.find(x=>x.entry?.name==='Target')?.entry;
    const typeEntry=entries.find(x=>x.entry?.name==='Type')?.entry;
    const byNameEntry=entries.find(x=>x.entry?.name==='applyByName'||x.entry?.name==='Apply By Name')?.entry;
    const targetLabel=String(values.Target??targetEntry?.selected??'').trim();
    const selectedType=String(values.Type??typeEntry?.selected??(byNameEntry?(values.applyByName??values['Apply By Name']??byNameEntry.value?'Name':'Id'):'Name'));
    const matches=other=>{
      if(!other?.node)return false;
      if(selectedType.toLowerCase()==='tag')return (component(other.node,'tag')?.tags||[]).some(tag=>String(tag).toLocaleLowerCase()===targetLabel.toLocaleLowerCase());
      if(byNameEntry&&!typeEntry){const applyByName=!!(values.applyByName??values['Apply By Name']??byNameEntry.value);return runtimeTargetMatches(other.node,targetLabel,applyByName);}
      return String(other.node.name||'').trim()===targetLabel.replace(/\s*\[\d+\]\s*$/,'').trim();
    };
    if(!targetLabel)return false;
    for(const pair of (pairs instanceof Map?pairs.values():[])){
      const [a,b]=pair||[];let other=null;
      if(String(a?.node?.id??'')===String(node.id))other=b;
      else if(String(b?.node?.id??'')===String(node.id))other=a;
      if(matches(other))return true;
    }
    return false;
  }
  function runtimeDispatchCollisionTransitions(previousPairs,currentPairs,skipNodeId=null){
    const rt=state.runtime,items=rt.eventScriptsByName?.get('onCollideWith')||[];
    for(const item of items){
      const node=item?.node,sn=item?.sn;if(!node?.id||!sn?.id)continue;
      if(skipNodeId!==null&&String(node.id)===String(skipNodeId))continue;
      const was=runtimeScriptHasTargetCollision(item,previousPairs),is=runtimeScriptHasTargetCollision(item,currentPairs);
      if(!was&&is){
        // onCollideWith returns truth/next; it is invoked only on the inactive
        // -> active edge, never once per contact pair or physics iteration.
        if(rt.nodeById?.has(node.id)||rt.nodeById?.has(String(node.id)))executeRuntimeScriptNode(sn,scriptNodeDefinition(sn.defName),node,true);
      }else if(was&&!is){
        // Falsy represents the selected target becoming completely uncollided.
        routeRuntimeOutput(sn,'falsy');
      }
    }
  }
  function flushRuntimeCollisionEvents(){
    const rt=state.runtime;
    const previousPairs=new Map(rt.activeCollisionPairMap instanceof Map?rt.activeCollisionPairMap:[]);
    const currentPairs=new Map(rt.frameCollisionPairs instanceof Map?rt.frameCollisionPairs:[]);
    // Publish the new complete contact set before running scripts. Reentrant
    // Destroy Object / teleport actions therefore cannot emit duplicate exits.
    rt.frameCollisionPairs=new Map();
    rt.activeCollisionPairMap=new Map(currentPairs);
    rt.activeCollisionPairs=new Set(currentPairs.keys());
    runtimeDispatchCollisionTransitions(previousPairs,rt.activeCollisionPairMap);
  }
  function processRuntimeTimers(now){
    const rt=state.runtime,due=rt.timers||[];rt.timers=[];
    for(const t of due){
      if(t.kind==='timeout'){
        const frame=rt.frameCounter||0,stillSignaled=!t.cancellable||t.inputFrame===frame||rt.scriptById.get(t.key)?._lastInputFrame===frame;
        if(now>=t.at){if(stillSignaled){const sn=rt.scriptById.get(t.key);const node=sn?.nodeId?rt.nodeById.get(sn.nodeId):null;if(sn&&(!node||runtimeNodeVisible(node))){routeRuntimeOutput(sn,'next');routeRuntimeOutput(sn,'out');}}}
        else if(!t.cancellable||stillSignaled)rt.timers.push(t);
      }
    }
    for(const [id,st] of Object.entries(rt.intervalStates||{})){
      if(!st.active||now<st.next)continue;
      const sn=rt.scriptById.get(id),node=rt.nodeById.get(st.nodeId);
      if(!sn||!node){delete rt.intervalStates[id];continue;}
      if(!runtimeNodeVisible(node)){st.active=false;continue;}
      const frame=rt.frameCounter||0;
      if(st.cancellable&&st.lastInputFrame!==frame){st.active=false;continue;}
      if(st.cancellable&&!st.fired){routeRuntimeOutput(sn,'next');routeRuntimeOutput(sn,'out');st.fired=true;st.active=false;continue;}
      let n=0;while(now>=st.next&&n++<8){routeRuntimeOutput(sn,'next');routeRuntimeOutput(sn,'out');st.next+=st.ms;}
    }
  }

  function createRuntimeKeyEventState(){
    const key=Object.create(null);
    keybindOptions().forEach(k=>{key[k]=false;});
    return key;
  }
  function setRuntimeKeyEvent(key){
    if(!state.runtime.events) state.runtime.events={key:createRuntimeKeyEventState(),lastKey:''};
    if(!state.runtime.events.key) state.runtime.events.key=createRuntimeKeyEventState();
    const name=String(key||'');
    if(!name)return;
    if(!Object.prototype.hasOwnProperty.call(state.runtime.events.key,name)) state.runtime.events.key[name]=false;
    state.runtime.events.key[name]=true;
    state.runtime.events.lastKey=name;
  }
  function clearRuntimeKeyEvents(){
    const keys=state.runtime.events?.key;if(!keys)return;
    Object.keys(keys).forEach(k=>{keys[k]=false;});
    if(state.runtime.events)state.runtime.events.lastKey='';
  }

  function dispatchRuntimeInputStateEvents(){
    const rt=state.runtime;
    if(!rt?.running)return;
    const pointers=Array.from(rt.activeInputPointers instanceof Map?rt.activeInputPointers.values():[]);
    const mousePressed=pointers.some(pointer=>pointer.pointerType==='mouse');
    const touchPressed=pointers.some(pointer=>pointer.pointerType==='touch');
    const pointerPressed=pointers.length>0,screenPressed=pointerPressed;
    const aggregateState={
      Pressed:screenPressed,Unpressed:!screenPressed,DblClick:false,
      MousePressed:mousePressed,MouseUnpressed:!mousePressed,MouseDblClick:false,
      TouchPressed:touchPressed,TouchUnpressed:!touchPressed,TouchDblClick:false,
      PointerPressed:pointerPressed,PointerUnpressed:!pointerPressed,PointerDblClick:false,
      ScreenPressed:screenPressed,ScreenUnpressed:!screenPressed,ScreenDblClick:false
    };
    const channels=[
      {name:'onMouse',prefix:'Mouse',matches:p=>p.pointerType==='mouse'},
      {name:'onTouch',prefix:'Touch',matches:p=>p.pointerType==='touch'},
      {name:'onPointer',prefix:'Pointer',matches:()=>true}
    ];
    for(const channel of channels){
      const nodeIds=new Set((rt.eventScriptsByName?.get(channel.name)||[]).map(item=>item?.node?.id).filter(id=>id!==null&&id!==undefined).map(String));
      for(const nodeId of nodeIds){
        const node=rt.nodeById?.get(nodeId)||rt.nodeById?.get(Number(nodeId));
        if(!node)continue;
        const held=pointers.find(pointer=>String(pointer.nodeId??'')===nodeId&&channel.matches(pointer));
        const pressed=!!held,prefix=channel.prefix;
        const values={Pressed:pressed,Unpressed:!pressed,DblClick:false,[`${prefix}Pressed`]:pressed,[`${prefix}Unpressed`]:!pressed,[`${prefix}DblClick`]:false};
        if(held){
          values.PointerType=held.pointerType||'mouse';
          values.PointerId=Number(held.pointerId)||0;
          if(Number.isFinite(held.worldX)&&Number.isFinite(held.worldY))Object.assign(values,nodeInputValues(node,held.worldX,held.worldY,`${prefix}Pressed`));
        }
        dispatchRuntimeEvent(channel.name,pressed?'pressed':'unpressed',values,node.id);
      }
    }
    // Restore aggregate channel state after per-node dispatches so onTick and
    // other scripts outside an input event see whether each device is held at all.
    Object.assign(rt.inputs|| (rt.inputs={}),aggregateState);
    dispatchRuntimeEvent('onScreenInput',screenPressed?'pressed':'unpressed',{
      Pressed:screenPressed,Unpressed:!screenPressed,DblClick:false,
      ScreenPressed:screenPressed,ScreenUnpressed:!screenPressed,ScreenDblClick:false,
      ScreenPointerCount:pointers.length
    });
  }

  function dispatchRuntimeEvent(defName,eventType,values={},targetNodeId=null){
    if(!state.runtime.running)return;
    const rt=state.runtime;
    const previousOnTickDispatch=!!rt.inOnTickDispatch;
    if(defName==='onTick')rt.inOnTickDispatch=true;
    rt.inputs=Object.assign(rt.inputs||{},values);
    const items=rt.eventScriptsByName?.get(defName)||[];
    const baseScene=(defName==='onTick')?runtimeSceneVariables(rt.sceneId):null;
    let poolPlan=null,poolItems=rt.eventPoolScratch||(rt.eventPoolScratch=[]);
    poolItems.length=0;
    const flushPool=()=>{
      if(!poolItems.length||!poolPlan){poolItems.length=0;poolPlan=null;return;}
      if(poolPlan.poolRunner){
        if(baseScene){
          poolPlan.poolRunner(poolItems,item=>{const overlay=runtimeSetActiveSceneOverlay(baseScene);rt.activeSceneVariableOverlay=overlay;},item=>{rt.activeSceneVariableOverlay=null;rt.activeSceneVariableOverlayMap=null;});
        }else poolPlan.poolRunner(poolItems);
      }else{
        for(let i=0;i<poolItems.length;i++){
          const item=poolItems[i];
          if(baseScene){const overlay=runtimeSetActiveSceneOverlay(baseScene);rt.activeSceneVariableOverlay=overlay;try{executeRuntimeScriptNode(item.sn,poolPlan.ops?.[0]?.def||item.compiled?.def,item.node,true);}finally{rt.activeSceneVariableOverlay=null;rt.activeSceneVariableOverlayMap=null;}}
          else executeRuntimeScriptNode(item.sn,item.compiled?.def||scriptNodeDefinition(item.sn?.defName),item.node,true);
        }
      }
      poolItems.length=0;poolPlan=null;
    };
    for(let i=0;i<items.length;i++){
      const item=items[i];
      if(!item?.node||!item?.sn)continue;
      const node=item.node,sn=item.sn,comp=item.compiled||rt.compiledScriptById?.get(sn?.id),def=comp?.def||scriptNodeDefinition(sn?.defName);
      if(!node?.id||!runtimeNodeVisible(node))continue;
      if(targetNodeId&&node.id!==targetNodeId)continue;
      if(!def||def.receiver)continue;
      const filter=comp?.eventFilter;
      if(filter){
        const selected=filter.selected??'';
        if(defName==='onKeybind'&&selected!==values.key)continue;
        if(['onTouch','onMouse','onPointer','onScreenInput'].includes(defName)&&selected!==eventType)continue;
        if(defName==='onJoystick'&&selected!==values.Variable)continue;
        if(defName==='onConnectionChange'&&selected!==values.connection)continue;
      }
      const plan=comp?.instance?.plan;
      if(defName==='onTick'&&plan?.poolRunner){
        if(poolPlan&&poolPlan!==plan)flushPool();
        poolPlan=plan;poolItems.push(item);continue;
      }
      flushPool();
      if(baseScene){
        const overlay=runtimeSetActiveSceneOverlay(baseScene);rt.activeSceneVariableOverlay=overlay;
        try{executeRuntimeScriptNode(sn,def,node,true);}finally{rt.activeSceneVariableOverlay=null;rt.activeSceneVariableOverlayMap=null;}
      }else executeRuntimeScriptNode(sn,def,node,true);
    }
    flushPool();
    rt.inOnTickDispatch=previousOnTickDispatch;
  }

  function runtimeJoystickLayout(j,W=1280,H=720){const size=Array.isArray(j.size)?j.size:[110,110],w=Math.max(1,Number(size[0])||110),h=Math.max(1,Number(size[1])||110),p=j.position||{};const x=p.left!=null?Number(p.left)+w/2:p.right!=null?W-Number(p.right)-w/2:W/2;const y=p.top!=null?Number(p.top)+h/2:p.bottom!=null?H-Number(p.bottom)-h/2:H/2;return{x,y,w,h,radius:Math.min(w,h)/2};}
  function runtimeJoystickAt(x,y){
    const canvas=$('#runtimeCanvas'),m=canvas?runtimeProjection(canvas):null,W=m?.viewW||1280,H=m?.viewH||720;
    for(const j of sceneJoysticks(state.runtime.scene).slice().reverse()){
      const r=runtimeJoystickLayout(j,W,H),hitRadius=Math.max(r.w,r.h)*0.52;
      if(Math.hypot(x-r.x,y-r.y)<=hitRadius)return{j,r};
    }
    return null;
  }
  function runtimeProjectionFromSize(canvas,width,height){
    width=Math.max(1,width||1);height=Math.max(1,height||1);
    const type=normalizeScreenType(state.game.screenType);
    const baseW=1280,baseH=720;
    let viewW=baseW,viewH=baseH,scaleX=width/baseW,scaleY=height/baseH,offsetX=0,offsetY=0;
    if(type==='Windowboxing'){
      const s=Math.min(width/baseW,height/baseH);scaleX=scaleY=s;offsetX=(width-baseW*s)/2;offsetY=(height-baseH*s)/2;
    }else if(type==='Stretch'){
      scaleX=width/baseW;scaleY=height/baseH;
    }else if(type==='Crop'){
      const s=Math.max(width/baseW,height/baseH);scaleX=scaleY=s;offsetX=(width-baseW*s)/2;offsetY=(height-baseH*s)/2;
    }else if(type==='Smart Camera'){
      const cam=state.runtime?.camera||state.camera;
      const view=cameraVisibleViewForDisplay(cam,type,width,height);
      const s=Math.min(width/Math.max(1,view.w),height/Math.max(1,view.h));
      scaleX=scaleY=s;viewW=view.w;viewH=view.h;offsetX=(width-viewW*s)/2;offsetY=(height-viewH*s)/2;
    }else{
      const s=height/baseH;scaleX=scaleY=s;viewW=width/s;viewH=baseH;
    }
    const rawDpr=Math.max(1,Number(window.devicePixelRatio)||1);
    const touchDevice=('ontouchstart' in window)||Number(navigator.maxTouchPoints||0)>0;
    const lowPower=Number(navigator.hardwareConcurrency||8)<=4;
    const dpr=(touchDevice?Math.min(rawDpr,lowPower?1.1:1.25):rawDpr)*(state.runtime?.running&&state.runtime.renderScale?state.runtime.renderScale:1);
    return {width,height,type,baseW,baseH,viewW,viewH,scaleX,scaleY,offsetX,offsetY,dpr};
  }
  function runtimeProjection(canvas){const r=canvas?.getBoundingClientRect?.()||{width:1,height:1};return runtimeProjectionFromSize(canvas,r.width,r.height);}
  function runtimePointerPosition(e){
    const canvas=$('#runtimeCanvas');
    if(!canvas)return null;
    const r=runtimeProjection(canvas);
    const px=e.clientX-canvas.getBoundingClientRect().left,py=e.clientY-canvas.getBoundingClientRect().top;
    return {x:(px-r.offsetX)/r.scaleX,y:(py-r.offsetY)/r.scaleY};
  }
  function syncRuntimeJoystickShared(variable){
    const rt=state.runtime,jv=rt?.shared?.joystickObject;if(!rt||!jv)return;
    const st=(rt.joysticks||[]).find(v=>v.variable===variable);if(!st)return;
    const row=jv[variable] ||= {distance:0,angle:0,value_x:0,value_y:0};
    row.distance=Number(st.distance)||0;row.angle=Number(st.angle)||0;row.value_x=Number(st.value_x)||0;row.value_y=Number(st.value_y)||0;
  }
  function updateRuntimeJoystick(e,type){
    const p=runtimePointerPosition(e); if(!p)return false;
    const active=state.runtime.activeJoystickPointers ||= Object.create(null);
    let stateEntry=active[e.pointerId];
    if(type==='down'){
      const hit=runtimeJoystickAt(p.x,p.y);
      if(!hit)return false;
      const dx=p.x-hit.r.x,dy=p.y-hit.r.y;
      const d=Math.hypot(dx,dy);
      const knobRadius=Math.min(hit.r.w,hit.r.h)*0.22;
      const grabbedKnob=d<=hit.r.radius*0.7;
      stateEntry={variable:hit.j.variable,offsetX:grabbedKnob?dx:0,offsetY:grabbedKnob?dy:0};
      active[e.pointerId]=stateEntry;
      canvasPointerCapture(e);
    }
    if(!stateEntry)return false;
    const j=sceneJoysticks(state.runtime.scene).find(v=>v.variable===stateEntry.variable);
    if(!j)return false;
    const m=runtimeProjection($('#runtimeCanvas')),r=runtimeJoystickLayout(j,m?.viewW||1280,m?.viewH||720);
    if(type==='up'||type==='cancel'){
      const st=(state.runtime.joysticks||[]).find(v=>v.variable===stateEntry.variable);
      if(st){st.distance=0;st.angle=0;st.value_x=0;st.value_y=0;syncRuntimeJoystickShared(st.variable);}
      delete active[e.pointerId];
      dispatchRuntimeEvent('onJoystick',type,{Variable:stateEntry.variable});
      return true;
    }
    let dx=p.x-r.x-stateEntry.offsetX,dy=p.y-r.y-stateEntry.offsetY;
    const rad=Math.max(1,r.radius);
    const d=Math.hypot(dx,dy);
    if(d>rad){const k=rad/d;dx*=k;dy*=k;}
    const st=(state.runtime.joysticks||[]).find(v=>v.variable===stateEntry.variable);
    if(!st)return false;
    const normalized=Math.min(1,Math.hypot(dx,dy)/rad);
    st.distance=normalized;
    st.angle=normalized===0?0:(Math.atan2(dy,dx)*180/Math.PI+360)%360;
    st.value_x=clamp(dx/rad,-1,1);
    st.value_y=clamp(dy/rad,-1,1);syncRuntimeJoystickShared(st.variable);
    dispatchRuntimeEvent('onJoystick',type,{Variable:stateEntry.variable});
    return true;
  }
  function canvasPointerCapture(e){try{$('#runtimeCanvas')?.setPointerCapture?.(e.pointerId);}catch{}}
  function drawRuntimeUIComponents(ctx,W=1280,H=720){const defs=state.runtime.joystickDefs||[];for(const st of state.runtime.joysticks||[]){const j=defs.find(v=>v.variable===st.variable);if(!j)continue;const r=runtimeJoystickLayout(j,W,H),travel=Math.min(r.w,r.h)*.28,dx=(Number(st.value_x)||0)*travel,dy=(Number(st.value_y)||0)*travel;ctx.save();ctx.fillStyle=colorCss(j.bgColor,'rgba(51,51,51,.8)');ctx.beginPath();ctx.ellipse(r.x,r.y,r.w/2,r.h/2,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(255,255,255,.14)';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=colorCss(j.knobColor,'#fff');ctx.beginPath();ctx.arc(r.x+dx,r.y+dy,Math.min(r.w,r.h)*.22,0,Math.PI*2);ctx.fill();ctx.restore();}}
  function runtimeEffectiveTransform(node){
    const body=state.runtime?.bodyById?.get?.(node?.id);
    if(body?.t)return body.t;
    return component(node,'transform')||{position:[0,0],scale:[1,1],angle:[0]};
  }
  function runtimeInteractiveNodesDesc(relative=null){
    const nodes=runtimeAllNodes().map(entry=>entry?.node).filter(node=>node?.type==='node'&&(relative===null||nodeRelativeMode(node)===relative));
    // A greater Node index is rendered above a lower one; event hit-testing mirrors
    // that order without changing the render list or the World/Screen render passes.
    return nodes.sort((a,b)=>nodeIndex(b)-nodeIndex(a));
  }
  function runtimeScreenNodePosition(node,t,m){
    // Position values use a canonical 1280×720 screen space centered at the
    // camera frame. Smart Camera and Crop may expose a different visible frame
    // for the actual output aspect ratio, so scale Screen-relative positions
    // to that visible frame rather than to the full design canvas. Keep this
    // mapping local to Screen-relative nodes so joystick layout remains intact.
    const type=String(m?.type||normalizeScreenType(state.game.screenType));
    const cam=state.runtime?.camera||state.camera;
    const view=(type==='Smart Camera'||type==='Crop')
      ?cameraVisibleViewForDisplay(cam,type,Math.max(1,Number(m?.width)||1280),Math.max(1,Number(m?.height)||720))
      :{w:Number(m?.viewW)||1280,h:Number(m?.viewH)||720};
    const viewW=Math.max(1,Number(view.w)||1280),viewH=Math.max(1,Number(view.h)||720);
    return {x:Number(t.position?.[0]||0)*(viewW/1280),y:Number(t.position?.[1]||0)*(viewH/720)};
  }
  function runtimeInteractiveHitAtPoint(x,y,relative='World'){
    const screen=relative==='Screen',canvas=$('#runtimeCanvas'),ctx=canvas?.getContext?.('2d'),projection=screen&&canvas?runtimeProjection(canvas):null;
    for(const node of runtimeInteractiveNodesDesc(screen?'Screen':'World')){
      if(node.type!=='node'||!runtimeNodeVisible(node))continue;
      const t=runtimeEffectiveTransform(node);
      const origin=screen?runtimeScreenNodePosition(node,t,projection):{x:Number(t.position?.[0]||0),y:Number(t.position?.[1]||0)};
      let dx=x-origin.x,dy=y-origin.y;
      ({x:dx,y:dy}=rotatePoint(dx,dy,-Number(t.angle?.[0]||0)*Math.PI/180));
      dx/=Math.max(1e-6,Math.abs(Number(t.scale?.[0]||1)));
      dy/=Math.max(1e-6,Math.abs(Number(t.scale?.[1]||1)));

      // Resolve interactive component areas per Node, in Node Index order. This
      // keeps an input or colour picker from a lower-index Node from taking
      // priority over a higher-index Node of the same relative mode.
      const colorInput=component(node,'colorinput');
      if(colorInput){
        const p=colorInput.position||[0,0],sx=Math.max(1e-6,Math.abs(Number(colorInput.scale?.[0]??1)||1)),sy=Math.max(1e-6,Math.abs(Number(colorInput.scale?.[1]??1)||1));
        const cx=(dx-Number(p[0]||0))/sx,cy=(dy-Number(p[1]||0))/sy;
        if(Math.abs(cx)<=Math.max(1,Number(colorInput.width)||72)/2&&Math.abs(cy)<=Math.max(1,Number(colorInput.height)||42)/2)return {node,kind:'colorinput'};
      }
      const input=component(node,'input');
      if(input){
        const p=input.position||[0,0],sx=Math.max(1e-6,Math.abs(Number(input.scale?.[0]??1)||1)),sy=Math.max(1e-6,Math.abs(Number(input.scale?.[1]??1)||1));
        const ix=(dx-Number(p[0]||0))/sx,iy=(dy-Number(p[1]||0))/sy;
        if(Math.abs(ix)<=Math.max(1,Number(input.width)||260)/2&&Math.abs(iy)<=Math.max(1,Number(input.height)||48)/2)return {node,kind:'input'};
      }
      const geo=spriteLocalGeometry(node);
      if(geo){if(Math.abs(dx-geo.x)<=geo.w/2&&Math.abs(dy-geo.y)<=geo.h/2)return {node,kind:'node'};continue;}
      let size={w:90,h:54};
      const text=component(node,'text');if(text){const c=ctx||document.createElement('canvas').getContext('2d');size=getTextMetrics(node,text,c);}
      if(Math.abs(dx)<=size.w/2&&Math.abs(dy)<=size.h/2)return {node,kind:'node'};
    }
    return null;
  }
  function nodeInputValues(node,x,y,type){
    const t=component(node,'transform')||{};
    let dx=x-Number(t.position?.[0]||0),dy=y-Number(t.position?.[1]||0);
    const angle=Number(t.angle?.[0]||0)*Math.PI/180;
    ({x:dx,y:dy}=rotatePoint(dx,dy,-angle));
    const sx=Math.max(1e-6,Math.abs(Number(t.scale?.[0]||1))),sy=Math.max(1e-6,Math.abs(Number(t.scale?.[1]||1)));
    const localX=dx/sx,localY=dy/sy,values={
      [`${type}X`]:localX,
      [`${type}Y`]:localY
    };
    const device=String(type||'').replace(/(Up|Down|Move|Pressed|DblClick)$/,'');
    if(['Touch','Mouse','Pointer'].includes(device)){
      values[`${device}X`]=localX;values[`${device}Y`]=localY;
    }
    return values;
  }
  function runtimeColorInputScreenGeometry(node,input,canvas){
    const m=runtimeProjection(canvas),cam=state.runtime.camera||{x:0,y:0,angle:0,scale:1};
    const t=component(node,'transform')||{position:[0,0],scale:[1,1],angle:[0]};
    const nsx=Number(t.scale?.[0]||1)||1,nsy=Number(t.scale?.[1]||1)||1,na=Number(t.angle?.[0]||0)*Math.PI/180;
    const cp=input.position||[0,0],local=rotatePoint(Number(cp[0]||0)*nsx,Number(cp[1]||0)*nsy,na);
    const inputScaleX=Math.abs(nsx*(Number(input.scale?.[0]??1)||1)),inputScaleY=Math.abs(nsy*(Number(input.scale?.[1]??1)||1));
    if(nodeRelativeMode(node)==='Screen'){
      const baseX=m.type==='Windowboxing'?m.offsetX+m.baseW*m.scaleX/2:m.width/2,baseY=m.type==='Windowboxing'?m.offsetY+m.baseH*m.scaleY/2:m.height/2,screenPos=runtimeScreenNodePosition(node,t,m);
      const w=Math.max(2,Number(input.width)||72)*inputScaleX*m.scaleX,h=Math.max(2,Number(input.height)||42)*inputScaleY*m.scaleY;
      return {cx:baseX+(screenPos.x+local.x)*m.scaleX,cy:baseY+(screenPos.y+local.y)*m.scaleY,width:w,height:h,rotation:Number(t.angle?.[0]||0)||0};
    }
    const ca=Number(cam.angle||0)*Math.PI/180,wx=Number(t.position?.[0]||0)+local.x,wy=Number(t.position?.[1]||0)+local.y,rel=rotatePoint(wx-Number(cam.x||0),wy-Number(cam.y||0),ca);
    const cameraMap=runtimeCameraMapping(canvas,cam),cx=m.width/2+rel.x*cameraMap.scaleX,cy=m.height/2+rel.y*cameraMap.scaleY;
    const w=Math.max(2,Number(input.width)||72)*inputScaleX*cameraMap.scaleX,h=Math.max(2,Number(input.height)||42)*inputScaleY*cameraMap.scaleY;
    return {cx,cy,width:w,height:h,rotation:Number(t.angle?.[0]||0)+Number(cam.angle||0)};
  }
  function closeRuntimeColorInputs(){
    if(state.runtime)state.runtime.colorInputEditors=null;
  }
  function updateRuntimeColorInputs(){
    // Color Input is rendered by the runtime canvas itself. Interaction opens the
    // same custom Node2D color editor; no native <input type=color> is used.
  }
  function runtimeTextInputMap(rt){
    rt.textInputEditors ||= new Map();
    return rt.textInputEditors;
  }
  function ensureRuntimeTextInputEditor(node,input){
    const rt=state.runtime,map=runtimeTextInputMap(rt);
    const tag=input.multiline?'textarea':'input';
    let editor=map.get(node.id);
    if(editor?.el?.tagName?.toLowerCase()!==tag){
      try{editor?.el?.remove();}catch{}
      editor=null;
      map.delete(node.id);
    }
    if(!editor){
      const el=document.createElement(tag);
      el.className='runtime-text-input-editor';
      if(tag==='input')el.type='text';
      el.autocomplete='off';el.autocapitalize='off';el.spellcheck=false;
      el.tabIndex=0;
      Object.assign(el.style,{position:'fixed',zIndex:'1',boxSizing:'border-box',margin:'0',resize:'none',overflow:'hidden',outline:'none',touchAction:'none',pointerEvents:'none',opacity:'0',background:'transparent',color:'transparent',caretColor:'transparent',border:'0',padding:'0'});
      const commit=()=>{
        const nodeNow=runtimeFindNode(node.id),compNow=nodeNow?component(nodeNow,'input'):null;
        if(compNow)compNow.txt=String(el.value??'');
        if(rt.inputs)rt.inputs.input_value=String(el.value??'');
      };
      let lastInputValue='';
      el.addEventListener('input',()=>{
        commit();
        const nextValue=String(el.value??'');
        if(nextValue===lastInputValue)return;
        lastInputValue=nextValue;
        if(rt.running)dispatchRuntimeEvent('onInputChange','change',{value:nextValue},node.id);
      });
      el.addEventListener('focus',()=>{
        editor.active=true;
        rt.textInputEditor=editor;
        if(rt.running)dispatchRuntimeEvent('onInputFocus','focus',{},node.id);
      });
      el.addEventListener('blur',()=>{
        commit();
        editor.active=false;
        if(rt.running)dispatchRuntimeEvent('onInputBlur','blur',{},node.id);
        if(rt.textInputEditor===editor)rt.textInputEditor=null;
      });
      // Do not let editor key handling become game-key input. Shift+Enter remains a normal newline in textarea.
      el.addEventListener('keydown',e=>{e.stopPropagation();});
      el.addEventListener('keyup',e=>{e.stopPropagation();});
      if(!document.getElementById('uixRuntimeTextInputStyle')){
        const style=document.createElement('style');
        style.id='uixRuntimeTextInputStyle';
        style.textContent='.runtime-text-input-editor::placeholder{color:var(--uix-runtime-placeholder)!important;opacity:1}.runtime-text-input-editor{line-height:1.25;white-space:pre-wrap;}';
        document.head.appendChild(style);
      }
      map.set(node.id,editor={nodeId:node.id,el,commit,active:false});
      document.body.appendChild(el);
    }
    const el=editor.el;
    const value=String(input.txt??'');
    if(document.activeElement!==el&&el.value!==value)el.value=value;
    el.placeholder=String(input.placeholder??'');
    el.maxLength=Math.max(0,Number(input.maxLength)||0)||524288;
    const ph=colorCss(input.outlineCol,'#ffffff');
    el.style.setProperty('--uix-runtime-placeholder',ph);
    const fontSize=Math.max(1,Number(input.fontSize)||24),basePad=Math.max(0,Number(input.padding)||0),outline=Math.max(0,Number(input.outlineWidth)||0);
    const align=['Top','Center','Bottom'].includes(input.align)?input.align:'Center';
    const justify=['Left','Center','Right'].includes(input.justify)?input.justify:'Left';
    const inputH=Math.max(2,Number(input.height)||48),contentH=Math.max(1,inputH-basePad*2-outline*2),lineH=fontSize*1.25;
    const lineCount=Math.max(1,String(input.txt||input.placeholder||'').split('\n').length),textH=lineCount*lineH;
    const extra=Math.max(0,contentH-textH);
    const extraBefore=align==='Top'?0:align==='Bottom'?extra:extra/2;
    const topPad=basePad+extraBefore;
    const bottomPad=Math.max(0,basePad+(extra-extraBefore));
    // Visual is drawn on the canvas; keep this element invisible (it only receives typing).
    el.style.font=`${fontSize}px ${input.fontFamily||'sans-serif'}`;
    return editor;
  }
  function closeRuntimeTextInput(remove=true){
    const rt=state.runtime;if(!rt)return;
    const map=rt.textInputEditors;
    if(!(map instanceof Map)){rt.textInputEditor=null;return;}
    if(remove){
      for(const editor of map.values()){try{editor.commit?.();}catch{}try{editor.el?.remove();}catch{}}
      map.clear();rt.textInputEditor=null;return;
    }
    const editor=rt.textInputEditor;if(editor){try{editor.el?.blur?.();}catch{}editor.active=false;}
  }
  function runtimeTextInputScreenGeometry(node,input,canvas){
    const m=runtimeProjection(canvas),cam=state.runtime.camera||{x:0,y:0,angle:0,scale:1};
    const t=runtimeEffectiveTransform(node);
    if(nodeRelativeMode(node)==='Screen'){
      const nsx=Number(t.scale?.[0]||1)||1,nsy=Number(t.scale?.[1]||1)||1,na=Number(t.angle?.[0]||0)||0,lp=input.position||[0,0];
      const local=rotatePoint(Number(lp[0]||0)*nsx,Number(lp[1]||0)*nsy,na*Math.PI/180);
      const baseX=m.type==='Windowboxing'?m.offsetX+m.baseW*m.scaleX/2:m.width/2,baseY=m.type==='Windowboxing'?m.offsetY+m.baseH*m.scaleY/2:m.height/2;
      const screenPos=runtimeScreenNodePosition(node,t,m);
      const isx=Math.abs(nsx*(Number(input.scale?.[0]??1)||1))*m.scaleX,isy=Math.abs(nsy*(Number(input.scale?.[1]??1)||1))*m.scaleY;
      return{cx:baseX+(screenPos.x+local.x)*m.scaleX,cy:baseY+(screenPos.y+local.y)*m.scaleY,width:Math.max(2,Number(input.width)||260)*isx,height:Math.max(2,Number(input.height)||48)*isy,rotation:na};
    }
    const nsx=Number(t.scale?.[0]||1)||1,nsy=Number(t.scale?.[1]||1)||1,na=(Number(t.angle?.[0]||0)||0)*Math.PI/180;
    const ca=(Number(cam.angle||0)||0)*Math.PI/180,lp=input.position||[0,0];
    const localWorld=rotatePoint(Number(lp[0]||0)*nsx,Number(lp[1]||0)*nsy,na);
    const wx=Number(t.position?.[0]||0)+localWorld.x,wy=Number(t.position?.[1]||0)+localWorld.y,rel=rotatePoint(wx-Number(cam.x||0),wy-Number(cam.y||0),ca);
    const cameraMap=runtimeCameraMapping(canvas,cam),cx=m.width/2+rel.x*cameraMap.scaleX,cy=m.height/2+rel.y*cameraMap.scaleY;
    const isx=Math.abs(nsx*(Number(input.scale?.[0]??1)||1))*cameraMap.scaleX,isy=Math.abs(nsy*(Number(input.scale?.[1]??1)||1))*cameraMap.scaleY;
    return{cx,cy,width:Math.max(2,Number(input.width)||260)*isx,height:Math.max(2,Number(input.height)||48)*isy,rotation:(Number(t.angle?.[0]||0)||0)+(Number(cam.angle||0)||0)};
  }
  function updateRuntimeTextInputPosition(){
    const rt=state.runtime;if(!rt?.running)return;
    const canvas=rt.renderCanvas||$('#runtimeCanvas');if(!canvas)return;
    const map=runtimeTextInputMap(rt);
    const wanted=new Set();
    for(const {node} of runtimeAllNodes()){
      if(node?.type!=='node'||!runtimeNodeVisible(node))continue;
      const input=component(node,'input');if(!input)continue;
      wanted.add(node.id);
      const editor=ensureRuntimeTextInputEditor(node,input);
      // Runtime HTML Inputs follow the same Node render index as canvas-rendered components.
      // They must not all sit above every other Node regardless of Node index.
      const g=runtimeTextInputScreenGeometry(node,input,canvas),rect=canvas.getBoundingClientRect(),el=editor.el;
      el.style.left=`${rect.left+g.cx-g.width/2}px`;el.style.top=`${rect.top+g.cy-g.height/2}px`;el.style.width=`${g.width}px`;el.style.height=`${g.height}px`;el.style.transform=`rotate(${g.rotation}deg)`;el.style.transformOrigin='center center';
    }
    for(const [id,editor] of [...map.entries()]){if(wanted.has(id))continue;try{editor.el?.remove();}catch{}map.delete(id);if(rt.textInputEditor===editor)rt.textInputEditor=null;}
  }
  function openRuntimeTextInput(node,canvas){
    const input=component(node,'input');if(!input)return false;
    const editor=ensureRuntimeTextInputEditor(node,input);
    state.runtime.textInputEditor=editor;editor.active=true;
    updateRuntimeTextInputPosition();
    editor.el.focus({preventScroll:true});
    try{editor.el.setSelectionRange(editor.el.value.length,editor.el.value.length);}catch{}
    return true;
  }
  function installRuntimeInputHandlers(overlay){
    const canvas=$('#runtimeCanvas',overlay);if(!canvas)return;
    canvas.style.touchAction='none';
    overlay.tabIndex=0;overlay.focus?.();
    canvas.addEventListener('wheel',e=>{
      const rt=state.runtime;if(!rt?.running)return;
      const r=canvas.getBoundingClientRect();
      for(const {node} of runtimeAllNodes()){
        if(node?.type!=='node'||!runtimeNodeVisible(node))continue;
        const input=component(node,'input');if(!input)continue;
        const g=runtimeTextInputScreenGeometry(node,input,canvas);
        const px=e.clientX-r.left-g.cx,py=e.clientY-r.top-g.cy,a=-(g.rotation||0)*Math.PI/180;
        const lx=px*Math.cos(a)-py*Math.sin(a),ly=px*Math.sin(a)+py*Math.cos(a);
        if(Math.abs(lx)>g.width/2||Math.abs(ly)>g.height/2)continue;
        const st=inputScrollFor(input);
        if(input.multiline&&!e.shiftKey&&Math.abs(e.deltaY)>=Math.abs(e.deltaX))st.y=Math.max(0,st.y+e.deltaY);
        else st.x=Math.max(0,st.x+(e.shiftKey?e.deltaY:e.deltaX||e.deltaY));
        e.preventDefault();drawRuntime();return;
      }
    },{passive:false});
    const screenPoint=(e)=>{
      const m=runtimeProjection(canvas),r=canvas.getBoundingClientRect();
      const px=e.clientX-r.left,py=e.clientY-r.top;
      return {x:(px-m.offsetX)/m.scaleX-m.viewW/2,y:(py-m.offsetY)/m.scaleY-m.viewH/2};
    };
    const worldPoint=(e)=>{
      const r=runtimeProjection(canvas),cam=state.runtime.camera||{};
      const map=runtimeCameraMapping(canvas,cam);
      const px=e.clientX-canvas.getBoundingClientRect().left,py=e.clientY-canvas.getBoundingClientRect().top;
      const rel={x:(px-r.width/2)/Math.max(.000001,map.scaleX),y:(py-r.height/2)/Math.max(.000001,map.scaleY)};
      const a=Number(cam.angle||0)*Math.PI/180,q=rotatePoint(rel.x,rel.y,-a);
      return {x:q.x+Number(cam.x||0),y:q.y+Number(cam.y||0)};
    };
    const activeTouchNodes=Object.create(null),activeMouseNodes=Object.create(null),activePointerNodes=Object.create(null);
    const activeInputPointers=state.runtime.activeInputPointers instanceof Map?state.runtime.activeInputPointers:(state.runtime.activeInputPointers=new Map());
    const lastTapByTarget=new Map();
    const sendScreen=(type,e)=>{const p=screenPoint(e),prev=state.runtime.inputs||{},values={
      ScreenX:p.x,ScreenY:p.y,
      ScreenUpX:type==='up'?p.x:prev.ScreenUpX??p.x,ScreenUpY:type==='up'?p.y:prev.ScreenUpY??p.y,
      ScreenDownX:type==='down'?p.x:prev.ScreenDownX??p.x,ScreenDownY:type==='down'?p.y:prev.ScreenDownY??p.y,
      ScreenMoveX:type==='move'?p.x:prev.ScreenMoveX??p.x,ScreenMoveY:type==='move'?p.y:prev.ScreenMoveY??p.y
    };
    if(type==='dblclick'){values.ScreenDblClickX=p.x;values.ScreenDblClickY=p.y;values.DblClickX=p.x;values.DblClickY=p.y;values.DblClick=true;values.ScreenDblClick=true;}
    dispatchRuntimeEvent('onScreenInput',type,values);};
    const registerTap=(defName,node,prefix,record,e,world,screen)=>{
      const targetId=node?.id??'screen',pointerType=record.pointerType||'mouse';
      const key=`${defName}:${pointerType}:${String(targetId)}`,now=performance.now();
      const previous=lastTapByTarget.get(key);
      const close=previous&&now-previous.time<=450&&Math.hypot(Number(e.clientX)-previous.x,Number(e.clientY)-previous.y)<=32;
      if(close){
        lastTapByTarget.delete(key);
        const pointValues=node?nodeInputValues(node,world.x,world.y,`${prefix}DblClick`):{};
        const meta={DblClick:true,DblClickX:Number(pointValues[`${prefix}DblClickX`])||0,DblClickY:Number(pointValues[`${prefix}DblClickY`])||0,[`${prefix}DblClick`]:true,PointerType:pointerType,PointerId:Number(record.pointerId)||0};
        if(defName==='onScreenInput')sendScreen('dblclick',e);
        else if(node)dispatchRuntimeEvent(defName,'dblclick',Object.assign(pointValues,meta),node.id);
      }else{
        lastTapByTarget.set(key,{time:now,x:Number(e.clientX)||0,y:Number(e.clientY)||0});
        if(lastTapByTarget.size>128)lastTapByTarget.delete(lastTapByTarget.keys().next().value);
      }
    };
    const handlePointerDown=e=>{
      e.preventDefault();
      canvas.setPointerCapture?.(e.pointerId);
      const screen=screenPoint(e), world=worldPoint(e);
      updateRuntimeJoystick(e,'down');
      // Screen-relative Nodes are UI and always receive pointer priority over
      // World-relative Nodes, regardless of which group is visually on top.
      // Within each group, runtimeInteractiveNodesDesc keeps higher Node Index first.
      const screenHit=runtimeInteractiveHitAtPoint(screen.x,screen.y,'Screen');
      const worldHit=screenHit?null:runtimeInteractiveHitAtPoint(world.x,world.y,'World');
      const hit=screenHit||worldHit,hitNode=hit?.node||null;
      if(hit?.kind==='colorinput'){
        const colorComp=component(hitNode,'colorinput');
        if(colorComp){
          state.runtime._colorInputLiveDispatch=false;
          openColorModal(colorComp.color||'#FFFFFFFF',(next)=>{
            const nodeNow=runtimeFindNode(hitNode.id),compNow=nodeNow?component(nodeNow,'colorinput'):null;
            if(!compNow)return;
            let hex='#FFFFFFFF';try{hex=rgbaToHex(parseColor(next));}catch{}
            compNow.color=hex;
            state.runtime.inputs=Object.assign(state.runtime.inputs||{},{color_value:hex.slice(0,7),colorValue:hex.slice(0,7)});
            state.runtime.contextByNode?.delete?.(hitNode.id);
            drawRuntime();
            if(state.runtime._colorInputLiveDispatch!==false){dispatchRuntimeEvent('onColorChange','change',{color:hex,color_value:hex.slice(0,7),value:hex.slice(0,7)},hitNode.id);}
            state.runtime._colorInputLiveDispatch=false;
          },'Color Input',{live:true});
          state.runtime._colorInputLiveDispatch=true;
        }
      }else if(hit?.kind==='input'){
        openRuntimeTextInput(hitNode,canvas);
      }else{
        const ed=state.runtime.textInputEditor;if(ed?.el)try{ed.el.blur();}catch{}
      }
      const pointerType=e.pointerType||'mouse';
      activeInputPointers.set(e.pointerId,{pointerId:e.pointerId,pointerType,nodeId:hitNode?.id??null,worldX:world.x,worldY:world.y,screenX:screen.x,screenY:screen.y,clientX:e.clientX,clientY:e.clientY,startClientX:e.clientX,startClientY:e.clientY,startedAt:performance.now()});
      if(e.pointerType==='touch'){
        if(hitNode){
          activeTouchNodes[e.pointerId]=hitNode.id;
          dispatchRuntimeEvent('onTouch','down',nodeInputValues(hitNode,world.x,world.y,'TouchDown'),hitNode.id);
        }
      }else if(e.pointerType==='mouse' || !e.pointerType){
        if(hitNode){
          activeMouseNodes[e.pointerId]=hitNode.id;
          dispatchRuntimeEvent('onMouse','down',nodeInputValues(hitNode,world.x,world.y,'MouseDown'),hitNode.id);
        }
      }
      state.runtime.inputs.PointerType=e.pointerType||'mouse';
      state.runtime.inputs.PointerId=Number(e.pointerId)||0;
      if(hitNode){activePointerNodes[e.pointerId]=hitNode.id;dispatchRuntimeEvent('onPointer','down',Object.assign(nodeInputValues(hitNode,world.x,world.y,'PointerDown'),{PointerType:e.pointerType||'mouse',PointerId:Number(e.pointerId)||0}),hitNode.id);}
      sendScreen('down',e);
    };
    const handlePointerMove=e=>{
      e.preventDefault();
      updateRuntimeJoystick(e,'move');
      const world=worldPoint(e),screen=screenPoint(e);
      const active=activeInputPointers.get(e.pointerId);
      if(active){active.worldX=world.x;active.worldY=world.y;active.screenX=screen.x;active.screenY=screen.y;active.clientX=e.clientX;active.clientY=e.clientY;}
      const touchId=activeTouchNodes[e.pointerId],mouseId=activeMouseNodes[e.pointerId],pointerId=activePointerNodes[e.pointerId];
      if(e.pointerType==='touch'&&touchId){const node=runtimeFindNode(touchId);if(node)dispatchRuntimeEvent('onTouch','move',nodeInputValues(node,world.x,world.y,'TouchMove'),node.id);}
      if(e.pointerType==='mouse'&&mouseId){const node=runtimeFindNode(mouseId);if(node)dispatchRuntimeEvent('onMouse','move',nodeInputValues(node,world.x,world.y,'MouseMove'),node.id);}
      state.runtime.inputs.PointerType=e.pointerType||'mouse';state.runtime.inputs.PointerId=Number(e.pointerId)||0;
      if(pointerId){const node=runtimeFindNode(pointerId);if(node)dispatchRuntimeEvent('onPointer','move',Object.assign(nodeInputValues(node,world.x,world.y,'PointerMove'),{PointerType:e.pointerType||'mouse',PointerId:Number(e.pointerId)||0}),node.id);}
      sendScreen('move',e);
    };
    const handlePointerUp=e=>{
      e.preventDefault();
      const world=worldPoint(e);
      updateRuntimeJoystick(e,'up');
      const touchId=activeTouchNodes[e.pointerId],mouseId=activeMouseNodes[e.pointerId],pointerId=activePointerNodes[e.pointerId];
      if(e.pointerType==='touch'&&touchId){const node=runtimeFindNode(touchId);if(node)dispatchRuntimeEvent('onTouch','up',nodeInputValues(node,world.x,world.y,'TouchUp'),node.id);delete activeTouchNodes[e.pointerId];}
      if(e.pointerType==='mouse'&&mouseId){const node=runtimeFindNode(mouseId);if(node)dispatchRuntimeEvent('onMouse','up',nodeInputValues(node,world.x,world.y,'MouseUp'),node.id);delete activeMouseNodes[e.pointerId];}
      state.runtime.inputs.PointerType=e.pointerType||'mouse';state.runtime.inputs.PointerId=Number(e.pointerId)||0;
      if(pointerId){const node=runtimeFindNode(pointerId);if(node)dispatchRuntimeEvent('onPointer','up',Object.assign(nodeInputValues(node,world.x,world.y,'PointerUp'),{PointerType:e.pointerType||'mouse',PointerId:Number(e.pointerId)||0}),node.id);delete activePointerNodes[e.pointerId];}
      sendScreen('up',e);
      const record=activeInputPointers.get(e.pointerId);
      if(record){
        const duration=performance.now()-Number(record.startedAt||0),distance=Math.hypot(Number(e.clientX)-Number(record.startClientX),Number(e.clientY)-Number(record.startClientY));
        if(duration<=500&&distance<=24){
          const screen=screenPoint(e),node=record.nodeId!==null?runtimeFindNode(record.nodeId):null;
          if(record.pointerType==='touch'&&node)registerTap('onTouch',node,'Touch',record,e,world,screen);
          if(record.pointerType==='mouse'&&node)registerTap('onMouse',node,'Mouse',record,e,world,screen);
          if(node)registerTap('onPointer',node,'Pointer',record,e,world,screen);
          registerTap('onScreenInput',null,'Screen',record,e,world,screen);
        }
        activeInputPointers.delete(e.pointerId);
      }
    };
    const handlePointerCancel=e=>{
      e.preventDefault();
      const world=worldPoint(e);updateRuntimeJoystick(e,'cancel');
      const touchId=activeTouchNodes[e.pointerId],mouseId=activeMouseNodes[e.pointerId],pointerId=activePointerNodes[e.pointerId];
      if(e.pointerType==='touch'&&touchId){const node=runtimeFindNode(touchId);if(node)dispatchRuntimeEvent('onTouch','up',nodeInputValues(node,world.x,world.y,'TouchUp'),node.id);delete activeTouchNodes[e.pointerId];}
      if(e.pointerType==='mouse'&&mouseId){const node=runtimeFindNode(mouseId);if(node)dispatchRuntimeEvent('onMouse','up',nodeInputValues(node,world.x,world.y,'MouseUp'),node.id);delete activeMouseNodes[e.pointerId];}
      state.runtime.inputs.PointerType=e.pointerType||'mouse';state.runtime.inputs.PointerId=Number(e.pointerId)||0;
      if(pointerId){const node=runtimeFindNode(pointerId);if(node)dispatchRuntimeEvent('onPointer','up',Object.assign(nodeInputValues(node,world.x,world.y,'PointerUp'),{PointerType:e.pointerType||'mouse',PointerId:Number(e.pointerId)||0}),node.id);delete activePointerNodes[e.pointerId];}
      activeInputPointers.delete(e.pointerId);
      sendScreen('up',e);
    };
    canvas.addEventListener('pointerdown',handlePointerDown,{passive:false});
    canvas.addEventListener('pointermove',handlePointerMove,{passive:false});
    canvas.addEventListener('pointerup',handlePointerUp,{passive:false});
    canvas.addEventListener('pointercancel',handlePointerCancel,{passive:false});
  }
  function normalizeRuntimeKey(e){
    if(!e) return '';
    if(e.key===' ') return 'Space';
    if(typeof e.key==='string' && /^[a-z]$/.test(e.key)) return e.key.toUpperCase();
    if(typeof e.code==='string') {
      if(/^Key[A-Z]$/.test(e.code)) return e.code.slice(3);
      if(/^Digit[0-9]$/.test(e.code)) return e.code.slice(5);
    }
    return typeof e.key==='string' ? e.key : '';
  }
  function capitalize(v){return String(v).charAt(0).toUpperCase()+String(v).slice(1);}

  function configureRuntimeNetwork(){
    window.UIXNetwork?.configure?.({
      getServerVariableDefinitions:()=>state.runtime?.serverVariables||[],
      onServerVariableChange:(name,value)=>{
        const rec=(state.runtime?.serverVariables||[]).find(v=>String(v.name)===String(name));
        if(!rec)return;
        if(rec.dataType==='Bool')rec.value=!!value;
        else if(rec.dataType==='Int')rec.value=Number(value);
        else if(rec.dataType==='List')rec.value=Array.isArray(value)?value:parseListValue(value);
        else if(rec.dataType==='Color')rec.value=normalizeVariableColor(value);
        else rec.value=String(value);
      },
      onClientJoined:id=>dispatchRuntimeEvent('onClientJoined','joined',{clientID:id}),
      onClientLeft:id=>dispatchRuntimeEvent('onClientLeft','left',{clientID:id}),
      onClientsChanged:()=>{},
      onConnectionState:networkState=>{if(state.runtime?.running&&networkState==='Offline')runtimeOutput('warn','Network connection is offline.');},
      onError:(message)=>{if(state.runtime?.running){state.runtime.lastError=String(message||'Network error');runtimeOutput('error',state.runtime.lastError);}}
    });
  }

  async function startRuntime(debug, sceneOverrideId = ''){
    ensureGameSettings();
    if(editorAnimationRAF){cancelAnimationFrame(editorAnimationRAF);editorAnimationRAF=0;}
    runtimeAccumulator=0;state.runtime.frameCounter=0;

    const requestedSceneId = String(sceneOverrideId || '').trim();
    const preferred=requestedSceneId
      ? state.scenes.find(s=>s.id===requestedSceneId)||currentScene()
      : (state.scenes.find(s=>s.id===state.game.preferredSceneId)||currentScene());
    if(!preferred)return;
    reconcileStoredScriptExpressionVariables(preferred.id);
    let runtimeMic=null;
    try{runtimeMic=await prepareRuntimeMic();}catch(err){status(`Microphone permission failed: ${err.message||err}`);return;}
    const sceneClone=runtimeClone(preferred);ensureSceneCamera(sceneClone);
    const hydrated=hydrateRuntimeVariables(preferred.id);
    const dynamicScriptsByNode=Object.create(null),dynamicConnectionsByNode=Object.create(null);runtimeAllNodes(sceneClone).filter(({node})=>node.type==='node').forEach(({node})=>{dynamicScriptsByNode[node.id]=clone(state.script.nodesByNode[node.id]||[]);dynamicConnectionsByNode[node.id]=clone(state.script.connectionsByNode[node.id]||[]);});
    state.runtime={running:true,runtimeFailed:false,debug:!!debug,scene:sceneClone,sceneId:preferred.id,pendingSceneId:'',pendingSceneRequest:null,bodies:[],physicsBodies:[],renderBodies:[],renderOrderDirty:false,nodeEntries:[],nodeList:[],nodeById:new Map(),bodyById:new Map(),parentById:new Map(),numericIds:new Set(),nextNumericId:1,scriptById:new Map(),scriptOwnerById:new Map(),eventScriptsByName:new Map(),eventScriptsByNode:new Map(),routesByScriptOutput:new Map(),defByName:new Map(),shared:null,pendingOnLoad:[],renderCtx:null,renderCanvas:null,renderSurface:null,camera:runtimeCameraFromScene(sceneClone),timers:[],intervalStates:Object.create(null),signalQueue:[],audio:[],output:[],outputOpen:false,fps:0,fpsFrames:0,fpsWindowStart:performance.now(),debugLastDraw:0,lastError:'',globalVariables:hydrated.globalVariables,serverVariables:hydrated.serverVariables,sceneVariablesByScene:hydrated.sceneVariablesByScene,localVarsByNode:hydrated.localVarsByNode,inputs:{},events:{key:createRuntimeKeyEventState(),lastKey:''},mic:runtimeMic||{enabled:false,decibel:-100,speech:'',stream:null,audioContext:null,source:null,analyser:null,buffer:null,speechRecognition:null,speechActive:false,pickupActive:false},dynamicScriptsByNode,dynamicConnectionsByNode,followTargets:Object.create(null),aiTargets:Object.create(null),savedStates:Object.create(null),sceneStatesByScene:Object.create(null),activeCollisionPairs:new Set(),activeCollisionPairMap:new Map(),frameCollisionPairs:new Map(),activeInputPointers:new Map(),scriptStartById:new Map(),valueTickPool:[],valueTickCompactCounter:0,nextValueTickSessionId:1,fixedTickCounter:0,inOnTickDispatch:false,liveChangedScripts:new Set(),activeValueTickRegistration:null,activeValueTickSlot:null,reactiveBindings:new Set(),reactiveBindingSerial:0,textInputEditors:new Map(),textInputEditor:null,joysticks:sceneJoysticks(sceneClone).map(j=>({variable:j.variable,distance:0,angle:0,value_x:0,value_y:0})),joystickDefs:sceneJoysticks(sceneClone),activeJoystickPointers:{},particles:[],particleGroups:[],nextParticleRenderSerial:1,animationStates:Object.create(null)};
    configureRuntimeNetwork();
    state.runtime.bodies=buildRuntimeState(sceneClone);runtimeRebuildCaches(); updateRuntimeCamera(0);
    runtimeEnsureAudioContext();

    if(window.__UIX_STANDALONE__){
      const root=$('#runtimeRoot')||document.body;
      const canvas=$('#runtimeCanvas')||(()=>{const c=document.createElement('canvas');c.id='runtimeCanvas';c.width=1280;c.height=720;c.style.cssText='display:block;width:100vw;height:100vh;touch-action:none;image-rendering:auto;';root.append(c);return c;})();
      if(root!==document.body)root.style.cssText=root.style.cssText||'position:fixed;inset:0;width:100vw;height:100vh;overflow:hidden;background:#111;display:grid;place-items:center;';
      applyRuntimeScreenType(root,canvas,state.game.screenType);
      canvas.style.touchAction='none';
      installRuntimeOutputCapture();
      installRuntimeInputHandlers(root);
      runtimeWarmParticleAssets();runRuntimeSceneScripts();runtimeWarmAudioAssets();
      runtimeLast=performance.now();
      runtimeFrame=requestAnimationFrame(runtimeTick);
      return;
    }

    $('#runtimeOverlay')?.remove();
    const overlay=document.createElement('div');overlay.id='runtimeOverlay';overlay.innerHTML=`<div class="runtime-toolbar"><strong>${debug?'Debug':'Play'} · ${esc(sceneClone.name)}</strong><div class="runtime-toolbar-status"><span id="runtimeFpsLabel">FPS: 0</span><button id="runtimeOutputButton" type="button">Output</button><button id="runtimeRerunButton" type="button"><i class="ui-svg" data-icon="rotate"></i> Rerun</button><button id="runtimeStopButton" type="button"><i class="ui-svg" data-icon="stop"></i> Stop</button></div></div><div class="runtime-viewport"><canvas id="runtimeCanvas" width="1280" height="720"></canvas></div><div id="runtimeDebug" class="runtime-debug"></div><aside id="runtimeOutputPanel" class="runtime-output-panel" hidden><div class="runtime-output-head"><strong>Output</strong><button id="runtimeOutputClear" type="button">Clear</button></div><div id="runtimeOutputList" class="runtime-output-list"></div></aside>`;document.body.append(overlay);$('#runtimeStopButton',overlay).onclick=stopRuntime;$('#runtimeRerunButton',overlay)?.addEventListener('click',()=>{const debugMode=!!state.runtime.debug,sceneId=String(state.runtime.sceneId||'');stopRuntime();startRuntime(debugMode,sceneId);});$('#runtimeOutputButton',overlay)?.addEventListener('click',()=>setRuntimeOutputOpen(!state.runtime.outputOpen));$('#runtimeOutputClear',overlay)?.addEventListener('click',()=>{state.runtime.output=[];renderRuntimeOutput();});installRuntimeOutputCapture();const overlayCanvas=$('#runtimeCanvas',overlay);applyRuntimeScreenType($('#runtimeOverlay .runtime-viewport',overlay),overlayCanvas,state.game.screenType);installRuntimeInputHandlers(overlay);renderRuntimeOutput();runtimeWarmParticleAssets();runRuntimeSceneScripts();runtimeWarmAudioAssets();runtimeLast=performance.now();state.runtime.fpsWindowStart=runtimeLast;runtimeFrame=requestAnimationFrame(runtimeTick);
  }
  function stopRuntime(){const rt=state.runtime;window.UIXNetwork?.leave?.();closeRuntimeTextInput();closeRuntimeColorInputs();rt.running=false;rt.runtimeFailed=false;runtimeOutputRestore?.();runtimeOutputRestore=null;if(runtimeFrame){cancelAnimationFrame(runtimeFrame);runtimeFrame=0;}runtimeCloseAudio();cleanupRuntimeMic();rt.bodies=[];rt.physicsBodies=[];rt.renderBodies=[];rt.nodeEntries=[];rt.nodeList=[];rt.nodeById?.clear?.();rt.bodyById?.clear?.();rt.bodyByNumericId?.clear?.();rt.bodiesByName?.clear?.();rt.parentById?.clear?.();rt.numericIds?.clear?.();rt.scriptById?.clear?.();rt.scriptOwnerById?.clear?.();rt.eventScriptsByName?.clear?.();rt.defByName?.clear?.();rt.eventScriptsByNode?.clear?.();rt.routesByScriptOutput?.clear?.();rt.shared=null;rt.pendingOnLoad=[];rt.frameCounter=0;rt.fixedTickCounter=0;rt.nextValueTickSessionId=1;rt.particles=[];rt.particleGroups=[];rt.nextParticleRenderSerial=1;rt.animationStates=Object.create(null);rt.dynamicScriptsByNode=Object.create(null);rt.dynamicConnectionsByNode=Object.create(null);rt.followTargets=Object.create(null);rt.aiTargets=Object.create(null);rt.timers=[];rt.intervalStates=Object.create(null);rt.activeCollisionPairs=new Set();rt.activeCollisionPairMap=new Map();rt.frameCollisionPairs=new Map();rt.activeInputPointers?.clear?.();rt.joints=[];rt.renderCtx=null;rt.renderCanvas=null;rt.renderSurface=null;rt.reactiveBindings?.clear?.();$('#runtimeOverlay')?.remove();if(!window.__UIX_STANDALONE__)drawWorkplace();}
  // Adaptive resolution: if the device cannot hold ~45fps, render fewer pixels (the canvas is stretched by CSS,
  // so the picture stays the same size, just slightly softer). It recovers when the device has headroom.
  function runtimeAdaptResolution(frameDt){
    const rt=state.runtime;if(!rt)return;
    if(rt.renderScale===undefined){rt.renderScale=1;rt._slowFrames=0;rt._fastFrames=0;rt._adaptCooldown=0;}
    if(frameDt>=.25||frameDt<=0){rt._slowFrames=0;return;}// ignore tab switches / one-off long stalls
    if(rt._adaptCooldown>0){rt._adaptCooldown--;return;}
    if(frameDt>.024){rt._slowFrames++;rt._fastFrames=0;}
    else if(frameDt<.0185){rt._fastFrames++;rt._slowFrames=Math.max(0,rt._slowFrames-1);}
    else{rt._slowFrames=Math.max(0,rt._slowFrames-1);}
    if(rt._slowFrames>=20&&rt.renderScale>0.5){rt.renderScale=Math.max(0.5,Math.round(rt.renderScale*80)/100);rt._slowFrames=0;rt._adaptCooldown=20;}
    else if(rt._fastFrames>=420&&rt.renderScale<1){rt.renderScale=Math.min(1,Math.round(rt.renderScale*110)/100);rt._fastFrames=0;rt._adaptCooldown=120;}
  }
  function runtimeTick(now){
    if(!state.runtime.running||state.runtime.runtimeFailed)return;
    try{
      const rawFrameDt=Math.max(0,(now-runtimeLast)/1000),frameDt=Math.min(.05,rawFrameDt);runtimeLast=now;runtimeAccumulator=Math.min(runtimeAccumulator+frameDt,.12);
      const fixedDt=1/60;let steps=0;state.runtime.frameCounter=(state.runtime.frameCounter||0)+1;
      const maxCatchUpSteps=4,stepBudgetStart=performance.now();
      while(runtimeAccumulator>=fixedDt&&steps<maxCatchUpSteps){
        stepRuntime(fixedDt);runtimeAccumulator-=fixedDt;steps++;
        // v46: on a slow device a step that costs a lot makes the next frame even later, which asks for
        // more steps, which costs more: a spiral that looks like a freeze. Stop catching up once this
        // frame has already spent its simulation budget and let the game run slightly slower instead.
        if(steps>=1&&performance.now()-stepBudgetStart>14){if(runtimeAccumulator>=fixedDt)runtimeAccumulator=0;break;}
      }
      if(steps===maxCatchUpSteps&&runtimeAccumulator>=fixedDt)runtimeAccumulator=0;
      runtimeAdaptResolution(rawFrameDt);
      updateRuntimeFps(now);drawRuntime();updateRuntimeTextInputPosition();
      if(state.runtime.running&&!state.runtime.runtimeFailed)runtimeFrame=requestAnimationFrame(runtimeTick);
    }catch(error){runtimeFail(error,'Runtime frame');}
  }
  function renderRuntimeDebug(){
    if(!state.runtime.debug)return;
    const host=$('#runtimeDebug');if(!host)return;
    const rt=state.runtime,now=performance.now();
    if(now-(rt.debugLastDraw||0)<100)return;
    rt.debugLastDraw=now;
    const settings=getEditorSettings();
    host.style.pointerEvents='none';host.style.userSelect='none';host.style.opacity=String(clamp(Number(settings.debugOverlayOpacity??25)/100,0,1));
    host.setAttribute('aria-hidden','true');host.tabIndex=-1;
    host.replaceChildren();
    rt.debugVariableSnapshots ||= new Map();rt.debugVariableUpdateOrder ||= new Map();rt.debugVariableUpdateCounter=Number(rt.debugVariableUpdateCounter)||0;
    const rows=[];let sourceOrder=0;
    const serialize=value=>{
      if(typeof value==='string')return value;
      if(value===undefined)return 'undefined';
      if(value===null)return 'null';
      if(typeof value==='object'){try{return JSON.stringify(value);}catch{return '[object]';}}
      return String(value);
    };
    const addVariable=(scope,v,key,label)=>{
      if(!v?.debug)return;
      const value=v.value,display=serialize(value),snapshot=(()=>{try{return JSON.stringify(value);}catch{return String(value);}})();
      const previous=rt.debugVariableSnapshots.get(key);
      if(previous!==undefined&&previous!==snapshot)rt.debugVariableUpdateOrder.set(key,++rt.debugVariableUpdateCounter);
      else if(previous===undefined&&rt.debugVariableSnapshotsInitialized)rt.debugVariableUpdateOrder.set(key,++rt.debugVariableUpdateCounter);
      rt.debugVariableSnapshots.set(key,snapshot);
      rows.push({key,label:`${label??v.name}`,display,scope,type:String(v.dataType||typeof value),order:sourceOrder++,updated:Number(rt.debugVariableUpdateOrder.get(key)||0)});
    };
    (rt.serverVariables||[]).forEach(v=>addVariable('Server',v,`server:${v.name}`,`server.${v.name}`));
    (rt.globalVariables||[]).forEach(v=>addVariable('Global',v,`global:${v.name}`,v.name));
    runtimeSceneVariables().forEach(v=>addVariable('Scene',v,`scene:${rt.sceneId||''}:${v.name}`,v.name));
    (rt.bodies||[]).forEach(body=>{
      const node=body?.node,nodeId=String(node?.id??'');if(!nodeId)return;
      const ownerLabel=String(node.name||nodeId);
      (rt.localVarsByNode?.[node.id]||[]).forEach(v=>addVariable('Local',v,`local:${nodeId}:${v.name}`,`${ownerLabel}.${v.name}`));
    });
    if(settings.debugVariableRecentFirst!==false)rows.sort((a,b)=>b.updated-a.updated||a.order-b.order);
    const colorPattern=/(?:^|[^0-9a-z])(#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3}))(?![0-9a-f])/ig;
    const appendRow=(label,value,key='')=>{
      const row=document.createElement('div');row.className='runtime-debug-row';
      const name=document.createElement('span');name.className='runtime-debug-key';name.textContent=`${label}:`;
      const text=document.createElement('span');text.className='runtime-debug-value';text.textContent=value;
      row.append(name,text);
      const colors=new Set();let match;colorPattern.lastIndex=0;
      while((match=colorPattern.exec(value))&&colors.size<5)colors.add(match[1]);
      if(colors.size){const swatches=document.createElement('span');swatches.className='runtime-debug-swatches';for(const hex of colors){const swatch=document.createElement('span');swatch.className='runtime-debug-color-swatch';swatch.style.backgroundColor=hex;swatch.title=hex;swatch.setAttribute('aria-hidden','true');swatches.append(swatch);}row.append(swatches);}
      host.append(row);
    };
    rt.debugVariableSnapshotsInitialized=true;
    rows.forEach(row=>appendRow(row.label,row.display,row.key));
    (rt.joystickDefs||[]).filter(j=>j.debug===true).forEach(j=>{
      const st=(rt.joysticks||[]).find(v=>v.variable===j.variable)||{},base=String(j.variable||'joystick');
      appendRow(`${base}_distance`,String(Number(st.distance)||0));appendRow(`${base}_angle`,String(Number(st.angle)||0));
      appendRow(`${base}_value_x`,String(Number(st.value_x)||0));appendRow(`${base}_value_y`,String(Number(st.value_y)||0));
    });
  }
  const RUNTIME_BASE_WIDTH=1280,RUNTIME_BASE_HEIGHT=720;
  function runtimeRenderContext(canvas){const rt=state.runtime;if(rt.renderCtx&&rt.renderCanvas===canvas)return rt.renderCtx;let ctx=null;try{ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:false});}catch{}if(!ctx)ctx=canvas.getContext('2d');rt.renderCanvas=canvas;rt.renderCtx=ctx||null;return ctx;}
  function runtimeViewportMetrics(canvas){
    const rt=state.runtime;
    const width=Math.max(1,Math.round(canvas.clientWidth||canvas.width||1));
    const height=Math.max(1,Math.round(canvas.clientHeight||canvas.height||1));
    const m=runtimeProjectionFromSize(canvas,width,height);
    const pw=Math.max(1,Math.round(m.width*m.dpr)),ph=Math.max(1,Math.round(m.height*m.dpr));
    const surface=rt.renderSurface||(rt.renderSurface={cssW:0,cssH:0,dpr:0,pw:0,ph:0});
    if(surface.cssW!==width||surface.cssH!==height||surface.dpr!==m.dpr||surface.pw!==pw||surface.ph!==ph){
      if(canvas.width!==pw)canvas.width=pw;
      if(canvas.height!==ph)canvas.height=ph;
      surface.cssW=width;surface.cssH=height;surface.dpr=m.dpr;surface.pw=pw;surface.ph=ph;
    }
    return m;
  }
  function applyRuntimeScreenType(root,canvas,type){
    const t=normalizeScreenType(type);
    ['Windowboxing','Stretch','Crop','Smart Camera'].forEach(v=>{
      const slug=v==='Smart Camera'?'smart-camera':v.toLowerCase();
      root?.classList.toggle('screen-'+slug,t===v);
      root?.classList.toggle('uix-screen-'+slug,t===v);
      canvas?.classList.toggle('screen-'+slug,t===v);
      canvas?.classList.toggle('uix-screen-'+slug,t===v);
    });
    if(root)root.dataset.screenType=t;
    if(canvas)canvas.dataset.screenType=t;
    const bg=colorCss(state.runtime?.camera?.bgColor||state.camera?.bgColor||'#202020','#202020');
    root?.style.setProperty('--uix-runtime-bg',bg);
    canvas?.style.setProperty('--uix-runtime-bg',bg);
  }
  function runtimeNodeIsAnimated(node){
    const sprite=component(node,'sprite');
    const canvas=component(node,'canvas');
    const visual=nodeVisualSource(node,0);
    return !!(canvas|| (sprite?.sourceType==='Animation'&&visual.animated));
  }
  function runtimeBuildStaticVisualCache(body){
    if(!body?.node||!runtimeNodeVisible(body.node)||runtimeNodeIsAnimated(body.node))return null;
    const source=body.node;
    const visual=nodeVisualSource(source);
    if(visual.src){
      const img=getAssetImage(visual.src);
      if(!img?.complete||!img.naturalWidth||!img.naturalHeight)return null;
      // Keep pixelated sprites out of the static cache so they retain nearest-neighbor filtering.
      if(visual.pixelated)return null;
    }
    const temp=typeof OffscreenCanvas==='function'?new OffscreenCanvas(2,2):document.createElement('canvas');
    const main=$('#runtimeCanvas'),probe=main?runtimeRenderContext(main):null;
    const bounds=getNodeVisualBounds(source,probe||null),pad=4,w=Math.max(1,Math.ceil(bounds.w+pad*2)),h=Math.max(1,Math.ceil(bounds.h+pad*2));
    temp.width=w;temp.height=h;const ctx=temp.getContext('2d');if(!ctx)return null;ctx.clearRect(0,0,w,h);ctx.translate(-bounds.minX+pad,-bounds.minY+pad);drawNodeVisual(ctx,source,0,0,1,1,0);return {canvas:temp,w,h,x:bounds.minX-pad,y:bounds.minY-pad};
  }
  function findCanvasSourceRuntime(canvasComp){
    const source=String(canvasComp?.source||'');
    if(source==='main'){
      const cam=state.runtime?.camera||{};
      const zoom=Math.max(.01,Number(cam.scale)||1);
      const view=cameraViewBaseSize(cam);
      return {type:'main',key:'main',x:Number(cam.x)||0,y:Number(cam.y)||0,angle:Number(cam.angle)||0,viewW:view.w,viewH:view.h};
    }
    if(!source)return null;
    const found=state.runtime?.nodeById?.get(source);
    const sub=found?component(found,'subcamera'):null;
    if(!found||!sub)return null;
    return {type:'subcamera',key:source,node:found,sub,x:Number(sub.camX)||0,y:Number(sub.camY)||0,angle:Number(sub.camAngle)||0,viewW:Math.max(1,Number(sub.camSizeX)||320),viewH:Math.max(1,Number(sub.camSizeY)||180)};
  }
  function runtimeCameraSurfaceForCanvas(canvasComp){
    const source=findCanvasSourceRuntime(canvasComp);
    if(!source||runtimeSubCameraStack.has(source.key))return null;
    const w=Math.max(1,Math.min(4096,Math.round(Math.abs(Number(canvasComp.width)||320)))),h=Math.max(1,Math.min(4096,Math.round(Math.abs(Number(canvasComp.height)||180))));
    const cache=runtimeCameraSurfaceCache;
    let surface=cache.get(canvasComp);
    if(!surface){
      const canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');
      canvas.width=w;canvas.height=h;surface={canvas,ctx:canvas.getContext('2d')};cache.set(canvasComp,surface);
    }else if(surface.canvas.width!==w||surface.canvas.height!==h){surface.canvas.width=w;surface.canvas.height=h;}
    const ctx=surface.ctx;if(!ctx)return null;
    runtimeSubCameraStack.add(source.key);
    try{
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.fillStyle=colorCss(canvasComp.bgCol||'#101010','#101010');ctx.fillRect(0,0,w,h);
      const viewW=Math.max(1,source.viewW),viewH=Math.max(1,source.viewH);
      ctx.save();ctx.translate(w/2,h/2);ctx.scale(w/viewW,h/viewH);ctx.rotate(Number(source.angle||0)*Math.PI/180);ctx.translate(-Number(source.x||0),-Number(source.y||0));
      runtimeSortRenderBodies();
      const renderBodies=(state.runtime.renderBodies?.length?state.runtime.renderBodies:(state.runtime.bodies||[]));
      for(const b of renderBodies){
        if(!runtimeNodeVisible(b?.node))continue;
        if(component(b?.node,'canvas'))continue;
        const x=Number(b.t?.position?.[0])||0,y=Number(b.t?.position?.[1])||0,liveRadius=b.node?editorNodeCullRadius(b.node,1,1):0,r=Math.max(1,Number(b.renderRadius)||128,Number(liveRadius)||0)*Math.max(Math.abs(Number(b.t?.scale?.[0])||1),Math.abs(Number(b.t?.scale?.[1])||1));
        const viewRadius=Math.hypot(viewW/2,viewH/2);
        if(Math.hypot(x-(Number(source.x)||0),y-(Number(source.y)||0))>viewRadius+r)continue;
        let cacheEntry=b._renderCache;if(!cacheEntry&&!runtimeNodeIsAnimated(b.node)){cacheEntry=runtimeBuildStaticVisualCache(b);b._renderCache=cacheEntry;}
        if(cacheEntry){ctx.save();ctx.translate(x,y);ctx.rotate(Number(b.t.angle?.[0]||0)*Math.PI/180);ctx.scale(Number(b.t.scale?.[0])||1,Number(b.t.scale?.[1])||1);ctx.drawImage(cacheEntry.canvas,cacheEntry.x,cacheEntry.y);ctx.restore();}
        else drawNodeVisual(ctx,b.node,x,y,b.t.scale[0],b.t.scale[1],b.t.angle[0]);
      }
      ctx.restore();
      return surface.canvas;
    }finally{runtimeSubCameraStack.delete(source.key);}
  }
  function drawRuntimeSubCameras(){
    // Sub Cameras are source components only. Canvas components display their feeds.
  }

  function runtimeJointWorldAnchor(body, local){
    const t=body?.t||{position:[0,0],angle:[0]};
    const a=(Number(t.angle?.[0])||0)*Math.PI/180;
    const x=Number(local?.[0])||0,y=Number(local?.[1])||0,c=Math.cos(a),sn=Math.sin(a);
    return {x:(Number(t.position?.[0])||0)+x*c-y*sn,y:(Number(t.position?.[1])||0)+x*sn+y*c};
  }
  function drawRuntimeJoints(ctx){
    if(!state.runtime.debug||getEditorSettings().showJoints===false)return;
    const zoom=Math.max(.01,Number(state.runtime.camera?.scale)||1);
    for(const j of (state.runtime.joints||[])){
      const owner=j.bodyA,target=j.bodyB,def=j.def||{};
      if(!owner||!target||!runtimeNodeVisible(owner.node)||!runtimeNodeVisible(target.node))continue;
      const aLocal=def.type==='Revolute'?(def.parent||[0,0]):(def.anchorA||[0,0]);
      const bLocal=def.type==='Revolute'?(def.child||[0,0]):(def.anchorB||[0,0]);
      const a=runtimeJointWorldAnchor(owner,aLocal),b=runtimeJointWorldAnchor(target,bLocal);
      const r=Math.max(4,7/zoom);
      ctx.save();ctx.strokeStyle='rgba(255,255,255,.72)';ctx.lineWidth=1.5/zoom;ctx.setLineDash(def.type==='Rope'?[6/zoom,4/zoom]:[]);
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);
      for(const [point,fill] of [[a,'#67bd67'],[b,'#e487ff']]){ctx.beginPath();ctx.arc(point.x,point.y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle='#fff';ctx.stroke();}
      if(def.type==='Wheel'||def.type==='Prismatic'){
        const aa=(Number(owner.t?.angle?.[0])||0)*Math.PI/180;
        const ax0=Number(def.axis?.[0]??1),ay0=Number(def.axis?.[1]??0),al=Math.hypot(ax0,ay0)||1,ax=ax0/al,ay=ay0/al,ca=Math.cos(aa),sa=Math.sin(aa),wx=(ax*ca-ay*sa)*28/zoom,wy=(ax*sa+ay*ca)*28/zoom;
        ctx.strokeStyle='#ffd166';ctx.beginPath();ctx.moveTo(a.x-wx,a.y-wy);ctx.lineTo(a.x+wx,a.y+wy);ctx.stroke();
      }
      if(def.type==='Pulley'){
        const ga=def.groundA||[-100,0],gb=def.groundB||[100,0];
        ctx.strokeStyle='rgba(255,215,102,.85)';ctx.beginPath();ctx.moveTo(Number(ga[0])||0,Number(ga[1])||0);ctx.lineTo(a.x,a.y);ctx.moveTo(Number(gb[0])||0,Number(gb[1])||0);ctx.lineTo(b.x,b.y);ctx.stroke();
        for(const p of [{x:Number(ga[0])||0,y:Number(ga[1])||0},{x:Number(gb[0])||0,y:Number(gb[1])||0}]){ctx.beginPath();ctx.arc(p.x,p.y,r*.8,0,Math.PI*2);ctx.stroke();}
      }
      const mx=(a.x+b.x)*.5,my=(a.y+b.y)*.5;ctx.font=`${Math.max(8,10/zoom)}px monospace`;ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillStyle='rgba(255,255,255,.88)';ctx.fillText(JOINT_TYPE_LABELS[def.type]||def.type,mx,my-6/zoom);ctx.restore();
    }
  }

  function drawRuntime(){
    const c=$('#runtimeCanvas');if(!c)return;
    const ctx=runtimeRenderContext(c);if(!ctx)return;
    const m=runtimeViewportMetrics(c);
    const W=m.width,H=m.height,cam=state.runtime.camera||{x:0,y:0,angle:0,scale:1,bgColor:'#202020'};
    const bg=colorCss(cam.bgColor,'#202020');
    const rtBgState=state.runtime;
    if(rtBgState._lastBgCss!==bg||rtBgState._lastBgCanvas!==c){
      rtBgState._lastBgCss=bg;rtBgState._lastBgCanvas=c;
      const viewport=c.closest('.runtime-viewport');
      if(viewport){
        viewport.style.setProperty('--uix-runtime-bg',bg);
        viewport.style.setProperty('background',bg,'important');
      }
      c.closest('#runtimeOverlay')?.style.setProperty('--uix-runtime-bg',bg);
      c.closest('#runtimeRoot')?.style.setProperty('--uix-runtime-bg',bg);
      c.style.background='transparent';
    }
    const zoom=Math.max(.01,Number(cam.scale)||1);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.globalCompositeOperation='copy';ctx.globalAlpha=1;ctx.clearRect(0,0,c.width,c.height);
    ctx.globalCompositeOperation='source-over';
    ctx.setTransform(m.dpr,0,0,m.dpr,0,0);
    ctx.imageSmoothingEnabled=true;
    ctx.globalAlpha=1;
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    const runtimeSkies=state.runtime?.scene?sceneSkyBoxes(state.runtime.scene):[],runtimeSkyNow=performance.now(),runtimeTileMap=runtimeCameraMapping(c,cam),runtimeRef=cameraReferenceWorldSize(cam),cameraMap=runtimeTileMap;
    // Render all Sky Boxes into one reusable transparent surface in Index order.
    // Tile uses the runtime world transform inside this surface; Fixed and Tiled
    // Screen use screen coordinates. This keeps Index as one consistent z-order
    // regardless of each Sky Box's coordinate mode, with world objects drawn above.
    // v46: skies are drawn straight onto the main canvas in Index order. The old path rendered them
    // into a second full-screen surface, cleared it every frame, then blitted it (an extra full-screen
    // fill + copy per frame). Source-over compositing is associative, so the output is identical.
    for(const sky of runtimeSkies){
      if(sky?.enabled===false)continue;
      if(sky.mode==='Fixed')drawSceneSkyBox(ctx,sky,W,H,runtimeSkyNow);
      else if(sky.mode==='Tiled Screen'){
        const entries=skyBoxResolveEntries(skyBoxAssets(sky),sky,runtimeSkyNow),first=skyBoxReadyEntry(entries),dims=first?skyBoxTileDimensions(sky,first.raw,runtimeRef.w,runtimeRef.h):null;
        drawSceneSkyBoxScreenTiles(ctx,sky,W,H,runtimeSkyNow,dims?{tileW:dims.w*runtimeTileMap.scaleX,tileH:dims.h*runtimeTileMap.scaleY,resolved:entries,signature:`runtime:${runtimeTileMap.viewW}:${runtimeTileMap.viewH}:${runtimeTileMap.scaleX}:${runtimeTileMap.scaleY}:${W}:${H}`} : null);
      }else if(sky.mode==='Tile'){
        const base=cameraReferenceWorldSize(cam);ctx.save();ctx.translate(W/2,H/2);ctx.scale(cameraMap.scaleX,cameraMap.scaleY);ctx.rotate(Number(cam.angle||0)*Math.PI/180);ctx.translate(-Number(cam.x||0),-Number(cam.y||0));
        drawSceneSkyBoxWorldTiles(ctx,sky,{x:Number(cam.x)||0,y:Number(cam.y)||0,viewW:cameraMap.viewW,viewH:cameraMap.viewH,angle:Number(cam.angle||0)*Math.PI/180,referenceW:base.w,referenceH:base.h},runtimeSkyNow);ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(W/2,H/2);
    ctx.scale(cameraMap.scaleX,cameraMap.scaleY);
    ctx.rotate(Number(cam.angle||0)*Math.PI/180);
    ctx.translate(-Number(cam.x||0),-Number(cam.y||0));
    runtimeSortRenderBodies();const renderBodies=(state.runtime.renderBodies?.length?state.runtime.renderBodies:(state.runtime.bodies||[]));const halfWorldX=cameraMap.viewW/2,halfWorldY=cameraMap.viewH/2,viewRadius=Math.hypot(halfWorldX,halfWorldY);
    const particleGroups=runtimeParticleDrawList(state.runtime);
    let bi=0,gi=0;
    while(bi<renderBodies.length||gi<particleGroups.length){
      const b=renderBodies[bi],g=particleGroups[gi],bIndex=b?Number(b.renderIndex||0):Infinity,gIndex=g?Number(g.renderIndex||0):Infinity;
      if(b&&bIndex<=gIndex){
        bi++;if(b.relative==='Screen'||!runtimeNodeVisible(b?.node)||component(b?.node,'canvas'))continue;
        const x=Number(b.t?.position?.[0])||0,y=Number(b.t?.position?.[1])||0,liveRadius=b.node?editorNodeCullRadius(b.node,1,1):0,r=Math.max(1,Number(b.renderRadius)||128,Number(liveRadius)||0)*Math.max(Math.abs(Number(b.t?.scale?.[0])||1),Math.abs(Number(b.t?.scale?.[1])||1));if(Math.hypot(x-Number(cam.x||0),y-Number(cam.y||0))>viewRadius+r)continue;
        let cache=b._renderCache;const liveTexture=!!(component(b.node,'sprite')||component(b.node,'input'));if(liveTexture)cache=null;else if(!cache&&!runtimeNodeIsAnimated(b.node)){cache=runtimeBuildStaticVisualCache(b);b._renderCache=cache;}
        if(cache){ctx.save();ctx.translate(x,y);ctx.rotate(Number(b.t.angle?.[0]||0)*Math.PI/180);ctx.scale(Number(b.t.scale?.[0])||1,Number(b.t.scale?.[1])||1);ctx.drawImage(cache.canvas,cache.x,cache.y);ctx.restore();}else drawNodeVisual(ctx,b.node,x,y,b.t.scale[0],b.t.scale[1],b.t.angle[0]);
      }else if(g){gi++;drawRuntimeParticleGroup(ctx,g,cam,halfWorldX,halfWorldY);}
      else break;
    }
    drawRuntimeColliders(ctx);
    drawRuntimeJoints(ctx);
    ctx.restore();

    ctx.save();
    if(m.type==='Windowboxing'){ctx.translate(m.offsetX,m.offsetY);ctx.scale(m.scaleX,m.scaleY);}else if(m.type==='Stretch'){ctx.scale(m.scaleX,m.scaleY);}else if(m.type==='Crop'){ctx.translate(m.offsetX,m.offsetY);ctx.scale(m.scaleX,m.scaleY);}else{ctx.scale(m.scaleX,m.scaleY);}
    ctx.translate(m.viewW/2,m.viewH/2);
    for(const b of renderBodies){if(b.relative!=='Screen'||!runtimeNodeVisible(b?.node)||component(b?.node,'canvas'))continue;const screenPos=runtimeScreenNodePosition(b.node,b.t,m),x=screenPos.x,y=screenPos.y;let cache=b._renderCache;const liveTexture=!!(component(b.node,'sprite')||component(b.node,'input'));if(liveTexture)cache=null;else if(!cache&&!runtimeNodeIsAnimated(b.node)){cache=runtimeBuildStaticVisualCache(b);b._renderCache=cache;}if(cache){ctx.save();ctx.translate(x,y);ctx.rotate(Number(b.t.angle?.[0]||0)*Math.PI/180);ctx.scale(Number(b.t.scale?.[0])||1,Number(b.t.scale?.[1])||1);ctx.drawImage(cache.canvas,cache.x,cache.y);ctx.restore();}else drawNodeVisual(ctx,b.node,x,y,b.t.scale[0],b.t.scale[1],b.t.angle[0]);}
    ctx.restore();

    // Screen-space UI uses the logical screen box. Smart Camera expands/contracts
    // that box with the real display aspect ratio; Stretch/Crop/Windowboxing keep 1280x720.
    ctx.save();
    if(m.type==='Windowboxing'){
      ctx.translate(m.offsetX,m.offsetY);ctx.scale(m.scaleX,m.scaleY);
    }else if(m.type==='Stretch'){
      ctx.scale(m.scaleX,m.scaleY);
    }else if(m.type==='Crop'){
      ctx.translate(m.offsetX,m.offsetY);ctx.scale(m.scaleX,m.scaleY);
    }else{
      ctx.scale(m.scaleX,m.scaleY);
    }
    drawRuntimeUIComponents(ctx,m.viewW,m.viewH);
    ctx.restore();
    renderRuntimeDebug();
    updateRuntimeColorInputs();
  }

  // ---------------- Events ----------------
  function setupLongPress(el,callback){el.addEventListener('pointerdown',e=>{if(e.button!==0)return;const startX=e.clientX,startY=e.clientY,timer=setTimeout(()=>callback(e),550);const move=ev=>{if(Math.hypot(ev.clientX-startX,ev.clientY-startY)>8){clearTimeout(timer);document.removeEventListener('pointermove',move);}};document.addEventListener('pointermove',move);document.addEventListener('pointerup',()=>{clearTimeout(timer);document.removeEventListener('pointermove',move);},{once:true});});}
  function installEvents(){
    document.addEventListener('keydown',e=>{
      if(state.runtime?.running||(!e.ctrlKey&&!e.metaKey)||!e.altKey||e.shiftKey)return;
      const key=String(e.key||'').toLowerCase();if(key!=='c'&&key!=='v')return;
      const target=e.target;
      if(target?.closest?.('input,textarea,select,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"],[role="textbox"],[role="combobox"],.keybind-input'))return;
      e.preventDefault();e.stopImmediatePropagation();
      if(key==='c')copyEntireProjectToClipboard();else pasteEntireProjectFromClipboard();
    },true);
    document.addEventListener('pointerdown',e=>{
      const nativeSelect=e.target?.closest?.('select');
      if(nativeSelect&&e.button!==2){e.preventDefault();e.stopPropagation();openNativeSelect(nativeSelect);return;}
      const path=e.composedPath?e.composedPath():[];
      const insideInteractive=path.some(target=>target?.nodeType===1 && target.matches?.('.context-menu,.menu-trigger,.select-wrap,.floating-select-menu'));
      if(insideInteractive)return;
      const openOutsideClosable=$$('.context-menu.open').some(menu=>menu.dataset.closeOutside!=='false');
      // Native select popups are tracked separately from custom select menus.
      // They must close when the user taps anywhere outside the open selector.
      if(openOutsideClosable || activeSelectMenu || activeNativeSelect)closeMenus();
    },true);
    document.addEventListener('click',e=>{
      const act=e.target.closest('[data-action]');
      if(act){ action(act.dataset.action,act); return; }
      const menu=e.target.closest('[data-menu]');
      if(menu){ e.stopPropagation(); toggleMenu(menu.dataset.menu,menu); return; }
      const sub=e.target.closest('[data-menu-sub]');
      if(sub){ e.stopPropagation(); toggleSubMenu(sub.dataset.menuSub,sub); return; }
      const toggle=e.target.closest('[data-toggle-panel]');
      if(toggle){ e.stopPropagation(); togglePanel(toggle.dataset.togglePanel); closeMenus(); return; }
      const proj=e.target.closest('[data-project-action]');
      if(proj){ projectAction(proj.dataset.projectAction); return; }
      const mode=e.target.closest('[data-mode]');
      if(mode){ setMode(mode.dataset.mode); return; }
      const tab=e.target.closest('[data-asset-tab]');
      if(tab){ state.activeAssetTab=tab.dataset.assetTab; state.assetManagerSelection=new Set(); renderAssetManager(); return; }
    });
    $('#componentContent')?.addEventListener('pointerdown',e=>{const card=e.target.closest('.component-card[data-component-key]');if(!card||e.target.closest('.comp-actions'))return;state.ui.selectedComponentKey=card.dataset.componentKey;$$('.component-card.component-selected').forEach(el=>el.classList.remove('component-selected'));card.classList.add('component-selected');drawWorkplace();},{capture:true});
    window.addEventListener('online',()=>dispatchRuntimeEvent('onConnectionChange','Online',{connection:'Online'}));
    window.addEventListener('offline',()=>dispatchRuntimeEvent('onConnectionChange','Offline',{connection:'Offline'}));
    window.addEventListener('beforeunload',e=>{
      if(state.project?.created&&!window.__UIX_STANDALONE__){e.preventDefault();e.returnValue='';}
    });
    document.addEventListener('paste',e=>{
      const target=e.target;
      const editingText=!!target?.closest?.('input,textarea,select,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"],[role="textbox"],[role="combobox"]');
      const files=Array.from(e.clipboardData?.files||[]);
      for(const item of Array.from(e.clipboardData?.items||[])){
        if(item?.kind!=='file')continue;
        const file=item.getAsFile?.();
        if(file&&!files.some(existing=>existing.name===file.name&&existing.size===file.size&&existing.type===file.type))files.push(file);
      }
      if(!files.length){if(!editingText)e.preventDefault();return;}
      e.preventDefault();e.stopImmediatePropagation();
      nativeClipboardPasteGeneration++;
      (async()=>{
        let imported=0,duplicates=0;const errors=[];
        for(const file of files){
          try{
            const dataUrl=await dataUrlFromClipboardFile(file);
            const result=importClipboardAssetData({dataUrl,mime:file.type||'application/octet-stream',filename:file.name||''});
            if(result.ok){if(result.duplicate)duplicates++;else imported++;}
            else errors.push(result.message);
          }catch(error){errors.push(error?.message||'Could not read a pasted file');}
        }
        if(imported){ensureAssetIds();resetAutoSaveTimer();renderAssetManager();drawWorkplace();status(`${imported} file${imported===1?'':'s'} pasted into the Asset Manager${duplicates?` · ${duplicates} already present`:''}`);}
        else if(duplicates)status(`${duplicates} pasted asset${duplicates===1?' is':'s are'} already in the Asset Manager`);
        else if(errors.length)status(errors[0]);
      })();
    },true);
    document.addEventListener('keydown',e=>{
      if(!state.runtime?.running&&state.project?.created&&(e.key==='F5'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='r'))&&!e.shiftKey){e.preventDefault();e.stopPropagation();status('Reload blocked. Use the project controls to reload.');return;}
      editorModifierState.shiftKey=!!e.shiftKey;editorModifierState.ctrlKey=!!e.ctrlKey;editorModifierState.altKey=!!e.altKey;editorModifierState.metaKey=!!e.metaKey;
      if(state.runtime?.running){
        const key=normalizeRuntimeKey(e);
        if(key && !e.repeat){setRuntimeKeyEvent(key);dispatchRuntimeEvent('onKeybind','down',{key,code:e.code,repeat:false,shiftKey:!!e.shiftKey,ctrlKey:!!e.ctrlKey,altKey:!!e.altKey,metaKey:!!e.metaKey});}
        return;
      }
      // Escape fallback remains here for menus/modals that are not handled by the shared binding layer.
      if(e.key==='Escape' && !window.UIXKeyBinds?.findMatch?.(e,'editor')){
        if($('.context-menu.open')){closeMenus();return;}
        const topId=modalStack.at(-1),top=topId?$('#'+topId):null;if(top){closeModal(top);return;}
      }
    });
    document.addEventListener('keyup',e=>{editorModifierState.shiftKey=!!e.shiftKey;editorModifierState.ctrlKey=!!e.ctrlKey;editorModifierState.altKey=!!e.altKey;editorModifierState.metaKey=!!e.metaKey;});
    window.addEventListener('blur',()=>{editorModifierState.shiftKey=false;editorModifierState.ctrlKey=false;editorModifierState.altKey=false;editorModifierState.metaKey=false;});
    window.UIXKeyBinds?.registerHandler('editor',(command,data)=>{
    const active=document.activeElement;
    const editingText=!!active?.matches?.('input,textarea,select,[contenteditable="true"]');
    const selectedComponentTarget=()=>{
      if(editingText)return null;
      const node=selectedNode();
      if(!node||!state.ui.selectedComponentKey)return null;
      const comp=component(node,state.ui.selectedComponentKey);
      return comp?{node,comp}:null;
    };
    switch(command){
      case 'save': saveProjectToProjectStorage(); return;
      case 'new': action('new-project'); return;
      case 'open': openLoadChoice(); return;
      case 'copy': { if($('#assetModal:not([hidden])')){copySelectedAssets();return;} const target=selectedComponentTarget(); if(target){copyComponent(target);return;} copyNode(); return; }
      case 'cut': cutNode(); return;
      case 'paste': {
        const target=selectedComponentTarget();
        const pasteAfterClipboardRead=async()=>{
          const pasteGeneration=nativeClipboardPasteGeneration;
          await window.UIXClipboard?.readExternal?.();
          if(pasteGeneration!==nativeClipboardPasteGeneration)return;
          const record=window.UIXClipboard?.getRecord?.();
          if($('#assetModal:not([hidden])')){pasteSelectedAssets(true);return;}
          if(record?.type==='component'){state.componentClipboard=window.UIXClipboard.get('component');if(target)pasteComponent(target);else status('Select a node component target first');return;}
          if(record?.type==='nodes'){state.nodeClipboard=window.UIXClipboard.get('nodes');pasteNode();return;}
          if(record?.type==='assets'){pasteSelectedAssets(true);return;}
          if(['image','file','spriteSelection','spriteLayer'].includes(record?.type)){pasteSelectedAssets(true);return;}
          if(!record){if(target&&state.componentClipboard)pasteComponent(target);else pasteNode();return;}
          if(record.type==='text'){status('Text clipboard content is not a Node2D object');return;}
          if(record.type==='project'){status('Clipboard contains an NDC project. Open/import it through the project controls.');return;}
          if(target&&record.type==='component')pasteComponent(target);else if(record.type==='nodes')pasteNode();else status(`Clipboard contains ${record.type}`);
        };
        pasteAfterClipboardRead(); return;
      }
      case 'duplicate': duplicateNodes(); return;
      case 'group': groupSelectedNodes(); return;
      case 'ungroup': ungroupSelectedNodes(); return;
      case 'export': action('export-project'); return;
      case 'rename': { const n=selectedNode(); if(n) promptModal('Rename Node','Node name',n.name||'Node',v=>{const next=String(v||'').trim();if(!next)return;pushHistory();n.name=next;renderAll();}); return; }
      case 'settings': openEditorSettings(); return;
      case 'replace': if(!$('#expressionModal')?.hidden) openExpressionReplace(); return;
      case 'contextMenu': { const n=selectedNode(); if(n){ const c=$('#workplaceCanvas')?.getBoundingClientRect(); mainNodeContextMenu(n,c?c.left+c.width/2:20,c?c.top+c.height/2:20); } return; }
      case 'delete': deleteSelectedNodes(); return;
      case 'mode-select': setMode('select'); return;
      case 'mode-move': setMode('move'); return;
      case 'mode-rotate': setMode('rotate'); return;
      case 'mode-scale': setMode('scale'); return;
      case 'mode-transform': setMode('transform'); return;
      case 'selectAll': { const ids=allNodes().map(x=>x.node.id);if(JSON.stringify(state.selectedIds||[])!==JSON.stringify(ids))pushHistory('Select All Nodes');state.selectedIds=ids;state.selectedId=ids.at(-1)||'scene-camera';state.selectionAnchorId=state.selectedId;renderAll();return; }
      case 'deselectAll': clearNodeSelection();renderAll();return;
      case 'undo': undo(); return;
      case 'redo': redo(); return;
      case 'snap': snapSelectedMainNode(); return;
      case 'frame': snapSelectedMainNode(); return;
      case 'next': moveMainSelection(1); return;
      case 'previous': moveMainSelection(-1); return;
      case 'fullscreen': toggleFullscreen(); return;
      case 'move-left': nudgeSelectedNodes(-1,0); return;
      case 'move-right': nudgeSelectedNodes(1,0); return;
      case 'move-up': nudgeSelectedNodes(0,-1); return;
      case 'move-down': nudgeSelectedNodes(0,1); return;
      case 'rotate-left': rotateSelectedNodesBy(-1); return;
      case 'rotate-right': rotateSelectedNodesBy(1); return;
      case 'escape': if($('.context-menu.open'))closeMenus();else{const top=modalStack.at(-1)?$('#'+modalStack.at(-1)):null;if(top)closeModal(top);} return;
      case 'play': if(state.runtime.running)stopRuntime();else startRuntime(false); return;
      case 'zoomIn': state.zoom=clamp(state.zoom*1.1,.2,5);drawWorkplace();return;
      case 'zoomOut': state.zoom=clamp(state.zoom*.9,.2,5);drawWorkplace();return;
      case 'resetZoom': state.zoom=1;state.pan={x:0,y:0};drawWorkplace();return;
      case 'centerCamera': state.pan={x:0,y:0};drawWorkplace();return;
    }
  });
  window.UIXKeyBinds?.registerHandler('script',(command,data)=>{
    switch(command){
      case 'copy': copyScriptNodes();break;case 'cut':cutScriptNodes();break;case 'paste':(async()=>{const pasteGeneration=nativeClipboardPasteGeneration;await window.UIXClipboard?.readExternal?.();if(pasteGeneration!==nativeClipboardPasteGeneration)return;const record=window.UIXClipboard?.getRecord?.();if(['image','file','assets'].includes(record?.type)){pasteSelectedAssets(true);return;}pasteScriptNodes();})();break;case 'duplicate':duplicateScriptNodes();break;
      case 'delete':requestDeleteScriptNodes(selectedScriptNodes().map(x=>x.id));break;case 'selectAll':{const ids=scriptList().map(x=>x.id);if(JSON.stringify(state.script.selectedNodeIds||[])!==JSON.stringify(ids))pushHistory('Select All ScriptNodes');state.script.selectedNodeIds=ids;state.script.selectedNodeId=ids.at(-1)||null;state.script.selectionAnchorId=state.script.selectedNodeId;renderScriptCanvas();break;}
      case 'deselectAll':if((state.script.selectedNodeIds||[]).length)pushHistory('Deselect ScriptNodes');state.script.selectedNodeIds=[];state.script.selectedNodeId=null;state.script.selectionAnchorId=null;renderScriptCanvas();break;case 'contextMenu':{const sn=selectedScriptNodes().at(-1);if(sn){const el=document.querySelector(`.script-node-card[data-script-id="${sn.id}"]`);const r=el?.getBoundingClientRect();scriptContextMenu(sn,r?r.left+r.width/2:20,r?r.top+r.height/2:20);}break;}case 'undo':undo();break;case 'redo':redo();break;case 'snap':{const sn=scriptList().find(x=>x.id===state.script.selectedNodeId)||selectedScriptNodes().at(-1);if(sn) snapScriptToNode(sn);}break;
      case 'frame':{const sn=scriptList().find(x=>x.id===state.script.selectedNodeId)||selectedScriptNodes().at(-1);if(sn)snapScriptToNode(sn);}break;case 'next':{const list=scriptList(),i=list.findIndex(x=>x.id===state.script.selectedNodeId),n=list[clamp((i<0?0:i)+1,0,list.length-1)];if(n){selectScriptNode(n,{});renderScriptCanvas();}}break;case 'previous':{const list=scriptList(),i=list.findIndex(x=>x.id===state.script.selectedNodeId),n=list[clamp((i<0?0:i)-1,0,list.length-1)];if(n){selectScriptNode(n,{});renderScriptCanvas();}}break;case 'escape':closeModal($('#scriptModal'));break;
      case 'zoomIn':state.script.zoom=clamp(state.script.zoom*1.1,.25,3);applyScriptTransform();break;case 'zoomOut':state.script.zoom=clamp(state.script.zoom*.9,.25,3);applyScriptTransform();break;case 'resetZoom':state.script.zoom=1;applyScriptTransform();break;
    }
  });
  window.UIXKeyBinds?.registerHandler('sprite',(command,data)=>{
    if(command!=='paste')return window.UIXSpriteEditor?.handleShortcut?.(command,data);
    (async()=>{const pasteGeneration=nativeClipboardPasteGeneration;await window.UIXClipboard?.readExternal?.();if(pasteGeneration!==nativeClipboardPasteGeneration)return;const record=window.UIXClipboard?.getRecord?.();if(['image','file','assets'].includes(record?.type)){pasteSelectedAssets(true);return;}window.UIXSpriteEditor?.handleShortcut?.(command,data);})();
  });
  window.UIXKeyBinds?.registerHandler('midi',(command,data)=>{
    if(command!=='paste')return window.UIXMIDIEditor?.handleShortcut?.(command,data);
    (async()=>{const pasteGeneration=nativeClipboardPasteGeneration;await window.UIXClipboard?.readExternal?.();if(pasteGeneration!==nativeClipboardPasteGeneration)return;const record=window.UIXClipboard?.getRecord?.();if(['image','file','assets'].includes(record?.type)){pasteSelectedAssets(true);return;}window.UIXMIDIEditor?.handleShortcut?.(command,data);})();
  });
  window.UIXKeyBindsContext=window.UIXKeyBindsContext||{};
  window.UIXKeyBindsContext.mode=state.mode;
  renderKeybindHints();

    document.addEventListener('contextmenu',e=>{if(e.target.closest('input,textarea,.select-button,.top-button,.mode-button'))return;});
    document.addEventListener('fullscreenchange',updateFullscreenButton);
    $('#modalBackdrop').addEventListener('click',e=>{
      const topId=modalStack.at(-1),top=topId?$('#'+topId):null;
      if(top?.dataset.closeOutside==='true') closeModal(top);
      e.stopPropagation();
    });
    $('#confirmModalOk').addEventListener('click',doConfirm);
    $('#exportProjectIcon')?.addEventListener('click',()=>openAssetSelector('Sprite',asset=>{state.project.exportSettings ||= {};state.project.exportSettings.iconAssetId=asset.id;state.project.exportSettings.iconName=asset.name;$('#exportProjectIcon').textContent=asset.name||'Select Sprite';updateExportPwaJson();}));
    $('#exportSplashIcon')?.addEventListener('click',()=>openAssetSelector('Sprite',asset=>{$('#exportSplashIcon').textContent=asset.name||'Select Sprite';const s=state.project.exportSettings||{};s.splashIconAssetId=asset.id;s.splashIconName=asset.name;s.splashEnabled=$('#exportSplashEnabled')?.checked!==false;state.project.exportSettings=s;}));
    $('#exportSplashEnabled')?.addEventListener('change',e=>{const s=state.project.exportSettings||{};s.splashEnabled=e.target.checked;s.splashTitle=String($('#exportSplashTitle')?.value||s.splashTitle||'Node2D');state.project.exportSettings=s;});
    $('#exportSplashTitle')?.addEventListener('input',e=>{const s=state.project.exportSettings||{};s.splashTitle=String(e.target.value||'Node2D');state.project.exportSettings=s;});
    $('#exportPwaEnabled')?.addEventListener('change',e=>{$('#exportPwaEditor').hidden=!e.target.checked;if(e.target.checked){exportPwaManifest=defaultPwaManifest($('#exportProjectName').value||state.project.name,$('#exportProjectVersion').value||'1.0.0');syncExportPwaFields();}});
    ['exportProjectName','exportProjectVersion'].forEach(id=>$('#'+id)?.addEventListener('input',()=>{if($('#exportPwaEnabled')?.checked){exportPwaManifest.name=$('#exportProjectName').value;exportPwaManifest.version=$('#exportProjectVersion').value||'1.0.0';syncExportPwaFields();}}));
    ['pwaName','pwaShortName','pwaStartUrl','pwaDisplay','pwaOrientation','pwaThemeColor','pwaBackgroundColor','pwaDescription'].forEach(id=>$('#'+id)?.addEventListener('change',updateExportPwaJson));
    $('#pwaApplyJson')?.addEventListener('click',applyPwaJson);
    $('#exportProjectDownload')?.addEventListener('click',downloadExportProject);
    $('#expressionInput').addEventListener('input',()=>{validateExpression();if(!$('#expressionReplaceModal')?.hidden)renderExpressionReplaceMatches();});
    $('#replaceTarget')?.addEventListener('input',()=>renderExpressionReplaceMatches());
    $('#replaceCaseSensitive')?.addEventListener('change',e=>{expressionReplaceState.caseSensitive=e.target.checked;renderExpressionReplaceMatches();});
    $('#replaceWholeWord')?.addEventListener('change',e=>{expressionReplaceState.wholeWord=e.target.checked;renderExpressionReplaceMatches();});
    $('#replacePrevious')?.addEventListener('click',()=>expressionReplaceMove(-1));
    $('#replaceNext')?.addEventListener('click',()=>expressionReplaceMove(1));
    $('#replaceCurrentButton')?.addEventListener('click',()=>expressionReplaceApply(new Set([expressionReplaceState.currentIndex])));
    $('#replaceSelectAllButton')?.addEventListener('click',expressionReplaceSelectAll);
    $('#replaceClearSelectionButton')?.addEventListener('click',expressionReplaceClearSelection);
    $('#replaceSelectedButton')?.addEventListener('click',()=>expressionReplaceApply(expressionReplaceState.selected));
    $('#replaceAllButton')?.addEventListener('click',()=>expressionReplaceApply(new Set(expressionReplaceState.matches.map((_,i)=>i))));
    $('#replaceMatches')?.addEventListener('dblclick',e=>{const row=e.target.closest('.replace-match-row');if(!row)return;const rows=[...$('#replaceMatches').children],idx=rows.indexOf(row);if(idx>=0)expressionReplaceSelectOccurrence(idx,true);});
    document.addEventListener('keydown',e=>{
      const expressionModal=$('#expressionModal');
      if(expressionModal?.hidden)return;
      if(e.defaultPrevented)return;
      if(!(e.ctrlKey||e.metaKey)||String(e.key).toLowerCase()!=='r')return;
      if(e.altKey||e.shiftKey)return;
      const target=e.target;
      if(target?.closest?.('.keybind-input'))return;
      e.preventDefault();e.stopPropagation();openExpressionReplace();
    },true);
    $('#expressionInput').addEventListener('select',()=>{if(!$('#expressionReplaceModal')?.hidden)expressionReplaceRefreshFromInputSelection();});
    $('#colorWheel').addEventListener('pointerdown',e=>{e.currentTarget.setPointerCapture(e.pointerId);pickWheel(e);});
    $('#colorWheel').addEventListener('pointermove',e=>{if(e.buttons)pickWheel(e);});
    $('#colorEyeDropper')?.addEventListener('click',pickScreenColor);
    $('#colorTextInput').addEventListener('change',()=>{try{const rgba=parseColor($('#colorTextInput').value);state.color.rgba=rgba;state.color.hsv=rgbToHsv(rgba);syncColorUI();}catch{status('Invalid color');}});
    $('#assetFileInput').addEventListener('change',e=>{if(e.target.files.length)importAssets(e.target.files);e.target.value='';});
    const assetDropZone=$('#assetModal');
    assetDropZone?.addEventListener('dragover',e=>{if(e.dataTransfer?.files?.length){e.preventDefault();e.stopPropagation();assetDropZone.classList.add('asset-drag-over');}});
    assetDropZone?.addEventListener('dragleave',e=>{if(!assetDropZone.contains(e.relatedTarget))assetDropZone.classList.remove('asset-drag-over');});
    assetDropZone?.addEventListener('drop',e=>{
      const files=e.dataTransfer?.files;
      if(!files?.length)return;
      e.preventDefault();e.stopPropagation();assetDropZone.classList.remove('asset-drag-over');
      importAssets(files);
    });
    $('#projectFileInput')?.addEventListener('change',e=>{const file=e.target.files?.[0];if(file)importProjectFile(file);e.target.value='';});
    $('#projectJsonFileInput')?.addEventListener('change',e=>{const file=e.target.files?.[0];if(file)importProjectJSONFile(file);e.target.value='';});
    $('#ndcTransferCancel')?.addEventListener('click',()=>closeNdcTransferModal());
    document.addEventListener('wheel',e=>{if(e.ctrlKey)e.preventDefault();},{passive:false});
    document.addEventListener('gesturestart',e=>e.preventDefault());document.addEventListener('gesturechange',e=>e.preventDefault());document.addEventListener('gestureend',e=>e.preventDefault());
  }

  window.UIXApp={showModal,closeModal,status,askConfirm,addSpriteAsset,replaceSpriteAsset,deleteSpriteAsset,saveSpriteFrames,openColorModal,refreshAssets:()=>{renderAssetManager();projectMutationRevision++;resetAutoSaveTimer();},loadProjectBytes,buildProjectNDC,getCurrentProjectName:()=>String(state.project?.name||'Untitled Node2D'),startRuntime,stopRuntime,hasLoadedProject,isRuntimeRunning:()=>!!state.runtime?.running,showContextMenu,snapSelectedMainNode,openAssetSelector};
  function ensureViewportNotice(){
    let notice=$('#uixViewportNarrowNotice');
    if(!notice){
      notice=document.createElement('div');
      notice.id='uixViewportNarrowNotice';
      notice.className='uix-viewport-narrow-notice';
      notice.setAttribute('role','alertdialog');
      notice.setAttribute('aria-modal','true');
      notice.setAttribute('aria-live','assertive');
      notice.innerHTML='<div class="uix-viewport-narrow-card"><strong>The width is not ideal for editing.</strong><span>Try expanding the window or rotate your device if you are on mobile.</span></div>';
      document.body.append(notice);
    }
    return notice;
  }
  function installViewportLock(){ window.__UIXViewportLockInstalled=true; }
  function setViewportEditLock(blocked){
    const root=document.documentElement;
    root.classList.toggle('uix-narrow-edit-lock',blocked);
    if(blocked){
      const active=document.activeElement;
      if(active&&typeof active.blur==='function')active.blur();
      try{window.getSelection?.()?.removeAllRanges?.();}catch{}
    }
  }
  function updateViewportNotice(){
    const app=$('#appShell');if(!app)return;
    const notice=ensureViewportNotice();
    const narrow=window.innerWidth<window.innerHeight && !app.classList.contains('exited') && !window.__UIX_STANDALONE__;
    notice.hidden=!narrow;
    setViewportEditLock(narrow);
    installViewportLock();
  }
  function isNarrowEditLocked(){
    return document.documentElement.classList.contains('uix-narrow-edit-lock');
  }
  document.addEventListener('keydown',e=>{
    if(!isNarrowEditLocked())return;
    e.preventDefault();
    e.stopPropagation();
  },true);
  document.addEventListener('beforeinput',e=>{
    if(!isNarrowEditLocked())return;
    e.preventDefault();
    e.stopPropagation();
  },true);
  function updateTopbarModeRailPosition(){
    const bar=$('#topbar'),modes=$$('.top-part.part-modes',bar)[0];if(!bar||!modes)return;
    if(!bar.classList.contains('topbar-modes-rail'))return;
    const anchor=$('#componentPanel')||$('#inspectorDock');
    if(anchor&&!anchor.hidden){
      const r=anchor.getBoundingClientRect();
      modes.style.right=`${Math.max(8,window.innerWidth-r.left+8)}px`;
    }else modes.style.right='8px';
  }
  function applyTopbarAnchors(){
    const bar=$('#topbar');if(!bar)return;
    const parts=$$('.top-part',bar);
    const scene=parts.find(p=>p.classList.contains('scene-part'));
    const actions=parts.find(p=>p.classList.contains('part-actions'));
    const modes=parts.find(p=>p.classList.contains('part-modes'));
    const left=parts.find(p=>p.classList.contains('part-left'));
    const right=parts.find(p=>p.classList.contains('part-right'));
    const w=bar.clientWidth||window.innerWidth;
    const compact=w<1120;
    bar.classList.remove('topbar-modes-rail');
    bar.dataset.compact=compact?'true':'false';
    bar.style.width='100%';bar.style.minWidth='0';bar.style.gridTemplateColumns='minmax(0,1fr) max-content max-content max-content minmax(0,1fr)';
    [left,scene,actions,modes,right].forEach((part,index)=>{if(!part)return;part.style.position='';part.style.top='';part.style.right='';part.style.zIndex='';part.style.flexDirection='';part.style.gridColumn=String(index+1);part.style.justifySelf=index===0?'start':index===4?'end':'center';});
    updateViewportNotice();
  }
  window.addEventListener('resize',()=>{applyTopbarAnchors();updateViewportNotice();positionPanelRestoreRail();applyScriptPanelState();});

  async function bootstrapURLLoad(){
    if(window.__UIX_STANDALONE__) return;
    const raw=new URLSearchParams(location.search).get('load');
    if(!raw)return;
    await loadProjectFromURL(raw);
  }

  // Editor initialization and standalone runtime share this source file.
  window.addEventListener('node2d:addons-changed',()=>{
    projectMutationRevision++;
    if(!window.__UIX_STANDALONE__){renderScriptLibrary();if(state.script.nodeId)renderScriptCanvas();resetAutoSaveTimer();}
  });
  installEditorServiceWorker();
  if(window.__UIX_STANDALONE__){
    document.documentElement.classList.add('uix-standalone');
  }else{
    state.scenes=[makeScene('Main')];state.currentSceneId=state.scenes[0].id;state.selectedIds=[];state.selectionAnchorId=null;ensureGameSettings();
    const bootEditor=()=>{
      installEvents();enableWorkplace();enableScriptCanvas();enablePanelResize();installWorkplaceResizeObserver();$('#node2dVersion')?.addEventListener('click',openUpdates);renderAll();applyTopbarAnchors();scheduleWorkplaceResize();loadNode2DVersion();
      const bootURL=new URLSearchParams(location.search).get('load');
      if(bootURL)bootstrapURLLoad();
      else restoreCurrentProjectFromSession().then(restored=>{if(!restored)showModal($('#projectModal'));else{hideAllModals();resetAutoSaveTimer();}}).catch(()=>showModal($('#projectModal')));
    };
    window.UIXAddons?.initialize?.().then(bootEditor).catch(err=>{console.error('[Node2D Addons]',err);bootEditor();});
  }
})();
