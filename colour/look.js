// The look: renderer, dream sky, mirror sea, material shader, lights and the lens finish.
// Moods are per room; everything in the scene fades between them.
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, 1, .1, 500);
const SEA = -8; // height of the water

const hex = h => new THREE.Color(h);
const mood = (zen, mid, hor, sun, sea, cloud, shade, star) => ({ zen: hex(zen), mid: hex(mid), hor: hex(hor), sun: hex(sun), sea: hex(sea), cloud: hex(cloud), shade: hex(shade), star });
const MOODS = [
  mood(0x4a4596, 0xc878ac, 0xffc4a4, 0xffa868, 0x35265e, 0xffd9cf, 0x9a6fae, .35),  // dusk, first stars
  mood(0x2f78b4, 0x7cc9d2, 0xd3dcc8, 0xffe2a4, 0x0f5a6c, 0xffffff, 0x86b4cf, 0),    // empty swimming pool morning
  mood(0x0e1140, 0x37388c, 0x9a86d2, 0xb9c8ff, 0x141540, 0x8f8fdc, 0x2d2c70, 1),    // blue night
  mood(0x3a1f66, 0xb24f9c, 0xffb0c4, 0xffb4d4, 0x35144c, 0xffc4dc, 0x9a4f98, .6),   // pink sleep
  mood(0x7a4c70, 0xe0935a, 0xffdf9e, 0xffc860, 0x4c2a30, 0xfff0cc, 0xc98a62, .15)   // golden hour that never ends
];
const FLEE = mood(0x0b0724, 0x471a55, 0xc64a6e, 0xff7a5c, 0x1c0a2c, 0xb85a80, 0x341448, .8);
const now = mood(0, 0, 0, 0, 0, 0, 0, 0); for (const k in now) k === 'star' ? now.star = MOODS[0].star : now[k].copy(MOODS[0][k]);

