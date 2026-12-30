import {loadFont} from '@remotion/google-fonts/NanumPenScript';
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {
	AbsoluteFill,
	Easing,
	continueRender,
	delayRender,
	interpolate,
	random,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

const {fontFamily, waitUntilDone} = loadFont('normal', {ignoreTooManyRequestsWarning: true});

export const SKETCH_FRAMES = 450;

export type ProductSketchProps = {
	readonly brand: string;
	readonly name: readonly [string, string, string];
	readonly points: readonly [string, string, string];
	readonly listPrice: number;
	readonly discount: number;
	readonly salePrice: number;
	readonly cta: string;
	/** 자막 자리를 비우려고 그림을 줄여 위로 올린다. 기본은 원래 크기 */
	readonly captionRoom?: boolean;
	/** [영상 초, 원래 그림 초]. 말하는 길이에 맞춰 그리는 속도를 바꾼다. 비우면 원래 속도 */
	readonly timeMap?: readonly P[];
};

const C = {
	paper: '#F7EFE1',
	graphite: '#43362E',
	light: '#A8998A',
	coral: '#DC5B3B',
	coralBlock: '#F29A7E',
	mustard: '#F3C657',
	aqua: '#B4E1EA',
	aquaDark: '#A9D3DE',
	lid: '#E6F0EF',
	leaf: '#A3CD98',
	leafDark: '#8DB98A',
	pink: '#F5CDBD',
};

type P = readonly [number, number];
type Layer = 'light' | 'graphite' | 'coral';
type Mark = {
	readonly at: number;
	readonly dur: number;
	readonly draw: (g: Surfaces, progress: number) => P | null;
};
type Surfaces = {
	readonly base: CanvasRenderingContext2D;
	readonly pencil: CanvasRenderingContext2D;
};
type Draft = {readonly weight: number; readonly draw: Mark['draw']};

// 꺾이는 곳에서 속도가 튀지 않게 부드럽게 잇는다 (단조 3차 보간)
const mapTime = (t: number, keys: readonly P[]) => {
	const n = keys.length - 1;
	if (t >= keys[n][0]) return keys[n][1] + (t - keys[n][0]);
	const slope = keys.slice(1).map((k, i) => (k[1] - keys[i][1]) / (k[0] - keys[i][0]));
	const tangent = (i: number) => (i === 0 ? slope[0] : i === n ? slope[n - 1] : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i]));
	const i = Math.max(0, keys.findIndex((k) => t < k[0]) - 1);
	const h = keys[i + 1][0] - keys[i][0];
	const u = (t - keys[i][0]) / h;
	return (
		keys[i][1] * (1 + 2 * u) * (1 - u) ** 2 +
		keys[i + 1][1] * u * u * (3 - 2 * u) +
		h * tangent(i) * u * (1 - u) ** 2 +
		h * tangent(i + 1) * u * u * (u - 1)
	);
};

const won = (n: number) => `${n.toLocaleString('en-US')}원`;
const ease = (p: number) => Easing.inOut(Easing.quad)(Math.min(1, Math.max(0, p)));

// ───────── 모양 도우미 ─────────
const noise = (seed: string, x: number) => {
	const i = Math.floor(x);
	const f = x - i;
	const s = f * f * (3 - 2 * f);
	return random(`${seed}-${i}`) * (1 - s) + random(`${seed}-${i + 1}`) * s - 0.5;
};

const arc = (cx: number, cy: number, rx: number, ry: number, from = 0, to = 360, n = 48): P[] =>
	Array.from({length: n + 1}, (_, i) => {
		const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
		return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as P;
	});

