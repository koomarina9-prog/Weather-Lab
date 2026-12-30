import {useLoader} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {random, staticFile} from 'remotion';
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RealBuildings} from './RealCity';

// 1 = 1m. x는 동쪽, z는 남쪽. 노선·정류장·건물·한강은 실제 좌표, 가로수·차·간판·정류장 모양은 연출이다
const TO_METERS = 1 / 0.7185;
export const HAZE = '#DCE6EA';

// 시간대: 0 = 오후, 0.5 = 해 질 무렵, 1 = 노을. 해는 서쪽 하늘을 따라 내려간다
const MOODS = {
	low: ['#DCE6EA', '#F6D9A8', '#FF9A4E'],
	mid: ['#9CC8E8', '#E3C3A6', '#E8707A'],
	high: ['#3F8AD2', '#5F8FC4', '#3E4A8C'],
	cloud: ['#FFFFFF', '#FFE6C2', '#FF9C86'],
	light: ['#FFE6BE', '#FFC27A', '#FF8A4A'],
	top: ['#DCEBFF', '#D5DDF2', '#A9A3D6'],
	floor: ['#C9BCA6', '#CDB08C', '#9A7470'],
	deep: ['#2F6F8F', '#4A6C86', '#4A3F6B'],
	water: ['#A9D0E8', '#EFC79A', '#FF9E6C'],
} as const;
export type Mood = Record<keyof typeof MOODS, THREE.Color> & {readonly sun: THREE.Vector3; readonly dusk: number};
export const moodAt = (dusk: number): Mood => {
	const i = dusk < 0.5 ? 0 : 1;
	const t = Math.min(1, Math.max(0, dusk * 2 - i));
	const colors = Object.fromEntries(Object.entries(MOODS).map(([k, c]) => [k, new THREE.Color(c[i]).lerp(new THREE.Color(c[i + 1]), t)])) as Record<keyof typeof MOODS, THREE.Color>;
	// 방위(북쪽에서 서쪽으로 잰 라디안)와 높이
	const turn = [2.3, 1.45, 0.63];
	const a = turn[i] + (turn[i + 1] - turn[i]) * t;
	const high = [0.72, 0.3, 0.085];
	const h = high[i] + (high[i + 1] - high[i]) * t;
	return {...colors, dusk, sun: new THREE.Vector3(-Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h))};
};
const FONT = '"Noto Sans KR"';

export type Stop = {readonly name: string; readonly id: string; readonly s: number};
export type Scene = {
	readonly route: [number, number][];
	readonly stops: Stop[];
	readonly gaps: [number, number, number][];
	readonly roads: number[][];
	readonly parks: number[][];
	readonly water: number[][];
	readonly shops: number[][];
};

export const useScene = (file: string) => {
	const raw = useLoader(THREE.FileLoader, staticFile(file)) as string;
	return useMemo(() => JSON.parse(raw) as Scene, [raw]);
};

/** 노선의 s(m) 지점에서 오른쪽으로 side(m) 떨어진 곳 */
export const place = (scene: Scene, s: number, side: number) => {
	const r = scene.route;
	const at = (v: number) => {
		const i = Math.min(r.length - 2, Math.max(0, Math.floor(v / 2)));
		const t = v / 2 - i;
		return [r[i][0] + (r[i + 1][0] - r[i][0]) * t, r[i][1] + (r[i + 1][1] - r[i][1]) * t];
	};
	const [x, z] = at(s);
	const a = at(s - 3);
	const b = at(s + 3);
	const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
	const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
	return {x: x - dz * side, z: z + dx * side, dx, dz, yaw: Math.atan2(-dx, -dz)};
};

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false) => {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	draw(c.getContext('2d') as CanvasRenderingContext2D);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 16;
	if (repeat) {
		t.wrapS = THREE.RepeatWrapping;
		t.wrapT = THREE.RepeatWrapping;
	}
	return t;
};

const speckle = (g: CanvasRenderingContext2D, w: number, h: number, n: number, key: string) => {
	for (let i = 0; i < n; i++) {
		g.fillStyle = random(`${key}c${i}`) > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
		g.fillRect(random(`${key}x${i}`) * w, random(`${key}y${i}`) * h, 3, 3);
	}
};

const ROAD = 13;
const LANE = 3.2;
const roadTexture = () =>
	canvas(1664, 768, (g) => {
		const m = 64;
		g.fillStyle = '#5B6066';
		g.fillRect(0, 0, 1664, 768);
		speckle(g, 1664, 768, 9000, 'road');
		const x = (v: number) => (v + ROAD) * m;
		g.fillStyle = '#F2B632';
		g.fillRect(x(-0.28), 0, 10, 768);
		g.fillRect(x(0.12), 0, 10, 768);
		g.fillStyle = '#EEF0EE';
		for (const side of [-1, 1]) {
			for (let k = 1; k < 4; k++) g.fillRect(x(side * LANE * k) - 5, 0, 10, 320);
			g.fillRect(x(side * 12.75) - 5, 0, 9, 768);
		}
	}, true);

const pavingTexture = () =>
	canvas(512, 512, (g) => {
		g.fillStyle = '#C3BDB2';
		g.fillRect(0, 0, 512, 512);
		for (let r = 0; r < 16; r++) {
			for (let c = -1; c < 8; c++) {
				const v = Math.floor(186 + random(`pv${r}-${c}`) * 26);
				g.fillStyle = `rgb(${v},${v - 6},${v - 18})`;
				g.fillRect(c * 64 + (r % 2) * 32 + 1.5, r * 32 + 1.5, 61, 29);
			}
		}
		speckle(g, 512, 512, 1500, 'pave');
	}, true);

const grassTexture = () => {
	const t = canvas(1024, 1024, (g) => {
		g.fillStyle = '#7FA95E';
		g.fillRect(0, 0, 1024, 1024);
		for (let i = 0; i < 26000; i++) {
			const [x, y] = [random(`gx${i}`) * 1024, random(`gy${i}`) * 1024];
			g.strokeStyle = ['rgba(86,128,58,0.55)', 'rgba(152,190,106,0.5)', 'rgba(112,152,76,0.6)', 'rgba(190,200,120,0.3)'][i % 4];
			g.lineWidth = 1.6;
			g.beginPath();
			g.moveTo(x, y);
			g.lineTo(x + (random(`ga${i}`) - 0.5) * 8, y - 6 - random(`gb${i}`) * 9);
			g.stroke();
		}
	}, true);
	t.repeat.set(1 / 5, 1 / 5);
	return t;
};

// 한강공원 산책로(연출). 물가를 따라 돈다
const PATHS = [
	[5, 0, 1612, 646, 1580, 632, 1553, 620.5],
	[5, 0, 1478, 690, 1497, 668, 1518, 648, 1543, 627, 1553, 619, 1562, 607, 1586, 588, 1606, 580],
];

