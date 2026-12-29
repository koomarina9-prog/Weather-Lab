import {loadFont} from '@remotion/google-fonts/NotoSansKR';
import {ThreeCanvas} from '@remotion/three';
import React, {useMemo} from 'react';
import {AbsoluteFill, Easing, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {Ground, RouteRibbon} from './MapCity';
import {CameraRig, FOV, Panel, Pin, RIBBON_POINTS, STATIONS, pointAt, progressAtMeters, project, smoothPoint, type View} from './MapFlight';
import type {MapStoryProps} from './MapStory';
import {RealBuildings} from './RealCity';

const {fontFamily} = loadFont('normal', {weights: ['700', '900'], ignoreTooManyRequestsWarning: true});

const INK = '#12233B';
const BLUE = '#2A5BF0';
const SUN = '#FFC928';
const RED = '#D93A1E';
const HAZE = '#DCE8F0';

// MapStory와 같은 18초 = 540프레임 흐름
const DIVE = [74, 172] as const;
const DRAW = [180, 390] as const;
const RISE = [410, 474] as const;
const SUMMARY_AT = 456;
const NEAR = 660;
const FAR = 2700;

export type MapStory3DProps = Omit<MapStoryProps, 'map'> & {readonly ground: string; readonly buildings: string};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const cubic = {...clamp, easing: Easing.inOut(Easing.cubic)};
const sine = {...clamp, easing: Easing.inOut(Easing.sin)};

const drawProgress = (frame: number) => interpolate(frame, [...DRAW], [0, 1], sine);

const cameraAt = (frame: number): View => {
	const near = interpolate(frame, [...DIVE], [0, 1], cubic) * interpolate(frame, [...RISE], [1, 0], cubic);
	const radius = Math.exp(Math.log(FAR) + (Math.log(NEAR) - Math.log(FAR)) * near);
	// 걸어온 길과 말풍선이 오래 보이도록 마커보다 조금 뒤를 바라본다
	const progress = drawProgress(frame);
	const spot = smoothPoint(progress - 0.055 * interpolate(progress, [0, 0.15, 0.85, 1], [0, 1, 1, 0], clamp), 0.14);
	// 첫 장면은 지평선이 보이게 낮게, 마지막은 경로 전체가 보이게 높게
	const wide = interpolate(frame, [0, 80, 300], [0.25, 0.32, 0.8], sine);
	const elevation = wide + (0.74 - wide) * near;
	const wideAngle = frame < 300 ? interpolate(frame, [0, 172], [1.62, 1.2], clamp) : interpolate(frame, [410, 540], [1.45, 1.62], clamp);
	const nearAngle = interpolate(frame, [74, 180, 410], [0.95, 0.8, 1.35], sine);
	const angle = wideAngle + (nearAngle - wideAngle) * near;
	const away = Math.max(0, (radius - NEAR) / (FAR - NEAR));
	const target = new THREE.Vector3(spot.x, 0, spot.y).lerp(new THREE.Vector3(1960, 0, 1080), away);
	const camera = new THREE.PerspectiveCamera(FOV, 1920 / 1080, 5, 14000);
	camera.position.set(
		target.x + Math.cos(elevation) * Math.cos(angle) * radius,
		Math.sin(elevation) * radius,
		target.z + Math.cos(elevation) * Math.sin(angle) * radius,
	);
	camera.lookAt(target);
	camera.updateMatrixWorld();
	return {camera, radius, target};
};

// 오후의 낮은 햇빛. 건물 그림자가 길게 눕는다
const Afternoon: React.FC<{readonly view: View}> = ({view}) => {
	const target = useMemo(() => new THREE.Object3D(), []);
	const far = view.radius > 1100;
	const half = far ? 3000 : 1500;
	target.position.set(view.target.x, 0, view.target.z);
	target.updateMatrixWorld();
	return (
		<>
			<primitive object={target} />
			<directionalLight
				key={far ? 'far' : 'near'}
				target={target}
				position={[view.target.x - 1050, 1500, view.target.z + 1500]}
				intensity={2.9}
				color="#FFE3B8"
				castShadow
				shadow-mapSize={[4096, 4096]}
				shadow-bias={-0.0006}
				shadow-normalBias={half / 900}
				shadow-camera-left={-half}
				shadow-camera-right={half}
				shadow-camera-top={half}
				shadow-camera-bottom={-half}
				shadow-camera-near={10}
				shadow-camera-far={6500}
			/>
		</>
	);
};

const puffTexture = () => {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 256;
	const g = c.getContext('2d') as CanvasRenderingContext2D;
	for (let i = 0; i < 46; i++) {
		const a = random(`pa${i}`) * Math.PI * 2;
		const d = random(`pd${i}`) * 66;
		const r = 26 + random(`pr${i}`) * 34;
		const x = 128 + Math.cos(a) * d;
		const y = 128 + Math.sin(a) * d * 0.8;
		const soft = g.createRadialGradient(x, y, 0, x, y, r);
		soft.addColorStop(0, 'rgba(255,255,255,0.2)');
		soft.addColorStop(1, 'rgba(255,255,255,0)');
		g.fillStyle = soft;
		g.fillRect(0, 0, 256, 256);
	}
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
};

// 지도 가장자리의 구름 + 카메라가 내려가고 올라올 때 뚫고 지나가는 구름
const CLOUDS = [
	...Array.from({length: 26}, (_, i) => {
		const a = (i / 26) * Math.PI * 2;
		const far = 1 + random(`cf${i}`) * 0.7;
		return {
			at: new THREE.Vector3(1960 + Math.cos(a) * 2700 * far, 420 + random(`ch${i}`) * 260, 1000 + Math.sin(a) * 1900 * far),
			size: 520 + random(`cs${i}`) * 420,
		};
	}).filter((cloud) => cloud.at.z < 1500), // 카메라가 있는 남쪽은 비워 둔다
	...[112, 124].map((f, i) => {
		const {camera} = cameraAt(f);
		const ahead = new THREE.Vector3(i === 1 ? 0.3 : -0.25, 0.12, -1).applyQuaternion(camera.quaternion);
		return {at: camera.position.clone().addScaledVector(ahead, 330), size: 260};
	}),
];

const Clouds: React.FC<{readonly view: View; readonly frame: number}> = ({view, frame}) => {
	const texture = useMemo(puffTexture, []);
	return (
		<>
			{CLOUDS.flatMap((cloud, i) =>
				Array.from({length: 7}, (_, k) => {
					const r = (key: string) => random(`${key}${i}-${k}`);
					const position = new THREE.Vector3(
						cloud.at.x + (r('x') - 0.5) * cloud.size * 1.5 + frame * 0.55,
						cloud.at.y + (r('y') - 0.5) * cloud.size * 0.22,
						cloud.at.z + (r('z') - 0.5) * cloud.size * 0.8,
					);
					const size = cloud.size * (0.55 + r('s') * 0.5);
					// 바로 앞까지 오면 옅어져 갑자기 사라지지 않는다
					const distance = position.distanceTo(view.camera.position);
					const opacity = 0.62 * interpolate(distance, [40, 320], [0, 1], clamp);
					return opacity > 0 ? (
						<sprite key={`${i}-${k}`} position={position} scale={[size, size * 0.62, 1]} renderOrder={9}>
							<spriteMaterial map={texture} color={k < 3 ? '#E3EAF2' : '#FFFAF0'} transparent opacity={opacity} depthWrite={false} rotation={(r('r') - 0.5) * 0.6} />
						</sprite>
					) : null;
				}),
			)}
		</>
	);
};

export const MapStory3D: React.FC<MapStory3DProps> = ({ground, buildings, start, end, stops, distanceKm, walkMinutes, credit}) => {
	const frame = useCurrentFrame();
	const {width, height} = useVideoConfig();
	const view = cameraAt(frame);
	const progress = drawProgress(frame);
	const here = pointAt(progress);
	const dot = project(view, here.x, 4, here.y);
	const dotOpacity =
		interpolate(frame, [DRAW[0] - 8, DRAW[0]], [0, 1], clamp) * interpolate(frame, [DRAW[1], DRAW[1] + 8], [1, 0], clamp);
	const pulse = (frame % 30) / 30;
	const frameAt = (p: number) => {
		let f: number = DRAW[0];
		while (f < DRAW[1] && drawProgress(f) < p) f++;
		return f;
	};
	const labelRange = view.radius * 1.35 + 500;
	const pitch = Math.asin(view.camera.position.y / view.radius);
	const horizon = 540 - (Math.tan(pitch) / Math.tan((FOV * Math.PI) / 360)) * 540;

	return (
		<AbsoluteFill
			style={{
				background: `linear-gradient(#4F97D6 ${horizon - 420}px, #A9CFEA ${horizon - 110}px, ${HAZE} ${horizon}px)`,
				color: INK,
				fontFamily,
				whiteSpace: 'nowrap',
				overflow: 'hidden',
			}}
		>
			<ThreeCanvas width={width} height={height} flat shadows gl={{antialias: true, alpha: true, stencil: true}}>
				<CameraRig view={view} />
				<fog attach="fog" args={[HAZE, view.radius + 500, view.radius * 1.4 + 3000]} />
				<hemisphereLight args={['#DDEBFF', '#E2D8C6', 2.1]} />
				<Afternoon view={view} />
				<Ground file={ground} />
				<RealBuildings
					file={buildings}
					// 실제 건물이 깨져 보이지 않게 뚫지 않는다. 가려진 경로는 옅게 비쳐 보인다
					sight={{camera: view.camera.position, car: view.target, radius: 0}}
				/>
				<RouteRibbon points={RIBBON_POINTS} progress={progress} width={Math.min(46, Math.max(15, view.radius / 58))} color={BLUE} />
				<Clouds view={view} frame={frame} />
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

			<div style={{position: 'absolute', left: dot.left, top: dot.top, opacity: dotOpacity}}>
				<div style={{position: 'absolute', left: -60, top: -60, width: 120, height: 120, borderRadius: 60, background: SUN, opacity: 0.55 * (1 - pulse), scale: String(0.3 + 0.7 * pulse)}} />
				<div style={{position: 'absolute', left: -22, top: -22, width: 44, height: 44, borderRadius: 22, boxSizing: 'border-box', background: SUN, border: `7px solid ${INK}`}} />
			</div>

			<Pin view={view} at={pointAt(0)} from={140} title={start} sub="출발" color={INK} big />
			{stops.map((stop) => {
				const p = progressAtMeters(stop.meters);
				return (
					<Pin key={stop.name} view={view} at={pointAt(p)} from={frameAt(p)} title={stop.name} sub={`${(stop.meters / 1000).toFixed(1)}km 지점`} color={BLUE} bubbleUntil={RISE[0]} />
				);
			})}
			<Pin view={view} at={pointAt(1)} from={DRAW[1] - 2} title={end} sub="도착" color={RED} big />

			<Panel from={-30} until={DIVE[0] + 10}>
				<div style={{fontSize: 92, fontWeight: 900, letterSpacing: -4, lineHeight: 1.15}}>
					{start} → {end}
				</div>
			</Panel>
			<Panel from={DRAW[0] - 6} until={RISE[0]}>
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

			<div style={{position: 'absolute', right: 0, bottom: 0, padding: '8px 18px 10px', fontSize: 22, fontWeight: 700, background: 'rgba(255,255,255,0.88)', borderTopLeftRadius: 12}}>
				{credit}
			</div>
		</AbsoluteFill>
	);
};