const spline = (pts: readonly P[], step = 3): P[] => {
	const out: P[] = [];
	for (let i = 0; i < pts.length - 1; i++) {
		const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
		const n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
		for (let k = 0; k < n; k++) {
			const t = k / n;
			const f = (j: 0 | 1) =>
				0.5 *
				(2 * b[j] +
					(c[j] - a[j]) * t +
					(2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
					(3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
			out.push([f(0), f(1)]);
		}
	}

	out.push(pts[pts.length - 1]);
	return out;
};

const poly = (pts: readonly P[], step = 3): P[] => {
	const out: P[] = [];
	for (let i = 0; i < pts.length - 1; i++) {
		const n = Math.max(1, Math.round(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) / step));
		for (let k = 0; k < n; k++) {
			out.push([
				pts[i][0] + ((pts[i + 1][0] - pts[i][0]) * k) / n,
				pts[i][1] + ((pts[i + 1][1] - pts[i][1]) * k) / n,
			]);
		}
	}

	out.push(pts[pts.length - 1]);
	return out;
};

const roundRect = (x: number, y: number, w: number, h: number, r: number): P[] => [
	[x + r, y],
	[x + w - r, y],
	...arc(x + w - r, y + r, r, r, -90, 0, 10),
	...arc(x + w - r, y + h - r, r, r, 0, 90, 10),
	...arc(x + r, y + h - r, r, r, 90, 180, 10),
	...arc(x + r, y + r, r, r, 180, 270, 10),
];

// ───────── 연필 선 · 색면 · 손글씨 ─────────
let uid = 0;

const pen = (raw: P[], width = 7, layer: Layer = 'graphite', smooth = true): Draft => {
	const seed = `pen${uid++}`;
	const pts = smooth ? spline(raw) : poly(raw);
	const line = pts.map(([x, y], i) => {
		const [ax, ay] = pts[Math.max(0, i - 1)];
		const [bx, by] = pts[Math.min(pts.length - 1, i + 1)];
		const l = Math.hypot(bx - ax, by - ay) || 1;
		const w = noise(seed, i / 28) * 3.4;
		return [x - ((by - ay) / l) * w, y + ((bx - ax) / l) * w] as P;
	});
	const taper = Math.min(14, line.length / 4);
	const widths = line.map((_, i) => {
		const end = Math.min(1, 0.35 + Math.min(i, line.length - 1 - i) / taper);
		return width * end * (0.92 + noise(`${seed}w`, i / 9) * 0.5 + noise(`${seed}v`, i) * 0.22);
	});
	return {
		weight: 0.18 + line.length / 260,
		draw: ({pencil: g}, p) => {
			const n = Math.floor(ease(p) * (line.length - 1));
			g.strokeStyle = C[layer];
			g.globalAlpha = layer === 'light' ? 0.6 : 1;
			g.lineCap = 'round';
			for (let i = 1; i <= n; i++) {
				g.lineWidth = widths[i];
				g.beginPath();
				g.moveTo(line[i - 1][0], line[i - 1][1]);
				g.lineTo(line[i][0], line[i][1]);
				g.stroke();
			}

			g.globalAlpha = 1;
			return line[n];
		},
	};
};

const trace = (g: CanvasRenderingContext2D, pts: readonly P[]) => {
	pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
	g.closePath();
};

// 선에서 조금 어긋나고 가장자리가 거친 색면. 왔다 갔다 칠하는 길을 따라 드러난다
const block = (
	outline: P[],
	color: string,
	{
		dx = 11,
		dy = 12,
		angle = -35,
		stop = 1,
		holes = [],
	}: {dx?: number; dy?: number; angle?: number; stop?: number; holes?: P[][]} = {},
): Draft => {
	const seed = `block${uid++}`;
	const pts = poly([...outline, outline[0]], 5);
	const edge = pts.map(([x, y], i) => {
		const [ax, ay] = pts[Math.max(0, i - 1)];
		const [bx, by] = pts[Math.min(pts.length - 1, i + 1)];
		const l = Math.hypot(bx - ax, by - ay) || 1;
		const w = noise(seed, i / 5) * 9 + noise(`${seed}f`, i) * 3;
		return [x + dx - ((by - ay) / l) * w, y + dy + ((bx - ax) / l) * w] as P;
	});
	const a = (angle * Math.PI) / 180;
	const [ux, uy, vx, vy] = [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a)];
	const us = edge.map(([x, y]) => x * ux + y * uy);
	const vs = edge.map(([x, y]) => x * vx + y * vy);
	const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
	const gap = Math.max(16, Math.min(40, (v1 - v0) / 9));
	const zig: P[] = [];
	for (let v = v0, k = 0; v <= v1 + gap; v += gap / 2, k++) {
		const u = k % 2 ? u1 + 8 : u0 - 8;
		zig.push([u * ux + v * vx, u * uy + v * vy]);
	}

	const lens = zig.map((q, i) => (i ? Math.hypot(q[0] - zig[i - 1][0], q[1] - zig[i - 1][1]) : 0));
	const total = lens.reduce((x, y) => x + y, 0);
	return {
		weight: 0.35 + total / 14000,
		draw: ({base: g}, p) => {
			let left = total * p * stop;
			g.save();
			g.globalCompositeOperation = 'multiply';
			g.beginPath();
			trace(g, edge);
			holes.forEach((h) => trace(g, h));
			g.clip('evenodd');
			g.strokeStyle = color;
			g.lineWidth = gap * 1.25;
			g.lineJoin = 'round';
			g.lineCap = 'round';
			g.beginPath();
			g.moveTo(zig[0][0], zig[0][1]);
			let tip = zig[0];
			for (let i = 1; i < zig.length && left > 0; i++) {
				const t = Math.min(1, left / lens[i]);
				tip = [zig[i - 1][0] + (zig[i][0] - zig[i - 1][0]) * t, zig[i - 1][1] + (zig[i][1] - zig[i - 1][1]) * t];
				g.lineTo(tip[0], tip[1]);
				left -= lens[i];
			}

			if (p > 0) g.stroke();
			g.restore();
			return tip;
		},
	};
};

type Run = {readonly text: string; readonly size: number; readonly layer?: Layer};

const measure = (() => {
	let g: CanvasRenderingContext2D | null = null;
	return (text: string, size: number) => {
		g = g ?? (document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D);
		g.font = `${size}px ${fontFamily}`;
		return g.measureText(text).width;
	};
})();

const runsWidth = (runs: readonly Run[]) => runs.reduce((w, r) => w + measure(r.text, r.size), 0);

const write = (runs: readonly Run[], x: number, y: number, align: 'left' | 'center' = 'left', bold = 0.028): Draft => {
	let cursor = align === 'center' ? x - runsWidth(runs) / 2 : x;
	const glyphs = runs.flatMap((r) =>
		[...r.text].map((ch) => {
			const w = measure(ch, r.size);
			const o = {ch, x: cursor, w, size: r.size, layer: r.layer ?? 'graphite'};
			cursor += w;
			return o;
		}),
	);
	return {
		weight: 0.3 + glyphs.filter((q) => q.ch.trim()).length * 0.17,
		draw: ({pencil: g}, p) => {
			const at = p * glyphs.length;
			let tip: P | null = null;
			glyphs.forEach((q, i) => {
				const k = Math.min(1, Math.max(0, at - i));
				if (k <= 0) return;
				g.save();
				if (k < 1) {
					const edge = q.x - q.size * 0.1 + (q.w + q.size * 0.3) * k;
					g.beginPath();
					g.moveTo(q.x - q.size, y - q.size * 1.2);
					g.lineTo(edge + q.size * 0.12, y - q.size * 1.2);
					g.lineTo(edge - q.size * 0.12, y + q.size * 0.5);
					g.lineTo(q.x - q.size, y + q.size * 0.5);
					g.clip();
					tip = [edge, y - q.size * (0.34 + 0.28 * Math.sin(k * Math.PI * 4))];
				}

				g.font = `${q.size}px ${fontFamily}`;
				g.fillStyle = C[q.layer];
				g.strokeStyle = C[q.layer];
				g.lineWidth = q.size * bold;
				g.lineJoin = 'round';
				g.fillText(q.ch, q.x, y);
				g.strokeText(q.ch, q.x, y);
				g.restore();
			});
			const last = glyphs[glyphs.length - 1];
			return tip ?? [last.x + last.w, y - last.size * 0.3];
		},
	};
};

// 정해진 시간 안에 차례로 그린다 (스타일러스가 한 자루이므로)
const sequence = (from: number, to: number, drafts: Draft[]): Mark[] => {
	const total = drafts.reduce((s, d) => s + d.weight, 0);
	let t = from;
	return drafts.map((d) => {
		const slot = ((to - from) * d.weight) / total;
		const mark = {at: t, dur: slot * 0.9, draw: d.draw};
		t += slot;
		return mark;
	});
};

const leafShape = (x: number, y: number, len: number, deg: number, fat = 0.24) => {
	const a = (deg * Math.PI) / 180;
	const map = (u: number, v: number): P => [
		x + len * (u * Math.cos(a) - v * Math.sin(a)),
		y + len * (u * Math.sin(a) + v * Math.cos(a)),
	];
	const side = (s: number) =>
		Array.from({length: 9}, (_, i) => map(i / 8, s * fat * Math.sin(Math.PI * (i / 8) ** 0.8)));
	return {top: side(-1), bottom: side(1), rib: [map(0, 0), map(0.5, 0.015), map(0.92, 0)], map};
};

const droplet = (x: number, y: number, r: number): P[] => [
	[x, y - r * 1.75],
	[x + r * 0.42, y - r * 0.95],
	[x + r * 0.88, y - r * 0.2],
	...arc(x, y + r * 0.12, r * 0.92, r * 0.92, 0, 180, 14),
	[x - r * 0.88, y - r * 0.2],
	[x - r * 0.42, y - r * 0.95],
	[x, y - r * 1.75],
];

// ───────── 종이 한 장 (3200 × 1800) ─────────
const buildPage = (props: ProductSketchProps): Mark[] => {
	uid = 0;
	const [n0, n1, n2] = props.name;

	// 크림 용기
	const lidTop = arc(760, 520, 400, 66, 180, 540, 60);
	const lidSide: P[] = [[1160, 520], [1162, 590], [1158, 660], ...arc(760, 660, 398, 66, 4, 176, 30), [358, 590], [360, 520]];
	const body: P[] = [
		[376, 716], [372, 800], [386, 930], [414, 1040], [470, 1106],
		...arc(760, 1094, 296, 62, 165, 15, 24),
		[1050, 1106], [1106, 1040], [1134, 930], [1148, 800], [1144, 716],
	];
	const bodyArea: P[] = [...body, ...arc(760, 690, 386, 62, 5, 175, 24)];
	const lidArea: P[] = [...arc(760, 520, 400, 66, 180, 360, 30), [1160, 660], ...arc(760, 660, 398, 66, 0, 180, 30)];
	const shade: P[] = [[1010, 768], [1138, 735], [1140, 820], [1126, 940], [1096, 1040], [1040, 1106], [930, 1140], [1000, 980]];
	const leaf = leafShape(1168, 1074, 270, -30);
	const title = [{text: n0, size: 250}, {text: ' ', size: 250}, {text: n1, size: 250}, {text: ' ', size: 250}, {text: n2, size: 250}];
	const titleX = 760 - runsWidth(title) / 2;
	const keyX = titleX + measure(`${n0} `, 250);
	const keyW = measure(n1, 250);

	const hero = sequence(0, 2.95, [
		pen(lidTop, 8),
		pen(lidSide, 8),
		pen(body, 8),
		pen(arc(760, 684, 392, 62, 12, 168, 24), 4),
		pen(droplet(610, 925, 44), 6),
		pen([[612, 850], [600, 890], [622, 925], [606, 966]], 4),
		write([{text: props.brand, size: 170}], 676, 972),
		block(bodyArea, C.aqua, {holes: [[[430, 800], [462, 796], [476, 900], [452, 906]]]}),
		block(lidArea, C.lid),
		block([[keyX - 14, 250], [keyX + keyW + 8, 238], [keyX + keyW + 18, 346], [keyX - 6, 352]], C.mustard, {dx: 4, dy: 0, angle: -8}),
		write(title, titleX, 330),
	]);
	const heroLate = sequence(3.0, 3.5, [block(shade, C.aquaDark, {stop: 0.92})]);

	// 핵심 포인트 세 가지
	const point = (text: string, cx: number) => {
		const [, num, rest] = text.match(/^(\d*)(.*)$/) ?? ['', '', text];
		return write([...(num ? [{text: num, size: 180}] : []), {text: rest, size: 100}], cx, 720, 'center');
	};

	const clock = arc(1640, 400, 150, 150, -90, 270, 60);
	const points = [
		...sequence(3.55, 4.68, [
			pen(arc(1640, 400, 166, 166, -100, 200, 40), 3, 'light'),
			pen(clock, 8),
			pen([[1640, 400], [1640, 296]], 8),
			pen([[1640, 400], [1712, 446]], 8),
			block(clock, C.aqua, {holes: [arc(1580, 330, 24, 14, 0, 360, 14)]}),
			pen(arc(1640, 400, 202, 202, -60, 215, 50), 7, 'coral'),
			pen([[1440, 316], [1474, 284], [1500, 324]], 7, 'coral', false),
			point(props.points[0], 1640),
		]),
		...sequence(4.9, 6.04, [
			pen([[2090, 250], [2350, 246], [2354, 566], [2086, 570], [2090, 250]], 8, 'graphite', false),
			pen([[2170, 268], [2172, 226], [2270, 224], [2272, 266]], 8, 'graphite', false),
			block([[2090, 250], [2350, 246], [2354, 566], [2086, 570]], C.pink, {angle: 28}),
			...[330, 414, 498].flatMap((y) => [
				pen([[2200, y], [2316, y - 3]], 6),
				pen([[2122, y - 6], [2142, y + 18], [2178, y - 34]], 9, 'coral', false),
			]),
			point(props.points[1], 2220),
		]),
		...sequence(6.26, 7.4, [
			pen([[2800, 590], [2792, 480], [2806, 360], [2800, 250]], 7),
			...([
				[2797, 500, 190, -38],
				[2797, 470, 190, 218],
				[2804, 380, 160, -44],
				[2802, 350, 160, 224],
			] as const).flatMap(([x, y, l, d], i) => {
				const s = leafShape(x, y, l, d, 0.25);
				return [
					pen([...s.top, ...[...s.bottom].reverse()], 7),
					pen(s.rib, 4),
					block([...s.top, ...[...s.bottom].reverse()], C.leaf, {dx: 9, dy: 10, stop: i === 3 ? 0.62 : 1}),
				];
			}),
			point(props.points[2], 2800),
		]),
	];

	// 가격
	const list = won(props.listPrice);
	const listW = measure(list, 170);
	const tag = `${props.discount}% 할인`;
	const tagW = measure(tag, 170);
	const saleRuns: Run[] = [{text: props.salePrice.toLocaleString('en-US'), size: 560}, {text: ' 원', size: 230}];
	const saleW = runsWidth(saleRuns);
	// 밑줄은 쉼표 꼬리와 겹치지 않게 쉼표 뒤에서 시작한다
	const underX = 1500 + measure(saleRuns[0].text.slice(0, saleRuns[0].text.indexOf(',') + 1), 560);
	const price = sequence(7.65, 10.6, [
		write([{text: list, size: 170}], 1490, 990),
		pen([[1470, 944], [1490 + listW * 0.5, 930], [1490 + listW + 24, 938]], 11, 'coral'),
		block(roundRect(1490 + listW + 90, 856, tagW + 80, 170, 26), C.mustard, {dx: 6, dy: 6}),
		pen([...roundRect(1490 + listW + 90, 856, tagW + 80, 170, 26), [1490 + listW + 116, 856]], 7),
		write([{text: tag, size: 170}], 1490 + listW + 130, 992),
		write(saleRuns, 1474, 1408, 'left', 0.034),
		pen([[underX, 1474], [(underX + 1480 + saleW) / 2, 1460], [1480 + saleW, 1470]], 13, 'coral'),
	]);

	// 주문 버튼
	const ctaW = measure(props.cta, 180);
	const bw = ctaW + 330;
	const button = roundRect(1490, 1554, bw, 214, 104);
	const ctaMarks = sequence(11.0, 13.3, [
		pen([...button, [1600, 1554]], 9),
		block(button, C.coralBlock, {dx: 12, dy: 13}),
		write([{text: props.cta, size: 180}], 1580, 1716, 'left', 0.034),
		pen([[1610 + ctaW, 1664], [1730 + ctaW, 1660]], 11),
		pen([[1690 + ctaW, 1620], [1736 + ctaW, 1660], [1692 + ctaW, 1702]], 11, 'graphite', false),
		pen([[1520 + bw, 1554], [1562 + bw, 1518]], 9, 'coral'),
		pen([[1540 + bw, 1634], [1602 + bw, 1620]], 9, 'coral'),
		pen([[1536 + bw, 1716], [1592 + bw, 1740]], 9, 'coral'),
	]);

	const leafArea = [...leaf.top, ...[...leaf.bottom].reverse()];
	const heroLeaf = sequence(10.62, 10.98, [
		pen(leafArea, 7),
		pen(leaf.rib, 4),
		block(leafArea, C.leaf),
	]);
	const guides = sequence(0, 0.01, [
		pen([[760, 420], [760, 1200]], 3, 'light'),
		pen(arc(760, 520, 414, 76, 0, 360, 60), 3, 'light'),
		pen([[330, 1156], [1200, 1156]], 3, 'light'),
	]);

	return [...guides, ...hero, ...heroLate, ...points, ...price, ...heroLeaf, ...ctaMarks];
};

// ───────── 카메라: 두 손가락으로 종이를 움직이듯 ─────────
type Cam = {readonly x: number; readonly y: number; readonly z: number; readonly r: number};
const KEYS: readonly (Cam & {readonly at: number; readonly dur: number})[] = [
	{at: -1, dur: 0.1, x: 560, y: 560, z: 1.9, r: -4},
	{at: 0.35, dur: 0.95, x: 780, y: 655, z: 0.98, r: -1.6},
	{at: 3.35, dur: 0.75, x: 1690, y: 470, z: 1.3, r: 1.8},
	{at: 4.72, dur: 0.7, x: 2215, y: 470, z: 1.3, r: -1.2},
	{at: 6.08, dur: 0.7, x: 2760, y: 470, z: 1.3, r: 1.4},
	{at: 7.48, dur: 0.8, x: 2230, y: 1222, z: 1.15, r: -1.4},
	{at: 10.45, dur: 0.9, x: 1600, y: 958, z: 0.6, r: 0},
];

const cameraAt = (t: number): Cam => {
	let c: Cam = KEYS[0];
	for (const k of KEYS) {
		const p = Easing.out(Easing.cubic)(Math.min(1, Math.max(0, (t - k.at) / k.dur)));
		c = {x: c.x + (k.x - c.x) * p, y: c.y + (k.y - c.y) * p, z: c.z * (k.z / c.z) ** p, r: c.r + (k.r - c.r) * p};
	}

	return {...c, x: c.x + Math.sin(t * 0.6) * 5, y: c.y + Math.cos(t * 0.5) * 4, z: c.z * (1 + 0.004 * Math.sin(t * 0.7))};
};

// ───────── 종이 결 ─────────
const tile = (size: number, paint: (x: number, y: number, n: (s: number) => number) => [number, number, number, number]) => {
	const c = document.createElement('canvas');
	c.width = size;
	c.height = size;
	const g = c.getContext('2d') as CanvasRenderingContext2D;
	const img = g.createImageData(size, size);
	// 고정된 난수표라서 어느 프레임에서도 결이 같다
	let s = 1234567;
	const table = Float32Array.from({length: size * size}, () => {
		s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
		return s / 4294967296;
	});
	const lattice = (x: number, y: number, cell: number) => {
		const m = size / cell;
		const [fx, fy] = [x / cell, y / cell];
		const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
		const [tx, ty] = [fx - ix, fy - iy];
		const v = (a: number, b: number) => table[((b % m) * 131 + 17) * size % (size * size) + (a % m)];
		return (v(ix, iy) * (1 - tx) + v(ix + 1, iy) * tx) * (1 - ty) + (v(ix, iy + 1) * (1 - tx) + v(ix + 1, iy + 1) * tx) * ty;
	};

	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			img.data.set(paint(x, y, (cell) => lattice(x, y, cell)), (y * size + x) * 4);
		}
	}

	g.putImageData(img, 0, 0);
	return c;
};

