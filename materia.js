// Materiales «finos» para caminar por dentro: la luz viene horneada de Blender y aquí se le agregan los REFLEJOS, que son
// los que hacen que un piso pulido, un cromo o un vidrio parezcan de verdad.
//   · cada ambiente tiene su «sonda»: una foto en 360° tomada desde su centro, que se refleja en muebles, metales y vidrios;
//   · el piso refleja además la escena exacta (un espejo dibujado aparte), con las ondas leves del terrazo pulido;
//   · por las ventanas se ve el paisaje que dibuja blender/afuera.py.
// Lo usan las plantas con `fino: true` en VERSIONES (app.js). Las demás siguen con sus materiales de siempre.
import * as THREE from "three";

const LADO_SONDA = 256, TRAMO = 7;                       // los pasillos largos llevan una sonda cada 7 m

const COMUN = `
varying vec3 vMundo;
uniform vec3 uTinte, uCajaMin, uCajaMax, uCentro;
uniform float uCaja, uLuzRef, uKLuz;
vec3 aLaCaja(vec3 d) {                                    // corrige la foto 360° según las paredes del ambiente
  if (uCaja < 0.5 || any(lessThan(vMundo, uCajaMin - 0.35)) || any(greaterThan(vMundo, uCajaMax + 0.35))) return d;
  vec3 s = d + vec3(1e-5);
  vec3 a = (uCajaMax - vMundo) / s, b = (uCajaMin - vMundo) / s, m = max(a, b);
  return vMundo + d * max(0.05, min(min(m.x, m.y), m.z)) - uCentro;
}
vec3 reflejoSonda(vec3 v, vec3 n, float rug) {
  vec3 r = normalize(mix(reflect(-v, n), n, rug * rug * rug * rug));
  r = (vec4(r, 0.0) * viewMatrix).xyz;
  return textureLod(envMap, envMapRotation * aLaCaja(r), roughnessToMip(rug)).rgb * envMapIntensity;
}`;

const PISO = `
uniform sampler2D tEspejo;
uniform mat4 uMatEspejo;
uniform float uEspejo;
float azar(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y);
}
vec3 reflejoPiso(float rug) {
  vec4 p = uMatEspejo * vec4(vMundo, 1.0);
  vec2 uv = p.xy / p.w, q = vMundo.xz;
  vec2 onda = vec2(ruido(q * 3.1) - 0.5, ruido(q * 3.1 + 19.7) - 0.5) + 0.35 * vec2(ruido(q * 11.0) - 0.5, ruido(q * 11.0 + 7.3) - 0.5);
  uv += onda * vec2(0.006, 0.012);
  float mip = 0.8 + rug * 9.0;
  vec2 t = exp2(mip) / vec2(textureSize(tEspejo, 0));
  vec3 c = textureLod(tEspejo, uv, mip).rgb * 0.36;
  c += (textureLod(tEspejo, uv + vec2(t.x, 0.0), mip).rgb + textureLod(tEspejo, uv - vec2(t.x, 0.0), mip).rgb) * 0.14;
  c += (textureLod(tEspejo, uv + vec2(0.0, t.y * 1.6), mip).rgb + textureLod(tEspejo, uv - vec2(0.0, t.y * 1.6), mip).rgb) * 0.18;
  return min(c, vec3(6.0));
}`;

const LUZ_FINA = (piso) => `
vec3 luzH;
#ifdef LUZ_VERTICE
  luzH = vColor.rgb * vColor.rgb * uKLuz;
#elif defined(USE_LIGHTMAP)
  luzH = texture2D(lightMap, vLightMapUv).rgb * lightMapIntensity * RECIPROCAL_PI;
#else
  luzH = vec3(uLuzRef);
#endif
luzH *= uTinte;
irradiance += luzH * PI;
float tapado = mix(0.18, 1.0, clamp(dot(luzH, vec3(0.3333)) / uLuzRef, 0.0, 1.0));      // en los rincones oscuros se refleja menos
vec3 reflejado = reflejoSonda(geometryViewDir, geometryNormal, material.roughness);
${piso ? "if (uEspejo > 0.5) reflejado = reflejoPiso(material.roughness); else reflejado *= tapado;" : "reflejado *= tapado;"}
radiance += reflejado;`;

