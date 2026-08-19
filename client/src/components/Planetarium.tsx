/** Orbit Room: sky first, console second. */
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import Papa from "papaparse";
import { CalendarDays, ChevronDown, Compass, Crosshair, FileUp, MapPin, RotateCcw, Sparkles } from "lucide-react";
import "./orbit-room.css";

type Mode = "equatorial" | "horizontal";
type Star = { ra: number; dec: number; mag: number; ci: number | null };
type Runtime = { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; controls: OrbitControls; group: THREE.Group; horizon: THREE.GridHelper; points: THREE.Points | null; frame: number };

const R = 1000;
const HERO = "/manus-storage/orbit-room-hero_c6dc226b.jpg";
const ATLAS = "/manus-storage/orbit-room-atlas_dc9ec6ee.jpg";
const HORIZON = "/manus-storage/orbit-room-horizon_c4e22355.jpg";
const MARK = "/manus-storage/orbit-room-mark_e482673f.png";

const DEMO: Star[] = [
  {ra:6.752477,dec:-16.716116,mag:-1.44,ci:.009},{ra:6.399199,dec:-52.695661,mag:-.62,ci:.15},{ra:14.261021,dec:19.18241,mag:-.05,ci:1.23},{ra:18.615649,dec:38.783689,mag:.03,ci:0},{ra:5.278155,dec:45.997991,mag:.08,ci:.8},{ra:5.242298,dec:-8.20164,mag:.13,ci:-.03},{ra:7.655033,dec:5.225,mag:.38,ci:.42},{ra:1.628571,dec:-57.236753,mag:.46,ci:-.16},{ra:5.919529,dec:7.407064,mag:.5,ci:1.85},{ra:14.063724,dec:-60.373039,mag:.61,ci:-.23},{ra:19.846389,dec:8.868322,mag:.77,ci:.22},{ra:12.443304,dec:-63.099092,mag:.77,ci:-.24},{ra:4.598677,dec:16.509302,mag:.85,ci:1.54},{ra:13.419883,dec:-11.161322,mag:.98,ci:-.24},{ra:16.490128,dec:-26.431946,mag:1.06,ci:1.83},{ra:7.755263,dec:28.026199,mag:1.14,ci:1},{ra:22.960848,dec:-29.622236,mag:1.16,ci:.09},{ra:20.690532,dec:45.280338,mag:1.25,ci:.09},{ra:10.13953,dec:11.967209,mag:1.35,ci:-.09},{ra:2.530301,dec:89.264109,mag:1.98,ci:.6},{ra:5.418851,dec:6.349703,mag:1.64,ci:-.22},{ra:5.603559,dec:-1.201919,mag:1.69,ci:-.18},{ra:5.679313,dec:-1.942573,mag:1.74,ci:-.19},{ra:9.459792,dec:-8.658603,mag:1.98,ci:1.44}
];

