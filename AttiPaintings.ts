// 세 점의 그림을 붓 터치(획) 목록으로 만든다. 1920×2400 세로 그림이고, 광고 화면에는 가운데 1920×1080만 보인다.
export const PW = 1920;
export const PH = 2400;
export type PaintingName = 'sunflower' | 'water-lily' | 'plum-blossom';

type Kind = 'line' | 'leaf' | 'petal' | 'dot';
// g: 꽃 번호(-1은 배경), gx/gy: 꽃 중심, r: 중심에서의 거리, d: 피어나는 순서(0~1)
export type Stroke = {k: Kind; x: number; y: number; a: number; l: number; w: number; c: string; hi: string; lo: string; al: number; g: number; gx: number; gy: number; d: number; s: number};
export type Move = {x: number; y: number; a: number; scale: number; alpha: number};

const rng = (seed: number) => {
	let s = seed;
	return () => {
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};
const hash = (x: number, y: number) => {
	const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
	return n - Math.floor(n);
};
export const noise = (x: number, y: number) => {
	const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
	const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
	return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
};
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const css = (c: RGB, f: number) => `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f))))).join(',')})`;

class Canvas {
	list: Stroke[] = [];
	constructor(public r: () => number) {}
	pick(p: string[]) {
		return p[Math.floor(this.r() * p.length)];
	}
	add(k: Kind, x: number, y: number, a: number, l: number, w: number, color: string, o: Partial<Stroke> = {}) {
		const c = hex(color), j = (this.r() - 0.5) * 0.16;
		this.list.push({k, x, y, a, l, w, c: css(c, j), hi: css(c, 0.26 + j), lo: css(c, -0.26 + j), al: 1, g: -1, gx: x, gy: y, d: 0, s: this.r(), ...o});
	}
	field(x0: number, y0: number, x1: number, y1: number, step: [number, number], fn: (x: number, y: number) => void) {
		const cells: [number, number][] = [];
		for (let y = y0; y < y1; y += step[1]) for (let x = x0; x < x1; x += step[0]) cells.push([x + this.r() * step[0], y + this.r() * step[1]]);
		for (let i = cells.length - 1; i > 0; i--) {
			const j = Math.floor(this.r() * (i + 1));
			[cells[i], cells[j]] = [cells[j], cells[i]];
		}
		cells.forEach(([x, y]) => fn(x, y));
	}
}

const sunflower = () => {
	const p = new Canvas(rng(11));
	// 벽: 청록 붓질이 소용돌이친다
	p.field(-40, -40, PW + 40, 1980, [40, 26], (x, y) => {
		const n = noise(x / 420, y / 420);
		p.add('line', x, y, n * 5 + 0.4, 74 + p.r() * 40, 19, p.pick(n > 0.55 ? ['#7FB3A6', '#93C2AE', '#6BA39B', '#A9CDB2'] : ['#5C978F', '#6FA89C', '#4C867F', '#86B9A6']));
	});
	// 탁자
	p.field(-40, 1960, PW + 40, PH + 40, [54, 24], (x, y) => p.add('line', x, y, (p.r() - 0.5) * 0.24, 100, 22, p.pick(['#C98A2B', '#D89B35', '#B8761F', '#E0AC4A'])));
	const F: [number, number, number][] = [[240, 560, 170], [1690, 580, 180], [960, 330, 190], [690, 610, 215], [1240, 590, 225], [310, 1430, 215], [1620, 1450, 215], [740, 1520, 235], [1250, 1550, 230], [440, 985, 255], [1490, 990, 265], [960, 1070, 310]];
	// 줄기와 잎
	F.forEach(([x, y]) => {
		for (let i = 0; i < 26; i++) {
			const t = i / 26, X = x + (960 - x) * t * t + (p.r() - 0.5) * 14, Y = y + (1900 - y) * t;
			p.add('line', X, Y, Math.atan2(1900 - y, (960 - x) * 2 * t), 80, 17, p.pick(['#5E7A2E', '#4A6526', '#76913A']));
		}
	});
	for (let i = 0; i < 95; i++) {
		const f = F[Math.floor(p.r() * F.length)], a = p.r() * Math.PI * 2;
		p.add('leaf', f[0] + Math.cos(a) * f[2] * 0.75, f[1] + Math.sin(a) * f[2] * 0.75, a + (p.r() - 0.5), 190 + p.r() * 90, 62, p.pick(['#5F7F34', '#4C6B2B', '#7D9A42', '#3F5A2A']));
	}
	// 화병
	p.field(640, 1800, 1280, 2270, [30, 22], (x, y) => {
		const h = 320 * Math.sin(Math.min(1, (y - 1740) / 330) * 1.3) * (y > 2180 ? 1 - (y - 2180) / 260 : 1);
		if (Math.abs(x - 960) < h) p.add('line', x, y, ((x - 960) / 320) * 0.5, 62, 18, y < 2030 ? p.pick(['#E3B04B', '#D9A03A', '#EBC36A']) : p.pick(['#F0DDA6', '#E8CF8E', '#F6E8BE']));
	});
	// 꽃: 뒤 꽃잎 → 앞 꽃잎 → 씨앗
	F.forEach(([x, y, r], g) => {
		const o = {g, gx: x, gy: y};
		[[1.02, 27, ['#C97612', '#D98A17', '#B9660E']], [0.94, 25, ['#EDA51E', '#F2B42B', '#E39617']], [0.8, 21, ['#F9C63C', '#FFD557', '#F4B62B']]].forEach(([len, n, col], ring) => {
			for (let i = 0; i < (n as number); i++) {
				const a = ((i + ring * 0.4) / (n as number)) * Math.PI * 2 + (p.r() - 0.5) * 0.2;
				const L = r * (len as number) * (0.62 + p.r() * 0.16), R0 = r * 0.3;
				p.add('petal', x + Math.cos(a) * R0, y + Math.sin(a) * R0, a + (p.r() - 0.5) * 0.34, L, r * 0.21, p.pick(col as string[]), {...o, d: 1});
			}
		});
		const n = Math.round(r * 0.95);
		for (let i = n; i > 0; i--) {
			const q = Math.sqrt(i / n), a = i * 2.39996;
			p.add('dot', x + Math.cos(a) * q * r * 0.42, y + Math.sin(a) * q * r * 0.42, a + 1.2, r * 0.09, r * 0.052, p.pick(q > 0.72 ? ['#8A4B12', '#A65E17', '#6E3A0E'] : q > 0.4 ? ['#5A2F0F', '#74400F', '#3F210C'] : ['#8C8A2E', '#A79B35', '#6B6B24']), o);
		}
	});
	return p.list;
};

const lily = () => {
	const p = new Canvas(rng(23));
	// 물: 가로 붓질, 하늘과 나무가 비친 색
	p.field(-60, -30, PW + 60, PH + 30, [46, 19], (x, y) => {
		const n = noise(x / 380 + 7, y / 900), m = noise(x / 160, y / 90 + 40);
		const c = n > 0.62 ? ['#8E86C9', '#A79BD8', '#7C74BC', '#C1B3E3'] : n > 0.4 ? ['#5D7FBF', '#6F95CB', '#4B6BB0', '#8FA9DA'] : ['#3F8C92', '#58A5A3', '#2F7480', '#79BDB3'];
		p.add('line', x, y, (p.r() - 0.5) * 0.14, 90 + p.r() * 70, 15, m > 0.8 ? p.pick(['#D9CDEE', '#C9DDEE', '#E7D3E4']) : p.pick(c));
	});
	// 버드나무 그림자
	for (let i = 0; i < 320; i++) {
		const c = [120, 420, 1580, 1800][i % 4];
		p.add('line', c + (p.r() - 0.5) * 230, p.r() * PH, Math.PI / 2 + (p.r() - 0.5) * 0.2, 130, 10, p.pick(['#2E6B66', '#3E7F6C', '#285A66']), {al: 0.42});
	}
	const P: [number, number, number, number][] = [[960, 250, 210, 0], [330, 420, 200, 1], [1560, 480, 220, 0], [760, 610, 190, 0], [1180, 760, 210, 2], [280, 850, 250, 2], [1660, 930, 240, 1], [820, 1010, 270, 1], [1290, 1210, 270, 2], [330, 1330, 280, 1], [900, 1530, 300, 2], [1660, 1570, 290, 1], [420, 1870, 320, 1], [1200, 1960, 340, 2], [1700, 2180, 300, 0], [700, 2260, 320, 1]];
	P.forEach(([x, y, r, flowers], g) => {
		const o = {g, gx: x, gy: y};
		// 잎 서너 장이 모여 있다
		[[-0.62, -0.06, 0.62], [0.6, 0.05, 0.66], [0, 0.17, 0.78], [0.12, -0.2, 0.5]].forEach(([dx, dy, s]) => {
			const cx = x + dx * r, cy = y + dy * r, R = r * s;
			for (let i = 0; i < 26; i++) p.add('line', cx + (p.r() - 0.5) * R * 1.7, cy + R * 0.3 + p.r() * 14, 0, 80, 11, '#234F66', {...o, al: 0.5});
			for (let i = 0; i < 95; i++) {
				const q = Math.sqrt(p.r()), a = p.r() * Math.PI * 2;
				p.add('line', cx + Math.cos(a) * q * R, cy + Math.sin(a) * q * R * 0.3, (p.r() - 0.5) * 0.35, 56, 12, p.pick(Math.sin(a) < -0.2 ? ['#A9CF9B', '#8FC09A', '#C3DDA8'] : ['#5C9F78', '#73B086', '#478A72', '#8BBF86']), o);
			}
		});
		for (let f = 0; f < flowers; f++) {
			const cx = x + (f ? r * 0.55 : -r * 0.2), cy = y - r * (f ? 0.06 : 0.13), R = r * (f ? 0.32 : 0.42);
			[[1, 9, ['#D98BB4', '#C978AC', '#E3A0C0']], [0.86, 8, ['#F0B9D0', '#F6CBDC', '#E9A9C8']], [0.66, 6, ['#FCE6EC', '#FFF3F2', '#F9D8E4']]].forEach(([len, n, col], ring) => {
				for (let i = 0; i < (n as number); i++) {
					const a = -Math.PI * (0.02 + (0.96 * (i + 0.5)) / (n as number)) + (p.r() - 0.5) * 0.12;
					p.add('petal', cx, cy + ring * 4, Math.atan2(Math.sin(a) * 0.8, Math.cos(a)), R * (len as number), R * 0.36, p.pick(col as string[]), {...o, d: 1});
				}
			});
			for (let i = 0; i < 10; i++) p.add('dot', cx + (p.r() - 0.5) * R * 0.34, cy - p.r() * R * 0.24, -1.5, 14, 7, p.pick(['#F6C445', '#FFD86B']), {...o, d: 1});
		}
	});
	return p.list;
};

const plum = () => {
	const p = new Canvas(rng(5));
	// 한지 결과 옅은 먹 번짐
	p.field(-40, -40, PW + 40, PH + 40, [110, 46], (x, y) => p.add('line', x, y, (noise(x / 200, y / 200) - 0.5) * 2, 130, 26, p.pick(['#EFE3CD', '#F3E9D6', '#EADCC3', '#F1E5D2']), {al: 0.55, hi: '#F5ECDB', lo: '#E7D9BF'}));
	const buds: [number, number, number][] = [];
	const branch = (pts: [number, number][], w0: number, w1: number, ink: string[], bloom: number, order: number) => {
		const seg: [number, number, number][] = [];
		for (let i = 0; i < pts.length - 1; i++) {
			const n = Math.max(3, Math.round(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) / 13));
			for (let j = 0; j < n; j++) seg.push([pts[i][0] + ((pts[i + 1][0] - pts[i][0]) * j) / n, pts[i][1] + ((pts[i + 1][1] - pts[i][1]) * j) / n, Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0])]);
		}
		seg.forEach(([x, y, a], i) => {
			const t = i / seg.length, w = (w0 + (w1 - w0) * t) * (0.86 + noise(i / 5, w0) * 0.34), n = Math.max(1, Math.round(w / 9));
			const wob = (noise(i / 9, order * 9) - 0.5) * w * 0.5;
			for (let k = 0; k < n; k++) {
				const o = n === 1 ? 0 : (k / (n - 1) - 0.5) * w, dry = p.r() < 0.13 && w > 30;
				if (!dry) p.add('line', x - Math.sin(a) * (o + wob), y + Math.cos(a) * (o + wob), a + (p.r() - 0.5) * 0.2, 34 + w * 0.3, Math.min(13, Math.max(4, w / Math.max(1, n - 0.4))), p.pick(ink), {al: 0.7 + p.r() * 0.3, d: order});
			}
			if (bloom && p.r() < bloom * 1.5) buds.push([x + (p.r() - 0.5) * 70, y + (p.r() - 0.5) * 70, t]);
		});
	};
	const far = ['#A79C92', '#B7ADA2', '#9A8F87'], near = ['#2B2422', '#3A312D', '#1F1A19', '#4A3F39'];
	branch([[1980, 300], [1620, 470], [1380, 420], [1090, 560], [820, 520]], 30, 6, far, 0.06, 0);
	branch([[-60, 1990], [250, 1760], [420, 1500], [380, 1300], [600, 1120], [860, 1060], [1010, 900], [1310, 830], [1520, 660], [1800, 600]], 118, 18, near, 0.05, 0);
	branch([[420, 1500], [700, 1440], [930, 1500], [1250, 1390], [1520, 1430], [1760, 1310]], 46, 7, near, 0.12, 0);
	branch([[380, 1300], [230, 1080], [290, 860], [190, 640], [260, 380]], 44, 7, near, 0.11, 0);
	branch([[600, 1120], [620, 880], [760, 730], [720, 500], [830, 280]], 40, 6, near, 0.12, 0);
	branch([[1010, 900], [1180, 1060], [1430, 1100], [1640, 1010], [1850, 1060]], 34, 6, near, 0.14, 0);
	branch([[1310, 830], [1290, 640], [1420, 480]], 24, 5, near, 0.14, 0);
	branch([[860, 1060], [900, 1230], [1070, 1290]], 22, 5, near, 0.16, 0);
	buds.forEach(([x, y], g) => {
		const r = 42 + p.r() * 34, a0 = p.r() * 6.28, tilt = 0.72 + p.r() * 0.28, o = {g, gx: x, gy: y, d: 0.02 + p.r() * 0.98};
		const pal = p.r() > 0.35 ? ['#E88FA9', '#F0A8BC', '#DF7898'] : ['#F9D3DC', '#FBE2E6', '#F3BCCB'];
		for (let i = 0; i < 5; i++) {
			const a = a0 + (i / 5) * Math.PI * 2;
			p.add('petal', x + Math.cos(a) * r * 0.08, y + Math.sin(a) * r * 0.08 * tilt, a, r * (0.96 + p.r() * 0.12), r * 0.88, p.pick(pal), {...o, al: 0.94});
		}
		for (let i = 0; i < 9; i++) p.add('dot', x + Math.cos(a0 + i * 0.7) * r * 0.36, y + Math.sin(a0 + i * 0.7) * r * 0.36, a0 + i * 0.7, 9, 4, i % 3 ? '#B5304F' : '#F2C14E', o);
	});
	return p.list;
};