export class Materia {
  constructor(render, escena, espejo, base) {
    Object.assign(this, { render, escena, espejo, base, sondas: new Map(), hechos: [], clave: "", sonda: base });
    this.u = { uTinte: { value: new THREE.Vector3(1, 1, 1) }, uCajaMin: { value: new THREE.Vector3() }, uCajaMax: { value: new THREE.Vector3() },
      uCentro: { value: new THREE.Vector3() }, uCaja: { value: 0 }, uLuzRef: { value: 0.6 }, uKLuz: { value: 1 },
      tEspejo: { value: null }, uMatEspejo: { value: new THREE.Matrix4() }, uEspejo: { value: 0 } };
    this.pmrem = new THREE.PMREMGenerator(render);
    this.cubo = new THREE.WebGLCubeRenderTarget(LADO_SONDA, { type: THREE.HalfFloatType });
    this.camaraCubo = new THREE.CubeCamera(0.08, 900, this.cubo);
    if (espejo) {
      const t = espejo.getRenderTarget().texture;
      t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    }
  }

  // un material: `tipo` = "textura" (luz en imagen: muros, pisos, cielo raso) "vertice" (muebles, puertas, detalles) o "metal" (solo refleja)
  crear(spec, tipo, { map = null, lightMap = null, lightMapIntensity = 1, piso = false }) {
    const metal = spec.metal || 0;
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.color), map, metalness: metal > 0.5 ? 1 : metal,
      roughness: Math.max(0.05, piso ? Math.min(spec.rug, 0.3) * 0.55 : spec.rug), envMap: this.sonda, envMapIntensity: 1 });
    if (tipo === "vertice") { m.vertexColors = true; m.defines.LUZ_VERTICE = ""; } else if (tipo === "textura") { m.lightMap = lightMap; m.lightMapIntensity = lightMapIntensity; }
    const conEspejo = piso && !!this.espejo;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMundo;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "")
        .replace("#include <lights_physical_pars_fragment>", "#include <lights_physical_pars_fragment>\n" + COMUN + (conEspejo ? PISO : ""))
        .replace("#include <lights_fragment_maps>", LUZ_FINA(conEspejo));
    };
    m.customProgramCacheKey = () => `fino-${tipo}-${conEspejo}`;
    this.hechos.push(m);
    return m;
  }

  // vidrio: casi no tapa lo de atrás, y refleja más cuanto más de lado se lo mira
  vidrio(spec) {
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.color), roughness: spec.rug, transparent: true, opacity: spec.alfa < 0.4 ? 0.04 : spec.alfa,
      depthWrite: false, side: THREE.DoubleSide, envMap: this.sonda });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMundo;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <lights_physical_pars_fragment>", "#include <lights_physical_pars_fragment>\n" + COMUN)
        .replace("#include <opaque_fragment>", `
          vec3 vv = normalize(vViewPosition);
          float ff = 0.05 + 0.95 * pow(1.0 - clamp(abs(dot(vv, normal)), 0.0, 1.0), 5.0);
          float aa = clamp(opacity + ff, 0.0, 1.0);
          vec3 rr = reflejoSonda(vv, normal, roughness);
          gl_FragColor = vec4((diffuse * uLuzRef * opacity + rr * ff) / aa, aa);`);
    };
    m.customProgramCacheKey = () => "fino-vidrio";
    this.hechos.push(m);
    return m;
  }

  ponerSonda(tex) {
    if (tex === this.sonda) return;
    this.sonda = tex;
    for (const m of this.hechos) m.envMap = tex;
  }

  // la cámara está en el ambiente `a` (o afuera, si es null): usa su foto 360°; la toma la primera vez que se entra
  ubicar(a, x, y, alto, ver) {
    if (!a) {
      this.clave = ""; this.u.uCaja.value = 0; this.ponerSonda(this.base);
      return;
    }
    const r = a.rects.find((q) => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3]) || a.rects[0];
    const ancho = r[2] - r[0], fondo = r[3] - r[1], aLoLargo = ancho >= fondo, largo = Math.max(ancho, fondo);
    const n = Math.max(1, Math.round(largo / TRAMO)), p = aLoLargo ? x - r[0] : y - r[1];
    const i = Math.min(n - 1, Math.max(0, Math.floor(p / largo * n)));
    const clave = `${r.join()}|${i}`;
    if (clave === this.clave) return;
    this.clave = clave;
    const cx = aLoLargo ? r[0] + (i + 0.5) * largo / n : (r[0] + r[2]) / 2, cy = aLoLargo ? (r[1] + r[3]) / 2 : r[1] + (i + 0.5) * largo / n;
    let s = this.sondas.get(clave);
    if (!s) {
      s = { centro: new THREE.Vector3(cx, 1.45, cy), rt: null };
      this.sondas.set(clave, s);
      s.rt = this.fotografiar(s.centro, ver);
    }
    this.u.uCentro.value.copy(s.centro);
    this.u.uCajaMin.value.set(r[0], 0, r[1]); this.u.uCajaMax.value.set(r[2], alto, r[3]);
    this.u.uCaja.value = 1;
    this.ponerSonda(s.rt.texture);
  }

  fotografiar(centro, ver) {
    const { u, render, escena } = this, antes = [u.uCaja.value, u.uEspejo.value];
    u.uCaja.value = 0; u.uEspejo.value = 0; this.ponerSonda(this.base);
    const devolver = ver();
    this.camaraCubo.position.copy(centro);
    this.camaraCubo.update(render, escena);
    devolver();
    const rt = this.pmrem.fromCubemap(this.cubo.texture);
    [u.uCaja.value, u.uEspejo.value] = antes;
    return rt;
  }

  // dibuja el reflejo del piso (la escena vista desde abajo) antes del cuadro; `pisos` se oculta mientras tanto
  reflejar(camara, pisos, w, h, activo) {
    if (!this.espejo || !activo) { this.u.uEspejo.value = 0; return; }
    const e = this.espejo, rt = e.getRenderTarget();
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    const antes = e.visible, tono = this.render.toneMapping;
    this.u.uEspejo.value = 0; this.u.tEspejo.value = null;
    camara.updateMatrixWorld(); e.updateMatrixWorld();
    pisos.visible = false;
    e.onBeforeRender(this.render, this.escena, camara);
    pisos.visible = true;
    e.visible = antes; this.render.toneMapping = tono;
    // la matriz del Reflector parte de su propio plano: se le quita para usarla con posiciones del mundo
    this.u.uMatEspejo.value.copy(e.material.uniforms.textureMatrix.value).multiply(_inv.copy(e.matrixWorld).invert());
    this.u.tEspejo.value = rt.texture; this.u.uEspejo.value = 1;
  }

  soltar() {
    for (const s of this.sondas.values()) if (s.rt) s.rt.dispose();
    this.sondas.clear(); this.cubo.dispose(); this.pmrem.dispose();
  }
}
const _inv = new THREE.Matrix4();

// el paisaje de las ventanas: una esfera que acompaña a la cámara
export function paisaje(textura, fuerza) {
  textura.colorSpace = THREE.SRGBColorSpace; textura.generateMipmaps = false; textura.minFilter = THREE.LinearFilter;
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: textura }, f: { value: fuerza } },
    vertexShader: "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vD; uniform sampler2D t; uniform float f;
      void main() { vec3 d = normalize(vD);
        gl_FragColor = vec4(textureLod(t, vec2(atan(d.z, d.x) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5), 0.0).rgb * f, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), m);
  o.renderOrder = -5; o.frustumCulled = false;
  return o;
}
