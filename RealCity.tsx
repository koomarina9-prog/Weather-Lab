import {useLoader} from '@react-three/fiber';
import React, {useMemo} from 'react';
import {random, staticFile} from 'remotion';
import * as THREE from 'three';
import {useCutaway, type Sight} from './MapCity';

// 국토교통부 GIS건물통합정보의 실제 외곽선·높이·층수로 세운 건물.
// 외벽 무늬와 색, 옥상 시설은 용도에 맞춰 그린 것이다
export const REAL_HEIGHT_PER_METER = 0.717; // 지도 1px = 약 1.39m

// [높이(m), 층수, 외벽 종류, 바깥 둘레, 안쪽 구멍...]
type Row = [number, number, number, ...number[][]];

type Look = {
	readonly walls: readonly string[];
	readonly roofs: readonly string[];
	/** 창 한 칸의 너비(m) */
	readonly bay: number;
	readonly shine: number;
	readonly paint: (g: CanvasRenderingContext2D, col: number, row: number) => void;
};

const CELL = 128;
const shade = (key: string, dark: readonly string[]) => dark[Math.floor(random(key) * dark.length)];

const LOOKS: readonly Look[] = [
	// 0 아파트: 층마다 긴 베란다 창
	{
		walls: ['#F4F1EA', '#E9E6DF', '#EFE7DA', '#E2E5E8', '#F1ECE4'],
		roofs: ['#B9BDBD', '#A9B3AC', '#C4C1B8'],
		bay: 4.6,
		shine: 0.25,
		paint: (g, c, r) => {
			g.fillStyle = shade(`a${c}${r}`, ['#879EB0', '#97ADBD', '#768C9F', '#A9BAC6']);
			g.fillRect(12, 30, 104, 62);
			g.fillStyle = 'rgba(255,255,255,0.75)';
			g.fillRect(61, 30, 5, 62);
			g.fillStyle = 'rgba(255,255,255,0.22)';
			g.fillRect(12, 30, 104, 14);
			g.fillStyle = 'rgba(70,80,92,0.34)';
			g.fillRect(6, 92, 116, 9);
		},
	},
	// 1 주택·빌라: 벽돌과 작은 창
	{
		walls: ['#D09A80', '#DDB094', '#C78D74', '#EADBC4', '#DCCBB4', '#EFE8DC', '#CFAE99'],
		roofs: ['#93B79C', '#A3C0A6', '#C9C6BC', '#BDBBB2', '#D3CFC4'],
		bay: 3.6,
		shine: 0.05,
		paint: (g, c, r) => {
			g.strokeStyle = 'rgba(60,30,20,0.12)';
			g.lineWidth = 2;
			for (let y = 8; y < CELL; y += 12) {
				g.beginPath();
				g.moveTo(0, y);
				g.lineTo(CELL, y);
				g.stroke();
			}
			g.fillStyle = '#F3F1EC';
			g.fillRect(30, 34, 68, 56);
			g.fillStyle = shade(`h${c}${r}`, ['#53687A', '#6C8294', '#47596A']);
			g.fillRect(36, 40, 26, 44);
			g.fillRect(66, 40, 26, 44);
		},
	},
	// 2 고층 업무: 유리 커튼월
	{
		walls: ['#EAF4FA', '#D3E6F2', '#E6F0F2', '#CFE0EA', '#F2F4F3', '#C4DBEA'],
		roofs: ['#8E979E', '#A2A9AD', '#7F888F'],
		bay: 3,
		shine: 1,
		paint: (g, c, r) => {
			const sky = g.createLinearGradient(0, 0, 0, CELL);
			sky.addColorStop(0, shade(`g${c}${r}`, ['#D5E8F4', '#C4DCEB', '#B2CFE2']));
			sky.addColorStop(1, shade(`k${c}${r}`, ['#8FB3CC', '#7DA3BF', '#9DBFD4']));
			g.fillStyle = sky;
			g.fillRect(0, 0, CELL, CELL);
			g.fillStyle = 'rgba(40,62,84,0.5)';
			g.fillRect(0, 104, CELL, 24);
			g.fillStyle = 'rgba(240,247,252,0.75)';
			g.fillRect(0, 0, 5, CELL);
		},
	},
	// 3 상가·근린생활: 콘크리트에 넓은 띠창
	{
		walls: ['#DAD7D0', '#C9CBCB', '#E6DFD2', '#BFC3C6', '#D3C6B4', '#AEB3B7'],
		roofs: ['#8FA596', '#A9ABA8', '#989C9C', '#B6B2A6'],
		bay: 3.8,
		shine: 0.35,
		paint: (g, c, r) => {
			g.fillStyle = shade(`s${c}${r}`, ['#6B8397', '#7B94A7', '#8CA3B3', '#5F778A']);
			g.fillRect(5, 28, 118, 70);
			g.fillStyle = 'rgba(255,255,255,0.2)';
			g.fillRect(5, 28, 118, 18);
			g.fillStyle = 'rgba(230,234,236,0.9)';
			g.fillRect(62, 28, 4, 70);
		},
	},
	// 4 학교·교회·공공
	{
		walls: ['#D9B99A', '#E3D3BC', '#C99F80', '#E8E0D2'],
		roofs: ['#9AA79C', '#B3B1A8', '#86A08E'],
		bay: 4.2,
		shine: 0.1,
		paint: (g, c, r) => {
			g.fillStyle = shade(`p${c}${r}`, ['#5D7486', '#6F8799', '#7F95A5']);
			g.fillRect(16, 32, 96, 58);
			g.fillStyle = '#F4F2EC';
			g.fillRect(46, 32, 4, 58);
			g.fillRect(78, 32, 4, 58);
		},
	},
];