// ---- tiling noise, used for surface wear, water ripples and paper grain ----
const noiseTex = (() => { const n = 256, d = new Uint8Array(n * n * 4), lay = (f, seed) => { const g = Array.from({ length: f * f }, (_, i) => { const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); }); return (x, y) => { const u = x * f / n, v = y * f / n, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, a = s * s * (3 - 2 * s), b = t * t * (3 - 2 * t), q = (p, r) => g[(p % f) + (r % f) * f]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
  const L = [4, 8, 16, 32, 64, 128].map((f, i) => lay(f, i + 1)), A = [8, 16, 32, 64].map((f, i) => lay(f, i + 11)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 0, k = .5; for (const l of L) { a += l(x, y) * k; k *= .5; } let b = 0; k = .5; for (const l of A) { b += l(x, y) * k; k *= .5; } const i = (y * n + x) * 4; d[i] = a * 255; d[i + 1] = b * 268; d[i + 2] = L[5](x, y) * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; })();

const U = { uT: { value: 0 }, uZen: { value: now.zen }, uMid: { value: now.mid }, uHor: { value: now.hor }, uSunC: { value: now.sun }, uSea: { value: now.sea }, uCloud: { value: now.cloud }, uShade: { value: now.shade }, uStar: { value: .3 }, uSunD: { value: new THREE.Vector3(.35, .3, -1).normalize() }, uNoise: { value: noiseTex }, uClouds: { value: null }, uMoon: { value: 0 } };

const SKY = `uniform float uT,uStar,uMoon; uniform vec3 uZen,uMid,uHor,uSunC,uSea,uCloud,uShade,uSunD; uniform sampler2D uNoise,uClouds;
vec3 skyBase(vec3 d){ float h=max(d.y,0.); vec3 c=mix(uHor,uMid,smoothstep(0.,.3,h)); c=mix(c,uZen,smoothstep(.18,.8,h)); float s=max(dot(d,uSunD),0.); return c+uSunC*(pow(s,5.)*.22+pow(s,40.)*.45); }
vec3 skyFull(vec3 d){ vec3 c=skyBase(d); float h=max(d.y,0.);
  vec2 e=vec2(atan(d.z,d.x)/6.28318+.5, asin(clamp(d.y,-1.,1.))/3.14159+.5);
  vec2 g=vec2(e.x*140.,e.y*70.), id=floor(g), f=fract(g)-.5; float r=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453); float tw=.6+.4*sin(uT*2.+r*60.); c+=vec3(.9,.92,1.)*uStar*step(.93,r)*tw*smoothstep(.22,.0,length(f-(r-.965)*8.))*smoothstep(.05,.35,h)*1.4;
  vec3 md=normalize(vec3(-.32,.36,1.)); float m=dot(d,md); float disc=smoothstep(.9905,.9912,m); if(uMoon>0.&&m>.9){ vec3 mr=normalize(cross(md,vec3(0.,1.,0.))),mu=cross(mr,md); vec2 q=vec2(dot(d,mr),dot(d,mu))*7.6; float cr=texture2D(uNoise,q*.35+.2).r; c=mix(c,vec3(1.,.95,.86)*(.85+cr*.75),disc*uMoon); } c+=vec3(1.,.9,.85)*pow(max(m,0.),90.)*.35*uMoon;
  vec4 k=texture2D(uClouds,vec2(e.x+uT*.0012,e.y)); vec4 k2=texture2D(uClouds,vec2(e.x*1.-uT*.0022+.37,e.y)); float a=smoothstep(.44,.7,k.r)*smoothstep(.0,.1,h)*(1.-smoothstep(.55,.95,h)*.7); float b=smoothstep(.5,.78,k2.r)*smoothstep(.04,.2,h)*.55;
  float s=max(dot(d,uSunD),0.); vec3 lit=mix(uShade,uCloud,smoothstep(.35,.75,k.g))+uSunC*pow(s,6.)*.7; c=mix(c,mix(uShade,uCloud,smoothstep(.35,.75,k2.g)),b); return mix(c,lit,a*.92); }`;

const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadGeo = new THREE.BufferGeometry(); quadGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const quad = new THREE.Mesh(quadGeo); quad.frustumCulled = false; const quadScene = new THREE.Scene(); quadScene.add(quad);
const VQ = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VQ, fragmentShader: 'varying vec2 vUv;' + frag, uniforms, depthTest: false, depthWrite: false });
function blit(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }

{ // clouds are modelled once in 3D noise, then only sampled, so they stay cheap on phones
  const rt = new THREE.WebGLRenderTarget(1024, 512, { wrapS: THREE.RepeatWrapping, depthBuffer: false });
  blit(pass(`float H(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float N(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(H(i),H(i+vec3(1,0,0)),f.x),mix(H(i+vec3(0,1,0)),H(i+vec3(1,1,0)),f.x),f.y),mix(mix(H(i+vec3(0,0,1)),H(i+vec3(1,0,1)),f.x),mix(H(i+vec3(0,1,1)),H(i+vec3(1,1,1)),f.x),f.y),f.z); }
    float F(vec3 p){ float a=0.,k=.5; for(int i=0;i<7;i++){ a+=N(p)*k; p=p*2.03+3.1; k*=.5; } return a; }
    void main(){ float a=(vUv.x-.5)*6.28318,b=(vUv.y-.5)*3.14159; vec3 d=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b)); vec3 p=d*vec3(3.2,7.5,3.2)+20.; vec3 w=vec3(F(p+7.),F(p+13.),F(p+19.))-.5; float n=F(p+w*1.7); float up=F(p+w*1.7+vec3(.0,.42,.0)); gl_FragColor=vec4(n,clamp(.5+(n-up)*2.6+(n-.5)*.6,0.,1.),0.,1.); }`, {}), rt);
  renderer.setRenderTarget(null); U.uClouds.value = rt.texture;
}
const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vD; ${SKY} void main(){ gl_FragColor=vec4(skyFull(normalize(vD)),1.); }` }));
dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);

// ---- mirror sea: reflects the sky; mirrored scenery below it does the rest ----
const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec3 vP; ${SKY} void main(){ vec3 v=vP-cameraPosition; float L=length(v); v/=L; float far=exp(-L*.012);
    vec2 a=texture2D(uNoise,vP.xz*.035+vec2(uT*.008,uT*.005)).rg-.5, b=texture2D(uNoise,vP.xz*.11-vec2(uT*.012,-uT*.009)).rg-.5; vec2 n2=(a*.55+b*.35)*(.12+far*.5); vec3 n=normalize(vec3(n2.x,1.,n2.y));
    vec3 r=reflect(v,n); r.y=abs(r.y); float fr=.16+.84*pow(1.-max(dot(-v,n),0.),3.); vec3 c=mix(uSea,skyFull(r),fr); float g=pow(max(dot(r,uSunD),0.),260.); c+=uSunC*g*2.2; vec3 hd=normalize(vec3(v.x,.015,v.z)); c=mix(skyBase(hd),c,exp(-pow(L*.0085,1.7))); float al=mix(.7,1.,clamp(fr*.7+L*.004,0.,1.)); gl_FragColor=vec4(c,al); }` }));
