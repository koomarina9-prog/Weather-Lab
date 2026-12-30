import {useThree} from '@react-three/fiber';
import React, {useMemo} from 'react';
import * as THREE from 'three';

// 버스 실내. 눈높이가 원점이고 -z가 앞쪽이다 (1 = 1m)
const FLOOR = -1.62;
const WALL = 1.2;

const Lens: React.FC<{readonly yaw: number; readonly pitch: number; readonly fov: number}> = ({yaw, pitch, fov}) => {
	const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
	camera.position.set(0, 0, 0);
	camera.rotation.set(pitch, yaw, 0, 'YXZ');
	camera.fov = fov;
	camera.near = 0.05;
	camera.far = 40;
	camera.updateProjectionMatrix();
	camera.updateMatrixWorld();
	return null;
};

const Box: React.FC<{readonly at: [number, number, number]; readonly size: [number, number, number]; readonly color: string; readonly turn?: [number, number, number]}> = ({at, size, color, turn}) => (
	<mesh position={at} rotation={turn} castShadow receiveShadow>
		<boxGeometry args={size} />
		<meshStandardMaterial color={color} roughness={0.7} />
	</mesh>
);

const Pole: React.FC<{readonly from: [number, number, number]; readonly to: [number, number, number]; readonly color?: string; readonly r?: number}> = ({from, to, color = '#F2B21B', r = 0.018}) => {
	const a = new THREE.Vector3(...from);
	const b = new THREE.Vector3(...to);
	const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
	return (
		<mesh position={a.clone().add(b).multiplyScalar(0.5)} quaternion={q} castShadow>
			<cylinderGeometry args={[r, r, a.distanceTo(b), 14]} />
			<meshStandardMaterial color={color} roughness={0.35} metalness={0.2} />
		</mesh>
	);
};

const led = (label: string, name: string) => {
	const c = document.createElement('canvas');
	c.width = 1536;
	c.height = 200;
	const g = c.getContext('2d') as CanvasRenderingContext2D;
	g.fillStyle = '#0B0D0E';
	g.fillRect(0, 0, 1536, 200);
	g.textBaseline = 'middle';
	g.textAlign = 'left';
	g.font = '900 78px "Noto Sans KR"';
	g.fillStyle = '#58E08A';
	g.fillText(label, 40, 104);
	const w = g.measureText(label).width + 76;
	let size = 92;
	do {
		size -= 4;
		g.font = `900 ${size}px "Noto Sans KR"`;
	} while (g.measureText(name).width > 1500 - w);
	g.fillStyle = '#FFB23A';
	g.fillText(name, w, 104);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 16;
	return t;
};

