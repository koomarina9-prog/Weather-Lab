import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const SIGN_FRAMES = 62; // 약 2초
export const SIGN_OVERLAP = 12; // 마지막에 다음 장면과 겹치는 구간

// 사진을 2576×1148 좌표로 보고 화면에 꽉 차게 맞춘다. 표지판 기둥이 가운데에 온다
const PHOTO = {width: 2576, height: 1148};
const FIT = 1080 / PHOTO.height;
const LEFT = 960 - 1318 * FIT;

const SignText: React.FC<{readonly text: string; readonly x: number; readonly y: number; readonly from: number}> = ({
	text,
	x,
	y,
	from,
}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	return (
		<div
			style={{
				position: 'absolute',
				left: x,
				top: y,
				translate: '-50% -50%',
				display: 'flex',
				fontSize: 178,
				fontWeight: 900,
				lineHeight: 1,
				letterSpacing: 4,
				color: '#17191F',
			}}
		>
			{[...text].map((char, i) => {
				const p = spring({frame: frame - from - i * 2, fps, config: {damping: 13, stiffness: 190}});
				return (
					<span
						key={i}
						style={{
							display: 'inline-block',
							opacity: Math.min(1, p * 2),
							scale: String(interpolate(p, [0, 1], [1.7, 1])),
						}}
					>
						{char}
					</span>
				);
			})}
		</div>
	);
};

export const SignIntro: React.FC<{readonly photo: string; readonly start: string; readonly end: string}> = ({
	photo,
	start,
	end,
}) => {
	const frame = useCurrentFrame();
	// 천천히 다가가다가 끝에서 표지판 사이로 빨려 들어간다
	const dive = interpolate(frame, [SIGN_FRAMES - 16, SIGN_FRAMES], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
	const zoom = interpolate(frame, [0, SIGN_FRAMES], [1, 1.07], clamp) + dive * 1.1;
	return (
		<AbsoluteFill
			style={{
				overflow: 'hidden',
				opacity: interpolate(frame, [SIGN_FRAMES - SIGN_OVERLAP, SIGN_FRAMES - 1], [1, 0], clamp),
				filter: dive > 0 ? `blur(${dive * 10}px)` : undefined,
			}}
		>
			<AbsoluteFill style={{scale: String(zoom), transformOrigin: '50% 56%'}}>
				<div
					style={{
						position: 'absolute',
						left: LEFT,
						top: 0,
						width: PHOTO.width,
						height: PHOTO.height,
						scale: String(FIT),
						transformOrigin: '0 0',
						whiteSpace: 'nowrap',
					}}
				>
					<Img src={staticFile(photo)} style={{position: 'absolute', width: '100%', height: '100%'}} />
					<SignText text={start} x={1235} y={434} from={4} />
					<SignText text={end} x={1395} y={766} from={12} />
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
