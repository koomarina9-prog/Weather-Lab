import {useLoader, useThree} from '@react-three/fiber';
import React, {useMemo} from 'react';
import {random, staticFile} from 'remotion';
import * as THREE from 'three';

// 1 = 지도 원본 1px(약 1.4m). x는 동쪽, z는 남쪽, y는 위
export const HEIGHT_PER_METER = 0.9;
const GROUND = {x: -900, z: -900, width: 5640, depth: 3960};

export const Ground: React.FC<{readonly file: string}> = ({file}) => {
	const texture = useLoader(THREE.TextureLoader, staticFile(file));
	const gl = useThree((s) => s.gl);
	useMemo(() => {
		texture.colorSpace = THREE.SRGBColorSpace;
		texture.anisotropy = gl.capabilities.getMaxAnisotropy();
		texture.needsUpdate = true;
	}, [texture, gl]);
	return (
		<>
			<mesh
				rotation={[-Math.PI / 2, 0, 0]}
				position={[GROUND.x + GROUND.width / 2, 0, GROUND.z + GROUND.depth / 2]}
				receiveShadow
			>
				<planeGeometry args={[GROUND.width, GROUND.depth]} />
				<meshLambertMaterial map={texture} />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[1920, -6, 1080]}>
				<planeGeometry args={[40000, 40000]} />
				<meshLambertMaterial color="#E4E9E6" />
			</mesh>
		</>
	);
};

// 창문 한 칸(가로 1칸 × 1층)
const windowTexture = () => {
	const c = document.createElement('canvas');
	c.width = 64;
	c.height = 64;
	const g = c.getContext('2d') as CanvasRenderingContext2D;
	g.fillStyle = '#fff';
	g.fillRect(0, 0, 64, 64);
	g.fillStyle = '#7F9BB8';
	g.fillRect(12, 14, 40, 32);
	g.fillStyle = '#A9C2DA';
	g.fillRect(12, 14, 40, 10);
	const t = new THREE.CanvasTexture(c);
	t.wrapS = THREE.RepeatWrapping;
	t.wrapT = THREE.RepeatWrapping;
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	return t;
};

const TINTS = ['#FBF7EF', '#EEF1F5', '#EBDFD0', '#DDE5EE', '#F3E9DC', '#D8CDBF', '#C9D8E8'].map((c) => new THREE.Color(c));

// 카메라와 자동차 사이를 가로막는 건물은 그 부분만 걷어 낸다
export type Sight = {readonly camera: THREE.Vector3; readonly car: THREE.Vector3; readonly radius: number};

export const useCutaway = (sight: Sight) => {
	const uniforms = useMemo(
		() => ({uEye: {value: new THREE.Vector3()}, uCar: {value: new THREE.Vector3()}, uCut: {value: 0}}),
		[],
	);
	uniforms.uEye.value.copy(sight.camera);
	uniforms.uCar.value.copy(sight.car);
	uniforms.uCut.value = sight.radius;
	return useMemo(
		() => (shader: THREE.WebGLProgramParametersWithUniforms) => {
			Object.assign(shader.uniforms, uniforms);
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;');
			shader.fragmentShader = shader.fragmentShader
				.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;\nuniform vec3 uEye;\nuniform vec3 uCar;\nuniform float uCut;')
				.replace(
					'void main() {',
					`void main() {
	vec3 ray = uCar - uEye;
	float along = dot(vSpot - uEye, ray) / dot(ray, ray);
	if (uCut > 0.0 && along < 0.97) {
		float away = distance(vSpot, uEye + ray * max(along, 0.0));
		float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
		if (away < uCut * (0.8 + 0.35 * grain)) discard;
	}`,
				);
		},
		[uniforms],
	);
};

