import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';

// 앞이 +x, 위가 +y인 스포츠카. 길이 약 4.5
// 단면 [x, 반폭, 바닥 높이, 어깨 높이, 가운데 높이]를 이어 차체를 만든다
type Station = readonly [number, number, number, number, number];

const BODY: readonly Station[] = [
	[-2.2, 0.78, 0.42, 0.78, 0.84],
	[-2.05, 0.93, 0.28, 0.88, 0.92],
	[-1.5, 1.0, 0.2, 0.93, 0.92],
	[-0.9, 0.97, 0.18, 0.84, 0.88],
	[-0.2, 0.92, 0.18, 0.76, 0.84],
	[0.5, 0.92, 0.18, 0.74, 0.8],
	[1.1, 0.97, 0.18, 0.78, 0.7],
	[1.55, 0.97, 0.2, 0.7, 0.6],
	[2.0, 0.86, 0.22, 0.5, 0.48],
	[2.28, 0.6, 0.26, 0.36, 0.37],
];

const CABIN: readonly Station[] = [
	[-1.75, 0.5, 0.8, 0.86, 0.9],
	[-1.2, 0.64, 0.8, 1.0, 1.07],
	[-0.6, 0.7, 0.78, 1.13, 1.21],
	[-0.1, 0.72, 0.76, 1.14, 1.23],
	[0.35, 0.7, 0.74, 1.0, 1.08],
	[0.8, 0.64, 0.7, 0.8, 0.86],
	[1.15, 0.52, 0.66, 0.68, 0.7],
];

const loft = (stations: readonly Station[], tuck: number) => {
	const curves = [1, 2, 3, 4].map(
		(k) => new THREE.CatmullRomCurve3(stations.map((s) => new THREE.Vector3(s[0], s[k], 0)), false, 'centripetal'),
	);
	const n = 48;
	const rows: [number, number, number][][] = [];
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		const [w, low, shoulder, mid] = curves.map((c) => c.getPoint(t));
		const x = w.x;
		const half: [number, number][] = [
			[0, low.y],
			[w.y * 0.86, low.y],
			[w.y * 0.98, low.y + (shoulder.y - low.y) * 0.25],
			[w.y, low.y + (shoulder.y - low.y) * 0.55],
			[w.y * (1 - tuck * 0.4), low.y + (shoulder.y - low.y) * 0.86],
			[w.y * (1 - tuck), shoulder.y],
			[w.y * (0.78 - tuck), shoulder.y * 0.45 + mid.y * 0.55],
			[w.y * 0.4, mid.y],
			[0, mid.y + 0.01],
		];
		rows.push([
			...half.map(([z, y]) => [x, y, z] as [number, number, number]),
			...half
				.slice(1, -1)
				.reverse()
				.map(([z, y]) => [x, y, -z] as [number, number, number]),
		]);
	}
	const m = rows[0].length;
	const position = rows.flat(2);
	const index: number[] = [];
	for (let i = 0; i < n; i++) {
		for (let j = 0; j < m; j++) {
			const a = i * m + j;
			const b = i * m + ((j + 1) % m);
			index.push(a, b, a + m, b, b + m, a + m);
		}
	}
	for (const [row, flip] of [[0, false], [n, true]] as const) {
		for (let j = 1; j < m - 1; j++) {
			const [a, b, c] = [row * m, row * m + j, row * m + j + 1];
			if (flip) index.push(a, b, c);
			else index.push(a, c, b);
		}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
	g.setIndex(index);
	g.computeVertexNormals();
	return g;
};

const Wheel: React.FC<{readonly x: number; readonly side: 1 | -1; readonly spin: number}> = ({x, side, spin}) => (
	<group position={[x, 0.36, side * 0.86]}>
		{/* 휠 아치 */}
		<mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.03, side * 0.03]}>
			<cylinderGeometry args={[0.43, 0.43, 0.26, 32]} />
			<meshStandardMaterial color="#0B0D12" roughness={0.9} />
		</mesh>
		<group rotation={[0, 0, -spin]}>
			<mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, side * 0.07]} castShadow>
				<cylinderGeometry args={[0.36, 0.36, 0.26, 32]} />
				<meshStandardMaterial color="#1B1D22" roughness={0.8} />
			</mesh>
			<mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, side * 0.2]}>
				<cylinderGeometry args={[0.25, 0.25, 0.02, 32]} />
				<meshStandardMaterial color="#3A3E47" roughness={0.5} />
			</mesh>
			{[0, 1, 2, 3, 4].map((k) => (
				<mesh key={k} rotation={[0, 0, (k * Math.PI * 2) / 5]} position={[0, 0, side * 0.215]}>
					<boxGeometry args={[0.08, 0.5, 0.03]} />
					<meshStandardMaterial color="#E8EBF0" metalness={0.3} roughness={0.3} />
				</mesh>
			))}
		</group>
	</group>
);