water.rotation.x = -Math.PI / 2; water.position.y = SEA; water.renderOrder = 1; water.frustumCulled = false; scene.add(water);

// ---- one shader patch for every surface: wear, bumps, rim light and haze that matches the sky ----
function dream(m, { detail = 1, haze = 1, baked = false } = {}) {
  const basic = m.isMeshBasicMaterial; m.fog = false; m.customProgramCacheKey = () => 'dream' + basic + baked;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uDet: { value: detail }, uHaze: { value: haze } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vOP,vON; ${baked ? 'attribute vec3 sm; varying vec3 vSM;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvec4 dw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ndw=instanceMatrix*dw;\n#endif\nvWP=(modelMatrix*dw).xyz; vOP=transformed*length(modelMatrix[0].xyz); vON=normal; ${baked ? 'vSM=sm;' : ''}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vOP,vON; uniform float uDet,uHaze; ${baked ? 'varying vec3 vSM;' : ''}\n${SKY}`)
      .replace('#include <fog_fragment>', `{ vec3 fv=vWP-cameraPosition; float fl=length(fv); float ff=1.-exp(-pow(fl*.0088,2.)); float low=exp(-max(vWP.y-(${SEA.toFixed(1)}),0.)*.32)*smoothstep(18.,80.,fl)*.5; vec3 fd=fv/fl; gl_FragColor.rgb=mix(gl_FragColor.rgb,skyBase(normalize(vec3(fd.x,max(fd.y,.02),fd.z))),clamp(max(ff,low)*uHaze,0.,1.)); }`);
    if (!basic) f = f.replace('#include <color_fragment>', `#include <color_fragment>\nvec3 an=abs(vON); vec2 duv=an.y>an.x&&an.y>an.z?vOP.xz:(an.x>an.z?vOP.zy:vOP.xy); vec4 nz=texture2D(uNoise,duv*.21),nz2=texture2D(uNoise,duv*.95); diffuseColor.rgb*=1.+uDet*((nz.r-.5)*.55+(nz2.g-.5)*.45);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${baked ? 'roughnessFactor=vSM.x;' : ''} roughnessFactor=clamp(roughnessFactor+uDet*(nz2.r-.5)*.55,.04,1.);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${baked ? 'metalnessFactor=vSM.y;' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ float bh=(nz.r*.05+nz2.r*.022)*uDet; vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec3 gr=sign(dt)*(dFdx(bh)*r1+dFdy(bh)*r2); normal=normalize(abs(dt)*normal-gr); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${baked ? 'totalEmissiveRadiance+=diffuseColor.rgb*vSM.z*2.4;' : ''}`)
      .replace('#include <opaque_fragment>', `{ float rm=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.2); outgoingLight+=rm*(uSunC*.42+uHor*.18)*(.35+diffuseColor.rgb); }\n#include <opaque_fragment>`);
    s.fragmentShader = f; };
  return m;
}
const std = (o, d) => dream(new THREE.MeshStandardMaterial(o), d);