const strip = (scene: Scene, from: number, to: number, a: number, b: number, y: number, vMeters: number, uSpan = 1) => {
	const p: number[] = [];
	const n: number[] = [];
	const uv: number[] = [];
	const index: number[] = [];
	const steps = Math.max(1, Math.ceil((to - from) / 4));
	for (let i = 0; i <= steps; i++) {
		const s = from + ((to - from) * i) / steps;
		const l = place(scene, s, a);
		const r = place(scene, s, b);
		p.push(l.x, y, l.z, r.x, y, r.z);
		n.push(0, 1, 0, 0, 1, 0);
		uv.push(0, s / vMeters, uSpan, s / vMeters);
		if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
	g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
	g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
	g.setIndex(index);
	return g;
};

// 옆면(연석·다리 옆)
const skirt = (scene: Scene, from: number, to: number, side: number, low: number, high: number) => {
	const p: number[] = [];
	const n: number[] = [];
	const uv: number[] = [];
	const index: number[] = [];
	const steps = Math.max(1, Math.ceil((to - from) / 4));
	for (let i = 0; i <= steps; i++) {
		const q = place(scene, from + ((to - from) * i) / steps, side);
		p.push(q.x, low, q.z, q.x, high, q.z);
		const o = -Math.sign(side);
		n.push(-q.dz * o, 0, q.dx * o, -q.dz * o, 0, q.dx * o);
		uv.push(0, 0, 0, 1);
		if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
	g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
	g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
	g.setIndex(index);
	return g;
};

const flat = (rings: number[][], y: number) =>
	mergeGeometries(
		rings
			.filter((r) => r.length >= 8)
			.map((r) => {
				const s = new THREE.Shape();
				for (let i = 0; i < r.length; i += 2) (i ? s.lineTo : s.moveTo).call(s, r[i], -r[i + 1]);
				return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, y, 0);
			}),
	);

const ribbons = (roads: number[][], y: number) => {
	const p: number[] = [];
	const n: number[] = [];
	for (const [w, , ...c] of roads) {
		for (let i = 2; i < c.length; i += 2) {
			const [ax, az, bx, bz] = [c[i - 2], c[i - 1], c[i], c[i + 1]];
			const l = Math.hypot(bx - ax, bz - az);
			if (l < 0.1) continue;
			const ex = ((bx - ax) / l) * w * 0.25;
			const ez = ((bz - az) / l) * w * 0.25;
			const ox = (-(bz - az) / l) * (w / 2);
			const oz = ((bx - ax) / l) * (w / 2);
			const q = [
				[ax - ex - ox, az - ez - oz],
				[ax - ex + ox, az - ez + oz],
				[bx + ex + ox, bz + ez + oz],
				[bx + ex - ox, bz + ez - oz],
			];
			for (const k of [0, 1, 2, 0, 2, 3]) {
				p.push(q[k][0], y, q[k][1]);
				n.push(0, 1, 0);
			}
		}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
	g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
	return g;
};

const NOISE = /* glsl */ `
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n2(p);p=p*2.03+17.;a*=.5;}return v;}`;

const Sky: React.FC<{readonly eye: THREE.Vector3; readonly time: number; readonly mood: Mood}> = ({eye, time, mood}) => {
	const material = useMemo(
		() =>
			new THREE.ShaderMaterial({
				side: THREE.BackSide,
				depthWrite: false,
				depthTest: false,
				uniforms: {time: {value: 0}, dusk: {value: 0}, sun: {value: mood.sun}, low: {value: mood.low}, high: {value: mood.high}, mid: {value: mood.mid}, cloud: {value: mood.cloud}},
				vertexShader: 'varying vec3 d; void main(){d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
				fragmentShader: `varying vec3 d; uniform float time,dusk; uniform vec3 sun,low,mid,high,cloud; ${NOISE}
				void main(){vec3 v=normalize(d); float y=max(v.y,0.);
				vec3 c=mix(low,mid,smoothstep(0.,.16,y)); c=mix(c,high,smoothstep(.12,.75,y));
				vec2 q=v.xz/(y+.18)*1.5+vec2(time*.006,0.); float k=smoothstep(.5,.82,fbm(q))*smoothstep(.02,.2,y);
				c=mix(c,cloud,k*.82); float s=max(dot(v,sun),0.); c+=mix(vec3(1.,.82,.55),vec3(1.,.5,.18),dusk)*(pow(s,350.)*(1.2-dusk*.7)+pow(s,12.)*(.18+dusk*.28));
				c=mix(c,vec3(1.,.93,.7),smoothstep(.99955,.9997,s)*smoothstep(.3,.7,dusk)); c=min(c,vec3(1.));
				gl_FragColor=vec4(c,1.); #include <colorspace_fragment>
				}`.replace(' #include', '\n#include'),
			}),
		[],
	);
	const u = material.uniforms;
	u.time.value = time;
	u.dusk.value = mood.dusk;
	u.sun.value = mood.sun;
	u.low.value = mood.low;
	u.mid.value = mood.mid;
	u.high.value = mood.high;
	u.cloud.value = mood.cloud;
	return (
		<mesh position={eye} material={material} renderOrder={-30} frustumCulled={false}>
			<sphereGeometry args={[4000, 48, 32]} />
		</mesh>
	);
};

const Water: React.FC<{readonly geometry: THREE.BufferGeometry; readonly time: number; readonly mood: Mood}> = ({geometry, time, mood}) => {
	const material = useMemo(
		() =>
			new THREE.ShaderMaterial({
				depthWrite: false,
				uniforms: {time: {value: 0}, dusk: {value: 0}, sun: {value: mood.sun}, deep: {value: mood.deep}, sky: {value: mood.water}, haze: {value: mood.low}},
				vertexShader: 'varying vec3 w; void main(){vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q;}',
				fragmentShader: `varying vec3 w; uniform float time,dusk; uniform vec3 sun,deep,sky,haze; ${NOISE}
				float wave(vec2 p){return n2(p*.55+vec2(time*.7,time*.3))*.6+n2(p*1.7-vec2(time*.9,-time*.5))*.28+n2(p*.09+time*.1)*1.4;}
				void main(){vec3 v=cameraPosition-w; float dist=length(v); v/=dist; vec2 p=w.xz; float e=.35, f=1./(1.+dist*.012);
				float a=wave(p); vec3 n=normalize(vec3((a-wave(p+vec2(e,0.)))*f*.9,1.,(a-wave(p+vec2(0.,e)))*f*.9));
				float fr=.12+.88*pow(1.-max(dot(n,v),0.),3.); vec3 c=mix(deep,sky,fr);
				float g=pow(max(dot(reflect(-sun,n),v),0.),90.); c+=mix(vec3(1.,.9,.7),vec3(1.,.62,.28),dusk)*(g*.9+dusk*.45*pow(max(dot(reflect(-sun,n),v),0.),14.));
				c=mix(c,haze,1.-exp(-dist*.00028)); gl_FragColor=vec4(c,1.);
				#include <colorspace_fragment>
				}`,
			}),
		[],
	);
	const u = material.uniforms;
	u.time.value = time;
	u.dusk.value = mood.dusk;
	u.sun.value = mood.sun;
	u.deep.value = mood.deep;
	u.sky.value = mood.water;
	u.haze.value = mood.low;
	return <mesh geometry={geometry} material={material} renderOrder={-18} frustumCulled={false} />;
};

const inGap = (scene: Scene, side: number, s: number, pad = 0) => scene.gaps.some(([k, a, b]) => k === side && s > a - pad && s < b + pad);

const LAST_WALK = 4030; // 여기부터는 다리 아래 구간
const DECK = [4010, 5480] as const;

const Instances: React.FC<{readonly geometry: THREE.BufferGeometry; readonly matrices: THREE.Matrix4[]; readonly colors?: string[]; readonly shadow?: boolean; readonly children: React.ReactNode}> = ({geometry, matrices, colors, shadow = true, children}) => {
	const ref = useRef<THREE.InstancedMesh>(null);
	useLayoutEffect(() => {
		const m = ref.current;
		if (!m) return;
		matrices.forEach((x, i) => m.setMatrixAt(i, x));
		m.instanceMatrix.needsUpdate = true;
		if (colors) {
			colors.forEach((c, i) => m.setColorAt(i, new THREE.Color(c)));
			if (m.instanceColor) m.instanceColor.needsUpdate = true;
		}
	}, [matrices, colors]);
	return (
		<instancedMesh ref={ref} args={[geometry, undefined, matrices.length]} castShadow={shadow} receiveShadow={shadow} frustumCulled={false}>
			{children}
		</instancedMesh>
	);
};

const tint = (g: THREE.BufferGeometry, color: string) => {
	const c = new THREE.Color(color);
	const n = g.attributes.position.count;
	g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({length: n}, () => [c.r, c.g, c.b]).flat(), 3));
	return g;
};
const plain = (g: THREE.BufferGeometry) => {
	const q = g.index ? g.toNonIndexed() : g;
	q.deleteAttribute('uv');
	return q;
};