// 창 8칸 × 8층을 한 장에 그려 창마다 밝기가 조금씩 다르다
const facade = (look: Look) => {
	const c = document.createElement('canvas');
	c.width = CELL * 8;
	c.height = CELL * 8;
	const g = c.getContext('2d') as CanvasRenderingContext2D;
	g.fillStyle = '#fff';
	g.fillRect(0, 0, c.width, c.height);
	for (let col = 0; col < 8; col++) {
		for (let row = 0; row < 8; row++) {
			g.save();
			g.translate(col * CELL, row * CELL);
			look.paint(g, col, row);
			g.restore();
		}
	}
	const t = new THREE.CanvasTexture(c);
	t.wrapS = THREE.RepeatWrapping;
	t.wrapT = THREE.RepeatWrapping;
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 16;
	return t;
};

// 저녁에 불이 켜진 창(창 8칸 × 8층 중 일부)
const litWindows = () => {
	const c = document.createElement('canvas');
	c.width = CELL * 8;
	c.height = CELL * 8;
	const g = c.getContext('2d') as CanvasRenderingContext2D;
	g.fillStyle = '#000';
	g.fillRect(0, 0, c.width, c.height);
	for (let i = 0; i < 64; i++) {
		if (random(`lit${i}`) > 0.42) continue;
		g.fillStyle = ['#FFD28A', '#FFE3B0', '#FFC36B', '#F3E9D2'][Math.floor(random(`lc${i}`) * 4)];
		g.fillRect((i % 8) * CELL + 14, Math.floor(i / 8) * CELL + 34, 100, 56);
	}
	const t = new THREE.CanvasTexture(c);
	t.wrapS = THREE.RepeatWrapping;
	t.wrapT = THREE.RepeatWrapping;
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 16;
	return t;
};

type Bag = {p: number[]; n: number[]; u: number[]; c: number[]};
const bag = (): Bag => ({p: [], n: [], u: [], c: []});

const geometryOf = (b: Bag, uv: boolean) => {
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
	g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
	if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
	g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
	return g;
};

const toRing = (flat: readonly number[]) => {
	const ring: THREE.Vector2[] = [];
	for (let i = 0; i < flat.length; i += 2) ring.push(new THREE.Vector2(flat[i], flat[i + 1]));
	return ring;
};

const inside = (ring: readonly THREE.Vector2[], x: number, y: number) => {
	let odd = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [a, b] = [ring[i], ring[j]];
		if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
	}
	return odd;
};

