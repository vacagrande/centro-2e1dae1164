// Recorrido 3D del Centro Oftálmico: una o varias plantas (pestañas), maqueta girable, caminar por dentro y paseo
// guiado ambiente por ambiente.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { Plano } from "./plano.js";
import { Mapa, Caminante } from "./caminar.js";
import { Circulacion } from "./circulacion.js";
import { Materia, paisaje } from "./materia.js";

const $ = (id) => document.getElementById(id);
const lienzo = $("lienzo");
const TACTIL = matchMedia("(pointer: coarse)").matches;
const LIVIANO = TACTIL || Math.min(screen.width, screen.height) < 600;          // celular o tableta: sin reflejo del piso
const QUIETO = matchMedia("(prefers-reduced-motion: reduce)").matches;
// La versión que se comparte con el arquitecto lleva una sola planta y ninguna pestaña: herramientas/publicar.py
// (con --solo-planos) cambia null por "a" y quita los trozos marcados para esa versión.
const SOLO = null;

// Las plantas. Cada una tiene su carpeta con planta.json, materiales.json, la luz horneada (lm_*.webp), el modelo
// y paseo.json. Los renders fijos (img/…) los arma herramientas/publicar.py.
const VERSIONES = {
  a: {
    nombre: "Según planos", dir: "modelo", img: "img", titulo: "PLANTA", sub: "ESC 1:100 · 26 NOV 2026",
    resumen: "Planta completa · 41,5 × 20,9 m",
    firma: "Plano: Durán-Ballén Arquitecto & Cía., 26/nov/2026 · a escala según las medidas rotuladas · muebles y acabados ilustrativos",
    imagenes: [["01-maqueta", "Maqueta"], ["02-maqueta-noreste", "Maqueta desde el noreste"],
      ["03-hall", "Llegada por el hall de ascensores"], ["04-sala", "Sala de espera"], ["05-sala-entrada", "Sala de espera hacia la entrada"],
      ["06-recepcion", "Recepción"], ["07-consultorio-4", "Consultorio 4"], ["08-consultorio-1", "Consultorio 1"],
      ["09-examenes-especiales", "Exámenes especiales"], ["10-quirofano-1", "Quirófano 1"], ["11-optica", "Óptica"],
      ["12-pasillo-norte", "Pasillo norte"], ["13-administracion", "Administración"], ["14-estar-medico", "Estar médico"]],
  },
  // [quitar-si-solo]
  b: {
    nombre: "Según literatura", dir: "modelo_b", img: "img_b", resumen: "Propuesta · misma silueta, 41,5 × 20,9 m",
    imagenes: [["01-maqueta", "Maqueta"], ["02-maqueta-noreste", "Maqueta desde el noreste"],
      ["03-llegada", "Llegada: la recepción de frente"], ["04-sala", "Sala de espera, hacia las ventanas"],
      ["05-puertas", "Consultorios 3, 4 y 5 vistos desde la sala"], ["06-consultorio-4", "Consultorio 4"],
      ["07-consultorio-2", "Consultorio 2"], ["08-examenes", "Exámenes y preconsulta"], ["09-acceso-cirugia", "Acceso a cirugía"],
      ["10-recuperacion", "Preparación y recuperación"], ["11-quirofano-1", "Quirófano 1"],
      ["12-pasillo-personal", "Pasillo del personal"], ["13-estar-medico", "Estar médico"]],
  },
  c: {
    nombre: "Como hoy", dir: "modelo_c", img: "img_c", notas: "actual.json", resumen: "Como el centro de hoy · 41,5 × 20,9 m",
    imagenes: [["01-maqueta", "Maqueta"], ["02-maqueta-noreste", "Maqueta desde el noreste"],
      ["03-sala", "Sala de espera, con la recepción al fondo"], ["04-recepcion", "Recepción y vidrio de administración"],
      ["20-desde-el-mostrador", "Desde el mostrador: el cuarto de enfrente"],
      ["05-pasillo", "Pasillo principal, desde la sala"], ["06-examenes", "1 · Exámenes"],
      ["07-consultorio-2", "2 · Consultorio principal"], ["08-consultorio-4", "4 · Consultorio"],
      ["09-administracion", "Administración"], ["10-oficina", "Oficina de administración, con su puerta a la sala"],
      ["11-oficina-archivo", "Oficina del archivo"], ["12-laser", "5 · Sala de láser"],
      ["13-fondo-pasillo", "Pasillo principal, desde el fondo"], ["14-pasillo-archivo", "Pasillo del archivo"],
      ["15-estar", "Estar del personal"], ["16-puerta-negra", "Vestíbulo de cirugía y puerta de vidrio negro"],
      ["17-pasillo-quirofanos", "Detrás de la puerta negra"], ["18-quirofano", "Quirófano 2"],
      ["21-cuarto-de-preparacion", "Cuarto de preparación, enfrente de la recepción"], ["19-recuperacion", "Recuperación"]],
  },
  d: {
    nombre: "Contrapropuesta A6", dir: "modelo_d", img: "img_d", notas: "a6.json", sol: true, circ: "circulacion.json", resumen: "Esquema A6 a escala · mismo contorno, 41,5 × 20,9 m",
    imagenes: [["01-maqueta", "Maqueta"], ["02-maqueta-otra-esquina", "Maqueta desde la otra esquina"],
      ["03-llegada", "Llegada: hall de acceso, con la recepción al fondo"], ["04-sala", "Recepción y sala de espera"],
      ["05-sala-abierta", "La sala, abierta al pasillo público"], ["06-pasillo-publico", "Pasillo público"],
      ["07-consultorio", "Consultorio 3 · JMV, desde la puerta del médico"], ["08-pasillo-medicos", "Pasillo privado de médicos"],
      ["09-examenes", "Exámenes preliminares, especiales y laboratorio"], ["10-ojo-seco", "Ojo seco y procedimientos"],
      ["11-pre-post", "Pre y post operatorio"], ["12-corredor-limpio", "Corredor limpio"], ["13-quirofano", "Quirófano 1"],
      ["14-esterilizacion", "Esterilización, con la ventanilla de paso"], ["15-ventanilla", "La ventanilla, de cerca"],
      ["16-sucio", "Sucio y lavado: el otro lado de la ventanilla"], ["17-vestidor", "Vestidor médico"],
      ["18-comedor", "Comedor de médicos"], ["19-administracion", "Administración y caja"],
      ["20-expansion", "Expansión, armada como auditorio"], ["21-optica", "Óptica"], ["22-taller", "Taller y bodega · JMV"],
      ["23-pasillo-fondo", "Pasillo público, desde el fondo"]],
  },
  // «Último plano»: el PDF del arquitecto del 10/dic/2026 (plano/planta_f.py). Trae su propio contorno (38,80 × 21,00 m)
  f: {
    nombre: "Último plano", dir: "modelo_f", img: "img_f", notas: "ultimo.json", sol: true, fino: true, resumen: "Plano del 10/dic/2026 · 41,5 × 21,0 m",
    imagenes: [["01-maqueta", "Maqueta"], ["02-maqueta-otra-esquina", "Maqueta desde la otra esquina"],
      ["03-llegada", "Llegada por el hall de ascensores"], ["04-sala", "Sala de espera"], ["05-recepcion", "Recepción"],
      ["06-pasillo-consultorios", "Pasillo de consultorios"], ["07-consultorio", "Consultorio 3 · JMV, desde la puerta"],
      ["21-consultorio-librero", "Consultorio 3 · el escritorio y el librero"], ["22-consultorio-equipos", "Consultorio 3 · los equipos"],
      ["08-paso-ventanal", "El paso junto al ventanal, entre los consultorios 2 a 6"],
      ["09-examenes-especiales", "Exámenes especiales"], ["10-ojo-seco", "Consultorio 1 · Ojo seco"],
      ["11-natalia", "Natalia"], ["12-administracion", "Administración"], ["13-estar-medico", "Estar médico"],
      ["14-pre-operatorio", "Ingreso a cirugía y pre operatorio"], ["15-quirofano-1", "Quirófano 1"], ["16-quirofano-2", "Quirófano 2"],
      ["17-corredor-limpio", "Corredor limpio"], ["18-esterilizacion", "Insumos y esterilización"],
      ["19-pasillo-sur", "Pasillo sur, junto al ventanal"], ["20-optica", "Óptica"]],
  },
  // «Exteriores»: maqueta del conjunto (plano/planta_e.py, blender/exterior.py). Solo se mira desde afuera: no se
  // camina ni tiene paseo; al tocar un nombre o el plano la cámara se acerca a esa parte.
  e: {
    nombre: "Exteriores", dir: "modelo_e", img: "img_e", notas: "exterior.json", exterior: true, sol: true, lm: ["suelo", "edificios"],
    resumen: "≈ 318 × 160 m · escala aproximada · alturas estimadas",
    imagenes: [["01-vista-aerea", "El conjunto, desde la avenida"], ["02-planta", "El conjunto, desde arriba"],
      ["03-edificio-e1", "Nuestro edificio (E1): el centro iría en el ala del filo naranja"],
      ["04-bulevar", "La entrada: bulevar de palmas, fuente y laguna"], ["05-laguna", "Desde la laguna, hacia la avenida"]],
  },
  // [/quitar-si-solo]
};
// El modelo 3D. En la versión publicada viaja como texto (base64) porque claude.ai no sirve archivos .glb;
// herramientas/publicar.py cambia este nombre por "centro-glb.txt".
const ARCHIVO_MODELO = "centro.glb";

const CON_LUZ_TEXTURA = new Set(["muros", "pisos", "techo", "suelo", "edificios"]);      // (los dos últimos: la maqueta de exteriores)
const SOLO_ADENTRO = new Set(["techo", "detalles_techo", "lamparas"]);       // se ocultan al mirar desde arriba
const ZONAS = { clinica: "Área clínica", quirurgica: "Área quirúrgica", optica: "Óptica", servicio: "Servicio", humeda: "Baño", comun: "Zona común del edificio" };
// «Según planos»: qué ambientes llevan nombre sobre la maqueta y cómo se ordena la lista (la otra planta trae los suyos)
const ETIQUETAS_A = ["sala", "c1", "c2", "natalia", "c3", "c4", "c5", "examenes_esp", "q1", "q2", "administracion", "optica", "estar",
  "pre_op", "post_op", "insumos", "vest_medico", "examenes", "trabajo", "laboratorio", "vest_enfermeras", "hall"];
const LISTA_A = [["Atención", ["sala", "c1", "c2", "c3", "c4", "c5", "examenes_esp", "natalia", "administracion"]],
  ["Área quirúrgica", ["pre_op", "q1", "q2", "post_op", "limpio", "insumos", "vest_medico"]],
  ["Óptica", ["optica", "examenes", "trabajo"]],
  ["Apoyo", ["estar", "laboratorio", "archivo", "util", "vest_enfermeras", "limpieza", "hall"]]];
