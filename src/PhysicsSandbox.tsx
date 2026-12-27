import { createElement, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { createDefaultSandboxProject, parseSandboxProject } from "./sandboxProject";
import type { SandboxDisplayObject, SandboxMechanicalObject, SandboxObjectKind, SandboxProject, SandboxRow, SandboxView } from "./sandboxProject";
import katex from "katex";
import { AlertTriangle, Download, Eye, EyeOff, Minus, Pause, Play, Plus, RotateCcw, Save, Sparkles, Trash2, Upload } from "lucide-react";

type Language = "ID" | "EN";
type Row = SandboxRow;
type MathfieldLike = HTMLElement & {value:string;getValue:(format?:"ascii-math"|"latex")=>string;insert:(value:string,options?:unknown)=>boolean;position:number;lastOffset:number};
type EquationInput = HTMLInputElement | MathfieldLike;
export type Vars = Record<string,number>;
type EditorTab = "equations" | "objects" | "examples" | "graph";
type ObjectKind = SandboxObjectKind;
type MechanicalObject = SandboxMechanicalObject;
export type Node = { kind:"num"; n:number } | { kind:"var"; name:string } | { kind:"unary"; op:string; child:Node } | { kind:"binary"; op:string; a:Node; b:Node } | { kind:"call"; name:string; args:Node[] };
export type Compiled = { id:number; text:string; target:"y(x)"|"x(t)"|"y(t)"|"scalar"; root:Node; error?:string };
type Motion = { x:number;y:number;vx:number;vy:number;ax:number;ay:number;speed:number;acceleration:number;energy:number;potential:number;mechanical:number;momentum:number;force:number;weight:number };

const allowedFunctions = new Set(["sin","cos","tan","asin","acos","atan","atan2","sec","csc","cot","sinh","cosh","tanh","sqrt","cbrt","abs","exp","ln","log","log2","log10","min","max","floor","ceil","round","sign","mod","clamp","hypot","int","sum","prod","diff","frac"]);
const copy = {
 ID:{title:"Physimus Sandbox",subtitle:"Ruang eksperimen persamaan mekanika",hint:"Buat persamaan sendiri. Bentuk kurva atau lintasan benda, jalankan waktu, dan amati besaran fisik yang muncul.",math:"Ekspresi matematika",delete:"Hapus",hide:"Sembunyikan",show:"Tampilkan",gravity:"Gravitasi",amplitude:"Amplitudo A",initialSpeed:"Kecepatan awal v₀",angularSpeed:"Kecepatan sudut ω",stiffness:"Konstanta pegas k",phase:"Sudut/fase θ (rad)",add:"Tambah persamaan",play:"Jalankan",pause:"Jeda",reset:"Reset",time:"Waktu",duration:"Durasi (s)",mass:"Massa (kg)",object:"Objek",grid:"Grid",axes:"Sumbu",trail:"Jejak",velocity:"Vektor kecepatan",acceleration:"Vektor percepatan",force:"Vektor gaya",energy:"Besaran energi",labels:"Label",view:"Rentang grafik",xmin:"x minimum",xmax:"x maksimum",ymin:"y minimum",ymax:"y maksimum",examples:"Contoh cepat",syntax:"Sintaks",syntaxText:"+, −, ×, ÷, pangkat, kurung; sin, cos, tan, asin, acos, atan; sqrt, cbrt, abs, exp, ln, log, log2, floor, ceil, round, min, max, clamp, hypot; int(f,x) = integral akumulasi 0→x; int(f,x,a,b) = integral tentu; sum(f,i,a,b); prod(f,i,a,b) = produk berindeks; diff(f,x); θ, ω, α, β, γ, δ, ε, φ, ψ, μ, σ, ρ, λ, τ, π. Gunakan * untuk perkalian yang eksplisit. LaTeX langsung: \\frac{a}{b}, \\sqrt{x}, x^{2}, v_{x}, \\sin(x). Sudut dalam radian.",status:"Validasi model",ok:"Persamaan lolos uji sintaks dan kestabilan pada titik sampel. Ini belum membuktikan kesesuaian dimensi atau semua hukum fisika; pastikan model dan satuan SI konsisten.",bad:"Persamaan memiliki kesalahan sintaks, ketidaksesuaian dimensi SI, atau nilai tidak hingga/tidak stabil. Periksa satuan dan model.",empty:"Tambahkan persamaan di panel kiri untuk mulai menggambar.",inspector:"Arahkan kursor ke grafik untuk membaca koordinat.",motion:"Analisis gerak langsung",notMotion:"Tambahkan x(t) dan/atau y(t) untuk membentuk objek bergerak.",parametric:"Lintasan parametrik",function:"Kurva y = f(x)",particle:"Partikel",ball:"Bola",cart:"Kereta",satellite:"Satelit",rocket:"Roket",export:"Ekspor CSV",zoom:"Zoom",noBackend:"Berjalan lokal di browser; tidak ada data yang dikirim ke backend.",warning:"Turunan dihitung dengan beda hingga pusat. Pemeriksaan dimensi dan penegakan semua hukum fisika belum otomatis; periksa konsistensi satuan dan model.",tabEquations:"Persamaan",tabObjects:"Objek mekanika",tabExamples:"Contoh",tabGraph:"Grafik",variables:"Variabel persamaan",noVariables:"Variabel yang digunakan persamaan akan muncul di sini.",addObject:"Tambah objek",objectPosition:"Posisi objek",objectMass:"Massa",objectRadius:"Jari-jari / ukuran",objectSpring:"Konstanta pegas",objectAngle:"Sudut",enabled:"Tampil",objectNames:{box:"Kotak / balok",circle:"Lingkaran",spring:"Pegas",rope:"Tali",pulley:"Katrol",wheel:"Roda",beam:"Batang",ramp:"Bidang miring",pendulum:"Bandul",mass:"Balok massa"},panHint:"Seret grafik untuk menggeser. Gunakan roda mouse untuk zoom."},
 EN:{title:"Physimus Sandbox",subtitle:"A mechanics equation playground",hint:"Create your own equations. Shape a curve or an object's trajectory, run time, and inspect the physical quantities that emerge.",math:"Mathematical expressions",delete:"Delete",hide:"Hide",show:"Show",gravity:"Gravity g",amplitude:"Amplitude A",initialSpeed:"Initial speed v₀",angularSpeed:"Angular speed ω",stiffness:"Spring constant k",phase:"Angle/phase θ (rad)",add:"Add equation",play:"Run",pause:"Pause",reset:"Reset",time:"Time",duration:"Duration (s)",mass:"Mass (kg)",object:"Object",grid:"Grid",axes:"Axes",trail:"Trail",velocity:"Velocity vector",acceleration:"Acceleration vector",force:"Force vector",energy:"Energy quantities",labels:"Labels",view:"Graph range",xmin:"x minimum",xmax:"x maximum",ymin:"y minimum",ymax:"y maximum",examples:"Quick examples",syntax:"Syntax",syntaxText:"+, −, ×, ÷, powers, parentheses; sin, cos, tan, asin, acos, atan; sqrt, cbrt, abs, exp, ln, log, log2, floor, ceil, round, min, max, clamp, hypot; int(f,x) = accumulation from 0 to x; int(f,x,a,b) = definite integral; sum(f,i,a,b); prod(f,i,a,b) = indexed product; diff(f,x); θ, ω, α, β, γ, δ, ε, φ, ψ, μ, σ, ρ, λ, τ, π. Use * for explicit multiplication. Direct LaTeX input: \\frac{a}{b}, \\sqrt{x}, x^{2}, v_{x}, \\sin(x). Angles are in radians.",status:"Model validation",ok:"Expressions pass syntax and numerical-stability checks at sampled points. This does not prove dimensional consistency or compliance with every physics law; check the model and SI units.",bad:"Syntax errors, SI dimensional mismatches, or non-finite/unstable values were found. Check units and the model.",empty:"Add an equation in the left panel to start plotting.",inspector:"Move the pointer over the graph to inspect coordinates.",motion:"Live motion analysis",notMotion:"Add x(t) and/or y(t) to create a moving object.",parametric:"Parametric trajectory",function:"Curve y = f(x)",particle:"Particle",ball:"Ball",cart:"Cart",satellite:"Satellite",rocket:"Rocket",export:"Export CSV",zoom:"Zoom",noBackend:"Runs locally in your browser; no data is sent to a backend.",warning:"Derivatives use central finite differences. Dimensional analysis and enforcement of all physics laws are not automatic; check model and unit consistency.",tabEquations:"Equations",tabObjects:"Mechanics objects",tabExamples:"Examples",tabGraph:"Graph",variables:"Equation variables",noVariables:"Variables used in the equations will appear here.",addObject:"Add object",objectPosition:"Object position",objectMass:"Mass",objectRadius:"Radius / size",objectSpring:"Spring constant",objectAngle:"Angle",enabled:"Visible",objectNames:{box:"Box / block",circle:"Circle",spring:"Spring",rope:"Rope",pulley:"Pulley",wheel:"Wheel",beam:"Beam",ramp:"Inclined plane",pendulum:"Pendulum",mass:"Mass block"},panHint:"Drag the graph to pan. Use the mouse wheel to zoom."}
};

export function tokenize(source:string):string[] {
 const aliases:[RegExp,string][]=[
  [/\\(?:theta|vartheta)\b/gi,"theta"],[/\\omega\b/gi,"omega"],[/\\alpha\b/gi,"alpha"],[/\\beta\b/gi,"beta"],[/\\gamma\b/gi,"gamma"],[/\\delta\b/gi,"delta"],[/\\(?:epsilon|varepsilon)\b/gi,"epsilon"],[/\\(?:phi|varphi)\b/gi,"phi"],[/\\psi\b/gi,"psi"],[/\\mu\b/gi,"mu"],[/\\pi\b/gi,"pi"],[/\\rho\b/gi,"rho"],[/\\lambda\b/gi,"lambda"],[/\\Sigma\b/g,"sum"],[/\\sigma\b/gi,"sigma"],[/\\sin\b/gi,"sin"],[/\\cos\b/gi,"cos"],[/\\tan\b/gi,"tan"],[/\\ln\b/gi,"ln"],[/\\log\b/gi,"log"],[/\\exp\b/gi,"exp"],[/\\min\b/gi,"min"],[/\\max\b/gi,"max"],[/\\tau\b/gi,"tau"],[/\\nu\b/gi,"nu"],[/\\xi\b/gi,"xi"],[/\\sum\b/gi,"sum"],[/\\prod\b/gi,"prod"],[/\\int\b/gi,"int"],[/\\frac\b/gi,"frac"],[/\\(?:cdot|times)\b/gi,"*"],[/\\div\b/gi,"/"],
  [/[θϑ]/g,"theta"],[/[ωΩ]/g,"omega"],[/α/g,"alpha"],[/β/g,"beta"],[/[γΓ]/g,"gamma"],[/[δΔ]/g,"delta"],[/[εϵ]/g,"epsilon"],[/ζ/g,"zeta"],[/η/g,"eta"],[/κ/g,"kappa"],[/λ/g,"lambda"],[/μ/g,"mu"],[/ν/g,"nu"],[/ξ/g,"xi"],[/π/g,"pi"],[/ρ/g,"rho"],[/[σς]/g,"sigma"],[/τ/g,"tau"],[/[φϕ]/g,"phi"],[/χ/g,"chi"],[/ψ/g,"psi"],[/[Σ∑]/g,"sum"],[/∏/g,"prod"],[/∫/g,"int"],[/[×·]/g,"*"],[/÷/g,"/"],[/−/g,"-"]
 ];
 source=source
  .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g,"frac($1,$2)")
  .replace(/\\sqrt\s*\{([^{}]+)\}/g,"sqrt($1)")
  .replace(/\\cbrt\s*\{([^{}]+)\}/g,"cbrt($1)")
  .replace(/\\mathrm\s*\{([a-zA-Z]+)\}/g,"$1")
  .replace(/\\(?:left|right)\b/g,"")
  .replace(/\b([a-zA-Z]+)_\{([a-zA-Z0-9]+)\}/g,"$1_$2")
  .replace(/\^\{([^{}]+)\}/g,"^($1)");
 source=aliases.reduce((value,[pattern,replacement])=>value.replace(pattern,replacement),source);
 const superscripts:Record<string,string>={"⁰":"^0","¹":"^1","²":"^2","³":"^3","⁴":"^4","⁵":"^5","⁶":"^6","⁷":"^7","⁸":"^8","⁹":"^9"};
 const subscripts:Record<string,string>={"₀":"_0","₁":"_1","₂":"_2","₃":"_3","₄":"_4","₅":"_5","₆":"_6","₇":"_7","₈":"_8","₉":"_9"};
 source=source.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,char=>superscripts[char]??char).replace(/[₀₁₂₃₄₅₆₇₈₉]/g,char=>subscripts[char]??char).replace(/\b([a-zA-Z]+)_([0-9]+)\b/g,"$1$2").replace(/\b(v|a|F|p|r|E|f)_([xyz])\b/gi,"$1$2");
 const tokens:string[]=[];
 const re=/\s*([0-9]+(?:\.[0-9]*)?(?:e[+-]?[0-9]+)?|\.[0-9]+(?:e[+-]?[0-9]+)?|[a-zA-Z_][a-zA-Z0-9_]*|\*\*|[+\-*/^(),])/gy;
 let pos=0;
 while(pos<source.length){
  re.lastIndex=pos;const match=re.exec(source);
  if(!match)throw new Error("Karakter tidak dikenal: "+source[pos]);
  const raw=match[1],normal=raw.toLowerCase();
  // Adjacent two-letter identifiers are treated as implicit multiplication (F=ma),
  // while constants, Greek names, functions and longer custom identifiers stay intact.
  if(normal==="mgh")tokens.push("m","g","h");else if(new Set(["ma","mv","mg","vt","at","kx","xy"]).has(normal))tokens.push(raw[0],raw[1]);
  else tokens.push(raw);
  pos=re.lastIndex;
 }
 const out:string[]=[];
 const isEnd=(v:string)=>/^([0-9]|\.)/.test(v)||/^[a-z_]/i.test(v)||v===")";
 const isStart=(v:string)=>/^([0-9]|\.)/.test(v)||/^[a-z_]/i.test(v)||v==="(";
 for(const token of tokens){
  const previous=out[out.length-1];
  const call=previous&&allowedFunctions.has(previous.toLowerCase())&&token==="(";
  if(previous&&isEnd(previous)&&isStart(token)&&!call)out.push("*");
  out.push(token==="**"?"^":token);
 }
 return out;
}
export function parse(source:string):Node {
 const tokens=tokenize(source);let i=0;const peek=()=>tokens[i];const take=()=>tokens[i++];
 const need=(token:string)=>{if(take()!==token)throw new Error("Diharapkan "+token);};
 const primary=():Node=>{
  const token=take();if(!token)throw new Error("Ekspresi belum lengkap");
  if(token==="("){const n=add();need(")");return n;}
  if(/^([0-9]|\.)/.test(token))return {kind:"num",n:Number(token)};
  if(/^[a-z_]/i.test(token)){
   const functionName=token.toLowerCase();
   if(allowedFunctions.has(functionName)){need("(");const args:Node[]=[];if(peek()!==")"){args.push(add());while(peek()===","){take();args.push(add());}}need(")");const validArgs=(functionName==="min"||functionName==="max"||functionName==="hypot")?args.length>=2:functionName==="atan2"||functionName==="mod"?args.length===2:functionName==="clamp"?args.length===3:functionName==="int"?(args.length===2||args.length===4):functionName==="sum"||functionName==="prod"?args.length===4:functionName==="diff"||functionName==="frac"?args.length===2:args.length===1;if(!validArgs)throw new Error("Jumlah argumen "+functionName+" tidak sesuai");if((functionName==="int"||functionName==="sum"||functionName==="prod"||functionName==="diff")&&args[1]?.kind!=="var")throw new Error("Variabel operator harus berupa simbol, misalnya x atau i");return {kind:"call",name:functionName,args};}
   return {kind:"var",name:token};
  }
  throw new Error("Token tidak valid: "+token);
 };
 const power=():Node=>{const a=primary();if(peek()==="^"){take();return {kind:"binary",op:"^",a,b:unary()};}return a;};
 const unary=():Node=>{if(peek()==="+"||peek()==="-"){const op=take();return {kind:"unary",op,child:unary()};}return power();};
 const mul=():Node=>{let n=unary();while(peek()==="*"||peek()==="/"){const op=take();n={kind:"binary",op,a:n,b:unary()};}return n;};
 const add=():Node=>{let n=mul();while(peek()==="+"||peek()==="-"){const op=take();n={kind:"binary",op,a:n,b:mul()};}return n;};
 const root=add();if(i!==tokens.length)throw new Error("Bagian ekspresi tidak terbaca");return root;
}
export function calc(n:Node,v:Vars):number {
 if(n.kind==="num")return n.n;
 if(n.kind==="var")return n.name==="pi"?Math.PI:n.name==="e"?Math.E:(v[n.name]??Number.NaN);
 if(n.kind==="unary"){const q=calc(n.child,v);return n.op==="-"?-q:q;}
 if(n.kind==="binary"){const a=calc(n.a,v),b=calc(n.b,v);if(n.op==="+")return a+b;if(n.op==="-")return a-b;if(n.op==="*")return a*b;if(n.op==="/")return b===0?NaN:a/b;return Math.pow(a,b);}
 if(n.name==="int"){
  const [integrand,indexNode,lowerNode,upperNode]=n.args;
  if(indexNode.kind!=="var")return NaN;
  const lower=n.args.length===2?0:calc(lowerNode,v),upper=n.args.length===2?(v[indexNode.name]??0):calc(upperNode,v),steps=200;
  if(!Number.isFinite(lower)||!Number.isFinite(upper)||Math.abs(upper-lower)>1e6)return NaN;
  if(lower===upper)return 0;
  const dx=(upper-lower)/steps;let total=calc(integrand,{...v,[indexNode.name]:lower})+calc(integrand,{...v,[indexNode.name]:upper});
  for(let i=1;i<steps;i++){const value=calc(integrand,{...v,[indexNode.name]:lower+i*dx});if(!Number.isFinite(value)||Math.abs(value)>1e12)return NaN;total+=(i%2===0?2:4)*value;}
  return total*dx/3;
 }
 if(n.name==="sum"){
  const [expression,indexNode,lowerNode,upperNode]=n.args;
  if(indexNode.kind!=="var")return NaN;
  const lower=calc(lowerNode,v),upper=calc(upperNode,v);
  if(!Number.isFinite(lower)||!Number.isFinite(upper)||Math.abs(upper-lower)>10000)return NaN;
  const lo=Math.ceil(lower),hi=Math.floor(upper);
  if(hi<lo)return 0;
  if(hi-lo>10000)return NaN;
  let total=0;for(let i=lo;i<=hi;i++){const value=calc(expression,{...v,[indexNode.name]:i});if(!Number.isFinite(value))return NaN;total+=value;}
  return total;
 }
 if(n.name==="prod"){
  const [expression,indexNode,lowerNode,upperNode]=n.args;
  if(indexNode.kind!=="var")return NaN;
  const lower=calc(lowerNode,v),upper=calc(upperNode,v);
  if(!Number.isFinite(lower)||!Number.isFinite(upper)||Math.abs(upper-lower)>1000)return NaN;
  const lo=Math.ceil(lower),hi=Math.floor(upper);
  if(hi<lo)return 1;
  if(hi-lo>1000)return NaN;
  let total=1;
  for(let i=lo;i<=hi;i++){
   const value=calc(expression,{...v,[indexNode.name]:i});
   if(!Number.isFinite(value)||Math.abs(value)>1e12)return NaN;
   total*=value;
   if(!Number.isFinite(total)||Math.abs(total)>1e12)return NaN;
  }
  return total;
 }
 if(n.name==="diff"){
  const [expression,indexNode]=n.args;if(indexNode.kind!=="var")return NaN;
  const at=v[indexNode.name]??0,h=1e-5*Math.max(1,Math.abs(at));
  return (calc(expression,{...v,[indexNode.name]:at+h})-calc(expression,{...v,[indexNode.name]:at-h}))/(2*h);
 }
 const a=n.args.map(x=>calc(x,v)),q=a[0];
 switch(n.name){case "sin":return Math.sin(q);case "cos":return Math.cos(q);case "tan":return Math.tan(q);case "asin":return Math.asin(q);case "acos":return Math.acos(q);case "atan":return Math.atan(q);case "sec":return 1/Math.cos(q);case "csc":return 1/Math.sin(q);case "cot":return 1/Math.tan(q);case "sinh":return Math.sinh(q);case "cosh":return Math.cosh(q);case "tanh":return Math.tanh(q);case "sqrt":return Math.sqrt(q);case "cbrt":return Math.cbrt(q);case "abs":return Math.abs(q);case "exp":return Math.exp(q);case "ln":return Math.log(q);case "log":case "log10":return Math.log10(q);case "log2":return Math.log2(q);case "min":return Math.min(...a);case "max":return Math.max(...a);case "hypot":return Math.hypot(...a);case "floor":return Math.floor(q);case "ceil":return Math.ceil(q);case "round":return Math.round(q);case "sign":return Math.sign(q);case "atan2":return Math.atan2(a[0],a[1]);case "mod":return a[1]===0?NaN:((a[0]%a[1])+a[1])%a[1];case "clamp":return Math.max(a[1],Math.min(a[2],a[0]));case "frac":return a[1]===0?NaN:a[0]/a[1];default:return NaN;}
}
export function compile(rows:Row[]):Compiled[]{
 return rows.filter(r=>r.enabled&&r.text.trim()).map(row=>{
  try{
   const source=row.text.trim();
   const graph=source.match(/^(y\s*\(x\)\s*=|y\s*=|x\s*\(t\)\s*=|y\s*\(t\)\s*=)\s*(.+)$/i);
   if(graph){
    const lhs=graph[1].replace(/\s/g,"").toLowerCase();
    return {id:row.id,text:row.text,target:lhs==="x(t)="?"x(t)":lhs==="y(t)="?"y(t)":"y(x)",root:parse(graph[2])};
   }
   const scalar=source.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
   if(scalar)return {id:row.id,text:row.text,target:"scalar" as const,root:parse(scalar[2])};
   throw new Error("Gunakan y=..., x(t)=..., y(t)=..., atau persamaan skalar seperti F=ma");
  }catch(e){return {id:row.id,text:row.text,target:"scalar" as const,root:{kind:"num",n:0} as Node,error:e instanceof Error?e.message:"Syntax error"};}
 });
}
function collectVariables(node:Node,result:Set<string>){
 if(node.kind==="var"){result.add(node.name);return;}
 if(node.kind==="unary"){collectVariables(node.child,result);return;}
 if(node.kind==="binary"){collectVariables(node.a,result);collectVariables(node.b,result);return;}
 if(node.kind==="call"){if(["int","sum","prod","diff"].includes(node.name)&&node.args[1]?.kind==="var"){collectVariables(node.args[0],result);node.args.slice(2).forEach(child=>collectVariables(child,result));return;}node.args.forEach(child=>collectVariables(child,result));}
}
function variableDefaults(name:string){
 const defaults:Record<string,number>={m:1,mass:1,m1:2,m2:1,g:9.81,a:1,A:2,v:3,v0:5,v1:0,v2:0,u1:6,u2:0,omega:1,omega0:0,omega_d:3,k:10,theta:Math.PI/4,r:3,e:1,mu:.2,mu_s:.4,mu_k:.2,w:10,f:10,F:10,G:6.6743e-11,h:2,L:2,I:2,c:1,beta:.15,s:4,dx:4,delta_t:.25,N:20,sigma:1,alpha:1,phi:0,lambda:1,tau:4,p:1,J:1,H:1,P:1,x_s:.2};
 return defaults[name]??1;
}
function variableDescription(name:string,language:Language){
 const labels:Record<string,{id:string;en:string;unit:string}>={m:{id:"Massa",en:"Mass",unit:"kg"},g:{id:"Gravitasi",en:"Gravity",unit:"m/s²"},a:{id:"Percepatan",en:"Acceleration",unit:"m/s²"},A:{id:"Amplitudo",en:"Amplitude",unit:"m"},v:{id:"Kecepatan",en:"Velocity",unit:"m/s"},v0:{id:"Kecepatan awal",en:"Initial velocity",unit:"m/s"},omega:{id:"Kecepatan sudut",en:"Angular velocity",unit:"rad/s"},omega0:{id:"Kecepatan sudut awal",en:"Initial angular velocity",unit:"rad/s"},omega_d:{id:"Frekuensi sudut teredam",en:"Damped angular frequency",unit:"rad/s"},alpha:{id:"Percepatan sudut",en:"Angular acceleration",unit:"rad/s²"},k:{id:"Konstanta pegas",en:"Spring constant",unit:"N/m"},theta:{id:"Sudut / fase",en:"Angle / phase",unit:"rad"},r:{id:"Jari-jari",en:"Radius",unit:"m"},x_s:{id:"Simpangan pegas",en:"Spring displacement",unit:"m"},e:{id:"Restitusi",en:"Restitution",unit:"—"},mu:{id:"Koefisien gesek",en:"Friction coefficient",unit:"—"},mu_s:{id:"Koefisien gesek statis",en:"Static friction coefficient",unit:"—"},mu_k:{id:"Koefisien gesek kinetis",en:"Kinetic friction coefficient",unit:"—"},w:{id:"Berat",en:"Weight",unit:"N"},f:{id:"Gaya",en:"Force",unit:"N"},h:{id:"Ketinggian",en:"Height",unit:"m"},F:{id:"Gaya",en:"Force",unit:"N"},G:{id:"Konstanta gravitasi universal",en:"Universal gravitational constant",unit:"N·m²/kg²"},L:{id:"Panjang",en:"Length",unit:"m"},I:{id:"Momen inersia",en:"Moment of inertia",unit:"kg·m²"},c:{id:"Koefisien redaman",en:"Damping coefficient",unit:"kg/s"},beta:{id:"Koefisien redaman relatif",en:"Damping rate",unit:"s⁻¹"},vx:{id:"Komponen kecepatan x",en:"x-velocity component",unit:"m/s"},vy:{id:"Komponen kecepatan y",en:"y-velocity component",unit:"m/s"},ax:{id:"Komponen percepatan x",en:"x-acceleration component",unit:"m/s²"},ay:{id:"Komponen percepatan y",en:"y-acceleration component",unit:"m/s²"},Fx:{id:"Komponen gaya x",en:"x-force component",unit:"N"},Fy:{id:"Komponen gaya y",en:"y-force component",unit:"N"},m1:{id:"Massa benda 1",en:"Mass of body 1",unit:"kg"},m2:{id:"Massa benda 2",en:"Mass of body 2",unit:"kg"},u1:{id:"Kecepatan awal benda 1",en:"Initial velocity of body 1",unit:"m/s"},u2:{id:"Kecepatan awal benda 2",en:"Initial velocity of body 2",unit:"m/s"},v1:{id:"Kecepatan akhir benda 1",en:"Final velocity of body 1",unit:"m/s"},v2:{id:"Kecepatan akhir benda 2",en:"Final velocity of body 2",unit:"m/s"},J:{id:"Impuls",en:"Impulse",unit:"N·s"},tau:{id:"Torsi",en:"Torque",unit:"N·m"},P:{id:"Daya",en:"Power",unit:"W"},p:{id:"Momentum linear",en:"Linear momentum",unit:"kg·m/s"},H:{id:"Momentum sudut",en:"Angular momentum",unit:"kg·m²/s"}};
 const item=labels[name];
 return item?{label:language==="ID"?item.id:item.en,unit:item.unit}:{label:name,unit:language==="ID"?"nilai bebas":"custom"};
}


