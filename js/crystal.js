// Cristal en tiempo real para la intro (WebGL 2, sin librerías). Dos objetos con la misma luz:
// la estrella, hecha de fragmentos que encajan de verdad, y el emblema del clan, esculpido a partir de su logo.
// Medidas de la estrella oficial: [ángulo de la punta, largo, ángulo del valle siguiente, fondo]
const STAR = [[45, .99, 73, .41], [98, .93, 124, .47], [139, .98, 162, .48], [177, .84, 204, .46], [221, .71, 245, .45], [271, .84, 284, .47], [311, .95, 325, .46], [352, 1, 377.5, .41]];
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

/** Fragmentos de la estrella: cada media punta es un tetraedro que se parte por su arista más larga. */
export function shards(cuts = 3) {
  let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, at = (deg, r, z = 0) => [Math.cos(deg * Math.PI / 180) * r, -Math.sin(deg * Math.PI / 180) * r, z];
  const A = [0, 0, .3], B = [0, 0, -.3], out = [];
  const cut = (t, n) => {
    if (!n) return out.push(t); let best = [0, 1], far = 0;
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const l = Math.hypot(...sub(t[i], t[j])); if (l > far) { far = l; best = [i, j]; } }
    const [i, j] = best, m = lerp(t[i], t[j], .36 + rnd() * .28), a = [...t], b = [...t]; a[j] = m; b[i] = m; cut(a, n - 1); cut(b, n - 1);
  };
  STAR.forEach(([deg, len], i) => { const p = STAR[(i + 7) % 8], T = at(deg, len); for (const V of [at(p[2], p[3] * .72), at(STAR[i][2], STAR[i][3] * .72)]) cut([A, B, T, V], cuts); });
  const v = [];
  for (const t of out) {
    const c = [0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k] + t[3][k]) / 4), seed = [rnd(), rnd(), rnd(), rnd()];
    for (const f of [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]]) {
      let p = f.map(i => t[i]), n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0]))); if (dot(n, sub(p[0], c)) < 0) { n = n.map(x => -x); p = [p[0], p[2], p[1]]; }
      p.forEach((q, i) => v.push(...q, ...n, +(i === 0), +(i === 1), +(i === 2), ...c, ...seed));
    }
  }
  return new Float32Array(v);
}

/** Distancia al borde del logo (negativa dentro), suavizada. Con ella se esculpe el emblema. */
export function field(inside, n) {
  const pass = f => { // transformada exacta de Felzenszwalb, primero por columnas y luego por filas
    const g = new Float64Array(n), z = new Float64Array(n + 1), v = new Int32Array(n), one = (o, st) => {
      let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 0; q < n; q++) g[q] = f[o + q * st];
      for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
      k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; f[o + q * st] = (q - v[k]) ** 2 + g[v[k]]; }
    };
    for (let x = 0; x < n; x++) one(x, n); for (let y = 0; y < n; y++) one(y * n, 1); return f;
  };
  const out = pass(Float64Array.from(inside, v => v ? 0 : 1e9)), inn = pass(Float64Array.from(inside, v => v ? 1e9 : 0)); return blur(Float32Array.from(out, (v, i) => (Math.sqrt(v) - Math.sqrt(inn[i])) / n * 2), n, 2);
}
export function blur(a, n, r) { for (let k = 0; k < 2; k++) for (const st of [1, n]) { const b = a.slice(); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, c = 0; for (let d = -r; d <= r; d++) { const u = (st === 1 ? x : y) + d; if (u >= 0 && u < n) { s += b[y * n + x + d * st]; c++; } } a[y * n + x] = s / c; } } return a; }
function sculpt(img, N = 256) {
  const cv = document.createElement('canvas'), w = img.naturalWidth, h = img.naturalHeight; cv.width = w; cv.height = h; let g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = N * .8 / Math.max(x1 - x0, y1 - y0), big = document.createElement('canvas'); big.width = big.height = N; g = big.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.setTransform(k, 0, 0, k, N / 2 - (x0 + x1) / 2 * k, N / 2 - (y0 + y1) / 2 * k); g.drawImage(img, 0, 0);
  const e = g.getImageData(0, 0, N, N).data, dist = field(Uint8Array.from({ length: N * N }, (_, i) => e[i * 4 + 3] > 128), N);
  // Lo más oscuro del logo (la luna de Vega, el anillo de Arturo) se graba en la pieza
  const carve = blur(Float32Array.from({ length: N * N }, (_, i) => dist[i] < -.045 && Math.max(e[i * 4], e[i * 4 + 1], e[i * 4 + 2]) < 185 ? 1 : 0), N, 1), px = new Float32Array(N * N * 4); for (let i = 0; i < N * N; i++) { px[i * 4] = dist[i]; px[i * 4 + 1] = carve[i]; } return { N, px };
}