// etiquetas de cada parada del paseo
const MARCA = { plano: ["Dibujado en el plano", "plano"], mixto: ["Parte del plano, parte ilustrativa", "mixto"], mio: ["Muebles ilustrativos", "mio"] };
// [quitar-si-solo]
// planta «Como hoy»: de dónde sale cada cosa
Object.assign(MARCA, { video: ["Así se ve en el video de hoy", "plano"], ajuste: ["Como hoy, ajustado a la silueta nueva", "mixto"],
  supuesto: ["Supuesto: el video no lo muestra", "mio"], familia: ["Lo dijo la familia", "estudio"] });
// planta «Contrapropuesta A6»: qué viene del esquema, qué se ajustó y qué conviene revisar
Object.assign(MARCA, { a6: ["Así está en el esquema A6", "plano"], a6_ajuste: ["Del A6, ajustado al contorno", "mixto"],
  a6_mio: ["No está en el A6: lo puse yo", "mio"], revisar: ["Para revisar", "revisar"] });
// planta «Último plano»: qué está dibujado en el PDF del 10/dic/2026 y qué no
Object.assign(MARCA, { pdf: ["Así está en el plano del 10/dic", "plano"], pdf_mio: ["No está en el plano: lo puse yo", "mio"] });
// maqueta de «Exteriores»: qué viene de las láminas del conjunto, qué estimé y qué es deducción
Object.assign(MARCA, { lamina: ["Así está en la lámina del conjunto", "plano"], lamina_ajuste: ["De las láminas, simplificado", "mixto"],
  estimado: ["Estimado por mí", "mio"], deducido: ["Deducción mía, por confirmar", "revisar"],
  mapa: ["Medido en el mapa público", "plano"], calculado: ["Calculado para este sitio", "guia"] });
// [/quitar-si-solo]
const FUERZA = { guia: ["Guía o norma", "guia"], estudio: ["Estudio publicado", "estudio"], criterio: ["Criterio propio", "mio"] };
// [quitar-si-solo]
const ESTADO_FUENTE = { leido: "leída", resumen: "solo vi un resumen", memoria: "citada de memoria" };
// [/quitar-si-solo]

const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: "high-performance" });
const NITIDEZ = LIVIANO ? 1.5 : 2;
render.setPixelRatio(Math.min(devicePixelRatio, NITIDEZ));
render.toneMapping = THREE.AgXToneMapping;
render.toneMappingExposure = 1.0;
const escena = new THREE.Scene();
// alcance largo: en un teléfono de pie la maqueta se mira desde ~150 unidades (hasta ~300 al alejar) y el fondo del cielo
// (esfera de radio 450) quedaba más allá del alcance → se veía un rombo negro detrás del modelo
const camara = new THREE.PerspectiveCamera(38, 1, 0.08, 2000);
const orbita = new OrbitControls(camara, lienzo);
orbita.enableDamping = true; orbita.dampingFactor = 0.08;
orbita.maxPolarAngle = 1.38; orbita.minDistance = 9; orbita.maxDistance = 95;
const CENTRO = new THREE.Vector3(20.7, 0.8, 8.4);            // hacia dónde mira la maqueta
orbita.target.copy(CENTRO);
const VISTA_MAQUETA = new THREE.Vector3(20.7, 35, 44.5);
camara.position.copy(VISTA_MAQUETA);

const estado = { modo: "maqueta", ambiente: -2, anim: null, paseo: null, panel: false, cargando: false, foco: -1, sol: null, circ: null };
let v = null;                         // la planta que se está viendo: { id, cfg, datos, tabla, raiz, grupos, tapas, mapa, plano, paseo, … }
let caminante = null, entorno = null, espejo = null, cielo = null;
const texBase = new Map();            // texturas de materiales (se comparten entre las dos plantas)
const etiquetas = [];

// ── cielo y sombra bajo la maqueta
function fondo() {
  const c = document.createElement("canvas"); c.width = 4; c.height = 512;
  const g = c.getContext("2d"), grad = g.createLinearGradient(0, 0, 0, 512);
  [[0, "#7fb2e6"], [0.42, "#cfe4f6"], [0.5, "#eef3f6"], [0.52, "#e3e4e1"], [1, "#c9cdd0"]].forEach(([p, col]) => grad.addColorStop(p, col));
  g.fillStyle = grad; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  cielo = new THREE.Mesh(new THREE.SphereGeometry(450, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, toneMapped: false, depthWrite: false }));
  cielo.position.set(20, 0, 10);
  escena.add(cielo);
  const s = document.createElement("canvas"); s.width = s.height = 256;
  const gs = s.getContext("2d"), gr = gs.createRadialGradient(128, 128, 30, 128, 128, 128);
  gr.addColorStop(0, "rgba(20,30,40,.5)"); gr.addColorStop(0.55, "rgba(20,30,40,.26)"); gr.addColorStop(1, "rgba(20,30,40,0)");
  gs.fillStyle = gr; gs.fillRect(0, 0, 256, 256);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(74, 48), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(s), transparent: true, depthWrite: false, toneMapped: false }));
  sombra.rotation.x = -Math.PI / 2; sombra.position.set(20.7, -0.06, 10.4);
  escena.add(sombra);
  // piso pulido: un espejo debajo del piso (el piso es apenas translúcido y deja ver el reflejo), solo bajo la huella del edificio
  if (!LIVIANO) {                                  // en celulares se omite: dibuja la escena dos veces
    const huella = new THREE.Shape([[0, 0], [38.7, 0], [38.7, 2.13], [41.52, 2.13], [41.52, 18.72], [38.7, 18.72], [38.7, 20.85], [0, 20.85]]
      .map(([x, y]) => new THREE.Vector2(x, -y)));
    espejo = new Reflector(new THREE.ShapeGeometry(huella), { textureWidth: 1024, textureHeight: 1024, color: 0x9a9a9a, clipBias: 0.003 });
    espejo.rotation.x = -Math.PI / 2; espejo.position.y = -0.004;
    escena.add(espejo);
  }
}

// ── Prueba de sol (pestañas con `sol: true`): el sol real del sitio, con las sombras calculadas al momento.
// Sitio: la franja entre Aires del Batán (al norte) y Laguna del Sol (al sur), al este de la Av. Samborondón; lo dijo el
// usuario el 30/nov/2026 y las coordenadas y el rumbo de la avenida salen de OpenStreetMap. En las láminas la avenida
// va abajo: la IZQUIERDA del plano apunta al rumbo 358° (casi el norte exacto) y arriba queda el este, que es también
// lo que anota el esquema de zonificación. Hora de Ecuador (UTC−5).
const SITIO = { lat: -2.081, lon: -79.8725, huso: -5, rumboIzquierda: 358 };
const RAD = Math.PI / 180;
function posicionSol(dia, hora) {                 // día del año (1–365) y hora local con decimales → rumbo y altura, en grados
  const g = 2 * Math.PI / 365 * (dia - 1 + (hora - 12) / 24);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
    - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = ((hora * 60 + eq + 4 * SITIO.lon - 60 * SITIO.huso) / 4 - 180) * RAD, la = SITIO.lat * RAD;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha));
  const az = (Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) / RAD + 540) % 360;
  return { az, alt: alt / RAD };
}
// rumbo (grados desde el norte, en el sentido del reloj) → dirección sobre el suelo del modelo (x: derecha del plano, z: abajo)
const haciaRumbo = (r) => { const a = (r - SITIO.rumboIzquierda) * RAD; return [-Math.cos(a), -Math.sin(a)]; };
const RUMBOS = ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"];
const FECHAS_SOL = { 172: "21 de junio", 80: "21 de marzo", 266: "23 de septiembre", 355: "21 de diciembre" };
// las cuatro caras del edificio: hacia dónde mira cada una y qué tiene (afuera / adentro)
const CARAS = [[90, "este", "parqueos y laguna", "pasillo de médicos"], [270, "oeste", "avenida", "quirófanos, expansión y óptica"],
  [180, "sur", "hacia Laguna del Sol", "taller y bodega"], [0, "norte", "el puente, hacia Aires del Batán", "hall de ascensores"]];
const luzSol = new THREE.DirectionalLight(0xffffff, 0), luzCielo = new THREE.HemisphereLight(0xdcebff, 0xb5ae9f, 0);
luzSol.castShadow = true; luzSol.visible = luzCielo.visible = false;
luzSol.shadow.mapSize.set(LIVIANO ? 2048 : 4096, LIVIANO ? 2048 : 4096);
Object.assign(luzSol.shadow.camera, { left: -31, right: 31, top: 31, bottom: -31, near: 1, far: 220 });
luzSol.shadow.bias = -0.0004; luzSol.shadow.normalBias = 0.02;
luzSol.shadow.autoUpdate = false;                 // la escena no se mueve: las sombras se recalculan solo cuando cambia el sol
escena.add(luzSol, luzSol.target, luzCielo);
render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFSoftShadowMap;
const SOL_BAJO = new THREE.Color(0xffb36b), SOL_ALTO = new THREE.Color(0xfff4e2), SOL_ADENTRO = new THREE.Color(0xffdf9e);