function variableLatex(name:string){
 const greek:Record<string,string>={theta:"\\theta",omega:"\\omega",alpha:"\\alpha",beta:"\\beta",gamma:"\\gamma",delta:"\\delta",epsilon:"\\varepsilon",phi:"\\phi",psi:"\\psi",mu:"\\mu",pi:"\\pi",sigma:"\\sigma",rho:"\\rho",lambda:"\\lambda",nu:"\\nu",xi:"\\xi",tau:"\\tau"};
 if(greek[name])return greek[name];
 if(name==="sum"||name==="sumsymbol")return "\\sum";
 const component=name.match(/^(v|a|F|p|r|E|f)([xyz])$/);
 if(component)return component[1]+"_{"+component[2]+"}";
 const namedSub=name.match(/^([a-zA-Z]+)_([a-zA-Z0-9]+(?:_[a-zA-Z0-9]+)*)$/);
 if(namedSub)return (greek[namedSub[1]]??namedSub[1])+"_{"+namedSub[2]+"}";
 const numericSub=name.match(/^([a-zA-Z]+)(\\d+)$/);
 if(numericSub)return (greek[numericSub[1]]??numericSub[1])+"_{"+numericSub[2]+"}";
 return name.length===1?name:"\\mathrm{"+name+"}";
}