const treeGeometry = () => {
	const parts = [tint(plain(new THREE.CylinderGeometry(0.11, 0.17, 3.4, 8).translate(0, 1.7, 0)), '#6D5A48')];
	for (let i = 0; i < 9; i++) {
		const r = 0.95 + random(`tr${i}`) * 0.65;
		const g = new THREE.IcosahedronGeometry(r, 2);
		const q = g.attributes.position;
		for (let k = 0; k < q.count; k++) {
			const v = new THREE.Vector3().fromBufferAttribute(q, k);
			v.multiplyScalar(0.86 + random(`tv${v.x.toFixed(2)}${v.y.toFixed(2)}${v.z.toFixed(2)}`) * 0.3);
			q.setXYZ(k, v.x, v.y, v.z);
		}
		g.computeVertexNormals();
		const a = random(`ta${i}`) * 6.28;
		const d = i ? 0.95 : 0;
		parts.push(tint(plain(g.translate(Math.cos(a) * d, 4.1 + random(`th${i}`) * 1.9, Math.sin(a) * d)), ['#5F9148', '#6FA152', '#527F40', '#7DAE5C'][i % 4]));
	}
	return mergeGeometries(parts);
};

const lampGeometry = () =>
	mergeGeometries([
		plain(new THREE.CylinderGeometry(0.06, 0.1, 8.4, 8).translate(0, 4.2, 0)),
		plain(new THREE.BoxGeometry(2.6, 0.08, 0.08).translate(-1.3, 8.35, 0)),
		plain(new THREE.BoxGeometry(0.75, 0.12, 0.28).translate(-2.6, 8.3, 0)),
	]);

const Greenery: React.FC<{readonly scene: Scene; readonly dusk: number}> = ({scene, dusk}) => {
	const bulb = useMemo(() => new THREE.BoxGeometry(0.7, 0.08, 0.3).translate(-2.6, 8.22, 0), []);
	const tree = useMemo(treeGeometry, []);
	const lamp = useMemo(lampGeometry, []);
	const [trees, lamps] = useMemo(() => {
		const t: THREE.Matrix4[] = [];
		const l: THREE.Matrix4[] = [];
		for (const side of [-1, 1]) {
			for (let s = 44; s < LAST_WALK; s += 9) {
				if (inGap(scene, side, s, 3) || (side === 1 && scene.stops.some((q) => s > q.s - 17 && s < q.s + 6))) continue;
				const q = place(scene, s, side * 14);
				const k = 0.85 + random(`ts${side}${s}`) * 0.35;
				t.push(new THREE.Matrix4().compose(new THREE.Vector3(q.x, 0.15, q.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), random(`tq${s}${side}`) * 6.28), new THREE.Vector3(k, k, k)));
			}
			for (let s = 48; s < LAST_WALK; s += 36) {
				if (inGap(scene, side, s, 1) || (side === 1 && scene.stops.some((q) => s > q.s - 15 && s < q.s + 5))) continue;
				const q = place(scene, s, side * 13.4);
				l.push(new THREE.Matrix4().makeRotationY(q.yaw + (side > 0 ? 0 : Math.PI)).setPosition(q.x, 0.1, q.z));
			}
		}
		// 한강공원 잔디의 나무
		for (let i = 0; i < 70; i++) {
			const x = 1500 + random(`px${i}`) * 420;
			const z = 640 + random(`pz${i}`) * 110;
			if (x - 1500 < 90 && z < 668) continue;
			if (Math.abs(x - place(scene, 4318 - (z - 587), 0).x) < 34) continue;
			const k = 0.9 + random(`pk${i}`) * 0.6;
			t.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i), new THREE.Vector3(k, k, k)));
		}
		return [t, l];
	}, [scene]);
	return (
		<>
			<Instances geometry={tree} matrices={trees}>
				<meshLambertMaterial vertexColors />
			</Instances>
			<Instances geometry={lamp} matrices={lamps}>
				<meshLambertMaterial color="#8C949A" />
			</Instances>
			<Instances geometry={bulb} matrices={lamps} shadow={false}>
				<meshBasicMaterial color={new THREE.Color('#9AA0A4').lerp(new THREE.Color('#FFE9B8'), Math.min(1, Math.max(0, dusk * 2.4 - 0.7)))} />
			</Instances>
		</>
	);
};