export const Cabin: React.FC<{
	readonly yaw: number;
	readonly pitch: number;
	readonly fov: number;
	/** 손잡이가 기우는 정도: [앞뒤, 좌우] */
	readonly sway: readonly [number, number];
	readonly steer: number;
	readonly label: string;
	readonly name: string;
	readonly dusk: number;
}> = ({yaw, pitch, fov, sway, steer, label, name, dusk}) => {
	const sign = useMemo(() => led(label, name), [label, name]);
	const F = -2.75; // 앞유리
	return (
		<>
			<Lens yaw={yaw} pitch={pitch} fov={fov} />
			<ambientLight intensity={1.5 - dusk * 0.75} color={new THREE.Color('#EAF1F7').lerp(new THREE.Color('#F0D2C6'), dusk)} />
			<directionalLight position={[-3, 3.4, -5]} intensity={2.1 - dusk * 0.5} color={new THREE.Color('#FFE2B4').lerp(new THREE.Color('#FF9350'), dusk)} />
			<pointLight position={[0, 0.55, -1]} intensity={1.1} distance={5} color="#FFFFFF" />

			{/* 바닥과 천장 */}
			<Box at={[0, FLOOR - 0.03, -0.6]} size={[2.4, 0.06, 4.6]} color="#6F767B" />
			<Box at={[0, 0.8, -0.7]} size={[2.5, 0.08, 4.3]} color="#E9EAE6" />
			<mesh position={[0, 0.752, -0.8]} rotation={[Math.PI / 2, 0, 0]}>
				<planeGeometry args={[0.34, 3.4]} />
				<meshBasicMaterial color="#FFFDF4" />
			</mesh>

			{/* 앞유리 테두리와 전광판 */}
			<Box at={[0, 0.62, F]} size={[2.5, 0.34, 0.16]} color="#D8DAD7" />
			<mesh position={[0, 0.555, F + 0.085]}>
				<planeGeometry args={[1.5, 0.195]} />
				<meshBasicMaterial map={sign} />
			</mesh>
			<Box at={[-WALL, -0.35, F]} size={[0.13, 2.1, 0.16]} color="#40474D" />
			<Box at={[WALL, -0.35, F]} size={[0.13, 2.1, 0.16]} color="#40474D" />
			<Box at={[0.02, -0.4, F - 0.01]} size={[0.035, 1.75, 0.05]} color="#2B3035" />

			{/* 계기판과 운전대 */}
			<Box at={[0, -1.18, F + 0.1]} size={[2.4, 0.9, 0.42]} color="#33393F" />
			<Box at={[-0.6, -0.82, F + 0.36]} size={[0.95, 0.24, 0.3]} color="#23282D" turn={[-0.35, 0, 0]} />
			<group position={[-0.6, -0.67, F + 0.58]} rotation={[-0.95, 0, 0]}>
				<group rotation={[0, 0, steer]}>
					<mesh>
						<torusGeometry args={[0.24, 0.02, 12, 40]} />
						<meshStandardMaterial color="#15181A" roughness={0.6} />
					</mesh>
					<mesh>
						<boxGeometry args={[0.46, 0.045, 0.02]} />
						<meshStandardMaterial color="#1E2225" />
					</mesh>
				</group>
			</group>

			{/* 운전석과 기사님 뒷모습 */}
			<Box at={[-0.6, -0.95, -1.62]} size={[0.5, 0.86, 0.13]} color="#2E4468" turn={[0.08, 0, 0]} />
			<mesh position={[-0.6, -0.62, -1.82]} scale={[1, 1, 0.62]}>
				<capsuleGeometry args={[0.2, 0.34, 6, 18]} />
				<meshStandardMaterial color="#5C88B8" roughness={0.85} />
			</mesh>
			<mesh position={[-0.6, -0.16, -1.86]}>
				<sphereGeometry args={[0.105, 24, 18]} />
				<meshStandardMaterial color="#DDB08E" roughness={0.8} />
			</mesh>
			<mesh position={[-0.6, -0.12, -1.855]} scale={[1, 0.95, 1.02]}>
				<sphereGeometry args={[0.114, 24, 18]} />
				<meshStandardMaterial color="#231E1B" roughness={0.95} />
			</mesh>
			{[-1, 1].map((k) => (
				<mesh key={k} position={[-0.6 + k * 0.23, -0.55, -2.02]} rotation={[-1.15, 0, k * -0.12]}>
					<capsuleGeometry args={[0.05, 0.36, 4, 12]} />
					<meshStandardMaterial color="#5C88B8" roughness={0.85} />
				</mesh>
			))}
			<mesh position={[-0.62, -0.5, -1.38]}>
				<boxGeometry args={[1, 0.62, 0.02]} />
				<meshStandardMaterial color="#D7E6EC" transparent opacity={0.16} depthWrite={false} />
			</mesh>
			<Box at={[-0.62, -1.2, -1.38]} size={[1, 0.8, 0.04]} color="#C9CCCB" />

			{/* 왼쪽 벽과 창틀 */}
			<Box at={[-WALL, -1.18, -0.6]} size={[0.07, 0.95, 4.2]} color="#D6D8D5" />
			<Box at={[-WALL, 0.55, -0.6]} size={[0.08, 0.44, 4.2]} color="#E2E3DF" />
			{[-1.4, 0.1].map((z) => (
				<Box key={z} at={[-WALL, -0.2, z]} size={[0.06, 1.2, 0.09]} color="#3E454B" />
			))}
			{/* 오른쪽: 앞문, 창 */}
			<Box at={[WALL, -1.18, 0.1]} size={[0.07, 0.95, 2.8]} color="#D6D8D5" />
			<Box at={[WALL, 0.55, -0.6]} size={[0.08, 0.44, 4.2]} color="#E2E3DF" />
			{[-1.32, 0.1].map((z) => (
				<Box key={z} at={[WALL, -0.4, z]} size={[0.07, 1.7, 0.1]} color="#3E454B" />
			))}
			<Box at={[WALL, -0.65, -2.02]} size={[0.05, 2.2, 0.05]} color="#3E454B" />
			<mesh position={[WALL, -0.65, -2.0]}>
				<boxGeometry args={[0.02, 2, 1.3]} />
				<meshStandardMaterial color="#BFD6E0" transparent opacity={0.12} depthWrite={false} />
			</mesh>

			{/* 손잡이 봉 */}
			<Pole from={[-0.72, 0.52, F + 0.25]} to={[-0.72, 0.52, 1.2]} r={0.016} />
			<Pole from={[0.68, 0.52, F + 0.25]} to={[0.68, 0.52, 1.2]} r={0.016} />
			<Pole from={[0.66, FLOOR, -1.32]} to={[0.66, 0.78, -1.32]} />
			<Pole from={[-0.5, FLOOR, -1.38]} to={[-0.5, 0.78, -1.38]} />
			<Pole from={[0.66, -0.75, -1.32]} to={[WALL, -0.75, -1.32]} />
			{[-1.9, -1.55, -1.2, -0.85].flatMap((z) =>
				[-0.72, 0.68].map((x) => (
					<group key={`${x}${z}`} position={[x, 0.52, z]} rotation={[sway[0], 0, sway[1]]}>
						<mesh position={[0, -0.08, 0]}>
							<boxGeometry args={[0.026, 0.16, 0.008]} />
							<meshStandardMaterial color="#5B636A" />
						</mesh>
						<mesh position={[0, -0.205, 0]}>
							<torusGeometry args={[0.05, 0.011, 10, 28]} />
							<meshStandardMaterial color="#F6F4EC" roughness={0.4} />
						</mesh>
					</group>
				)),
			)}

			{/* 교통카드 단말기 */}
			<Box at={[0.36, -0.95, -2.12]} size={[0.05, 1.3, 0.05]} color="#8B9298" />
			<Box at={[0.36, -0.4, -2.1]} size={[0.2, 0.28, 0.09]} color="#25407C" turn={[-0.25, 0, 0]} />
			<mesh position={[0.36, -0.37, -2.045]} rotation={[-0.25, 0, 0]}>
				<planeGeometry args={[0.15, 0.1]} />
				<meshBasicMaterial color="#9FE8B6" />
			</mesh>

			{/* 바로 앞자리 등받이 */}
			<Box at={[0.86, -1.02, -0.92]} size={[0.46, 0.78, 0.09]} color="#2F6CB3" turn={[0.12, 0, 0]} />
			<Pole from={[0.66, -0.6, -0.9]} to={[1.06, -0.6, -0.9]} r={0.02} />
		</>
	);
};

