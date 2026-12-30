import React from 'react';
import {AbsoluteFill, CanvasImage, Easing, Img, Interactive, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Audio, Video} from '@remotion/media';
import {loadFont as loadBodoni} from '@remotion/google-fonts/BodoniModa';
import {loadFont as loadMyeongjo} from '@remotion/google-fonts/NanumMyeongjo';
import {AttiFilm, Closing, type AttiFilmProps} from './AttiFilm';

const {fontFamily: BODONI} = loadBodoni('normal', {weights: ['700'], subsets: ['latin']});
const {fontFamily: MYEONGJO} = loadMyeongjo('normal', {weights: ['700', '800'], ignoreTooManyRequestsWarning: true});
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const HEART = 'M50 88C20 66 6 48 6 30C6 16 17 7 29 7C38 7 46 12 50 20C54 12 62 7 71 7C83 7 94 16 94 30C94 48 80 66 50 88Z';

export type AttiSocialProps = AttiFilmProps & {
	/** 배경음악 파일(public 기준). 비우면 음악 없음 */
	music?: string;
	/** 실제 좋아요 수. 0이면 숫자를 보여주지 않는다 */
	likes: number;
	/** 공식 사이트 주소. 비어 있으면 주소 줄을 보여주지 않는다 */
	siteUrl: string;
};

const PERFUMES = [
	{id: 'sunflower', en: 'SUNFLOWER', ko: '열정', tint: '#F6DDA4'},
	{id: 'water-lily', en: 'WATER LILY', ko: '평온', tint: '#CFD3F0'},
	{id: 'plum-blossom', en: 'PLUM BLOSSOM', ko: '우아함', tint: '#F3C9D6'},
];

