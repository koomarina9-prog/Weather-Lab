import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, CanvasImage, Easing, Interactive, Sequence, continueRender, delayRender, cancelRender, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import {loadFont as loadBodoni} from '@remotion/google-fonts/BodoniModa';
import {loadFont as loadMyeongjo} from '@remotion/google-fonts/NanumMyeongjo';
import {ShaderText} from './AttiShaderText';
import {ART_Y, CameraMove, Gallery} from './AttiGallery';
import {ART_INFO, LivingArt, artStrokes, type ArtPoints} from './AttiArt';
import {drawStroke, noise, paint, strokesOf, type Move, type PaintingName, type Stroke} from './AttiPaintings';

const {fontFamily: BODONI} = loadBodoni('normal', {weights: ['700'], subsets: ['latin']});
const {fontFamily: MYEONGJO} = loadMyeongjo('normal', {weights: ['700', '800'], ignoreTooManyRequestsWarning: true});

export type AttiFilmProps = {listPrice: number; discount: number; salePrice: number; realArt: boolean; closing?: boolean; captions?: boolean; darkGallery?: boolean; /** false면 내레이션 목소리를 끈다 */ voice?: boolean; /** 'vivian'이면 비비안 목소리, 비우면 기존 내레이션 */ voiceFile?: string};
type Dot = [number, number, number, number, number];
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const TOP = 660; // 그림에서 화면에 보이는 부분의 시작 높이

const useLoaded = <T,>(load: () => Promise<T>) => {
	const [data, setData] = useState<T | null>(null);
	const [handle] = useState(() => delayRender('향수 이미지 불러오기'));
	useLayoutEffect(() => {
		load().then((d) => {
			setData(d);
			continueRender(handle);
		}, cancelRender);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	return data;
};

type Art = {images: Record<PaintingName, HTMLImageElement>; data: ArtPoints};
const loadArt = async (): Promise<Art> => {
	const names: PaintingName[] = ['sunflower', 'water-lily', 'plum-blossom'];
	const list = await Promise.all(
		names.map(async (n) => {
			const im = new window.Image();
			im.src = staticFile(`atti/art-${n}.jpg`);
			await im.decode();
			return [n, im] as const;
		}),
	);
	return {images: Object.fromEntries(list) as Art['images'], data: await fetch(staticFile('atti/art-points.json')).then((r) => r.json())};
};

const Caption: React.FC<{children: string; until: number}> = ({children, until}) => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill style={{opacity: interpolate(frame, [0, 10, until - 10, until], [0, 1, 1, 0], clamp)}}>
			<div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 300, background: 'linear-gradient(rgba(34,18,6,0), rgba(34,18,6,.72))'}} />
			<div style={{position: 'absolute', left: 0, right: 0, bottom: 74, textAlign: 'center', fontFamily: MYEONGJO, fontWeight: 700, fontSize: 54, color: '#FFF6E4', textShadow: '0 2px 14px rgba(30,14,0,.7)'}}>{children}</div>
		</AbsoluteFill>
	);
};