// viste el modelo para la prueba de sol. Afuera: materiales que reciben luz y sombra (sin la luz horneada). Adentro: se
// conserva la luz horneada y encima va una capa que SUMA el sol directo donde de verdad llega (entra por los vidrios;
// el cielo raso lo tapa aunque en la maqueta no se dibuje).
function vestirSol(con) {
  const tabla = v.tabla.materiales;
  const lambert = (o, extra) => {
    let m = v.matSol.get(o.material.name);
    if (!m) {
      const spec = tabla[o.material.name] || {};
      m = new THREE.MeshLambertMaterial({ color: new THREE.Color(spec.color || "#ffffff"), map: o.material.map || null, ...extra });
      m.name = o.material.name; v.matSol.set(m.name, m); v.basura.push(m);
    }
    return m;
  };
  const pasa = (spec) => spec.alfa !== undefined && spec.alfa < 1;           // cristales: el sol los atraviesa
  if (v.cfg.exterior) {
    v.raiz.traverse((o) => {
      if (!o.isMesh) return;
      if (!con) { if (o.userData.base) { o.material = o.userData.base; o.userData.base = null; } o.castShadow = o.receiveShadow = false; return; }
      const spec = tabla[o.material.name] || {};
      if (pasa(spec) || spec.emite || spec.luz === false) return;
      o.userData.base = o.material; o.material = lambert(o); o.castShadow = o.receiveShadow = true;
    });
    return;
  }
  if (con && !v.capasSol) {
    v.capasSol = [];
    const soloSombra = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); v.basura.push(soloSombra);
    // la sombra se mide desde la cara de ARRIBA de la losa: la tolerancia (bias) equivale a ~9 cm y desde abajo dejaba una franja de sol
    const sombraLosa = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.FrontSide }); v.basura.push(sombraLosa);
    if (v.fina) for (const r of v.datos.huella || []) {          // losa entera: el cielo raso no cubre el grueso de los muros y el sol se colaba por ahí
      const losa = new THREE.Mesh(new THREE.BoxGeometry(r[2] - r[0], 0.3, r[3] - r[1]), sombraLosa);
      losa.position.set((r[0] + r[2]) / 2, (v.datos.alto || 2.7) + 0.14, (r[1] + r[3]) / 2);
      losa.castShadow = true; v.raiz.add(losa); v.capasSol.push(losa); v.basura.push(losa.geometry);
    }
    for (const [nombre, grupo] of Object.entries(v.grupos)) {
      if (nombre === "vidrios") continue;
      if (SOLO_ADENTRO.has(nombre)) {
        if (nombre !== "techo") continue;
        const copia = grupo.clone(true);
        copia.traverse((o) => { if (o.isMesh) { o.material = soloSombra; o.castShadow = true; } });
        v.raiz.add(copia); v.capasSol.push(copia);
        continue;
      }
      const nuevas = [];
      grupo.traverse((o) => {
        if (!o.isMesh) return;
        const spec = tabla[o.material.name] || {};
        if (pasa(spec)) return;
        o.userData.daSombra = true;
        if (spec.emite || spec.luz === false || spec.metal > 0.5) return;
        const capa = new THREE.Mesh(o.geometry, lambert(o, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
        capa.receiveShadow = true; capa.renderOrder = 2;
        nuevas.push([o, capa]);
      });
      for (const [o, capa] of nuevas) { o.add(capa); v.capasSol.push(capa); }
    }
  }
  for (const c of v.capasSol || []) c.visible = con;
  v.raiz.traverse((o) => { if (o.isMesh && o.userData.daSombra) o.castShadow = con; });
}

