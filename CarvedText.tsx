import React, {useId} from 'react';
import {Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';

const FLOOR = {
	light: {top: '#D3E0F5', bottom: '#FFFFFF', shadow: '#0A1428', edge: '#86A6DC'},
	red: {top: '#F0483E', bottom: '#FF7468', shadow: '#33060A', edge: '#E58A8A'},
} as const;

// 판을 글자 모양으로 파낸 듯한 음각 타이틀.
// 남색 판을 파내면 밝은 바닥이 드러난다. 왼쪽 위에서 빛이 들어와 위·왼쪽 벽의 그림자가 바닥에 떨어진다.
export const CarvedText: React.FC<{
	readonly text: string;
	readonly size: number;
	readonly fontFamily: string;
	readonly letterSpacing?: number;
	readonly lineHeight?: number;
	readonly tone?: keyof typeof FLOOR;
	/** 파이기 시작하는 시점(초) */
	readonly delay?: number;
}> = ({
	text,
	size,
	fontFamily,
	letterSpacing = 0,
	lineHeight = 1.18,
	tone = 'light',
	delay = 0,
}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const id = useId().replace(/[^a-zA-Z0-9]/g, '');
	const local = frame - Math.round(delay * fps);
	const cut = spring({frame: local, fps, config: {damping: 16, stiffness: 95}});
	const open = interpolate(local, [0, 0.3 * fps], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
		easing: Easing.out(Easing.quad),
	});
	// 빛이 천천히 돌면서 그림자 방향이 조금씩 바뀐다
	const angle = interpolate(local, [0, 5 * fps], [72, 38], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
		easing: Easing.out(Easing.cubic),
	});
	// 작은 글자는 획이 가늘어 얕게 파야 읽힌다
	const small = interpolate(size, [40, 180], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const depth = size * interpolate(small, [0, 1], [0.022, 0.05]) * cut;
	const dx = Math.cos((angle * Math.PI) / 180) * depth;
	const dy = Math.sin((angle * Math.PI) / 180) * depth;
	const width = text.length * size * 1.05 + size;
	const height = size * lineHeight;
	const baseline = height / 2 + size * 0.436;

	return (
		<svg
			width={width}
			height={height}
			style={{display: 'block', overflow: 'visible'}}
			role="img"
			aria-label={text}
		>
			<defs>
				<linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor={FLOOR[tone].top} />
					<stop offset="1" stopColor={FLOOR[tone].bottom} />
				</linearGradient>
				<filter
					id={`${id}c`}
					filterUnits="userSpaceOnUse"
					x={-size * 0.3}
					y={-size * 0.3}
					width={width + size * 0.6}
					height={height + size * 0.6}
					colorInterpolationFilters="sRGB"
				>
					<feFlood floodColor={FLOOR[tone].shadow} result="ink" />
					<feComposite in="ink" in2="SourceAlpha" operator="out" result="plate" />
					{/* 벽: 또렷한 짙은 면 */}
					<feOffset in="plate" dx={dx * 0.8} dy={dy * 0.8} result="wallShift" />
					<feGaussianBlur in="wallShift" stdDeviation={size * 0.006} result="wall" />
					{/* 바닥에 번지는 그림자 */}
					<feOffset in="plate" dx={dx * 2.1} dy={dy * 2.1} result="softShift" />
					<feGaussianBlur in="softShift" stdDeviation={Math.max(0.01, size * interpolate(small, [0, 1], [0.016, 0.034]) * cut)} result="softBlur" />
					<feComponentTransfer in="softBlur" result="soft">
						<feFuncA type="linear" slope={interpolate(small, [0, 1], [0.4, 0.6])} />
					</feComponentTransfer>
					<feComponentTransfer in="wall" result="wallTone">
						<feFuncA type="linear" slope={0.82} />
					</feComponentTransfer>
					<feMerge result="stack">
						<feMergeNode in="SourceGraphic" />
						<feMergeNode in="soft" />
						<feMergeNode in="wallTone" />
					</feMerge>
					<feComposite in="stack" in2="SourceAlpha" operator="in" result="hole" />
					{/* 판의 잘린 테두리에 맺힌 빛. 남색 판과 어두운 벽을 구분해 준다 */}
					<feMorphology in="SourceAlpha" operator="dilate" radius={Math.max(1.2, size * 0.0075) * Math.min(1, cut)} result="grown" />
					<feComposite in="grown" in2="SourceAlpha" operator="out" result="rimShape" />
					<feFlood floodColor={FLOOR[tone].edge} floodOpacity={0.85} result="rimColor" />
					<feComposite in="rimColor" in2="rimShape" operator="in" result="rim" />
					<feMerge>
						<feMergeNode in="rim" />
						<feMergeNode in="hole" />
					</feMerge>
				</filter>
			</defs>
			<text
				x={0}
				y={baseline}
				fontFamily={fontFamily}
				fontSize={size}
				fontWeight={900}
				letterSpacing={letterSpacing}
				fill={`url(#${id}f)`}
				filter={`url(#${id}c)`}
				opacity={open}
			>
				{text}
			</text>
		</svg>
	);
};