const makeTiles = () => ({
	tooth: tile(512, (_x, _y, n) => {
		const v = n(1) * 0.45 + n(2) * 0.55;
		return [0, 0, 0, Math.max(0, Math.min(1, (v - 0.56) * 4.2)) * 205];
	}),
	paper: tile(512, (_x, _y, n) => {
		const v = n(2) * 0.4 + n(64) * 0.35 + n(128) * 0.25;
		return [122, 96, 62, v * 17];
	}),
});

const drawStylus = (g: CanvasRenderingContext2D, [x, y]: P, lift: number) => {
	const body = (color: string | CanvasGradient, w: number) => {
		g.fillStyle = color;
		g.beginPath();
		g.moveTo(-w * 0.5, 62);
		g.lineTo(w * 0.5, 62);
		g.lineTo(w * 0.5, 720);
		g.arc(0, 720, w * 0.5, 0, Math.PI);
		g.closePath();
		g.fill();
	};

	g.save();
	g.translate(x + 10 + lift * 26, y + 4 + lift * 14);
	g.rotate(-0.62);
	g.globalAlpha = 0.13;
	body('#3A2A1C', 32);
	g.restore();
	g.save();
	g.translate(x, y - lift * 16);
	g.rotate(-0.52);
	const shade = g.createLinearGradient(-16, 0, 16, 0);
	shade.addColorStop(0, '#FFFFFF');
	shade.addColorStop(0.55, '#F7F4EF');
	shade.addColorStop(1, '#D3CBC0');
	body(shade, 32);
	g.fillStyle = '#D9D2C8';
	g.beginPath();
	g.moveTo(-15, 63);
	g.lineTo(15, 63);
	g.lineTo(3, 10);
	g.lineTo(-3, 10);
	g.fill();
	g.fillStyle = C.graphite;
	g.beginPath();
	g.moveTo(-3.4, 12);
	g.lineTo(3.4, 12);
	g.lineTo(0, 0);
	g.fill();
	g.restore();
};

