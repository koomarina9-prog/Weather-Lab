import {useThree} from '@react-three/fiber';
import {Audio} from '@remotion/media';
import {loadFont} from '@remotion/google-fonts/NotoSansKR';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Easing, Interactive, Sequence, cancelRender, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {Cabin, WindowSeat} from './BusCabin';
import {FRONT_DOOR, HAZE, Street, moodAt, place, useScene, type Scene} from './BusStreet';

const {fontFamily} = loadFont('normal', {weights: ['700', '900'], ignoreTooManyRequestsWarning: true});

const INK = '#12233B';
const BUS_BLUE = '#1F57B5';
const SUN = '#FFC928';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const smooth = {...clamp, easing: Easing.inOut(Easing.sin)};

// 30fps. 걷기 → 승차 → 버스 → 하차 → 한강까지 걷기
const BOARD = 236;
const RIDE = 262;
const LEAVE = 1116;
export const BUS_RIDE_FRAMES = 1380;

// 오후에 출발해 한강에 닿을 때 노을이 진다
const duskAt = (frame: number) => interpolate(frame, [0, 262, 622, 836, 1116, 1300], [0, 0.08, 0.4, 0.62, 0.88, 1], clamp);

// 버스 구간: 주요 장면만 실제 속도로 보여 주고 사이는 건너뛴다. v = m/s
const CLIPS = [
	{from: RIDE, to: 392, s: 101.5, v: [0, 27]},
	{from: 392, to: 482, s: 1040, v: [27, 20]},
	{from: 482, to: 622, s: 1846, v: [21, 21]},
	{from: 622, to: 742, s: 1944, v: [21, 17], window: 1}, // 오른쪽 창밖: 서초역 거리
	{from: 742, to: 836, s: 2826, v: [27, 28]},
	{from: 836, to: 976, s: 4180, v: [20, 20], window: -1}, // 왼쪽 창밖: 한강과 세빛섬
	{from: 976, to: LEAVE, s: 4319 - (24 * 112) / 60, v: [24, 0], stop: 1088},
] as const;
const CUT = 7;

const clipAt = (frame: number) => CLIPS.find((c) => frame < c.to) ?? CLIPS[CLIPS.length - 1];
const rideAt = (frame: number) => {
	const c = clipAt(frame);
	const last = 'stop' in c ? c.stop : c.to;
	const start = c.from === RIDE ? c.from + 14 : c.from;
	const n = (last - start) / 30;
	const t = Math.min(n, Math.max(0, (frame - start) / 30));
	const [a, b] = c.v;
	return {s: c.s + a * t + ((b - a) * t * t) / (2 * n), v: t >= n && b === 0 ? 0 : a + ((b - a) * t) / n, pull: t > 0 && t < n ? (b - a) / n : 0};
};

type Shot = {eye: THREE.Vector3; yaw: number; pitch: number; roll: number; fov: number; near: number};