const horaTexto = (min) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, "0")}`;
function ponerSol() {
  const s = estado.sol;
  if (!s || !v) return;
  const { az, alt } = posicionSol(s.dia, s.min / 60);
  const [dx, dz] = haciaRumbo(az), ca = Math.cos(alt * RAD), sa = Math.sin(alt * RAD);
  const fuerza = Math.min(1, Math.max(0, alt / 12));                  // cerca del horizonte el sol casi no alumbra
  luzSol.target.position.set(CENTRO.x, 0, CENTRO.z + 0.6);
  luzSol.position.set(CENTRO.x + dx * ca * 95, Math.max(0.03, sa) * 95, CENTRO.z + 0.6 + dz * ca * 95);
  // adentro el sol se SUMA a la luz horneada: va más suave y dorado, para que la mancha se distinga sin quemarse
  luzSol.color.copy(SOL_BAJO).lerp(v.cfg.exterior ? SOL_ALTO : SOL_ADENTRO, fuerza);
  luzSol.intensity = (v.cfg.exterior ? 3.5 : 1.5) * fuerza;
  luzCielo.intensity = v.cfg.exterior ? 0.4 + 0.5 * fuerza : 0;
  luzSol.shadow.needsUpdate = true;
  $("sol-hora").value = Math.round(s.min); $("sol-hora-v").textContent = horaTexto(s.min);
  for (const b of document.querySelectorAll("#sol-fechas button")) b.classList.toggle("activo", Number(b.dataset.dia) === s.dia);
  const cuando = `${horaTexto(s.min)} · ${FECHAS_SOL[s.dia]}`;
  if (alt <= 0) {
    $("sol-texto").textContent = `${cuando} · ${s.min < 720 ? "el sol todavía no sale" : "el sol ya se ocultó"}`;
    $("sol-caras").textContent = "";
    return;
  }
  $("sol-texto").textContent = `${cuando} · el sol viene del ${RUMBOS[Math.round(az / 45) % 8]}, a ${Math.round(alt)}° de altura`;
  const giro = SITIO.rumboIzquierda - 360;               // el edificio va paralelo a la avenida: sus caras miran 2° corridas
  const dan = CARAS.map(([mira, nombre, afuera, adentro]) => [ca * Math.cos((az - mira - giro) * RAD), nombre, v.cfg.exterior ? afuera : adentro])
    .filter((c) => c[0] > 0.14).sort((a, b) => b[0] - a[0])
    .map(([f, nombre, que]) => `${nombre} (${que})${f > 0.55 ? ", de lleno" : ", de refilón"}`);
  $("sol-caras").textContent = dan.length ? "Sol directo en la cara " + dan.join(" y en la ") + "."
    : "El sol está casi encima: da en el techo y apenas roza las fachadas.";
}

function modoSol(activo) {
  activo = !!(activo && v && v.cfg.sol);
  if (activo === !!estado.sol) return;
  if (activo) modoCirc(false);                           // el sol y la circulación no van a la vez: no caben los dos tableros
  if (activo) { estado.sol = { dia: 172, min: 630, anda: false }; vestirSol(true); } else { vestirSol(false); estado.sol = null; }
  $("sol-caja").hidden = !activo || estado.modo === "paseo";
  $("btn-sol").classList.toggle("activo", activo); $("btn-sol").setAttribute("aria-pressed", activo);
  luzSol.visible = activo; luzCielo.visible = activo && !!v.cfg.exterior;
  ponerSol();
}

// ── materiales: la tabla viene de Blender (materiales.json); la luz ya está horneada
function materiales(tabla, k, kLm, lm, basura, fina) {
  const cache = new Map();
  const mapa2 = (spec) => {
    if (!spec.mapa) return null;
    const t = texBase.get(spec.mapa).clone();
    t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = fina ? 16 : 8;
    if (!spec.unico) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / spec.tam, 1 / spec.tam); }
    t.needsUpdate = true;
    basura.push(t);
    return t;
  };
  return (nombre, grupo) => {
    const clave = nombre + "|" + grupo;
    if (cache.has(clave)) return cache.get(clave);
    const spec = tabla[nombre] || { color: "#ff00ff" };
    const color = new THREE.Color(spec.color);
    let m;
    if (fina && spec.alfa !== undefined && spec.alfa < 1) {
      m = fina.vidrio(spec);
    } else if (fina && spec.emite) {
      m = new THREE.MeshBasicMaterial({ color: new THREE.Color(spec.emite[0]).lerp(new THREE.Color(1, 1, 1), spec.mapa || nombre.startsWith("luz_") === false ? 0 : 0.6).multiplyScalar(spec.mapa ? 1.1 : 3.4), map: mapa2(spec) });
    } else if (fina && spec.metal > 0.5) {
      m = fina.crear(spec, "metal", { map: mapa2(spec) });
    } else if (fina && spec.luz !== false) {
      const enTextura = CON_LUZ_TEXTURA.has(grupo);
      m = fina.crear(spec, enTextura ? "textura" : "vertice", { map: mapa2(spec), piso: grupo === "pisos",
        lightMap: enTextura ? lm["lm_" + grupo] : null, lightMapIntensity: Math.PI / kLm });
    } else if (spec.alfa !== undefined && spec.alfa < 1) {
      m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: spec.alfa, depthWrite: false, side: THREE.DoubleSide });
    } else if (spec.emite) {
      m = new THREE.MeshBasicMaterial({ color: new THREE.Color(spec.emite[0]).multiplyScalar(spec.mapa ? 1.15 : 1.9), map: mapa2(spec) });
    } else if (spec.metal > 0.5) {
      m = new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: spec.rug, envMap: entorno, envMapIntensity: 0.9 });
    } else if (spec.luz === false) {
      m = new THREE.MeshBasicMaterial({ color });
    } else if (CON_LUZ_TEXTURA.has(grupo)) {
      m = new THREE.MeshBasicMaterial({ color, map: mapa2(spec), lightMap: lm["lm_" + grupo], lightMapIntensity: Math.PI / kLm });
      if (grupo === "pisos" && !LIVIANO) { m.transparent = true; m.opacity = spec.rug < 0.3 ? 0.87 : 0.95; }
    } else {
      m = new THREE.MeshBasicMaterial({ color: color.multiplyScalar(1 / k), map: mapa2(spec), vertexColors: true });
    }
    m.name = nombre;
    cache.set(clave, m); basura.push(m);
    return m;
  };
}

const cargadorTex = new THREE.TextureLoader();
const cargarTextura = (url) => new Promise((ok, mal) => cargadorTex.load(url, ok, undefined, () => mal(new Error("no se pudo leer " + url))));
const leerJson = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`no se pudo leer ${url} (${r.status})`); return r.json(); });

async function cargarModelo(url, alAvanzar) {
  const cargador = new GLTFLoader();
  if (!url.endsWith(".txt")) {
    return new Promise((ok, mal) => cargador.load(url, ok, (e) => alAvanzar(e.total ? e.loaded / e.total : 0.5), mal));
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error(`no se pudo leer ${url} (${r.status})`);
  const total = Number(r.headers.get("content-length")) || 0;
  const lector = r.body.getReader(), trozos = [];
  let leidos = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    trozos.push(value); leidos += value.length;
    alAvanzar(total ? leidos / total : 0.5);
  }
  const texto = new TextDecoder().decode(await new Blob(trozos).arrayBuffer()).trim();
  const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(texto) : base64ABytes(texto);
  return cargador.parseAsync(bytes.buffer, "");
}

function base64ABytes(t) {
  const bin = atob(t), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const avance = (p, texto) => { $("carga-pct").textContent = Math.round(p); if (texto) $("carga-texto").textContent = texto; };

// ── carga de una planta completa
async function cargarVersion(id) {
  const cfg = VERSIONES[id], dir = cfg.dir;
  avance(2, `Cargando «${cfg.nombre}»…`);
  const [tabla, datos, paseo, literatura, actual, circDatos] = await Promise.all([leerJson(`${dir}/materiales.json`), leerJson(`${dir}/planta.json`),
    cfg.exterior ? null : leerJson(`${dir}/paseo.json`).catch(() => null), id === "b" ? leerJson(`${dir}/literatura.json`).catch(() => null) : null,
    cfg.notas ? leerJson(`${dir}/${cfg.notas}`).catch(() => null) : null,
    cfg.circ ? leerJson(`${dir}/${cfg.circ}`).catch(() => null) : null]);
  const basura = [], lm = {};
  const faltan = [...new Set(Object.values(tabla.materiales).map((m) => m.mapa).filter(Boolean))].filter((f) => !texBase.has(f));
  let hechas = 0;
  const luces = cfg.lm || ["muros", "pisos", "techo"];
  const total = faltan.length + luces.length;
  const paso = () => avance(8 + 40 * ++hechas / total, "Cargando texturas y luz…");
  await Promise.all([
    ...faltan.map((f) => cargarTextura("tex/" + f).then((t) => { texBase.set(f, t); paso(); })),
    ...luces.map((n) => cargarTextura(`${dir}/lm_${n}${cfg.fino && LIVIANO && n === "muros" ? "_m" : ""}.webp`).then((t) => {
      t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.channel = 1; t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
      lm["lm_" + n] = t; basura.push(t); paso();
    })),
  ]);
  let fina = null, afuera = null;
  if (cfg.fino) {                                  // materiales con reflejos y paisaje por las ventanas (materia.js)
    fina = new Materia(render, escena, espejo, entorno);
    fina.u.uKLuz.value = 1 / tabla.k; fina.u.uLuzRef.value = tabla.luz_ref || 0.55 / tabla.k;
    if (tabla.tinte) fina.u.uTinte.value.fromArray(tabla.tinte);
    afuera = paisaje(await cargarTextura(LIVIANO ? "tex/afuera_m.jpg" : "tex/afuera.jpg"), 1.25);
    afuera.visible = false;
    basura.push(afuera.geometry, afuera.material, afuera.material.uniforms.t.value, { dispose: () => fina.soltar() });
  }
  const mat = materiales(tabla.materiales, tabla.k, tabla.k_lm || tabla.k, lm, basura, fina);
  const gltf = await cargarModelo(`${dir}/${ARCHIVO_MODELO}`, (f) => avance(50 + 46 * Math.min(0.99, f), "Cargando el modelo…"));
  const grupos = {};
  for (const hijo of [...gltf.scene.children]) {
    const grupo = hijo.name.split(".")[0];
    grupos[grupo] = hijo;
    hijo.traverse((o) => {
      if (!o.isMesh) return;
      const anterior = o.material;
      o.material = mat(anterior.name, grupo);
      anterior.dispose();
      if (grupo === "vidrios") o.renderOrder = 3;
      if (grupo === "pisos") o.renderOrder = 1;
    });
  }
  // el cielo raso baja unos milímetros: tapa la franja de pared iluminada por arriba, que se veía como una línea blanca
  if (fina) for (const n of SOLO_ADENTRO) if (grupos[n]) grupos[n].position.y -= 0.008;
  // ductos cerrados del edificio: en la maqueta se tapan como el resto del núcleo (si no, se ven como huecos negros)
  const tapas = new THREE.Group();
  const matTapa = new THREE.MeshBasicMaterial({ color: new THREE.Color((tabla.materiales.corte || { color: "#8a8f94" }).color) });
  basura.push(matTapa);
  for (const a of datos.ambientes.filter((x) => x.id === "nucleo_no")) {
    for (const r of a.rects) {
      const t = new THREE.Mesh(new THREE.PlaneGeometry(r[2] - r[0], r[3] - r[1]), matTapa);
      t.rotation.x = -Math.PI / 2; t.position.set((r[0] + r[2]) / 2, datos.alto - 0.001, (r[1] + r[3]) / 2);
      tapas.add(t);
    }
  }
  if (paseo) prepararPaseo(paseo);
  return { id, cfg, datos, tabla, paseo, literatura, actual, raiz: gltf.scene, grupos, tapas, basura, mapa: new Mapa(datos),
    fina, afuera, matSol: new Map(), capasSol: null, circDatos, circ: null };
}

function descartar(ver) {
  if (ver.circ) ver.circ.liberar();
  escena.remove(ver.raiz); escena.remove(ver.tapas);
  if (ver.afuera) escena.remove(ver.afuera);
  for (const raiz of [ver.raiz, ver.tapas]) raiz.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  for (const b of ver.basura) b.dispose();
}

function marcarPestana(id) {                     // (la versión de una sola planta no tiene pestañas)
  for (const k of Object.keys(VERSIONES)) {
    const boton = $("ver-" + k);
    if (boton) { boton.classList.toggle("activo", k === id); boton.setAttribute("aria-selected", k === id); }
  }
}

// cambia de planta sin recargar la página
async function ponerVersion(id) {
  if (estado.cargando || (v && v.id === id)) return;
  estado.cargando = true;
  cerrarPaneles();
  marcarPestana(id);
  $("carga").classList.remove("listo");
  try {
    const nueva = await cargarVersion(id);
    modoSol(false); modoCirc(false);
    if (v) descartar(v);
    v = nueva;
    escena.add(v.raiz); escena.add(v.tapas);
    if (v.afuera) escena.add(v.afuera);
    render.toneMapping = v.fina ? THREE.NeutralToneMapping : THREE.AgXToneMapping;
    cielo.visible = true;
    Object.assign(ritmo, { suma: 0, n: 0, nivel: 0, espera: 60 }); render.setPixelRatio(Math.min(devicePixelRatio, NITIDEZ));
    document.documentElement.classList.toggle("exterior", !!v.cfg.exterior);      // la maqueta de exteriores no se camina
    if (espejo) espejo.visible = !v.cfg.exterior && !v.fina;      // con materiales finos el reflejo va dentro del piso
    orbita.target.copy(CENTRO); orbita.minDistance = v.cfg.exterior ? 4.5 : 9;
    estado.foco = -1;
    if (!caminante) caminante = new Caminante(camara, lienzo, v.mapa); else caminante.mapa = v.mapa;
    caminante.ponerEn(8, 10.45, 0);
    v.plano = new Plano($("plano"), v.datos);
    vestirInterfaz();
    estado.modo = "maqueta";
    ponerModo("maqueta", true);
    avance(100, "Listo");
    $("carga").classList.add("listo");
  } catch (e) {
    console.error(e);
    $("carga-texto").textContent = "No se pudo cargar: " + e.message;
    if (v) {                                           // se queda en la planta que ya estaba
      marcarPestana(v.id);
      setTimeout(() => $("carga").classList.add("listo"), 2600);
    }
  }
  estado.cargando = false;
}

// ── interfaz que depende de la planta
function vestirInterfaz() {
  const ui = v.datos.ui || {};
  $("plano-titulo").textContent = ui.titulo || v.cfg.titulo;
  $("plano-sub").textContent = ui.subtitulo || v.cfg.sub;
  $("firma").textContent = ui.firma || v.cfg.firma;
  if ($("btn-fuentes")) { $("btn-fuentes").hidden = !(v.literatura || v.actual); $("btn-fuentes").textContent = v.actual ? "Notas" : "Fuentes"; }
  $("gal-rotulo").textContent = SOLO ? "Renders del modelo" : "Renders del modelo · " + v.cfg.nombre;
  $("btn-lista").firstChild.nodeValue = (v.cfg.exterior ? "Lugares" : "Ambientes") + " ";
  $("btn-sol").hidden = !v.cfg.sol;
  $("btn-circ").hidden = !v.circDatos;
  $("plano-pie").textContent = v.cfg.exterior ? "Toque el plano para acercarse a esa parte del conjunto"
    : "Usted está aquí · toque el plano para ir a un ambiente";
  crearEtiquetas();
  listaDeAmbientes();
  armarGaleria();
}

function crearEtiquetas() {
  const capa = $("etiquetas");
  capa.replaceChildren(); etiquetas.length = 0;
  for (const id of (v.datos.ui && v.datos.ui.etiquetas) || ETIQUETAS_A) {
    const a = v.datos.ambientes.find((x) => x.id === id);
    if (!a) continue;
    const r = a.rects[0], b = document.createElement("button");
    let corto = v.datos.ui && v.datos.ui.cortos && v.datos.ui.cortos[id];          // nombre corto para la maqueta, si la planta lo trae
    const deTelefono = v.datos.ui && v.datos.ui.cortos_tel && v.datos.ui.cortos_tel[id];       // y uno más corto para pantallas angostas
    if (deTelefono && innerWidth < 760) corto = deTelefono;
    b.className = "etiqueta"; b.textContent = corto || a.nombre.replace(" · JMV", "");
    if (v.cfg.exterior && id === "centro") b.classList.add("etiqueta-centro");
    b.onclick = () => irA((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
    capa.append(b);
    const alto = (v.datos.ui && v.datos.ui.alturas && v.datos.ui.alturas[id]) || 2.9;      // a qué altura flota el nombre
    etiquetas.push({ el: b, p: new THREE.Vector3((r[0] + r[2]) / 2, alto, (r[1] + r[3]) / 2) });
  }
}

const _v = new THREE.Vector3();
function moverEtiquetas(visibles) {
  $("etiquetas").classList.toggle("oculto", !visibles);
  if (!visibles) return;
  const w = lienzo.clientWidth, h = lienzo.clientHeight;
  for (const e of etiquetas) {
    _v.copy(e.p).project(camara);
    const fuera = _v.z > 1 || Math.abs(_v.x) > 1.05 || Math.abs(_v.y) > 1.05;
    e.el.style.display = fuera ? "none" : "";
    if (!fuera) e.el.style.transform = `translate(-50%, -50%) translate(${((_v.x + 1) / 2 * w).toFixed(1)}px, ${((1 - _v.y) / 2 * h).toFixed(1)}px)`;
  }
}

function listaDeAmbientes() {
  const cont = $("lista");
  cont.replaceChildren(); cont.hidden = true;
  for (const [titulo, ids] of (v.datos.ui && v.datos.ui.lista) || LISTA_A) {
    const h = document.createElement("h2"); h.textContent = titulo; cont.append(h);
    for (const id of ids) {
      const a = v.datos.ambientes.find((x) => x.id === id);
      if (!a) continue;
      const b = document.createElement("button");
      const nombre = document.createElement("span"), medidas = document.createElement("small");
      nombre.textContent = a.nombre; medidas.textContent = a.medidas.replace(" m", "");
      b.append(nombre, medidas);
      b.onclick = () => { const r = a.rects[0]; irA((r[0] + r[2]) / 2, (r[1] + r[3]) / 2); cont.hidden = true; };
      cont.append(b);
    }
  }
}

function area(a) { return a.rects.reduce((s, r) => s + (r[2] - r[0]) * (r[3] - r[1]), 0); }
function medidasDe(a) { return [a.medidas, `≈ ${area(a).toFixed(1).replace(".", ",")} m²`].filter(Boolean).join(" · "); }

function ficha(i) {
  if (i === estado.ambiente) return;
  if (i < 0 && estado.modo !== "maqueta" && estado.ambiente >= 0) return;      // bajo el marco de una puerta: se queda el último
  estado.ambiente = i;
  const a = i >= 0 ? v.datos.ambientes[i] : null;
  if (v.cfg.exterior) {                                  // maqueta de exteriores: la ficha dice a qué parte se acercó
    $("ficha-zona").textContent = a ? "Exteriores" : "Vista general";
    $("ficha-nombre").textContent = a ? a.nombre : "El conjunto, por fuera";
    $("ficha-medidas").textContent = a ? a.medidas : v.cfg.resumen;
    return;
  }
  if (!a || estado.modo === "maqueta") {
    $("ficha-zona").textContent = "Vista general"; $("ficha-nombre").textContent = "Centro Oftálmico";
    $("ficha-medidas").textContent = v.cfg.resumen;
    return;
  }
  $("ficha-zona").textContent = ZONAS[a.zona] || "";
  $("ficha-nombre").textContent = a.nombre || "Zona del edificio";
  $("ficha-medidas").textContent = medidasDe(a);
}

const AYUDA = TACTIL ? {
  maqueta: "Arrastra para girar · pellizca para acercar · toca un nombre o el plano para entrar",
  caminar: "Arrastra para mirar · toca el piso para caminar · toca el plano para ir a otro ambiente",
  paseo: "El paseo va solo, de ambiente en ambiente · usa ‹ › para saltar · toca Caminar para seguir por tu cuenta",
  exterior: "Arrastra para girar · pellizca para acercar · toca un nombre o el plano para acercarte a esa parte",
} : {
  maqueta: "Arrastra para girar · rueda para acercar · toca un ambiente del plano para entrar",
  caminar: "<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> o flechas para caminar · arrastra para mirar · toca el piso para ir · <kbd>M</kbd> maqueta",
  paseo: "El paseo va solo, de ambiente en ambiente · <kbd>←</kbd> <kbd>→</kbd> saltan de parada · <kbd>espacio</kbd> pausa",
  exterior: "Arrastra para girar · rueda para acercar · toca un nombre o el plano para acercarte a esa parte",
};

function ponerModo(modo, inmediato) {
  if (!v) return;
  if (modo === "paseo" && !v.paseo) modo = "caminar";
  if (v.cfg.exterior) { modo = "maqueta"; estado.foco = -1; orbita.target.copy(CENTRO); }      // exteriores: solo maqueta
  const antes = estado.modo;
  estado.modo = modo; estado.paseo = null;
  for (const m of ["maqueta", "caminar", "paseo"]) $("modo-" + m).classList.toggle("activo", m === modo);
  $("ayuda").innerHTML = AYUDA[v.cfg.exterior ? "exterior" : modo];
  $("ayuda").classList.add("mostrar");                        // en el celular la ayuda aparece unos segundos
  clearTimeout(ponerModo.t);
  ponerModo.t = setTimeout(() => $("ayuda").classList.remove("mostrar"), 6500);
  orbita.enabled = false; caminante.activo = false;
  estado.ambiente = -2;
  $("paseo-caja").hidden = modo !== "paseo";
  $("ficha-botones").hidden = modo === "paseo";
  $("sol-caja").hidden = !estado.sol || modo === "paseo";
  $("circ-caja").hidden = !estado.circ || modo === "paseo";
  document.documentElement.classList.toggle("con-circ", !!estado.circ && modo !== "paseo");   // en el paseo manda la ficha
  $("ficha").classList.toggle("en-paseo", modo === "paseo");
  if (modo === "paseo") $("lista").hidden = true;
  if (modo === "maqueta") {
    // en pantallas angostas (teléfono de pie) la cámara se aleja para que entre toda la planta
    const lejos = Math.max(1, 1.45 / (lienzo.clientWidth / lienzo.clientHeight));
    const vista = orbita.target.clone().add(VISTA_MAQUETA.clone().sub(orbita.target).multiplyScalar(lejos));
    orbita.maxDistance = 95 * lejos;
    const fin = () => { orbita.enabled = true; camara.fov = 38; camara.updateProjectionMatrix(); };
    if (inmediato || antes === "maqueta") { camara.position.copy(vista); camara.lookAt(orbita.target); estado.anim = null; fin(); }
    else volar(vista, orbita.target, 38, 1.5, fin);
    return;
  }
  if (modo === "paseo") {
    const c = v.paseo.paradas[0].camino;
    caminante.ponerEn(c[0][0], c[0][1], Math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0]));
    mostrarParada(0);
  }
  const p = caminante.pos, c = Math.cos(caminante.rumbo), s = Math.sin(caminante.rumbo);
  const ojo = new THREE.Vector3(p.x, caminante.altura, p.y);
  const listo = () => {
    caminante.cabeceo = -0.03; caminante.aplicar();
    if (modo === "caminar") caminante.activo = true;
    else estado.paseo = { i: 0, fase: "caminar", s: 0, t: 0, pausa: false, r0: 0, giro: 0 };
  };
  if (antes === "maqueta") volar(ojo, new THREE.Vector3(p.x + c, caminante.altura - 0.03, p.y + s), 72, 1.7, listo);
  else { camara.fov = 72; camara.updateProjectionMatrix(); listo(); }
}

// vuelo suave de la cámara entre dos vistas
function volar(pos, mira, fov, seg, alTerminar) {
  const q0 = camara.quaternion.clone(), p0 = camara.position.clone(), f0 = camara.fov;
  const aux = new THREE.PerspectiveCamera(); aux.position.copy(pos); aux.lookAt(mira);
  estado.anim = { t: 0, seg: QUIETO ? 0.01 : seg, p0, q0, f0, p1: pos.clone(), q1: aux.quaternion.clone(), f1: fov, alTerminar };
}

// maqueta de exteriores: no se entra a ningún lado; la cámara se acerca a la parte que se tocó (o, si se toca fuera de
// todo, vuelve a la vista general)
function enfocar(x, y) {
  const i = v.mapa.ambienteEn(x, y);
  const angosto = Math.max(1, 1.45 / (lienzo.clientWidth / lienzo.clientHeight));
  estado.foco = i; estado.ambiente = -2;
  $("lista").hidden = true;
  let mira, pos;
  if (i < 0) {
    mira = CENTRO.clone(); pos = CENTRO.clone().add(VISTA_MAQUETA.clone().sub(CENTRO).multiplyScalar(angosto));
  } else {
    const rs = v.datos.ambientes[i].rects;
    const x0 = Math.min(...rs.map((r) => r[0])), y0 = Math.min(...rs.map((r) => r[1]));
    const x1 = Math.max(...rs.map((r) => r[2])), y1 = Math.max(...rs.map((r) => r[3]));
    mira = new THREE.Vector3((x0 + x1) / 2, 0.9, (y0 + y1) / 2);
    const dir = camara.position.clone().sub(orbita.target).normalize();
    if (dir.y < 0.5) { dir.y = 0.5; dir.normalize(); }                      // que no quede a ras del suelo
    pos = mira.clone().add(dir.multiplyScalar(Math.min(48, Math.max(11, Math.max(x1 - x0, y1 - y0) * 2.3)) * angosto));
  }
  orbita.enabled = false;
  volar(pos, mira, 38, 1.2, () => { orbita.target.copy(mira); orbita.enabled = true; });
}

function irA(x, y) {
  if (!v || estado.cargando) return;
  if (v.cfg.exterior) { enfocar(x, y); return; }
  const libre = v.mapa.cercaLibre(x, y);
  if (!libre) return;
  const actual = caminante.pos.clone();
  if (estado.modo === "caminar" && actual.distanceTo(new THREE.Vector2(...libre)) < 14 && v.mapa.ambienteEn(actual.x, actual.y) === v.mapa.ambienteEn(...libre)) {
    caminante.destino = new THREE.Vector2(...libre);
    return;
  }
  // entrar mirando hacia el centro del ambiente
  const i = v.mapa.ambienteEn(...libre);
  let rumbo = caminante.rumbo;
  if (i >= 0) {
    const r = v.datos.ambientes[i].rects[0], cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
    const largo = r[2] - r[0] > r[3] - r[1];
    const p = v.mapa.cercaLibre(largo ? r[0] + 0.7 : cx, largo ? cy : r[1] + 0.7);
    if (p && Math.hypot(libre[0] - cx, libre[1] - cy) < 1.2) { libre[0] = p[0]; libre[1] = p[1]; }
    rumbo = Math.atan2(cy - libre[1], cx - libre[0]);
    if (Math.hypot(cx - libre[0], cy - libre[1]) < 0.3) rumbo = caminante.rumbo;
  }
  caminante.ponerEn(libre[0], libre[1], rumbo);
  const antes = estado.modo;
  estado.modo = antes === "maqueta" ? "maqueta" : "otro";
  ponerModo("caminar");
  if (antes !== "maqueta") fundido();                  // salto corto entre ambientes: fundido rápido
}

function fundido() { lienzo.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 380, easing: "ease-out" }); }

// ── paseo guiado: de parada en parada por el camino que calculó herramientas/paseo.py
function prepararPaseo(p) {
  p.linea = [];
  for (const s of p.paradas) {
    s.acum = [0];
    for (let k = 1; k < s.camino.length; k++) s.acum.push(s.acum[k - 1] + Math.hypot(s.camino[k][0] - s.camino[k - 1][0], s.camino[k][1] - s.camino[k - 1][1]));
    s.largo = s.acum[s.acum.length - 1];
    p.linea.push(...s.camino);
  }
}

function puntoEn(s, d) {                        // punto del camino a d metros de su inicio
  const c = s.camino, ac = s.acum;
  if (d <= 0) return c[0];
  if (d >= s.largo) return c[c.length - 1];
  let k = 1;
  while (ac[k] < d) k++;
  const t = (d - ac[k - 1]) / (ac[k] - ac[k - 1] || 1);
  return [c[k - 1][0] + (c[k][0] - c[k - 1][0]) * t, c[k - 1][1] + (c[k][1] - c[k - 1][1]) * t];
}

const difAngulo = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const suave = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function mostrarParada(i) {
  const P = v.paseo.paradas, p = P[i], a = v.datos.ambientes[p.i];
  $("ficha-zona").textContent = `Paseo · parada ${i + 1} de ${P.length}`;
  $("ficha-nombre").textContent = p.nombre.replace(" · JMV", "");
  $("ficha-medidas").textContent = medidasDe(a);
  $("paseo-texto").textContent = p.texto;
  const marcas = $("paseo-marcas");
  marcas.replaceChildren();
  const chip = (texto, clase) => { const s = document.createElement("span"); s.className = "chip chip-" + clase; s.textContent = texto; marcas.append(s); };
  if (p.marca && MARCA[p.marca]) chip(...MARCA[p.marca]);
  if (p.fuerza && FUERZA[p.fuerza]) chip(...FUERZA[p.fuerza]);
  for (const f of p.fuente || []) {
    const dato = v.literatura && v.literatura.fuentes[f];
    if (dato) chip(dato.corta, "fuente");
  }
  $("paseo-avance").style.width = `${((i + 1) / P.length * 100).toFixed(1)}%`;
  $("paseo-cuenta").textContent = `${i + 1} / ${P.length}`;
}

function empezarGiro(ps, p) {
  ps.fase = "mirar"; ps.t = 0; ps.r0 = caminante.rumbo;
  ps.giro = p.mira ? difAngulo(Math.atan2(p.mira[1] - p.y, p.mira[0] - p.x), ps.r0) + (p.giro || 0) : p.giro;
}

function irParada(i) {                          // salto directo a una parada (botones ‹ ›)
  const ps = estado.paseo, P = v.paseo.paradas;
  if (!ps) return;
  if (i >= P.length) { ponerModo("caminar"); return; }
  ps.i = Math.max(0, i);
  const p = P[ps.i];
  caminante.ponerEn(p.x, p.y, p.llegada || 0);
  mostrarParada(ps.i);
  empezarGiro(ps, p);
  fundido();
}

function pausarPaseo(pausa) {
  const ps = estado.paseo;
  if (!ps) return;
  ps.pausa = pausa === undefined ? !ps.pausa : pausa;
  $("paseo-pausa").textContent = ps.pausa ? "Seguir" : "Pausa";
}

function avanzarPaseo(dt) {
  const ps = estado.paseo, P = v.paseo.paradas, p = P[ps.i];
  if (!ps.pausa) {
    if (ps.fase === "caminar") {
      const vel = Math.min(2.6, Math.max(1.5, 1.2 + p.largo / 12));
      const freno = Math.min(1, 0.3 + ps.s / 0.9, 0.3 + (p.largo - ps.s) / 0.9);       // arranca y llega despacio
      ps.s = Math.min(p.largo, ps.s + dt * vel * freno);
      const [x, y] = puntoEn(p, ps.s), [hx, hy] = puntoEn(p, ps.s + 1.3);
      caminante.pos.set(x, y);
      if (Math.hypot(hx - x, hy - y) > 0.08) {             // mira un poco más adelante del camino para doblar con suavidad
        caminante.rumbo += difAngulo(Math.atan2(hy - y, hx - x), caminante.rumbo) * (1 - Math.exp(-dt * 3.4));
      }
      if (ps.s >= p.largo - 1e-3) empezarGiro(ps, p);
    } else {
      ps.t += dt / p.seg;
      // con un punto que mirar: gira hacia él y se queda; si no, da la vuelta completa (o lo que pida la parada)
      caminante.rumbo = ps.r0 + ps.giro * suave(Math.min(1, ps.t / (p.mira ? 0.4 : 1)));
      if (ps.t >= 1) {
        if (ps.i + 1 >= P.length) { ponerModo("caminar"); return; }
        ps.i++; ps.fase = "caminar"; ps.s = 0;
        mostrarParada(ps.i);
      }
    }
  }
  caminante.aplicar();
}

let antes = performance.now();
function cuadro(ahora) {
  const dt = Math.min(0.05, (ahora - antes) / 1000); antes = ahora;
  requestAnimationFrame(cuadro);
  if (!v || estado.panel) return;                        // con la galería o las fuentes abiertas no se dibuja el 3D
  const w = lienzo.clientWidth, h = lienzo.clientHeight;
  if (lienzo.width !== Math.floor(w * render.getPixelRatio()) || lienzo.height !== Math.floor(h * render.getPixelRatio())) {
    render.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix();
  }
  if (estado.sol && estado.sol.anda) {                 // «ver pasar el día»: de 6:00 a 18:30 en unos 15 segundos
    estado.sol.min = Math.min(1110, estado.sol.min + dt * 50);
    if (estado.sol.min >= 1110) { estado.sol.anda = false; $("sol-dia").textContent = "▶ Ver pasar el día"; }
    ponerSol();
  }
  const an = estado.anim;
  if (an) {
    an.t = Math.min(1, an.t + dt / an.seg);
    const e = an.t < 0.5 ? 4 * an.t ** 3 : 1 - (-2 * an.t + 2) ** 3 / 2;
    camara.position.lerpVectors(an.p0, an.p1, e);
    camara.quaternion.slerpQuaternions(an.q0, an.q1, e);
    camara.fov = an.f0 + (an.f1 - an.f0) * e; camara.updateProjectionMatrix();
    if (an.t >= 1) { estado.anim = null; an.alTerminar && an.alTerminar(); }
  } else if (estado.modo === "maqueta") orbita.update();
  else if (estado.modo === "caminar") caminante.actualizar(dt);
  else if (estado.paseo) avanzarPaseo(dt);
  if (estado.circ) avanzarCirc(dt);

  const adentro = camara.position.y < 2.66;
  for (const n of SOLO_ADENTRO) if (v.grupos[n]) v.grupos[n].visible = adentro;
  v.tapas.visible = !adentro;

  // plano: punto naranja y ambiente resaltado
  let pos, amb = -1;
  if (estado.modo === "maqueta" || an) {
    pos = { x: orbita.target.x, y: orbita.target.z, rumbo: null };
    if (an) pos = { x: camara.position.x, y: camara.position.z, rumbo: null };
  } else {
    pos = { x: caminante.pos.x, y: caminante.pos.y, rumbo: caminante.rumbo };
    amb = v.mapa.ambienteEn(pos.x, pos.y);
  }
  if (pos.x < 0 || pos.x > 41.5 || pos.y < 0 || pos.y > 20.9) pos = null;
  if (v.cfg.exterior) amb = estado.foco;                    // exteriores: se resalta la parte a la que se acercó
  const ps = estado.modo === "paseo" ? estado.paseo : null;
  if (estado.modo !== "paseo") ficha(amb);
  moverEtiquetas(estado.modo === "maqueta" && !an);
  if (estado.modo === "paseo") v.plano.dibujar(amb, pos, v.paseo.linea, v.paseo.paradas, ps ? ps.i : 0);
  else v.plano.dibujar(amb, pos, null);
  if (v.fina) prepararFina(adentro, amb);
  render.render(escena, camara);
  medirRitmo(dt);
}

// plantas con materiales finos: foto 360° del ambiente, reflejo del piso y paisaje, antes de dibujar el cuadro
function prepararFina(adentro, amb) {
  const { fina, afuera, grupos } = v;
  cielo.visible = !adentro; afuera.visible = adentro; afuera.position.copy(camara.position);
  if (!adentro) fina.ubicar(null);
  else if (amb >= 0) {
    fina.ubicar(v.datos.ambientes[amb], camara.position.x, camara.position.z, v.datos.alto || 2.7, () => {
      const antes = [...SOLO_ADENTRO].map((n) => [grupos[n], grupos[n] && grupos[n].visible]);
      for (const [g] of antes) if (g) g.visible = true;
      const p = afuera.position.clone(); afuera.position.set(camara.position.x, 1.45, camara.position.z);
      return () => { for (const [g, si] of antes) if (g) g.visible = si; afuera.position.copy(p); };
    });
  }
  const f = ritmo.nivel >= 2 ? 0.4 : 0.6;
  fina.reflejar(camara, grupos.pisos, Math.round(lienzo.width * f), Math.round(lienzo.height * f), adentro && ritmo.nivel < 3);
}

// si la máquina no alcanza a dibujar fluido, baja la nitidez de a poco (y al final quita el reflejo del piso)
const ritmo = { suma: 0, n: 0, nivel: 0, espera: 60 };
function medirRitmo(dt) {
  if (!v.fina || estado.modo === "maqueta" || document.hidden) return;
  if (ritmo.espera > 0) { ritmo.espera--; return; }
  ritmo.suma += dt; ritmo.n++;
  if (ritmo.n < 45) return;
  const medio = ritmo.suma / ritmo.n; ritmo.suma = 0; ritmo.n = 0;
  if (medio > 0.030 && ritmo.nivel < 4) {
    ritmo.nivel++; ritmo.espera = 40;
    render.setPixelRatio(Math.min(devicePixelRatio, NITIDEZ) * [1, 0.85, 0.72, 0.72, 0.6][ritmo.nivel]);
  }
}

$("modo-maqueta").onclick = () => ponerModo("maqueta");
$("modo-caminar").onclick = () => ponerModo("caminar");
$("modo-paseo").onclick = () => ponerModo("paseo");
let versionInicial = () => SOLO || "a";
// [quitar-si-solo]
// cada pestaña tiene su nombre en la dirección (#planos, #literatura, #actual, #a6, #ultimo, #exteriores), para poder mandar el enlace de cualquiera
const NOMBRE_EN_ENLACE = { a: "planos", b: "literatura", c: "actual", d: "a6", e: "exteriores", f: "ultimo" };
const plantaDelEnlace = () => ({ "#literatura": "b", "#b": "b", "#planos": "a", "#actual": "c", "#hoy": "c", "#c": "c",
  "#a6": "d", "#contrapropuesta": "d", "#d": "d", "#exteriores": "e", "#exterior": "e", "#e": "e", "#ultimo": "f", "#ultimo-plano": "f", "#f": "f" })[location.hash];
versionInicial = () => plantaDelEnlace() || "a";
function elegirVersion(id) {
  ponerVersion(id);
  try { location.hash = NOMBRE_EN_ENLACE[id]; } catch (e) { /* hay visores que no dejan tocar la dirección: no importa */ }
}
$("ver-a").onclick = () => elegirVersion("a");
$("ver-b").onclick = () => elegirVersion("b");
$("ver-c").onclick = () => elegirVersion("c");
$("ver-d").onclick = () => elegirVersion("d");
$("ver-e").onclick = () => elegirVersion("e");
$("ver-f").onclick = () => elegirVersion("f");
addEventListener("hashchange", () => { const id = plantaDelEnlace(); if (id) ponerVersion(id); });
// [/quitar-si-solo]
// tarjeta del plano azul: agrandar / achicar y minimizar / mostrar (en el teléfono tapa buena parte de la maqueta)
const tarjetaPlano = $("plano-tarjeta");
function rotularBotonesPlano() {
  const grande = tarjetaPlano.classList.contains("grande"), mini = tarjetaPlano.classList.contains("mini");
  const tam = $("plano-tam"), min = $("plano-min");
  tam.title = grande ? "Achicar el plano" : "Agrandar el plano"; tam.setAttribute("aria-label", tam.title); tam.setAttribute("aria-pressed", grande);
  min.title = mini ? "Mostrar el plano" : "Minimizar el plano"; min.setAttribute("aria-label", min.title); min.setAttribute("aria-expanded", !mini);
}
$("plano-tam").onclick = (e) => {
  e.stopPropagation(); tarjetaPlano.style.width = ""; tarjetaPlano.classList.remove("angosto");
  tarjetaPlano.classList.toggle("grande"); rotularBotonesPlano();
};
$("plano-min").onclick = (e) => { e.stopPropagation(); tarjetaPlano.classList.toggle("mini"); rotularBotonesPlano(); };
tarjetaPlano.addEventListener("click", () => {            // minimizado: tocar la pastilla en cualquier parte lo abre
  if (tarjetaPlano.classList.contains("mini")) { tarjetaPlano.classList.remove("mini"); rotularBotonesPlano(); }
});
// asa de la esquina: arrastrarla deja el plano del tamaño que se quiera (el alto sigue al ancho)
const asaPlano = $("plano-asa");
let arrastrePlano = null;
function limitesPlano(razon) {
  const r = tarjetaPlano.getBoundingClientRect();
  return [150, Math.max(150, Math.min(innerWidth - r.left - 8, (innerHeight - r.top - 12) * razon))];
}
function moverPlano(e) {
  if (!arrastrePlano) return;
  const [min, max] = limitesPlano(arrastrePlano.razon);
  const dx = e.clientX - arrastrePlano.x, dy = (e.clientY - arrastrePlano.y) * arrastrePlano.razon;
  const ancho = Math.min(max, Math.max(min, arrastrePlano.ancho + (Math.abs(dx) > Math.abs(dy) ? dx : dy)));
  tarjetaPlano.classList.remove("grande");
  tarjetaPlano.style.width = Math.round(ancho) + "px";
  tarjetaPlano.classList.toggle("angosto", ancho < 300);      // en chico sobran el subtítulo y la leyenda
}
function soltarPlano() {
  if (!arrastrePlano) return;
  arrastrePlano = null;
  void tarjetaPlano.offsetWidth;                           // fija el tamaño final antes de devolverle la animación (si no, «rebota»)
  tarjetaPlano.classList.remove("arrastrando"); rotularBotonesPlano();
  removeEventListener("pointermove", moverPlano); removeEventListener("pointerup", soltarPlano); removeEventListener("pointercancel", soltarPlano);
}
asaPlano.addEventListener("pointerdown", (e) => {
  e.preventDefault(); e.stopPropagation();
  try { asaPlano.setPointerCapture(e.pointerId); } catch (err) { /* sin captura igual sirve: se escucha en toda la ventana */ }
  const r = tarjetaPlano.getBoundingClientRect();
  arrastrePlano = { x: e.clientX, y: e.clientY, ancho: r.width, razon: r.width / r.height };
  tarjetaPlano.classList.add("arrastrando");
  addEventListener("pointermove", moverPlano); addEventListener("pointerup", soltarPlano); addEventListener("pointercancel", soltarPlano);
});
asaPlano.addEventListener("click", (e) => e.stopPropagation());
// ── Circulación (pestañas con `circ`): personas que se mueven por la planta según el día y la hora. Los recorridos de
// cada quien los calcula herramientas/circulacion.py; aquí solo se mueve el reloj y se dibuja (web/circulacion.js).
const VEL_CIRC = 24;                                     // «Normal»: 1 segundo de pantalla = 24 de simulación
const horaCirc = (s) => Math.floor(s / 3600) + ":" + String(Math.floor((s % 3600) / 60)).padStart(2, "0");      // segundos → «9:05»
const boton = (texto, alTocar) => { const b = document.createElement("button"); b.type = "button"; b.textContent = texto; b.onclick = alTocar; return b; };

function modoCirc(activo) {
  activo = !!(activo && v && v.circDatos);
  if (activo === !!estado.circ) return;
  if (activo) {
    modoSol(false);
    if (!v.circ) v.circ = new Circulacion(v.circDatos, innerWidth < 760);
    escena.add(v.circ.objeto);
    estado.circ = { t: 8 * 3600 + 50 * 60, anda: true, vel: VEL_CIRC, min: -1 };
    vestirCirc();
    ponerDiaCirc(v.circ.dia.id);
  } else {
    if (v && v.circ) v.circ.objeto.removeFromParent();
    if (v && v.plano) v.plano.puntos = null;
    estado.circ = null;
  }
  $("circ-caja").hidden = !activo || estado.modo === "paseo";
  document.documentElement.classList.toggle("con-circ", activo && estado.modo !== "paseo");      // en el teléfono la barra ocupa el lugar de la ficha
  $("btn-circ").classList.toggle("activo", activo); $("btn-circ").setAttribute("aria-pressed", activo);
}

function vestirCirc() {                                  // botones de días y de grupos, según lo que traiga el archivo
  const d = v.circDatos, c = v.circ;
  $("circ-dias").replaceChildren(...d.dias.map((x) => { const b = boton(x.nombre, () => ponerDiaCirc(x.id)); b.dataset.dia = x.id; return b; }));
  $("circ-grupos").replaceChildren(...d.grupos.map((g, i) => {
    const b = boton("", () => { const seVe = c.ocultos.has(i); c.ocultar(i, !seVe); b.setAttribute("aria-pressed", seVe); });
    b.className = "circ-grupo"; b.title = g.nombre + ": tocar para ocultar o mostrar"; b.style.setProperty("--c", g.color);
    b.setAttribute("aria-pressed", !c.ocultos.has(i));
    b.append(document.createElement("i"), g.corto + " ", document.createElement("b"));
    return b;
  }));
  $("circ-hora").min = d.ventana[0]; $("circ-hora").max = d.ventana[1];
  $("circ-play").textContent = "❚❚";
  $("circ-rec").setAttribute("aria-pressed", c.cintas.visible);
  for (const o of document.querySelectorAll("#circ-vel button")) o.classList.toggle("activo", Number(o.dataset.v) === estado.circ.vel);
  if (v.plano) v.plano.colores = d.grupos.map((g) => g.color);
}

function ponerDiaCirc(id) {
  const c = v.circ, grupos = v.circDatos.grupos;
  c.ponerDia(id);
  for (const b of $("circ-dias").children) b.classList.toggle("activo", b.dataset.dia === c.dia.id);
  $("circ-titulo").textContent = c.dia.titulo;
  $("circ-saltos").replaceChildren(...c.dia.saltos.map(([nombre, t]) => boton(nombre + " " + horaCirc(t), () => { estado.circ.t = t; estado.circ.min = -1; })));
  $("circ-medido").replaceChildren(...c.dia.medido.map(([g, texto]) => {
    const li = document.createElement("li"), n = document.createElement("b");
    n.textContent = grupos[g].nombre + ": "; n.style.color = grupos[g].color;
    li.append(n, texto);
    return li;
  }));
  [...$("circ-grupos").children].forEach((b, i) => b.classList.toggle("vacio", !c.dia.personas.some((p) => p.g === i)));
  estado.circ.min = -1;
}

function avanzarCirc(dt) {
  const ci = estado.circ, c = v.circ, fin = v.circDatos.ventana[1];
  if (ci.anda) {
    ci.t += dt * ci.vel;
    if (ci.t >= fin) { ci.t = fin; ci.anda = false; $("circ-play").textContent = "▶"; }
  }
  // en la maqueta, de lejos, las fichas se agrandan para que se sigan viendo (como los alfileres de un mapa)
  c.escala = estado.modo === "maqueta" ? Math.min(2.6, Math.max(1, camara.position.distanceTo(orbita.target) / 34)) : 1;
  c.poner(ci.t);
  if (v.plano) v.plano.puntos = c.puntos;
  const min = Math.floor(ci.t / 60);
  if (min !== ci.min) {                                   // el reloj y los contadores, una vez por minuto simulado
    ci.min = min;
    $("circ-hora").value = ci.t; $("circ-hora-v").textContent = horaCirc(ci.t);
    [...$("circ-grupos").children].forEach((b, i) => { b.lastChild.textContent = c.cuenta[i] || ""; });
  }
}

addEventListener("resize", () => {                         // al girar el teléfono o achicar la ventana, que no se salga
  if (!tarjetaPlano.style.width) return;
  const r = tarjetaPlano.getBoundingClientRect(), [min, max] = limitesPlano(r.width / r.height);
  tarjetaPlano.style.width = Math.round(Math.min(max, Math.max(min, r.width))) + "px";
});
$("plano").addEventListener("click", (e) => { if (v && v.plano) irA(...v.plano.aMetros(e)); });
$("btn-sol").onclick = () => { modoSol(!estado.sol); $("lista").hidden = true; };
$("btn-circ").onclick = () => { modoCirc(!estado.circ); $("lista").hidden = true; };
$("circ-cerrar").onclick = () => modoCirc(false);
$("circ-ver-medido").onclick = () => {
  const abrir = $("circ-medido-caja").hidden;
  $("circ-medido-caja").hidden = !abrir;
  $("circ-ver-medido").setAttribute("aria-expanded", abrir); $("circ-ver-medido").textContent = abrir ? "Lo medido ▴" : "Lo medido ▾";
};
$("circ-play").onclick = () => {
  const c = estado.circ;
  if (!c) return;
  c.anda = !c.anda;
  if (c.anda && c.t >= v.circDatos.ventana[1] - 60) c.t = v.circ.dia.saltos[0][1];      // al final del día: vuelve a empezar
  $("circ-play").textContent = c.anda ? "❚❚" : "▶";
};
$("circ-hora").oninput = (e) => { if (estado.circ) { estado.circ.t = Number(e.target.value); estado.circ.min = -1; } };
$("circ-rec").onclick = () => {
  if (!estado.circ) return;
  const ver = $("circ-rec").getAttribute("aria-pressed") !== "true";
  v.circ.recorridos(ver); $("circ-rec").setAttribute("aria-pressed", ver);
};
for (const b of document.querySelectorAll("#circ-vel button")) b.onclick = () => {
  if (!estado.circ) return;
  estado.circ.vel = Number(b.dataset.v);
  for (const o of document.querySelectorAll("#circ-vel button")) o.classList.toggle("activo", o === b);
};
$("sol-hora").oninput = (e) => { if (!estado.sol) return; estado.sol.anda = false; $("sol-dia").textContent = "▶ Ver pasar el día"; estado.sol.min = Number(e.target.value); ponerSol(); };
for (const b of document.querySelectorAll("#sol-fechas button")) b.onclick = () => { if (estado.sol) { estado.sol.dia = Number(b.dataset.dia); ponerSol(); } };
$("sol-dia").onclick = () => {
  const s = estado.sol;
  if (!s) return;
  s.anda = !s.anda;
  if (s.anda && s.min >= 1105) s.min = 360;
  $("sol-dia").textContent = s.anda ? "❚❚ Pausa" : "▶ Ver pasar el día";
};
$("btn-lista").onclick = () => { $("lista").hidden = !$("lista").hidden; };
$("paseo-ant").onclick = () => estado.paseo && irParada(estado.paseo.i - 1);
$("paseo-sig").onclick = () => estado.paseo && irParada(estado.paseo.i + (estado.paseo.fase === "caminar" ? 0 : 1));
$("paseo-pausa").onclick = () => pausarPaseo();

// ── galería de imágenes renderizadas (una lista por planta)
const galeria = { actual: 0 };
function verImagen(i) {
  const lista = v.cfg.imagenes;
  galeria.actual = (i + lista.length) % lista.length;
  acercar(null);
  const [archivo, nombre] = lista[galeria.actual];
  $("gal-img").src = `${v.cfg.img}/${archivo}.jpg`; $("gal-img").alt = nombre;
  $("gal-titulo").textContent = `${nombre} · ${galeria.actual + 1} de ${lista.length}`;
  $("gal-visor").hidden = false;
}
// tocar la imagen la muestra a tamaño real alrededor de ese punto; moviendo el mouse o el dedo se recorre
function acercar(e) {
  const im = $("gal-img"), ya = im.classList.contains("cerca");
  if (!e || (ya && e.type === "click")) { im.classList.remove("cerca"); im.style.transform = ""; return; }
  if (!ya && e.type !== "click") return;
  const caja = acercar.caja = ya ? acercar.caja : im.getBoundingClientRect();
  const p = (a, b, n) => Math.min(100, Math.max(0, (a - b) / n * 100));
  im.style.transformOrigin = `${p(e.clientX, caja.left, caja.width)}% ${p(e.clientY, caja.top, caja.height)}%`;
  im.style.transform = `scale(${Math.max(1.8, im.naturalWidth / caja.width / Math.min(2, devicePixelRatio)).toFixed(2)})`;
  im.classList.add("cerca");
}
$("gal-img").onclick = acercar; $("gal-img").onpointermove = acercar;
function armarGaleria() {
  const grilla = $("gal-grilla");
  grilla.replaceChildren();
  v.cfg.imagenes.forEach(([archivo, nombre], i) => {
    const b = document.createElement("button"), im = document.createElement("img"), s = document.createElement("span");
    b.className = "gal-mini";
    im.src = `${v.cfg.img}/min/${archivo}.jpg`; im.alt = ""; im.loading = "lazy"; im.width = 520; im.height = 325;
    s.textContent = nombre;
    b.append(im, s);
    b.onclick = () => verImagen(i);
    grilla.append(b);
  });
}
function cerrarPaneles() {
  $("galeria").hidden = true; $("gal-visor").hidden = true; $("lista").hidden = true;
  if ($("fuentes")) $("fuentes").hidden = true;
  estado.panel = false;
}
$("btn-imagenes").onclick = () => { $("galeria").hidden = false; estado.panel = true; $("lista").hidden = true; $("gal-cerrar").focus(); };
$("gal-cerrar").onclick = cerrarPaneles;
$("gal-volver").onclick = () => { $("gal-visor").hidden = true; };
$("gal-ant").onclick = () => verImagen(galeria.actual - 1);
$("gal-sig").onclick = () => verImagen(galeria.actual + 1);

// [quitar-si-solo]
// ── panel «Fuentes» de la planta «Según literatura»
function crear(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}
function armarFuentes() {
  const L = v.literatura, cuerpo = $("fue-cuerpo");
  cuerpo.replaceChildren();
  cuerpo.append(crear("p", "fue-entrada", "Misma silueta y mismos metros que el plano del arquitecto; lo que cambia es la distribución. "
    + "Cada decisión dice en qué se apoya y con qué fuerza: una guía o norma, un estudio publicado, o mi propio criterio."));
  // en números
  const sec1 = crear("section", "fue-seccion");
  sec1.append(crear("h3", "", "Las dos plantas, en números"));
  const tabla = crear("table", "fue-tabla"), cab = crear("tr");
  cab.append(crear("th", "", ""), crear("th", "", "Planos"), crear("th", "", "Literatura"));
  tabla.append(cab);
  for (const f of L.comparacion) {
    const tr = crear("tr");
    tr.append(crear("td", "", f.que), crear("td", "", f.a), crear("td", "fue-b", f.b));
    tabla.append(tr);
  }
  const caja = crear("div", "fue-tabla-caja"); caja.append(tabla);
  sec1.append(caja, crear("p", "fue-nota", L.metodo));
  // decisiones
  const sec2 = crear("section", "fue-seccion");
  sec2.append(crear("h3", "", "Qué cambia y por qué"));
  const lista = crear("div", "fue-decisiones");
  for (const d of L.decisiones) {
    const art = crear("article", "fue-decision");
    art.append(crear("h4", "", d.titulo), crear("p", "", d.texto));
    const pie = crear("p", "paseo-marcas");
    pie.append(crear("span", "chip chip-" + FUERZA[d.fuerza][1], FUERZA[d.fuerza][0]));
    for (const f of d.fuentes) pie.append(crear("span", "chip chip-fuente", L.fuentes[f].corta));
    art.append(pie);
    lista.append(art);
  }
  sec2.append(lista);
  // fuentes
  const sec3 = crear("section", "fue-seccion");
  sec3.append(crear("h3", "", "Fuentes"));
  const ol = crear("ul", "fue-fuentes");
  for (const f of Object.values(L.fuentes)) {
    const li = crear("li");
    li.append(crear("strong", "", f.corta + ". "), document.createTextNode(f.cita + " "));
    if (f.url) { const a = crear("a", "", "Abrir"); a.href = f.url; a.target = "_blank"; a.rel = "noopener"; li.append(a, document.createTextNode(" ")); }
    li.append(crear("em", "fue-estado fue-" + f.estado, ESTADO_FUENTE[f.estado]));
    ol.append(li);
  }
  sec3.append(ol, crear("p", "fue-nota", "«Leída»: abrí el documento o su resumen oficial el 27/nov/2026. «Solo vi un resumen»: lo que dice un buscador "
    + "u otro artículo que la cita. «Citada de memoria»: no la abrí."));
  // límites
  const sec4 = crear("section", "fue-seccion");
  sec4.append(crear("h3", "", "Límites de esta propuesta"));
  const ul = crear("ul", "fue-limites");
  for (const t of L.limites) ul.append(crear("li", "", t));
  sec4.append(ul);
  cuerpo.append(sec1, sec2, sec3, sec4);
}
// ── panel «Notas» de «Como hoy» y de «Contrapropuesta A6»: las plantas en números, de dónde sale cada cosa y qué falta
//    confirmar. El archivo de notas de cada planta puede traer sus propios títulos y columnas (el de «Como hoy» no los trae).
function armarNotas() {
  const N = v.actual, cuerpo = $("fue-cuerpo");
  cuerpo.replaceChildren();
  cuerpo.append(crear("p", "fue-entrada", N.entrada || "La distribución del centro de hoy, tal como se ve en el video del 28/nov/2026, girada un cuarto de vuelta "
    + "—sin espejarla— para que quepa en la silueta del local nuevo. Cada cosa dice de dónde sale: del video, del video con ajustes, "
    + "o es un supuesto porque el video no lo muestra."));
  const titulos = N.titulos || ["Las tres plantas, en números", "De dónde sale cada cosa", "Lo que falta saber para afinarla"];
  const columnas = N.columnas || ["Planos", "Literatura", "Como hoy"];
  const sec1 = crear("section", "fue-seccion");
  sec1.append(crear("h3", "", titulos[0]));
  const tabla = crear("table", "fue-tabla " + (columnas.length > 3 ? "tres cuatro" : "tres")), cab = crear("tr");
  cab.append(crear("th", "", ""), ...columnas.map((c) => crear("th", "", c)));
  tabla.append(cab);
  for (const f of N.comparacion) {
    const tr = crear("tr"), celdas = f.celdas || [f.a, f.b, f.c];
    tr.append(crear("td", "", f.que), ...celdas.map((t, i) => crear("td", i === celdas.length - 1 ? "fue-b" : "", t)));
    tabla.append(tr);
  }
  const caja = crear("div", "fue-tabla-caja"); caja.append(tabla);
  sec1.append(caja, crear("p", "fue-nota", N.metodo));
  const sec2 = crear("section", "fue-seccion");
  sec2.append(crear("h3", "", titulos[1]));
  const lista = crear("div", "fue-decisiones");
  for (const d of N.origen) {
    const art = crear("article", "fue-decision");
    art.append(crear("h4", "", d.titulo), crear("p", "", d.texto));
    const pie = crear("p", "paseo-marcas");
    pie.append(crear("span", "chip chip-" + MARCA[d.marca][1], MARCA[d.marca][0]));
    art.append(pie);
    lista.append(art);
  }
  sec2.append(lista);
  const sec3 = crear("section", "fue-seccion");
  sec3.append(crear("h3", "", titulos[2]));
  const ul = crear("ul", "fue-limites");
  for (const t of N.preguntas) ul.append(crear("li", "", t));
  sec3.append(ul);
  cuerpo.append(sec1, sec2, sec3);
}
$("btn-fuentes").onclick = () => {
  if (v.actual) armarNotas(); else armarFuentes();
  $("fue-rotulo").textContent = v.cfg.nombre;
  $("fue-titulo").textContent = v.actual ? (v.actual.titulo || "El centro de hoy, en el local nuevo") : "En qué se apoya esta distribución";
  $("fuentes").hidden = false; estado.panel = true; $("lista").hidden = true; $("fuentes").scrollTop = 0; $("fue-cerrar").focus();
};
$("fue-cerrar").onclick = cerrarPaneles;
// [/quitar-si-solo]

// teclas: con un panel abierto son del panel (no mueven al caminante)
addEventListener("keydown", (e) => {
  if (!estado.panel) return;
  e.stopImmediatePropagation();
  const visor = $("gal-visor");
  if (e.key === "Escape") { if (!visor.hidden) visor.hidden = true; else cerrarPaneles(); }
  else if (!visor.hidden && e.key === "ArrowRight") verImagen(galeria.actual + 1);
  else if (!visor.hidden && e.key === "ArrowLeft") verImagen(galeria.actual - 1);
}, true);
addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLButtonElement && e.code === "Space") return;       // el espacio sobre un botón lo pulsa
  if (e.code === "KeyM") ponerModo("maqueta");
  if (e.code === "KeyC") ponerModo("caminar");
  if (e.code === "KeyP") ponerModo("paseo");
  if (estado.modo === "paseo" && estado.paseo) {
    if (e.code === "ArrowRight") $("paseo-sig").click();
    if (e.code === "ArrowLeft") $("paseo-ant").click();
    if (e.code === "Space") { e.preventDefault(); pausarPaseo(); }
  }
});

async function iniciar() {
  fondo();
  entorno = new THREE.PMREMGenerator(render).fromScene(new RoomEnvironment(), 0.04).texture;
  requestAnimationFrame(cuadro);
  if (SOLO) document.documentElement.classList.add("una-version");
  await ponerVersion(versionInicial());
  window.__centro = { camara, estado, ponerModo, ponerVersion, irA, enfocar, irParada, render, escena, orbita, modoSol, ponerSol, posicionSol, modoCirc,
    get caminante() { return caminante; }, get version() { return v; } };
}

iniciar().catch((e) => {
  console.error(e);
  $("carga-texto").textContent = "No se pudo cargar el modelo: " + e.message;
});
