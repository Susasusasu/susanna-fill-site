// Hero: Kampagnenbilder tauchen hinter "Art Direction" auf.
// Mit Maus folgen sie dem Zeiger; sonst (Touch, oder solange die Maus nicht im Hero ist)
// erscheinen sie von selbst nacheinander. Bei reduzierter Bewegung: ein ruhendes Bild.
(() => {
  const hero = document.querySelector(".hero[data-trail]");
  if (!hero) return;
  const srcs = JSON.parse(hero.dataset.trail);
  const MAX = 2; // höchstens zwei Bilder gleichzeitig, damit die Form dahinter sichtbar bleibt
  const full = () => hero.querySelectorAll(".trail-img").length >= MAX;
  let idx = 0;

  const spawn = (x, y, cls = "") => {
    const img = document.createElement("img");
    img.className = `trail-img ${cls}`.trim();
    const t = srcs[idx++ % srcs.length];
    img.src = typeof t === "string" ? t : t.s;
    if (t.p) img.style.objectPosition = `center ${t.p}`;
    img.alt = "";
    img.style.left = `${x}px`;
    img.style.top = `${y}px`;
    hero.appendChild(img);
    if (!cls.includes("static")) img.addEventListener("animationend", () => img.remove());
    return img;
  };

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    spawn(hero.clientWidth / 2, hero.clientHeight / 2, "static");
    return;
  }

  srcs.forEach((s) => { const i = new Image(); i.src = typeof s === "string" ? s : s.s; }); // vorladen

  // Automatischer Ablauf: zwei Bilder nacheinander, dann gehört der Raum kurz der Form
  let timer = null;
  let step = 0;
  const autoStep = () => {
    timer = setTimeout(autoStep, step++ % 2 ? 4400 : 1300);
    if (full()) return;
    const w = hero.clientWidth, h = hero.clientHeight;
    const x = w * (0.2 + Math.random() * 0.6);
    const y = h * (0.22 + Math.random() * 0.56);
    spawn(x, y, "slow");
  };
  const startAuto = () => { if (!timer) { step = 0; autoStep(); } };
  const stopAuto = () => { clearTimeout(timer); timer = null; };

  // Nur rechnen, wenn der Hero sichtbar ist
  let visible = true, mouseInside = false;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    visible && !mouseInside ? startAuto() : stopAuto();
  }).observe(hero);

  // Maus-Spur
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    let lastX = -999, lastY = -999;
    const GAP = 240;
    hero.addEventListener("pointerenter", () => { mouseInside = true; stopAuto(); });
    hero.addEventListener("pointerleave", () => { mouseInside = false; if (visible) startAuto(); });
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (Math.hypot(x - lastX, y - lastY) < GAP || full()) return;
      lastX = x; lastY = y;
      spawn(x, y);
    });
  }
})();