const shotAt = (scene: Scene, frame: number): Shot => {
	if (frame < RIDE) {
		const walk = interpolate(frame, [0, 170, 214], [62, 93.4, 98.2], {...clamp, easing: [Easing.linear, Easing.out(Easing.quad)]});
		const up = interpolate(frame, [BOARD - 6, RIDE], [0, 1], smooth);
		const s = walk + interpolate(frame, [204, BOARD], [0, 1.75], smooth);
		const side = interpolate(frame, [0, 210], [15.7, 15.3], clamp) - up * 2.7;
		const pace = interpolate(frame, [0, 170, 214, 230], [1, 1, 0.4, 0.15], clamp);
		const beat = (walk - 62) * 4.1;
		const q = place(scene, s, side + Math.sin(beat) * 0.028 * pace);
		// 가게를 한 번 보고, 다가오는 버스를 돌아본 뒤, 문 쪽으로 몸을 돌린다
		const turn = interpolate(frame, [0, 28, 62, 92, 112, 136, 160, 190, 222], [0.1, -0.12, -0.3, 0.05, 0.62, 0.62, 0.2, 0.28, 1.42], smooth);
		return {
			eye: new THREE.Vector3(q.x, 1.74 + Math.abs(Math.sin(beat)) * 0.045 * pace + up * 0.5, q.z),
			yaw: q.yaw + turn,
			pitch: interpolate(frame, [0, 40, 150, 236], [0.1, 0.03, 0.03, -0.05], smooth),
			roll: Math.sin(beat) * 0.005 * pace,
			fov: 62,
			near: s,
		};
	}
	if (frame < LEAVE + 8) {
		const {s, v} = rideAt(frame);
		const shake = Math.min(1, v / 18);
		const window = windowAt(frame);
		if (window) {
			const w = place(scene, s, 11.4 + window * 0.75);
			return {eye: new THREE.Vector3(w.x, 2.45 + Math.sin(frame * 0.9) * 0.008 * shake, w.z), yaw: w.yaw - window * 1.22, pitch: 0.03, roll: 0, fov: 56, near: s};
		}
		const q = place(scene, s, 11.7);
		return {
			eye: new THREE.Vector3(q.x, 2.52 + (Math.sin(frame * 0.9) * 0.008 + Math.sin(frame * 2.3) * 0.004) * shake, q.z),
			yaw: q.yaw + cabinLook(frame),
			pitch: -0.05,
			roll: Math.sin(frame * 0.31) * 0.002 * shake,
			fov: 64,
			near: s,
		};
	}
	// 정류장에서 내려 세빛섬이 보이는 물가로
	const t = interpolate(frame, [LEAVE, 1270], [0, 1], {...clamp, easing: Easing.out(Easing.sin)});
	const beat = t * 15 * 4.1;
	const pace = interpolate(frame, [LEAVE, 1220, 1270], [1, 1, 0], clamp);
	return {
		eye: new THREE.Vector3(1566 - 15.5 * t, 1.66 + Math.abs(Math.sin(beat)) * 0.045 * pace, 625 - 7 * t),
		yaw: interpolate(frame, [LEAVE, 1200, 1350], [1.4, 1.15, 0.7], smooth),
		pitch: 0.035,
		roll: Math.sin(beat) * 0.005 * pace,
		fov: 58,
		near: 4318,
	};
};
const windowAt = (frame: number) => {
	const c = clipAt(frame);
	return 'window' in c ? c.window : 0;
};
// 창밖을 보는 고개 방향(왼쪽 +)
const cabinLook = (frame: number) => interpolate(frame, [262, 300, 392, 393, 440, 481, 482, 540, 600, 621, 742, 780, 835, 976, 1040, 1090], [-0.16, -0.04, -0.12, -0.3, -0.26, -0.1, 0, -0.2, -0.06, 0, -0.34, -0.3, -0.12, 0.02, 0.1, -0.12], clamp);

const Eye: React.FC<{readonly shot: Shot}> = ({shot}) => {
	const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
	camera.position.copy(shot.eye);
	camera.rotation.set(shot.pitch, shot.yaw, shot.roll, 'YXZ');
	camera.fov = shot.fov;
	camera.near = 0.12;
	camera.far = 9000;
	camera.updateProjectionMatrix();
	camera.updateMatrixWorld();
	return null;
};

const World: React.FC<{readonly file: string; readonly buildings: string; readonly frame: number}> = ({file, buildings, frame}) => {
	const scene = useScene(file);
	const shot = shotAt(scene, frame);
	const look = new THREE.Vector3(-Math.sin(shot.yaw), 0, -Math.cos(shot.yaw));
	// 앞문이 정류장 앞(100m)에 오도록 선다
	const stop = 100 - FRONT_DOOR;
	const bus = frame < RIDE ? {s: interpolate(frame, [70, 200], [stop - 92, stop], {...clamp, easing: Easing.out(Easing.quad)}), open: interpolate(frame, [206, 226], [0, 1], smooth)} : null;
	const near = frame < RIDE ? 90 : frame < LEAVE ? clipAt(frame).s : 4318;
	return (
		<>
			<Eye shot={shot} />
			<Street scene={scene} buildings={buildings} eye={shot.eye} look={look} near={near} time={frame / 30} bus={bus} walkers={frame < 482 || windowAt(frame) === 1} river={frame >= LEAVE} mood={moodAt(duskAt(frame))} />
		</>
	);
};

const NAMES = ['강남역9번출구', '서초동진흥아파트', '서초동유원아파트', '교대역4번출구', '교대역10번출구', '서초역', '서울중앙지검', '서울성모병원', '반포한강공원.세빛섬'];
const AT = [100, 462, 742, 1116, 1404, 2018, 2216, 2914, 4318];

const useFontReady = () => {
	const [ready, setReady] = useState(false);
	const [handle] = useState(() => delayRender('한글 글꼴 준비'));
	useEffect(() => {
		const text = `${NAMES.join('')}지하철2호선서울중앙지법등기국지방검찰청조달청카페편의점약국분식꽃집서점안경빵집간선버스덕은동다음이번정류장0123456789·.`;
		Promise.all(['700', '900'].map((w) => document.fonts.load(`${w} 60px "${fontFamily.replace(/["']/g, '')}"`, text)))
			.then(() => {
				setReady(true);
				continueRender(handle);
			})
			.catch(cancelRender);
	}, [handle]);
	return ready;
};