const make = {sunflower, 'water-lily': lily, 'plum-blossom': plum};
const cache: Partial<Record<PaintingName, Stroke[]>> = {};
export const strokesOf = (n: PaintingName) => (cache[n] ??= make[n]());
export const BASE: Record<PaintingName, string> = {sunflower: '#6FA89C', 'water-lily': '#5D7FBF', 'plum-blossom': '#F1E6D2'};

export const drawStroke = (c: CanvasRenderingContext2D, s: Stroke, m: Move) => {
	if (m.alpha <= 0.01 || m.scale <= 0.02) return;
	const l = s.l * m.scale, w = s.w * m.scale;
	c.globalAlpha = s.al * m.alpha;
	c.setTransform(c.canvas.width / PW * Math.cos(m.a), c.canvas.width / PW * Math.sin(m.a), -c.canvas.width / PW * Math.sin(m.a), c.canvas.width / PW * Math.cos(m.a), (m.x * c.canvas.width) / PW, (m.y * c.canvas.width) / PW);
	c.lineCap = 'round';
	if (s.k === 'line') {
		// 가운데를 지나는 획 + 붓털 자국 두 줄
		const b = (s.s - 0.5) * l * 0.16;
		c.lineWidth = w;
		c.strokeStyle = s.c;
		c.beginPath();
		c.moveTo(-l / 2, 0);
		c.quadraticCurveTo(0, b, l / 2, 0);
		c.stroke();
		c.lineWidth = w * 0.16;
		c.strokeStyle = s.hi;
		c.beginPath();
		c.moveTo(-l * 0.44, -w * 0.24);
		c.quadraticCurveTo(0, b - w * 0.24, l * 0.4, -w * 0.24);
		c.stroke();
		c.strokeStyle = s.lo;
		c.beginPath();
		c.moveTo(-l * 0.38, w * 0.28);
		c.quadraticCurveTo(0, b + w * 0.28, l * 0.46, w * 0.28);
		c.stroke();
		return;
	}
	c.fillStyle = s.c;
	c.beginPath();
	if (s.k === 'dot') {
		c.ellipse(0, 0, l / 2, w / 2, 0, 0, 7);
		c.fill();
		return;
	}
	// 꽃잎·잎: 뿌리(0)에서 끝(l)으로
	const fat = s.k === 'petal' ? 0.62 : 0.45;
	c.moveTo(0, 0);
	c.bezierCurveTo(l * 0.25, -w * 0.75, l * fat * 1.35, -w * 0.7, l, 0);
	c.bezierCurveTo(l * fat * 1.35, w * 0.7, l * 0.25, w * 0.75, 0, 0);
	c.fill();
	c.lineWidth = Math.max(1.2, w * 0.07);
	c.strokeStyle = s.hi;
	c.beginPath();
	c.moveTo(l * 0.14, -w * 0.14);
	c.quadraticCurveTo(l * 0.5, -w * 0.36, l * 0.86, -w * 0.08);
	c.stroke();
	c.strokeStyle = s.lo;
	c.beginPath();
	c.moveTo(l * 0.1, w * 0.08);
	c.quadraticCurveTo(l * 0.5, w * 0.24, l * 0.8, w * 0.1);
	c.stroke();
};

export const rest = (s: Stroke): Move => ({x: s.x, y: s.y, a: s.a, scale: 1, alpha: 1});

// oy: 화면 위쪽이 그림의 어느 높이인지(가운데 1920×1080을 볼 때 660)
export const paint = (c: CanvasRenderingContext2D, name: PaintingName, oy: number, move: (s: Stroke) => Move) => {
	const h = (c.canvas.height * PW) / c.canvas.width;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.globalAlpha = 1;
	c.fillStyle = BASE[name];
	c.fillRect(0, 0, c.canvas.width, c.canvas.height);
	for (const s of strokesOf(name)) {
		if (s.y < oy - 300 || s.y > oy + h + 300) continue;
		const m = move(s);
		m.y -= oy;
		drawStroke(c, s, m);
	}
	c.globalAlpha = 1;
	c.setTransform(1, 0, 0, 1, 0, 0);
};