// 1. 좋아요: 향수 목록이 지나가며 하트가 차례로 켜진다
const Likes: React.FC<{likes: number}> = ({likes}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const scroll = interpolate(frame, [0, 96], [0, 7.15], {easing: Easing.bezier(0.2, 0.5, 0.2, 1), ...clamp});
	const beat = spring({frame: frame - 14, fps, config: {damping: 9, stiffness: 140}});
	return (
		<AbsoluteFill style={{background: '#F7F0E4', overflow: 'hidden'}}>
			<div style={{position: 'absolute', left: 960, top: 0, width: 900, height: 1080, perspective: 1500}}>
				<div style={{position: 'absolute', inset: 0, transform: 'rotateY(-16deg) rotateX(5deg) rotateZ(2deg)'}}>
					{Array.from({length: 11}, (_, i) => {
						const p = PERFUMES[i % 3], y = 450 + (i - scroll) * 214, on = interpolate(scroll - i, [-0.9, -0.35], [0, 1], clamp), far = Math.abs(y - 450);
						return (
							<div key={i} style={{position: 'absolute', left: 40, top: y, width: 800, height: 186, borderRadius: 30, background: '#FFFFFF', boxShadow: '0 20px 46px rgba(90,56,20,.16)', display: 'flex', alignItems: 'center', opacity: interpolate(far, [330, 640], [1, 0.12], clamp)}}>
								<div style={{width: 206, height: 186, borderRadius: '30px 0 0 30px', background: p.tint, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
									<CanvasImage src={staticFile(`atti/bottle-${p.id}.png`)} width={168} height={142} fit="contain" />
								</div>
								<div style={{marginLeft: 36, flex: 1}}>
									<div style={{fontFamily: BODONI, fontWeight: 700, fontSize: 40, color: '#3A2413'}}>{p.en}</div>
									<div style={{fontFamily: MYEONGJO, fontWeight: 700, fontSize: 34, color: '#7A5A36', marginTop: 6}}>{p.ko}</div>
								</div>
								<svg width="78" height="74" viewBox="0 0 100 95" style={{marginRight: 44, scale: String(1 + Math.sin(on * Math.PI) * 0.45)}}>
									<path d={HEART} fill={on > 0.4 ? '#D8344F' : 'none'} stroke={on > 0.4 ? '#D8344F' : '#C9B699'} strokeWidth="7" />
								</svg>
							</div>
						);
					})}
				</div>
			</div>
			<svg width="150" height="142" viewBox="0 0 100 95" style={{position: 'absolute', left: 126, top: 250, scale: String(beat * (1 + 0.07 * Math.max(0, Math.sin(frame / 5))))}}>
				<path d={HEART} fill="#D8344F" />
			</svg>
			<Interactive.Div name="좋아요 문구" style={{position: 'absolute', left: 120, top: 420, fontFamily: MYEONGJO, fontWeight: 800, fontSize: 104, lineHeight: 1.3, color: '#3A2413', whiteSpace: 'pre', opacity: interpolate(frame, [8, 20], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [8, 28], ['0px 36px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				{'마음에 드는 향기에\n좋아요'}
			</Interactive.Div>
			{likes > 0 && (
				<Interactive.Div name="좋아요 수" style={{position: 'absolute', left: 122, top: 730, fontFamily: BODONI, fontWeight: 700, fontSize: 150, color: '#D8344F', whiteSpace: 'nowrap', opacity: interpolate(frame, [18, 28], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
					{Math.round(likes * interpolate(frame, [18, 78], [0, 1], {easing: Easing.out(Easing.cubic), ...clamp})).toLocaleString('ko-KR')}
				</Interactive.Div>
			)}
		</AbsoluteFill>
	);
};

// 2. 광고 모델: 하트 선이 그려진 뒤 동그란 명화가 하나씩 또렷해지고, 모델이 그 앞으로 걸어 나온다
const MODELS = [
	{id: 'sunflower', x: 390, head: 0.46, glow: 'rgba(255,180,60,.42)'},
	{id: 'water-lily', x: 960, head: 0.49, glow: 'rgba(150,160,255,.42)'},
	{id: 'plum-blossom', x: 1530, head: 0.5, glow: 'rgba(255,140,175,.42)'},
];
const Models: React.FC = () => {
	const frame = useCurrentFrame();
	const W = 660, D = 500;
	return (
		<AbsoluteFill style={{background: 'radial-gradient(circle at 50% 45%, #3D2C24, #15100D 78%)', overflow: 'hidden'}}>
			<svg width="64" height="61" viewBox="0 0 100 95" style={{position: 'absolute', left: 928, top: 32}}>
				<path d={HEART} pathLength={1} fill={`rgba(255,201,120,${interpolate(frame, [16, 26], [0, 1], clamp)})`} stroke="#FFC978" strokeWidth="6" strokeDasharray="1" strokeDashoffset={interpolate(frame, [2, 18], [1, 0], clamp)} />
			</svg>
			<Interactive.Div name="모델 제목" style={{position: 'absolute', left: 0, top: 98, width: 1920, textAlign: 'center', fontFamily: MYEONGJO, fontWeight: 800, fontSize: 78, color: '#FFF3DF', opacity: interpolate(frame, [6, 18], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [6, 26], ['0px 30px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				향기를 입은 모델
			</Interactive.Div>
			{MODELS.map((m, i) => {
				const t0 = 14 + i * 9, p = PERFUMES[i];
				const c = interpolate(frame, [t0, t0 + 16], [0, 1], {easing: Easing.out(Easing.cubic), ...clamp});
				const t = interpolate(frame, [t0 + 8, t0 + 30], [0, 1], {easing: Easing.out(Easing.cubic), ...clamp});
				return (
					<div key={m.id} style={{position: 'absolute', left: m.x - W / 2, top: 0, width: W, height: 1080}}>
						<div style={{position: 'absolute', left: -60, right: -60, top: 230, height: 780, background: `radial-gradient(closest-side, ${m.glow}, transparent)`, opacity: c}} />
						<div style={{position: 'absolute', left: (W - D) / 2, top: 350, width: D, height: D, borderRadius: D, overflow: 'hidden', border: '7px solid #E0B263', boxSizing: 'border-box', opacity: c, filter: `blur(${(1 - c) * 16}px)`, scale: String(0.8 + 0.2 * c)}}>
							<Img src={staticFile(`atti/art-${m.id}.jpg`)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: m.id === 'water-lily' ? '50% 85%' : '50% 12%', filter: 'brightness(.6)'}} />
						</div>
						<div style={{position: 'absolute', left: 0, top: 0, width: W, height: 905, overflow: 'hidden', maskImage: 'linear-gradient(#000 84%, transparent 99%)'}}>
							<Img src={staticFile(`atti/model-${m.id}.png`)} style={{position: 'absolute', width: W, left: W * (0.5 - m.head), top: 222, opacity: t, filter: `blur(${(1 - t) * 14}px)`, translate: `0px ${(1 - t) * 90}px`, scale: String(interpolate(frame, [t0, 140], [1, 1.035], clamp)), transformOrigin: '50% 20%'}} />
						</div>
						<div style={{position: 'absolute', left: 0, right: 0, top: 892, textAlign: 'center', whiteSpace: 'nowrap', opacity: t}}>
							<div style={{fontFamily: BODONI, fontWeight: 700, fontSize: 48, color: '#FFE3B0'}}>{p.en}</div>
							<div style={{fontFamily: MYEONGJO, fontWeight: 700, fontSize: 40, color: '#FFFFFF', marginTop: 2}}>{p.ko}</div>
						</div>
					</div>
				);
			})}
			<Interactive.Div name="광고 연출 예시 표시" style={{position: 'absolute', left: 1610, top: 48, width: 262, height: 62, borderRadius: 31, border: '2px solid #FFE3B0', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MYEONGJO, fontWeight: 700, fontSize: 32, color: '#FFE3B0', whiteSpace: 'nowrap'}}>
				광고 연출 예시
			</Interactive.Div>
		</AbsoluteFill>
	);
};

// 3. 공식 사이트 카드: 커서가 다가와 버튼을 누른다
const Site: React.FC<{siteUrl: string}> = ({siteUrl}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const pop = spring({frame, fps, config: {damping: 15, stiffness: 110}});
	const press = interpolate(frame, [66, 70, 76], [0, 1, 0], clamp), done = frame >= 70;
	const cx = interpolate(frame, [30, 62], [1760, 1396], {easing: Easing.inOut(Easing.cubic), ...clamp}), cy = interpolate(frame, [30, 62], [1040, 634], {easing: Easing.inOut(Easing.cubic), ...clamp});
	return (
		<AbsoluteFill style={{overflow: 'hidden', background: '#D9A441'}}>
			<Img src={staticFile('atti/art-sunflower.jpg')} style={{position: 'absolute', width: 2100, left: -90, top: -380, filter: 'blur(16px) brightness(.8)'}} />
			<Interactive.Div name="사이트 카드" style={{position: 'absolute', left: 390, top: 110, width: 1140, height: 860}}>
				<div style={{width: '100%', height: '100%', borderRadius: 48, background: '#FFFBF3', overflow: 'hidden', boxShadow: '0 50px 110px rgba(50,26,4,.45)', scale: String(0.82 + 0.18 * pop), opacity: Math.min(1, pop * 1.6), position: 'relative'}}>
					<div style={{display: 'flex', height: 300}}>
						{['water-lily', 'sunflower', 'plum-blossom'].map((n) => (
							<Img key={n} src={staticFile(`atti/art-${n}.jpg`)} style={{width: 380, height: 300, objectFit: 'cover', objectPosition: n === 'water-lily' ? '50% 85%' : '50% 14%'}} />
						))}
					</div>
					<div style={{position: 'absolute', left: 60, top: 190, width: 220, height: 220, borderRadius: 220, background: '#F7F0E4', border: '10px solid #FFFBF3', boxSizing: 'border-box', overflow: 'hidden', boxShadow: '0 8px 24px rgba(60,30,8,.2)'}}>
						<Img src={staticFile('atti/logo.png')} style={{position: 'absolute', width: 540, left: -177, top: 24, clipPath: 'inset(0 0 41% 0)'}} />
					</div>
					<div style={{position: 'absolute', left: 64, top: 440, fontFamily: BODONI, fontWeight: 700, fontSize: 78, color: '#3A2413'}}>ATTI PARFUM</div>
					<div style={{position: 'absolute', left: 66, top: 548, fontFamily: MYEONGJO, fontWeight: 700, fontSize: 42, color: '#8A6434'}}>아띠 파르퓸 공식 사이트</div>
					<div style={{position: 'absolute', left: 66, top: 640, width: 1000, fontFamily: MYEONGJO, fontWeight: 700, fontSize: 40, lineHeight: 1.5, color: '#4A3420', wordBreak: 'keep-all'}}>예술 작품의 색채, 감정, 이야기를 향기로 재해석하는 프리미엄 니치 향수</div>
					{siteUrl !== '' && <div style={{position: 'absolute', left: 66, top: 784, fontFamily: BODONI, fontWeight: 700, fontSize: 38, color: '#A8560F'}}>{siteUrl}</div>}
					<div style={{position: 'absolute', right: 60, top: 440, width: 330, height: 108, borderRadius: 54, background: done ? '#FFFBF3' : '#3A2413', border: '4px solid #3A2413', boxSizing: 'border-box', color: done ? '#3A2413' : '#FFE3A0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MYEONGJO, fontWeight: 800, fontSize: 46, scale: String(1 - press * 0.08)}}>{done ? '어서 오세요' : '방문하기'}</div>
				</div>
			</Interactive.Div>
			<svg width="70" height="84" viewBox="0 0 35 42" style={{position: 'absolute', left: cx, top: cy, scale: String(1 - press * 0.16), filter: 'drop-shadow(0 6px 8px rgba(0,0,0,.35))', opacity: interpolate(frame, [28, 36], [0, 1], clamp)}}>
				<path d="M3 2L3 32L11 25L16 38L22 35.5L16.5 23L28 23Z" fill="#fff" stroke="#2A180C" strokeWidth="2.4" strokeLinejoin="round" />
			</svg>
		</AbsoluteFill>
	);
};

// 4. 릴스 화면: 홍보 영상이 휴대폰 안에서 넘어간다
const PW = 468, PH = 940;
const Icon: React.FC<{d: string; fill?: string}> = ({d, fill = 'none'}) => (
	<svg width="44" height="44" viewBox="0 0 24 24" fill={fill} stroke={fill === 'none' ? '#fff' : fill} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" style={{filter: 'drop-shadow(0 2px 5px rgba(0,0,0,.5))'}}>
		<path d={d} />
	</svg>
);
const Reels: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const ease = {easing: Easing.bezier(0.3, 0, 0.1, 1), ...clamp};
	const START = [0, 90, 180];
	const page = interpolate(frame, [90, 104], [0, 1], ease) + interpolate(frame, [180, 194], [0, 1], ease);
	const up = spring({frame, fps, config: {damping: 16, stiffness: 90}});
	const taps = [34, 124, 214];
	return (
		<AbsoluteFill style={{overflow: 'hidden', background: '#16224A'}}>
			<Img src={staticFile('atti/art-water-lily.jpg')} style={{position: 'absolute', width: 2100, left: -90, top: -760, filter: 'blur(14px) brightness(.55)'}} />
			<Interactive.Div name="릴스 문구" style={{position: 'absolute', left: 150, top: 350, fontFamily: MYEONGJO, fontWeight: 800, fontSize: 112, lineHeight: 1.3, color: '#FFFFFF', whiteSpace: 'pre', opacity: interpolate(frame, [10, 22], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [10, 30], ['0px 36px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				{'영상으로 먼저\n만나는 향기'}
			</Interactive.Div>
			<Interactive.Div name="릴스 작은 글자" style={{position: 'absolute', left: 156, top: 690, fontFamily: BODONI, fontWeight: 700, fontSize: 54, color: '#FFE3B0', whiteSpace: 'nowrap', opacity: interpolate(frame, [22, 34], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				ATTI PARFUM
			</Interactive.Div>
			<Interactive.Div name="휴대폰" style={{position: 'absolute', left: 1180, top: 56, width: 500, height: 972}}>
				<div style={{width: 500, height: 972, borderRadius: 70, background: '#15100C', padding: 16, boxSizing: 'border-box', boxShadow: '0 50px 100px rgba(0,0,0,.5), inset 0 0 0 3px #A9803E', translate: `0px ${(1 - up) * 1000}px`}}>
					<div style={{position: 'relative', width: PW, height: PH, borderRadius: 56, overflow: 'hidden', background: '#000'}}>
						{PERFUMES.map((p, i) => {
							const tap = frame - taps[i], liked = tap >= 0, burst = interpolate(tap, [0, 7, 20, 28], [0, 1.15, 1, 0], clamp);
							const local = frame - START[i], [ox, oy] = [[48, 28], [63, 17], [50, 23]][i];
							return (
								<div key={p.id} style={{position: 'absolute', left: 0, top: (i - page) * PH, width: PW, height: PH, overflow: 'hidden'}}>
									<Img src={staticFile(`atti/art-${p.id}.jpg`)} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', objectPosition: p.id === 'plum-blossom' ? '50% 0%' : '50% 50%', filter: 'brightness(.62)'}} />
									{/* 광고 영상에서 향수병이 나오는 가운데 오른쪽 부분을 보여준다 */}
									<Sequence from={START[i] + 46} durationInFrames={i === 2 ? 48 : 60} layout="none">
										<div style={{position: 'absolute', left: 0, top: 176, width: PW, height: 560, overflow: 'hidden', maskImage: 'linear-gradient(transparent, #000 7%, #000 93%, transparent)'}}>
											<Video src={staticFile(`atti/reel-${p.id}.mp4`)} trimBefore={32} muted style={{position: 'absolute', height: 560, width: 995.6, left: -419, top: 0}} />
										</div>
									</Sequence>
									{/* 모델컷: 손에 든 향수 쪽으로 천천히 다가간 뒤 향수 영상으로 이어진다 */}
									<div style={{position: 'absolute', inset: 0, overflow: 'hidden', opacity: interpolate(local, [48, 58], [1, 0], clamp)}}>
										{/* 얼굴이 위쪽 글자에 가리지 않게 사진을 내리고, 빈 곳은 흐린 사진으로 채운다 */}
										<Img src={staticFile(`atti/model-scene-${p.id}.jpg`)} style={{position: 'absolute', width: '180%', left: '-90%', top: -40, filter: 'blur(18px)'}} />
										<Img src={staticFile(`atti/model-scene-${p.id}.jpg`)} style={{position: 'absolute', left: 0, top: 104, width: '100%', height: '100%', objectFit: 'cover', maskImage: 'linear-gradient(transparent, #000 3.5%)', transformOrigin: `${ox}% ${oy}%`, scale: String(interpolate(local, [0, 60], [1, 1.2], {easing: Easing.inOut(Easing.sin), ...clamp}))}} />
									</div>
									<div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 300, background: 'linear-gradient(transparent, rgba(0,0,0,.6))'}} />
									<svg width="190" height="180" viewBox="0 0 100 95" style={{position: 'absolute', left: PW / 2 - 95, top: 560, scale: String(burst), rotate: '-10deg', filter: 'drop-shadow(0 8px 18px rgba(0,0,0,.4))'}}>
										<path d={HEART} fill="#FF4766" />
									</svg>
									<div style={{position: 'absolute', right: 18, bottom: 150, display: 'flex', flexDirection: 'column', gap: 34}}>
										<Icon d="M12 21C5 16 2.5 12.5 2.5 8.6C2.5 5.6 4.8 3.5 7.3 3.5C9.3 3.5 11 4.6 12 6.4C13 4.6 14.7 3.5 16.7 3.5C19.2 3.5 21.5 5.6 21.5 8.6C21.5 12.5 19 16 12 21Z" fill={liked ? '#FF4766' : 'none'} />
										<Icon d="M4 20L5.4 15.8C3.9 13.9 3.5 11.7 4.1 9.4C5.1 5.8 8.7 3.4 12.6 3.6C17.3 3.9 20.9 7.7 20.5 12.2C20.1 16.7 15.9 20 11.4 19.5C10.4 19.4 9.4 19.1 8.5 18.7Z" />
										<Icon d="M21 3L10 14M21 3L14.5 21L10 14L3 9.5Z" />
									</div>
									<div style={{position: 'absolute', left: 24, bottom: 54, color: '#fff', textShadow: '0 2px 8px rgba(0,0,0,.6)'}}>
										<div style={{fontFamily: BODONI, fontWeight: 700, fontSize: 30}}>ATTI PARFUM</div>
										<div style={{fontFamily: MYEONGJO, fontWeight: 700, fontSize: 30, marginTop: 8}}>{p.en}, {p.ko}</div>
									</div>
								</div>
							);
						})}
						<div style={{position: 'absolute', left: PW / 2 - 62, top: 14, width: 124, height: 32, borderRadius: 20, background: '#000'}} />
						<div style={{position: 'absolute', left: 28, top: 66, color: '#fff', fontFamily: MYEONGJO, fontWeight: 800, fontSize: 38, textShadow: '0 2px 8px rgba(0,0,0,.5)'}}>릴스</div>
						<div style={{position: 'absolute', right: 22, top: 68, padding: '5px 14px', borderRadius: 20, background: 'rgba(0,0,0,.55)', color: '#fff', fontFamily: MYEONGJO, fontWeight: 700, fontSize: 25}}>광고 연출 예시</div>
					</div>
				</div>
			</Interactive.Div>
		</AbsoluteFill>
	);
};

// 목소리별 내레이션 구간 [시작, 끝] 프레임. 이때 음악을 낮춘다
const SPOKEN: Record<string, readonly (readonly [number, number])[]> = {
	vivian: [[16, 77], [134, 217], [314, 407], [494, 577], [684, 784], [822, 912], [932, 991], [1050, 1119], [1164, 1221], [1376, 1486]],
	jiyeon: [[16, 76], [134, 195], [314, 389], [494, 561], [684, 754], [822, 890], [932, 976], [1050, 1109], [1164, 1228], [1376, 1456]],
	serena: [[16, 75], [134, 195], [314, 402], [494, 558], [684, 777], [822, 912], [932, 970], [1050, 1104], [1164, 1228], [1376, 1478]],
};
const musicVolume = (frame: number, voiceFile: string) =>
	Math.min(1, ...(SPOKEN[voiceFile] ?? []).map(([from, to]) => interpolate(frame, [from - 12, from - 2, to, to + 20], [1, 0.28, 0.28, 1], clamp)));

const FadeIn: React.FC<{children: React.ReactNode}> = ({children}) => <AbsoluteFill style={{opacity: interpolate(useCurrentFrame(), [0, 10], [0, 1], clamp)}}>{children}</AbsoluteFill>;

export const AttiSocial: React.FC<AttiSocialProps> = (props) => (
	<AbsoluteFill style={{backgroundColor: '#F7F0E4'}}>
		<Sequence name="명화 광고" durationInFrames={818}>
			<AttiFilm {...props} closing={false} />
		</Sequence>
		<Sequence name="좋아요" from={806} durationInFrames={122}>
			<FadeIn>
				<Likes likes={props.likes} />
			</FadeIn>
		</Sequence>
		<Sequence name="광고 모델" from={916} durationInFrames={132}>
			<FadeIn>
				<Models />
			</FadeIn>
		</Sequence>
		<Sequence name="공식 사이트" from={1036} durationInFrames={122}>
			<FadeIn>
				<Site siteUrl={props.siteUrl} />
			</FadeIn>
		</Sequence>
		<Sequence name="릴스 화면" from={1146} durationInFrames={274}>
			<FadeIn>
				<Reels />
			</FadeIn>
		</Sequence>
		<Sequence name="로고·가격·버튼" from={1404} durationInFrames={96}>
			<Closing {...props} />
		</Sequence>
		{props.music ? (
			<Sequence name="배경음악" layout="none">
				<Audio src={staticFile(props.music)} volume={(f) => (props.voice !== false && props.voiceFile ? musicVolume(f, props.voiceFile) : 1)} />
			</Sequence>
		) : null}
		<Sequence name="내레이션 6" from={822} durationInFrames={120}>
			{props.voice !== false && <Audio src={staticFile(`atti/${props.voiceFile ?? 'narration'}-6.wav`)} volume={props.voiceFile ? 1.7 : 1} />}
		</Sequence>
		<Sequence name="내레이션 7" from={932} durationInFrames={120}>
			{props.voice !== false && <Audio src={staticFile(`atti/${props.voiceFile ?? 'narration'}-7.wav`)} volume={props.voiceFile ? 1.7 : 1} />}
		</Sequence>
		<Sequence name="내레이션 8" from={1050} durationInFrames={120}>
			{props.voice !== false && <Audio src={staticFile(`atti/${props.voiceFile ?? 'narration'}-8.wav`)} volume={props.voiceFile ? 1.7 : 1} />}
		</Sequence>
		<Sequence name="내레이션 9" from={1164} durationInFrames={120}>
			{props.voice !== false && <Audio src={staticFile(`atti/${props.voiceFile ?? 'narration'}-9.wav`)} volume={props.voiceFile ? 1.7 : 1} />}
		</Sequence>
		{props.voice !== false && props.voiceFile ? (
			<Sequence name="내레이션 10" from={1376} durationInFrames={124}>
				<Audio src={staticFile(`atti/${props.voiceFile}-10.wav`)} volume={1.7} />
			</Sequence>
		) : null}
	</AbsoluteFill>
);