const Card: React.FC<{readonly from: number; readonly to: number; readonly children: React.ReactNode; readonly name: string}> = ({from, to, children, name}) => {
	const frame = useCurrentFrame();
	if (frame < from || frame > to) return null;
	const p = interpolate(frame, [from, from + 14], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
	return (
		<Interactive.Div name={name} style={{position: 'absolute', left: 80, bottom: 80, background: INK, color: '#fff', borderRadius: 28, padding: '30px 50px 36px'}}>
			<div style={{opacity: p * interpolate(frame, [to - 8, to], [1, 0], clamp)}}>{children}</div>
		</Interactive.Div>
	);
};

const RouteBar: React.FC = () => {
	const frame = useCurrentFrame();
	const show = interpolate(frame, [RIDE + 6, RIDE + 20, LEAVE - 12, LEAVE - 4], [0, 1, 1, 0], clamp);
	if (show <= 0) return null;
	// 장면이 바뀌는 순간에는 이전 위치에서 다음 위치로 미끄러진다
	const cut = CLIPS.slice(1).find((c) => frame >= c.from - CUT && frame < c.from + CUT * 2);
	const s = cut ? interpolate(frame, [cut.from - CUT, cut.from + CUT * 2], [rideAt(cut.from - CUT).s, rideAt(cut.from + CUT * 2).s], {...clamp, easing: Easing.inOut(Easing.quad)}) : rideAt(frame).s;
	const next = AT.findIndex((v) => v > s - 3);
	const i = Math.max(1, next < 0 ? 8 : next);
	const spot = next < 0 ? 8 : i - 1 + Math.min(1, Math.max(0, (s - AT[i - 1]) / (AT[i] - AT[i - 1])));
	const W = 1680;
	const x = (k: number) => 40 + (k / 8) * W;
	return (
		<div style={{position: 'absolute', left: 80, bottom: 52, width: 1760, height: 128, borderRadius: 26, background: 'rgba(18,35,59,0.94)', opacity: show}}>
			<div style={{position: 'absolute', left: x(0), top: 38, width: W, height: 10, borderRadius: 5, background: '#4A5D7C'}} />
			<div style={{position: 'absolute', left: x(0), top: 38, width: (W * spot) / 8, height: 10, borderRadius: 5, background: SUN}} />
			{['강남역', ...NAMES.slice(1, 8), '한강공원'].map((name, k) => (
				<React.Fragment key={name}>
					<div style={{position: 'absolute', left: x(k) - 11, top: 32, width: 22, height: 22, borderRadius: 11, boxSizing: 'border-box', background: k <= spot + 0.02 ? SUN : '#fff', border: `5px solid ${INK}`}} />
					<div style={{position: 'absolute', left: k === 0 ? x(k) - 14 : k === 8 ? undefined : x(k) - 110, right: k === 8 ? 26 : undefined, width: k === 0 || k === 8 ? undefined : 220, textAlign: 'center', top: 68, fontSize: 24, fontWeight: k === i ? 900 : 700, color: k === i ? SUN : '#DCE4F0'}}>{name}</div>
				</React.Fragment>
			))}
			<div style={{position: 'absolute', left: x(spot) - 33, top: 20, width: 66, height: 44, borderRadius: 12, background: BUS_BLUE, border: '4px solid #fff', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 900}}>740</div>
		</div>
	);
};

export type BusRideProps = {readonly scene: string; readonly buildings: string; readonly start: string; readonly end: string; readonly distanceKm: number; readonly credit: string};

export const BusRide: React.FC<BusRideProps> = ({scene, buildings, start, end, distanceKm, credit}) => {
	const frame = useCurrentFrame();
	const {width, height} = useVideoConfig();
	const ready = useFontReady();
	const riding = frame >= RIDE && frame < LEAVE;
	const ride = rideAt(frame);
	const cut = CLIPS.slice(1).reduce((m, c) => Math.max(m, interpolate(frame, [c.from - CUT, c.from - 1, c.from, c.from + CUT], [0, 1, 1, 0], clamp)), 0);
	const dark = Math.max(interpolate(frame, [252, RIDE - 1, RIDE, RIDE + 12], [0, 1, 1, 0], clamp), interpolate(frame, [LEAVE - 11, LEAVE - 1, LEAVE, LEAVE + 13], [0, 1, 1, 0], clamp));
	const clip = clipAt(frame);
	const board = useMemo(() => {
		const mid = clip.s + 30;
		const k = AT.findIndex((v) => v > mid);
		return {label: k === 8 ? '이번' : '다음', name: NAMES[k < 0 ? 8 : k]};
	}, [clip]);
	const bend = clip.from === 482 ? interpolate(frame, [490, 530, 580, 612], [0, 1, 1, 0], smooth) : 0;
	const left = Math.max(0, Math.round(98 - interpolate(frame, [0, 170, 214], [62, 93.4, 98.2], clamp)));

	return (
		<AbsoluteFill style={{background: HAZE, color: '#fff', fontFamily, whiteSpace: 'nowrap', overflow: 'hidden'}}>
			{ready ? (
				<>
					<div style={{position: 'absolute', inset: 0, filter: cut > 0 ? `blur(${cut * 22}px) brightness(${1 + cut * 0.35})` : undefined}}>
						<ThreeCanvas width={width} height={height} flat shadows gl={{antialias: true}}>
							<World file={scene} buildings={buildings} frame={frame} />
						</ThreeCanvas>
					</div>
					{riding ? (
						<div style={{position: 'absolute', inset: 0, translate: `0px ${Math.sin(frame * 0.9) * 2.2 * Math.min(1, ride.v / 18)}px`, scale: '1.006'}}>
							<ThreeCanvas width={width} height={height} flat gl={{antialias: true, alpha: true}}>
								{windowAt(frame) ? <WindowSeat side={windowAt(frame) > 0 ? 1 : -1} fov={56} dusk={duskAt(frame)} bob={Math.sin(frame * 0.7) * 0.003} /> : <Cabin yaw={cabinLook(frame)} pitch={-0.05} fov={64} sway={[ride.pull * 0.035 + Math.sin(frame * 0.23) * 0.03, Math.sin(frame * 0.17) * 0.03 + bend * 0.16]} steer={-bend * 1.5} label={board.label} name={board.name} dusk={duskAt(frame)} />}
							</ThreeCanvas>
						</div>
					) : null}
				</>
			) : null}
			<AbsoluteFill style={{background: '#0C1218', opacity: dark}} />

			<div style={{position: 'absolute', left: 80, top: 60, display: 'flex', alignItems: 'center', gap: 22, background: 'rgba(18,35,59,0.94)', borderRadius: 999, padding: '14px 38px 16px 16px', opacity: riding ? 0 : interpolate(frame, [0, 10], [0, 1], clamp)}}>
				<div style={{background: BUS_BLUE, borderRadius: 999, padding: '6px 26px 9px', fontSize: 42, fontWeight: 900}}>740</div>
				<div style={{fontSize: 40, fontWeight: 900}}>
					{start} → {end}
				</div>
			</div>

			<Card name="정류장 안내" from={8} to={204}>
				<div style={{fontSize: 32, fontWeight: 700, color: '#B9C6DA'}}>{left > 0 ? `정류장까지 ${left}m` : '정류장 도착'}</div>
				<div style={{fontSize: 62, fontWeight: 900, letterSpacing: -2, lineHeight: 1.25}}>강남역9번출구</div>
			</Card>
			<RouteBar />
			<Card name="도착 안내" from={LEAVE + 16} to={1236}>
				<div style={{fontSize: 32, fontWeight: 700, color: '#B9C6DA'}}>내린 정류장</div>
				<div style={{fontSize: 62, fontWeight: 900, letterSpacing: -2, lineHeight: 1.25}}>반포한강공원.세빛섬</div>
			</Card>
			<Card name="마무리" from={1244} to={2000}>
				<div style={{fontSize: 36, fontWeight: 700, color: '#B9C6DA'}}>
					{start} → {end}
				</div>
				<div style={{fontSize: 84, fontWeight: 900, letterSpacing: -3, lineHeight: 1.22}}>
					<span style={{color: SUN}}>740번</span> 버스로 <span style={{color: SUN}}>{distanceKm}km</span> · 정류장 <span style={{color: SUN}}>8개</span>
				</div>
			</Card>

			<div style={{position: 'absolute', right: 0, top: 0, padding: '7px 16px 9px', fontSize: 20, fontWeight: 700, color: INK, background: 'rgba(255,255,255,0.88)', borderBottomLeftRadius: 12}}>{credit}</div>

			<Sequence name="안내방송 1" from={286} durationInFrames={110}>
				<Audio src={staticFile('bus-voice-1.wav')} />
			</Sequence>
			<Sequence name="안내방송 2" from={492} durationInFrames={130}>
				<Audio src={staticFile('bus-voice-2.wav')} />
			</Sequence>
			<Sequence name="안내방송 3" from={984} durationInFrames={130}>
				<Audio src={staticFile('bus-voice-3.wav')} />
			</Sequence>
		</AbsoluteFill>
	);
};