// ---- light: a low sun ahead of you, so everything is edged with light ----
const hemi = new THREE.HemisphereLight(0xffffff, 0x6a4a80, 1.1); scene.add(hemi);
const moon = new THREE.DirectionalLight(0xffffff, 3); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -17, right: 17, top: 34, bottom: -20, near: 1, far: 95 }); moon.shadow.bias = -.0012; moon.shadow.normalBias = .05; moon.shadow.radius = 3; scene.add(moon, moon.target);
const lamp = new THREE.PointLight(0xffffff, 26, 11, 1.8); scene.add(lamp); // the thief's lantern, in their colour

// reflections: one small sky capture per room
const envs = (() => { const g = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), d = dome.clone(); s.add(d); const gnd = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshBasicMaterial()); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -12; s.add(gnd); const keep = {}; for (const k in now) keep[k] = k === 'star' ? now.star : now[k].clone();
  const out = [...MOODS, FLEE].map(m => { for (const k in m) if (k !== 'star') now[k].copy(m[k]); U.uStar.value = 0; gnd.material.color.copy(m.sea); return g.fromScene(s, 0, 1, 1000).texture; }); for (const k in keep) if (k !== 'star') now[k].copy(keep[k]); return out; })();

// ---- drifting mist banks and dust in the light ----
const puffTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 70; i++) { const a = Math.random(), px = 40 + a * 176, r = (14 + Math.random() * 30) * (1 - Math.abs(a - .5) * .9), py = 78 - Math.random() * 34 * (1 - Math.abs(a - .5) * 1.6), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.17)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 128); } return new THREE.CanvasTexture(c); })();
const mist = Array.from({ length: 16 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: .5 })), side = i % 2 ? 1 : -1; s.userData = { x: side * (15 + Math.random() * 42), y: SEA + 1.5 + Math.random() * 3.5, z: i / 16 * 150, v: .4 + Math.random() }; const k = 24 + Math.random() * 26; s.scale.set(k, k * .36, 1); s.renderOrder = 2; scene.add(s); return s; });
const motes = (() => { const n = 170, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), q = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 40; p[i * 3 + 1] = Math.random() * 16; p[i * 3 + 2] = Math.random() * 60; q[i] = Math.random(); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('q', new THREE.BufferAttribute(q, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uP: { value: new THREE.Vector3() }, uPx: { value: 1 } }, vertexShader: 'attribute float q; uniform vec3 uP; uniform float uT,uPx; varying float vA; void main(){ vec3 b=vec3(40.,16.,60.); vec3 p=position+vec3(sin(uT*.3+q*30.)*1.5,uT*(.15+q*.3),cos(uT*.2+q*50.)); p=mod(p-uP,b)-b*.5; p.y+=5.; vec4 v=viewMatrix*vec4(p+uP,1.); vA=(.4+.6*sin(uT*(1.+q*2.)+q*90.))*smoothstep(1.,6.,-v.z)*smoothstep(42.,20.,-v.z); gl_PointSize=uPx*(30.+q*70.)/-v.z; gl_Position=projectionMatrix*v; }', fragmentShader: 'uniform vec3 uSunC; varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4((uSunC+.3)*smoothstep(.5,.0,d)*vA*.75,1.); }' })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m; })();