/** 창가 자리에서 창밖을 본다. side: 1 = 오른쪽 창, -1 = 왼쪽 창 (앞쪽이 화면의 왼쪽 / 오른쪽) */
export const WindowSeat: React.FC<{readonly side: 1 | -1; readonly fov: number; readonly dusk: number; readonly bob: number}> = ({side, fov, dusk, bob}) => {
	const f = -side; // 화면에서 버스 앞쪽 방향
	const shine = useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 512;
		c.height = 256;
		const g = c.getContext('2d') as CanvasRenderingContext2D;
		for (const [x, w, a] of [[60, 70, 0.16], [165, 22, 0.12], [380, 46, 0.1]]) {
			const s = g.createLinearGradient(x, 0, x + w + 90, 0);
			s.addColorStop(0, 'rgba(255,255,255,0)');
			s.addColorStop(0.5, `rgba(255,255,255,${a})`);
			s.addColorStop(1, 'rgba(255,255,255,0)');
			g.fillStyle = s;
			g.beginPath();
			g.moveTo(x + 90, 0);
			g.lineTo(x + w + 90, 0);
			g.lineTo(x + w, 256);
			g.lineTo(x, 256);
			g.fill();
		}
		return new THREE.CanvasTexture(c);
	}, []);
	return (
		<>
			<Lens yaw={0} pitch={-0.02} fov={fov} />
			<ambientLight intensity={1.15 - dusk * 0.5} color={new THREE.Color('#EAF1F7').lerp(new THREE.Color('#EBC9C0'), dusk)} />
			<directionalLight position={[f * 2, 2.4, -4]} intensity={2.2 - dusk * 0.4} color={new THREE.Color('#FFE2B4').lerp(new THREE.Color('#FF9350'), dusk)} />
			<pointLight position={[0, 0.7, 0.5]} intensity={0.9} distance={4} />
			<group position={[0, 0.14 + bob, -0.35]}>
				{/* 창틀 */}
				<Box at={[0, -0.86, -0.92]} size={[4.4, 0.8, 0.12]} color="#CFD2CF" />
				<Box at={[0, -0.475, -0.86]} size={[4.4, 0.05, 0.2]} color="#5B636A" />
				<Box at={[0, 0.7, -0.92]} size={[4.4, 0.6, 0.12]} color="#DDDED9" />
				<Box at={[0, 0.39, -0.88]} size={[4.4, 0.04, 0.12]} color="#3A4147" />
				<Box at={[f * 1.02, 0.03, -0.92]} size={[0.13, 1.2, 0.12]} color="#3A4147" />
				<Box at={[-f * 1.18, 0.03, -0.92]} size={[0.13, 1.2, 0.12]} color="#3A4147" />
				<mesh position={[-f * 0.08, -0.04, -0.9]}>
					<planeGeometry args={[2.1, 0.84]} />
					<meshBasicMaterial map={shine} transparent depthWrite={false} />
				</mesh>
				{/* 하차벨과 앞자리 */}
				<Box at={[f * 1.02, 0.1, -0.84]} size={[0.09, 0.13, 0.05]} color="#E9EAE6" />
				<mesh position={[f * 1.02, 0.1, -0.81]} rotation={[Math.PI / 2, 0, 0]}>
					<cylinderGeometry args={[0.027, 0.027, 0.02, 24]} />
					<meshBasicMaterial color="#E5402E" />
				</mesh>
				<Box at={[f * 0.8, -0.62, -0.62]} size={[0.11, 0.8, 0.46]} color="#2F6CB3" turn={[0, 0, f * -0.12]} />
				<Pole from={[f * 0.76, -0.2, -0.82]} to={[f * 0.76, -0.2, -0.42]} r={0.02} />
			</group>
		</>
	);
};