// 모든 건물을 벽·지붕 두 덩어리로 합쳐 한 번에 그린다. [높이(m), x, z, x, z, ...]
export const Buildings: React.FC<{readonly file: string; readonly sight: Sight}> = ({file, sight}) => {
	const cutaway = useCutaway(sight);
	const raw = useLoader(THREE.FileLoader, staticFile(file)) as string;
	const {walls, roofs, texture} = useMemo(() => {
		const data = JSON.parse(raw) as number[][];
		const wall = {p: [] as number[], n: [] as number[], u: [] as number[], c: [] as number[]};
		const roof = {p: [] as number[], c: [] as number[]};
		data.forEach((b, id) => {
			const h = b[0] * HEIGHT_PER_METER;
			const floors = Math.max(1, Math.round(b[0] / 3.4));
			const tint = TINTS[Math.floor(random(`t${id}`) * TINTS.length)];
			const ring: THREE.Vector2[] = [];
			for (let i = 1; i < b.length; i += 2) ring.push(new THREE.Vector2(b[i], b[i + 1]));
			ring.forEach((a, i) => {
				const d = ring[(i + 1) % ring.length];
				const len = a.distanceTo(d);
				if (len < 0.05) return;
				const bays = Math.max(1, Math.round(len / 3.2));
				const nx = (d.y - a.y) / len;
				const nz = -(d.x - a.x) / len;
				wall.p.push(a.x, 0, a.y, a.x, h, a.y, d.x, h, d.y, a.x, 0, a.y, d.x, h, d.y, d.x, 0, d.y);
				wall.u.push(0, 0, 0, floors, bays, floors, 0, 0, bays, floors, bays, 0);
				for (let k = 0; k < 6; k++) {
					wall.n.push(nx, 0, nz);
					wall.c.push(tint.r, tint.g, tint.b);
				}
			});
			for (const [i, j, k0] of THREE.ShapeUtils.triangulateShape(ring, [])) {
				// 지붕이 항상 위를 보게 감는 방향을 맞춘다
				const cross =
					(ring[j].x - ring[i].x) * (ring[k0].y - ring[i].y) - (ring[j].y - ring[i].y) * (ring[k0].x - ring[i].x);
				const order = cross > 0 ? [i, k0, j] : [i, j, k0];
				for (const v of order) {
					roof.p.push(ring[v].x, h, ring[v].y);
					roof.c.push(tint.r * 0.97, tint.g * 0.97, tint.b * 0.97);
				}
			}
		});
		const w = new THREE.BufferGeometry();
		w.setAttribute('position', new THREE.Float32BufferAttribute(wall.p, 3));
		w.setAttribute('normal', new THREE.Float32BufferAttribute(wall.n, 3));
		w.setAttribute('uv', new THREE.Float32BufferAttribute(wall.u, 2));
		w.setAttribute('color', new THREE.Float32BufferAttribute(wall.c, 3));
		const r = new THREE.BufferGeometry();
		r.setAttribute('position', new THREE.Float32BufferAttribute(roof.p, 3));
		r.setAttribute('normal', new THREE.Float32BufferAttribute(roof.p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
		r.setAttribute('color', new THREE.Float32BufferAttribute(roof.c, 3));
		return {walls: w, roofs: r, texture: windowTexture()};
	}, [raw]);
	return (
		<>
			<mesh geometry={walls} castShadow receiveShadow>
				<meshLambertMaterial map={texture} vertexColors shadowSide={THREE.DoubleSide} onBeforeCompile={cutaway} />
			</mesh>
			<mesh geometry={roofs} castShadow receiveShadow>
				<meshLambertMaterial vertexColors shadowSide={THREE.DoubleSide} onBeforeCompile={cutaway} />
			</mesh>
		</>
	);
};

export const RIBBON_STEPS = 900;

const ribbon = (points: readonly {x: number; y: number}[], half: number, y: number) => {
	const p: number[] = [];
	const index: number[] = [];
	points.forEach((q, i) => {
		const a = points[Math.max(0, i - 2)];
		const b = points[Math.min(points.length - 1, i + 2)];
		const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
		const nx = (-(b.y - a.y) / l) * half;
		const nz = ((b.x - a.x) / l) * half;
		p.push(q.x + nx, y, q.y + nz, q.x - nx, y, q.y - nz);
		if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
	});
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
	g.setIndex(index);
	return g;
};

// 땅 위에 그려지는 경로. 건물에 가려진 부분은 옅게 비친다
export const RouteRibbon: React.FC<{
	readonly points: readonly {x: number; y: number}[];
	readonly progress: number;
	readonly width: number;
	readonly color: string;
}> = ({points, progress, width, color}) => {
	const layers = useMemo(
		() => [
			{key: 'edge', color: '#fff', geometry: ribbon(points, width * 0.82, 2.4), through: 0},
			{key: 'line', color, geometry: ribbon(points, width * 0.5, 3), through: 0.45},
		],
		[points, width, color],
	);
	const count = Math.round(progress * RIBBON_STEPS) * 6;
	return (
		<>
			{layers.map((l, i) => {
				l.geometry.setDrawRange(0, count);
				return (
					<React.Fragment key={l.key}>
						<mesh geometry={l.geometry} renderOrder={i}>
							<meshBasicMaterial color={l.color} side={THREE.DoubleSide} />
						</mesh>
						{l.through ? (
							<mesh geometry={l.geometry} renderOrder={5}>
								<meshBasicMaterial color={l.color} side={THREE.DoubleSide} transparent opacity={l.through} depthTest={false} depthWrite={false} stencilWrite stencilRef={1} stencilFunc={THREE.NotEqualStencilFunc} />
							</mesh>
						) : null}
					</React.Fragment>
				);
			})}
		</>
	);
};