const build = (rows: readonly Row[]) => {
	const walls = LOOKS.map(bag);
	const tops = bag();
	const wallTints = LOOKS.map((l) => l.walls.map((c) => new THREE.Color(c)));
	const roofTints = LOOKS.map((l) => l.roofs.map((c) => new THREE.Color(c)));
	const quad = (b: Bag, ax: number, az: number, dx: number, dz: number, low: number, high: number, c: THREE.Color, uv?: readonly number[]) => {
		const len = Math.hypot(dx - ax, dz - az);
		if (len < 0.05) return;
		const nx = (dz - az) / len;
		const nz = -(dx - ax) / len;
		b.p.push(ax, low, az, ax, high, az, dx, high, dz, ax, low, az, dx, high, dz, dx, low, dz);
		if (uv) {
			const [u0, v0, u1, v1] = uv;
			b.u.push(u0, v0, u0, v1, u1, v1, u0, v0, u1, v1, u1, v0);
		}
		for (let k = 0; k < 6; k++) {
			b.n.push(nx, 0, nz);
			b.c.push(c.r, c.g, c.b);
		}
	};
	const cap = (contour: THREE.Vector2[], holes: THREE.Vector2[][], y: number, c: THREE.Color) => {
		const all = [contour, ...holes].flat();
		for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, holes)) {
			// 지붕이 항상 위를 보게 감는 방향을 맞춘다
			const cross = (all[j].x - all[i].x) * (all[k].y - all[i].y) - (all[j].y - all[i].y) * (all[k].x - all[i].x);
			for (const v of cross > 0 ? [i, k, j] : [i, j, k]) {
				tops.p.push(all[v].x, y, all[v].y);
				tops.n.push(0, 1, 0);
				tops.c.push(c.r, c.g, c.b);
			}
		}
	};

	rows.forEach(([meters, floors, style, ...flats], id) => {
		const look = LOOKS[style];
		const h = meters * REAL_HEIGHT_PER_METER;
		const tint = wallTints[style][Math.floor(random(`w${id}`) * look.walls.length)];
		const roof = roofTints[style][Math.floor(random(`r${id}`) * look.roofs.length)];
		const [contour, ...holes] = flats.map(toRing);
		const shift = Math.floor(random(`s${id}`) * 8);
		for (const ring of [contour, ...holes]) {
			ring.forEach((a, i) => {
				const d = ring[(i + 1) % ring.length];
				const bays = Math.max(1, Math.round(a.distanceTo(d) / REAL_HEIGHT_PER_METER / look.bay));
				quad(walls[style], a.x, a.y, d.x, d.y, 0, h, tint, [shift / 8, shift / 8, (shift + bays) / 8, (shift + floors) / 8]);
			});
		}

		cap(contour, holes, h, roof);

		// 5층부터 옥상에 계단실·기계실을 올린다. 가장 긴 벽과 나란하게 놓는다
		if (floors < 5 || holes.length) return;
		const area = Math.abs(THREE.ShapeUtils.area(contour));
		const cx = contour.reduce((s, p) => s + p.x, 0) / contour.length;
		const cz = contour.reduce((s, p) => s + p.y, 0) / contour.length;
		let long = 0;
		let dir = new THREE.Vector2(1, 0);
		contour.forEach((a, i) => {
			const v = contour[(i + 1) % contour.length].clone().sub(a);
			if (v.length() > long) {
				long = v.length();
				dir = v.normalize();
			}
		});
		const depth = area / Math.max(long, 1);
		const l = Math.min(long * 0.34, 16);
		const w = Math.min(depth * 0.48, 9);
		if (w < 1.6) return;
		const box = [
			[-l, -w],
			[l, -w],
			[l, w],
			[-l, w],
		].map(([x, y]) => new THREE.Vector2(cx + (dir.x * x - dir.y * y) / 2, cz + (dir.y * x + dir.x * y) / 2));
		if (!box.every((p) => inside(contour, p.x, p.y))) return;
		const top = h + (floors > 15 ? 4.2 : 2.8) * REAL_HEIGHT_PER_METER;
		const plain = tint.clone().lerp(new THREE.Color('#C9CCCD'), 0.6);
		box.forEach((a, i) => quad(tops, a.x, a.y, box[(i + 1) % 4].x, box[(i + 1) % 4].y, h, top, plain));
		cap(box, [], top, roof.clone().lerp(new THREE.Color('#FFFFFF'), 0.15));
	});
	return {walls: walls.map((b) => geometryOf(b, true)), tops: geometryOf(tops, false)};
};

export const RealBuildings: React.FC<{readonly file: string; readonly sight: Sight; readonly glow?: number}> = ({file, sight, glow}) => {
	const cutaway = useCutaway(sight);
	const raw = useLoader(THREE.FileLoader, staticFile(file)) as string;
	const city = useMemo(() => build(JSON.parse(raw) as Row[]), [raw]);
	const textures = useMemo(() => LOOKS.map(facade), []);
	const lit = useMemo(() => (glow === undefined ? null : litWindows()), [glow === undefined]);
	return (
		<>
			{city.walls.map((geometry, i) => (
				<mesh key={i} geometry={geometry} castShadow receiveShadow>
					<meshPhongMaterial
						map={textures[i]}
						vertexColors
						specular={new THREE.Color('#FFE9C4').multiplyScalar(LOOKS[i].shine * 0.55)}
						shininess={26}
						{...(lit ? {emissive: '#FFFFFF', emissiveMap: lit, emissiveIntensity: glow} : {})}
						shadowSide={THREE.DoubleSide}
						onBeforeCompile={cutaway}
					/>
				</mesh>
			))}
			<mesh geometry={city.tops} castShadow receiveShadow>
				<meshLambertMaterial vertexColors shadowSide={THREE.DoubleSide} onBeforeCompile={cutaway} />
			</mesh>
		</>
	);
};