const LIGHT = `
const vec3 C1=vec3(.10,1.,.55),C2=vec3(1.,.85,.16),C3=vec3(.16,.36,1.),C4=vec3(1.,.36,.72);
uniform vec3 uTint; uniform float uClan;
float box(vec3 d,vec3 l,float a,float b){return smoothstep(a,b,dot(d,normalize(l)));}
vec3 env(vec3 d){
  vec3 c=mix(vec3(.012,.008,.03),vec3(.11,.075,.2),smoothstep(-.7,1.,d.y));
  c+=vec3(1.,.95,.9)*2.6*box(d,vec3(-.5,.75,.55),.90,.955);
  c+=vec3(.85,.9,1.)*1.3*smoothstep(.11,.03,abs(d.x-.62+d.y*.25))*smoothstep(-.7,.1,d.y)*step(-.2,d.z);
  vec3 q=C1*box(d,vec3(-.9,.1,-.35),.35,1.)+C2*box(d,vec3(.5,.8,-.4),.45,1.)+C3*box(d,vec3(.95,-.15,-.2),.3,1.)*1.5+C4*box(d,vec3(-.1,-.95,.1),.3,1.);
  return c+mix(q*.85,uTint*(dot(q,vec3(.4))*1.2+.05),uClan);
}
vec3 tone(vec3 c){c=max(c,0.);c=c*(1.+c*.1)/(1.+c*.55);c=pow(c,vec3(.4545));return c*c*(1.75-.75*c);}`;
const VS = `#version 300 es
precision highp float; layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 b; layout(location=3) in vec3 c; layout(location=4) in vec4 s;
uniform float uJoin,uBreak,uYaw,uPitch,uRoll,uT,uZoom; out vec3 vP,vN,vB; out float vApart;
mat3 rot(vec3 a,float g){float k=cos(g),q=sin(g);return mat3(k+a.x*a.x*(1.-k),a.x*a.y*(1.-k)+a.z*q,a.x*a.z*(1.-k)-a.y*q,a.x*a.y*(1.-k)-a.z*q,k+a.y*a.y*(1.-k),a.y*a.z*(1.-k)+a.x*q,a.x*a.z*(1.-k)+a.y*q,a.y*a.z*(1.-k)-a.x*q,k+a.z*a.z*(1.-k));}
void main(){
  float far=length(c.xy), k=clamp((uJoin*1.55-far*.38-s.x*.17)/1.,0.,1.); k=1.-pow(1.-k,3.4); float apart=1.-k, br=clamp(uBreak*1.5-s.y*.3,0.,1.2);
  vec3 ax=normalize(s.xyz-.5+.001), dir=normalize(vec3(c.xy*1.4+(s.yz-.5)*1.1,(s.w-.5)*1.7));
  float scale=mix(1.,smoothstep(0.,.12,uJoin),step(uJoin,.12))*(1.-smoothstep(.25,1.,br));
  mat3 R=rot(ax,apart*(3.+5.*s.w)+br*(1.5+3.*s.x)); vec3 q=R*((p-c)*scale)+c, m=R*n;
  q+=dir*(apart*(.55+s.y*1.05)+br*br*(.5+s.z)); 
  mat3 S=rot(vec3(0,0,1),apart*apart*(1.5+s.z)); q=S*q; m=S*m; // giro de galaxia al caer hacia el centro
  mat3 V=rot(vec3(1,0,0),uPitch)*rot(vec3(0,1,0),uYaw)*rot(vec3(0,0,1),uRoll); q=V*q; m=V*m;
  vP=q; vN=m; vB=b; vApart=apart+br; float w=4.2-q.z; gl_Position=vec4(q.xy*3.35/uZoom,0.,w); gl_Position.z=(-q.z/3.)*w;
}`;
const FS = `#version 300 es
precision highp float; in vec3 vP,vN,vB; in float vApart; uniform float uGlow,uAlpha,uT; out vec4 o; ${LIGHT}
void main(){
  vec3 I=normalize(vP-vec3(0,0,4.2)),N=normalize(vN); if(dot(N,I)>0.)N=-N; float f=.05+.95*pow(1.-max(dot(-I,N),0.),4.5);
  // La luz se abre en colores al atravesar el cristal
  vec3 r1=refract(I,N,.70),r2=refract(I,N,.665),r3=refract(I,N,.63); vec3 j=normalize(vP*vec3(1.6,1.6,2.4)+vec3(.001));
  vec3 t=vec3(env(normalize(reflect(r1,-j)))[0],env(normalize(reflect(r2,-j)))[1],env(normalize(reflect(r3,-j)))[2]);
  float d=length(vP.xy); vec3 warm=mix(vec3(1.,.42,.30),vec3(.62,.22,1.),smoothstep(.12,.95,d));
  vec3 c=t*t*1.15+t*.22+env(reflect(I,N))*(f*1.6+.16)+warm*uGlow*(exp(-d*4.2)*2.1+.05)*(.35+.65*N.z*N.z);
  vec3 e=vB/fwidth(vB); float l=1.-smoothstep(.4,1.5,min(e.x,min(e.y,e.z))); c+=(vec3(.9,.85,1.)*.55+warm*.6)*l*(.16+min(vApart,1.)*.6);
  o=vec4(tone(c),1.)*uAlpha;
}`;
const QUAD = `#version 300 es
in vec2 p; out vec2 v; void main(){v=p;gl_Position=vec4(p,0,1);}`;
const EMBLEM = `#version 300 es
precision highp float; in vec2 v; uniform highp sampler2D uMap; uniform float uYaw,uPitch,uRoll,uSize,uAlpha,uPx,uT,uHot,uZoom; out vec4 o; ${LIGHT}
vec2 tex(vec2 p){return texture(uMap,vec2(p.x,-p.y)*.5+.5).xy;}
float map(vec3 p){vec2 m=tex(clamp(p.xy,-.99,.99)); float q=max(abs(p.x),abs(p.y))-.99; float i=clamp(-m.x,0.,.07), w=clamp(-m.x-.07,0.,.24), h=.035+sqrt(i*(.14-i))*1.15+w*.62-m.y*.05; return max(max(m.x,q),(abs(p.z)-h)*.62);}
void main(){
  vec3 ro=vec3(0,0,4.2)*M+0., rd; M=mat3(1.);
  float a=uYaw,b=uPitch,g=uRoll; mat3 Y=mat3(cos(a),0,-sin(a),0,1,0,sin(a),0,cos(a)),X=mat3(1,0,0,0,cos(b),sin(b),0,-sin(b),cos(b)),Z=mat3(cos(g),sin(g),0,-sin(g),cos(g),0,0,0,1); M=X*Y*Z;
  vec3 E=vec3(0,0,4.2),D=normalize(vec3(v*uZoom/3.35,-1.)); ro=(E*M)/uSize; rd=D*M;
  float bb=dot(ro,rd),cc=dot(ro,ro)-1.35,disc=bb*bb-cc; if(disc<0.){o=vec4(0);return;} disc=sqrt(disc); float t=-bb-disc,end=-bb+disc,near=1e3,d=1.; vec3 p;
  for(int i=0;i<72;i++){p=ro+rd*t;d=map(p);near=min(near,d/t);if(d<.0012||t>end)break;t+=d*.9;}
  float px=uPx/uSize/4.2, cover=1.-smoothstep(0.,px*1.3,near-.0004); if(cover<=0.){o=vec4(0);return;}
  vec2 e=vec2(.0075,0); vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));
  vec3 N=M*n; float f=.04+.96*pow(1.-max(dot(-D,N),0.),4.); vec2 m=tex(p.xy); float deep=clamp(-m.x/.3,0.,1.);
  vec3 r=refract(D,N,.68),in1=env(normalize(reflect(r,normalize(vec3(-N.xy*.8,1.))))); 
  float k=max(dot(N,normalize(vec3(-.55,.65,.5))),0.); vec3 c=uTint*(.05+.62*k*k+.55*deep*deep+.3*pow(1.-abs(N.z),2.))+in1*uTint*1.1+env(reflect(D,N))*(f*1.4+.17);
  c*=1.-.62*m.y; c+=uTint*uHot*(1.2+deep)+vec3(uHot*.7);
  // Un reflejo recorre la pieza cuando se detiene
  float s=p.x*.8+p.y*.6-(uT*1.15-1.6); c+=vec3(1.,.97,.95)*exp(-s*s*70.)*.42*(.4+.6*N.z);
  o=vec4(tone(c),1.)*cover*uAlpha;
}`.replace('vec3 ro=vec3(0,0,4.2)*M+0., rd; M=mat3(1.);', 'vec3 ro,rd; mat3 M;');