// 1층 상가. 실제 상호가 아니라 업종만 적은 연출용 간판이다
const SHOPS = [
	['카페', '#2F4A3C', '#FFF6E3'],
	['편의점', '#2D56B8', '#FFFFFF'],
	['약국', '#F4F4F0', '#1E8E4E'],
	['분식', '#D9482B', '#FFF1C9'],
	['꽃집', '#F6E7EA', '#B93D67'],
	['서점', '#3A332C', '#F3DFB6'],
	['안경', '#EDEFF2', '#25344B'],
	['빵집', '#E9C98F', '#5B3417'],
] as const;
const shopTexture = () =>
	canvas(2048, 1024, (g) => {
		SHOPS.forEach(([name, back, ink], i) => {
			g.save();
			g.translate((i % 4) * 512, Math.floor(i / 4) * 512);
			g.fillStyle = '#D8D4CB';
			g.fillRect(0, 0, 512, 512);
			g.fillStyle = back;
			g.fillRect(8, 18, 496, 118);
			g.fillStyle = ink;
			g.font = `900 78px ${FONT}`;
			g.textAlign = 'center';
			g.textBaseline = 'middle';
			g.fillText(name, 256, 80);
			const glow = g.createLinearGradient(0, 150, 0, 500);
			glow.addColorStop(0, '#FFE9BE');
			glow.addColorStop(1, '#8B6F52');
			g.fillStyle = glow;
			g.fillRect(16, 150, 480, 350);
			for (let k = 0; k < 16; k++) {
				g.fillStyle = `hsla(${random(`sh${i}${k}`) * 360},45%,${40 + random(`sl${i}${k}`) * 30}%,0.8)`;
				const w = 24 + random(`sw${i}${k}`) * 40;
				const q = 30 + random(`sq${i}${k}`) * 90;
				g.fillRect(24 + random(`sx${i}${k}`) * 410, 480 - q, w, q);
			}
			g.fillStyle = 'rgba(190,220,235,0.3)';
			g.beginPath();
			g.moveTo(40, 150);
			g.lineTo(190, 150);
			g.lineTo(70, 500);
			g.lineTo(16, 500);
			g.lineTo(16, 220);
			g.fill();
			g.fillStyle = '#4A4E52';
			for (const x of [12, 170, 336, 492]) g.fillRect(x, 150, 9, 362);
			g.fillRect(12, 146, 488, 9);
			g.restore();
		});
	});

const Shops: React.FC<{readonly scene: Scene; readonly dusk: number}> = ({scene, dusk}) => {
	const map = useMemo(shopTexture, []);
	const geometry = useMemo(() => {
		const p: number[] = [];
		const n: number[] = [];
		const uv: number[] = [];
		scene.shops.forEach(([ax, az, bx, bz, nx, nz], id) => {
			// 바깥에서 볼 때 왼쪽 끝부터 시작해야 글자가 뒤집히지 않는다
			const flip = (bx - ax) * nz + (bz - az) * -nx < 0;
			const [sx, sz, ex, ez] = flip ? [bx, bz, ax, az] : [ax, az, bx, bz];
			const l = Math.hypot(ex - sx, ez - sz);
			const count = Math.max(1, Math.round(l / 5.2));
			for (let i = 0; i < count; i++) {
				const k = Math.floor(random(`shop${id}-${i}`) * 8);
				const [u, v] = [(k % 4) / 4, 1 - Math.floor(k / 4) / 2];
				const at = (t: number) => [sx + (ex - sx) * t + nx * 0.18, sz + (ez - sz) * t + nz * 0.18];
				const [a, b] = [at(i / count), at((i + 1) / count)];
				const q = [
					[a, 0, u, v - 0.5],
					[b, 0, u + 0.25, v - 0.5],
					[b, 4.1, u + 0.25, v],
					[a, 4.1, u, v],
				] as const;
				for (const j of [0, 1, 2, 0, 2, 3]) {
					p.push(q[j][0][0], q[j][1], q[j][0][1]);
					uv.push(q[j][2], q[j][3]);
					n.push(nx, 0, nz);
				}
			}
		});
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
		g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
		return g;
	}, [scene]);
	return (
		<mesh geometry={geometry} receiveShadow>
			<meshLambertMaterial map={map} side={THREE.DoubleSide} emissive="#FFFFFF" emissiveMap={map} emissiveIntensity={0.22 + dusk * 0.5} />
		</mesh>
	);
};

const profile = (points: [number, number][], width: number, bevel: number) => {
	const s = new THREE.Shape();
	points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
	return plain(new THREE.ExtrudeGeometry(s, {depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2}).translate(0, 0, -width / 2 + bevel));
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => plain(new THREE.BoxGeometry(w, h, d).translate(x, y, z));

// 앞쪽이 +x
const carParts = () => {
	const paint = mergeGeometries([
		profile([[-2.2, 0.32], [2.15, 0.32], [2.25, 0.62], [2.05, 0.8], [1.0, 0.93], [-1.7, 0.98], [-2.2, 0.88]], 1.82, 0.08),
		profile([[-1.05, 1.38], [0.12, 1.38], [0.02, 1.44], [-0.95, 1.44]], 1.4, 0.04),
	]);
	const glass = profile([[-1.72, 0.95], [0.98, 0.92], [0.15, 1.4], [-1.08, 1.4]], 1.52, 0.05);
	const dark = mergeGeometries([
		...[-1.35, 1.38].flatMap((x) => [-0.8, 0.8].map((z) => plain(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 18).rotateX(Math.PI / 2).translate(x, 0.33, z)))),
		box(4.1, 0.14, 1.6, 0, 0.27, 0),
	]);
	const lights = mergeGeometries([...[-0.62, 0.62].flatMap((z) => [tint(box(0.08, 0.14, 0.4, 2.27, 0.68, z), '#FFF9E8'), tint(box(0.08, 0.15, 0.42, -2.27, 0.78, z), '#E02A1C')]), tint(box(0.05, 0.13, 0.5, -2.29, 0.55, 0), '#F2F2EE')]);
	return {paint, glass, dark, lights};
};

