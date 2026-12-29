import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {noise, paint, rest, PH, PW, type PaintingName} from './AttiPaintings';

export type Cam = {position: [number, number, number]; target: [number, number, number]; fov: number};
export const CameraMove: React.FC<Cam> = ({position, target, fov}) => {
	const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
	camera.position.set(...position);
	camera.fov = fov;
	camera.near = 0.05;
	camera.far = 80;
	camera.up.set(0, 1, 0);
	camera.lookAt(...target);
	camera.updateProjectionMatrix();
	camera.updateMatrixWorld();
	return null;
};

const tex = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
	const el = document.createElement('canvas');
	el.width = w;
	el.height = h;
	draw(el.getContext('2d')!);
	const t = new THREE.CanvasTexture(el);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	return t;
};
const marble = (base: number[], vein: number[], k: number) =>
	tex(1024, 1024, (c) => {
		const d = c.createImageData(1024, 1024);
		for (let y = 0; y < 1024; y++)
			for (let x = 0; x < 1024; x++) {
				const n = noise(x / 210, y / 210) + noise(x / 90 + 9, y / 90) * 0.5 + noise(x / 34, y / 34 + 5) * 0.22;
				const v = Math.pow(1 - Math.abs(Math.sin((x + y * 0.6) / 260 + n * 4.2)), 9) * k;
				for (let i = 0; i < 3; i++) d.data[(y * 1024 + x) * 4 + i] = base[i] + (vein[i] - base[i]) * v - noise(x / 300 + 3, y / 300) * 9;
				d.data[(y * 1024 + x) * 4 + 3] = 255;
			}
		c.putImageData(d, 0, 0);
	});

// 그림 가운데 높이. 카메라가 이 지점 1.85m 앞에 서면 화면이 그림 가운데 1920×1080과 똑같아진다
export const ART_Y = 2.15;
const H = 3;
const ART: [PaintingName, number][] = [['plum-blossom', 4.3], ['sunflower', 0], ['water-lily', -4.3]];

const Picture: React.FC<{map: THREE.Texture; x: number; w: number; glow: number; emissive?: number; shade?: THREE.Texture; shadeOpacity?: number}> = ({map, x, w: W, glow, emissive = 0.35, shade, shadeOpacity = 0}) => {
	const bars: [number, number, number, number][] = [[0, H / 2 + 0.09, W + 0.36, 0.18], [0, -H / 2 - 0.09, W + 0.36, 0.18], [-W / 2 - 0.09, 0, 0.18, H], [W / 2 + 0.09, 0, 0.18, H]];
	const inner: [number, number, number, number][] = [[0, H / 2 + 0.015, W + 0.06, 0.03], [0, -H / 2 - 0.015, W + 0.06, 0.03], [-W / 2 - 0.015, 0, 0.03, H], [W / 2 + 0.015, 0, 0.03, H]];
	return (
		<group position={[x, ART_Y, 0]}>
			<mesh position={[0, 0, 0.03]}>
				<planeGeometry args={[W, H]} />
				<meshBasicMaterial map={map} color={new THREE.Color(glow, glow, glow)} />
			</mesh>
			{shade && shadeOpacity > 0 && (
				<mesh position={[0, 0, 0.034]}>
					<planeGeometry args={[W, H]} />
					<meshBasicMaterial map={shade} transparent opacity={shadeOpacity} depthWrite={false} />
				</mesh>
			)}
			{bars.map(([bx, by, w, h], i) => (
				<mesh key={i} position={[bx, by, 0.06]} castShadow>
					<boxGeometry args={[w, h, 0.13]} />
					<meshStandardMaterial color="#C9973F" roughness={0.42} metalness={0.35} emissive="#6A4210" emissiveIntensity={emissive} />
				</mesh>
			))}
			{inner.map(([bx, by, w, h], i) => (
				<mesh key={i} position={[bx, by, 0.13]}>
					<boxGeometry args={[w, h, 0.03]} />
					<meshStandardMaterial color="#F0D08A" roughness={0.3} metalness={0.3} emissive="#8A5E1C" emissiveIntensity={emissive} />
				</mesh>
			))}
		</group>
	);
};