export const SportsCar: React.FC<{readonly spin: number; readonly thrust: number; readonly flicker: number}> = ({
	spin,
	thrust,
	flicker,
}) => {
	const gl = useThree((s) => s.gl);
	const env = useMemo(() => {
		const pmrem = new THREE.PMREMGenerator(gl);
		const {texture} = pmrem.fromScene(new RoomEnvironment(), 0.03);
		pmrem.dispose();
		return texture;
	}, [gl]);
	const root = useRef<THREE.Group>(null);
	// 차가 그려진 자리를 표시해 두어, 건물 너머로 비치는 경로가 차 위에 겹치지 않게 한다
	useLayoutEffect(() => {
		root.current?.traverse((o) => {
			if (!(o instanceof THREE.Mesh)) return;
			const m = o.material as THREE.Material;
			m.stencilWrite = true;
			m.stencilRef = 1;
			m.stencilZPass = THREE.ReplaceStencilOp;
		});
	});
	const body = useMemo(() => loft(BODY, 0.1), []);
	const cabin = useMemo(() => loft(CABIN, 0.2), []);
	const paint = (
		<meshPhysicalMaterial
			color="#E10B17"
			metalness={0.25}
			roughness={0.32}
			clearcoat={1}
			clearcoatRoughness={0.06}
			envMap={env}
			envMapIntensity={0.75}
			side={THREE.DoubleSide}
		/>
	);
	return (
		<group ref={root}>
			<mesh geometry={body} castShadow>
				{paint}
			</mesh>
			<mesh geometry={cabin} castShadow>
				<meshPhysicalMaterial color="#0C1220" metalness={0.4} roughness={0.08} envMap={env} envMapIntensity={1.1} side={THREE.DoubleSide} />
			</mesh>
			{/* 보닛 줄무늬 */}
			{[-1, 1].map((s) => (
				<mesh key={s} position={[1.52, 0.655, s * 0.14]} rotation={[0, 0, -0.235]}>
					<boxGeometry args={[0.95, 0.02, 0.11]} />
					<meshStandardMaterial color="#fff" roughness={0.4} />
				</mesh>
			))}
			{/* 옆 흡기구, 사이드미러, 전조등, 후미등 */}
			{[-1, 1].map((s) => (
				<group key={s}>
					<mesh position={[-0.72, 0.6, s * 0.955]} rotation={[0, 0, 0.35]}>
						<boxGeometry args={[0.42, 0.2, 0.05]} />
						<meshStandardMaterial color="#0B0D12" roughness={0.8} />
					</mesh>
					<mesh position={[0.62, 0.95, s * 0.86]} castShadow>
						<boxGeometry args={[0.14, 0.1, 0.2]} />
						{paint}
					</mesh>
					<mesh position={[1.88, 0.545, s * 0.62]} rotation={[0, s * 0.35, -0.42]}>
						<boxGeometry args={[0.36, 0.05, 0.2]} />
						<meshBasicMaterial color="#F6FBFF" />
					</mesh>
					<mesh position={[-2.17, 0.72, s * 0.52]}>
						<boxGeometry args={[0.1, 0.09, 0.46]} />
						<meshBasicMaterial color="#FF3B30" />
					</mesh>
					{/* 비행용 분사구와 불꽃 */}
					<mesh position={[-2.2, 0.45, s * 0.36]} rotation={[0, 0, Math.PI / 2]}>
						<cylinderGeometry args={[0.13, 0.15, 0.2, 20]} />
						<meshStandardMaterial color="#8A9099" metalness={0.4} roughness={0.3} />
					</mesh>
					{thrust > 0.01 ? (
						<>
							<mesh position={[-2.3 - 0.75 * thrust * flicker, 0.45, s * 0.36]} rotation={[0, 0, Math.PI / 2]} scale={[1, thrust * flicker, 1]}>
								<coneGeometry args={[0.13, 1.5, 20]} />
								<meshBasicMaterial color="#38A4FF" transparent opacity={0.75} />
							</mesh>
							<mesh position={[-2.3 - 0.35 * thrust * flicker, 0.45, s * 0.36]} rotation={[0, 0, Math.PI / 2]} scale={[1, thrust * flicker, 1]}>
								<coneGeometry args={[0.08, 0.7, 16]} />
								<meshBasicMaterial color="#EAF7FF" />
							</mesh>
						</>
					) : null}
					{/* 스포일러 기둥 */}
					<mesh position={[-1.92, 1.02, s * 0.55]}>
						<boxGeometry args={[0.16, 0.26, 0.05]} />
						<meshStandardMaterial color="#14171E" />
					</mesh>
				</group>
			))}
			<mesh position={[-2.0, 1.16, 0]} rotation={[0, 0, 0.12]} castShadow>
				<boxGeometry args={[0.42, 0.05, 1.86]} />
				{paint}
			</mesh>
			{/* 앞 공기 흡입구 */}
			<mesh position={[2.17, 0.3, 0]}>
				<boxGeometry args={[0.14, 0.1, 0.9]} />
				<meshStandardMaterial color="#0B0D12" />
			</mesh>
			{([1, -1] as const).flatMap((s) => [1.32, -1.38].map((x) => <Wheel key={`${s}${x}`} x={x} side={s} spin={spin} />))}
		</group>
	);
};