// ---- lens finish: soft glow, bloom, sun shafts, film grade, grain, blurred edges ----
const half = { type: THREE.HalfFloatType, depthBuffer: false }, RT = {}; let quality = matchMedia('(pointer:coarse)').matches ? 1 : 2, ratio = Math.min(devicePixelRatio || 1, matchMedia('(pointer:coarse)').matches ? 1.6 : 1.75);
const P = {
  soft: pass('uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) c+=min(texture2D(t,vUv+vec2(x,y)*px*1.6).rgb,vec3(8.)); gl_FragColor=vec4(c/9.,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } }),
  bright: pass('uniform sampler2D t; void main(){ vec3 c=texture2D(t,vUv).rgb; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(1.,2.1,l),1.); }', { t: { value: null } }),
  blur: pass('uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,vUv).rgb*.227; c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316; c+=(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } }),
  shaft: pass('uniform sampler2D t; uniform vec2 s; uniform float k; void main(){ vec2 d=(s-vUv)/18.; vec2 u=vUv; vec3 c=vec3(0.); float w=1.; for(int i=0;i<18;i++){ u+=d; c+=texture2D(t,clamp(u,0.,1.)).rgb*w; w*=.93; } gl_FragColor=vec4(c*k*.022,1.); }', { t: { value: null }, s: { value: new THREE.Vector2() }, k: { value: 1 } }),
  final: pass(`uniform sampler2D t,s0,b1,b2,b3,sh; uniform float uT,asp,fear; vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    void main(){ vec2 q=vUv-.5; float r2=dot(q*vec2(min(asp,1.25),1.),q*vec2(min(asp,1.25),1.)); vec2 ca=q*r2*.016; vec3 c=vec3(texture2D(t,vUv+ca).r,texture2D(t,vUv).g,texture2D(t,vUv-ca).b); vec3 s=texture2D(s0,vUv).rgb;
      c=mix(c,s,smoothstep(.17,.42,r2)*.85); c=mix(c,max(c,s),.14); c+=texture2D(b1,vUv).rgb*.2+texture2D(b2,vUv).rgb*.2+texture2D(b3,vUv).rgb*.22+texture2D(sh,vUv).rgb; c*=.8; c=mix(c,c*c*1.55,.42); float l0=dot(c,vec3(.3,.59,.11)); vec3 f=film(c); vec3 g=c/max(l0,1e-4)*film(vec3(l0)); c=clamp(mix(f,g,.45),0.,1.); float l=dot(c,vec3(.3,.59,.11));
      c=mix(vec3(l),c,1.12); c+=mix(vec3(.030,.012,.062),vec3(.02,.008,-.012),smoothstep(.0,.7,l)); c*=1.-smoothstep(.12,.62,r2)*(.5+fear*.2); c=pow(max(c,0.),vec3(1./2.2)); float n=fract(sin(dot(gl_FragCoord.xy+mod(uT*61.,97.),vec2(12.9898,78.233)))*43758.5453); c+=(n-.5)*.05*(1.-l*.6); gl_FragColor=vec4(c,1.); }`, { t: { value: null }, s0: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, sh: { value: null }, uT: U.uT, asp: { value: 1 }, fear: { value: 0 } })
};
function size() {
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < .8 ? 70 : 62; camera.updateProjectionMatrix(); for (const k in RT) RT[k].dispose(); const w = Math.max(2, Math.round(innerWidth * ratio)), h = Math.max(2, Math.round(innerHeight * ratio)), mk = d => new THREE.WebGLRenderTarget(Math.max(2, w / d | 0), Math.max(2, h / d | 0), half);
  RT.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: quality > 1 ? 4 : quality ? 2 : 0 }); RT.s0 = mk(4); RT.s1 = mk(4); RT.a1 = mk(4); RT.b1 = mk(4); RT.a2 = mk(8); RT.b2 = mk(8); RT.a3 = mk(16); RT.b3 = mk(16); RT.sh = mk(6); P.final.uniforms.asp.value = camera.aspect; motes.material.uniforms.uPx.value = ratio;
}
function setQuality(q) { quality = q; moon.castShadow = q > 0; moon.shadow.mapSize.set(q > 1 ? 2048 : 1024, q > 1 ? 2048 : 1024); moon.shadow.map?.dispose(); moon.shadow.map = null; }
const sunP = new THREE.Vector3(); let shaftK = 0;
function lens() {
  renderer.info.reset(); renderer.setRenderTarget(RT.main); renderer.render(scene, camera); const blur = (a, b, k = 1) => { const u = P.blur.uniforms; u.t.value = a.texture; u.d.value.set(k / a.width, 0); blit(P.blur, b); u.t.value = b.texture; u.d.value.set(0, k / a.height); blit(P.blur, a); };
  P.soft.uniforms.t.value = RT.main.texture; P.soft.uniforms.px.value.set(1 / RT.main.width, 1 / RT.main.height); blit(P.soft, RT.s0); P.bright.uniforms.t.value = RT.s0.texture; blit(P.bright, RT.a1); blur(RT.s0, RT.s1); blur(RT.a1, RT.b1); for (const [src, a, b] of [[RT.a1, RT.a2, RT.b2], [RT.a2, RT.a3, RT.b3]]) { P.blur.uniforms.t.value = src.texture; P.blur.uniforms.d.value.set(1 / src.width, 0); blit(P.blur, a); blur(a, b); blur(a, b, 1.6); }
  sunP.copy(U.uSunD.value).multiplyScalar(300).add(camera.position).project(camera); const on = sunP.z < 1 && Math.abs(sunP.x) < 1.7 && Math.abs(sunP.y) < 1.9; shaftK += ((on ? 1 : 0) - shaftK) * .1; P.shaft.uniforms.t.value = RT.a1.texture; P.shaft.uniforms.s.value.set(sunP.x * .5 + .5, sunP.y * .5 + .5); P.shaft.uniforms.k.value = shaftK; blit(P.shaft, RT.sh);
  const u = P.final.uniforms; u.t.value = RT.main.texture; u.s0.value = RT.s0.texture; u.b1.value = RT.a1.texture; u.b2.value = RT.a2.texture; u.b3.value = RT.a3.texture; u.sh.value = RT.sh.texture; blit(P.final, null);
}
// Ease the whole world toward a room's mood. `flee` is 0..1; `dir` is which way you run.
const tmpC = new THREE.Color(); let envI = -1;
function setMood(i, flee, dirZ, dt, x, z, t) {
  const m = MOODS[i % 5], k = Math.min(1, dt * 1.6); for (const q in now) if (q !== 'star') now[q].lerp(tmpC.copy(m[q]).lerp(FLEE[q], flee * .62), k); U.uStar.value += (Math.max(m.star, flee * .8) - U.uStar.value) * k; U.uMoon.value += (flee - U.uMoon.value) * k; U.uT.value = t;
  const e = flee > .5 ? 5 : i % 5; if (e !== envI) { envI = e; scene.environment = envs[e]; } const sd = U.uSunD.value; sd.set(.42 * dirZ, flee > .5 ? .34 : .3, -dirZ).normalize(); if (Math.abs(dirZ) < .05) sd.set(.4, .35, .1).normalize();
  moon.color.copy(now.sun).lerp(tmpC.set(0xffffff), .35); moon.intensity = 3.6; hemi.color.copy(now.mid).lerp(tmpC.set(0xffffff), .45); hemi.groundColor.copy(now.sea).lerp(now.hor, .35); hemi.intensity = 1.0; moon.position.set(x + sd.x * 34, 26, z + sd.z * 34); moon.target.position.set(x, 0, z - dirZ * 9);
  dome.position.copy(camera.position); water.position.x = camera.position.x; water.position.z = camera.position.z; motes.material.uniforms.uP.value.set(x, 0, z); P.final.uniforms.fear.value = flee;
  for (const s of mist) { const q = s.userData, L = 150; let r = (q.z + t * q.v - z) % L; if (r < 0) r += L; s.position.set(q.x, q.y, z + (r - L * .5) - dirZ * 35); s.material.color.copy(now.cloud).lerp(now.hor, .5); s.material.opacity = .46 * clamp(1 - Math.abs(r / L - .5) * 2, 0, .4) / .4; }
}