// 어두운 전시장: 그림마다 천장에서 핀 조명이 비춘다. on은 조명 밝기(0~1), 순서는 매화·해바라기·수련
export type Spots = {on: number[]; shade: number; bottles?: number[]};
const PinLight: React.FC<{x: number; power: number; beam: THREE.Texture; at?: [number, number]; strength?: number}> = ({x, power, beam, at, strength = 5.4}) => {
	// at = [비추는 높이, 앞뒤 위치]. 없으면 벽의 그림을 비춘다
	const ty = at ? at[0] : ART_Y + 0.15, tz = at ? at[1] : 0, angle = at ? 0.2 : 0.4;
	const light = useMemo(() => {
		const l = new THREE.SpotLight('#FFDDA8', 0, 0, angle, 0.85, 0);
		l.position.set(x, 7.2, tz + (at ? 2.4 : 3.6));
		l.target.position.set(x, ty, tz);
		l.castShadow = true;
		l.shadow.mapSize.set(1024, 1024);
		l.shadow.bias = -0.0006;
		l.shadow.radius = 6;
		return l;
	}, [x, ty, tz, angle, at]);
	light.intensity = strength * power;
	return (
		<>
			<primitive object={light} />
			<primitive object={light.target} />
			{/* 공기 중에 보이는 빛줄기 */}
			<mesh position={at ? [x, 3.85, tz - 0.36] : [x, 4.1, 0.75]} rotation={[at ? 0 : -0.2, 0, 0]}>
				<planeGeometry args={at ? [2.6, 5.4] : [4.4, 6.2]} />
				<meshBasicMaterial map={beam} transparent opacity={0.36 * power} depthWrite={false} blending={THREE.AdditiveBlending} />
			</mesh>
		</>
	);
};

const SHEEN = /* glsl */ `
uniform sampler2D map; uniform float sweep; uniform float glow; uniform float show; uniform float lit; varying vec2 vUv;
void main(){
	vec4 t = texture2D(map, vUv); if(t.a < .02) discard;
	float cap = smoothstep(.55,.62,vUv.y);
	float band = exp(-pow((vUv.x + vUv.y*.35 - sweep)*9., 2.));
	vec3 c = t.rgb + t.rgb*band*(cap*1.5+.28) + vec3(1.,.86,.55)*band*cap*.22;
	float liquid = (1.-cap)*smoothstep(.12,.3,vUv.y);
	c += t.rgb*liquid*glow;
	c *= lit;
	gl_FragColor = vec4(c, t.a*show);
	#include <colorspace_fragment>
}`;