const PAINT = ['#F4F5F5', '#1F2226', '#8F969C', '#D7DADB', '#2D3E57', '#B53227', '#F0F0EC', '#5B636A', '#FF9E1B'];
const Traffic: React.FC<{readonly scene: Scene; readonly near: number; readonly time: number}> = ({scene, near, time}) => {
	const parts = useMemo(carParts, []);
	const cars = useMemo(
		() =>
			[1.6, 4.8, 8, -1.6, -4.8, -8, -11.2].flatMap((lane, l) => {
				const count = 15;
				return Array.from({length: count}, (_, i) => ({lane, base: (i + random(`cb${l}${i}`) * 0.55) * (510 / count), speed: (lane > 0 ? 8 : -12) - l * 0.7, color: PAINT[Math.floor(random(`cc${l}${i}`) * PAINT.length)]}));
			}),
		[],
	);
	const matrices = cars.map((c) => {
		const s = near - 160 + ((((c.base + c.speed * time) % 510) + 510) % 510);
		const q = place(scene, Math.max(0, s), c.lane);
		const m = new THREE.Matrix4().makeRotationY(Math.atan2(-q.dz, q.dx) + (c.lane < 0 ? Math.PI : 0));
		if (s < 4 || (s > 3990 && Math.abs(c.lane) > 5)) m.scale(new THREE.Vector3(0.001, 0.001, 0.001));
		return m.setPosition(q.x, 0, q.z);
	});
	const colors = useMemo(() => cars.map((c) => c.color), [cars]);
	return (
		<>
			<Instances geometry={parts.paint} matrices={matrices} colors={colors}>
				<meshPhongMaterial shininess={70} specular="#8899AA" />
			</Instances>
			<Instances geometry={parts.glass} matrices={matrices}>
				<meshPhongMaterial color="#26333E" shininess={110} specular="#BBD4E6" />
			</Instances>
			<Instances geometry={parts.dark} matrices={matrices}>
				<meshLambertMaterial color="#1B1D20" />
			</Instances>
			<Instances geometry={parts.lights} matrices={matrices} shadow={false}>
				<meshBasicMaterial vertexColors />
			</Instances>
		</>
	);
};

export const Person: React.FC<{readonly x: number; readonly z: number; readonly yaw: number; readonly step: number; readonly seed: string; readonly y?: number}> = ({x, z, yaw, step, seed, y = 0.15}) => {
	const top = ['#3E5C86', '#C9574A', '#E8E2D4', '#4C4F55', '#7FA38B', '#D9A441', '#8A6FA8'][Math.floor(random(`${seed}t`) * 7)];
	const legs = ['#2B3442', '#5A5148', '#3F4F6B', '#1F2023'][Math.floor(random(`${seed}l`) * 4)];
	const hair = ['#1D1917', '#3A2A20', '#2A2321'][Math.floor(random(`${seed}h`) * 3)];
	const k = 0.93 + random(`${seed}k`) * 0.12;
	const swing = Math.sin(step) * 0.48;
	return (
		<group position={[x, y, z]} rotation={[0, yaw, 0]} scale={k}>
			{[-1, 1].map((side) => (
				<React.Fragment key={side}>
					<group position={[side * 0.1, 0.86, 0]} rotation={[swing * side, 0, 0]}>
						<mesh position={[0, -0.4, 0]} castShadow>
							<capsuleGeometry args={[0.075, 0.66, 4, 10]} />
							<meshLambertMaterial color={legs} />
						</mesh>
						<mesh position={[0, -0.81, -0.05]} castShadow>
							<boxGeometry args={[0.1, 0.09, 0.26]} />
							<meshLambertMaterial color="#EDEAE4" />
						</mesh>
					</group>
					<group position={[side * 0.24, 1.36, 0]} rotation={[-swing * side * 0.8, 0, side * 0.09]}>
						<mesh position={[0, -0.27, 0]} castShadow>
							<capsuleGeometry args={[0.052, 0.5, 4, 8]} />
							<meshLambertMaterial color={top} />
						</mesh>
						<mesh position={[0, -0.6, 0]}>
							<sphereGeometry args={[0.05, 10, 8]} />
							<meshLambertMaterial color="#E8BE9E" />
						</mesh>
					</group>
				</React.Fragment>
			))}
			<mesh position={[0, 1.13, 0]} scale={[1, 1, 0.66]} castShadow>
				<capsuleGeometry args={[0.2, 0.36, 6, 14]} />
				<meshLambertMaterial color={top} />
			</mesh>
			<mesh position={[0, 1.61, 0]} castShadow>
				<sphereGeometry args={[0.112, 18, 14]} />
				<meshLambertMaterial color="#E8BE9E" />
			</mesh>
			<mesh position={[0, 1.645, 0.022]} castShadow>
				<sphereGeometry args={[0.124, 18, 14]} />
				<meshLambertMaterial color={hair} />
			</mesh>
		</group>
	);
};

const signTexture = (stop: Stop) =>
	canvas(1024, 256, (g) => {
		g.fillStyle = '#23407F';
		g.fillRect(0, 0, 1024, 256);
		g.fillStyle = '#fff';
		g.textBaseline = 'middle';
		g.textAlign = 'center';
		let size = 104;
		do {
			size -= 4;
			g.font = `900 ${size}px ${FONT}`;
		} while (g.measureText(stop.name).width > 960);
		g.fillText(stop.name, 512, 100);
		g.font = `700 54px ${FONT}`;
		g.fillStyle = '#FFD45A';
		g.fillText(`${stop.id}  ·  간선 740`, 512, 200);
	});

const Shelter: React.FC<{readonly scene: Scene; readonly stop: Stop}> = ({scene, stop}) => {
	const sign = useMemo(() => signTexture(stop), [stop]);
	const q = place(scene, stop.s - 4.5, 16.2);
	// 안쪽 좌표: -z가 진행 방향, -x가 차도 쪽
	return (
		<group position={[q.x, 0.15, q.z]} rotation={[0, q.yaw, 0]}>
			{[-3, 0, 3].map((z) => (
				<mesh key={z} position={[0.62, 1.25, z]} castShadow>
					<boxGeometry args={[0.09, 2.5, 0.09]} />
					<meshLambertMaterial color="#4B5259" />
				</mesh>
			))}
			<mesh position={[-0.05, 2.55, 0]} castShadow>
				<boxGeometry args={[1.8, 0.12, 6.5]} />
				<meshLambertMaterial color="#59626A" />
			</mesh>
			<mesh position={[0.62, 1.35, 0]}>
				<boxGeometry args={[0.03, 1.9, 6]} />
				<meshPhongMaterial color="#CFE4EC" transparent opacity={0.28} shininess={90} depthWrite={false} />
			</mesh>
			<mesh position={[0.32, 0.45, -0.4]} castShadow>
				<boxGeometry args={[0.42, 0.07, 3.6]} />
				<meshLambertMaterial color="#A97C4F" />
			</mesh>
			{[-1.9, 1.1].map((z) => (
				<mesh key={z} position={[0.32, 0.22, z]}>
					<boxGeometry args={[0.36, 0.44, 0.07]} />
					<meshLambertMaterial color="#4B5259" />
				</mesh>
			))}
			{/* 걸어오는 쪽과 차도 쪽에서 읽히는 이름판 */}
			<mesh position={[-0.05, 2.86, 3.27]}>
				<planeGeometry args={[2.2, 0.55]} />
				<meshBasicMaterial map={sign} />
			</mesh>
			<mesh position={[-0.97, 2.86, 0]} rotation={[0, -Math.PI / 2, 0]}>
				<planeGeometry args={[3.6, 0.9]} />
				<meshBasicMaterial map={sign} />
			</mesh>
		</group>
	);
};