// 1. 향기의 미술관: 가운데 해바라기 그림 속으로 걸어 들어간다
const Museum: React.FC<{realArt: boolean; dark: boolean}> = ({realArt, dark}) => {
	const art = useLoaded(loadArt);
	const frame = useCurrentFrame();
	const {width, height} = useVideoConfig();
	const go = interpolate(frame, [0, 128], [0, 1], {easing: Easing.bezier(0.6, 0, 0.42, 1), ...clamp});
	// 끝에서 다음 장면의 첫 화면과 똑같은 부분이 화면을 채운다
	const info = ART_INFO.sunflower, endZ = realArt ? 0.03 + (3 * info.ratio) / 1.2941 : 1.849;
	const endY = realArt ? ART_Y + 1.5 - 3 * (info.top[0] + 0.28125 * info.ratio) : ART_Y;
	const z = Math.exp(Math.log(9.6) + (Math.log(endZ) - Math.log(9.6)) * go);
	// 가운데 해바라기부터 조명이 켜지고, 그림에 다가갈수록 화면 전체가 고르게 밝아진다
	const on = [16, 0, 24].map((t) => interpolate(frame, [t, t + 14], [t ? 0.12 : 0.45, 1], clamp));
	const spots = dark ? {on, shade: interpolate(go, [0.55, 1], [1, 0], clamp)} : undefined;
	if (realArt && !art) return null;
	return (
		<ThreeCanvas width={width} height={height} flat shadows="soft" gl={{antialias: true}}>
			<CameraMove position={[Math.sin(go * Math.PI) * -0.35, 1.75 + (endY - 1.75) * go, z]} target={[0, 1.95 + (endY - 1.95) * go, 0]} fov={40} />
			<Gallery light={frame / 120} artGlow={1} spots={spots} art={realArt ? art!.images : undefined} />
		</ThreeCanvas>
	);
};

const LOOK: Record<PaintingName, {veil: string; at: [number, number, number]; ratio: number}> = {
	sunflower: {veil: 'radial-gradient(circle at 66% 48%, rgba(150,78,8,.62), rgba(58,26,4,.94) 70%)', at: [860, 150, 800], ratio: 869 / 1046},
	'water-lily': {veil: 'radial-gradient(circle at 66% 48%, rgba(74,78,160,.6), rgba(16,28,66,.94) 70%)', at: [860, 165, 790], ratio: 755 / 897},
	'plum-blossom': {veil: 'radial-gradient(circle at 66% 48%, rgba(170,70,104,.6), rgba(66,16,36,.94) 70%)', at: [860, 145, 790], ratio: 862 / 1005},
};

// 그림이 살아 움직이는 규칙
const alive = (name: PaintingName, f: number) => {
	const ripples = [[620, 1130, 4], [1420, 900, 24], [960, 1500, 44], [1500, 1420, 62]];
	return (s: Stroke): Move => {
		let {x, y, a} = s, scale = 1, alpha = 1;
		if (name === 'sunflower') {
			const wake = interpolate(f, [6, 40], [0, 1], clamp);
			if (s.g < 0) {
				a += Math.sin(f / 16 + x / 260 + y / 300) * 0.12 * wake;
				x += Math.sin(f / 18 + y / 200) * 7 * wake;
			} else {
				// 꽃 전체가 고개를 흔들고 꽃잎이 숨 쉬듯 벌어진다
				const r = Math.sin(f / 15 + s.g * 1.7) * 0.075 * wake, dx = x - s.gx, dy = y - s.gy, puff = 1 + (0.05 + 0.05 * Math.sin(f / 11 + s.g)) * wake;
				x = s.gx + (dx * Math.cos(r) - dy * Math.sin(r)) * puff + Math.sin(f / 20 + s.g) * 9 * wake;
				y = s.gy + (dx * Math.sin(r) + dy * Math.cos(r)) * puff;
				a += r + (s.d ? Math.sin(f / 7 + s.s * 6.3) * 0.07 * wake : 0);
				scale = puff;
			}
		} else if (name === 'water-lily') {
			let lift = Math.sin(f / 13 + y / 46 + x / 420) * 3.4;
			x += Math.sin(f / 21 + y / 70) * 13;
			for (const [cx, cy, t0] of ripples) {
				const t = f - t0;
				if (t < 0) continue;
				const d = Math.hypot(s.x - cx, (s.y - cy) * 2.7), k = Math.exp(-(((d - t * 11) / 62) ** 2)) * Math.max(0, 1 - t / 95);
				lift -= k * 26;
				a += k * 0.2 * Math.sign(s.x - cx);
				scale += k * 0.4;
			}
			y += s.g < 0 ? lift : lift * 0.7;
		} else {
			if (s.g < 0) {
				if (s.k === 'line' && s.lo !== '#E7D9BF') y += Math.sin(f / 24 + x / 500) * 3;
			} else {
				// 봉오리에서 하나씩 피어난다
				const t = interpolate(f, [2 + s.d * 46, 24 + s.d * 46], [0.12, 1], {easing: Easing.out(Easing.back(1.6)), ...clamp});
				scale = t;
				x = s.gx + (x - s.gx) * t;
				y = s.gy + (y - s.gy) * t + Math.sin(f / 24 + x / 500) * 3;
				a += (1 - t) * 1.1 + Math.sin(f / 14 + s.g) * 0.05;
			}
		}
		return {x, y, a, scale, alpha};
	};
};