const rad = (deg: number) => deg * Math.PI / 180;
const mod = (n: number, m: number) => ((n % m) + m) % m;
const nowInput = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const equatorial = (ra: number, dec: number) => new THREE.Vector3(R * Math.cos(rad(dec)) * Math.cos(ra * Math.PI / 12), R * Math.sin(rad(dec)), R * Math.cos(rad(dec)) * Math.sin(ra * Math.PI / 12));
function gmst(date: Date) { const jd = date.getTime() / 86400000 + 2440587.5, jd0 = Math.floor(jd - .5) + .5, h = (jd - jd0) * 24, d = jd0 - 2451545, t = (jd - 2451545) / 36525; return mod(6.697375 + .065709824279 * d + 1.0027379 * h + .0000258 * t * t, 24); }
function horizontal(ra: number, decD: number, date: Date, latD: number, lonD: number) { const lat = rad(latD), dec = rad(decD), hour = (mod(gmst(date) + lonD / 15 - ra, 24) * Math.PI) / 12, alt = Math.asin(THREE.MathUtils.clamp(Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(hour), -1, 1)), az = mod(Math.atan2(-Math.sin(hour), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(hour)), Math.PI * 2), c = Math.cos(alt); return new THREE.Vector3(R * c * Math.sin(az), R * Math.sin(alt), -R * c * Math.cos(az)); }
function starTexture() { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); if (!x) return new THREE.Texture(); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(.14, "rgba(255,255,255,.98)"); g.addColorStop(.42, "rgba(255,255,255,.24)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function starColor(bv: number | null, mag: number) { const t = THREE.MathUtils.clamp((bv ?? .65) / 2.1, 0, 1), hot = new THREE.Color(0x9ec7ff), white = new THREE.Color(0xfff4dc), cool = new THREE.Color(0xffb36b), c = new THREE.Color(); if (t < .45) c.lerpColors(hot, white, t / .45); else c.lerpColors(white, cool, (t - .45) / .55); return c.multiplyScalar(THREE.MathUtils.lerp(.45, 1, THREE.MathUtils.clamp((6.4 - mag) / 5.4, 0, 1))); }
function parseRows(rows: unknown[]) { return rows.reduce<Star[]>((list, row) => { if (!row || typeof row !== "object") return list; const normalized = Object.fromEntries(Object.entries(row as Record<string, unknown>).map(([key, value]) => [key.trim().toLowerCase(), value])); const ra = Number(normalized.ra), dec = Number(normalized.dec), mag = Number(normalized.mag), ci = normalized.ci === "" || normalized.ci === undefined ? null : Number(normalized.ci); if (Number.isFinite(ra) && Number.isFinite(dec) && Number.isFinite(mag)) list.push({ra, dec, mag, ci: Number.isFinite(ci) ? ci : null}); return list; }, []); }
function Label({ children }: { children: React.ReactNode }) { return <span className="instrument-label">{children}</span>; }

export default function Planetarium() {
  const host = useRef<HTMLDivElement>(null), runtime = useRef<Runtime | null>(null), texture = useRef<THREE.Texture | null>(null);
  const [stars, setStars] = useState<Star[]>(DEMO), [catalog, setCatalog] = useState("内蔵デモ星表"), [mode, setMode] = useState<Mode>("equatorial"), [max, setMax] = useState(6), [date, setDate] = useState(nowInput), [lat, setLat] = useState(35.6812), [lon, setLon] = useState(139.7671), [status, setStatus] = useState("観測装置を初期化中");
  const count = useMemo(() => stars.filter((s) => s.mag <= max).length, [stars, max]);

  const paint = useCallback(() => {
    const app = runtime.current; if (!app) return;
    if (app.points) { app.group.remove(app.points); app.points.geometry.dispose(); if (Array.isArray(app.points.material)) app.points.material.forEach((material) => material.dispose()); else app.points.material.dispose(); }
    const instant = new Date(date), activeHorizontal = mode === "horizontal" && Number.isFinite(instant.getTime()), positions: number[] = [], colors: number[] = [];
    stars.forEach((s) => { if (s.mag > max) return; const p = activeHorizontal ? horizontal(s.ra, s.dec, instant, lat, lon) : equatorial(s.ra, s.dec), c = starColor(s.ci, s.mag); positions.push(p.x, p.y, p.z); colors.push(c.r, c.g, c.b); });
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3)); geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    app.points = new THREE.Points(geometry, new THREE.PointsMaterial({size: activeHorizontal ? 7.5 : 6.5, sizeAttenuation: false, vertexColors: true, map: texture.current ?? undefined, transparent: true, alphaTest: .02, depthWrite: false, blending: THREE.AdditiveBlending})); app.group.add(app.points); app.horizon.visible = activeHorizontal;
    setStatus(activeHorizontal ? `${positions.length / 3} 星を表示 · ${lat.toFixed(3)}°N / ${lon.toFixed(3)}°E` : `${positions.length / 3} 星を表示 · J2000.0 赤道座標`);
  }, [date, lat, lon, max, mode, stars]);

  useEffect(() => { const el = host.current; if (!el) return; const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true}); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.domElement.className = "sky-canvas"; el.appendChild(renderer.domElement); const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, .1, 2000); camera.position.set(0,0,1); const controls = new OrbitControls(camera, renderer.domElement); controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = .055; controls.minDistance = controls.maxDistance = 1; controls.rotateSpeed = -.28; const group = new THREE.Group(); scene.add(group); const horizon = new THREE.GridHelper(680, 18, 0x1e5a82, 0x12263e); horizon.position.y = -1; horizon.visible = false; scene.add(horizon); texture.current = starTexture(); const app: Runtime = {renderer,scene,camera,controls,group,horizon,points:null,frame:0}; runtime.current = app; const resize = () => { const rect = el.getBoundingClientRect(); renderer.setSize(rect.width, rect.height, false); camera.aspect = rect.width / Math.max(rect.height, 1); camera.updateProjectionMatrix(); }; const observer = new ResizeObserver(resize); observer.observe(el); resize(); const animate = () => { app.frame = requestAnimationFrame(animate); controls.update(); renderer.render(scene,camera); }; animate(); return () => { cancelAnimationFrame(app.frame); observer.disconnect(); controls.dispose(); renderer.dispose(); el.removeChild(renderer.domElement); runtime.current = null; }; }, []);
  useEffect(() => { paint(); }, [paint]);
  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; if (!file) return; setStatus(`${file.name} を解析中`); Papa.parse<Record<string, unknown>>(file, {header:true, skipEmptyLines:true, complete:(result) => { const parsed = parseRows(result.data); if (!parsed.length) { setStatus("有効な ra・dec・mag 列を読み取れませんでした"); return; } setStars(parsed); setCatalog(file.name); }, error:() => setStatus("CSVの読込みに失敗しました")}); };
  const reset = () => { const app = runtime.current; if (!app) return; app.camera.position.set(0,0,1); app.controls.target.set(0,0,0); app.controls.update(); };

  return <main className="observatory-shell" style={{backgroundImage:`linear-gradient(90deg,rgba(2,6,23,.92) 0%,rgba(2,6,23,.43) 43%,rgba(2,6,23,.26) 100%),url(${HERO})`}}>
    <div ref={host} className="sky-host" aria-label="操作可能な天球"/><div className="ambient-grid" aria-hidden="true"/>
    <section className="instrument-console" aria-label="観測設定">
      <header className="console-header"><div className="brand-lockup"><img src={MARK} alt="Orbit Room" className="brand-mark"/><div><p className="section-kicker">HYG / THREE.JS</p><h1>Orbit Room</h1></div></div><p className="console-copy">実在星を、ここから見上げる。</p></header><div className="rule"/>
      <div className="control-block atlas-block" style={{backgroundImage:`linear-gradient(90deg,rgba(8,17,32,.95),rgba(8,17,32,.71)),url(${ATLAS})`}}><div className="block-heading"><Label>CATALOG</Label><span className="catalog-count">{stars.length.toLocaleString("ja-JP")} RECORDS</span></div><label className="file-control"><FileUp size={15}/><span>{catalog}</span><ChevronDown size={14}/><input type="file" accept=".csv,text/csv" onChange={chooseFile} aria-label="HYG CSVを読み込む"/></label><p className="field-note">CSVは端末内で処理され、外部には送信されません。</p></div>
      <div className="control-block"><Label>COORDINATE FRAME</Label><div className="segmented-control"><button className={mode === "equatorial" ? "active" : ""} onClick={() => setMode("equatorial")}>赤経・赤緯</button><button className={mode === "horizontal" ? "active" : ""} onClick={() => setMode("horizontal")}>日時・地点</button></div></div>
      <div className="control-block"><div className="label-row"><Label>LIMITING MAGNITUDE</Label><output>{max.toFixed(1)} MAG</output></div><input className="magnitude-range" type="range" min="2" max="6" step=".5" value={max} onChange={(e) => setMax(Number(e.target.value))}/><div className="range-labels"><span>明るい</span><span>暗い</span></div></div>
      {mode === "horizontal" && <div className="control-block observer-controls"><div className="block-heading"><Label>OBSERVER</Label><MapPin size={14}/></div><label className="stacked-field"><span>観測時刻（ローカル）</span><div className="input-with-icon"><CalendarDays size={14}/><input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)}/></div></label><div className="coordinate-row"><label className="stacked-field"><span>緯度 N</span><input type="number" min="-90" max="90" step=".0001" value={lat} onChange={(e) => setLat(Number(e.target.value))}/></label><label className="stacked-field"><span>経度 E</span><input type="number" min="-180" max="180" step=".0001" value={lon} onChange={(e) => setLon(Number(e.target.value))}/></label></div><button className="time-button" onClick={() => setDate(nowInput())}>現在時刻に合わせる</button></div>}
      <div className="console-actions"><button className="observe-button" onClick={paint}><Crosshair size={16}/>観測を更新</button><button className="reset-button" onClick={reset} aria-label="視点を戻す"><RotateCcw size={16}/></button></div><footer className="console-status"><Sparkles size={14}/><span>{status}</span></footer>
    </section>
    <div className="top-readout"><span className="readout-dot"/><span>LIVE SKY</span><span className="readout-divider">/</span><span>{count.toLocaleString("ja-JP")} STARS</span></div>
    <aside className="horizon-card" style={{backgroundImage:`linear-gradient(90deg,rgba(2,6,23,.94),rgba(2,6,23,.54)),url(${HORIZON})`}}><Compass size={18}/><div><Label>ORIENTATION</Label><p>{mode === "horizontal" ? "北は画面下方の方位リングで確認できます" : "視点をドラッグして全天を探索"}</p></div></aside><button className="compass-button" onClick={reset} aria-label="北向きの視点へ戻す"><span>N</span><i/></button>
  </main>;
}