const busSide = (door: boolean) =>
	canvas(2048, 560, (g) => {
		const m = 2048 / 11;
		g.fillStyle = '#1F57B5';
		g.fillRect(0, 0, 2048, 560);
		g.fillStyle = '#1A4796';
		g.fillRect(0, 470, 2048, 90);
		g.fillStyle = '#1D2730';
		g.fillRect(30, 60, 1988, 215);
		for (let i = 0; i < 8; i++) {
			const shine = g.createLinearGradient(0, 70, 0, 270);
			shine.addColorStop(0, '#8FB2C8');
			shine.addColorStop(1, '#3E5667');
			g.fillStyle = shine;
			g.fillRect(44 + i * 247, 72, 232, 190);
		}
		g.fillStyle = '#fff';
		g.textBaseline = 'middle';
		g.font = `900 120px ${FONT}`;
		g.fillText('740', door ? 1180 : 760, 375);
		g.font = `700 50px ${FONT}`;
		g.fillText('간선버스', door ? 1420 : 1000, 380);
		if (door) {
			// 앞문·뒷문 자리(오른쪽 면은 앞쪽이 그림의 오른쪽)
			for (const at of [9.55, 5.1]) {
				g.fillStyle = '#16202A';
				g.fillRect((at - 0.62) * m, 50, 1.24 * m, 510);
				g.fillStyle = '#5F7F94';
				g.fillRect((at - 0.55) * m, 66, 0.5 * m, 440);
				g.fillRect((at + 0.05) * m, 66, 0.5 * m, 440);
			}
		}
	});

const busFace = (front: boolean) =>
	canvas(512, 580, (g) => {
		g.fillStyle = '#1F57B5';
		g.fillRect(0, 0, 512, 580);
		g.fillStyle = '#10171D';
		g.fillRect(24, 22, 464, front ? 330 : 250);
		g.fillStyle = '#6F93AA';
		g.fillRect(36, 110, 440, front ? 232 : 150);
		g.fillStyle = '#FFB020';
		g.font = `900 70px ${FONT}`;
		g.textAlign = 'center';
		g.fillText('740 덕은동', 256, 92);
		g.fillStyle = front ? '#FFF7DA' : '#E0301E';
		g.fillRect(36, 430, 90, 46);
		g.fillRect(386, 430, 90, 46);
		g.fillStyle = '#EEF0F0';
		g.fillRect(186, 490, 140, 46);
	});

const doorway = () =>
	canvas(256, 520, (g) => {
		const glow = g.createLinearGradient(0, 0, 0, 520);
		glow.addColorStop(0, '#F6F2E6');
		glow.addColorStop(1, '#8D9499');
		g.fillStyle = glow;
		g.fillRect(0, 0, 256, 520);
		g.fillStyle = '#5E666D';
		g.fillRect(0, 410, 256, 110);
		g.fillStyle = '#FFC928';
		g.fillRect(0, 408, 256, 10);
		g.fillRect(0, 466, 256, 9);
		g.fillRect(60, 60, 12, 360);
		g.fillRect(196, 60, 12, 360);
		g.fillStyle = '#23407F';
		g.fillRect(150, 210, 64, 86);
		g.fillStyle = '#9FE3B2';
		g.fillRect(158, 220, 48, 34);
	});

