// Circulación de personas: una ficha de color por persona, que se mueve por la planta según la hora del día, y sus
// recorridos dibujados en el piso. Los datos (modelo_d/circulacion.json) los calcula herramientas/circulacion.py:
// para cada día, cada persona trae sus tramos «sale a tal hora, llega a tal hora, por tal ruta».
import * as THREE from "three";

const SENTADO = 0.72;                                  // una persona sentada se dibuja más baja
const LUZ = new THREE.Vector3(0.35, 0.85, 0.4).normalize();

// Cuerpo y cabeza en una sola geometría. La escena no tiene luces (la luz va horneada), así que el volumen se pinta
// en los vértices: más claro arriba y del lado de la «luz». El color del grupo lo pone cada copia.
function figura() {
  const partes = [new THREE.CapsuleGeometry(0.2, 0.74, 4, 12).translate(0, 0.59, 0), new THREE.SphereGeometry(0.16, 14, 10).translate(0, 1.42, 0)]
    .map((g) => g.toNonIndexed());
  const n = partes.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let k = 0;
  for (const g of partes) {
    const p = g.attributes.position, nor = g.attributes.normal;
    for (let i = 0; i < p.count; i++, k++) {
      pos.set([p.getX(i), p.getY(i), p.getZ(i)], k * 3);
      const s = 0.6 + 0.4 * Math.max(0, nor.getX(i) * LUZ.x + nor.getY(i) * LUZ.y + nor.getZ(i) * LUZ.z);
      col.set([s, s, s], k * 3);
    }
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}

// Una ruta (x0, y0, x1, y1… en metros) como cinta plana sobre el piso, corrida hacia un lado para que los grupos que
// comparten pasillo se vean uno junto al otro. Agrega sus triángulos a `salida`.
function cinta(pts, corrimiento, ancho, alto, salida) {
  const n = pts.length / 2, izq = [], der = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2;
    let dx = pts[b] - pts[a], dy = pts[b + 1] - pts[a + 1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    const x = pts[i * 2], y = pts[i * 2 + 1];
    izq.push(x - dy * (corrimiento + ancho / 2), y + dx * (corrimiento + ancho / 2));
    der.push(x - dy * (corrimiento - ancho / 2), y + dx * (corrimiento - ancho / 2));
  }
  for (let a = 0; a < (n - 1) * 2; a += 2) {
    const b = a + 2;
    salida.push(izq[a], alto, izq[a + 1], der[a], alto, der[a + 1], izq[b], alto, izq[b + 1],
      der[a], alto, der[a + 1], der[b], alto, der[b + 1], izq[b], alto, izq[b + 1]);
  }
}

export class Circulacion {
  constructor(datos, angosto = false) {
    this.d = datos;
    this.objeto = new THREE.Group();
    this.objeto.name = "circulacion";
    this.rutas = datos.rutas.map((p) => {                 // cada ruta con la distancia acumulada punto a punto
      const ac = [0];
      for (let i = 2; i < p.length; i += 2) ac.push(ac[ac.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
      return { p, ac, largo: ac[ac.length - 1] };
    });
    this.colores = datos.grupos.map((g) => new THREE.Color(g.color));
    const tope = Math.max(...datos.dias.map((d) => d.personas.length));
    this.cuerpos = new THREE.InstancedMesh(figura(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), tope);
    this.discos = new THREE.InstancedMesh(new THREE.CircleGeometry(0.44, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }), tope);
    this.discos.renderOrder = 3;
    for (const m of [this.discos, this.cuerpos]) {
      m.frustumCulled = false;                             // las copias se mueven por toda la planta
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.objeto.add(m);
    }
    this.cintas = new THREE.Group();
    this.cintas.visible = false;
    this.objeto.add(this.cintas);
    this.ancho = angosto ? 2.1 : 1.25;                     // en el teléfono las cintas van más gruesas
    this.ocultos = new Set();
    this.escala = 1;                                       // la página agranda las fichas cuando la maqueta se ve de lejos
    this.cuenta = datos.grupos.map(() => 0);               // cuántos hay de cada grupo en el centro a esa hora
    this.puntos = [];                                      // x, y, grupo de cada persona visible (para el plano azul)
    this._m = new THREE.Matrix4();
    this._l = [0, 0, false];
    this.ponerDia(datos.dias[0].id);
  }

  ponerDia(id) {
    this.dia = this.d.dias.find((x) => x.id === id) || this.d.dias[0];
    this.dia.personas.forEach((p, i) => { this.cuerpos.setColorAt(i, this.colores[p.g]); this.discos.setColorAt(i, this.colores[p.g]); });
    this.cuerpos.instanceColor.needsUpdate = true;
    this.discos.instanceColor.needsUpdate = true;
    this.cuerpos.count = this.discos.count = this.dia.personas.length;
    for (const c of [...this.cintas.children]) { c.geometry.dispose(); c.material.dispose(); this.cintas.remove(c); }
    const G = this.d.grupos.length, porGrupo = this.d.grupos.map(() => []);
    for (const [g, r, veces] of this.dia.recorridos) {
      cinta(this.d.rutas[r], (g - (G - 1) / 2) * 0.075, (0.05 + 0.016 * Math.min(veces, 8)) * this.ancho, 0.05 + g * 0.004, porGrupo[g]);
    }
    porGrupo.forEach((tri, g) => {
      if (!tri.length) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(tri, 3));
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: this.colores[g], transparent: true, opacity: 0.85, depthWrite: false,
        side: THREE.DoubleSide, toneMapped: false }));
      m.userData.g = g;
      m.visible = !this.ocultos.has(g);
      m.renderOrder = 2;
      this.cintas.add(m);
    });
  }

  // punto a la fracción f de un tramo (r negativo: la ruta al revés). Quieto en una punta, dice si ahí se sienta.
  enRuta(r, f, quieto) {
    const alReves = r < 0, i = alReves ? -r - 1 : r, R = this.rutas[i], P = R.p, ac = R.ac;
    const s = (alReves ? 1 - f : f) * R.largo;
    let j = 1;
    while (j < ac.length - 1 && ac[j] < s) j++;
    const u = ac[j] > ac[j - 1] ? (s - ac[j - 1]) / (ac[j] - ac[j - 1]) : 0, a = (j - 1) * 2, b = j * 2, L = this._l;
    L[0] = P[a] + (P[b] - P[a]) * u;
    L[1] = P[a + 1] + (P[b + 1] - P[a + 1]) * u;
    L[2] = quieto && !!this.d.sentado[i][(f >= 1) !== alReves ? 1 : 0];
    return L;
  }

  // dónde está una persona a la hora t (segundos): caminando un tramo, o quieta donde terminó el último
  lugar(p, t) {
    const T = p.t;
    let a = 0, b = T.length / 3 - 1, k = -1;
    while (a <= b) {
      const c = (a + b) >> 1;
      if (T[c * 3] <= t) { k = c; a = c + 1; } else b = c - 1;
    }
    if (k < 0) return this.enRuta(T[2], 0, true);
    const t0 = T[k * 3], t1 = T[k * 3 + 1];
    return t < t1 ? this.enRuta(T[k * 3 + 2], (t - t0) / (t1 - t0), false) : this.enRuta(T[k * 3 + 2], 1, true);
  }

  poner(t) {
    const M = this._m, e = this.escala, puntos = this.puntos;
    this.cuenta.fill(0);
    puntos.length = 0;
    this.dia.personas.forEach((p, i) => {
      const esta = t >= p.d && t <= p.h;
      if (esta) this.cuenta[p.g]++;
      if (!esta || this.ocultos.has(p.g)) {
        M.makeScale(0, 0, 0);
        this.cuerpos.setMatrixAt(i, M); this.discos.setMatrixAt(i, M);
        return;
      }
      const [x, y, sentado] = this.lugar(p, t);
      this.cuerpos.setMatrixAt(i, M.makeScale(e, e * (sentado ? SENTADO : 1), e).setPosition(x, 0, y));
      this.discos.setMatrixAt(i, M.makeScale(e, 1, e).setPosition(x, 0.075, y));
      puntos.push(x, y, p.g);
    });
    this.cuerpos.instanceMatrix.needsUpdate = true;
    this.discos.instanceMatrix.needsUpdate = true;
  }

  ocultar(g, si) {
    if (si) this.ocultos.add(g); else this.ocultos.delete(g);
    for (const c of this.cintas.children) if (c.userData.g === g) c.visible = !si;
  }

  recorridos(si) { this.cintas.visible = !!si; }

  liberar() {
    for (const m of [this.cuerpos, this.discos, ...this.cintas.children]) { m.geometry.dispose(); m.material.dispose(); }
    this.objeto.removeFromParent();
  }
}
