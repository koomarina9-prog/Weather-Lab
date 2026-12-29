import {getLength, getPointAtLength} from '@remotion/paths';
import React from 'react';
import {Easing, interpolate, random, spring} from 'remotion';

// 모든 아이콘은 frame을 받아 움직인다(상위 모션 블러의 멈춤 설정에 영향받지 않게).
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const NAVY = '#0E1B2E';
const YELLOW = '#FFD43B';
const AMBER = '#F2A71B';
const BLUE = '#3D6BF5';

type IconProps = {readonly frame: number; readonly fps: number; readonly size: number};

// 구독 알림 종: 1.2초마다 울리고 소리 물결이 퍼진다
export const BellIcon: React.FC<IconProps> = ({frame, fps, size}) => {
	const t = (frame % Math.round(1.2 * fps)) / fps;
	const swing = Math.sin(t * Math.PI * 2 * 2.6) * 20 * Math.exp(-t * 2.6);
	const wave = interpolate(t, [0, 0.9], [0, 1], clamp);
	return (
		<svg width={size} height={size} viewBox="0 0 200 200" style={{display: 'block', overflow: 'visible'}}>
			{[-1, 1].map((side) =>
				[0, 1].map((k) => (
					<path
						key={`${side}${k}`}
						d={`M${100 + side * (72 + k * 20)} ${62 - k * 10} Q${100 + side * (90 + k * 24)} 92 ${100 + side * (72 + k * 20)} ${122 + k * 10}`}
						fill="none"
						stroke={BLUE}
						strokeWidth={9}
						strokeLinecap="round"
						opacity={interpolate(wave, [k * 0.25, k * 0.25 + 0.2, 1], [0, 1, 0], clamp)}
					/>
				)),
			)}
			<g transform={`rotate(${swing} 100 24)`}>
				<circle cx={100} cy={26} r={11} fill={AMBER} />
				<path d="M100 32 C64 32 52 62 52 92 C52 124 42 134 34 146 H166 C158 134 148 124 148 92 C148 62 136 32 100 32Z" fill={YELLOW} />
				<path d="M70 92 C70 72 76 58 88 50" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" opacity={0.8} />
				<g transform={`translate(${-swing * 0.7} 0)`}>
					<path d="M80 154 a20 20 0 0 0 40 0z" fill={AMBER} />
				</g>
			</g>
		</svg>
	);
};

// 구독자: 튀어 올라와 까딱이며 손을 흔든다
export const PersonIcon: React.FC<IconProps & {readonly color: string; readonly phase: number}> = ({
	frame,
	fps,
	size,
	color,
	phase,
}) => {
	const t = frame / fps + phase;
	const bob = Math.abs(Math.sin(t * Math.PI * 1.1)) * 9;
	const arm = -28 + Math.sin(t * Math.PI * 3) * 20;
	return (
		<svg width={size} height={size} viewBox="0 0 100 100" style={{display: 'block', overflow: 'visible'}}>
			<g transform={`translate(0 ${-bob})`}>
				<line
					x1={74}
					y1={74}
					x2={94}
					y2={50}
					stroke={color}
					strokeWidth={12}
					strokeLinecap="round"
					transform={`rotate(${arm + 28} 74 74)`}
				/>
				<circle cx={50} cy={30} r={20} fill={color} />
				<path d="M16 100 V88 C16 68 30 58 50 58 C70 58 84 68 84 88 V100Z" fill={color} />
			</g>
		</svg>
	);
};

// 추이선 끝을 따라 날아가는 종이비행기. SVG 안에서 쓴다
export const PaperPlane: React.FC<{
	readonly path: string;
	readonly progress: number;
	/** 0 → 1: 선 끝에서 화면 밖으로 날아간다 */
	readonly away: number;
	readonly frame: number;
}> = ({path, progress, away, frame}) => {
	const length = getLength(path);
	const at = (p: number) => getPointAtLength(path, Math.max(0, Math.min(0.9999, p)) * length) ?? {x: 0, y: 0};
	const pos = at(progress);
	// 앞뒤를 넓게 봐서 꺾이는 곳에서도 부드럽게 돈다
	const a = at(progress - 0.05);
	const b = at(progress + 0.05);
	const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
	const hover = Math.sin(frame / 5) * 4;
	return (
		<g transform={`translate(${pos.x + away * 420} ${pos.y - 6 + hover - away * 260}) rotate(${angle - away * 8}) scale(1.25)`}>
			<path d="M46 0 L-34 -32 L-18 0Z" fill="#fff" stroke={NAVY} strokeWidth={4} strokeLinejoin="round" />
			<path d="M46 0 L-34 32 L-18 0Z" fill="#B9CBFF" stroke={NAVY} strokeWidth={4} strokeLinejoin="round" />
		</g>
	);
};

