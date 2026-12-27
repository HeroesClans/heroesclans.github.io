// La cámara y el laboratorio: rueda un mundo, desenfoca según la distancia, revela con grano y pone los títulos.
import * as T from './three/three.js'; import { plan } from './plan.js'; import { world, COLOR, ease } from './worlds.js'; import { silhouettes } from './emblems.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), seg = (t, a, b) => clamp((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const image = src => new Promise((ok, no) => { const m = new Image(); m.onload = () => ok(m); m.onerror = no; m.src = src; });

export async function film({ kind, battle, season, w, h }) {
  const P = plan(kind, battle, season), clans = season.clans.map(c => c.toLowerCase()), tall = h > w, gl = document.createElement('canvas'), R = new T.WebGLRenderer({ canvas: gl, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  R.setPixelRatio(1); R.setSize(w, h, false); R.toneMapping = T.NoToneMapping; R.outputColorSpace = T.LinearSRGBColorSpace;
  const [shapes, logo] = await Promise.all([silhouettes(clans), image('/assets/clip/heroesclans.webp'), ...['300', '500', '600'].map(v => document.fonts.load(v + ' 40px Manrope', 'Áé1º'))]);
  const W = world({ R, P, shapes, clans, tall, theme: battle.fondo, res: [w >> 1, h >> 1] }), cam = new T.PerspectiveCamera(30, w / h, .1, 600); cam.layers.enable(1);
  // Copias intermedias: escena con profundidad, desenfoque y resplandor
  const rt = (a, b, o = {}) => new T.WebGLRenderTarget(a, b, { type: T.HalfFloatType, ...o }), main = rt(w, h, { samples: 4, depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType) }), lens = rt(w, h), mips = Array.from({ length: 6 }, (_, i) => rt(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))), ups = mips.map((m, i) => rt(m.width, m.height));
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), stage = new T.Scene(); quad.frustumCulled = false; stage.add(quad); const mat = (frag, uniforms) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;' + frag, uniforms, depthTest: false, depthWrite: false }), pass = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(stage, flat); };
  const dof = mat(`uniform sampler2D s,z;uniform vec2 px;uniform float focus,near,far,amp;float D(vec2 p){float d=texture2D(z,p).x*2.-1.;return 2.*near*far/(far+near-d*(far-near));}float C(float d){return clamp((d-focus)/d*amp,-1.,1.);}
    void main(){float d=D(u),c=C(d),R0=14.;vec3 o=texture2D(s,u).rgb;float W=1.;for(int i=1;i<56;i++){float f=float(i),r=sqrt(f/56.)*R0,a=f*2.39996;vec2 p=u+vec2(cos(a)*.82,sin(a)*1.12)*r*px;float e=D(p),k=abs(C(e))*R0;if(e>d)k=min(k,abs(c)*R0*1.5);float w=smoothstep(r-1.2,r+1.2,k);vec3 q=min(texture2D(s,p).rgb,vec3(9.));o+=q*w;W+=w;}gl_FragColor=vec4(o/W,1.);}`, { s: { value: main.texture }, z: { value: main.depthTexture }, px: { value: new T.Vector2(h / 804 / w * (tall ? .55 : 1), h / 804 / h * (tall ? .55 : 1)) }, focus: { value: 10 }, near: { value: cam.near }, far: { value: cam.far }, amp: { value: 1 } });
  const down = mat(`uniform sampler2D s;uniform vec2 px;uniform float first;void main(){vec3 c=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec3 q=texture2D(s,u+vec2(i,j)*px*1.2).rgb;if(first>.5){float l=max(q.r,max(q.g,q.b));q*=smoothstep(.18,1.1,l);q/=1.+l*.12;}c+=q;}gl_FragColor=vec4(c/9.,1.);}`, { s: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
  const up = mat(`uniform sampler2D s,b;uniform vec2 px;void main(){vec3 c=vec3(0.);float W=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float k=(i==0?2.:1.)*(j==0?2.:1.);c+=texture2D(s,u+vec2(i,j)*px).rgb*k;W+=k;}gl_FragColor=vec4(texture2D(b,u).rgb+c/W*.92,1.);}`, { s: { value: null }, b: { value: null }, px: { value: new T.Vector2() } });
  const lab = mat(`uniform sampler2D s,g;uniform float time,fade,asp;float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec2 c=u-.5;float r=dot(c*vec2(1.,1./max(asp,1.)*1.4),c*vec2(1.,1./max(asp,1.)*1.4));vec2 o=c*r*.0035;vec3 q=vec3(texture2D(s,u+o).r,texture2D(s,u).g,texture2D(s,u-o).b)+texture2D(g,u).rgb*.075;q*=1.-1.15*r;q=aces(q*1.35);float l=dot(q,vec3(.3,.59,.11));q=mix(vec3(l),q,1.06);q+=vec3(.0008,.0014,.003)*(1.-l);q=pow(max(q,0.),vec3(1./2.2));float n=h(floor(u*vec2(${w}.,${h}.)/1.25)/900.+fract(time*7.31))+h(floor(u*vec2(${w}.,${h}.)/1.25)/700.+fract(time*3.17))-1.;q+=n*.028*(1.-.5*l);gl_FragColor=vec4(q*fade,1.);}`, { s: { value: lens.texture }, g: { value: ups[0].texture }, time: { value: 0 }, fade: { value: 1 }, asp: { value: w / h } });

  // Títulos: letra fina, sin efectos, con el espacio cerrándose muy despacio
  const u = tall ? w / 1080 : h / 804, SZ = { title: 92, sub: 28, kicker: 26, big: 78, tail: 28, line: 42, top: 24, name: 88, total: 60, plus: 44, avg: 26, head: 30, point: 80, rank: 58 };
  const words = (x, s, px, py, size, wt, a, o = {}) => { x.save(); x.globalAlpha = a; x.font = `${wt} ${size * u}px Manrope, sans-serif`; x.letterSpacing = (o.ls || 0) * size * u + 'px'; x.textAlign = o.al || 'center'; x.fillStyle = o.c || '#f3f1ee'; x.shadowColor = o.glow || '#000a'; x.shadowBlur = (o.sb ?? 22) * u; const max = o.max || w * .8, L = []; let cur = ''; for (const p of s.split(' ')) { const n = (cur + ' ' + p).trim(); if (x.measureText(n).width > max && cur) { L.push(cur); cur = p; } else cur = n; } L.push(cur); const lead = o.ls && o.al !== 'left' ? o.ls * size * u / 2 : 0; L.forEach((l, i) => x.fillText(l, px + lead, py + i * size * 1.28 * u)); x.restore(); return L.length; };
  const point3 = new T.Vector3(), pale = c => '#' + new T.Color(COLOR[c]).lerp(new T.Color('#fff'), .35).getHexString();
  function titles(x, t) {
    const side = W.layout === 'side', live = P.texts.filter(o => t >= o.in && t < o.out + .75), age = o => ease(seg(t, o.in, o.in + 1.1)) * (1 - ease(seg(t, o.out, o.out + .7))), cx = w / 2, cy = h / 2, S = P.scenes.findLast(s => t >= s.at), sd = (S.i ?? 0) % 2 ? -1 : 1;
    // Junto a cada monolito en cine; debajo en vertical
    const bx = tall ? cx : sd > 0 ? w * .56 : w * .13, al = tall ? 'center' : 'left', by = tall ? h * .7 : h * .4;
    if (!side && live.some(o => o.role !== 'logo')) { const a = .5 * Math.max(...live.map(age)), g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(cx, cy); x.scale(w * (tall ? .8 : .42), h * (tall ? .22 : .5)); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); }
    const fin = S.name === 'final' ? h * (tall ? .3 : .33) : 0;
    for (const o of live) {
      const a = age(o), z = SZ[o.role], ls = mix(.1, .02, ease(seg(t, o.in, o.in + 3))), c = o.clan && pale(o.clan);
      if (a <= 0) continue;
      switch (o.role) {
        case 'title': words(x, o.text, cx, cy + 26 * u, tall ? 120 : z, 300, a, { ls: ls + .02 }); break;
        case 'sub': words(x, o.text, cx, cy + (tall ? 112 : 84) * u, tall ? 38 : z, 500, a * .85, { ls: .04 }); break;
        case 'kicker': words(x, o.text, cx, cy - (tall ? 118 : 74) * u, tall ? 36 : z, 500, a * .8, { ls: .1 }); break;
        case 'big': words(x, o.text, cx, cy + 22 * u, tall ? 92 : z, 300, a, { ls: ls * .6, max: w * .9 }); break;
        case 'tail': words(x, o.text, cx, cy + (tall ? 92 : 80) * u, tall ? 36 : z, 500, a * .85, { ls: .02, max: tall ? w * .62 : w * .7 }); break;
        case 'line': words(x, o.text, cx, cy + 14 * u + fin, tall ? 52 : z, 300, a, { ls: ls * .5, max: tall ? w * .8 : w * .8 }); break;
        case 'point': { const gap = tall ? 235 : 210, px = cx + (o.i - 1.5) * gap * u; words(x, o.text, px, cy + 30 * u, tall ? 96 : z, 300, a); words(x, o.sub, px, cy + 78 * u, tall ? 34 : 24, 500, a * .7); break; }
        case 'top': words(x, o.text, bx, by - (tall ? 128 : 92) * u, tall ? 38 : z, 500, a, { c, al, ls: .1 }); break;
        case 'name': words(x, o.text, bx - (tall ? 0 : 4 * u), by, tall ? 126 : z, 300, a, { al, ls }); break;
        case 'total': { const v = String(Math.round(mix(o.from, o.to, ease(seg(t, ...o.count))))), q = (tall ? 84 : z); words(x, v, tall ? cx - 66 * u : bx, by + (tall ? 118 : 88) * u, q, 300, a, { al }); break; }
        case 'plus': words(x, o.text, tall ? cx + 78 * u : bx + 104 * u, by + (tall ? 114 : 86) * u, tall ? 56 : z, 500, a, { c, al, glow: pale(o.clan) + '66' }); break;
        case 'avg': words(x, o.text, bx, by + (tall ? 190 : 142) * u, tall ? 38 : z, 500, a * .85, { al }); break;
        case 'head': words(x, o.text, cx, h * (tall ? .2 : .14), tall ? 46 : z, 500, a, { ls: .08 }); break;
        case 'rank': { const st = W.stones.find(q => q.c.clan === o.clan); point3.set(st.g.position.x, st.g.position.y + 10.5 + .5, st.z).project(cam); const px = (point3.x * .5 + .5) * w, py = (.5 - point3.y * .5) * h - 40 * u; words(x, String(o.to), px, py, tall ? 72 : z, 300, a); words(x, `${o.place}.º ${o.name}`, px, py + (tall ? 38 : 30) * u, tall ? 27 : 22, 500, a, { c }); break; }
        case 'logo': { const q = (tall ? 330 : 230) * u; x.save(); x.globalAlpha = a; x.globalCompositeOperation = 'screen'; x.drawImage(logo, cx - q / 2, h * (tall ? .86 : .885) - q / 4, q, q / 2); x.restore(); }
      }
    }
  }

  const L = new T.Vector3();
  return { ...P, w, h, draw(x, t) {
    const c = W.camera(t); cam.position.set(...c.p); cam.position.x += Math.sin(t * .7) * .012 + Math.sin(t * 1.9) * .005; cam.position.y += Math.sin(t * .9 + 2) * .01; cam.up.set(0, 1, 0); cam.lookAt(L.set(...c.l)); cam.fov = tall ? 2 * Math.atan(Math.tan(c.fov * Math.PI / 360) * 1.75) * 180 / Math.PI : c.fov; cam.aspect = w / h; cam.updateProjectionMatrix();
    // Descentrado de lente: deja sitio al texto sin torcer la imagen
    if (c.side != null) { if (tall) cam.projectionMatrix.elements[9] = -.3 * Math.abs(c.side); else cam.projectionMatrix.elements[8] = .42 * c.side; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); } cam.updateMatrixWorld();
    W.update(t, cam); R.setRenderTarget(main); R.render(W.scene, cam); dof.uniforms.focus.value = c.focus; dof.uniforms.amp.value = c.blur * 1.1; pass(dof, lens);
    mips.forEach((m, i) => { const f = i ? mips[i - 1] : lens; down.uniforms.s.value = f.texture; down.uniforms.px.value.set(1 / f.width, 1 / f.height); down.uniforms.first.value = i ? 0 : 1; pass(down, m); });
    let last = mips.at(-1); for (let i = mips.length - 2; i >= 0; i--) { up.uniforms.s.value = last.texture; up.uniforms.b.value = mips[i].texture; up.uniforms.px.value.set(1 / last.width, 1 / last.height); pass(up, ups[i]); last = ups[i]; }
    lab.uniforms.time.value = t; lab.uniforms.fade.value = ease(seg(t, 0, 2.2)) * (1 - ease(seg(t, P.duration - 1.6, P.duration - .3))); pass(lab, null);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.drawImage(gl, 0, 0, w, h); titles(x, t);
  }, dispose() { R.dispose(); R.forceContextLoss(); } };
}