// 꽃잎·물감이 날아와 향수병의 점 하나하나가 된다
const FLY0 = 54, FLY1 = 122;
const particles = (c: CanvasRenderingContext2D, name: PaintingName, dots: Dot[], f: number, real: Stroke[] | null) => {
	const src = real ?? strokesOf(name).filter((s) => s.y > TOP - 60 && s.y < TOP + 1140 && (name === 'water-lily' ? s.k === 'petal' || (s.g < 0 && s.s > 0.7) : s.k === 'petal'));
	const [bx, by, bw] = LOOK[name].at;
	const out = interpolate(f, [120, 134], [1, 0], clamp);
	for (let i = 0; i < dots.length; i++) {
		const d = dots[i], s = src[(i * 7919) % src.length], r1 = noise(i * 1.37, 3.1), r2 = noise(i * 2.11, 8.7);
		const born = FLY0 + r1 * 24 + (name === 'plum-blossom' ? (s.x / 1920) * 6 : 0), t = interpolate(f, [born, born + 44], [0, 1], clamp);
		if (f < born) continue;
		const e = Easing.inOut(Easing.cubic)(t), arc = Math.sin(t * Math.PI);
		const tx = bx + d[0] * bw, ty = by + d[1] * bw;
		let x = s.x + (tx - s.x) * e, y = s.y - TOP + (ty - s.y + TOP) * e;
		if (name === 'sunflower') {
			const w = t * 4 + r2 * 6.28;
			x += Math.cos(w) * arc * 190;
			y += Math.sin(w) * arc * 150 - arc * 60;
		} else if (name === 'water-lily') {
			y -= arc * (150 + r2 * 200);
			x += Math.sin(t * 5 + r2 * 6) * arc * 110;
		} else {
			x += arc * (240 + r2 * 220);
			y += Math.sin(t * 7 + r1 * 9) * arc * 90 - arc * 70;
		}
		const size = 1 - e, dot = bw / 62;
		const L = 13 + size * (name === 'water-lily' ? 34 : 46) + dot * 0.6 * e, wd = dot * 1.25 * e + size * (name === 'water-lily' ? 14 : 27);
		const mix = Math.min(1, e * 1.35), sc = s.c.match(/\d+/g)!.map(Number), rgb = [0, 1, 2].map((k) => Math.round(sc[k] + (d[2 + k] - sc[k]) * mix)).join(',');
		c.globalAlpha = Math.min(1, (f - born) / 5) * out;
		c.fillStyle = `rgb(${rgb})`;
		c.beginPath();
		c.ellipse(x, y, L / 2, Math.max(2, wd / 2), s.a + t * (4 + r2 * 5) * (1 - e * 0.4) + r1 * 3, 0, 7);
		c.fill();
	}
	c.globalAlpha = 1;
	// 향수가 나타난 뒤에도 몇 장은 계속 흩날린다
	const loose = real ? real.slice(0, 40) : src.filter((s) => s.k === 'petal');
	const show = interpolate(f, [100, 124], [0, 1], clamp);
	for (let i = 0; i < 34 && show > 0; i++) {
		const s = loose[(i * 53) % loose.length], v = 1.1 + noise(i, 2) * 1.6, up = name === 'water-lily' ? -1 : 1;
		const x = (((noise(i, 7) * 2300 + f * v * 2.4) % 2300) + 2300) % 2300 - 150, y0 = noise(i, 13) * 1300 + f * v * 1.1 * up, y = (((y0 % 1300) + 1300) % 1300) - 100;
		drawStroke(c, {...s, l: 46, w: 26, al: 1}, {x, y, a: f / (16 + i) + i, scale: 0.7 + noise(i, 4) * 0.7, alpha: show * 0.8});
	}
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.globalAlpha = 1;
};

