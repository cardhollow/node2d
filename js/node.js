(() => {
  'use strict';

  // Change the definitions here to change how newly-created nodes are built.
  const NodeSettings = {
    node: { default: true, removable: false, index: null, locked: false, visible: true, relative: 'World' },
    script: { default: true, removable: false, name: 'Script' },
    transform: {
      default: true, removable: false,
      position: [0, 0], scale: [1, 1], angle: [0]
    },
    text: {
      default: false, removable: true,
      fgcol: '#FFFFFFFF', bg: '#00000000', txt: 'Text', position: [0, 0],
      fontSize: 32, fontFamily: 'sans-serif', align: 'Center', justify: 'Center',
      border: { enabled: false, color: '#FFFFFFFF', width: 1, radius: [0, 0, 0, 0] }
    },
    colorinput: {
      default: false, removable: true,
      color: '#FFFFFFFF', width: 72, height: 42, position: [0, 0], scale: [1, 1]
    },
    input: {
      default: false, removable: true,
      txt: '', placeholder: 'Input', width: 260, height: 48,
      position: [0, 0], scale: [1, 1], multiline: false,
      fgCol: '#FFFFFFFF', bgCol: '#202020FF', outlineCol: '#FFFFFFFF',
      fontSize: 24, fontFamily: 'sans-serif', align: 'Center', justify: 'Left', padding: 10,
      outlineWidth: 1, borderRadius: 6, maxLength: 0
    },
    sprite: { default: false, removable: true, name: '', src: '', pixelated: true, sourceType: 'Sprite', renderType: 'Image', scaleType: 'Stretch', modulate: '#FFFFFFFF', strength: 1, animation: '', opacity: 1, textureSize: [0, 0], position: [0, 0], size: [0, 0] },
    animationsprite: { default: false, removable: true, name: 'Animation', animations: [{ name: 'Default', fps: 8, sprites: [] }], activeAnimation: 'Default', sprites: [] },
    physics: {
      default: false, removable: true,
      body: 'Static', gravity: 980, friction: 0.5, bounciness: 0, fixedRotation: false, isCollider: true, mass: 1
    },
    collider: {
      default: false, removable: true,
      transform: { position: [0, 0], scale: [1, 1], angle: [0] }, type: 'Rect', collidable: true, collisionFilter: []
    },
    tag: { default: false, removable: true, tags: [] },
    joints: {
      default: false, removable: true, joints: []
    },
    subcamera: {
      default: false, removable: true,
      name: 'Sub Camera', camX: 0, camY: 0, camSizeX: 320, camSizeY: 180, camAngle: 0
    },
    canvas: {
      default: false, removable: true,
      source: '', width: 320, height: 180, position: [0, 0], scale: [1, 1],
      render: 'windowboxing', bgCol: '#101010FF', pixelated: true
    },
    progressbar: {
      default: false, removable: true,
      width: 200, height: 24, value: 50, min: 0, max: 100,
      position: [0, 0], bgCol: '#303030FF', fillCol: '#FFFFFFFF',
      cornerRadius: [0, 0, 0, 0],
      outline: { color: '#000000FF', size: 0 },
      direction: 'left'
    }
  };

  // Folder components are separate from Node components. They form a layout/transform
  // layer that overrides the effective transforms of a folder's immediate children.
  function normalizeFolder(folder){
    if(!folder||folder.type!=='folder')return folder;
    folder.children=Array.isArray(folder.children)?folder.children:[];
    folder.folderId=Number.isInteger(Number(folder.folderId))&&Number(folder.folderId)>0?Number(folder.folderId):null;
    delete folder.overrideChildren;
    return folder;
  }

  const COMPONENT_LABELS = {
    node: 'Node', script: 'Script', transform: 'Transform', text: 'Text', colorinput: 'Color Input', input: 'Input Component',
    sprite: 'Sprite', animationsprite: 'Animation Sprite', physics: 'Physics', collider: 'Collider', tag: 'Tag', joints: 'Joints', subcamera: 'Sub Camera', canvas: 'Canvas', progressbar: 'Progress Bar'
  };

  const clone = value => JSON.parse(JSON.stringify(value));

  function createComponent(type) {
    const cfg = NodeSettings[type] || {};
    const component = clone(cfg);
    component.type = type;
    component.removable = cfg.removable !== false;
    if (['node', 'script', 'transform'].includes(type)) component.removable = false;
    delete component.default;
    return component;
  }

  function createDefaultComponents() {
    return Object.keys(NodeSettings)
      .filter(type => NodeSettings[type].default)
      .map(createComponent);
  }

  function normalizeNode(node) {
    node.components = Array.isArray(node.components) ? node.components : [];
    const byType = new Map();
    node.components.forEach((component, componentIndex) => {
      if (!component || !component.type || byType.has(component.type)) return;
      byType.set(component.type, component);
    });
    ['node', 'script', 'transform'].forEach(type => {
      if (!byType.has(type)) byType.set(type, createComponent(type));
    });
    node.components = ['node', 'script', 'transform']
      .map(type => byType.get(type))
      .concat([...byType.entries()]
        .filter(([type]) => !['node', 'script', 'transform'].includes(type))
        .map(([, component]) => component));
    node.components.forEach((component, componentIndex) => {
      component.removable = ['node', 'script', 'transform'].includes(component.type)
        ? false : component.removable !== false;
      if (component.type === 'node') {
        component.index = Number.isFinite(Number(component.index)) ? Math.max(0, Math.floor(Number(component.index))) : null;
        component.locked = !!component.locked;
        component.visible = component.visible !== false;
        component.relative = component.relative === 'Screen' ? 'Screen' : 'World';
      }
      if (component.type === 'physics') {
        if (!Object.prototype.hasOwnProperty.call(component, 'mass')) component.mass = 1;
        if (!Object.prototype.hasOwnProperty.call(component, 'isCollider')) component.isCollider = true;
        const mass = Number(component.mass);
        component.mass = Number.isFinite(mass) ? Math.max(0, mass) : 1;
      }
      if (component.type === 'sprite') {
        component.sourceType = component.sourceType || 'Sprite';
        component.animation = component.animation || '';
        component.opacity = Number.isFinite(Number(component.opacity)) ? Math.max(0, Math.min(1, Number(component.opacity))) : 1;
        component.pixelated = component.pixelated !== false;
        component.position = Array.isArray(component.position) ? component.position : [0, 0];
        component.size = Array.isArray(component.size) ? component.size : [0, 0];
        component.textureSize = Array.isArray(component.textureSize) ? component.textureSize : [0, 0];
        component.textureSize = [Math.max(0, Number(component.textureSize[0]) || 0), Math.max(0, Number(component.textureSize[1]) || 0)];
        component.renderType = component.renderType === 'Texture' ? 'Texture' : 'Image';
        component.scaleType = component.scaleType === 'Crop' ? 'Crop' : 'Stretch';
        component.modulate = component.modulate || '#FFFFFFFF';
        component.strength = Number.isFinite(Number(component.strength)) ? Math.max(0, Math.min(1, Number(component.strength))) : 1;
      }
      if (component.type === 'text') {
        component.fontFamily = String(component.fontFamily || 'sans-serif');
        component.align = ['Top','Center','Bottom'].includes(component.align) ? component.align : 'Center';
        component.justify = ['Left','Center','Right'].includes(component.justify) ? component.justify : 'Center';
      }
      if (component.type === 'animationsprite') {
        if (!Array.isArray(component.animations)) component.animations = [];
        if (Array.isArray(component.sprites) && component.sprites.length) {
          if (!component.animations.length) component.animations = [{ name: 'Default', fps: Number(component.fps)||8, sprites: component.sprites }];
          else if (!component.animations[0].sprites?.length) component.animations[0].sprites = component.sprites;
        }
        if (!component.animations.length) component.animations = [{name:'Default',fps:8,sprites:[]}];
        component.animations.forEach((a,i)=>{a.name=a.name||`Animation ${i+1}`;a.fps=Math.max(1,Number(a.fps)||8);a.sprites=Array.isArray(a.sprites)?a.sprites:[];});
        component.activeAnimation = component.activeAnimation || component.animations[0].name;
        const active = component.animations.find(a=>a.name===component.activeAnimation) || component.animations[0];
        component.sprites = active.sprites;
      }
      if (component.type === 'collider') {
        component.transform = component.transform || { position: [0, 0], scale: [1, 1], angle: [0] };
        component.transform.position = Array.isArray(component.transform.position) ? component.transform.position : [0, 0];
        component.transform.scale = Array.isArray(component.transform.scale) ? component.transform.scale : [1, 1];
        component.transform.angle = Array.isArray(component.transform.angle) ? component.transform.angle : [0];
        component.shapeType = ['Rect', 'Circle', 'Triangle'].includes(component.shapeType) ? component.shapeType : (['Rect', 'Circle', 'Triangle'].includes(component.type) ? component.type : 'Rect');
        component.collidable = component.collidable !== false;
        const filter=Array.isArray(component.collisionFilter)?component.collisionFilter:[];
        component.collisionFilter=[...new Set(filter.map(Number).filter(Number.isInteger))];
      }
      if (component.type === 'tag') {
        const tags=Array.isArray(component.tags)?component.tags:[];
        const seen=new Set();
        component.tags=tags.map(value=>String(value??'').trim()).filter(value=>{const key=value.toLocaleLowerCase();if(!value||seen.has(key))return false;seen.add(key);return true;});
      }
      if (component.type === 'text') {
        component.position = Array.isArray(component.position) ? component.position : [0, 0];
        component.border = component.border || { enabled: false, color: component.fgcol || '#FFFFFFFF', width: 1, radius: [0,0,0,0] };
        component.border.radius = Array.isArray(component.border.radius) ? component.border.radius : [0,0,0,0];
      }
      if (component.type === 'colorinput') {
        component.color = String(component.color || '#FFFFFFFF');
        component.width = Math.max(1, Number(component.width) || 72);
        component.height = Math.max(1, Number(component.height) || 42);
        component.position = Array.isArray(component.position) ? component.position : [0, 0];
        component.scale = Array.isArray(component.scale) ? component.scale : [1, 1];
      }
      if (component.type === 'input') {
        component.txt = String(component.txt ?? '');
        component.placeholder = String(component.placeholder ?? 'Input');
        component.width = Math.max(1, Number(component.width) || 260);
        component.height = Math.max(1, Number(component.height) || 48);
        component.position = Array.isArray(component.position) ? component.position : [0, 0];
        component.scale = Array.isArray(component.scale) ? component.scale : [1, 1];
        component.scale[0] = Number.isFinite(Number(component.scale[0])) ? Number(component.scale[0]) : 1;
        component.scale[1] = Number.isFinite(Number(component.scale[1])) ? Number(component.scale[1]) : 1;
        component.multiline = !!component.multiline;
        component.fgCol = component.fgCol || '#FFFFFFFF';
        component.bgCol = component.bgCol || '#202020FF';
        component.outlineCol = component.outlineCol || '#FFFFFFFF';
        component.fontSize = Math.max(1, Number(component.fontSize) || 24);
        component.fontFamily = component.fontFamily || 'sans-serif';
        component.align = ['Top','Center','Bottom'].includes(component.align) ? component.align : 'Center';
        component.justify = ['Left','Center','Right'].includes(component.justify) ? component.justify : 'Left';
        component.padding = Math.max(0, Number(component.padding) || 0);
        component.outlineWidth = Math.max(0, Number(component.outlineWidth) || 0);
        component.borderRadius = Math.max(0, Number(component.borderRadius) || 0);
        component.maxLength = Math.max(0, Math.floor(Number(component.maxLength) || 0));
      }
      if (component.type === 'physics') {
        component.body = ['Static', 'Kinematic', 'Dynamic'].includes(component.body) ? component.body : 'Static';
        component.gravity = Number.isFinite(Number(component.gravity)) ? Number(component.gravity) : 980;
        component.friction = Math.max(0, Number(component.friction) || 0);
        component.bounciness = Math.max(0, Math.min(1, Number(component.bounciness) || 0));
        component.fixedRotation = !!component.fixedRotation;
        component.isCollider = !!component.isCollider;
      }
      if (component.type === 'joints') {
        const jointTypes = ['Distance','Rope','Revolute','Prismatic','Weld','Wheel','Motor','Gear','Pulley','Friction'];
        const num = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
        const vec2 = (value, fx = 0, fy = 0) => [num(value?.[0], fx), num(value?.[1], fy)];
        component.joints = Array.isArray(component.joints) ? component.joints : [];
        component.joints = component.joints.filter(j => j?.type !== 'Mouse').map((j, i) => {
          const type = jointTypes.includes(j?.type) ? j.type : 'Wheel';
          return {
            id: String(j?.id || `joint-${i+1}`),
            name: String(j?.name ?? '').trim().slice(0, 48) || `Joint ${i+1}`,
            enabled: j?.enabled !== false,
            type,
            object: String(j?.object || ''),
            overridePhysics: !!j?.overridePhysics,
            anchorA: vec2(j?.anchorA),
            anchorB: vec2(j?.anchorB),
            parent: vec2(j?.parent),
            child: vec2(j?.child),
            axis: vec2(j?.axis, 1, 0),
            target: vec2(j?.target),
            groundA: vec2(j?.groundA, -100, 0),
            groundB: vec2(j?.groundB, 100, 0),
            linearOffset: vec2(j?.linearOffset),
            joint1: String(j?.joint1 || ''),
            joint2: String(j?.joint2 || ''),
            distance: Math.max(0, num(j?.distance, 100)),
            maxLength: Math.max(0, num(j?.maxLength, 100)),
            ratio: num(j?.ratio, 1),
            constant: num(j?.constant, 0),
            referenceAngle: num(j?.referenceAngle, 0),
            angularOffset: num(j?.angularOffset, 0),
            dampingRatio: Math.max(0, Math.min(1, num(j?.dampingRatio, 0.1))),
            frequency: Math.max(0, num(j?.frequency, 5)),
            maxForce: Math.max(0, num(j?.maxForce, 1000)),
            maxTorque: Math.max(0, num(j?.maxTorque, 1000)),
            correctionFactor: Math.max(0, Math.min(1, num(j?.correctionFactor, 0.3))),
            enableLimit: !!j?.enableLimit,
            lowerAngle: num(j?.lowerAngle, -45),
            upperAngle: num(j?.upperAngle, 45),
            enableMotor: !!j?.enableMotor,
            motorSpeed: num(j?.motorSpeed, 0),
            maxMotorTorque: Math.max(0, num(j?.maxMotorTorque, 50000)),
            frictionTorque: Math.max(0, num(j?.frictionTorque, 0)),
            angularFrequency: Math.max(0, num(j?.angularFrequency, 0)),
            angularDamping: Math.max(0, num(j?.angularDamping, 0.5)),
            targetAngle: num(j?.targetAngle, 0),
            breakForce: Math.max(0, num(j?.breakForce, 0))
          };
        });
        // Joint names are how ScriptNodes find a joint, so they must be unique within the Node.
        { const seen = new Set();
          component.joints.forEach(j => { let n = j.name, k = 2; while (seen.has(n.toLowerCase())) n = `${j.name.slice(0, 44)} ${k++}`; j.name = n; seen.add(n.toLowerCase()); }); }
      }
      if (component.type === 'subcamera') {
        component.name = String(component.name || 'Sub Camera');
        component.camX = Number.isFinite(Number(component.camX)) ? Number(component.camX) : 0;
        component.camY = Number.isFinite(Number(component.camY)) ? Number(component.camY) : 0;
        component.camSizeX = Math.max(1, Number.isFinite(Number(component.camSizeX)) ? Number(component.camSizeX) : 320);
        component.camSizeY = Math.max(1, Number.isFinite(Number(component.camSizeY)) ? Number(component.camSizeY) : 180);
        component.camAngle = Number.isFinite(Number(component.camAngle)) ? Number(component.camAngle) : 0;
      }
      if (component.type === 'canvas') {
        // Migrate the previous Canvas/Sub Camera pairing model. A Canvas now owns
        // the output settings and points directly at the Sub Camera node id.
        if (!Object.prototype.hasOwnProperty.call(component, 'source')) {
          component.source = '';
          const legacyPair = node.components.find(c => c?.type === 'subcamera' && String(c.canvasId || '') === String(component.canvasId || ''));
          if (legacyPair) component.source = String(`subcamera:${node.id}`);
        }
        component.source = String(component.source || '');
        if (component.source === `subcamera:${node.id}`) component.source = String(node.id);
        component.width = Math.max(1, Number(component.width) || 320);
        component.height = Math.max(1, Number(component.height) || 180);
        component.position = Array.isArray(component.position) ? component.position : [0, 0];
        component.scale = Array.isArray(component.scale) ? component.scale : [1, 1];
        component.scale[0] = Number.isFinite(Number(component.scale[0])) ? Number(component.scale[0]) : 1;
        component.scale[1] = Number.isFinite(Number(component.scale[1])) ? Number(component.scale[1]) : 1;
        component.render = ['stretch','crop','windowboxing'].includes(String(component.render||'').toLowerCase()) ? String(component.render).toLowerCase() : 'windowboxing';
        component.bgCol = component.bgCol || '#101010FF';
        component.pixelated = component.pixelated !== false;
        delete component.name;
        delete component.canvasId;
      }
      if (component.type === 'progressbar') {
        component.position = Array.isArray(component.position) ? component.position : [0, 0];
        component.cornerRadius = Array.isArray(component.cornerRadius) ? component.cornerRadius : [0, 0, 0, 0];
        component.outline = component.outline || { color: '#000000FF', size: 0 };
        component.direction = component.direction === 'right' ? 'right' : 'left';
      }
    });
    node.components.forEach(component=>{
      if(component?.type==='subcamera'){
        delete component.canvasId;
        delete component.canvasX;
        delete component.canvasY;
        delete component.canvasScaleX;
        delete component.canvasScaleY;
        delete component.render;
        delete component.pixelated;
      }
      if(component?.type==='canvas'){
        delete component.name;
        delete component.canvasId;
      }
    });
    const sameNodeCanvas=node.components.find(c=>c?.type==='canvas');
    const sameNodeSubCamera=node.components.find(c=>c?.type==='subcamera');
    if(sameNodeCanvas&&sameNodeSubCamera&&!sameNodeCanvas.source) sameNodeCanvas.source=String(node.id);
    return node;
  }

  function createNode(id, numericId, name) {
    return {
      id, numericId, type: 'node', name,
      components: createDefaultComponents()
    };
  }

  window.UIXNodeConfig = {
    NodeSettings,
    COMPONENT_LABELS,
    createComponent,
    createDefaultComponents,
    createNode,
    normalizeNode,
    normalizeFolder
  };
})();