/** Prepara el lienzo 3D. Devuelve null si el navegador no puede, y la intro usa las imágenes de la portada. */
export function crystal(tint, logo) {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!gl) return null;
  const make = (v, f) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const vao = (data, sizes, prog) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); const st = sizes.reduce((x, y) => x + y) * 4; let o = 0; sizes.forEach((n, i) => { const l = prog ? gl.getAttribLocation(prog, 'p') : i; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, st, o); o += n * 4; }); return a; };
  const star = make(VS, FS), mesh = shards(), SIZES = [3, 3, 3, 3, 4], va = vao(mesh, SIZES), count = mesh.length / 16; let em, quad;
  if (logo) { em = make(QUAD, EMBLEM); quad = vao(new Float32Array([-1, -1, 3, -1, -1, 3]), [2], em.p); const { N, px } = sculpt(logo); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, N, 0, gl.RGBA, gl.FLOAT, px); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
  const lin = tint.map(v => (v / 255) ** 2.2), lum = lin[0] * .3 + lin[1] * .6 + lin[2] * .1, T = lin.map(v => v * Math.min(1.7, Math.max(1, .5 / lum))), put = (g, o) => { gl.useProgram(g.p); for (const k in o) if (g.u[k]) Array.isArray(o[k]) ? gl.uniform3fv(g.u[k], o[k]) : gl.uniform1f(g.u[k], o[k]); };
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return { canvas: cv, draw(size, uZoom, a, b) {
    size = Math.max(64, Math.round(size)); if (cv.width !== size) cv.width = cv.height = size; gl.viewport(0, 0, size, size); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (a && a.uBreak < 1.15) { gl.enable(gl.DEPTH_TEST); put(star, { ...a, uZoom, uTint: T, uClan: 0, uAlpha: 1 }); gl.bindVertexArray(va); gl.drawArrays(gl.TRIANGLES, 0, count); }
    if (b && em) { gl.disable(gl.DEPTH_TEST); put(em, { ...b, uZoom, uTint: T, uClan: .8, uPx: 2 * uZoom / size / 3.35 * 4.2 }); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    return cv;
  }, end() { gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