const Living: React.FC<{name: PaintingName; realArt: boolean}> = ({name, realArt}) => {
	const art = useLoaded(loadArt);
	const real = useMemo(() => (realArt && art ? artStrokes(art.data, name, TOP) : null), [realArt, art, name]);
	const frame = useCurrentFrame();
	const back = useRef<HTMLCanvasElement>(null), front = useRef<HTMLCanvasElement>(null);
	const all = useLoaded(() => fetch(staticFile('atti/bottle-points.json')).then((r) => r.json() as Promise<Record<PaintingName, Dot[]>>));
	const {veil, at, ratio} = LOOK[name];
	const shown = interpolate(frame, [110, 130], [0, 1], clamp);
	useLayoutEffect(() => {
		if (!realArt) paint(back.current!.getContext('2d')!, name, TOP, alive(name, frame));
		if (!all || (realArt && !real)) return;
		const c = front.current!.getContext('2d')!;
		c.setTransform(1, 0, 0, 1, 0, 0);
		c.clearRect(0, 0, 1920, 1080);
		particles(c, name, all[name], frame, real);
	}, [frame, name, all, realArt, real]);
	const src = staticFile(`atti/bottle-${name}.png`), h = Math.round(at[2] * ratio);
	const sweep = interpolate(frame, [128, 168], [-40, 140], clamp);
	return (
		<AbsoluteFill>
			{realArt ? art && <LivingArt name={name} image={art.images[name]} blooms={art.data.blooms} /> : <canvas ref={back} width={1920} height={1080} style={{position: 'absolute', scale: String(interpolate(frame, [0, 200], [1, 1.09], clamp))}} />}
			<AbsoluteFill style={{background: veil, opacity: interpolate(frame, [62, 118], [0, 1], clamp)}} />
			<div style={{position: 'absolute', left: at[0] - 160, top: at[1] + h - 70, width: at[2] + 320, height: 150, opacity: shown, background: 'radial-gradient(closest-side, rgba(20,8,0,.6), rgba(20,8,0,0))'}} />
			<div style={{position: 'absolute', left: at[0], top: at[1], width: at[2], height: h, opacity: shown}}>
				<CanvasImage src={src} width={at[2]} height={h} />
				<div style={{position: 'absolute', inset: 0, mixBlendMode: 'screen', maskImage: `linear-gradient(#000 38%, transparent 46%), url(${src})`, maskSize: '100% 100%', maskComposite: 'intersect', background: `linear-gradient(105deg, transparent ${sweep - 14}%, rgba(255,236,190,.85) ${sweep}%, transparent ${sweep + 14}%)`}} />
			</div>
			<canvas ref={front} width={1920} height={1080} style={{position: 'absolute'}} />
		</AbsoluteFill>
	);
};

