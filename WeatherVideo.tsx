import {MapFlight} from './MapFlight';
import {Video} from '@remotion/media';
import React from 'react';
import {
	AbsoluteFill,
	Solid,
	staticFile,
	CanvasImage,
	Sequence,
	Marker,
} from 'remotion';
import {
	Caption,
	CaretSwap,
	Character,
	Chip,
	Cloud,
	DayForecast,
	DayHighlight,
	GlassCard,
	HourForecast,
	KineticCenter,
	RainSnow,
	ShimmerText,
	Sky,
	Stars,
	Stat,
	Sunlight,
	WeatherContext,
	WeatherText,
} from './WeatherObjects';
import type {WeatherVideoProps} from './weatherData';

export {WEATHER_FRAMES} from './WeatherObjects';

/*
 * 아래 태그 하나가 Studio의 객체 하나다. Studio에서 고치면 이 파일의 값이 바뀐다.
 * 문구에 쓸 수 있는 자리: {지역} {위치구분} {날씨} {기온} {기온말} {체감} {습도} {바람} {시각}
 * {일수} {시작일} {마지막일} {추운요일} {추운기온} {따뜻한요일} {따뜻한기온} {비눈소식} {요약1} {요약2}
 */
export const WeatherVideo: React.FC<WeatherVideoProps> = ({weather, error}) => (
	<>
		<WeatherContext.Provider value={weather}>
			<AbsoluteFill name="화면" style={{fontFamily: 'Noto Sans KR', fontWeight: 700, color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden'}}>
					<Sky name="하늘" auto={true} topColor="#0F56B8" middleColor="#2F86D8" bottomColor="#6DB4EC" />
					<Sunlight name="햇빛 (맑은 낮)" glow="rgba(255,240,180,0.75)" style={{left: 520, top: -380, width: 1000, height: 1000}} />
					<Stars name="별 (밤)" count={60} />
					<Cloud name="구름 1" start={0.68} laps={1} fill="#FFFFFF" style={{top: 60, opacity: 0.69, scale: 0.64}} />
					<Cloud name="구름 2" start={0.66} laps={1} fill="#FFFFFF" style={{top: 360, opacity: 0.65, scale: 0.88}} />
					<Cloud name="구름 3" start={0.05} laps={1} fill="#FFFFFF" style={{top: 660, opacity: 0.72, scale: 1.09}} />
					<Cloud name="구름 4" start={0.27} laps={1} fill="#FFFFFF" style={{top: 960, opacity: 0.62, scale: 1.06}} />
					<Cloud name="구름 5" start={0.16} laps={1} fill="#FFFFFF" style={{top: 1260, opacity: 0.59, scale: 1.01}} />
					<Cloud name="구름 6" start={0.37} laps={1} fill="#FFFFFF" style={{top: 1560, opacity: 0.86, scale: 0.8}} />
					<Character name="날씨 캐릭터" size={200} rangeX={405} topY={116} bottomY={510} />
					<RainSnow name="비·눈" amount={85} drop="#FFFFFF" />
				{weather ? (
					<>
					<GlassCard name="현재 날씨 카드" from={2} durationInFrames={169} tint="rgba(12,40,92,0.4)" blur={9} borderColor="rgba(255,255,255,0.55)" style={{left: 72, top: 710, width: 936, height: 440, borderRadius: 56}}>
						<WeatherText name="현재 기온" text="{기온}°" countUp={true} shadow={false} style={{left: 52, top: 28, fontFamily: 'Jua', fontSize: 236, lineHeight: 1, color: '#FFFFFF'}} />
						<WeatherText name="날씨 이름" text="{날씨}" shadow={false} style={{right: 56, top: 62, fontFamily: 'Jua', fontSize: 84, lineHeight: 1.15, textAlign: 'right', color: '#FFFFFF'}} />
						<WeatherText name="기준 시각" text="{시각} 기준" shadow={false} style={{right: 56, top: 172, fontSize: 34, textAlign: 'right', color: '#FFFFFF'}} />
						<div style={{position: 'absolute', left: 52, right: 52, top: 260, height: 2, background: 'rgba(255,255,255,0.4)'}} />
						<Stat name="체감 온도" from={32} label="체감" value="{체감}°" valueSize={58} style={{left: 52, top: 282, width: 276, fontSize: 32, color: '#FFFFFF'}} />
						<Stat name="습도" from={39} label="습도" value="{습도}%" valueSize={58} style={{left: 328, top: 282, width: 276, fontSize: 32, color: '#FFFFFF'}} />
						<Stat name="바람" from={46} label="바람" value="{바람}m/s" valueSize={58} style={{left: 604, top: 282, width: 276, fontSize: 32, color: '#FFFFFF'}} />
					</GlassCard>
					<GlassCard
						name="시간별 예보 카드"
						from={26}
						durationInFrames={145}
						tint="rgba(12,40,92,0.4)"
						blur={9}
						borderColor="rgba(255,255,255,0.55)"
						style={{left: 72, top: 1340, width: 936, height: 260, borderRadius: 56}}
					>
						<HourForecast name="시간별 예보 1" from={12} slot={1} tempSize={48} showPop={true} style={{left: 26, top: 20, width: 220, fontSize: 32, color: '#FFFFFF'}} />
						<HourForecast name="시간별 예보 2" from={18} slot={2} tempSize={48} showPop={true} style={{left: 246, top: 20, width: 220, fontSize: 32, color: '#FFFFFF'}} />
						<HourForecast name="시간별 예보 3" from={24} slot={3} tempSize={48} showPop={true} style={{left: 466, top: 20, width: 220, fontSize: 32, color: '#FFFFFF'}} />
						<HourForecast name="시간별 예보 4" from={30} slot={4} tempSize={48} showPop={true} style={{left: 686, top: 20, width: 220, fontSize: 32, color: '#FFFFFF'}} />
					</GlassCard>
					<GlassCard name="주간 예보 카드" from={166} durationInFrames={284} fitDays={true} tint="rgba(12,40,92,0.4)" blur={9} borderColor="rgba(255,255,255,0.55)" style={{left: 72, top: 700, width: 936, height: 782, borderRadius: 56}}>
						<DayHighlight name="추운 날 강조 줄" from={46} durationInFrames={76} target="cold" style={{backgroundColor: 'rgba(255,212,59,0.3)', borderRadius: 30}} />
						<DayHighlight name="따뜻한 날 강조 줄" from={122} durationInFrames={76} target="warm" style={{backgroundColor: 'rgba(255,212,59,0.3)', borderRadius: 30}} />
						<DayForecast name="오늘 예보" from={8} day={1} minColor="#BFE3FF" maxColor="#FFD43B" barFrom="#7CC8FF" barTo="#FFD43B" barHeight={18} style={{left: 20, right: 20, top: 20, fontFamily: 'Jua', fontSize: 47, color: '#FFFFFF'}} />
						<DayForecast name="2일째 예보" from={13} day={2} minColor="#BFE3FF" maxColor="#FFD43B" barFrom="#7CC8FF" barTo="#FFD43B" barHeight={18} style={{left: 20, right: 20, top: 126, fontFamily: 'Jua', fontSize: 47, color: '#FFFFFF'}} />
						<DayForecast name="3일째 예보" from={18} day={3} minColor="#BFE3FF" maxColor="#FFD43B" barFrom="#7CC8FF" barTo="#FFD43B" barHeight={18} style={{left: 20, right: 20, top: 232, fontFamily: 'Jua', fontSize: 47, color: '#FFFFFF'}} />
						<DayForecast name="4일째 예보" from={23} day={4} minColor="#BFE3FF" maxColor="#FFD43B" barFrom="#7CC8FF" barTo="#FFD43B" barHeight={18} style={{left: 20, right: 20, top: 338, fontFamily: 'Jua', fontSize: 47, color: '#FFFFFF'}} />
						<DayForecast name="5일째 예보" from={28} day={5} minColor="#BFE3FF" maxColor="#FFD43B" barFrom="#7CC8FF" barTo="#FFD43B" barHeight={18} style={{left: 20, right: 20, top: 444, fontFamily: 'Jua', fontSize: 47, color: '#FFFFFF'}} />
						<DayForecast name="6일째 예보" from={33} day={6} minColor="#BFE3FF" maxColor="#FFD43B" barFrom="#7CC8FF" barTo="#FFD43B" barHeight={18} style={{left: 20, right: 20, top: 550, fontFamily: 'Jua', fontSize: 47, color: '#FFFFFF'}} />
						<DayForecast name="7일째 예보" from={38} day={7} minColor="#BFE3FF" maxColor="#FFD43B" barFrom="#7CC8FF" barTo="#FFD43B" barHeight={18} style={{left: 20, right: 20, top: 656, fontFamily: 'Jua', fontSize: 47, color: '#FFFFFF'}} />
					</GlassCard>
					<Caption
						name="자막 1 지금 기온"
						from={75}
						durationInFrames={84}
						text="지금|기온은|{기온말}예요"
						wordFrames={22}
						highlight="#FFD43B"
						highlightText="#0E1A2B"
						style={{
							left: 72,
							top: 1170,
							width: 936,
							height: 150,
							fontSize: 62,
							fontWeight: 900,
							letterSpacing: -2,
							lineHeight: 1.25,
							color: '#FFFFFF',
							translate: '0px 5.4px'
						}}
					/>
					<Caption name="자막 2 추운 날" from={212} durationInFrames={76} text='"가장 추운 날"|{추운요일}|{추운기온}' followWeek={true} wordFrames={22} highlight="#FFD43B" highlightText="#0E1A2B" style={{left: 72, top: 1484, width: 936, height: 150, fontSize: 62, fontWeight: 900, letterSpacing: -2, lineHeight: 1.25, color: '#FFFFFF'}} />
					<Caption name="자막 3 따뜻한 날" from={288} durationInFrames={76} text="[가장 따뜻한 날]|{따뜻한요일}|{따뜻한기온}" followWeek={true} wordFrames={22} highlight="#FFD43B" highlightText="#0E1A2B" style={{left: 72, top: 1484, width: 936, height: 150, fontSize: 62, fontWeight: 900, letterSpacing: -2, lineHeight: 1.25, color: '#FFFFFF'}} />
					<Caption name="자막 4 비·눈 소식" from={364} durationInFrames={72} text="{비눈소식}" followWeek={true} wordFrames={20} highlight="#FFD43B" highlightText="#0E1A2B" style={{left: 72, top: 1484, width: 936, height: 150, fontSize: 62, fontWeight: 900, letterSpacing: -2, lineHeight: 1.25, color: '#FFFFFF'}} />
					<Chip
						name="위치 표시"
						durationInFrames={165}
						text="{위치구분}"
						pin={true}
						pinColor="#FFD43B"
						exit={true}
						style={{top: 222, fontSize: 34, color: '#FFFFFF', backgroundColor: 'rgba(12,40,92,0.45)'}}
					/>
					<ShimmerText
						name="지역 이름"
						durationInFrames={372}
						text="{지역}"
						shineColor="#FFFFFF"
						sweepAt={15}
						sweepFrames={48}
						repeatEvery={200}
						shrink={true}
						exit={true}
						style={{left: 72, top: 298, width: 936, fontFamily: 'Jua', fontSize: 128, lineHeight: 1.2, textAlign: 'center', color: '#FFD43B'}}
					/>
					<CaretSwap
						name="제목 바꾸기 (Caret Swap)"
						durationInFrames={372}
						fromText="지금 날씨는?"
						toText="*{일수}일간* 날씨"
						swapAt={150}
						typeSpeed={4}
						toSize={104}
						accent="#FFD43B"
						caretColor="#FF4DAA"
						caretColorEnd="#8A5CF6"
						exit={true}
						style={{left: 72, top: 432, width: 936, height: 130, fontFamily: 'Jua', fontSize: 76, color: '#FFFFFF'}}
					/>
					<Chip name="예보 기간" from={165} durationInFrames={207} text="{시작일} ~ {마지막일}" enter="pop" exit={true} style={{top: 222, fontSize: 34, color: '#FFFFFF', backgroundColor: 'rgba(12,40,92,0.45)'}} />
					<KineticCenter
						name="마무리 문구 1"
						from={372}
						text="{요약1}"
						wordFrames={13}
						entryOffset={150}
						accent="#FFD43B"
						exit={true}
						style={{left: 72, top: 238, width: 936, height: 130, fontFamily: 'Jua', fontSize: 108, lineHeight: 1.2, color: '#FFFFFF'}}
					/>
					<KineticCenter
						name="마무리 문구 2"
						from={402}
						text="{요약2}"
						wordFrames={13}
						entryOffset={150}
						accent="#FFD43B"
						exit={true}
						style={{left: 72, top: 368, width: 936, height: 130, fontFamily: 'Jua', fontSize: 108, lineHeight: 1.2, color: '#FFD43B'}}
					/>
					<WeatherText name="날씨 정보 출처" text="날씨 정보 · OpenWeather" style={{left: 72, top: 1624, width: 936, fontSize: 26, textAlign: 'center', color: '#FFFFFF'}} />
					</>
				) : (
					<GlassCard name="안내 카드" style={{left: 72, top: 760, width: 936, height: 360, borderRadius: 56}}>
						<div style={{position: 'absolute', inset: 48, whiteSpace: 'normal', wordBreak: 'keep-all', textAlign: 'center', fontSize: 44, lineHeight: 1.5}}>
							<div style={{fontFamily: 'Jua', fontSize: 68}}>날씨를 불러오지 못했어요</div>
							{error}
						</div>
					</GlassCard>
				)}
			</AbsoluteFill>
		</WeatherContext.Provider>
		<CanvasImage
			src={staticFile('elf-moondance-tv-6824507_640.png')}
			style={{
				position: 'absolute',
				width: 640,
				height: 427,
				translate: '220px 1550.4px',
				scale: 0.731
			}}
			durationInFrames={171}
		/>
		<Sequence
			name="MapFlight"
			width={1920}
			height={1080}
			durationInFrames={424}
			style={{
				position: 'absolute',
				scale: 0.436,
				translate: '-420px 1144.6px'
			}}
			from={166}
			trimBefore={166}
		>
			<MapFlight
				signPhoto="signpost.jpg"
				ground="map-ground.jpg"
				buildings="map-buildings.json"
				start="강남역"
				end="한강공원"
				stops={[{name: '길마중길', meters: 840}, {name: '반포대로', meters: 2760}]}
				distanceKm={4.2}
				walkMinutes={52}
				credit="© OpenStreetMap contributors"
			/>
		</Sequence>
		<Marker from={0} />
		<Marker from={0} />
	</>
);