function readLatexGroup(source:string,start:number):{value:string;next:number}{
 let i=start;
 while(i<source.length&&/\s/.test(source[i]))i++;
 if(source[i]!=="{"){
  let end=i;
  while(end<source.length&&!/[\s_^]/.test(source[end]))end++;
  return {value:source.slice(i,end),next:end};
 }
 let depth=0;
 for(let j=i;j<source.length;j++){
  if(source[j]==="{")depth++;
  else if(source[j]==="}"){
   depth--;
   if(depth===0)return {value:source.slice(i+1,j),next:j+1};
  }
 }
 throw new Error("Kurung kurawal LaTeX belum lengkap");
}
function latexExpressionToAscii(source:string):string{
 let out="",i=0;
 const commands:Record<string,string>={
  theta:"theta",vartheta:"theta",omega:"omega",alpha:"alpha",beta:"beta",gamma:"gamma",
  delta:"delta",epsilon:"epsilon",varepsilon:"epsilon",phi:"phi",varphi:"phi",psi:"psi",
  mu:"mu",sigma:"sigma",rho:"rho",lambda:"lambda",nu:"nu",xi:"xi",tau:"tau",pi:"pi",
  sin:"sin",cos:"cos",tan:"tan",arcsin:"asin",arccos:"acos",arctan:"atan",
  sinh:"sinh",cosh:"cosh",tanh:"tanh",ln:"ln",log:"log",exp:"exp",
  cdot:"*",times:"*",div:"/",pm:"+",mp:"-",leq:"<=",geq:">=",neq:"!=",infty:"infinity"
 };
 while(i<source.length){
  const ch=source[i];
  if(ch==="\\"){
   const match=source.slice(i+1).match(/^[a-zA-Z]+/);
   if(!match){i++;if(source[i]===","||source[i]===";"||source[i]==="!")i++;continue;}
   const name=match[0];i+=name.length+1;
   if(name==="left"||name==="right"||name==="displaystyle"||name==="textstyle"||name==="quad"||name==="qquad")continue;
   if(name==="frac"){
    const top=readLatexGroup(source,i),bottom=readLatexGroup(source,top.next);
    out+="("+latexExpressionToAscii(top.value)+")/("+latexExpressionToAscii(bottom.value)+")";i=bottom.next;continue;
   }
   if(name==="sqrt"||name==="cbrt"){
    let index="";if(source[i]==="["){const end=source.indexOf("]",i);if(end>i){index=source.slice(i+1,end);i=end+1;}}
    const body=readLatexGroup(source,i);
    out+=(index==="3"?"cbrt(":"sqrt(")+latexExpressionToAscii(body.value)+")";i=body.next;continue;
   }
   if(name==="mathrm"||name==="operatorname"||name==="text"){
    const body=readLatexGroup(source,i);out+=body.value.replace(/[^a-zA-Z0-9_]/g,"");i=body.next;continue;
   }
   if(name==="int"||name==="sum"||name==="prod"){out+=name;continue;}
   out+=commands[name]??name;continue;
  }
  if(ch==="_"||ch==="^"){
   const op=ch,body=readLatexGroup(source,i+1),value=latexExpressionToAscii(body.value);
   out+=op==="^"?"^("+value+")":"_"+value;i=body.next;continue;
  }
  if(ch==="{"){out+="(";i++;continue;}
  if(ch==="}"){out+=")";i++;continue;}
  if(ch==="\n"||ch==="\r"||ch==="\t"||ch==="\u00a0"){out+=" ";i++;continue;}
  if(ch==="\u2062"||ch==="\u2061"){i++;continue;}
  if(ch==="−"){out+="-";i++;continue;}
  if(ch==="×"){out+="*";i++;continue;}
  if(ch==="÷"){out+="/";i++;continue;}
  out+=ch;i++;
 }
 return out.replace(/\s+/g," ").trim();
}
function mathLiveToExpression(ascii:string,latex:string):string{
 const source=latex||ascii;
 const findOperator=(name:"int"|"sum"|"prod")=>source.indexOf("\\"+name);
 for(const name of ["int","sum","prod"] as const){
  const at=findOperator(name);if(at<0)continue;
  const prefix=source.slice(0,at),afterOperator=at+name.length+1;
  let cursor=afterOperator,lower="",upper="";
  while(cursor<source.length&&/\s/.test(source[cursor]))cursor++;
  if(source[cursor]==="_"){const group=readLatexGroup(source,cursor+1);lower=group.value;cursor=group.next;}
  while(cursor<source.length&&/\s/.test(source[cursor]))cursor++;
  if(source[cursor]==="^"){const group=readLatexGroup(source,cursor+1);upper=group.value;cursor=group.next;}
  const tail=source.slice(cursor);
  if(name==="int"){
   const differential=tail.match(/\\,?\s*(?:\\mathrm\s*\{\s*d\s*\}|d)\s*([a-zA-Z])\s*$/);
   if(!differential)break;
   const body=tail.slice(0,differential.index).trim(),variable=differential[1];
   const args=lower&&upper?","+variable+","+latexExpressionToAscii(lower)+","+latexExpressionToAscii(upper):","+variable;
   return prefix+"int("+latexExpressionToAscii(body)+args+")";
  }
  const assignment=lower.match(/^\s*([a-zA-Z][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
  if(!assignment||!upper)break;
  const body=tail.trim(),variable=assignment[1],start=latexExpressionToAscii(assignment[2]),end=latexExpressionToAscii(upper);
  return prefix+name+"("+latexExpressionToAscii(body)+","+variable+","+start+","+end+")";
 }
 const derivativeSource=source.replace(/\\mathrm\s*\{\s*d\s*\}/g,"d").replace(/\\partial/g,"d");
 const derivative=derivativeSource.match(/^\s*\\frac\s*\{\s*d\s*\}\s*\{\s*d\s*([a-zA-Z])\s*\}\s*(.*)$/);
 if(derivative)return "diff("+latexExpressionToAscii(derivative[2])+","+derivative[1]+")";
 const simple=ascii?.trim();
 if(simple)return simple;
 return latexExpressionToAscii(source);
}
function equationToLatex(source:string){
 const clean=source.trim();
 // MathLive mounts before the student types. Empty and partial expressions are valid editor states.
 if(!clean)return "";
 const target=clean.match(/^(y\s*\(x\)\s*=|y\s*=|x\s*\(t\)\s*=|y\s*\(t\)\s*=)\s*(.+)$/i);
 const assignment=!target?clean.match(/^([a-zA-Z_][a-zA-Z0-9_]*(?:\s*\([^)]*\))?)\s*=\s*(.+)$/):null;
 const lhs=target?target[1].replace(/\s/g,"").replace(/([xy])\(/g,"$1\\left(").replace(/\)/g,"\\right)"):assignment?variableLatex(assignment[1].replace(/\s/g,""))+"=":"";
 const expression=target?target[2]:assignment?assignment[2]:clean;
 if(!expression.trim())return lhs;
 let root:Node;
 try{root=parse(expression);}catch{return clean;}
 const render=(node:Node):string=>{
  if(node.kind==="num")return String(node.n);
  if(node.kind==="var")return variableLatex(node.name);
  if(node.kind==="unary")return node.op==="-"?"-\\left("+render(node.child)+"\\right)":render(node.child);
  if(node.kind==="binary"){
   if(node.op==="/")return "\\frac{"+render(node.a)+"}{"+render(node.b)+"}";
   if(node.op==="^")return "{"+render(node.a)+"}^{"+render(node.b)+"}";
   if(node.op==="*")return render(node.a)+"\\,\\cdot\\,"+render(node.b);
   return "\\left("+render(node.a)+node.op+render(node.b)+"\\right)";
  }
  const name=node.name;
  if(name==="frac")return "\\frac{"+render(node.args[0])+"}{"+render(node.args[1])+"}";
  if(name==="sqrt")return "\\sqrt{"+render(node.args[0])+"}";
  if(name==="cbrt")return "\\sqrt[3]{"+render(node.args[0])+"}";
  if(name==="abs")return "\\left|"+render(node.args[0])+"\\right|";
  if(name==="floor")return "\\left\\lfloor "+render(node.args[0])+"\\right\\rfloor";
  if(name==="ceil")return "\\left\\lceil "+render(node.args[0])+"\\right\\rceil";
  if(name==="int"){
   const variable=variableLatex((node.args[1] as Extract<Node,{kind:"var"}>).name);
   return node.args.length===2?"\\int_{0}^{"+variable+"} "+render(node.args[0])+"\\,d"+variable:"\\int_{"+render(node.args[2])+"}^{"+render(node.args[3])+"} "+render(node.args[0])+"\\,d"+variable;
  }
  if(name==="sum"||name==="prod"){
   const variable=variableLatex((node.args[1] as Extract<Node,{kind:"var"}>).name);
   const operator=name==="sum"?"\\sum":"\\prod";
   return operator+"_{"+variable+"="+render(node.args[2])+"}^{"+render(node.args[3])+"} "+render(node.args[0]);
  }
  if(name==="diff"){
   const variable=variableLatex((node.args[1] as Extract<Node,{kind:"var"}>).name);
   return "\\frac{d}{d"+variable+"}\\left("+render(node.args[0])+"\\right)";
  }
  const operators:Record<string,string>={sin:"\\sin",cos:"\\cos",tan:"\\tan",asin:"\\arcsin",acos:"\\arccos",atan:"\\arctan",atan2:"\\operatorname{atan2}",sec:"\\sec",csc:"\\csc",cot:"\\cot",sinh:"\\sinh",cosh:"\\cosh",tanh:"\\tanh",ln:"\\ln",log:"\\log",log2:"\\log_2",log10:"\\log",exp:"\\exp",min:"\\min",max:"\\max",hypot:"\\operatorname{hypot}",floor:"\\lfloor",ceil:"\\lceil",round:"\\operatorname{round}",mod:"\\operatorname{mod}",clamp:"\\operatorname{clamp}",cbrt:"\\sqrt[3]"};
  return (operators[name]??("\\operatorname{"+name+"}"))+"\\left("+node.args.map(render).join(", ")+"\\right)";
 };
 return lhs+render(root);
}
const scalarVariableUnits:Record<string,string>={m:"kg",mass:"kg",m1:"kg",m2:"kg",g:"m/s^2",a:"m/s^2",accel:"m/s^2",ax:"m/s^2",ay:"m/s^2",A:"m",v:"m/s",v0:"m/s",vx:"m/s",vy:"m/s",u:"m/s",u1:"m/s",u2:"m/s",v1:"m/s",v2:"m/s",Fx:"N",Fy:"N",F:"N",N:"N",w:"N",f_k:"N",f_s:"N",f_s_max:"N",F_d:"N",F_g:"N",F_c:"N",omega:"rad/s",omega0:"rad/s",omega_d:"rad/s",alpha:"rad/s^2",k:"N/m",theta:"rad",phi:"rad",r:"m",h:"m",x:"m",x0:"m",x_s:"m",L:"m",d:"m",s:"m",dx:"m",t:"s",T:"s",delta_t:"s",I:"kg\\,m^2",c:"kg/s",beta:"1/s",G:"N\\,m^2/kg^2",p:"kg\\,m/s",J:"N\\,s",H:"kg\\,m^2/s",tau:"N\\,m",P:"W",K_rot:"J",E_k:"J",E_p:"J",E_m:"J",U_s:"J",W_net:"J"};
function substitutedAstLatex(node:Node,vars:Vars):string{
 const num=(value:number)=>Number.isFinite(value)?Number(value.toPrecision(6)).toString():"\\text{undefined}";
 if(node.kind==="num")return num(node.n);
 if(node.kind==="var"){
  if(node.name==="pi")return "\\pi";
  if(node.name==="e")return "e";
  const value=vars[node.name];
  if(Number.isFinite(value)){const unit=scalarVariableUnits[node.name];return "\\left("+num(value)+(unit?"\\,\\mathrm{"+unit+"}":"")+"\\right)";}
  return variableLatex(node.name);
 }
 if(node.kind==="unary")return node.op==="-"?"-\\left("+substitutedAstLatex(node.child,vars)+"\\right)":substitutedAstLatex(node.child,vars);
 if(node.kind==="binary"){
  const a=substitutedAstLatex(node.a,vars),b=substitutedAstLatex(node.b,vars);
  if(node.op==="/")return "\\frac{"+a+"}{"+b+"}";
  if(node.op==="^")return "{"+a+"}^{"+b+"}";
  if(node.op==="*")return "\\left("+a+"\\right)\\cdot\\left("+b+"\\right)";
  return "\\left("+a+node.op+b+"\\right)";
 }
 const a=node.args.map(value=>substitutedAstLatex(value,vars)),name=node.name;
 if(name==="frac")return "\\frac{"+a[0]+"}{"+a[1]+"}";
 if(name==="abs")return "\\left|"+a[0]+"\\right|";
 if(name==="cbrt")return "\\sqrt[3]{"+a[0]+"}";
 if(name==="floor")return "\\left\\lfloor "+a[0]+"\\right\\rfloor";
 if(name==="ceil")return "\\left\\lceil "+a[0]+"\\right\\rceil";
 if(name==="int"){
  const variable=node.args[1].kind==="var"?variableLatex(node.args[1].name):"x";
  const upperValue=node.args.length===2?vars[(node.args[1] as Extract<Node,{kind:"var"}>).name]:NaN;
  const upperLatex=node.args.length===2&&Number.isFinite(upperValue)?num(upperValue):variable;
  return node.args.length===2?"\\int_{0}^{"+upperLatex+"} "+a[0]+"\\,d"+variable:"\\int_{"+a[2]+"}^{"+a[3]+"} "+a[0]+"\\,d"+variable;
 }
 if(name==="sum"||name==="prod"){
  const variable=node.args[1].kind==="var"?variableLatex(node.args[1].name):"i";
  const operator=name==="sum"?"\\sum":"\\prod";
  return operator+"_{"+variable+"="+a[2]+"}^{"+a[3]+"} "+a[0];
 }
 if(name==="diff"){
  const variable=node.args[1].kind==="var"?variableLatex(node.args[1].name):"x";
  return "\\frac{d}{d"+variable+"}\\left("+a[0]+"\\right)";
 }
 const operators:Record<string,string>={sin:"\\sin",cos:"\\cos",tan:"\\tan",asin:"\\arcsin",acos:"\\arccos",atan:"\\arctan",sec:"\\sec",csc:"\\csc",cot:"\\cot",sinh:"\\sinh",cosh:"\\cosh",tanh:"\\tanh",sqrt:"\\sqrt",cbrt:"\\sqrt[3]",abs:"\\operatorname{abs}",exp:"\\exp",ln:"\\ln",log:"\\log",log2:"\\log_2",log10:"\\log",min:"\\min",max:"\\max",floor:"\\lfloor",ceil:"\\lceil",round:"\\operatorname{round}",atan2:"\\operatorname{atan2}",hypot:"\\operatorname{hypot}",mod:"\\operatorname{mod}",clamp:"\\operatorname{clamp"};
 return (operators[name]??("\\operatorname{"+name+"}"))+"\\left("+a.join(", ")+"\\right)";
}
type Dimension=[number,number,number]; // [mass, length, time]
const variableDimensions:Record<string,Dimension>={
 m:[1,0,0],mass:[1,0,0],g:[0,1,-2],a:[0,1,-2],accel:[0,1,-2],
 A:[0,1,0],x:[0,1,0],x0:[0,1,0],h:[0,1,0],r:[0,1,0],d:[0,1,0],s:[0,1,0],L:[0,1,0],
 v:[0,1,-1],v0:[0,1,-1],vx:[0,1,-1],vy:[0,1,-1],u:[0,1,-1],u1:[0,1,-1],u2:[0,1,-1],v1:[0,1,-1],v2:[0,1,-1],
 omega:[0,0,-1],theta:[0,0,0],phi:[0,0,0],mu:[0,0,0],e:[0,0,0],
 k:[1,0,-2],F:[1,1,-2],f:[1,1,-2],N:[1,1,-2],w:[1,1,-2],Fx:[1,1,-2],Fy:[1,1,-2],f_k:[1,1,-2],f_s:[1,1,-2],f_s_max:[1,1,-2],F_d:[1,1,-2],F_g:[1,1,-2],F_c:[1,1,-2],p:[1,1,-1],J:[1,1,-1],I:[1,2,0],H:[1,2,-1],
 alpha:[0,0,-2],tau:[1,2,-2],W:[1,2,-2],E:[1,2,-2],P:[1,2,-3],K_rot:[1,2,-2],E_k:[1,2,-2],E_p:[1,2,-2],E_m:[1,2,-2],U_s:[1,2,-2],W_net:[1,2,-2],
 delta_t:[0,0,1],t:[0,0,1],m1:[1,0,0],m2:[1,0,0],dx:[0,1,0],x_s:[0,1,0],T:[0,0,1],ax:[0,1,-2],ay:[0,1,-2],G:[-1,3,-2],c:[1,0,-1],beta:[0,0,-1],omega_d:[0,0,-1],omega0:[0,0,-1],mu_s:[0,0,0],mu_k:[0,0,0]
};
function addDimension(a:Dimension,b:Dimension):Dimension{return [a[0]+b[0],a[1]+b[1],a[2]+b[2]];}
function subtractDimension(a:Dimension,b:Dimension):Dimension{return [a[0]-b[0],a[1]-b[1],a[2]-b[2]];}
function scaleDimension(a:Dimension,factor:number):Dimension{return [a[0]*factor,a[1]*factor,a[2]*factor];}
function isZeroDimensionNode(node:Node):boolean{
 return node.kind==="num"&&node.n===0;
}
function sameDimension(a:Dimension,b:Dimension):boolean{
 return a.every((value,index)=>Math.abs(value-b[index])<1e-9);
}
export function dimensionOf(node:Node):Dimension|null{
 const zero:Dimension=[0,0,0];
 if(node.kind==="num")return zero;
 if(node.kind==="var")return node.name==="pi"||node.name==="e"?zero:variableDimensions[node.name]??null;
 if(node.kind==="unary")return dimensionOf(node.child);
 if(node.kind==="binary"){
  const a=dimensionOf(node.a),b=dimensionOf(node.b);if(!a||!b)return null;
  if(node.op==="*" )return addDimension(a,b);
  if(node.op==="/")return subtractDimension(a,b);
  if(node.op==="^"){
   if(b.some(value=>Math.abs(value)>1e-9)||node.b.kind!=="num")return null;
   return scaleDimension(a,node.b.n);
  }
  if(node.op==="+"||node.op==="-"){
   // Zero is dimension-polymorphic: x(t)=0 is a valid initial condition.
   if(isZeroDimensionNode(node.a))return b;
   if(isZeroDimensionNode(node.b))return a;
  }
  return sameDimension(a,b)?a:null;
 }
 const name=node.name,args=node.args,dims=args.map(dimensionOf);
 if(name==="abs"||name==="floor"||name==="ceil"||name==="round")return dims[0]??null;
 if(name==="sign")return dims[0]?zero:null;
 if(name==="frac"&&dims[0]&&dims[1])return subtractDimension(dims[0],dims[1]);
 if(name==="sqrt"&&dims[0])return scaleDimension(dims[0],.5);
 if(name==="cbrt"&&dims[0])return scaleDimension(dims[0],1/3);
 if(name==="int"&&dims[0]&&args[1]?.kind==="var"&&variableDimensions[args[1].name])return addDimension(dims[0],variableDimensions[args[1].name]);
 if(name==="sum")return dims[0]??null;
 if(name==="prod")return dims[0]?.every(value=>Math.abs(value)<1e-9)?zero:null;
 if(name==="diff"&&dims[0]&&args[1]?.kind==="var"&&variableDimensions[args[1].name])return subtractDimension(dims[0],variableDimensions[args[1].name]);
 if(name==="atan2"){
  const first=dims[0],second=dims[1];
  return first&&second&&first.every((value,index)=>Math.abs(value-second[index])<1e-9)?zero:null;
 }
 if(["sin","cos","tan","asin","acos","atan","sec","csc","cot","sinh","cosh","tanh","exp","ln","log","log2","log10"].includes(name)){
  return dims.every(dimension=>dimension?.every(value=>Math.abs(value)<1e-9))?zero:null;
 }
 if(["min","max","hypot","clamp","mod"].includes(name)){
  const first=dims[0];return first&&dims.every(dimension=>dimension&&dimension.every((value,index)=>Math.abs(value-first[index])<1e-9))?first:null;
 }
 return null;
}
function hasDimensionConflict(node:Node):boolean{
 if(node.kind==="num"||node.kind==="var")return false;
 if(node.kind==="unary")return hasDimensionConflict(node.child);
 if(node.kind==="binary"){
  if(hasDimensionConflict(node.a)||hasDimensionConflict(node.b))return true;
  const a=dimensionOf(node.a),b=dimensionOf(node.b);
  if((node.op==="+"||node.op==="-")&&a&&b&&!sameDimension(a,b)&&!isZeroDimensionNode(node.a)&&!isZeroDimensionNode(node.b))return true;
  if(node.op==="^"&&b&&b.some(value=>Math.abs(value)>1e-9))return true;
  return false;
 }
 if(node.args.some(hasDimensionConflict))return true;
 const dims=node.args.map(dimensionOf);
 const dimensionless=(d:Dimension|null)=>!!d&&d.every(value=>Math.abs(value)<1e-9);
 if(["sin","cos","tan","asin","acos","atan","sec","csc","cot","sinh","cosh","tanh","exp","ln","log","log2","log10"].includes(node.name)){
  return !!dims[0]&&!dimensionless(dims[0]);
 }
 if(node.name==="atan2"&&dims[0]&&dims[1])return !sameDimension(dims[0],dims[1]);
 if(["min","max","hypot","clamp","mod"].includes(node.name)){
  const known=dims.filter((d):d is Dimension=>!!d);
  return known.some(d=>!sameDimension(d,known[0]));
 }
 return false;
}
export type EquationDimensionStatus="valid"|"invalid"|"unverified";
export function equationDimensionStatus(item:Compiled):EquationDimensionStatus{
 if(hasDimensionConflict(item.root))return "invalid";
 const rhs=dimensionOf(item.root);
 let lhs:Dimension|null=null;
 if(item.target!=="scalar")lhs=[0,1,0];
 else{
  const match=item.text.trim().match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=/);
  if(match)lhs=variableDimensions[match[1]]??null;
 }
 if(!lhs||!rhs)return "unverified";
 // The literal zero is valid for any physical dimension (e.g. y(t)=0).
 if(isZeroDimensionNode(item.root))return "valid";
 return sameDimension(lhs,rhs)?"valid":"invalid";
}
export function equationDimensionIssue(item:Compiled):boolean{
 return equationDimensionStatus(item)==="invalid";
}
function dimensionUnitLatex(dimension:Dimension|null):string{
 if(!dimension)return "";
 const [m,l,t]=dimension;
 const key=dimension.map(value=>Math.round(value*1000)/1000).join(",");
 const known:Record<string,string>={
  "0,0,0":"","1,0,0":"\\mathrm{kg}","0,1,0":"\\mathrm{m}","0,0,1":"\\mathrm{s}",
  "0,1,-1":"\\mathrm{m/s}","0,1,-2":"\\mathrm{m/s^2}","1,1,-2":"\\mathrm{N}",
  "1,2,-2":"\\mathrm{J}","1,1,-1":"\\mathrm{kg\\,m/s}","1,0,-1":"\\mathrm{kg/s}",
  "1,0,-2":"\\mathrm{N/m}","0,0,-1":"\\mathrm{rad/s}","0,0,-2":"\\mathrm{rad/s^2}",
  "1,2,-3":"\\mathrm{W}","1,2,-1":"\\mathrm{kg\\,m^2/s}","-1,3,-2":"\\mathrm{N\\,m^2/kg^2}"
 };
 if(Object.prototype.hasOwnProperty.call(known,key))return known[key];
 const units:[string,number][]=[["kg",m],["m",l],["s",t]];
 const numerator=units.filter(([,power])=>power>1e-9).map(([unit,power])=>power===1?unit:unit+"^{"+power+"}");
 const denominator=units.filter(([,power])=>power< -1e-9).map(([unit,power])=>unit+"^{"+(-power)+"}");
 if(!numerator.length&&!denominator.length)return "";
 return "\\,\\mathrm{"+(numerator.length?numerator.join("\\,"):"1")+(denominator.length?"/"+denominator.join("\\,"):"")+"}";
}
function scalarSubstitutionLatex(row:Row,compiled:Compiled,vars:Vars,value:number):string{
 const lhs=row.text.match(/^\s*([^=]+)=/)?.[1]?.trim()??"y";
 const expression=substitutedAstLatex(compiled.root,vars);
 const result=Number.isFinite(value)?Number(value.toPrecision(6)).toString():"\\text{undefined}";
 const unit=dimensionUnitLatex(dimensionOf(compiled.root));
 return variableLatex(lhs)+"="+expression+"="+result+unit;
}

type EquationSuggestion={title:string;description:string;insert:string;trigger:string};
function equationSuggestions(source:string,language:Language):EquationSuggestion[]{
 const trimmed=source.trimEnd();
 const symbol=trimmed.slice(-1);
 const match=trimmed.match(/(\\?[a-zA-Z]+)$/);
 const rawToken=match?.[1]??"";
 const token=symbol==="∫"?"int":symbol==="Σ"||symbol==="∑"?"sum":symbol==="∏"?"prod":rawToken.replace(/^\\/,"").toLowerCase();
 if(!token)return [];
 const labels=language==="ID";
 const greek:Record<string,{latex:string;id:string;en:string}>={
  theta:{latex:"\\theta",id:"Theta",en:"Theta"},omega:{latex:"\\omega",id:"Omega",en:"Omega"},
  alpha:{latex:"\\alpha",id:"Alpha",en:"Alpha"},beta:{latex:"\\beta",id:"Beta",en:"Beta"},
  gamma:{latex:"\\gamma",id:"Gamma",en:"Gamma"},delta:{latex:"\\delta",id:"Delta",en:"Delta"},
  epsilon:{latex:"\\varepsilon",id:"Epsilon",en:"Epsilon"},zeta:{latex:"\\zeta",id:"Zeta",en:"Zeta"},
  eta:{latex:"\\eta",id:"Eta",en:"Eta"},kappa:{latex:"\\kappa",id:"Kappa",en:"Kappa"},
  phi:{latex:"\\phi",id:"Phi",en:"Phi"},psi:{latex:"\\psi",id:"Psi",en:"Psi"},
  mu:{latex:"\\mu",id:"Mu",en:"Mu"},sigma:{latex:"\\sigma",id:"Sigma",en:"Sigma"},
  rho:{latex:"\\rho",id:"Rho",en:"Rho"},lambda:{latex:"\\lambda",id:"Lambda",en:"Lambda"},
  tau:{latex:"\\tau",id:"Tau",en:"Tau"},pi:{latex:"\\pi",id:"Pi",en:"Pi"},
  nu:{latex:"\\nu",id:"Nu",en:"Nu"},xi:{latex:"\\xi",id:"Xi",en:"Xi"},chi:{latex:"\\chi",id:"Chi",en:"Chi"}
 };
 const make=(title:string,description:string,insert:string,trigger:string):EquationSuggestion=>({title,description,insert,trigger});
 const suggestions:EquationSuggestion[]=[];
 const trigger=rawToken||symbol;
 const addGreek=(name:string)=>{const item=greek[name];if(item)suggestions.push(make((labels?"Simbol ":"Symbol ")+item[labels?"id":"en"],item.latex,name,trigger));};
 if(token==="frac"||("fraction".startsWith(token)&&token.length>=3)){suggestions.push(make(labels?"Pecahan / rasio":"Fraction / ratio","\\frac{a}{b}","frac(a, b)",trigger));return suggestions;}
 if(token==="int"||("integral".startsWith(token)&&token.length>=3)){
  suggestions.push(make(labels?"Integral akumulasi dari 0 ke x":"Accumulation integral from 0 to x","\\int_0^x f(u)\\,du","int(u^2, u, 0, x)",trigger));
  suggestions.push(make(labels?"Integral tentu":"Definite integral","\\int_a^b f(x)\\,dx","int(x^2, x, 0, 1)",trigger));
  return suggestions;
 }
 if(token==="sum"||token==="sigma"||token==="sig"||("summation".startsWith(token)&&token.length>=3)){
  if(token==="sigma"||token==="sig")addGreek("sigma");
  suggestions.push(make(labels?"Operator sigma / penjumlahan":"Sigma summation operator","\\sum_{i=1}^{n}f(i)","sum(i^2, i, 1, 5)",trigger));
  return suggestions;
 }
 if(token==="prod"||("product".startsWith(token)&&token.length>=3)){
  suggestions.push(make(labels?"Operator produk":"Product operator","\\prod_{i=1}^{n}f(i)","prod(i, i, 1, 5)",trigger));
  return suggestions;
 }
 if(token==="diff"||("derivative".startsWith(token)&&token.length>=3)){
  suggestions.push(make(labels?"Turunan numerik":"Numerical derivative","\\frac{d}{dx}f(x)","diff(x^2, x)",trigger));
  return suggestions;
 }
 for(const name of Object.keys(greek))if(token.length>=2&&name.startsWith(token))addGreek(name);
 const functions:Record<string,{latex:string;insert:string}>={
  sin:{latex:"\\sin(x)",insert:"sin(x)"},cos:{latex:"\\cos(x)",insert:"cos(x)"},tan:{latex:"\\tan(x)",insert:"tan(x)"},
  asin:{latex:"\\arcsin(x)",insert:"asin(x)"},acos:{latex:"\\arccos(x)",insert:"acos(x)"},atan:{latex:"\\arctan(x)",insert:"atan(x)"},
  sec:{latex:"\\sec(x)",insert:"sec(x)"},csc:{latex:"\\csc(x)",insert:"csc(x)"},cot:{latex:"\\cot(x)",insert:"cot(x)"},
  sinh:{latex:"\\sinh(x)",insert:"sinh(x)"},cosh:{latex:"\\cosh(x)",insert:"cosh(x)"},tanh:{latex:"\\tanh(x)",insert:"tanh(x)"},
  sqrt:{latex:"\\sqrt{x}",insert:"sqrt(x)"},cbrt:{latex:"\\sqrt[3]{x}",insert:"cbrt(x)"},abs:{latex:"\\left|x\\right|",insert:"abs(x)"},
  exp:{latex:"e^x",insert:"exp(x)"},ln:{latex:"\\ln(x)",insert:"ln(x)"},log:{latex:"\\log_{10}(x)",insert:"log(x)"},log2:{latex:"\\log_2(x)",insert:"log2(x)"},
  floor:{latex:"\\lfloor x\\rfloor",insert:"floor(x)"},ceil:{latex:"\\lceil x\\rceil",insert:"ceil(x)"},round:{latex:"\\operatorname{round}(x)",insert:"round(x)"},
  min:{latex:"\\min(a,b)",insert:"min(x, y)"},max:{latex:"\\max(a,b)",insert:"max(x, y)"},atan2:{latex:"\\operatorname{atan2}(y,x)",insert:"atan2(y, x)"},
  hypot:{latex:"\\operatorname{hypot}(x,y)",insert:"hypot(x, y)"},clamp:{latex:"\\operatorname{clamp}(x,a,b)",insert:"clamp(x, 0, 1)"},
  mod:{latex:"x\\bmod y",insert:"mod(x, y)"},sign:{latex:"\\operatorname{sign}(x)",insert:"sign(x)"}
 };
 if(functions[token])suggestions.push(make((labels?"Fungsi ":"Function ")+token,functions[token].latex,functions[token].insert,trigger));
 else if(token.length>=2)for(const [name,item] of Object.entries(functions))if(name.startsWith(token))suggestions.push(make((labels?"Fungsi ":"Function ")+name,item.latex,item.insert,trigger));
 return suggestions.slice(0,8);
}
function acceptSuggestion(source:string,suggestion:EquationSuggestion){
 const trimmed=source.trimEnd();
 const suffix=trimmed.endsWith("∫")?"∫":trimmed.endsWith("Σ")?"Σ":trimmed.endsWith("∑")?"∑":trimmed.endsWith("∏")?"∏":suggestion.trigger;
 if(!trimmed.endsWith(suffix))return source+suggestion.insert;
 return trimmed.slice(0,-suffix.length)+suggestion.insert+source.slice(trimmed.length);
}
function motionAt(list:Compiled[],t:number,vars:Vars):Motion|null {
 const m=vars.m;
 const fx=list.find(q=>q.target==="x(t)"&&!q.error),fy=list.find(q=>q.target==="y(t)"&&!q.error);if(!fx&&!fy)return null;
 const at=(time:number)=>({x:fx?calc(fx.root,{...vars,x:0,t:time}):time,y:fy?calc(fy.root,{...vars,x:0,t:time}):0});
 const h=.001,p=at(t),a=at(t-h),b=at(t+h);const vx=(b.x-a.x)/(2*h),vy=(b.y-a.y)/(2*h),ax=(b.x-2*p.x+a.x)/(h*h),ay=(b.y-2*p.y+a.y)/(h*h);
 const energy=.5*m*(vx*vx+vy*vy),potential=m*vars.g*p.y;
 const result={x:p.x,y:p.y,vx,vy,ax,ay,speed:Math.hypot(vx,vy),acceleration:Math.hypot(ax,ay),energy,potential,mechanical:energy+potential,momentum:m*Math.hypot(vx,vy),force:m*Math.hypot(ax,ay),weight:m*vars.g};
 return Object.values(result).every(Number.isFinite)&&Object.values(result).every(q=>Math.abs(q)<1e6)?result:null;
}
function arrow(ctx:CanvasRenderingContext2D,x1:number,y1:number,x2:number,y2:number,color:string,label?:string){const a=Math.atan2(y2-y1,x2-x1);ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2.7;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.beginPath();ctx.moveTo(x2,y2);ctx.lineTo(x2-10*Math.cos(a-.45),y2-10*Math.sin(a-.45));ctx.lineTo(x2-10*Math.cos(a+.45),y2-10*Math.sin(a+.45));ctx.closePath();ctx.fill();if(label){ctx.font="700 13px DM Sans";ctx.lineWidth=3;ctx.strokeStyle=getComputedStyle(ctx.canvas).getPropertyValue("--plot-bg").trim()||"#fff";ctx.strokeText(label,x2+7,y2-7);ctx.fillStyle=color;ctx.fillText(label,x2+7,y2-7);}}

const sandboxLatexCache=new Map<string,string>();
function renderSandboxLatex(value:string){const cached=sandboxLatexCache.get(value);if(cached)return cached;let html:string;try{html=katex.renderToString(value,{throwOnError:false,strict:"ignore",trust:false});}catch{html="<span class=\"math-render-error\">LaTeX error</span>";}if(sandboxLatexCache.size>=500){const first=sandboxLatexCache.keys().next().value;if(first!==undefined)sandboxLatexCache.delete(first);}sandboxLatexCache.set(value,html);return html;}
function SandboxMath({value}:{value:string}){const html=useMemo(()=>renderSandboxLatex(value),[value]);return <span className="sandbox-example-math" dangerouslySetInnerHTML={{__html:html}}/>;}

function localizedSandboxError(message:string|undefined,language:Language):string {
 if(!message)return "";
 if(language==="ID")return message;
 const rules:[RegExp,string][]=[
  [/^Diharapkan (.+)$/,"Expected $1"],
  [/^Ekspresi belum lengkap$/,"Incomplete expression"],
  [/^Jumlah argumen (.+) tidak sesuai$/,"Incorrect number of arguments for $1"],
  [/^Variabel operator harus berupa simbol, misalnya x atau i$/,"The operator index must be a symbol, for example x or i"],
  [/^Token tidak valid: (.+)$/,"Invalid token: $1"],
  [/^Karakter tidak dikenal: (.+)$/,"Unrecognized character: $1"],
  [/^Gunakan y=\.\.\., x\(t\)=\.\.\., y\(t\)=\.\.\., atau persamaan skalar seperti F=ma$/,"Use y=..., x(t)=..., y(t)=..., or a scalar equation such as F=ma"],
  [/^Bagian ekspresi tidak terbaca$/,"Unexpected trailing input in the expression"],
  [/^Syntax error$/,"Syntax error"]
 ];
 for(const [pattern,replacement] of rules)if(pattern.test(message))return message.replace(pattern,replacement);
 return message;
}
export default function PhysicsSandbox({language,theme,motionLevel,renderMode,active}:{language:Language;theme:"light"|"dark";motionLevel:"low"|"medium"|"high";renderMode:"auto"|"performance"|"detail";active:boolean}){
 const w=copy[language];
 const [projectSeed]=useState<SandboxProject>(()=>{
  try{
   if(typeof window!=="undefined"){
    const saved=window.localStorage.getItem("physimus-sandbox-project-v1");
    if(saved){const parsed=parseSandboxProject(JSON.parse(saved));if(parsed)return parsed;}
   }
  }catch{/* Invalid or unavailable local storage falls back to a safe starter project. */}
  return createDefaultSandboxProject();
 });
 const [projectStatus,setProjectStatus]=useState("");
 const projectInputRef=useRef<HTMLInputElement>(null);
 const [mathLiveReady,setMathLiveReady]=useState(()=>typeof customElements!=="undefined"&&!!customElements.get("math-field"));
 const [mathLiveFailed,setMathLiveFailed]=useState(false);
 useEffect(()=>{
  if(typeof customElements==="undefined")return;
  if(customElements.get("math-field")){setMathLiveReady(true);return;}
  let script=document.querySelector<HTMLScriptElement>('script[data-physimus-mathlive]');
  if(!script){script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/mathlive@0.111.4";script.async=true;script.dataset.physimusMathlive="true";document.head.appendChild(script);}
  let active=true;
  const ready=()=>{void customElements.whenDefined("math-field").then(()=>{if(active)setMathLiveReady(true);});};
  const failed=()=>{if(active)setMathLiveFailed(true);};
  script.addEventListener("load",ready);script.addEventListener("error",failed);
  if(customElements.get("math-field"))ready();
  return()=>{active=false;script?.removeEventListener("load",ready);script?.removeEventListener("error",failed);};
 },[]);
 const [rows,setRows]=useState<Row[]>(()=>projectSeed.rows);const [nextId,setNextId]=useState(()=>projectSeed.nextId);
 const [time,setTime]=useState(()=>projectSeed.time);const [duration,setDuration]=useState(()=>projectSeed.duration);const [mass,setMass]=useState(()=>projectSeed.mass);const [customVariables,setCustomVariables]=useState<Record<string,number>>(()=>projectSeed.customVariables);const [gravity,setGravity]=useState(()=>projectSeed.gravity);const [amplitude,setAmplitude]=useState(()=>projectSeed.amplitude);const [initialSpeed,setInitialSpeed]=useState(()=>projectSeed.initialSpeed);const [angularSpeed,setAngularSpeed]=useState(()=>projectSeed.angularSpeed);const [stiffness,setStiffness]=useState(()=>projectSeed.stiffness);const [phase,setPhase]=useState(()=>projectSeed.phase);const [playing,setPlaying]=useState(false);
 const [showGrid,setShowGrid]=useState(()=>projectSeed.showGrid);const [showAxes,setShowAxes]=useState(()=>projectSeed.showAxes);const [showTrail,setShowTrail]=useState(()=>projectSeed.showTrail);const [showVelocity,setShowVelocity]=useState(()=>projectSeed.showVelocity);const [showAcceleration,setShowAcceleration]=useState(()=>projectSeed.showAcceleration);const [showForce,setShowForce]=useState(()=>projectSeed.showForce);const [showWeight,setShowWeight]=useState(()=>projectSeed.showWeight);const [showMomentum,setShowMomentum]=useState(()=>projectSeed.showMomentum);const [showEnergy,setShowEnergy]=useState(()=>projectSeed.showEnergy);const [showLabels,setShowLabels]=useState(()=>projectSeed.showLabels);
 const [object,setObject]=useState<SandboxDisplayObject>(()=>projectSeed.object);const [expandedMeasurements,setExpandedMeasurements]=useState<string[]>([]);const [expandedScalarResults,setExpandedScalarResults]=useState<number[]>([]);const [scale,setScale]=useState(()=>projectSeed.scale);const [cursor,setCursor]=useState<{x:number;y:number}|null>(null);const [view,setView]=useState<SandboxView>(()=>projectSeed.view);
 const [editorTab,setEditorTab]=useState<EditorTab>("equations");const [focusedEquationId,setFocusedEquationId]=useState(()=>projectSeed.rows[0]?.id??1);const [suggestionSelection,setSuggestionSelection]=useState<Record<number,number>>({});const [sceneObjects,setSceneObjects]=useState<MechanicalObject[]>(()=>projectSeed.sceneObjects);const [nextObjectId,setNextObjectId]=useState(()=>projectSeed.nextObjectId);const [selectedObjectId,setSelectedObjectId]=useState<number|null>(null);
 const canvasRef=useRef<HTMLCanvasElement>(null);const drawRef=useRef<()=>void>(()=>{});const objectPropertiesRef=useRef<HTMLDivElement>(null);const equationInputsRef=useRef<Record<number,EquationInput|null>>({});const equationSelectionsRef=useRef<Record<number,{start:number;end:number}>>({});const timeRef=useRef(projectSeed.time);const dragRef=useRef<{kind:"pan";x:number;y:number;view:{xmin:number;xmax:number;ymin:number;ymax:number}}|{kind:"object";x:number;y:number;view:{xmin:number;xmax:number;ymin:number;ymax:number};id:number;objectX:number;objectY:number}|null>(null);const dragFrameRef=useRef<number|null>(null);const cursorFrameRef=useRef<number|null>(null);const pendingViewRef=useRef<typeof view|null>(null);const pendingObjectRef=useRef<{id:number;x:number;y:number}|null>(null);const pendingCursorRef=useRef<{x:number;y:number}|null>(null);
 const projectSnapshot=useMemo<SandboxProject>(()=>({
  format:"physimus-sandbox-v1",rows,nextId,time,duration,mass,customVariables,gravity,amplitude,
  initialSpeed,angularSpeed,stiffness,phase,showGrid,showAxes,showTrail,showVelocity,
  showAcceleration,showForce,showWeight,showMomentum,showEnergy,showLabels,object,
  sceneObjects,nextObjectId,view,scale
 }),[rows,nextId,time,duration,mass,customVariables,gravity,amplitude,initialSpeed,angularSpeed,stiffness,phase,showGrid,showAxes,showTrail,showVelocity,showAcceleration,showForce,showWeight,showMomentum,showEnergy,showLabels,object,sceneObjects,nextObjectId,view,scale]);
 useEffect(()=>{
  const timer=window.setTimeout(()=>{
   try{window.localStorage.setItem("physimus-sandbox-project-v1",JSON.stringify(projectSnapshot));setProjectStatus(language==="ID"?"Tersimpan otomatis di browser ini":"Autosaved in this browser");}
   catch{setProjectStatus(language==="ID"?"Penyimpanan lokal tidak tersedia":"Local storage is unavailable");}
  },350);
  return()=>window.clearTimeout(timer);
 },[projectSnapshot,language]);
 useEffect(()=>{if(!active&&playing){setTime(timeRef.current);setPlaying(false);}},[active,playing]);
 const parsed=useMemo(()=>compile(rows),[rows]);const valid=useMemo(()=>parsed.filter(x=>!x.error),[parsed]);const errors=useMemo(()=>parsed.filter(x=>x.error),[parsed]);
 const hasMotion=valid.some(x=>x.target==="x(t)"||x.target==="y(t)");
 const usedVariables=useMemo(()=>{const result=new Set<string>();valid.forEach(item=>collectVariables(item.root,result));return Array.from(result).filter(name=>!["x","t","pi","e"].includes(name)).sort();},[valid]);
 const knownVariables=useMemo(()=>({m:mass,g:gravity,A:amplitude,v0:initialSpeed,omega:angularSpeed,k:stiffness,theta:phase}),[mass,gravity,amplitude,initialSpeed,angularSpeed,stiffness,phase]);
 const parameterSet=useMemo<Vars>(()=>({x:0,t:0,...Object.fromEntries(usedVariables.map(name=>[name,customVariables[name]??knownVariables[name as keyof typeof knownVariables]??variableDefaults(name)])),...knownVariables}),[usedVariables,customVariables,knownVariables]);
  const scalarResults=useMemo(()=>valid.filter(item=>item.target==="scalar").map(item=>({id:item.id,value:calc(item.root,parameterSet)})),[valid,parameterSet]);
 const current=useMemo(()=>motionAt(valid,time,parameterSet),[valid,time,parameterSet]);const constrainedDevice=typeof navigator!=="undefined"&&((Number((navigator as Navigator&{deviceMemory?:number}).deviceMemory)||8)<=4||(navigator.hardwareConcurrency||8)<=4);const effectiveMotionLevel=constrainedDevice&&motionLevel==="high"?"medium":motionLevel;const motionBudget=effectiveMotionLevel==="low"?{fps:16,trail:48}:effectiveMotionLevel==="medium"?{fps:22,trail:64}:{fps:28,trail:82};const renderQuality={...motionBudget,dpr:renderMode==="performance"?1:renderMode==="detail"?(constrainedDevice?1:1.1):1,samples:renderMode==="performance"?48:renderMode==="detail"?(constrainedDevice?72:90):effectiveMotionLevel==="low"?55:effectiveMotionLevel==="medium"?72:85};const functionCurves=useMemo(()=>{const halfSpan=(view.xmax-view.xmin)/(2*scale),mid=(view.xmin+view.xmax)/2,lo=mid-halfSpan,hi=mid+halfSpan;return valid.filter(item=>item.target==="y(x)").map((item,index)=>({id:item.id,color:["#347fd5","#4da786","#d99a46","#8b6bd6"][index%4],points:Array.from({length:renderQuality.samples+1},(_,i)=>{const x=lo+(hi-lo)*i/renderQuality.samples;return {x,y:calc(item.root,{...parameterSet,x,t:0})};})}));},[valid,parameterSet,view,scale,renderQuality.samples]);const motionTrail=useMemo(()=>hasMotion?Array.from({length:renderQuality.trail+1},(_,i)=>{const t=duration*i/renderQuality.trail,p=motionAt(valid,t,{...parameterSet,t});return p?{x:p.x,y:p.y}:{x:Number.NaN,y:Number.NaN};}):[],[hasMotion,valid,duration,parameterSet,renderQuality.trail]);
 const badSample=useMemo(()=>{for(const item of valid){for(let i=0;i<=60;i++){const q=item.target==="y(x)"?calc(item.root,{...parameterSet,x:view.xmin+(view.xmax-view.xmin)*i/60,t:0}):calc(item.root,{...parameterSet,x:0,t:duration*i/60});if(!Number.isFinite(q)||Math.abs(q)>1e6)return true;}}return false;},[valid,view,duration,parameterSet]);
 const dimensionErrors=useMemo(()=>valid.filter(equationDimensionIssue),[valid]);
 const dimensionUnverified=useMemo(()=>valid.filter(item=>equationDimensionStatus(item)==="unverified"),[valid]);
 const warning=errors.length>0||badSample||(hasMotion&&!current)||dimensionErrors.length>0||dimensionUnverified.length>0;
 useEffect(()=>{if(!active||!playing)return;let frame=0,last=0,lastUi=0;const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches??false;const fps=reduced||motionLevel==="low"?8:12;const interval=1000/fps;const tick=(now:number)=>{if(!last)last=now;const next=timeRef.current+Math.min((now-last)/1000,.1);last=now;timeRef.current=Math.min(duration,next);if(now-lastUi>=interval||next>=duration){lastUi=now;setTime(timeRef.current);}if(next>=duration){setPlaying(false);return;}frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);},[active,playing,duration,motionLevel]);
 useEffect(()=>{const canvas=canvasRef.current;if(!canvas)return;const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)return;const draw=()=>{try{const renderTime=timeRef.current;const renderCurrent=motionAt(valid,renderTime,parameterSet);const rect=canvas.getBoundingClientRect();if(rect.width<1||rect.height<1)return;const dpr=Math.min(window.devicePixelRatio||1,renderQuality.dpr),width=rect.width,height=rect.height;const backingWidth=Math.round(width*dpr),backingHeight=Math.round(height*dpr);if(canvas.width!==backingWidth||canvas.height!==backingHeight){canvas.width=backingWidth;canvas.height=backingHeight;}ctx.setTransform(dpr,0,0,dpr,0,0);const canvasStyle=getComputedStyle(canvas),plotBg=canvasStyle.getPropertyValue("--plot-bg").trim()||(theme==="dark"?"#111d2b":"#fff"),gridMajor=canvasStyle.getPropertyValue("--plot-grid").trim()||(theme==="dark"?"#26384b":"#edf1f5"),axisColor=canvasStyle.getPropertyValue("--plot-axis").trim()||(theme==="dark"?"#70869d":"#627b94");ctx.clearRect(0,0,width,height);ctx.fillStyle=plotBg;ctx.fillRect(0,0,width,height);
  const spanX=(view.xmax-view.xmin)/scale,spanY=(view.ymax-view.ymin)/scale,mx=(view.xmax+view.xmin)/2,my=(view.ymax+view.ymin)/2,xmin=mx-spanX/2,xmax=mx+spanX/2,ymin=my-spanY/2,ymax=my+spanY/2;const left=58,right=20,top=22,bottom=40,pw=width-left-right,ph=height-top-bottom;const X=(x:number)=>left+(x-xmin)/(xmax-xmin)*pw,Y=(y:number)=>top+ph-(y-ymin)/(ymax-ymin)*ph;
  const nice=(span:number)=>{const raw=span/9,p=10**Math.floor(Math.log10(Math.max(raw,1e-9))),q=raw/p;return (q<=1?1:q<=2?2:q<=5?5:10)*p;};const dx=nice(xmax-xmin),dy=nice(ymax-ymin);
  if(showGrid){
  ctx.lineWidth=.8;ctx.strokeStyle=gridMajor;
  for(let x=Math.ceil(xmin/dx)*dx;x<=xmax;x+=dx){for(let sub=1;sub<5;sub++){const minor=x+dx*sub/5;if(minor<xmax){ctx.strokeStyle=theme==="dark"?"#1c2c3e":"#f5f7f9";ctx.beginPath();ctx.moveTo(X(minor),top);ctx.lineTo(X(minor),top+ph);ctx.stroke();}}ctx.strokeStyle=Math.abs(x)<1e-9?axisColor:gridMajor;ctx.lineWidth=Math.abs(x)<1e-9?1.3:.8;ctx.beginPath();ctx.moveTo(X(x),top);ctx.lineTo(X(x),top+ph);ctx.stroke();}
  for(let y=Math.ceil(ymin/dy)*dy;y<=ymax;y+=dy){for(let sub=1;sub<5;sub++){const minor=y+dy*sub/5;if(minor<ymax){ctx.strokeStyle=theme==="dark"?"#1c2c3e":"#f5f7f9";ctx.beginPath();ctx.moveTo(left,Y(minor));ctx.lineTo(left+pw,Y(minor));ctx.stroke();}}ctx.strokeStyle=Math.abs(y)<1e-9?axisColor:gridMajor;ctx.lineWidth=Math.abs(y)<1e-9?1.3:.8;ctx.beginPath();ctx.moveTo(left,Y(y));ctx.lineTo(left+pw,Y(y));ctx.stroke();}
}
  if(showAxes){ctx.strokeStyle=axisColor;ctx.lineWidth=1.6;if(xmin<=0&&xmax>=0){ctx.beginPath();ctx.moveTo(X(0),top);ctx.lineTo(X(0),top+ph);ctx.stroke();}if(ymin<=0&&ymax>=0){ctx.beginPath();ctx.moveTo(left,Y(0));ctx.lineTo(left+pw,Y(0));ctx.stroke();}}
  ctx.fillStyle=theme==="dark"?"#91a4b7":"#8795a5";ctx.font="12px DM Sans";ctx.textAlign="center";for(let x=Math.ceil(xmin/dx)*dx;x<=xmax;x+=dx)ctx.fillText(Number(x.toPrecision(4)).toString(),X(x),top+ph+18);ctx.textAlign="right";for(let y=Math.ceil(ymin/dy)*dy;y<=ymax;y+=dy)ctx.fillText(Number(y.toPrecision(4)).toString(),left-8,Y(y)+4);
  const drawLine=(points:{x:number;y:number}[],color:string,dashed=false)=>{ctx.beginPath();let open=false;points.forEach(p=>{if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.y)>1e6){open=false;return;}if(!open){ctx.moveTo(X(p.x),Y(p.y));open=true;}else ctx.lineTo(X(p.x),Y(p.y));});ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.lineCap="round";ctx.lineJoin="round";ctx.setLineDash(dashed?[5,6]:[]);ctx.stroke();ctx.setLineDash([]);};

  sceneObjects.filter(item=>item.enabled).forEach(item=>{
    const px=X(item.x),py=Y(item.y),radius=Math.max(6,Math.min(70,Math.abs(X(item.x+item.radius)-px)));
    ctx.save();ctx.translate(px,py);ctx.rotate(-item.angle);ctx.shadowColor=theme==="dark"?"#00000088":"#32465a33";ctx.shadowBlur=9;ctx.shadowOffsetY=3;
    if(item.kind==="box"){
      ctx.fillStyle="#d99a46";ctx.strokeStyle=theme==="dark"?"#f1d2a4":"#94652e";ctx.lineWidth=2;
      ctx.fillRect(-radius,-radius*.72,radius*2,radius*1.44);ctx.strokeRect(-radius,-radius*.72,radius*2,radius*1.44);
      ctx.fillStyle=theme==="dark"?"#25384c":"#fff";ctx.font="600 10px DM Sans";ctx.textAlign="center";ctx.fillText(item.mass+" kg",0,4);
    }else if(item.kind==="circle"){
      ctx.fillStyle="#72a9d8";ctx.strokeStyle=theme==="dark"?"#b8d9f7":"#356e9e";ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(0,0,3,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();
    }else if(item.kind==="spring"){
      const wPx=Math.max(45,item.length*radius),omega=Math.sqrt(item.stiffness/Math.max(item.mass,.01)),damping=item.frictionEnabled?item.damping:0,displacement=item.springEnabled?radius*.55*Math.exp(-damping*renderTime)*Math.cos(omega*renderTime):0;
      const anchor=-wPx,blockX=displacement+wPx*.42;
      ctx.strokeStyle="#91a5b8";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(anchor,0);ctx.lineTo(anchor,0);
      for(let i=0;i<=12;i++){const q=i/12;const xx=anchor+(blockX-12-anchor)*q;const yy=i===0||i===12?0:(i%2===0?-1:1)*Math.min(8,radius*.22);ctx.lineTo(xx,yy);}
      ctx.stroke();ctx.fillStyle="#8b6bd6";ctx.fillRect(blockX-12,-11,24,22);ctx.strokeStyle="#fff";ctx.strokeRect(blockX-12,-11,24,22);
    }else if(item.kind==="rope"){
      const length=Math.max(45,item.length*radius),decay=item.frictionEnabled?Math.exp(-item.damping*renderTime):1,wave=item.springEnabled?Math.sin(renderTime*Math.sqrt(Math.max(item.stiffness,1)/Math.max(item.mass,.01)))*radius*.22*decay:0,sag=item.springEnabled?Math.max(5,item.damping*radius*1.8)+wave:0;ctx.strokeStyle="#4da786";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-length/2,0);ctx.quadraticCurveTo(0,sag,length/2,0);ctx.stroke();
      ctx.fillStyle="#4da786";ctx.beginPath();ctx.arc(length/2,0,4,0,Math.PI*2);ctx.fill();
    }else if(item.kind==="pulley"){
      const r=Math.max(10,radius*.7),turn=(item.rotationEnabled?renderTime*Math.sqrt((item.gravityEnabled?gravity:0)/Math.max(item.radius,.05)):0)+item.angle;
      ctx.strokeStyle="#8b9caf";ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
      ctx.strokeStyle="#d99a46";ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(turn)*r,Math.sin(turn)*r);ctx.moveTo(0,0);ctx.lineTo(-Math.cos(turn)*r,-Math.sin(turn)*r);ctx.stroke();
      ctx.fillStyle="#d99a46";ctx.beginPath();ctx.arc(0,0,4,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle="#4da786";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-r,-r);ctx.lineTo(-r,-r*2.3);ctx.moveTo(r,-r);ctx.lineTo(r,-r*2.3);ctx.stroke();
    }else if(item.kind==="wheel"){
      const r=Math.max(10,radius*.9),grad=ctx.createRadialGradient(-r*.3,-r*.3,2,0,0,r);grad.addColorStop(0,"#c7dced");grad.addColorStop(1,"#355e82");ctx.fillStyle=grad;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#8eaac3";ctx.lineWidth=3;ctx.stroke();ctx.strokeStyle="#f1f6fb";ctx.lineWidth=2;const wheelTurn=item.rotationEnabled?renderTime*Math.sqrt((item.gravityEnabled?gravity:0)/Math.max(item.radius,.05)):0;for(let i=0;i<10;i++){const a=wheelTurn+item.angle+i*Math.PI/5;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a)*r*.82,Math.sin(a)*r*.82);ctx.stroke();}ctx.fillStyle="#d99a46";ctx.beginPath();ctx.arc(0,0,Math.max(4,r*.14),0,Math.PI*2);ctx.fill();
    }else if(item.kind==="beam"){
      const length=Math.max(42,item.length*radius);ctx.fillStyle="#c28c51";ctx.strokeStyle="#76512e";ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(-length/2,-5,length,10,4);ctx.fill();ctx.stroke();ctx.fillStyle="#d99a46";ctx.beginPath();ctx.moveTo(0,7);ctx.lineTo(-11,25);ctx.lineTo(11,25);ctx.closePath();ctx.fill();ctx.strokeStyle="#8b9caf";ctx.beginPath();ctx.moveTo(-length/2,15);ctx.lineTo(length/2,15);ctx.stroke();
    }else if(item.kind==="ramp"){
      const length=Math.max(42,item.length*radius),rise=Math.min(length*.8,Math.max(16,radius));ctx.fillStyle="#dbe5ef";ctx.strokeStyle="#7c91a7";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-length/2,rise/2);ctx.lineTo(length/2,-rise/2);ctx.lineTo(length/2,rise/2);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle="#a9bbcc";ctx.lineWidth=1;for(let i=0;i<8;i++){const x=-length/2+i*length/8;ctx.beginPath();ctx.moveTo(x,rise/2);ctx.lineTo(Math.min(length/2,x+rise/2),Math.max(-rise/2,rise/2-(x+length/2)*rise/length));ctx.stroke();}
    }else if(item.kind==="pendulum"){
      const length=Math.max(30,item.length*radius),swing=item.angle+(item.gravityEnabled?Math.sin(renderTime*Math.sqrt(gravity/Math.max(item.length,.1)))*.18:0),bx=Math.sin(swing)*length,by=Math.cos(swing)*length;ctx.strokeStyle="#a0afbd";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(bx,by);ctx.stroke();const grad=ctx.createRadialGradient(bx-5,by-5,2,bx,by,Math.max(9,radius*.36));grad.addColorStop(0,"#eaf3fb");grad.addColorStop(1,"#4f7ea8");ctx.fillStyle=grad;ctx.beginPath();ctx.arc(bx,by,Math.max(9,radius*.36),0,Math.PI*2);ctx.fill();ctx.strokeStyle="#d3e3f1";ctx.stroke();
    }else if(item.kind==="mass"){
      const side=Math.max(14,radius*1.25),grad=ctx.createLinearGradient(-side,-side,side,side);grad.addColorStop(0,"#8bc5b2");grad.addColorStop(1,"#276e5a");ctx.fillStyle=grad;ctx.strokeStyle="#d2eee4";ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(-side/2,-side/2,side,side,4);ctx.fill();ctx.stroke();ctx.fillStyle="#f4fffb";ctx.font="600 10px DM Sans";ctx.textAlign="center";ctx.fillText(item.mass+" kg",0,4);
    }
    ctx.restore();
    if(item.id===selectedObjectId){ctx.save();ctx.strokeStyle=theme==="dark"?"#9dccf5":"#347fc5";ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.beginPath();ctx.arc(px,py,radius+7,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.restore();}
    if(showLabels&&item.showLabel){ctx.fillStyle=theme==="dark"?"#d3dfeb":"#536b83";ctx.font="600 11px DM Sans";ctx.textAlign="center";ctx.fillText(w.objectNames[item.kind]+" · "+item.mass+" kg",px,py-radius-9);}
    if(item.pinned){ctx.fillStyle=theme==="dark"?"#d9e5f0":"#647a90";ctx.beginPath();ctx.arc(px,py-radius-22,4,0,Math.PI*2);ctx.fill();}
  });

  functionCurves.forEach(curve=>drawLine(curve.points,curve.color));
  if(hasMotion){const endIndex=Math.max(1,Math.round(renderTime/duration*(motionTrail.length-1)));const seen=showTrail?motionTrail.slice(0,endIndex+1):motionTrail;drawLine(seen,showTrail?"#347fd5":"#b7c9dc",!showTrail);
   if(renderCurrent){const px=X(renderCurrent.x),py=Y(renderCurrent.y);if(showVelocity)arrow(ctx,px,py,X(renderCurrent.x+renderCurrent.vx*.28),Y(renderCurrent.y+renderCurrent.vy*.28),"#347fd5","v");if(showAcceleration)arrow(ctx,px,py,X(renderCurrent.x+renderCurrent.ax*.07),Y(renderCurrent.y+renderCurrent.ay*.07),"#d99a46","a");if(showForce)arrow(ctx,px,py,X(renderCurrent.x+renderCurrent.ax*mass*.07),Y(renderCurrent.y+renderCurrent.ay*mass*.07),"#d36f72","F");if(showWeight)arrow(ctx,px,py,X(renderCurrent.x),Y(renderCurrent.y-gravity*.07),"#d36f72","mg");if(showMomentum)arrow(ctx,px,py,X(renderCurrent.x+renderCurrent.vx*.24*mass),Y(renderCurrent.y+renderCurrent.vy*.24*mass),"#8b6bd6","p");
    ctx.save();ctx.translate(px,py);if(object==="cart"){ctx.fillStyle="#4d83b7";ctx.fillRect(-17,-9,34,15);ctx.fillStyle="#344b64";ctx.beginPath();ctx.arc(-10,8,4,0,Math.PI*2);ctx.arc(10,8,4,0,Math.PI*2);ctx.fill();}else if(object==="satellite"){ctx.fillStyle="#d99a46";ctx.fillRect(-7,-7,14,14);ctx.fillStyle="#8ba5bd";ctx.fillRect(-24,-5,13,10);ctx.fillRect(11,-5,13,10);}else if(object==="rocket"){ctx.fillStyle="#8b6bd6";ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(9,8);ctx.lineTo(-9,8);ctx.closePath();ctx.fill();ctx.fillStyle="#d99a46";ctx.beginPath();ctx.moveTo(-4,8);ctx.lineTo(0,19);ctx.lineTo(4,8);ctx.fill();}else{ctx.fillStyle=object==="ball"?"#4da786":"#347fd5";ctx.beginPath();ctx.arc(0,0,9,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.stroke();}ctx.restore();
    if(showLabels){ctx.fillStyle="#405a72";ctx.font="600 11px DM Sans";ctx.textAlign="left";ctx.fillText("t = "+renderTime.toFixed(2)+" s",px+13,py-15);}
   }
  }
  ctx.fillStyle="#8292a4";ctx.font="11px DM Sans";ctx.textAlign="right";ctx.fillText("x (m)",width-18,height-12);ctx.save();ctx.translate(15,top+ph/2);ctx.rotate(-Math.PI/2);ctx.textAlign="center";ctx.fillText("y (m)",0,0);ctx.restore();
 }catch(error){
  console.error("[Physimus Sandbox] Canvas rendering failed",error);
  try{
   ctx.setTransform(1,0,0,1,0,0);
   ctx.clearRect(0,0,canvas.width,canvas.height);
   ctx.fillStyle=theme==="dark"?"#111d2b":"#fff";
   ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.fillStyle=theme==="dark"?"#dce7f2":"#536b83";
   ctx.textAlign="left";ctx.font="600 15px DM Sans";
   ctx.fillText(language==="ID"?"Visualisasi sedang dipulihkan":"Restoring visualization",18,30);
   ctx.font="12px DM Sans";
   ctx.fillText(language==="ID"?"Panel parameter dan persamaan tetap dapat digunakan.":"The parameter and equation panels remain available.",18,52);
  }catch(fallbackError){console.error("[Physimus Sandbox] Canvas fallback failed",fallbackError);}
 }
 };drawRef.current=draw;draw();return()=>{if(drawRef.current===draw)drawRef.current=()=>{};};},[parsed,valid,view,scale,showGrid,showAxes,hasMotion,duration,mass,parameterSet,showTrail,showVelocity,showAcceleration,showForce,showWeight,showMomentum,gravity,showLabels,object,renderQuality.dpr,functionCurves,motionTrail,sceneObjects,selectedObjectId,theme,language]);
 useEffect(()=>{if(!playing){drawRef.current();return;}let frame=0,lastDraw=0;const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches??false;const targetFps=reduced?8:constrainedDevice||renderMode==="performance"?Math.min(renderQuality.fps,22):renderQuality.fps;const interval=1000/targetFps;const tick=(now:number)=>{if(!lastDraw||now-lastDraw>=interval){lastDraw=now;drawRef.current();}frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);},[playing,motionLevel,renderMode,constrainedDevice,renderQuality.fps]);
 useEffect(()=>{const canvas=canvasRef.current;if(!canvas)return;const observer=new ResizeObserver(()=>drawRef.current());observer.observe(canvas);return()=>observer.disconnect();},[]);
 useEffect(()=>{timeRef.current=time;if(!playing)drawRef.current();},[time,playing]);
  useEffect(()=>{if(editorTab!=="objects"||!selectedSceneObject)return;const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches??false;objectPropertiesRef.current?.scrollIntoView({behavior:reduced||motionLevel==="low"?"auto":"smooth",block:"nearest"});},[editorTab,selectedObjectId,motionLevel]);
 const add=()=>{setRows(old=>[...old,{id:nextId,text:"",enabled:true}]);setFocusedEquationId(nextId);setNextId(v=>v+1);};
 const setVariable=(name:string,value:number)=>{
  if(!Number.isFinite(value))return;
  if(name==="m")setMass(Math.max(.01,Math.min(10000,value)));
  else if(name==="g")setGravity(Math.max(0,Math.min(1000,value)));
  else if(name==="A")setAmplitude(Math.max(-1000,Math.min(1000,value)));
  else if(name==="v0")setInitialSpeed(Math.max(-1000,Math.min(1000,value)));
  else if(name==="omega")setAngularSpeed(Math.max(-1000,Math.min(1000,value)));
  else if(name==="k")setStiffness(Math.max(0,Math.min(100000,value)));
  else if(name==="theta")setPhase(Math.max(-1000,Math.min(1000,value)));
  else setCustomVariables(old=>({...old,[name]:Math.max(-1e6,Math.min(1e6,value))}));
  reset();
 };
 const addSceneObject=(kind:ObjectKind)=>{
  const slot=nextObjectId-1;const item:MechanicalObject={id:nextObjectId,kind,x:(slot%5)*2.2-4.4,y:-Math.floor(slot/5)*2.1,mass:1,radius:1,stiffness:20,angle:0,length:2,damping:.08,friction:.2,elasticity:.8,enabled:true,gravityEnabled:true,frictionEnabled:false,springEnabled:true,rotationEnabled:true,pinned:false,showLabel:true};
  setSceneObjects(old=>[...old,item]);setSelectedObjectId(nextObjectId);setNextObjectId(value=>value+1);
 };
 const updateSceneObject=(id:number,key:keyof MechanicalObject,value:number|boolean)=>{
  if(typeof value==="number"&&!Number.isFinite(value))return;
  const limits:Partial<Record<keyof MechanicalObject,[number,number]>>={x:[-1e4,1e4],y:[-1e4,1e4],mass:[.01,1e4],radius:[.05,100],stiffness:[0,1e5],angle:[-Math.PI*8,Math.PI*8],length:[.1,100],damping:[0,1],friction:[0,2],elasticity:[0,1]};
  const safe=typeof value==="number"&&limits[key]?[Math.max(limits[key]![0],Math.min(limits[key]![1],value))][0]:value;
  setSceneObjects(old=>old.map(item=>item.id===id?{...item,[key]:safe}:item));
 };
 const selectedSceneObject=sceneObjects.find(item=>item.id===selectedObjectId)??null;

 const update=(id:number,text:string)=>setRows(old=>old.map(r=>r.id===id?{...r,text}:r));
 const isMathfield=(input:EquationInput):input is MathfieldLike=>"getValue" in input&&typeof input.getValue==="function";
 const restoreEquationCaret=(id:number,position:number)=>{
  requestAnimationFrame(()=>{const input=equationInputsRef.current[id];if(!input)return;input.focus();if(isMathfield(input)){input.position=input.lastOffset;}else{input.setSelectionRange(position,position);}equationSelectionsRef.current[id]={start:position,end:position};});
 };
 const applyEquationSuggestion=(row:Row,suggestion:EquationSuggestion)=>{
  const next=acceptSuggestion(row.text,suggestion);update(row.id,next);setSuggestionSelection(old=>({...old,[row.id]:-1}));
  const input=equationInputsRef.current[row.id];if(input&&isMathfield(input)){input.value=equationToLatex(next);restoreEquationCaret(row.id,input.lastOffset);}else restoreEquationCaret(row.id,next.length);
 };
 const insertToken=(token:string)=>{
  const row=rows.find(item=>item.id===focusedEquationId)??rows[rows.length-1];if(!row)return;
  const input=equationInputsRef.current[row.id],stored=equationSelectionsRef.current[row.id];
  if(input&&isMathfield(input)){
   const left=row.text.trimEnd(),needsProduct=left.length>0&&/[0-9A-Za-z)]$/.test(left)&&!["=","+","-","*","/","(",","] .includes(left.slice(-1));
   input.insert(equationToLatex((needsProduct?"*":"")+token));input.focus();update(row.id,mathLiveToExpression(input.getValue("ascii-math"),input.getValue("latex")));setFocusedEquationId(row.id);return;
  }
  const plain=input as HTMLInputElement|null;
  const start=plain?.selectionStart??stored?.start??row.text.length,end=plain?.selectionEnd??stored?.end??start;
  const before=row.text.slice(0,start),after=row.text.slice(end),left=before.trimEnd();
  const needsProduct=left.length>0&&/[0-9A-Za-z)]$/.test(left)&&!["=","+","-","*","/","(",","] .includes(left.slice(-1));
  const prefix=needsProduct?"*":"";
  const next=before+prefix+token+after;
  update(row.id,next);setFocusedEquationId(row.id);
  restoreEquationCaret(row.id,start+prefix.length+token.length);
 };
 useEffect(()=>{if(!mathLiveReady)return;rows.forEach(row=>{const input=equationInputsRef.current[row.id];if(input&&isMathfield(input)&&document.activeElement!==input&&input.getValue("ascii-math")!==row.text)input.value=equationToLatex(row.text);});},[rows,mathLiveReady]);
 const reset=()=>{setTime(0);timeRef.current=0;setPlaying(false);};
 const applyProject=(project:SandboxProject)=>{
  setRows(project.rows);setNextId(project.nextId);setTime(project.time);timeRef.current=project.time;
  setDuration(project.duration);setMass(project.mass);setCustomVariables(project.customVariables);
  setGravity(project.gravity);setAmplitude(project.amplitude);setInitialSpeed(project.initialSpeed);
  setAngularSpeed(project.angularSpeed);setStiffness(project.stiffness);setPhase(project.phase);
  setShowGrid(project.showGrid);setShowAxes(project.showAxes);setShowTrail(project.showTrail);
  setShowVelocity(project.showVelocity);setShowAcceleration(project.showAcceleration);
  setShowForce(project.showForce);setShowWeight(project.showWeight);setShowMomentum(project.showMomentum);
  setShowEnergy(project.showEnergy);setShowLabels(project.showLabels);setObject(project.object);
  setSceneObjects(project.sceneObjects);setNextObjectId(project.nextObjectId);setSelectedObjectId(null);
  setView(project.view);setScale(project.scale);setPlaying(false);setEditorTab("equations");
  setFocusedEquationId(project.rows[0]?.id??1);setSuggestionSelection({});setCursor(null);
 };
 const resetWorkspace=()=>{applyProject(createDefaultSandboxProject());setProjectStatus(language==="ID"?"Workspace dipulihkan ke contoh awal":"Workspace restored to the starter example");};
 const saveProject=()=>{
  const data=new Blob([JSON.stringify(projectSnapshot,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(data);const link=document.createElement("a");
  link.href=url;link.download="physimus-sandbox.physimus.json";document.body.appendChild(link);link.click();link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1500);
  setProjectStatus(language==="ID"?"Proyek diekspor":"Project exported");
 };
 const loadProject=(event:ChangeEvent<HTMLInputElement>)=>{
  const input=event.currentTarget,file=input.files?.[0];if(!file)return;
  if(file.size>2*1024*1024){setProjectStatus(language==="ID"?"Berkas terlalu besar (maksimal 2 MB)":"File too large (2 MB maximum)");input.value="";return;}
  const reader=new FileReader();
  reader.onerror=()=>{setProjectStatus(language==="ID"?"Berkas tidak dapat dibaca":"The file could not be read");input.value="";};
  reader.onload=()=>{
   try{
    const parsed=parseSandboxProject(JSON.parse(String(reader.result)));
    if(!parsed)throw new Error("Invalid Physimus Sandbox project");
    applyProject(parsed);setProjectStatus(language==="ID"?"Proyek berhasil dimuat":"Project loaded successfully");
   }catch{setProjectStatus(language==="ID"?"Format proyek tidak valid atau tidak didukung":"The project format is invalid or unsupported");}
   input.value="";
  };
  reader.readAsText(file);
 };
 const preset=(kind:string)=>{
  const data:Record<string,string[]>={
   circle:["x(t)=A*cos(omega*t)","y(t)=A*sin(omega*t)"],
   projectile:["x(t)=v0*cos(theta)*t","y(t)=v0*sin(theta)*t-0.5*g*t^2"],
   spring:["x(t)=A*cos(sqrt(k/m)*t)","y(t)=0"],
   curve:["y=0.2*x^2-2"],
   mru:["x(t)=x0+v0*t","y(t)=0"],
   mrua:["x(t)=x0+v0*t+0.5*accel*t^2","y(t)=0"],
   pendulum:["x(t)=L*sin(theta*cos(sqrt(g/L)*t))","y(t)=-L*cos(theta*cos(sqrt(g/L)*t))"],
   incline:["x(t)=0.5*g*(sin(theta)-mu*cos(theta))*cos(theta)*t^2","y(t)=-0.5*g*(sin(theta)-mu*cos(theta))*sin(theta)*t^2"],
   energy:["x(t)=0.5*g*(sin(theta)-mu*cos(theta))*cos(theta)*t^2","y(t)=h-0.5*g*(sin(theta)-mu*cos(theta))*sin(theta)*t^2"],
   integral:["y=int(u^2,u,0,x)"],
   summation:["y=sum(i^2,i,1,floor(x))"],
    product:["y=prod(i,i,1,floor(x))"],
   derivative:["y=diff(sin(x),x)"],newton:["F=ma"],weight:["w=mg"],momentum:["p=mv"],work:["W=F*d*cos(theta)"],kinetic:["E_k=0.5*m*v^2"],springforce:["F=-k*x"],centripetal:["F_c=m*omega^2*r","a_c=omega^2*r"],potential:["U=m*g*h"],impulse:["J=F*delta_t"],torque:["tau=I*alpha"],rotation:["K_rot=0.5*I*omega^2"],springenergy:["U_s=0.5*k*x_s^2"],friction:["f_k=mu_k*N","N=m*g*cos(theta)"],components:["F_x=F*cos(theta)","F_y=F*sin(theta)"],torricelli:["v=sqrt(v0^2+2*a*s)"],power:["P=F*v"],gravitation:["F_g=frac(G*m1*m2,r^2)"],angularmomentum:["H=I*omega"],damped:["x(t)=A*exp(-beta*t)*cos(omega_d*t)","v(t)=-A*exp(-beta*t)*(beta*cos(omega_d*t)+omega_d*sin(omega_d*t))"],workenergy:["W_net=0.5*m*(v^2-v0^2)"],dampedforce:["F_d=-c*v"],staticfriction:["f_s_max=mu_s*N","N=m*g*cos(theta)"],angularkinematics:["omega_f=omega0+alpha*t"]
  };
  const list=data[kind]||[];if(!list.length)return;
  setRows(list.map((text,i)=>({id:i+1,text,enabled:true})));setNextId(list.length+1);setFocusedEquationId(1);setEditorTab("equations");setPlaying(false);setTime(0);timeRef.current=0;setCustomVariables({});setMass(1);setGravity(9.81);setAmplitude(2);setInitialSpeed(5);setAngularSpeed(1);setStiffness(10);setPhase(Math.PI/4);setDuration(12);setScale(1);setView({xmin:-10,xmax:10,ymin:-10,ymax:10});
  if(kind==="circle"){setAmplitude(4);setAngularSpeed(1);}
  if(kind==="projectile"){setInitialSpeed(12);setPhase(Math.PI/4);setGravity(9.81);}
  if(kind==="spring"){setAmplitude(2);setStiffness(25);setMass(1);}
  if(kind==="mru"){setInitialSpeed(4);setCustomVariables({x0:0});}
  if(kind==="mrua"){setInitialSpeed(2);setCustomVariables({x0:0,accel:1.5});}
  if(kind==="pendulum"){setCustomVariables({l:2});setPhase(.22);setGravity(9.81);}
  if(kind==="incline"){setCustomVariables({mu:.18});setPhase(35*Math.PI/180);setGravity(9.81);}
  if(kind==="energy"){setCustomVariables({mu:.12,h:8});setPhase(Math.PI/6);setGravity(9.81);setMass(2);}
  if(kind==="centripetal"){setCustomVariables({r:3});setMass(1);setAngularSpeed(2);}
  if(kind==="potential"){setCustomVariables({h:5});setMass(2);setGravity(9.81);}
  if(kind==="impulse"){setCustomVariables({F:10,delta_t:.25});}
  if(kind==="torque"){setCustomVariables({I:2,alpha:3});}
  if(kind==="rotation"){setCustomVariables({I:2});setAngularSpeed(2);}
  if(kind==="springenergy"){setCustomVariables({x_s:.2});setStiffness(25);}
  if(kind==="friction"){setCustomVariables({mu_k:.2});setPhase(Math.PI/6);setMass(2);setGravity(9.81);}
  if(kind==="components"){setCustomVariables({F:20});setPhase(Math.PI/6);}
  if(kind==="torricelli"){setInitialSpeed(4);setCustomVariables({accel:2,s:12});}
  if(kind==="power"){setCustomVariables({F:15,v:3});}
  if(kind==="gravitation"){setCustomVariables({G:6.6743e-11,m1:5.972e24,m2:7.348e22,r:3.844e8});}
  if(kind==="angularmomentum"){setCustomVariables({I:2,omega:3});}
  if(kind==="damped"){setAmplitude(2);setCustomVariables({beta:.15,omega_d:3});}
  if(kind==="workenergy"){setMass(2);setCustomVariables({v:8,v0:3});}
  if(kind==="dampedforce"){setCustomVariables({c:2,v:4});}
  if(kind==="staticfriction"){setCustomVariables({mu_s:.4});setMass(3);setGravity(9.81);setPhase(Math.PI/6);}
  if(kind==="angularkinematics"){setCustomVariables({omega0:2,alpha:1.5});}
  if(kind==="integral"){setView({xmin:0,xmax:5,ymin:0,ymax:40});setScale(1);}
  if(kind==="summation"){setView({xmin:0,xmax:10,ymin:0,ymax:400});setScale(1);}
  if(kind==="product"){setView({xmin:0,xmax:8,ymin:0,ymax:5000});setScale(1);}
  if(kind==="derivative"){setView({xmin:-10,xmax:10,ymin:-1.5,ymax:1.5});setScale(1);}
 };
 const updateBound=(key:"xmin"|"xmax"|"ymin"|"ymax",value:number)=>{
  if(!Number.isFinite(value))return;
  setView(old=>{
   const next={...old,[key]:Math.max(-1e6,Math.min(1e6,value))};
   if(key==="xmin"&&next.xmin>=next.xmax)next.xmin=next.xmax-1;
   if(key==="xmax"&&next.xmax<=next.xmin)next.xmax=next.xmin+1;
   if(key==="ymin"&&next.ymin>=next.ymax)next.ymin=next.ymax-1;
   if(key==="ymax"&&next.ymax<=next.ymin)next.ymax=next.ymin+1;
   return next;
  });
 };
 const zoom=(n:number)=>setScale(v=>Math.max(.2,Math.min(12,v*n)));
 const exportCsv=()=>{const lines=["t_s,x_m,y_m,vx_m_s,vy_m_s,ax_m_s2,ay_m_s2,kinetic_energy_J,potential_energy_J,mechanical_energy_J,momentum_kg_m_s,net_force_N,weight_N"];for(let i=0;i<=300;i++){const t=duration*i/300,p=motionAt(valid,t,{...parameterSet,t});lines.push([t,p?.x??"",p?.y??"",p?.vx??"",p?.vy??"",p?.ax??"",p?.ay??"",p?.energy??"",p?.potential??"",p?.mechanical??"",p?.momentum??"",p?.force??"",p?.weight??""].join(","));}const url=URL.createObjectURL(new Blob([lines.join("\n")],{type:"text/csv"}));const a=document.createElement("a");a.href=url;a.download="physimus-sandbox.csv";a.click();URL.revokeObjectURL(url);};
 const Toggle=({label,value,onClick}:{label:string;value:boolean;onClick:()=>void})=><button className={value?"sandbox-toggle active":"sandbox-toggle"} onClick={onClick}>{label}<span>{value?"ON":"OFF"}</span></button>;
 const mathHtml=(value:string)=>({__html:renderSandboxLatex(value)});
 const measurementFormula=(id:string)=>{
  if(!current)return "";
  const n=(v:number)=>Number.isFinite(v)?Number(v.toFixed(2)).toString():"\\text{undefined}";
  const qty=(value:number,unit:string)=>"("+n(value)+"\\,\\mathrm{"+unit+"})";
  const y=n(current.y),vx=n(current.vx),vy=n(current.vy),ax=n(current.ax),ay=n(current.ay),m=n(mass),g=n(gravity);
  if(id==="position")return "\\vec r(t)=x(t)\\hat i+y(t)\\hat j="+qty(current.x,"m")+"\\hat i+"+qty(current.y,"m")+"\\hat j";
  if(id==="velocity")return "v=\\sqrt{v_x^2+v_y^2}=\\sqrt{("+vx+"\\,\\mathrm{m/s})^2+("+vy+"\\,\\mathrm{m/s})^2}="+qty(current.speed,"m/s");
  if(id==="acceleration")return "a=\\sqrt{a_x^2+a_y^2}=\\sqrt{("+ax+"\\,\\mathrm{m/s^2})^2+("+ay+"\\,\\mathrm{m/s^2})^2}="+qty(current.acceleration,"m/s^2");
  if(id==="kinetic")return "E_k=\\frac12m(v_x^2+v_y^2)=\\frac12("+m+"\\,\\mathrm{kg})[("+vx+"\\,\\mathrm{m/s})^2+("+vy+"\\,\\mathrm{m/s})^2]="+qty(current.energy,"J");
  if(id==="potential")return "E_p=mgy=("+m+"\\,\\mathrm{kg})("+g+"\\,\\mathrm{m/s^2})("+y+"\\,\\mathrm{m})="+qty(current.potential,"J");
  if(id==="mechanical")return "E_m=E_k+E_p="+qty(current.energy,"J")+"+"+qty(current.potential,"J")+"="+qty(current.mechanical,"J");
  if(id==="momentum")return "p=m|\\vec v|=("+m+"\\,\\mathrm{kg})("+n(current.speed)+"\\,\\mathrm{m/s})="+qty(current.momentum,"kg\\,m/s");
  if(id==="force")return "|\\vec F|=m|\\vec a|=("+m+"\\,\\mathrm{kg})("+n(current.acceleration)+"\\,\\mathrm{m/s^2})="+qty(current.force,"N");
  if(id==="weight")return "W=mg=("+m+"\\,\\mathrm{kg})("+g+"\\,\\mathrm{m/s^2})="+qty(current.weight,"N");
  return "";
 };
 return <main className="sandbox-workspace">
  <header className="sandbox-heading"><div><span className="eyebrow">PHYSIMUS / EQUATION SANDBOX</span><h1>{w.title}</h1><p>{w.hint}</p></div><div className="sandbox-heading-actions"><button className="secondary-button" onClick={saveProject}><Save size={16}/>{language==="ID"?"Simpan proyek":"Save project"}</button><button className="secondary-button" onClick={()=>projectInputRef.current?.click()}><Upload size={16}/>{language==="ID"?"Muat proyek":"Load project"}</button><input ref={projectInputRef} className="hidden-file" type="file" accept=".json,.physimus.json,application/json" onChange={loadProject}/><button className="secondary-button" onClick={exportCsv}><Download size={16}/>{w.export}</button><button className="secondary-button" onClick={resetWorkspace}><RotateCcw size={16}/>{language==="ID"?"Pulihkan awal":"Restore starter"}</button></div></header>
  <div className="sandbox-project-status" role="status" aria-live="polite"><span className="ready-dot"/>{projectStatus|| (language==="ID"?"Autosimpan lokal aktif":"Local autosave enabled")}</div>
  <div className="sandbox-top-tabs" role="tablist" aria-label={w.title}>
    {(["equations","objects","examples","graph"] as EditorTab[]).map(tab=><button key={tab} role="tab" aria-selected={editorTab===tab} className={editorTab===tab?"active":""} onClick={()=>setEditorTab(tab)}>{tab==="equations"?w.tabEquations:tab==="objects"?w.tabObjects:tab==="examples"?w.tabExamples:w.tabGraph}</button>)}
  </div>
  <div className="sandbox-studio">
   <aside className="sandbox-editor">
    {editorTab==="equations"&&<>
      <div className="sandbox-editor-heading"><strong>{w.math}</strong><button onClick={add}><Plus size={15}/>{w.add}</button></div>
      <p className="sandbox-section-intro">{language==="ID"?"Ketik seperti notasi matematika. LaTeX akan terbentuk otomatis; gunakan saran operator untuk integral, sigma, dan turunan.":"Type in mathematical notation. LaTeX is generated automatically; use operator suggestions for integrals, summation and derivatives."}</p>
      <div className="sandbox-math-palette" aria-label={language==="ID"?"Simbol matematika":"Math symbols"}>{[{label:"θ",token:"theta"},{label:"ω",token:"omega"},{label:"α",token:"alpha"},{label:"β",token:"beta"},{label:"γ",token:"gamma"},{label:"δ",token:"delta"},{label:"φ",token:"phi"},{label:"ψ",token:"psi"},{label:"μ",token:"mu"},{label:"π",token:"pi"},{label:"σ",token:"sigma"},{label:"τ",token:"tau"},{label:"∫",token:"int(u^2, u, 0, x)"},{label:"∫ₐᵇ",token:"int(x^2, x, 0, 1)"},{label:"Σ",token:"sum(i^2, i, 1, 5)"},{label:"∏",token:"prod(i, i, 1, 5)"},{label:"d/dx",token:"diff(x^2, x)"},{label:"√",token:"sqrt(x)"},{label:"∛",token:"cbrt(x)"},{label:"sin",token:"sin(x)"},{label:"cos",token:"cos(x)"},{label:"ln",token:"ln(x)"}].map(item=><button key={item.label} type="button" onClick={()=>insertToken(item.token)} title={item.token}>{item.label}</button>)}</div>
      <div className="sandbox-equations">{rows.map((row,index)=>{const suggestions=equationSuggestions(row.text,language),scalar=scalarResults.find(result=>result.id===row.id),focus=()=>{setFocusedEquationId(row.id);setSuggestionSelection(old=>({...old,[row.id]:0}));},keys=(e:KeyboardEvent)=>{if(!suggestions.length)return;const currentSelection=suggestionSelection[row.id]??0;if(e.key==="ArrowDown"){e.preventDefault();setSuggestionSelection(old=>({...old,[row.id]:Math.min(suggestions.length-1,Math.max(0,currentSelection)+1)}));}else if(e.key==="ArrowUp"){e.preventDefault();setSuggestionSelection(old=>({...old,[row.id]:Math.max(0,(currentSelection<0?0:currentSelection)-1)}));}else if((e.key==="Enter"||e.key==="Tab")&&currentSelection>=0){e.preventDefault();applyEquationSuggestion(row,suggestions[Math.min(suggestions.length-1,currentSelection)]);}else if(e.key==="Escape"){e.preventDefault();setSuggestionSelection(old=>({...old,[row.id]:-1}));}};const field=mathLiveReady?createElement("math-field" as any,{ref:(el:MathfieldLike|null)=>{equationInputsRef.current[row.id]=el;if(el&&!el.dataset.physimusReady){el.value=equationToLatex(row.text);el.dataset.physimusReady="true";}},key:row.id,"aria-label":(language==="ID"?"Editor persamaan ":"Equation editor ")+(index+1),className:"sandbox-mathfield","virtual-keyboard-mode":"onfocus","smart-fence":"true","smart-superscript":"true","letter-shape-style":"tex",onFocus:focus,onInput:(event:{currentTarget:MathfieldLike})=>{const text=mathLiveToExpression(event.currentTarget.getValue("ascii-math"),event.currentTarget.getValue("latex"));update(row.id,text);setSuggestionSelection(old=>({...old,[row.id]:0}));},onKeyDown:keys}):<input ref={el=>{equationInputsRef.current[row.id]=el;}} aria-label={"Equation "+(index+1)} value={row.text} onFocus={focus} onSelect={e=>{equationSelectionsRef.current[row.id]={start:e.currentTarget.selectionStart??0,end:e.currentTarget.selectionEnd??0};}} onChange={e=>{update(row.id,e.target.value);equationSelectionsRef.current[row.id]={start:e.currentTarget.selectionStart??e.target.value.length,end:e.currentTarget.selectionEnd??e.target.value.length};setSuggestionSelection(old=>({...old,[row.id]:0}));}} onKeyDown={e=>keys(e.nativeEvent)} placeholder="x(t)=A*cos(omega*t)"/>;return <div className={row.enabled?"sandbox-equation-item":"sandbox-equation-item disabled"} key={row.id}><div className="sandbox-equation-editor"><div className="sandbox-equation-row"><span>{index+1}</span><button title={row.enabled?w.hide:w.show} onClick={()=>setRows(old=>old.map(q=>q.id===row.id?{...q,enabled:!q.enabled}:q))}>{row.enabled?<Eye size={14}/>:<EyeOff size={14}/>}</button>{field}<button title={w.delete} onClick={()=>{setRows(old=>old.filter(q=>q.id!==row.id));if(focusedEquationId===row.id)setFocusedEquationId(rows.find(q=>q.id!==row.id)?.id??0);}}><Trash2 size={14}/></button></div>{!mathLiveReady&&mathLiveFailed&&<p className="sandbox-editor-fallback-note">{language==="ID"?"Editor matematika penuh tidak dapat dimuat. Gunakan notasi teks pada kolom ini.":"The rich math editor could not load. Use text notation in this field."}</p>}</div>{scalar&&<button type="button" className={expandedScalarResults.includes(row.id)?"sandbox-scalar-result expanded":"sandbox-scalar-result"} aria-expanded={expandedScalarResults.includes(row.id)} onClick={()=>setExpandedScalarResults(old=>old.includes(row.id)?old.filter(id=>id!==row.id):[...old,row.id])}><span>{language==="ID"?"Nilai saat ini · buka rincian":"Current value · open details"}</span><strong>{Number.isFinite(scalar.value)?scalar.value.toPrecision(6):"—"}</strong>{expandedScalarResults.includes(row.id)&&(()=>{const compiled=valid.find(item=>item.id===row.id);return compiled?<small dangerouslySetInnerHTML={mathHtml(scalarSubstitutionLatex(row,compiled,parameterSet,scalar.value))}/>:null;})()}</button>}{suggestions.length>0&&(suggestionSelection[row.id]??0)>=0&&<div className="sandbox-math-suggestions" role="listbox">{suggestions.map((item,suggestionIndex)=><button type="button" role="option" aria-selected={(suggestionSelection[row.id]??0)===suggestionIndex} className={(suggestionSelection[row.id]??0)===suggestionIndex?"active":""} key={item.title} onMouseEnter={()=>setSuggestionSelection(old=>({...old,[row.id]:suggestionIndex}))} onClick={()=>applyEquationSuggestion(row,item)}><span dangerouslySetInnerHTML={{__html:renderSandboxLatex(item.description)}}/><strong>{item.title}</strong><small>{item.insert}</small></button>)}</div>}</div>;})}</div>
      <section className="sandbox-variable-panel">
        <div className="sandbox-panel-title"><strong>{w.variables}</strong><span>{usedVariables.length}</span></div>
        {usedVariables.length===0?<p className="sandbox-variable-empty">{w.noVariables}</p>:<div className="sandbox-variable-grid">{usedVariables.map(name=>{const meta=variableDescription(name,language);return <label key={name}><span>{meta.label} <code>{name}</code></span><div><input type="number" step="any" value={parameterSet[name]??variableDefaults(name)} onChange={e=>{const raw=e.currentTarget.value;if(raw.trim()==="")return;const next=Number(raw);if(Number.isFinite(next))setVariable(name,next);}}/><small>{meta.unit}</small></div></label>;})}</div>}
        <p className="sandbox-variable-help">{language==="ID"?"Nilai variabel langsung mengubah evaluasi persamaan dan lintasan saat ini. x dan t adalah variabel independen; pi dan e adalah konstanta.":"Changing a variable recalculates the expressions and trajectory. x and t are independent variables; pi and e are constants."}</p>
      </section>
    </>}
    {editorTab==="objects"&&<>
      <div className="sandbox-editor-heading"><strong>{w.tabObjects}</strong></div>
      <p className="sandbox-section-intro">{language==="ID"?"Tambahkan alat mekanika ke bidang koordinat. Setiap benda memiliki posisi dan properti sendiri.":"Add mechanics apparatus to the coordinate plane. Each item has its own position and properties."}</p>
      <div className="sandbox-object-library">{(["box","circle","spring","rope","pulley","wheel","beam","ramp","pendulum","mass"] as ObjectKind[]).map(kind=><button key={kind} onClick={()=>addSceneObject(kind)}><span className={"sandbox-object-icon "+kind}>{kind==="box"?"▰":kind==="circle"?"○":kind==="spring"?"∿":kind==="rope"?"⌁":kind==="pulley"?"◉":kind==="wheel"?"⊙":kind==="beam"?"▬":kind==="ramp"?"◢":kind==="pendulum"?"●":"▣"}</span><strong>{w.objectNames[kind]}</strong><Plus size={14}/></button>)}</div>
      <div className="sandbox-panel-title"><strong>{language==="ID"?"Objek pada bidang":"Objects on canvas"}</strong><span>{sceneObjects.length}</span></div>
      {sceneObjects.length===0?<p className="sandbox-variable-empty">{language==="ID"?"Belum ada objek. Pilih alat di atas untuk menambahkan.":"No objects yet. Choose an item above to add it."}</p>:<>
        <div className="sandbox-object-list">{sceneObjects.map(item=><div className={item.id===selectedObjectId?"sandbox-object-item selected":"sandbox-object-item"} key={item.id} onContextMenu={e=>{e.preventDefault();setSelectedObjectId(item.id);}}><button className="sandbox-object-select" onClick={()=>setSelectedObjectId(item.id)}><span>{w.objectNames[item.kind]}</span><small>#{item.id}</small></button><button className="sandbox-object-visibility" title={w.enabled} onClick={()=>updateSceneObject(item.id,"enabled",!item.enabled)}>{item.enabled?<Eye size={14}/>:<EyeOff size={14}/>}</button><button className="sandbox-object-remove" title={w.delete} onClick={()=>{setSceneObjects(old=>old.filter(v=>v.id!==item.id));if(selectedObjectId===item.id)setSelectedObjectId(null);}}><Trash2 size={14}/></button></div>)}</div>
        {selectedSceneObject&&<div className="sandbox-object-properties" ref={objectPropertiesRef}><strong>{w.objectNames[selectedSceneObject.kind]} #{selectedSceneObject.id}</strong>
          <div className="sandbox-object-switch-grid">
            <Toggle label={language==="ID"?"Tampilkan objek":"Show object"} value={selectedSceneObject.enabled} onClick={()=>updateSceneObject(selectedSceneObject.id,"enabled",!selectedSceneObject.enabled)}/>
            <Toggle label={language==="ID"?"Label nama/massa":"Name and mass label"} value={selectedSceneObject.showLabel} onClick={()=>updateSceneObject(selectedSceneObject.id,"showLabel",!selectedSceneObject.showLabel)}/>
            <Toggle label={language==="ID"?"Tandai jangkar visual":"Mark visual anchor"} value={selectedSceneObject.pinned} onClick={()=>updateSceneObject(selectedSceneObject.id,"pinned",!selectedSceneObject.pinned)}/>
            {(selectedSceneObject.kind==="pendulum"||selectedSceneObject.kind==="pulley"||selectedSceneObject.kind==="wheel")&&<Toggle label={language==="ID"?"Gravitasi aktif":"Gravity enabled"} value={selectedSceneObject.gravityEnabled} onClick={()=>updateSceneObject(selectedSceneObject.id,"gravityEnabled",!selectedSceneObject.gravityEnabled)}/>}
            {(selectedSceneObject.kind==="spring"||selectedSceneObject.kind==="rope")&&<Toggle label={language==="ID"?"Elemen elastis aktif":"Elastic element active"} value={selectedSceneObject.springEnabled} onClick={()=>updateSceneObject(selectedSceneObject.id,"springEnabled",!selectedSceneObject.springEnabled)}/>}
            {(selectedSceneObject.kind==="pulley"||selectedSceneObject.kind==="wheel")&&<Toggle label={language==="ID"?"Rotasi aktif":"Rotation enabled"} value={selectedSceneObject.rotationEnabled} onClick={()=>updateSceneObject(selectedSceneObject.id,"rotationEnabled",!selectedSceneObject.rotationEnabled)}/>}
            {(selectedSceneObject.kind==="spring"||selectedSceneObject.kind==="rope")&&<Toggle label={language==="ID"?"Redaman aktif":"Damping enabled"} value={selectedSceneObject.frictionEnabled} onClick={()=>updateSceneObject(selectedSceneObject.id,"frictionEnabled",!selectedSceneObject.frictionEnabled)}/>}
          </div>
          <div className="sandbox-property-grid">
            <label><span>{language==="ID"?"Posisi x":"Position x"}</span><div className="sandbox-number-unit"><input type="number" step=".1" value={selectedSceneObject.x} onChange={e=>updateSceneObject(selectedSceneObject.id,"x",Number(e.target.value))}/><small>m</small></div></label>
            <label><span>{language==="ID"?"Posisi y":"Position y"}</span><div className="sandbox-number-unit"><input type="number" step=".1" value={selectedSceneObject.y} onChange={e=>updateSceneObject(selectedSceneObject.id,"y",Number(e.target.value))}/><small>m</small></div></label>
          </div>
          <details className="sandbox-object-advanced"><summary>{language==="ID"?"Parameter numerik lanjutan":"Advanced numeric parameters"}</summary>
            <label className="sandbox-property-slider"><span>{w.objectMass} <output>{selectedSceneObject.mass.toFixed(1)} kg</output></span><input type="range" min=".1" max="50" step=".1" value={Math.min(50,selectedSceneObject.mass)} onChange={e=>updateSceneObject(selectedSceneObject.id,"mass",Number(e.target.value))}/></label>
            <label className="sandbox-property-slider"><span>{w.objectRadius} <output>{selectedSceneObject.radius.toFixed(2)} m</output></span><input type="range" min=".1" max="5" step=".05" value={Math.min(5,selectedSceneObject.radius)} onChange={e=>updateSceneObject(selectedSceneObject.id,"radius",Number(e.target.value))}/></label>
            {(selectedSceneObject.kind==="spring"||selectedSceneObject.kind==="rope")&&<label className="sandbox-property-slider"><span>{w.objectSpring} <output>{selectedSceneObject.stiffness.toFixed(0)} N/m</output></span><input type="range" min="0" max="300" step="1" value={selectedSceneObject.stiffness} onChange={e=>updateSceneObject(selectedSceneObject.id,"stiffness",Number(e.target.value))}/></label>}
            <label className="sandbox-property-slider"><span>{w.objectAngle} <output>{(selectedSceneObject.angle*180/Math.PI).toFixed(0)}°</output></span><input type="range" min="-180" max="180" step="1" value={selectedSceneObject.angle*180/Math.PI} onChange={e=>updateSceneObject(selectedSceneObject.id,"angle",Number(e.target.value)*Math.PI/180)}/></label>
            <label className="sandbox-property-slider"><span>{language==="ID"?"Panjang":"Length"} <output>{selectedSceneObject.length.toFixed(1)} m</output></span><input type="range" min=".1" max="10" step=".1" value={Math.min(10,selectedSceneObject.length)} onChange={e=>updateSceneObject(selectedSceneObject.id,"length",Number(e.target.value))}/></label>
            <label className="sandbox-property-slider"><span>{language==="ID"?"Redaman":"Damping"} <output>{selectedSceneObject.damping.toFixed(2)}</output></span><input type="range" min="0" max="1" step=".01" value={selectedSceneObject.damping} onChange={e=>updateSceneObject(selectedSceneObject.id,"damping",Number(e.target.value))}/></label>
            <label className="sandbox-property-slider"><span>{language==="ID"?"Koefisien gesek":"Friction coefficient"} <output>{selectedSceneObject.friction.toFixed(2)}</output></span><input type="range" min="0" max="1" step=".01" value={selectedSceneObject.friction} onChange={e=>updateSceneObject(selectedSceneObject.id,"friction",Number(e.target.value))}/></label>
            <label className="sandbox-property-slider"><span>{language==="ID"?"Koefisien restitusi":"Restitution coefficient"} <output>{selectedSceneObject.elasticity.toFixed(2)}</output></span><input type="range" min="0" max="1" step=".01" value={selectedSceneObject.elasticity} onChange={e=>updateSceneObject(selectedSceneObject.id,"elasticity",Number(e.target.value))}/></label>
          </details>
          <p>{language==="ID"?"Switch mengaktifkan perilaku visual objek. Parameter massa, ukuran, sudut, dan konstanta tetap dapat disetel. Properti belum menjadi constraint/gaya yang menghubungkan semua benda dalam satu solver mekanika.":"Switches control visual object behaviour. Mass, size, angle and constants remain adjustable. These properties are not yet constraints or forces in a unified multi-body mechanics solver."}</p>
        </div>}
      </>}
    </>}
    {editorTab==="examples"&&<>
      <div className="sandbox-editor-heading"><strong>{w.examples}</strong></div>
      <p className="sandbox-section-intro">{language==="ID"?"Pilih contoh untuk memuat persamaan, variabel, dan kondisi awal.":"Load a starter model with equations, variables and initial conditions."}</p>
      <div className="sandbox-example-list">
        <button onClick={()=>preset("circle")}><strong>01 · {language==="ID"?"Gerak melingkar beraturan":"Uniform circular motion"}</strong><SandboxMath value={String.raw`x(t)=A\cos(\omega t),\quad y(t)=A\sin(\omega t)`}/></button>
        <button onClick={()=>preset("projectile")}><strong>02 · {language==="ID"?"Gerak parabola":"Projectile motion"}</strong><SandboxMath value={String.raw`x(t)=v_0\cos\theta\,t,\quad y(t)=v_0\sin\theta\,t-\frac12gt^2`}/></button>
        <button onClick={()=>preset("spring")}><strong>03 · {language==="ID"?"Osilasi harmonik pegas":"Mass–spring SHM"}</strong><SandboxMath value={String.raw`x(t)=A\cos\left(\sqrt{\frac{k}{m}}\,t\right)`}/></button>
        <button onClick={()=>preset("mru")}><strong>04 · {language==="ID"?"Gerak lurus beraturan":"Uniform linear motion"}</strong><SandboxMath value={String.raw`x(t)=x_0+v_0t`}/></button>
        <button onClick={()=>preset("mrua")}><strong>05 · {language==="ID"?"Gerak lurus berubah beraturan":"Constant acceleration"}</strong><SandboxMath value={String.raw`x(t)=x_0+v_0t+\frac12at^2`}/></button>
        <button onClick={()=>preset("pendulum")}><strong>06 · {language==="ID"?"Bandul sudut kecil":"Small-angle pendulum"}</strong><SandboxMath value={String.raw`x(t)=L\sin\left(\theta_0\cos\left(\sqrt{\frac{g}{L}}\,t\right)\right)`}/></button>
        <button onClick={()=>preset("incline")}><strong>07 · {language==="ID"?"Balok pada bidang miring":"Block on an incline"}</strong><SandboxMath value={String.raw`a=g(\sin\theta-\mu_k\cos\theta)`}/></button>
        <button onClick={()=>preset("energy")}><strong>08 · {language==="ID"?"Energi pada bidang miring":"Energy on an incline"}</strong><SandboxMath value={String.raw`E_m=E_k+E_p`}/></button>
        <button onClick={()=>preset("curve")}><strong>09 · {language==="ID"?"Kurva fungsi kuadrat":"Quadratic function"}</strong><SandboxMath value={String.raw`y=0.2x^2-2`}/></button>
        <button onClick={()=>preset("integral")}><strong>10 · {language==="ID"?"Integral tentu akumulasi":"Definite integral accumulation"}</strong><SandboxMath value={String.raw`y=\int_0^x u^2\,du`}/></button>
        <button onClick={()=>preset("summation")}><strong>11 · {language==="ID"?"Jumlah deret sigma":"Sigma series"}</strong><SandboxMath value={String.raw`y=\sum_{i=1}^{n}i^2`}/></button>
        <button onClick={()=>preset("product")}><strong>12 · {language==="ID"?"Perkalian berindeks pi":"Indexed product operator"}</strong><SandboxMath value={String.raw`y=\prod_{i=1}^{n}i`}/></button>
        <button onClick={()=>preset("derivative")}><strong>13 · {language==="ID"?"Turunan fungsi sinus":"Derivative of sine"}</strong><SandboxMath value={String.raw`y=\frac{d}{dx}\sin x`}/></button>
        <button onClick={()=>preset("newton")}><strong>14 · {language==="ID"?"Hukum II Newton":"Newton's second law"}</strong><SandboxMath value={String.raw`F=ma`}/></button>
        <button onClick={()=>preset("weight")}><strong>15 · {language==="ID"?"Berat benda":"Weight"}</strong><SandboxMath value={String.raw`w=mg`}/></button>
        <button onClick={()=>preset("momentum")}><strong>16 · {language==="ID"?"Momentum linear":"Linear momentum"}</strong><SandboxMath value={String.raw`p=mv`}/></button>
        <button onClick={()=>preset("work")}><strong>17 · {language==="ID"?"Usaha oleh gaya":"Work by a force"}</strong><SandboxMath value={String.raw`W=Fd\cos\theta`}/></button>
        <button onClick={()=>preset("kinetic")}><strong>18 · {language==="ID"?"Energi kinetik":"Kinetic energy"}</strong><SandboxMath value={String.raw`E_k=\frac12mv^2`}/></button>
        <button onClick={()=>preset("springforce")}><strong>19 · {language==="ID"?"Gaya pemulih pegas":"Spring restoring force"}</strong><SandboxMath value={String.raw`F=-kx`}/></button>
        <button onClick={()=>preset("centripetal")}><strong>20 · {language==="ID"?"Gaya sentripetal":"Centripetal force"}</strong><SandboxMath value={String.raw`F_c=m\omega^2r`}/></button>
        <button onClick={()=>preset("potential")}><strong>21 · {language==="ID"?"Energi potensial gravitasi":"Gravitational potential energy"}</strong><SandboxMath value={String.raw`U=mgh`}/></button>
        <button onClick={()=>preset("impulse")}><strong>22 · {language==="ID"?"Impuls dan perubahan momentum":"Impulse and momentum change"}</strong><SandboxMath value={String.raw`J=F\Delta t`}/></button>
        <button onClick={()=>preset("torque")}><strong>23 · {language==="ID"?"Momen gaya / torsi":"Torque"}</strong><SandboxMath value={String.raw`\tau=I\alpha`}/></button>
        <button onClick={()=>preset("rotation")}><strong>24 · {language==="ID"?"Energi kinetik rotasi":"Rotational kinetic energy"}</strong><SandboxMath value={String.raw`K_{\mathrm{rot}}=\frac12I\omega^2`}/></button>
        <button onClick={()=>preset("springenergy")}><strong>25 · {language==="ID"?"Energi potensial pegas":"Spring potential energy"}</strong><SandboxMath value={String.raw`U_s=\frac12kx^2`}/></button>
        <button onClick={()=>preset("friction")}><strong>26 · {language==="ID"?"Gaya gesek pada bidang miring":"Friction on an incline"}</strong><SandboxMath value={String.raw`f_k=\mu_kN,\quad N=mg\cos\theta`}/></button>
        <button onClick={()=>preset("components")}><strong>27 · {language==="ID"?"Komponen gaya":"Force components"}</strong><SandboxMath value={String.raw`F_x=F\cos\theta,\quad F_y=F\sin\theta`}/></button>
        <button onClick={()=>preset("torricelli")}><strong>28 · {language==="ID"?"Persamaan Torricelli":"Torricelli equation"}</strong><SandboxMath value={String.raw`v=\sqrt{v_0^2+2as}`}/></button>
        <button onClick={()=>preset("power")}><strong>29 · {language==="ID"?"Daya mekanik":"Mechanical power"}</strong><SandboxMath value={String.raw`P=Fv`}/></button>
        <button onClick={()=>preset("gravitation")}><strong>30 · {language==="ID"?"Hukum gravitasi Newton":"Newtonian gravitation"}</strong><SandboxMath value={String.raw`F=G\frac{m_1m_2}{r^2}`}/></button>
        <button onClick={()=>preset("angularmomentum")}><strong>31 · {language==="ID"?"Momentum sudut":"Angular momentum"}</strong><SandboxMath value={String.raw`H=I\omega`}/></button>
        <button onClick={()=>preset("damped")}><strong>32 · {language==="ID"?"Osilasi teredam":"Damped oscillation"}</strong><SandboxMath value={String.raw`x=Ae^{-\beta t}\cos(\omega_dt)`}/></button>
        <button onClick={()=>preset("workenergy")}><strong>33 · {language==="ID"?"Teorema usaha–energi":"Work–energy theorem"}</strong><SandboxMath value={String.raw`W_{\mathrm{net}}=\frac12m(v^2-v_0^2)`}/></button>
        <button onClick={()=>preset("dampedforce")}><strong>34 · {language==="ID"?"Gaya redaman viskos":"Viscous damping force"}</strong><SandboxMath value={String.raw`F_d=-cv`}/></button>
        <button onClick={()=>preset("staticfriction")}><strong>35 · {language==="ID"?"Batas gaya gesek statis":"Maximum static friction"}</strong><SandboxMath value={String.raw`f_{s,\max}=\mu_sN`}/></button>
        <button onClick={()=>preset("angularkinematics")}><strong>36 · {language==="ID"?"Kinematika rotasi":"Rotational kinematics"}</strong><SandboxMath value={String.raw`\omega=\omega_0+\alpha t`}/></button>
      </div>
    </>}
    {editorTab==="graph"&&<>
      <div className="sandbox-editor-heading"><strong>{w.tabGraph}</strong></div>
      <div className="sandbox-viewport"><span className="eyebrow">{w.view}</span>{([["xmin",w.xmin],["xmax",w.xmax],["ymin",w.ymin],["ymax",w.ymax]] as const).map(([key,label])=><label key={key}><span>{label}</span><div className="sandbox-number-unit"><input type="number" value={view[key]} step="1" onChange={e=>updateBound(key,Number(e.target.value))}/><small>m</small></div></label>)}</div>
      <details className="sandbox-syntax" open><summary>{w.syntax}</summary><p>{w.syntaxText}</p><p>y=f(x), x(t)=..., y(t)=...</p></details>
      <div className="sandbox-toolbar-options">
        <Toggle label={w.grid} value={showGrid} onClick={()=>setShowGrid(v=>!v)}/>
        <Toggle label={w.axes} value={showAxes} onClick={()=>setShowAxes(v=>!v)}/>
        <Toggle label={w.trail} value={showTrail} onClick={()=>setShowTrail(v=>!v)}/>
      </div>
    </>}
    <div className="sandbox-validation"><span className="eyebrow">{w.status}</span><p className={warning?"bad":"good"}>{warning?<><AlertTriangle size={14}/>{w.bad}</>:<><Sparkles size={14}/>{w.ok}</>}</p>{errors.map(e=><small key={e.id}>{e.text}: {localizedSandboxError(e.error,language)}</small>)}{dimensionErrors.map(e=><small key={"dimension-"+e.id}>{e.text}: {language==="ID"?"ketidaksesuaian dimensi SI atau argumen fungsi berdimensi":"SI dimensional mismatch or a dimensioned function argument"}</small>)}{dimensionUnverified.map(e=><small key={"unverified-"+e.id}>{e.text}: {language==="ID"?"dimensi belum dapat diverifikasi; periksa satuan setiap variabel":"dimensions could not be verified; check every variable unit"}</small>)}{parsed.length===0&&<small>{w.empty}</small>}</div>
   </aside>   <section className="sandbox-main">
    <div className="sandbox-toolbar"><div className="sandbox-switches">
     <Toggle label={w.grid} value={showGrid} onClick={()=>setShowGrid(v=>!v)}/><Toggle label={w.axes} value={showAxes} onClick={()=>setShowAxes(v=>!v)}/><Toggle label={w.trail} value={showTrail} onClick={()=>setShowTrail(v=>!v)}/><Toggle label={w.velocity} value={showVelocity} onClick={()=>setShowVelocity(v=>!v)}/><Toggle label={w.acceleration} value={showAcceleration} onClick={()=>setShowAcceleration(v=>!v)}/><Toggle label={w.force} value={showForce} onClick={()=>setShowForce(v=>!v)}/><Toggle label={language==="ID"?"Berat":"Weight"} value={showWeight} onClick={()=>setShowWeight(v=>!v)}/><Toggle label={language==="ID"?"Momentum":"Momentum"} value={showMomentum} onClick={()=>setShowMomentum(v=>!v)}/><Toggle label={w.energy} value={showEnergy} onClick={()=>setShowEnergy(v=>!v)}/><Toggle label={w.labels} value={showLabels} onClick={()=>setShowLabels(v=>!v)}/>
    </div><div className="sandbox-zoom"><button title={language==="ID"?"Perbesar":"Zoom in"} onClick={()=>zoom(1.25)}><Plus size={15}/></button><button title={language==="ID"?"Perkecil":"Zoom out"} onClick={()=>zoom(.8)}><Minus size={15}/></button><button title={language==="ID"?"Atur ulang zoom":"Reset zoom"} onClick={()=>{setScale(1);setView({xmin:-10,xmax:10,ymin:-10,ymax:10});}}><RotateCcw size={15}/></button></div></div>
    <div className="sandbox-canvas-wrap"><canvas ref={canvasRef}
      onPointerDown={e=>{if(e.button!==0)return;const rect=e.currentTarget.getBoundingClientRect(),spanX=(view.xmax-view.xmin)/scale,spanY=(view.ymax-view.ymin)/scale,minX=(view.xmin+view.xmax)/2-spanX/2,minY=(view.ymin+view.ymax)/2-spanY/2,worldX=minX+(e.clientX-rect.left-58)/Math.max(1,rect.width-78)*spanX,worldY=minY+spanY-(e.clientY-rect.top-22)/Math.max(1,rect.height-62)*spanY;const nearest=sceneObjects.filter(item=>item.enabled).map(item=>({item,distance:Math.hypot(item.x-worldX,item.y-worldY)})).sort((a,b)=>a.distance-b.distance)[0];if(nearest&&nearest.distance<=Math.max(.45,nearest.item.radius*1.35)){setSelectedObjectId(nearest.item.id);setEditorTab("objects");if(nearest.item.pinned)return;dragRef.current={kind:"object",x:e.clientX,y:e.clientY,view:{...view},id:nearest.item.id,objectX:nearest.item.x,objectY:nearest.item.y};}else dragRef.current={kind:"pan",x:e.clientX,y:e.clientY,view:{...view}};e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{const rect=e.currentTarget.getBoundingClientRect();const active=dragRef.current;if(active){const dx=e.clientX-active.x,dy=e.clientY-active.y,spanX=(active.view.xmax-active.view.xmin)/scale,spanY=(active.view.ymax-active.view.ymin)/scale;if(active.kind==="pan"){const shiftX=-dx/Math.max(1,rect.width-78)*spanX,shiftY=dy/Math.max(1,rect.height-62)*spanY;pendingViewRef.current={xmin:active.view.xmin+shiftX,xmax:active.view.xmax+shiftX,ymin:active.view.ymin+shiftY,ymax:active.view.ymax+shiftY};}else{pendingObjectRef.current={id:active.id,x:active.objectX+dx/Math.max(1,rect.width-78)*spanX,y:active.objectY-dy/Math.max(1,rect.height-62)*spanY};}if(dragFrameRef.current===null)dragFrameRef.current=requestAnimationFrame(()=>{if(pendingViewRef.current)setView(pendingViewRef.current);if(pendingObjectRef.current){const pos=pendingObjectRef.current;setSceneObjects(old=>old.map(item=>item.id===pos.id&&!item.pinned?{...item,x:pos.x,y:pos.y}:item));}pendingViewRef.current=null;pendingObjectRef.current=null;dragFrameRef.current=null;});}
        const spanX=(view.xmax-view.xmin)/scale,spanY=(view.ymax-view.ymin)/scale,minX=(view.xmin+view.xmax)/2-spanX/2,minY=(view.ymin+view.ymax)/2-spanY/2;pendingCursorRef.current={x:minX+(e.clientX-rect.left-58)/Math.max(1,rect.width-78)*spanX,y:minY+spanY-(e.clientY-rect.top-22)/Math.max(1,rect.height-62)*spanY};if(cursorFrameRef.current===null)cursorFrameRef.current=requestAnimationFrame(()=>{setCursor(pendingCursorRef.current);cursorFrameRef.current=null;});}}
      onPointerUp={e=>{dragRef.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}}
      onPointerCancel={()=>{dragRef.current=null;}}
      onContextMenu={e=>{e.preventDefault();const rect=e.currentTarget.getBoundingClientRect(),spanX=(view.xmax-view.xmin)/scale,spanY=(view.ymax-view.ymin)/scale,minX=(view.xmin+view.xmax)/2-spanX/2,minY=(view.ymin+view.ymax)/2-spanY/2,worldX=minX+(e.clientX-rect.left-58)/Math.max(1,rect.width-78)*spanX,worldY=minY+spanY-(e.clientY-rect.top-22)/Math.max(1,rect.height-62)*spanY;const nearest=sceneObjects.filter(item=>item.enabled).map(item=>({item,distance:Math.hypot(item.x-worldX,item.y-worldY)})).sort((a,b)=>a.distance-b.distance)[0];if(nearest&&nearest.distance<Math.max(spanX,spanY)*.08){setSelectedObjectId(nearest.item.id);setEditorTab("objects");}}}
      onWheel={e=>{e.preventDefault();zoom(e.deltaY<0?1.12:.89);}}
      onPointerLeave={()=>{if(!dragRef.current)setCursor(null);}}/><span className="sandbox-canvas-badge">{hasMotion?w.parametric:w.function} · SI</span><span className="sandbox-cursor">{cursor?"x "+cursor.x.toFixed(2)+" · y "+cursor.y.toFixed(2):w.inspector}</span><span className="sandbox-pan-hint">{language==="ID"?"Seret ruang kosong untuk menggeser; seret objek untuk memindahkan. Objek terkunci tidak dapat digeser.":"Drag empty space to pan; drag an object to move it. Pinned objects cannot be moved."}</span><span className="sandbox-context-hint">{language==="ID"?"Klik kanan objek untuk membuka propertinya":"Right-click an object to edit its properties"}</span></div>
    <div className="sandbox-playback"><button className="play-control" disabled={!hasMotion||warning} onClick={()=>{if(time>=duration)reset();setPlaying(v=>!v);}}>{playing?<Pause size={18}/>:<Play size={18} fill="currentColor"/>}</button><button className="reset-control" onClick={reset}><RotateCcw size={16}/></button><div className="sandbox-timeline"><div><span>{w.time}</span><strong>{time.toFixed(2)} / {duration.toFixed(1)} s</strong></div><input type="range" min="0" max={duration} step=".01" value={time} onChange={e=>{setTime(Number(e.target.value));timeRef.current=Number(e.target.value);}}/></div><label>{w.duration}<div className="sandbox-number-unit"><input type="number" min="1" max="120" value={duration} onChange={e=>setDuration(Math.max(1,Math.min(120,Number(e.target.value)||1)))}/><small>s</small></div></label><label>{w.mass}<div className="sandbox-number-unit"><input type="number" min=".01" max="10000" step=".1" value={mass} onChange={e=>setMass(Math.max(.01,Math.min(10000,Number(e.target.value)||1)))}/><small>kg</small></div></label><label>{w.object}<select value={object} onChange={e=>setObject(e.target.value as SandboxDisplayObject)}><option value="particle">{w.particle}</option><option value="ball">{w.ball}</option><option value="cart">{w.cart}</option><option value="satellite">{w.satellite}</option><option value="rocket">{w.rocket}</option></select></label></div>
    <div className="sandbox-analysis">
      <strong>{language==="ID"?"Pengukuran langsung · klik untuk melihat persamaan":"Live measurements · click to inspect equations"}</strong>
      {current ? (
        <div className="sandbox-analysis-grid">
          <button type="button" className={expandedMeasurements.includes("position")?"sandbox-measurement expanded":"sandbox-measurement"} onClick={()=>setExpandedMeasurements(old=>old.includes("position")?old.filter(id=>id!=="position"):[...old,"position"])} aria-expanded={expandedMeasurements.includes("position")}><span>{language==="ID"?"Posisi":"Position"}</span><b>{current.x.toFixed(2)}, {current.y.toFixed(2)} m</b>{expandedMeasurements.includes("position")&&<small dangerouslySetInnerHTML={mathHtml(measurementFormula("position"))}/>}</button>
          <button type="button" className={expandedMeasurements.includes("velocity")?"sandbox-measurement expanded":"sandbox-measurement"} onClick={()=>setExpandedMeasurements(old=>old.includes("velocity")?old.filter(id=>id!=="velocity"):[...old,"velocity"])} aria-expanded={expandedMeasurements.includes("velocity")}><span>{language==="ID"?"Kelajuan":"Speed"}</span><b>{current.speed.toFixed(2)} m/s</b>{expandedMeasurements.includes("velocity")&&<small dangerouslySetInnerHTML={mathHtml(measurementFormula("velocity"))}/>}</button>
          <button type="button" className={expandedMeasurements.includes("acceleration")?"sandbox-measurement expanded":"sandbox-measurement"} onClick={()=>setExpandedMeasurements(old=>old.includes("acceleration")?old.filter(id=>id!=="acceleration"):[...old,"acceleration"])} aria-expanded={expandedMeasurements.includes("acceleration")}><span>{language==="ID"?"Percepatan":"Acceleration"}</span><b>{current.acceleration.toFixed(2)} m/s²</b>{expandedMeasurements.includes("acceleration")&&<small dangerouslySetInnerHTML={mathHtml(measurementFormula("acceleration"))}/>}</button>
          {showEnergy && <>
            <button type="button" className={expandedMeasurements.includes("kinetic")?"sandbox-measurement expanded":"sandbox-measurement"} onClick={()=>setExpandedMeasurements(old=>old.includes("kinetic")?old.filter(id=>id!=="kinetic"):[...old,"kinetic"])} aria-expanded={expandedMeasurements.includes("kinetic")}><span>{language==="ID"?"Energi kinetik":"Kinetic energy"}</span><b>{current.energy.toFixed(2)} J</b>{expandedMeasurements.includes("kinetic")&&<small dangerouslySetInnerHTML={mathHtml(measurementFormula("kinetic"))}/>}</button>
            <button type="button" className={expandedMeasurements.includes("potential")?"sandbox-measurement expanded":"sandbox-measurement"} onClick={()=>setExpandedMeasurements(old=>old.includes("potential")?old.filter(id=>id!=="potential"):[...old,"potential"])} aria-expanded={expandedMeasurements.includes("potential")}><span>{language==="ID"?"Energi potensial":"Potential energy"}</span><b>{current.potential.toFixed(2)} J</b>{expandedMeasurements.includes("potential")&&<small dangerouslySetInnerHTML={mathHtml(measurementFormula("potential"))}/>}</button>
            <button type="button" className={expandedMeasurements.includes("mechanical")?"sandbox-measurement expanded":"sandbox-measurement"} onClick={()=>setExpandedMeasurements(old=>old.includes("mechanical")?old.filter(id=>id!=="mechanical"):[...old,"mechanical"])} aria-expanded={expandedMeasurements.includes("mechanical")}><span>{language==="ID"?"Energi mekanik":"Mechanical energy"}</span><b>{current.mechanical.toFixed(2)} J</b>{expandedMeasurements.includes("mechanical")&&<small dangerouslySetInnerHTML={mathHtml(measurementFormula("mechanical"))}/>}</button>
          </>}
          {showMomentum && <button type="button" className={expandedMeasurements.includes("momentum")?"sandbox-measurement expanded":"sandbox-measurement"} onClick={()=>setExpandedMeasurements(old=>old.includes("momentum")?old.filter(id=>id!=="momentum"):[...old,"momentum"])} aria-expanded={expandedMeasurements.includes("momentum")}><span>Momentum</span><b>{current.momentum.toFixed(2)} kg·m/s</b>{expandedMeasurements.includes("momentum")&&<small dangerouslySetInnerHTML={mathHtml(measurementFormula("momentum"))}/>}</button>}
          {showForce && <button type="button" className={expandedMeasurements.includes("force")?"sandbox-measurement expanded":"sandbox-measurement"} onClick={()=>setExpandedMeasurements(old=>old.includes("force")?old.filter(id=>id!=="force"):[...old,"force"])} aria-expanded={expandedMeasurements.includes("force")}><span>{language==="ID"?"Resultan gaya":"Net force"}</span><b>{current.force.toFixed(2)} N</b>{expandedMeasurements.includes("force")&&<small dangerouslySetInnerHTML={mathHtml(measurementFormula("force"))}/>}</button>}
          {showWeight && <button type="button" className={expandedMeasurements.includes("weight")?"sandbox-measurement expanded":"sandbox-measurement"} onClick={()=>setExpandedMeasurements(old=>old.includes("weight")?old.filter(id=>id!=="weight"):[...old,"weight"])} aria-expanded={expandedMeasurements.includes("weight")}><span>{language==="ID"?"Berat":"Weight"}</span><b>{current.weight.toFixed(2)} N</b>{expandedMeasurements.includes("weight")&&<small dangerouslySetInnerHTML={mathHtml(measurementFormula("weight"))}/>}</button>}
        </div>
      ) : <p className="sandbox-empty">{w.notMotion}</p>}
      <p className="sandbox-footnote">{w.warning} {w.noBackend}</p>
    </div>
   </section>
  </div>
 </main>;
}