// Hero-Hintergrund: die Druckform aus dem interaktiven PDF. Sie rollt von der Ferse zum Zeh
// (mit der Maus oder von selbst) und schwebt dabei langsam durch den Raum, hinter den Bildern.
(() => {
  const hero = document.querySelector(".hero[data-trail]");
  if (!hero) return;
  const c = document.createElement("canvas");
  const g = c.getContext("webgl", { antialias: false });
  if (!g || !g.getExtension("OES_standard_derivatives")) return;
  c.className = "float";
  c.setAttribute("aria-hidden", "true");
  hero.prepend(c);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const V = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  const F = `#extension GL_OES_standard_derivatives:enable
precision highp float;uniform vec2 r;uniform float w[5],d,R,S;uniform vec2 o;
float b(vec2 p,vec2 c,vec2 s){p=(p-c)/s;return exp(-dot(p,p)*.5);}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
vec3 ramp(float q){vec3 c=mix(vec3(.94,.91,.94),vec3(.886,.784,.886),smoothstep(0.,.16,q));c=mix(c,vec3(.588,.47,.784),smoothstep(.16,.34,q));c=mix(c,vec3(.227,.29,.745),smoothstep(.34,.52,q));c=mix(c,vec3(.086,.086,.235),smoothstep(.52,.72,q));return mix(c,vec3(.04,.04,.05),smoothstep(.72,1.,q));}
void main(){vec2 f=gl_FragCoord.xy;float L=S*(r.x<r.y?min(r.x*1.25,r.y*.62):min(r.x*.72,r.y*1.25));vec2 p=(f-r*(vec2(.5,.5)+o))/L;float A=R+(r.x<r.y?.95:.314),ca=cos(A),sa=sin(A);p=vec2(ca*p.x+sa*p.y,-sa*p.x+ca*p.y);
float X=-p.y,Y=p.x+.52;vec2 P=vec2(X,Y);
float s=w[0]*b(P,vec2(0.,.12),vec2(.056,.08))+w[1]*b(P,vec2(.065,.38),vec2(.04,.112))+w[2]*b(P,vec2(.085,.66),vec2(.046,.068))+w[3]*b(P,vec2(-.065,.73),vec2(.056,.072))+w[4]*b(P,vec2(-.075,.905),vec2(.04,.044));
float q=(1.-exp(-1.9*s))/.86;vec3 col=ramp(q);
col=mix(col,vec3(.376,.73,.91),.75*clamp((X+.02)/.17,0.,1.)*exp(-pow((q-.26)/.2,2.)));col=mix(col,vec3(1.,.54,.36),.65*clamp(-X/.13,0.,1.)*exp(-pow((q-.24)/.17,2.))*clamp((Y-.3)/.4,0.,1.));
float al=smoothstep(.015,.345,q);vec3 bg=vec3(.851,.867,.875);
float px=1./L;bg=mix(vec3(.047,.05,.063),bg,smoothstep(px*.3*d,px*.9*d,abs(X)));
col=mix(bg,col,al);float u=(q-.2)/.06,e=abs(fract(u+.5)-.5)/max(fwidth(u),1e-4);float ln=(1.-smoothstep(.35*d,.85*d,e))*step(.17,q)*smoothstep(.17,.3,q);
col=mix(col,q<.42?vec3(.04,.04,.06):vec3(1.),ln*(q<.42?.55:.5));
float z=1.;vec2 a0=vec2(.005,.07),a1;for(int i=1;i<=24;i++){float t=float(i)/24.;a1=vec2(.005+.16*t-.04*t*t-.21*t*t*t*t,.07+.85*t);z=min(z,seg(P,a0,a1));a0=a1;}col=mix(vec3(1.),col,smoothstep(px*.8*d,px*1.5*d,z));
col+=(fract(sin(dot(f,vec2(12.9898,78.233)))*43758.5453)-.5)*.03*al;gl_FragColor=vec4(col,1.);}`;
  const shader = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s; };
  const pr = g.createProgram();
  g.attachShader(pr, shader(g.VERTEX_SHADER, V));
  g.attachShader(pr, shader(g.FRAGMENT_SHADER, F));
  g.linkProgram(pr);
  if (!g.getProgramParameter(pr, g.LINK_STATUS)) { c.remove(); return; }
  g.useProgram(pr);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  const loc = g.getAttribLocation(pr, "a");
  g.enableVertexAttribArray(loc);
  g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
  const u = (n) => g.getUniformLocation(pr, n);
  const ur = u("r"), uw = u("w"), ud = u("d"), uR = u("R"), uS = u("S"), uo = u("o");
  const Y = [.12, .38, .66, .73, .905], M = [1, .5, .85, 1, .85];
  let m = .5, k = 0, kt = 0, seen = true, raf = 0;

  const draw = (now) => {
    raf = 0;
    const D = Math.min(devicePixelRatio || 1, 2), W = c.clientWidth * D | 0, H = c.clientHeight * D | 0;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; g.viewport(0, 0, W, H); }
    const s = calm ? 0 : now / 1000;
    // Druck: wie im PDF
    k += (kt - k) * .05;
    const x = calm ? .5 : (.5 - .5 * Math.cos(s / 2.6)) * (1 - k) + m * k, amt = calm ? 0 : .62;
    g.uniform1fv(uw, Y.map((y, i) => M[i] * (1 - amt + amt * 1.25 * Math.exp(-((y - x) ** 2) / .09))));
    // Schweben: Ort, Drehung und Tiefe in verschieden langen Wellen, wiederholt sich kaum
    g.uniform2f(uo, .2 * Math.sin(s * .17), .13 * Math.sin(s * .23));
    g.uniform1f(uR, .55 * Math.sin(s * .11));
    g.uniform1f(uS, .86 + .14 * Math.cos(s * .19));
    g.uniform2f(ur, W, H);
    g.uniform1f(ud, D);
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (seen && !calm) raf = requestAnimationFrame(draw);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
  hero.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { kt = 1; m += (e.clientX / innerWidth - m) * .12; } });
  hero.addEventListener("pointerleave", () => { kt = 0; });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) kick(); }).observe(hero);
  addEventListener("resize", kick);
})();