export const FRONT_DOOR = 9.55 - 5.5; // 버스 가운데에서 앞문까지
/** s = 버스 가운데, open = 앞문이 열린 정도 */
const Bus: React.FC<{readonly scene: Scene; readonly s: number; readonly open: number}> = ({scene, s, open}) => {
	const map = useMemo(() => ({right: busSide(true), left: busSide(false), front: busFace(true), back: busFace(false), door: doorway()}), []);
	const q = place(scene, s, 11.4);
	return (
		<group position={[q.x, 0, q.z]} rotation={[0, q.yaw, 0]}>
			<mesh position={[0, 1.75, 0]} castShadow receiveShadow>
				<boxGeometry args={[2.5, 2.85, 11]} />
				<meshPhongMaterial attach="material-0" map={map.right} shininess={60} specular="#445566" />
				<meshPhongMaterial attach="material-1" map={map.left} shininess={60} specular="#445566" />
				<meshLambertMaterial attach="material-2" color="#E9ECEE" />
				<meshLambertMaterial attach="material-3" color="#22262A" />
				<meshPhongMaterial attach="material-4" map={map.back} shininess={60} />
				<meshPhongMaterial attach="material-5" map={map.front} shininess={60} />
			</mesh>
			{[-2.75, 2.9].flatMap((z) =>
				[-1.13, 1.13].map((x) => (
					<mesh key={`${x}${z}`} position={[x, 0.48, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
						<cylinderGeometry args={[0.48, 0.48, 0.3, 28]} />
						<meshLambertMaterial color="#191B1D" />
					</mesh>
				)),
			)}
			{open > 0.01 ? (
				<group position={[1.262, 1.6, -FRONT_DOOR]} rotation={[0, Math.PI / 2, 0]}>
					<mesh>
						<planeGeometry args={[1.16, 2.45]} />
						<meshBasicMaterial map={map.door} />
					</mesh>
					{[-1, 1].map((side) => (
						<mesh key={side} position={[side * (0.29 + 0.22 * open), 0, 0.03 + 0.12 * open]} rotation={[0, side * open * 1.25, 0]}>
							<boxGeometry args={[0.57, 2.42, 0.04]} />
							<meshPhongMaterial color="#5F7F94" shininess={90} transparent opacity={0.85} />
						</mesh>
					))}
				</group>
			) : null}
		</group>
	);
};

// 강남역 9번 출구
const SubwayExit: React.FC<{readonly scene: Scene; readonly s: number}> = ({scene, s}) => {
	const sign = useMemo(
		() =>
			canvas(1024, 300, (g) => {
				g.fillStyle = '#F7F7F4';
				g.fillRect(0, 0, 1024, 300);
				g.fillStyle = '#FFC928';
				g.fillRect(0, 0, 250, 300);
				g.fillStyle = '#1B1F24';
				g.textBaseline = 'middle';
				g.textAlign = 'center';
				g.font = `900 220px ${FONT}`;
				g.fillText('9', 125, 160);
				g.fillStyle = '#2FA44F';
				g.beginPath();
				g.arc(365, 150, 78, 0, 7);
				g.fill();
				g.fillStyle = '#fff';
				g.font = `900 104px ${FONT}`;
				g.fillText('2', 365, 158);
				g.fillStyle = '#1B1F24';
				g.font = `900 150px ${FONT}`;
				g.fillText('강남역', 735, 158);
			}),
		[],
	);
	const q = place(scene, s, 17.1);
	return (
		<group position={[q.x, 0.15, q.z]} rotation={[0, q.yaw, 0]}>
			{[-0.95, 0.95].map((x) => (
				<mesh key={x} position={[x, 0.55, 0]} castShadow>
					<boxGeometry args={[0.14, 1.1, 6]} />
					<meshLambertMaterial color="#A7ACB0" />
				</mesh>
			))}
			<mesh position={[0, 0.02, 0]}>
				<boxGeometry args={[1.8, 0.03, 5.8]} />
				<meshBasicMaterial color="#2B3036" />
			</mesh>
			{[-0.95, 0.95].map((x) => (
				<mesh key={x} position={[x, 1.7, 2.8]} castShadow>
					<boxGeometry args={[0.1, 2.3, 0.1]} />
					<meshLambertMaterial color="#6E757B" />
				</mesh>
			))}
			<mesh position={[0, 2.75, 2.86]}>
				<planeGeometry args={[2.3, 0.67]} />
				<meshBasicMaterial map={sign} />
			</mesh>
			<mesh position={[0, 2.75, 2.8]} castShadow>
				<boxGeometry args={[2.36, 0.74, 0.1]} />
				<meshLambertMaterial color="#D9DBDB" />
			</mesh>
		</group>
	);
};

// 세빛섬. 자리는 지도 그대로, 모양은 단순하게 줄였다
const ISLANDS = [
	[1368, 636, 33, 17],
	[1462, 566, 25, 12],
	[1364, 560, 21, 9],
] as const;
const Islands: React.FC = () => (
	<>
		{ISLANDS.map(([x, z, r, h], i) => (
			<group key={x} position={[x, 0, z]} rotation={[0, i * 1.1 + 0.4, 0]}>
				<mesh position={[0, 0.9, 0]} scale={[1.25, 1, 0.95]} castShadow>
					<cylinderGeometry args={[r, r * 0.94, 1.8, 48]} />
					<meshLambertMaterial color="#D9DCDC" />
				</mesh>
				{[0, 1, 2].map((k) => (
					<group key={k} position={[(k - 1) * r * 0.42, 1.6, (k % 2) * r * 0.2]} rotation={[0, (k - 1) * 0.35, (k - 1) * -0.1]}>
						<mesh scale={[r * 0.52, h * (k === 1 ? 1 : 0.72), r * 0.6]} castShadow>
							<sphereGeometry args={[1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
							<meshPhongMaterial color={['#8FC3D8', '#A9D6E2', '#7FB2CC'][k]} shininess={120} specular="#FFFFFF" flatShading />
						</mesh>
						<mesh scale={[r * 0.535, h * (k === 1 ? 1.03 : 0.745), r * 0.615]}>
							<sphereGeometry args={[1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2]} />
							<meshBasicMaterial color="#F4F8F9" wireframe />
						</mesh>
					</group>
				))}
			</group>
		))}
	</>
);

// 남산과 서울타워(실제 방향과 거리)
const Namsan: React.FC = () => {
	const hill = useMemo(() => {
		const g = new THREE.ConeGeometry(1, 1, 60, 14, true);
		const p = g.attributes.position;
		for (let i = 0; i < p.count; i++) {
			const [x, y, z] = [p.getX(i), p.getY(i) + 0.5, p.getZ(i)];
			const r = Math.hypot(x, z);
			const a = Math.atan2(z, x);
			p.setXYZ(i, x * 1150 * (1 + 0.12 * Math.sin(a * 3)), 235 * Math.cos(Math.min(1, r) * Math.PI * 0.5) ** 1.3 + (y < 0.01 ? -5 : 8 * Math.sin(a * 5 + r * 9)), z * 700);
		}
		g.computeVertexNormals();
		return g;
	}, []);
	return (
		<group position={[784, 0, -3735]}>
			<mesh geometry={hill}>
				<meshLambertMaterial color="#5E8A63" side={THREE.DoubleSide} />
			</mesh>
			<mesh position={[0, 300, 0]}>
				<cylinderGeometry args={[5, 8, 135, 12]} />
				<meshLambertMaterial color="#D6DADD" />
			</mesh>
			<mesh position={[0, 355, 0]}>
				<cylinderGeometry args={[17, 13, 26, 20]} />
				<meshLambertMaterial color="#BFC6CB" />
			</mesh>
			<mesh position={[0, 425, 0]}>
				<cylinderGeometry args={[1.2, 4, 115, 8]} />
				<meshLambertMaterial color="#C9573F" />
			</mesh>
		</group>
	);
};

export const Street: React.FC<{
	readonly scene: Scene;
	readonly buildings: string;
	readonly eye: THREE.Vector3;
	readonly look: THREE.Vector3;
	readonly near: number;
	readonly time: number;
	readonly bus: {readonly s: number; readonly open: number} | null;
	readonly walkers: boolean;
	readonly river: boolean;
	readonly mood: Mood;
}> = ({scene, buildings, eye, look, near, time, bus, walkers, river, mood}) => {
	const maps = useMemo(() => ({road: roadTexture(), paving: pavingTexture(), grass: grassTexture()}), []);
	const geo = useMemo(() => {
		const walks: THREE.BufferGeometry[] = [];
		const curbs: THREE.BufferGeometry[] = [];
		for (const side of [-1, 1]) {
			let s = 40;
			const cuts = scene.gaps.filter((g) => g[0] === side && g[2] > 40 && g[1] < LAST_WALK).concat([[side, LAST_WALK, LAST_WALK]]);
			for (const [, a, b] of cuts) {
				if (a - s > 3) {
					walks.push(strip(scene, s, a, side > 0 ? 13 : -21, side > 0 ? 21 : -13, 0.15, 2, 4));
					curbs.push(skirt(scene, s, a, side * 13, 0, 0.15));
				}
				s = Math.max(s, b);
			}
		}
		const last = scene.stops[scene.stops.length - 1].s;
		walks.push(strip(scene, last - 26, last + 12, 13, 21, 0.15, 2, 4));
		curbs.push(skirt(scene, last - 26, last + 12, 13, 0, 0.15));
		const zebra: THREE.BufferGeometry[] = [];
		for (const [side, a] of scene.gaps) {
			if (side < 0 || a < 60 || a > 3900) continue;
			for (let k = -12; k < 12.5; k += 1.1) zebra.push(strip(scene, a - 6, a - 2, k - 0.28, k + 0.28, 0.01, 4));
		}
		const pillars: THREE.Matrix4[] = [];
		for (let s = DECK[0] + 8; s < DECK[1]; s += 32) {
			if (Math.abs(s - last) < 14) continue;
			for (const side of [-13.9, 13.9]) {
				const q = place(scene, s, side);
				pillars.push(new THREE.Matrix4().makeRotationY(q.yaw).setPosition(q.x, 5, q.z));
			}
		}
		return {
			road: strip(scene, 0, 5480, -ROAD, ROAD, 0, 12),
			side: ribbons(scene.roads.filter((r) => r[1] <= 0), 0),
			parks: flat(scene.parks, 0),
			water: flat(scene.water, 0),
			paths: ribbons(PATHS, 0),
			walks: mergeGeometries(walks),
			curbs: mergeGeometries(curbs),
			zebra: mergeGeometries(zebra),
			pillars,
			pillar: new THREE.BoxGeometry(1.5, 12, 2.4),
			deck: mergeGeometries([strip(scene, DECK[0], DECK[1], -16, 16, 10.6, 10), strip(scene, DECK[0], DECK[1], -16, 16, 12.4, 10), skirt(scene, DECK[0], DECK[1], -16, 10.6, 13.4), skirt(scene, DECK[0], DECK[1], 16, 10.6, 13.4)]),
		};
	}, [scene]);
	const target = useMemo(() => new THREE.Object3D(), []);
	const centre = eye.clone().addScaledVector(look, 55);
	target.position.set(centre.x, 0, centre.z);
	target.updateMatrixWorld();
	const ground = {receiveShadow: true, frustumCulled: false} as const;
	const half = 120;
	const {dusk} = mood;
	// 그림자가 끝없이 길어지지 않게 조명은 해보다 조금 높게 둔다
	const beam = new THREE.Vector3(mood.sun.x, Math.max(0.2, mood.sun.y), mood.sun.z).normalize();
	return (
		<>
			<fog attach="fog" args={[mood.low, 260 - dusk * 120, 5200 - dusk * 1400]} />
			<hemisphereLight color={mood.top} groundColor={mood.floor} intensity={2 - dusk * 0.85} />
			<primitive object={target} />
			<directionalLight
				target={target}
				position={[target.position.x + beam.x * 360, beam.y * 360, target.position.z + beam.z * 360]}
				intensity={2.7 - dusk * 0.5}
				color={mood.light}
				castShadow
				shadow-mapSize={[4096, 4096]}
				shadow-bias={-0.0004}
				shadow-normalBias={0.06}
				shadow-camera-left={-half}
				shadow-camera-right={half}
				shadow-camera-top={half}
				shadow-camera-bottom={-half}
				shadow-camera-near={1}
				shadow-camera-far={760}
			/>
			<Sky eye={eye} time={time} mood={mood} />
			{/* 평평한 땅은 아래에서 위 순서로 그려 겹침 깜빡임을 막는다 */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[2000, 0, 1000]} renderOrder={-20} {...ground}>
				<planeGeometry args={[30000, 30000]} />
				<meshLambertMaterial color="#C9C6BD" depthWrite={false} />
			</mesh>
			<mesh geometry={geo.parks} renderOrder={-19} {...ground}>
				<meshLambertMaterial map={maps.grass} depthWrite={false} />
			</mesh>
			<Water geometry={geo.water} time={time} mood={mood} />
			<mesh geometry={geo.side} renderOrder={-17} {...ground}>
				<meshLambertMaterial color="#666B70" depthWrite={false} side={THREE.DoubleSide} />
			</mesh>
			<mesh geometry={geo.paths} renderOrder={-16} {...ground}>
				<meshLambertMaterial color="#CDBFA6" depthWrite={false} side={THREE.DoubleSide} />
			</mesh>
			<mesh geometry={geo.road} renderOrder={-16} {...ground}>
				<meshLambertMaterial map={maps.road} depthWrite={false} side={THREE.DoubleSide} />
			</mesh>
			<mesh geometry={geo.zebra} renderOrder={-15} {...ground}>
				<meshLambertMaterial color="#EDEFEC" depthWrite={false} side={THREE.DoubleSide} />
			</mesh>
			<mesh geometry={geo.walks} {...ground}>
				<meshLambertMaterial map={maps.paving} side={THREE.DoubleSide} />
			</mesh>
			<mesh geometry={geo.curbs} {...ground}>
				<meshLambertMaterial color="#B9B7B0" side={THREE.DoubleSide} />
			</mesh>
			<mesh geometry={geo.deck} castShadow receiveShadow frustumCulled={false}>
				<meshLambertMaterial color="#BFC3C3" side={THREE.DoubleSide} />
			</mesh>
			<Instances geometry={geo.pillar} matrices={geo.pillars}>
				<meshLambertMaterial color="#B4B8B8" />
			</Instances>
			<group scale={TO_METERS}>
				<RealBuildings file={buildings} sight={{camera: eye, car: eye, radius: 0}} glow={Math.max(0, dusk - 0.3) * 0.95} />
			</group>
			<Shops scene={scene} dusk={dusk} />
			<Greenery scene={scene} dusk={dusk} />
			<Traffic scene={scene} near={near} time={time} />
			{scene.stops.filter((q) => Math.abs(q.s - near) < 400).map((q) => <Shelter key={q.id} scene={scene} stop={q} />)}
			{near < 400 ? <SubwayExit scene={scene} s={77} /> : null}
			{bus ? <Bus scene={scene} s={bus.s} open={bus.open} /> : null}
			{walkers
				? Array.from({length: 16}, (_, i) => {
						const back = i % 3 !== 0;
						const pace = (back ? -1.25 : 1.1) - random(`wp${i}`) * 0.25;
						const s = near + (i < 3 ? 6 : 16) + i * 6 + pace * time * (back ? 1 : 0.9);
						const side = i % 5 === 4 ? -(15.5 + random(`wl${i}`) * 3) : 17.4 + random(`wl${i}`) * 1.3;
						if (inGap(scene, Math.sign(side), s, 1) || (s > 72 && s < 82 && side > 0)) return null;
						const q = place(scene, s, side);
						return <Person key={i} seed={`w${i}`} x={q.x} z={q.z} yaw={q.yaw + (back ? Math.PI : 0)} step={time * 6.4 + i} />;
					})
				: null}
			{river ? (
				<>
					{[[1541, 611, 0.9], [1543.5, 609.6, 1.2], [1552, 633, 2.2]].map(([x, z, yaw], i) => (
						<Person key={x} seed={['r2', 'river5', 'r9'][i]} x={x} z={z} y={0} yaw={yaw} step={0.15} />
					))}
				</>
			) : null}
			{near > 3800 ? <Islands /> : null}
			<Namsan />
		</>
	);
};
