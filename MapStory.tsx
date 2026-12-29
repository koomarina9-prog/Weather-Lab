import {loadFont} from '@remotion/google-fonts/NotoSansKR';
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	Img,
	interpolate,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';
import routeData from './map-route.json';

const {fontFamily} = loadFont('normal', {
	weights: ['700', '900'],
	ignoreTooManyRequestsWarning: true,
});

const INK = '#12233B';
const BLUE = '#2A5BF0';
const SUN = '#FFC928';

// 18초 = 540프레임
const ZOOM_IN = [90, 170] as const;
const DRAW = [180, 390] as const;
const ZOOM_OUT = [408, 462] as const;
const SUMMARY_AT = 446;
export const MAP_STORY_FRAMES = 540;
const ZOOM = 1.9;

type Stop = {readonly name: string; readonly meters: number};

export type MapStoryProps = {
	readonly map: string;
	readonly start: string;
	readonly end: string;
	readonly stops: readonly Stop[];
	readonly distanceKm: number;
	readonly walkMinutes: number;
	readonly credit: string;
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// [지도 원본 x, y, 출발점부터의 거리(m)]
const ROUTE = routeData.route as [number, number, number][];
const {width: MAP_W, height: MAP_H} = routeData.mapSize;

// 지도 위 픽셀 길이 기준으로 진행률을 계산해 선과 마커가 항상 같은 위치에 있게 한다
const LENGTHS = ROUTE.reduce<number[]>((acc, [x, y], i) => {
	acc.push(i === 0 ? 0 : acc[i - 1] + Math.hypot(x - ROUTE[i - 1][0], y - ROUTE[i - 1][1]));
	return acc;
}, []);
const TOTAL = LENGTHS[LENGTHS.length - 1];
const PATH = ROUTE.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');

const pointAt = (progress: number) => {
	const target = Math.min(1, Math.max(0, progress)) * TOTAL;
	let i = 1;
	while (i < LENGTHS.length - 1 && LENGTHS[i] < target) i++;
	const t = (target - LENGTHS[i - 1]) / (LENGTHS[i] - LENGTHS[i - 1] || 1);
	const [a, b] = [ROUTE[i - 1], ROUTE[i]];
	return {x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t};
};

const progressAtMeters = (meters: number) => {
	const i = ROUTE.findIndex((p) => p[2] >= meters);
	if (i < 0) return 1;
	if (i === 0) return 0;
	const t = (meters - ROUTE[i - 1][2]) / (ROUTE[i][2] - ROUTE[i - 1][2] || 1);
	return (LENGTHS[i - 1] + (LENGTHS[i] - LENGTHS[i - 1]) * t) / TOTAL;
};

// 카메라는 앞뒤 구간의 평균 위치를 따라가 꺾이는 곳에서도 부드럽게 움직인다
const smoothPointAt = (progress: number) => {
	const n = 24;
	let x = 0;
	let y = 0;
	for (let i = 0; i <= n; i++) {
		const p = pointAt(progress + (i / n - 0.5) * 0.14);
		x += p.x / (n + 1);
		y += p.y / (n + 1);
	}

	return {x, y};
};

const drawProgress = (frame: number) =>
	interpolate(frame, [...DRAW], [0, 1], {...clamp, easing: Easing.inOut(Easing.sin)});

const useCamera = () => {
	const frame = useCurrentFrame();
	const ease = {...clamp, easing: Easing.inOut(Easing.cubic)};
	const near = interpolate(frame, [...ZOOM_IN], [0, 1], ease) * interpolate(frame, [...ZOOM_OUT], [1, 0], ease);
	const intro = interpolate(frame, [0, 80], [1.08, 1], {...clamp, easing: Easing.out(Easing.cubic)});
	const zoom = interpolate(near, [0, 1], [intro, ZOOM]);
	const target = smoothPointAt(drawProgress(frame));
	// 지도 가장자리 밖이 보이지 않도록 제한
	const halfW = MAP_W / 2 / zoom;
	const halfH = MAP_H / 2 / zoom;
	const cx = Math.min(MAP_W - halfW, Math.max(halfW, interpolate(near, [0, 1], [MAP_W / 2, target.x])));
	const cy = Math.min(MAP_H - halfH, Math.max(halfH, interpolate(near, [0, 1], [MAP_H / 2, target.y])));
	const {width, height} = useVideoConfig();
	const scale = (zoom * width) / MAP_W;
	return {
		scale,
		x: width / 2 - cx * scale,
		y: height / 2 - cy * scale,
	};
};

type Camera = ReturnType<typeof useCamera>;

const Pin: React.FC<{
	readonly camera: Camera;
	readonly at: {x: number; y: number};
	readonly from: number;
	readonly title: string;
	readonly sub: string;
	readonly color: string;
	readonly big?: boolean;
	readonly bubbleUntil?: number;
}> = ({camera, at, from, title, sub, color, big = false, bubbleUntil}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	if (frame < from) return null;
	const drop = spring({frame: frame - from, fps, config: {damping: 13, stiffness: 160}});
	const bubbleIn = spring({frame: frame - from - 7, fps, config: {damping: 15, stiffness: 170}});
	const bubbleOut = bubbleUntil ? interpolate(frame, [bubbleUntil, bubbleUntil + 10], [1, 0], clamp) : 1;
	const size = big ? 84 : 64;
	return (
		<div style={{position: 'absolute', left: camera.x + at.x * camera.scale, top: camera.y + at.y * camera.scale}}>
			<svg
				width={size}
				height={size * 1.25}
				viewBox="0 0 80 100"
				style={{
					position: 'absolute',
					left: -size / 2,
					top: -size * 1.25,
					translate: `0 ${(1 - drop) * -90}px`,
					opacity: interpolate(frame - from, [0, 4], [0, 1], clamp),
				}}
			>
				<path
					d="M40 98C22 72 5 58 5 38A35 35 0 0 1 75 38C75 58 58 72 40 98Z"
					fill={color}
					stroke="#fff"
					strokeWidth={5}
				/>
				<circle cx={40} cy={38} r={14} fill="#fff" />
			</svg>
			<div
				style={{
					position: 'absolute',
					bottom: size * 1.25 + 24,
					left: 0,
					translate: '-50% 0',
					transformOrigin: '50% 100%',
					scale: String(interpolate(bubbleIn, [0, 1], [0.6, 1])),
					opacity: interpolate(bubbleIn, [0, 0.4], [0, 1], clamp) * bubbleOut,
					background: '#fff',
					borderRadius: 18,
					padding: '14px 28px 18px',
					textAlign: 'center',
					boxShadow: '0 6px 20px rgba(18,35,59,0.28)',
				}}
			>
				<div style={{fontSize: 28, fontWeight: 700, color: big ? color : '#51617A', fontVariantNumeric: 'tabular-nums'}}>{sub}</div>
				<div style={{fontSize: 46, fontWeight: 900, letterSpacing: -2, lineHeight: 1.15}}>{title}</div>
				<div
					style={{
						position: 'absolute',
						left: '50%',
						bottom: -15,
						marginLeft: -16,
						borderLeft: '16px solid transparent',
						borderRight: '16px solid transparent',
						borderTop: '16px solid #fff',
					}}
				/>
			</div>
		</div>
	);
};

const Panel: React.FC<{
	readonly from: number;
	readonly until?: number;
	readonly instant?: boolean;
	readonly children: React.ReactNode;
}> = ({from, until, instant = false, children}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	if (frame < from || (until !== undefined && frame > until + 10)) return null;
	const p = instant ? 1 : spring({frame: frame - from, fps, config: {damping: 200}, durationInFrames: 18});
	const out = until === undefined ? 1 : interpolate(frame, [until, until + 10], [1, 0], clamp);
	return (
		<div
			style={{
				position: 'absolute',
				left: 80,
				bottom: 80,
				background: INK,
				color: '#fff',
				borderRadius: 28,
				padding: '34px 52px 40px',
				opacity: p * out,
				translate: `0 ${(1 - p) * 40}px`,
			}}
		>
			{children}
		</div>
	);
};

export const MapStory: React.FC<MapStoryProps> = ({
	map,
	start,
	end,
	stops,
	distanceKm,
	walkMinutes,
	credit,
}) => {
	const frame = useCurrentFrame();
	const camera = useCamera();
	const progress = drawProgress(frame);
	const marker = pointAt(progress);
	const px = 1 / camera.scale; // 확대해도 선 굵기가 화면에서 일정하도록
	const markerOpacity =
		interpolate(frame, [DRAW[0] - 8, DRAW[0]], [0, 1], clamp) * interpolate(frame, [DRAW[1], DRAW[1] + 8], [1, 0], clamp);
	// 마커가 지나는 순간을 찾아 핀을 띄운다
	const frameAt = (p: number) => {
		let f: number = DRAW[0];
		while (f < DRAW[1] && drawProgress(f) < p) f++;
		return f;
	};

	return (
		<AbsoluteFill style={{background: '#F1F1EB', color: INK, fontFamily, whiteSpace: 'nowrap', overflow: 'hidden'}}>
			<div
				style={{
					position: 'absolute',
					width: MAP_W,
					height: MAP_H,
					transformOrigin: '0 0',
					transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`,
				}}
			>
				<Img src={staticFile(map)} style={{position: 'absolute', width: MAP_W, height: MAP_H}} />
				<svg width={MAP_W} height={MAP_H} style={{position: 'absolute', left: 0, top: 0}}>
					{progress > 0
						? [
								{color: '#fff', width: 22},
								{color: BLUE, width: 13},
							].map((line) => (
								<path
									key={line.color}
									d={PATH}
									fill="none"
									stroke={line.color}
									strokeWidth={line.width * px}
									strokeLinecap="round"
									strokeLinejoin="round"
									strokeDasharray={`${progress * TOTAL} ${TOTAL * 2}`}
								/>
							))
						: null}
					<circle
						cx={marker.x}
						cy={marker.y}
						r={19 * px}
						fill={SUN}
						stroke={INK}
						strokeWidth={7 * px}
						opacity={markerOpacity}
					/>
				</svg>
			</div>

			<Pin camera={camera} at={pointAt(0)} from={100} title={start} sub="출발" color={INK} big />
			{stops.map((stop) => {
				const p = progressAtMeters(stop.meters);
				return (
					<Pin
						key={stop.name}
						camera={camera}
						at={pointAt(p)}
						from={frameAt(p)}
						title={stop.name}
						sub={`${(stop.meters / 1000).toFixed(1)}km 지점`}
						color={BLUE}
						bubbleUntil={ZOOM_OUT[0]}
					/>
				);
			})}
			<Pin camera={camera} at={pointAt(1)} from={DRAW[1] - 2} title={end} sub="도착" color="#D93A1E" big />

			<Panel from={0} until={ZOOM_IN[0]} instant>
				<div style={{fontSize: 92, fontWeight: 900, letterSpacing: -4, lineHeight: 1.15}}>
					{start} → {end}
				</div>
			</Panel>
			<Panel from={DRAW[0] - 6} until={ZOOM_OUT[0]}>
				<div style={{fontSize: 30, fontWeight: 700, color: '#B9C6DA'}}>걸어온 거리</div>
				<div style={{fontSize: 76, fontWeight: 900, lineHeight: 1.1, letterSpacing: -2, fontVariantNumeric: 'tabular-nums'}}>
					{(progress * distanceKm).toFixed(1)}km
				</div>
			</Panel>
			<Panel from={SUMMARY_AT}>
				<div style={{fontSize: 38, fontWeight: 700, color: '#B9C6DA'}}>
					{start} → {end}
				</div>
				<div style={{fontSize: 92, fontWeight: 900, letterSpacing: -4, lineHeight: 1.2}}>
					총 <span style={{color: SUN}}>{distanceKm}km</span> · 도보 <span style={{color: SUN}}>{walkMinutes}분</span>
				</div>
			</Panel>

			<div
				style={{
					position: 'absolute',
					right: 0,
					bottom: 0,
					padding: '8px 18px 10px',
					fontSize: 22,
					fontWeight: 700,
					background: 'rgba(255,255,255,0.88)',
					borderTopLeftRadius: 12,
				}}
			>
				{credit}
			</div>
		</AbsoluteFill>
	);
};

export const mapStoryDefaults: MapStoryProps = {
	map: 'map.png',
	start: '강남역',
	end: '한강공원',
	stops: [
		{name: '길마중길', meters: 840},
		{name: '반포대로', meters: 2760},
	],
	distanceKm: 4.2,
	walkMinutes: 52,
	credit: '© OpenStreetMap contributors',
};