// 5. 컬렉션 공개
const Collection: React.FC<{realArt: boolean; dark: boolean}> = ({realArt, dark}) => {
	const art = useLoaded(loadArt);
	const frame = useCurrentFrame();
	const {width, height} = useVideoConfig();
	const images = useLoaded(() =>
		Promise.all(
			['sunflower', 'water-lily', 'plum-blossom'].map(async (n) => {
				const im = new window.Image();
				im.src = staticFile(`atti/bottle-${n}.png`);
				await im.decode();
				return im;
			}),
		),
	);
	const go = interpolate(frame, [0, 160], [0, 1], {easing: Easing.bezier(0.3, 0, 0.3, 1), ...clamp});
	const x = -1.7 + go * 2;
	const at = [0, 1, 2].map((i) => interpolate(frame, [12 + i * 14, 34 + i * 14, 70 + i * 14], [0, 0.5, 0.16], clamp));
	// 그림은 은은하게, 향수병 조명은 왼쪽부터 하나씩 켜진다
	const wall = interpolate(frame, [4, 40], [0.18, 0.4], clamp);
	const spots = dark ? {on: [wall, wall, wall], shade: 1, bottles: [0, 1, 2].map((i) => interpolate(frame, [8 + i * 13, 22 + i * 13], [0.05, 1], clamp))} : undefined;
	return images && (art || !realArt) ? (
		<ThreeCanvas width={width} height={height} flat shadows="soft" gl={{antialias: true}}>
			<CameraMove position={[x, 1.85 - go * 0.1, 8.1 - go * 0.9]} target={[x * 0.18, 1.52, 1.6]} fov={36} />
			<Gallery light={1 + frame / 120} artGlow={dark ? 1.05 : 0.8} spots={spots} art={realArt ? art!.images : undefined} bottles={{images, sweep: interpolate(frame, [22, 104], [-0.2, 2.4], clamp), glow: at, show: [1, 1, 1], turn: x * 0.1}} />
		</ThreeCanvas>
	) : null;
};

