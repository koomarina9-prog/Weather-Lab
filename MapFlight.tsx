import {useThree} from '@react-three/fiber';
import {loadFont} from '@remotion/google-fonts/NotoSansKR';
import {ThreeCanvas} from '@remotion/three';
import React, {useMemo} from 'react';
import {AbsoluteFill, Easing, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {Buildings, Ground, RIBBON_STEPS, RouteRibbon} from './MapCity';
import {SIGN_FRAMES, SIGN_OVERLAP, SignIntro} from './SignIntro';
import {SportsCar} from './SportsCar';
import routeData from './map-route.json';

const {fontFamily} = loadFont('normal', {
	weights: ['700', '900'],
	ignoreTooManyRequestsWarning: true,
});

const INK = '#12233B';
const BLUE = '#2A5BF0';
const SUN = '#FFC928';
const RED = '#D93A1E';
const SKY = '#CFE4F2';

// 표지판 도입부 약 2초 + 비행 18초(540프레임)
const FLIGHT_AT = SIGN_FRAMES - SIGN_OVERLAP;
export const MAP_FLIGHT_FRAMES = FLIGHT_AT + 540;
const DIVE = [50, 128] as const; // 도시 전경에서 차로 내려간다
const FLY = [138, 412] as const; // 경로 비행
const RISE = [432, 492] as const; // 다시 전경으로
const ROLLS = [
	{from: 222, to: 256, turns: 1},
	{from: 330, to: 364, turns: -1},
] as const;
const SUMMARY_AT = 462;
const ALTITUDE = 112;
const CAR_SCALE = 14;
export const FOV = 42;

export type MapFlightProps = {
	readonly signPhoto: string;
	readonly ground: string;
	readonly buildings: string;
	readonly start: string;
	readonly end: string;
	readonly stops: readonly {readonly name: string; readonly meters: number}[];
	readonly distanceKm: number;
	readonly walkMinutes: number;
	readonly credit: string;
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const cubic = {...clamp, easing: Easing.inOut(Easing.cubic)};

// [지도 원본 x, y, 출발점부터의 거리(m)]
const ROUTE = routeData.route as [number, number, number][];
const LENGTHS = ROUTE.reduce<number[]>((acc, [x, y], i) => {
	acc.push(i === 0 ? 0 : acc[i - 1] + Math.hypot(x - ROUTE[i - 1][0], y - ROUTE[i - 1][1]));
	return acc;
}, []);
const TOTAL = LENGTHS[LENGTHS.length - 1];

export const pointAt = (progress: number) => {
	const target = Math.min(1, Math.max(0, progress)) * TOTAL;
	let i = 1;
	while (i < LENGTHS.length - 1 && LENGTHS[i] < target) i++;
	const t = (target - LENGTHS[i - 1]) / (LENGTHS[i] - LENGTHS[i - 1] || 1);
	const [a, b] = [ROUTE[i - 1], ROUTE[i]];
	return {x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t};
};
export const RIBBON_POINTS = Array.from({length: RIBBON_STEPS + 1}, (_, i) => pointAt(i / RIBBON_STEPS));

export const progressAtMeters = (meters: number) => {
	const i = ROUTE.findIndex((p) => p[2] >= meters);
	const t = (meters - ROUTE[i - 1][2]) / (ROUTE[i][2] - ROUTE[i - 1][2] || 1);
	return (LENGTHS[i - 1] + (LENGTHS[i] - LENGTHS[i - 1]) * t) / TOTAL;
};

// 앞뒤 구간의 평균. 양 끝에서는 구간을 줄여 출발·도착점을 정확히 지난다
export const smoothPoint = (progress: number, window: number) => {
	const half = Math.min(window / 2, progress, 1 - progress);
	const n = 20;
	let x = 0;
	let y = 0;
	for (let i = 0; i <= n; i++) {
		const p = pointAt(progress + (i / n - 0.5) * 2 * half);
		x += p.x / (n + 1);
		y += p.y / (n + 1);
	}
	return {x, y};
};

const flyProgress = (frame: number) => interpolate(frame, [...FLY], [0, 1], {...clamp, easing: Easing.inOut(Easing.sin)});

// 진행 방향(라디안). span이 넓을수록 완만하다
const headingAt = (progress: number, span: number) => {
	const p = Math.min(1 - span, Math.max(span, progress));
	const a = smoothPoint(p - span, 0.05);
	const b = smoothPoint(p + span, 0.05);
	return {forward: Math.atan2(b.y - a.y, b.x - a.x), back: Math.atan2(a.y - b.y, a.x - b.x)};
};

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

const carAt = (frame: number) => {
	const progress = flyProgress(frame);
	const {x, y} = smoothPoint(progress, 0.04);
	const altitudeAt = (f: number) =>
		ALTITUDE * interpolate(f, [120, 176], [0, 1], cubic) * interpolate(f, [384, 430], [1, 0], cubic) +
		Math.sin(f / 11) * 4 * interpolate(f, [150, 180, 380, 400], [0, 1, 1, 0], clamp);
	const altitude = altitudeAt(frame);
	const heading = headingAt(progress, 0.022).forward;
	const turn = wrap(headingAt(flyProgress(frame + 6), 0.022).forward - headingAt(flyProgress(frame - 6), 0.022).forward);
	const speed = Math.max(4, (flyProgress(frame + 1) - flyProgress(frame - 1)) * 0.5 * TOTAL);
	const climb = altitudeAt(frame + 1) - altitudeAt(frame - 1);
	const rolls = ROLLS.reduce((sum, r) => sum + r.turns * Math.PI * 2 * interpolate(frame, [r.from, r.to], [0, 1], cubic), 0);
	return {
		position: new THREE.Vector3(x, altitude, y),
		rotation: new THREE.Euler(
			Math.max(-0.75, Math.min(0.75, turn * 1.1)) + rolls,
			-heading,
			Math.max(-0.4, Math.min(0.4, Math.atan2(climb, speed * 2) * 0.55)),
			'YZX',
		),
	};
};

const OVERVIEW = new THREE.Vector3(1960, 0, 1120);

const cameraAt = (frame: number) => {
	const near = interpolate(frame, [...DIVE], [0, 1], cubic) * interpolate(frame, [...RISE], [1, 0], cubic);
	const car = carAt(frame).position;
	// 차 뒤에서 시작해 비행하는 동안 한 바퀴 돈다
	const orbit = interpolate(frame, [128, 440], [0.55, 0.55 + Math.PI * 2], {...clamp, easing: Easing.inOut(Easing.sin)});
	const nearAngle = headingAt(flyProgress(frame), 0.12).back + orbit;
	const farAngle =
		frame < 300
			? interpolate(frame, [0, 128], [2.25, 1.35], clamp)
			: Math.PI * 2 + interpolate(frame, [432, 540], [1.35, 1.85], clamp);
	const mix = (a: number, b: number) => a + (b - a) * near;
	const angle = mix(farAngle, nearAngle);
	const radius = Math.exp(mix(Math.log(2500), Math.log(280)));
	// 이륙·착륙 때는 건물 사이가 보이도록 더 위에서 내려다본다
	const steep = interpolate(frame, [150, 200, 375, 415], [1, 0, 0, 0.5], cubic);
	const elevation = mix(0.62, 0.58 + steep * 0.42);
	// 거리에 비례해 중심을 옮겨, 멀어지는 동안에도 차가 화면 안에 남는다
	const target = car.clone().lerp(OVERVIEW, Math.max(0, (radius - 280) / (2500 - 280)));
	const camera = new THREE.PerspectiveCamera(FOV, 1920 / 1080, 5, 14000);
	camera.position.set(
		target.x + Math.cos(elevation) * Math.cos(angle) * radius,
		target.y + Math.sin(elevation) * radius,
		target.z + Math.cos(elevation) * Math.sin(angle) * radius,
	);
	camera.lookAt(target.x, target.y - 26 * near * (1 - steep), target.z);
	camera.updateMatrixWorld();
	return {camera, radius, target};
};

export type View = ReturnType<typeof cameraAt>;

export const CameraRig: React.FC<{readonly view: View}> = ({view}) => {
	const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
	camera.position.copy(view.camera.position);
	camera.quaternion.copy(view.camera.quaternion);
	camera.fov = FOV;
	camera.near = 5;
	camera.far = 14000;
	camera.updateProjectionMatrix();
	camera.updateMatrixWorld();
	return null;
};

const Sunlight: React.FC<{readonly view: View}> = ({view}) => {
	const target = useMemo(() => new THREE.Object3D(), []);
	const half = Math.min(2600, Math.max(560, view.radius * 1.5));
	target.position.set(view.target.x, 0, view.target.z);
	target.updateMatrixWorld();
	return (
		<>
			<primitive object={target} />
			<directionalLight
				key={half > 700 ? 'far' : 'near'}
				target={target}
				position={[view.target.x + 900, 1700, view.target.z + 1100]}
				intensity={2.3}
				color="#FFF3DF"
				castShadow
				shadow-mapSize={[4096, 4096]}
				shadow-bias={-0.0006}
				shadow-normalBias={half / 900}
				shadow-camera-left={-half}
				shadow-camera-right={half}
				shadow-camera-top={half}
				shadow-camera-bottom={-half}
				shadow-camera-near={10}
				shadow-camera-far={5200}
			/>
		</>
	);
};

// 후미등이 남기는 빛줄기. 회전할 때 나선으로 꼬인다
const Trails: React.FC<{readonly frame: number}> = ({frame}) => {
	const strength = interpolate(frame, [150, 175, 385, 410], [0, 1, 1, 0], clamp);
	const geometries = useMemo(() => {
		if (strength <= 0) return [];
		return [-1, 1].map((side) => {
			const p: number[] = [];
			const c: number[] = [];
			const index: number[] = [];
			const n = 44;
			for (let i = 0; i <= n; i++) {
				const car = carAt(frame - i * 0.5);
				const at = (z: number) =>
					new THREE.Vector3(-2.2, 0.72, z).multiplyScalar(CAR_SCALE).applyEuler(car.rotation).add(car.position);
				const a = at(side * 0.66);
				const b = at(side * 0.42);
				p.push(a.x, a.y, a.z, b.x, b.y, b.z);
				const alpha = 0.8 * strength * (1 - i / n) ** 1.4;
				c.push(1, 0.16, 0.1, alpha, 1, 0.16, 0.1, alpha);
				if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
			}
			const g = new THREE.BufferGeometry();
			g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
			g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
			g.setIndex(index);
			return g;
		});
	}, [frame, strength]);
	return (
		<>
			{geometries.map((g, i) => (
				<mesh key={i} geometry={g} renderOrder={8} frustumCulled={false}>
					<meshBasicMaterial vertexColors transparent depthWrite={false} side={THREE.DoubleSide} />
				</mesh>
			))}
		</>
	);
};

export const project = (view: View, x: number, height: number, z: number) => {
	const v = new THREE.Vector3(x, height, z);
	const distance = v.distanceTo(view.camera.position);
	v.project(view.camera);
	return {left: (v.x * 0.5 + 0.5) * 1920, top: (-v.y * 0.5 + 0.5) * 1080, visible: v.z < 1, distance};
};

export const Pin: React.FC<{
	readonly view: View;
	readonly at: {x: number; y: number};
	readonly height?: number;
	readonly from: number;
	readonly title: string;
	readonly sub: string;
	readonly color: string;
	readonly big?: boolean;
	readonly bubbleUntil?: number;
	/** 이 구간에는 핀을 숨긴다 */
	readonly hidden?: readonly [number, number];
}> = ({view, at, height = 0, from, title, sub, color, big = false, bubbleUntil, hidden}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const spot = project(view, at.x, height, at.y);
	if (frame < from || !spot.visible) return null;
	const drop = spring({frame: frame - from, fps, config: {damping: 13, stiffness: 160}});
	const bubbleIn = spring({frame: frame - from - 7, fps, config: {damping: 15, stiffness: 170}});
	const bubbleOut = bubbleUntil ? interpolate(frame, [bubbleUntil, bubbleUntil + 10], [1, 0], clamp) : 1;
	const size = big ? 84 : 64;
	const shown = hidden
		? interpolate(frame, [hidden[0], hidden[0] + 8, hidden[1], hidden[1] + 10], [1, 0, 0, 1], clamp)
		: 1;
	return (
		<div style={{position: 'absolute', left: spot.left, top: spot.top, opacity: shown}}>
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
				<path d="M40 98C22 72 5 58 5 38A35 35 0 0 1 75 38C75 58 58 72 40 98Z" fill={color} stroke="#fff" strokeWidth={5} />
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
				<div style={{fontSize: 28, fontWeight: 700, color: big ? color : '#51617A'}}>{sub}</div>
				<div style={{fontSize: 46, fontWeight: 900, letterSpacing: -2, lineHeight: 1.15}}>{title}</div>
			</div>
		</div>
	);
};

export const Panel: React.FC<{
	readonly from: number;
	readonly until?: number;
	readonly children: React.ReactNode;
}> = ({from, until, children}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	if (frame < from || (until !== undefined && frame > until + 10)) return null;
	const p = spring({frame: frame - from, fps, config: {damping: 200}, durationInFrames: 18});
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

export const STATIONS: readonly [string, number, number][] = [
	['고속터미널역', 1620.9, 997.3],
	['사평역', 2267.3, 1056.5],
	['신논현역', 2874, 1036.3],
	['신반포역', 1082.9, 1111.8],
	['교대역', 2219.2, 1887.5],
	['반포역', 2045.5, 747.1],
	['잠원역', 2014.9, 382.1],
	['논현역', 2673, 511.3],
	['역삼역', 3647.7, 1333.4],
	['한강', 820, 300],
];

const Flight: React.FC<MapFlightProps> = ({
	ground,
	buildings,
	start,
	end,
	stops,
	distanceKm,
	walkMinutes,
	credit,
}) => {
	const frame = useCurrentFrame();
	const {width, height} = useVideoConfig();
	const progress = flyProgress(frame);
	const car = carAt(frame);
	const view = cameraAt(frame);
	const thrust = interpolate(frame, [116, 140, 395, 425], [0, 1, 1, 0], clamp);
	const frameAt = (p: number) => {
		let f: number = FLY[0];
		while (f < FLY[1] && flyProgress(f) < p) f++;
		return f;
	};
	const labelRange = view.radius * 1.5 + 900;

	return (
		<AbsoluteFill
			style={{
				background: `linear-gradient(#7FB9E4 0%, ${SKY} 42%)`,
				color: INK,
				fontFamily,
				whiteSpace: 'nowrap',
				overflow: 'hidden',
			}}
		>
			<ThreeCanvas width={width} height={height} flat shadows gl={{antialias: true, alpha: true, stencil: true}}>
				<CameraRig view={view} />
				<fog attach="fog" args={[SKY, view.radius + 700, view.radius * 1.5 + 3000]} />
				<hemisphereLight args={['#EAF4FF', '#C9C2B4', 1.75]} />
				<Sunlight view={view} />
				<Ground file={ground} />
				<Buildings
					file={buildings}
					sight={{
						camera: view.camera.position,
						car: car.position,
						radius: interpolate(view.radius, [280, 700], [46, 0], clamp),
					}}
				/>
				<RouteRibbon
					points={RIBBON_POINTS}
					progress={progress}
					width={Math.min(46, Math.max(13, view.radius / 60))}
					color={BLUE}
				/>
				<group position={car.position} rotation={car.rotation} scale={CAR_SCALE}>
					<SportsCar spin={progress * 260} thrust={thrust} flicker={0.88 + 0.12 * Math.sin(frame * 2.1)} />
				</group>
				<Trails frame={frame} />
			</ThreeCanvas>

			{STATIONS.map(([name, x, z]) => {
				const spot = project(view, x, 70, z);
				if (!spot.visible || spot.distance > labelRange) return null;
				return (
					<div
						key={name}
						style={{
							position: 'absolute',
							left: spot.left,
							top: spot.top,
							translate: '-50% -100%',
							padding: '3px 14px 5px',
							borderRadius: 999,
							background: 'rgba(255,255,255,0.86)',
							fontSize: 25,
							fontWeight: 700,
							opacity: interpolate(spot.distance, [labelRange * 0.8, labelRange], [1, 0], clamp),
						}}
					>
						{name}
					</div>
				);
			})}

			<Pin view={view} at={pointAt(0)} height={34} from={84} title={start} sub="출발" color={INK} big bubbleUntil={122} hidden={[122, 176]} />
			{stops.map((stop) => {
				const p = progressAtMeters(stop.meters);
				return (
					<Pin
						key={stop.name}
						view={view}
						at={pointAt(p)}
						from={frameAt(p)}
						title={stop.name}
						sub={`${(stop.meters / 1000).toFixed(1)}km 지점`}
						color={BLUE}
						bubbleUntil={RISE[0]}
					/>
				);
			})}
			<Pin view={view} at={pointAt(1)} height={34} from={FLY[1] + 6} title={end} sub="도착" color={RED} big />

			<Panel from={SIGN_OVERLAP} until={DIVE[0] + 24}>
				<div style={{fontSize: 92, fontWeight: 900, letterSpacing: -4, lineHeight: 1.15}}>
					{start} → {end}
				</div>
			</Panel>
			<Panel from={FLY[0] - 4} until={RISE[0]}>
				<div style={{fontSize: 30, fontWeight: 700, color: '#B9C6DA'}}>이동한 거리</div>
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

export const MapFlight: React.FC<MapFlightProps> = (props) => (
	<AbsoluteFill style={{fontFamily}}>
		<Sequence name="비행" from={FLIGHT_AT}>
			<Flight {...props} />
		</Sequence>
		<Sequence name="표지판" durationInFrames={SIGN_FRAMES}>
			<SignIntro photo={props.signPhoto} start={props.start} end={props.end} />
		</Sequence>
	</AbsoluteFill>
);

export const mapFlightDefaults: MapFlightProps = {
	signPhoto: 'signpost.jpg',
	ground: 'map-ground.jpg',
	buildings: 'map-buildings.json',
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