const PEDESTAL_H = 1.12;
const BOTTLE_X = [-1.78, 0, 1.78], BOTTLE_Z = [2.35, 2.7, 2.35], TINT = ['#FFB43C', '#8E9BFF', '#FF86AE'];
const BOTTLE_AT = BOTTLE_Z.map((z): [number, number] => [PEDESTAL_H + 0.35, z]);
const Exhibit: React.FC<{map: THREE.Texture; stone: THREE.Texture; shadow: THREE.Texture; x: number; z: number; aspect: number; sweep: number; glow: number; show: number; turn: number; lit: number; halo?: THREE.Texture; tint: string}> = ({map, stone, shadow, x, z, aspect, sweep, glow, show, turn, lit, halo, tint}) => {
	const material = useMemo(() => new THREE.ShaderMaterial({transparent: true, uniforms: {map: {value: map}, sweep: {value: 0}, glow: {value: 0}, show: {value: 1}, lit: {value: 1}}, vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SHEEN}), [map]);
	material.uniforms.sweep.value = sweep;
	material.uniforms.glow.value = glow;
	material.uniforms.show.value = show;
	material.uniforms.lit.value = lit;
	const w = 1.18;
	return (
		<group position={[x, 0, z]}>
			<mesh position={[0, PEDESTAL_H / 2, 0]} castShadow receiveShadow>
				<boxGeometry args={[1.3, PEDESTAL_H, 0.8]} />
				<meshStandardMaterial map={stone} color={halo ? '#6E6056' : '#FFFFFF'} roughness={0.5} />
			</mesh>
			<mesh position={[0, PEDESTAL_H + 0.03, 0]} castShadow receiveShadow>
				<boxGeometry args={[1.42, 0.06, 0.92]} />
				<meshStandardMaterial map={stone} color={halo ? '#A08C78' : '#FFFFFF'} roughness={0.35} />
			</mesh>
			{/* 향수병 뒤로 번지는 향수 색 빛 */}
			{halo && (
				<mesh position={[0, PEDESTAL_H + 0.5, -0.3]}>
					<planeGeometry args={[2.9, 2.5]} />
					<meshBasicMaterial map={halo} color={tint} transparent opacity={0.42 * lit} depthWrite={false} blending={THREE.AdditiveBlending} />
				</mesh>
			)}
			<mesh position={[0, PEDESTAL_H + 0.063, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[1.4, 0.62]} />
				<meshBasicMaterial map={shadow} transparent depthWrite={false} opacity={show} />
			</mesh>
			<mesh position={[0, PEDESTAL_H + 0.055 + w / aspect / 2, 0.08]} rotation={[0, turn, 0]} renderOrder={5} material={material}>
				<planeGeometry args={[w, w / aspect]} />
			</mesh>
		</group>
	);
};

export type Bottles = {images: HTMLImageElement[]; sweep: number; glow: number[]; show: number[]; turn: number};

export const Gallery: React.FC<{light: number; artGlow: number; bottles?: Bottles; art?: Record<PaintingName, HTMLImageElement>; spots?: Spots}> = ({light, artGlow, bottles, art, spots}) => {
	const dark = spots !== undefined;
	const maps = useMemo(
		() =>
			ART.map(([n]) => {
				if (!art) return tex(PW, PH, (c) => paint(c, n, 0, rest));
				const t = new THREE.Texture(art[n]);
				t.colorSpace = THREE.SRGBColorSpace;
				t.anisotropy = 8;
				t.needsUpdate = true;
				return t;
			}),
		[art],
	);
	const stone = useMemo(() => marble([244, 238, 226], [206, 194, 176], 0.6), []);
	const floor = useMemo(() => {
		const t = marble([232, 222, 206], [196, 180, 158], 0.6);
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.repeat.set(7, 4);
		return t;
	}, []);
	const shadow = useMemo(
		() =>
			tex(256, 128, (c) => {
				c.scale(1, 0.5);
				const g = c.createRadialGradient(128, 128, 10, 128, 128, 126);
				g.addColorStop(0, 'rgba(60,34,12,.75)');
				g.addColorStop(1, 'rgba(60,34,12,0)');
				c.fillStyle = g;
				c.fillRect(0, 0, 256, 256);
			}),
		[],
	);
	const beam = useMemo(
		() =>
			tex(256, 256, (c) => {
				const d = c.createImageData(256, 256);
				for (let y = 0; y < 256; y++)
					for (let x = 0; x < 256; x++) {
						const v = y / 255, half = 0.05 + v * 0.42, e = Math.abs(x / 255 - 0.5) / half;
						d.data.set([255, 226, 176, 255 * Math.max(0, 1 - e * e) ** 1.5 * (1 - v) ** 1.1 * Math.min(1, v * 8)], (y * 256 + x) * 4);
					}
				c.putImageData(d, 0, 0);
			}),
		[],
	);
	const halo = useMemo(
		() =>
			tex(256, 256, (c) => {
				const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
				g.addColorStop(0, 'rgba(255,255,255,.9)');
				g.addColorStop(0.45, 'rgba(255,255,255,.32)');
				g.addColorStop(1, 'rgba(255,255,255,0)');
				c.fillStyle = g;
				c.fillRect(0, 0, 256, 256);
			}),
		[],
	);
	const shade = useMemo(
		() =>
			tex(256, 320, (c) => {
				// 위쪽 가운데가 밝고 가장자리로 갈수록 어두워지는 조명 자국
				c.scale(1, 1.25);
				const g = c.createRadialGradient(128, 100, 30, 128, 110, 215);
				g.addColorStop(0, 'rgba(10,6,3,0)');
				g.addColorStop(0.5, 'rgba(10,6,3,.22)');
				g.addColorStop(1, 'rgba(10,6,3,.82)');
				c.fillStyle = g;
				c.fillRect(0, 0, 256, 256);
			}),
		[],
	);
	const shots = useMemo(
		() =>
			(bottles?.images ?? []).map((im) => {
				const t = new THREE.Texture(im);
				t.colorSpace = THREE.SRGBColorSpace;
				t.anisotropy = 8;
				t.needsUpdate = true;
				return t;
			}),
		[bottles?.images],
	);
	const inside = (
		<>
			{ART.map(([n, x], i) => (
				<Picture key={n} map={maps[i]} x={x} w={art ? (H * art[n].width) / art[n].height : (H * PW) / PH} glow={dark ? artGlow * (0.16 + 0.84 * spots.on[i]) : artGlow} emissive={dark ? 0.05 + 0.13 * spots.on[i] : 0.35} shade={dark ? shade : undefined} shadeOpacity={dark ? spots.shade : 0} />
			))}
			{bottles &&
				shots.map((t, i) => (
					<Exhibit key={i} map={t} stone={stone} shadow={shadow} x={BOTTLE_X[i]} z={BOTTLE_Z[i]} lit={spots?.bottles ? 0.2 + 0.8 * spots.bottles[i] : 1} halo={spots?.bottles ? halo : undefined} tint={TINT[i]} aspect={bottles.images[i].width / bottles.images[i].height} sweep={bottles.sweep - i * 0.45} glow={bottles.glow[i]} show={bottles.show[i]} turn={bottles.turn} />
				))}
		</>
	);
	return (
		<>
			<color attach="background" args={[dark ? '#14110F' : '#E9DCC6']} />
			<ambientLight color={dark ? '#BFC6DA' : '#FFF8EE'} intensity={dark ? 0.55 : 2.0} />
			{dark && ART.map(([n, x], i) => <PinLight key={n} x={x} power={spots.on[i]} beam={beam} />)}
			{spots?.bottles?.map((p, i) => <PinLight key={i} x={BOTTLE_X[i]} power={p} beam={beam} at={BOTTLE_AT[i]} strength={2.6} />)}
			<directionalLight position={[-9 + light * 0.9, 8.5, 9]} color="#FFE6BF" intensity={dark ? 0 : 1.75} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-near={0.5} shadow-camera-far={34} shadow-bias={-0.0008} shadow-radius={5} />
			{/* 화면 밖 창틀: 벽과 바닥에 창문 모양 햇살을 만든다 */}
			<group position={[-6.2, 6.1, 7.2]} rotation={[0, -0.75, 0]}>
				{[-4.6, -3.1, -1.6, -0.1, 1.4, 2.9, 4.4].map((x, i) => (
					<mesh key={i} position={[x, 0, 0]} castShadow>
						<boxGeometry args={[i % 2 ? 0.16 : 0.8, 9, 0.1]} />
						<meshBasicMaterial colorWrite={false} depthWrite={false} />
					</mesh>
				))}
				{[-1.4, 1.2].map((y) => (
					<mesh key={y} position={[0, y, 0]} castShadow>
						<boxGeometry args={[10, 0.16, 0.1]} />
						<meshBasicMaterial colorWrite={false} depthWrite={false} />
					</mesh>
				))}
			</group>
			{inside}
			<mesh position={[0, 5, -0.05]} receiveShadow>
				<planeGeometry args={[34, 10]} />
				<meshStandardMaterial color={dark ? '#5E5046' : '#EDE6DA'} roughness={0.95} />
			</mesh>
			{/* 걸레받이와 벽 몰딩 */}
			<mesh position={[0, 0.13, 0]} receiveShadow>
				<boxGeometry args={[34, 0.26, 0.1]} />
				<meshStandardMaterial color={dark ? '#3E3530' : '#F3EDE2'} roughness={0.7} />
			</mesh>
			{[-6.45, -2.15, 2.15, 6.45].map((x) => (
				<mesh key={x} position={[x, 3, 0.03]} castShadow receiveShadow>
					<boxGeometry args={[0.34, 6.2, 0.16]} />
					<meshStandardMaterial color={dark ? '#3E3530' : '#F3EDE2'} roughness={0.8} />
				</mesh>
			))}
			{/* 바닥 반사: 거울처럼 뒤집은 전시물 위에 반투명 대리석을 깐다 */}
			<group scale={[1, -1, 1]}>
				{inside}
				<mesh position={[0, 5, -0.05]}>
					<planeGeometry args={[34, 10]} />
					<meshBasicMaterial color={dark ? '#1C1714' : '#EFE6D6'} side={THREE.DoubleSide} />
				</mesh>
			</group>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 8]} receiveShadow>
				<planeGeometry args={[34, 16.1]} />
				<meshStandardMaterial map={floor} color={dark ? '#4A3F37' : '#FFFFFF'} roughness={0.4} transparent opacity={dark ? 0.66 : 0.74} />
			</mesh>
		</>
	);
};