export const ProductSketch: React.FC<ProductSketchProps> = (props) => {
	const frame = useCurrentFrame();
	const {fps, width, height} = useVideoConfig();
	const ref = useRef<HTMLCanvasElement>(null);
	const [ready, setReady] = useState(false);
	const [handle] = useState(() => delayRender('손글씨 글꼴 불러오기'));

	useEffect(() => {
		waitUntilDone()
			.then(() => document.fonts.load(`100px ${fontFamily}`, JSON.stringify(props)))
			.then(() => setReady(true));
	}, [props]);

	const page = useMemo(() => (ready ? {marks: buildPage(props), tiles: makeTiles()} : null), [ready, props]);
	const layer = useMemo(() => {
		const c = document.createElement('canvas');
		c.width = width;
		c.height = height;
		return c;
	}, [width, height]);

	useLayoutEffect(() => {
		const canvas = ref.current;
		if (!canvas || !page) return;
		const base = canvas.getContext('2d') as CanvasRenderingContext2D;
		const pencil = layer.getContext('2d') as CanvasRenderingContext2D;
		const t = (props.timeMap ? mapTime(frame / fps, props.timeMap) : frame / fps) + 0.12; // 첫 프레임에도 이미 선이 그어져 있다
		const cam = cameraAt(t);
		const view = new DOMMatrix()
			.translate(width / 2, height * (props.captionRoom ? 0.435 : 0.5))
			.rotate(cam.r)
			.scale(cam.z * (props.captionRoom ? 0.87 : 1))
			.translate(-cam.x, -cam.y);
		const reset = (g: CanvasRenderingContext2D) => g.setTransform(1, 0, 0, 1, 0, 0);
		const grain = (g: CanvasRenderingContext2D, image: HTMLCanvasElement, scale: number, mode: GlobalCompositeOperation) => {
			const pattern = g.createPattern(image, 'repeat') as CanvasPattern;
			pattern.setTransform(view.scale(scale));
			reset(g);
			g.globalCompositeOperation = mode;
			g.fillStyle = pattern;
			g.fillRect(0, 0, width, height);
			g.globalCompositeOperation = 'source-over';
		};

		reset(base);
		base.fillStyle = C.paper;
		base.fillRect(0, 0, width, height);
		grain(base, page.tiles.paper, 2.4, 'source-over');
		reset(pencil);
		pencil.clearRect(0, 0, width, height);
		base.setTransform(view);
		pencil.setTransform(view);

		let tip: P | null = null;
		let lastEnd = -10;
		let lastTip: P | null = null;
		let next: Mark | null = null;
		for (const m of page.marks) {
			if (t < m.at) {
				if (!next || m.at < next.at) next = m;
				continue;
			}

			const p = Math.min(1, (t - m.at) / m.dur);
			const q = m.draw({base, pencil}, p);
			if (p < 1) tip = q;
			else if (m.at + m.dur > lastEnd) {
				lastEnd = m.at + m.dur;
				lastTip = q;
			}
		}

		grain(pencil, page.tiles.tooth, 1.15, 'destination-out');
		reset(base);
		base.drawImage(layer, 0, 0);

		const glow = base.createRadialGradient(width / 2, height / 2, height * 0.45, width / 2, height / 2, width * 0.62);
		glow.addColorStop(0, 'rgba(120,90,50,0)');
		glow.addColorStop(1, 'rgba(120,90,50,0.1)');
		base.fillStyle = glow;
		base.fillRect(0, 0, width, height);

		// 스타일러스는 그리는 지점을 따라가고, 다음 선까지는 들어 올려 옮겨 간다
		const toScreen = (q: P): P => {
			const s = view.transformPoint(new DOMPoint(q[0], q[1]));
			return [s.x, s.y];
		};

		if (tip) {
			drawStylus(base, toScreen(tip), 0);
		} else if (lastTip) {
			const from = toScreen(lastTip);
			if (next) {
				const start = next.draw({base: hidden(), pencil: hidden()}, 0) ?? lastTip;
				const p = ease((t - lastEnd) / Math.max(0.01, next.at - lastEnd));
				const to = toScreen(start);
				drawStylus(base, [from[0] + (to[0] - from[0]) * p, from[1] + (to[1] - from[1]) * p], Math.sin(p * Math.PI));
			} else {
				const away = interpolate(t, [lastEnd, lastEnd + 0.6], [0, 1], {
					extrapolateLeft: 'clamp',
					extrapolateRight: 'clamp',
					easing: Easing.in(Easing.quad),
				});
				drawStylus(base, [from[0] + away * 700, from[1] + away * 900], away);
			}
		}

		continueRender(handle);
	}, [frame, fps, width, height, page, layer, handle, props.captionRoom, props.timeMap]);

	return (
		<AbsoluteFill style={{background: C.paper}}>
			<canvas ref={ref} width={width} height={height} style={{width: '100%', height: '100%'}} />
		</AbsoluteFill>
	);
};

// 다음 선의 시작점만 알아낼 때 쓰는, 보이지 않는 캔버스
let scratch: CanvasRenderingContext2D | null = null;
const hidden = () => {
	scratch = scratch ?? (document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D);
	return scratch;
};

export const productSketchDefaults: ProductSketchProps = {
	brand: '수담결',
	name: ['데일리', '수분', '크림'],
	points: ['24시간 보습', '민감성 테스트 완료', '식물 유래 성분'],
	listPrice: 29000,
	discount: 30,
	salePrice: 20300,
	cta: '지금 주문하기',
};