// 6. 로고 + 가격 + 버튼
export const Closing: React.FC<AttiFilmProps> = ({listPrice, discount, salePrice}) => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill>
			<Interactive.Div name="밝은 배경" style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, background: '#F7F0E4', opacity: interpolate(frame, [0, 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
			<CanvasImage name="로고" src={staticFile('atti/logo.png')} width={740} height={324} style={{position: 'absolute', left: 590, top: 90, opacity: interpolate(frame, [6, 18], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
			<Interactive.Div name="한 줄 소개" style={{position: 'absolute', left: 0, top: 462, width: 1920, textAlign: 'center', fontFamily: MYEONGJO, fontWeight: 700, fontSize: 58, color: '#6B4A1E', opacity: interpolate(frame, [12, 24], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				명화에서 태어난 향기
			</Interactive.Div>
			<Interactive.Div name="가격" style={{position: 'absolute', left: 0, top: 572, width: 1920, display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: 38, color: '#3A2413', whiteSpace: 'nowrap', opacity: interpolate(frame, [18, 28], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [18, 34], ['0px 30px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<span style={{fontFamily: MYEONGJO, fontWeight: 700, fontSize: 56, color: '#7A6248', textDecoration: 'line-through', textDecorationThickness: 4}}>{listPrice.toLocaleString('ko-KR')}원</span>
				<span style={{fontFamily: BODONI, fontWeight: 700, fontSize: 104, color: '#A8560F'}}>{discount}%</span>
				<span>
					<span style={{fontFamily: BODONI, fontWeight: 700, fontSize: 168}}>{salePrice.toLocaleString('ko-KR')}</span>
					<span style={{fontFamily: MYEONGJO, fontWeight: 800, fontSize: 82, marginLeft: 8}}>원</span>
				</span>
			</Interactive.Div>
			<Interactive.Div name="버튼" style={{position: 'absolute', left: 640, top: 844, width: 640, height: 140, opacity: interpolate(frame, [24, 32], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), scale: interpolate(frame, [24, 36, 48, 60, 72, 84, 96], [0.85, 1.04, 1, 1.04, 1, 1.04, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<div style={{width: '100%', height: '100%', borderRadius: 70, background: '#3A2413', color: '#FFE3A0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 28, fontFamily: MYEONGJO, fontWeight: 800, fontSize: 64, boxShadow: '0 18px 40px rgba(58,36,19,.35)'}}>
					지금 주문하기
					<svg width="54" height="36" viewBox="0 0 54 36" fill="none" stroke="#FFE3A0" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
						<path d="M3 18H50M36 4L50 18L36 32" />
					</svg>
				</div>
			</Interactive.Div>
		</AbsoluteFill>
	);
};

const FadeIn: React.FC<{frames: number; children: React.ReactNode}> = ({frames, children}) => {
	const frame = useCurrentFrame();
	return <AbsoluteFill style={{opacity: interpolate(frame, [0, frames], [0, 1], clamp)}}>{children}</AbsoluteFill>;
};

const Title1: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<>
			<Interactive.Div name="향수 이름" style={{position: 'absolute', left: 130, top: 330, fontFamily: BODONI, fontWeight: 700, fontSize: 70, letterSpacing: '0.06em', color: '#FFE7B8', whiteSpace: 'nowrap', opacity: interpolate(frame, [104, 118], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [104, 124], ['0px 30px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				SUNFLOWER
			</Interactive.Div>
			{/* 위치는 고정. 옮기려면 left, top 값을 바꾼다 */}
			<Interactive.Div name="향수 느낌" style={{position: 'absolute', left: 170, top: 430, width: 350, height: 219}}>
				<ShaderText text="열정" fontFamily={MYEONGJO} fontSize={190} start={106} colors={['#FF7A00', '#FFC52E', '#FF3D2E']} />
			</Interactive.Div>
		</>
	);
};

const Title2: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<>
			<Interactive.Div name="향수 이름" style={{position: 'absolute', left: 130, top: 330, fontFamily: BODONI, fontWeight: 700, fontSize: 70, letterSpacing: '0.06em', color: '#FFE7B8', whiteSpace: 'nowrap', opacity: interpolate(frame, [104, 118], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [104, 124], ['0px 30px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				WATER LILY
			</Interactive.Div>
			{/* 위치는 고정. 옮기려면 left, top 값을 바꾼다 */}
			<Interactive.Div name="향수 느낌" style={{position: 'absolute', left: 170, top: 430, width: 350, height: 219}}>
				<ShaderText text="평온" fontFamily={MYEONGJO} fontSize={190} start={106} colors={['#6A5BFF', '#2FC6D6', '#D7A8FF']} />
			</Interactive.Div>
		</>
	);
};

const Title3: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<>
			<Interactive.Div name="향수 이름" style={{position: 'absolute', left: 130, top: 330, fontFamily: BODONI, fontWeight: 700, fontSize: 70, letterSpacing: '0.06em', color: '#FFE7B8', whiteSpace: 'nowrap', opacity: interpolate(frame, [104, 118], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [104, 124], ['0px 30px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				PLUM BLOSSOM
			</Interactive.Div>
			{/* 위치는 고정. 옮기려면 left, top 값을 바꾼다 */}
			<Interactive.Div name="향수 느낌" style={{position: 'absolute', left: 170, top: 430, width: 540, height: 219}}>
				<ShaderText text="우아함" fontFamily={MYEONGJO} fontSize={190} start={106} colors={['#FF3F86', '#B44CFF', '#FFB3C9']} />
			</Interactive.Div>
		</>
	);
};

const MuseumTitle: React.FC<{dark: boolean}> = ({dark}) => {
	const frame = useCurrentFrame();
	return (
		<Interactive.Div name="첫 제목" style={{position: 'absolute', left: 0, top: 70, width: 1920, textAlign: 'center', fontFamily: MYEONGJO, fontWeight: 800, fontSize: 104, color: dark ? '#FFEBC4' : '#3A2413', textShadow: dark ? '0 0 30px rgba(0,0,0,.8)' : '0 0 34px rgba(255,246,228,.95)', opacity: interpolate(frame, dark ? [0, 10, 34, 46] : [0, 10, 46, 62], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
			향기의 미술관
		</Interactive.Div>
	);
};

export const AttiFilm: React.FC<AttiFilmProps> = (props) => {
	const expected = Math.round((props.listPrice * (1 - props.discount / 100)) / 10) * 10;
	if (expected !== props.salePrice) {
		console.warn(`판매가 확인: ${props.discount}% 할인이면 ${expected}원입니다`);
	}
	return (
		<AbsoluteFill style={{backgroundColor: '#E9DCC6'}}>
			<Sequence name="1 향기의 미술관" durationInFrames={132}>
				<Museum realArt={props.realArt} dark={props.darkGallery === true} />
				<MuseumTitle dark={props.darkGallery === true} />
			</Sequence>
			<Sequence name="2 해바라기" from={120} durationInFrames={194}>
				<FadeIn frames={10}>
					<Living name="sunflower" realArt={props.realArt} />
					<Title1 />
				</FadeIn>
			</Sequence>
			<Sequence name="3 수련" from={300} durationInFrames={194}>
				<FadeIn frames={14}>
					<Living name="water-lily" realArt={props.realArt} />
					<Title2 />
				</FadeIn>
			</Sequence>
			<Sequence name="4 매화" from={480} durationInFrames={192}>
				<FadeIn frames={14}>
					<Living name="plum-blossom" realArt={props.realArt} />
					<Title3 />
				</FadeIn>
			</Sequence>
			<Sequence name="5 컬렉션 공개" from={658} durationInFrames={166}>
				<FadeIn frames={14}>
					<Collection realArt={props.realArt} dark={props.darkGallery === true} />
				</FadeIn>
			</Sequence>
			{props.closing !== false && (
				<Sequence name="6 로고·가격·버튼" from={804} durationInFrames={96}>
					<Closing {...props} />
				</Sequence>
			)}
			{props.captions !== false && (<Sequence name="자막 1" from={16} durationInFrames={96}>
				<Caption until={96}>예술을 향기로 만날 수 있다면?</Caption>
			</Sequence>)}
			<Sequence name="내레이션 1" from={16} durationInFrames={130}>
				{props.voice !== false && <Audio src={staticFile(`atti/${props.voiceFile ?? 'narration'}-1.wav`)} volume={props.voiceFile ? 1.7 : 1} />}
			</Sequence>
			{props.captions !== false && (<Sequence name="자막 2" from={134} durationInFrames={96}>
				<Caption until={96}>태양의 따스한 열정을 담고,</Caption>
			</Sequence>)}
			<Sequence name="내레이션 2" from={134} durationInFrames={130}>
				{props.voice !== false && <Audio src={staticFile(`atti/${props.voiceFile ?? 'narration'}-2.wav`)} volume={props.voiceFile ? 1.7 : 1} />}
			</Sequence>
			{props.captions !== false && (<Sequence name="자막 3" from={314} durationInFrames={112}>
				<Caption until={112}>고요한 순간의 아름다움을 간직하며,</Caption>
			</Sequence>)}
			<Sequence name="내레이션 3" from={314} durationInFrames={130}>
				{props.voice !== false && <Audio src={staticFile(`atti/${props.voiceFile ?? 'narration'}-3.wav`)} volume={props.voiceFile ? 1.7 : 1} />}
			</Sequence>
			{props.captions !== false && (<Sequence name="자막 4" from={494} durationInFrames={96}>
				<Caption until={96}>은은한 아름다움의 여운을 남기다.</Caption>
			</Sequence>)}
			<Sequence name="내레이션 4" from={494} durationInFrames={130}>
				{props.voice !== false && <Audio src={staticFile(`atti/${props.voiceFile ?? 'narration'}-4.wav`)} volume={props.voiceFile ? 1.7 : 1} />}
			</Sequence>
			{props.captions !== false && (<Sequence name="자막 5" from={684} durationInFrames={114}>
				<Caption until={114}>세 개의 명화, 세 가지 향기.</Caption>
			</Sequence>)}
			<Sequence name="내레이션 5" from={684} durationInFrames={130}>
				{props.voice !== false && <Audio src={staticFile(`atti/${props.voiceFile ?? 'narration'}-5.wav`)} volume={props.voiceFile ? 1.7 : 1} />}
			</Sequence>
		</AbsoluteFill>
	);
};