// 1위 막대 위로 떨어져 튕기는 왕관
export const CrownIcon: React.FC<IconProps> = ({frame, fps, size}) => {
	const drop = spring({frame, fps, config: {damping: 9, stiffness: 120}});
	const glint = (frame % Math.round(1.1 * fps)) / Math.round(1.1 * fps);
	return (
		<svg
			width={size}
			height={size * 0.75}
			viewBox="0 0 120 90"
			style={{
				display: 'block',
				overflow: 'visible',
				opacity: interpolate(frame, [0, 4], [0, 1], clamp),
				translate: `0 ${interpolate(drop, [0, 1], [-190, 0])}px`,
				rotate: `${interpolate(drop, [0, 1], [-35, 0]) + Math.sin(frame / 7) * 4}deg`,
			}}
		>
			<path d="M12 78 L4 24 L36 46 L60 8 L84 46 L116 24 L108 78Z" fill={YELLOW} stroke={AMBER} strokeWidth={5} strokeLinejoin="round" />
			<circle cx={60} cy={60} r={8} fill="#E0423A" />
			<circle cx={32} cy={62} r={5} fill={BLUE} />
			<circle cx={88} cy={62} r={5} fill={BLUE} />
			<Sparkle x={104} y={8} size={18 * Math.sin(glint * Math.PI)} />
		</svg>
	);
};

const Sparkle: React.FC<{readonly x: number; readonly y: number; readonly size: number}> = ({x, y, size: s}) => (
	<path
		d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z`}
		fill="#fff"
	/>
);

// 트로피: 통통 튀며 등장해 좌우로 흔들리고 반짝인다
export const TrophyIcon: React.FC<IconProps> = ({frame, fps, size}) => {
	const pop = spring({frame, fps, config: {damping: 9, stiffness: 110}});
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 240 240"
			style={{
				display: 'block',
				overflow: 'visible',
				transformOrigin: '50% 95%',
				scale: String(pop),
				rotate: `${Math.sin(frame / 6) * 5}deg`,
			}}
		>
			<path d="M66 50 H28 C28 96 46 116 78 118 M174 50 H212 C212 96 194 116 162 118" fill="none" stroke={AMBER} strokeWidth={15} strokeLinecap="round" />
			<path d="M58 26 H182 C182 100 164 144 120 148 C76 144 58 100 58 26Z" fill={YELLOW} />
			<path d="M78 44 C78 84 84 108 98 122" fill="none" stroke="#fff" strokeWidth={10} strokeLinecap="round" opacity={0.75} />
			<path d="M106 144 H134 V178 H106Z" fill={AMBER} />
			<rect x={74} y={176} width={92} height={18} rx={5} fill={YELLOW} />
			<rect x={58} y={194} width={124} height={34} rx={6} fill={BLUE} />
			<text x={122} y={110} textAnchor="middle" fontSize={78} fontWeight={900} fill={NAVY}>
				1
			</text>
			{[
				[204, 18, 0],
				[34, 24, 9],
				[208, 150, 17],
			].map(([x, y, d]) => (
				<Sparkle key={d} x={x} y={y} size={24 * Math.max(0, Math.sin((frame - d) / 5))} />
			))}
		</svg>
	);
};

// 한 점에서 터져 나오는 선. 강조 숫자가 꽂히는 순간에 쓴다
export const Burst: React.FC<{
	readonly frame: number;
	readonly radius: number;
	readonly color: string;
}> = ({frame, radius, color}) => {
	const p = interpolate(frame, [0, 14], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
	if (frame < 0 || p >= 1) {
		return null;
	}
	return (
		<svg width={2} height={2} style={{position: 'absolute', overflow: 'visible'}}>
			{Array.from({length: 12}, (_, i) => {
				const a = (i / 12) * Math.PI * 2;
				const from = radius * (0.65 + p * 0.5);
				const to = from + radius * 0.3 * (1 - p);
				return (
					<line
						key={i}
						x1={Math.cos(a) * from}
						y1={Math.sin(a) * from}
						x2={Math.cos(a) * to}
						y2={Math.sin(a) * to}
						stroke={color}
						strokeWidth={8}
						strokeLinecap="round"
					/>
				);
			})}
		</svg>
	);
};

export const Confetti: React.FC<{readonly frame: number; readonly x: number; readonly y: number}> = ({frame, x, y}) => {
	if (frame < 0) {
		return null;
	}
	return (
		<svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0}}>
			{Array.from({length: 46}, (_, i) => {
				const angle = -Math.PI / 2 + (random(`a${i}`) - 0.5) * 2.5;
				const speed = 15 + random(`s${i}`) * 23;
				const px = x + Math.cos(angle) * speed * frame * 0.8;
				const py = y + Math.sin(angle) * speed * frame + 0.42 * frame * frame;
				return (
					<rect
						key={i}
						x={-9}
						y={-6}
						width={18}
						height={12}
						rx={2}
						fill={[YELLOW, BLUE, '#fff', '#FF6A5E'][i % 4]}
						transform={`translate(${px} ${py}) rotate(${frame * (6 + random(`r${i}`) * 12)}) scale(1 ${Math.cos(frame / 3 + i)})`}
					/>
				);
			})}
		</svg>
	);
};
