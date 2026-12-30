import {ProductSketchCaption, ProductSketchVoice} from './SketchCaptions';
import {ProductSketch, productSketchDefaults, SKETCH_FRAMES} from './ProductSketch';
import {MapStory, mapStoryDefaults, MAP_STORY_FRAMES} from './MapStory';
import {MapStory3D} from './MapStory3D';
import {BusRide} from './BusRide';
import {AttiPromo} from './AttiPromo';
import {AttiFilm} from './AttiFilm';
import {AttiSocial} from './AttiSocial';
import {MapFlight, mapFlightDefaults, MAP_FLIGHT_FRAMES} from './MapFlight';
import {ProductPromo, productPromoDefaults, PROMO_FRAMES} from './ProductPromo';
import {CardNews, cardNewsDefaults, cardNewsDuration} from './CardNews';
import {CardNewsWide} from './CardNewsWide';
import {WeatherVideo, WEATHER_FRAMES} from './WeatherVideo';
import {loadWeather} from './weatherData';
import {ReelsCaption, reelsCaptionDefaults} from './ReelsCaption';
import {DataChart, dataChartDefaults} from './DataChart';
import {NewsBrief, newsBriefDefaults} from './NewsBrief';
import {Circle} from './circle.element';
import {Space} from './space.element';
import {Hyperloop} from './hyperloop.element';
import {WordHighlightCaptions} from './word-highlight-captions.element';
import {loadFont as loadAlata} from '@remotion/google-fonts/Alata';
import {Audio} from '@remotion/media';
import React from 'react';
import {
 AbsoluteFill,
 Composition,
 staticFile,
 useCurrentFrame,
 Sequence,
 Interactive,
} from 'remotion';
loadAlata('normal', {
 weights: ['400'],
 subsets: ['latin']
});

function Forecast({answer=false}){
 const f=useCurrentFrame(), t=f/30;
 return <AbsoluteFill
  style={{
   background: 'linear-gradient(#122859,#487bc1 61%,#cde6ff)',
   color: '#f8e604',
   fontFamily: 'Alata',
   textAlign: 'center',
   isolation: 'isolate'
  }}
 >
 <Hyperloop
  name="하늘 터널"
  width={1036}
  height={912}
  audioSrc={staticFile('voice.mp3')}
  audioOffsetInSeconds={-1}
  playAudio={false}
  baseColor={'#286ff1'}
  style={{zIndex: -1}}
  speed={0.5}
  rotationSpeed={1}
 />
 <Circle
  name="달 링"
  width={460}
  height={460}
  audioSrc={staticFile('voice.mp3')}
  audioOffsetInSeconds={-1}
  playAudio={false}
  circleVariant="radial-bars"
  radius={0.5}
  startColor="#ffd166"
  endColor="#fff1bd"
  style={{position: 'absolute', left: 288, top: 230, zIndex: -1}}
 />
 <div style={{marginTop:100,fontSize:27,letterSpacing:4,color:'#bbdbff'}}>서울  /  신림동</div>
 <div style={{marginTop:20,fontSize:76,fontWeight:900,letterSpacing:-4}}>{t<3.55?'오늘은 눈':'빙판길 주의'}</div>
 <div style={{fontSize:28,color:'#d2edff',marginTop:16}}>{t<3.55?'하얗게 물드는 거리':'천천히 걸어가세요'}</div>
 <svg viewBox="0 0 720 1280" style={{position:'absolute',inset:0}}>
 <circle cx="518" cy="460" r="84" fill="#fff1bd"/>
 <path d="M0 650L165 490L390 710L530 596L720 742V1280H0Z" fill="#628dc9"/>
 <path d="M0 747Q250 600 720 800V1280H0" fill="#e4f1ff"/>
 {Array.from({length:16},(_,i)=><g transform={'translate('+((i*171)%750)+' '+(665+i*14)+') scale('+(0.48+i*.036)+')'} key={i}>
 <path d="M-6 0V-60H6V0" fill="#1a3560"/><path d="M0-180L-69-32H69Z" fill="#183c65"/><path d="M0-186L-42-98L-6-117L20-98L43-98Z" fill="white"/></g>)}
 <path
  d="M0 880Q300 790 720 920V1280H0"
  fill="#f8fbff"
  baseColor={'#858484'}
  tintColor={'#f3f3f3'}
  pattern={0.58}
  zoom={0.4}
  stellarDensity={10}
  timeOffsetInSeconds={1}
  style={{
   transformOrigin: '10% 10%'
  }}
  playAudio={false}
 />
 {Array.from({length:125},(_,i)=><circle key={i} cx={(i*173)%720+Math.sin(i+f/36)*16} cy={(i*251+f*(1+i%4))%940} r={1+i%5} fill="white" opacity=".76"/>)}</svg>
 <Space
  name="눈밭 별빛"
  width={720}
  height={450}
  audioSrc={staticFile('voice.mp3')}
  audioOffsetInSeconds={-1}
  baseColor={'#aaaaaa'}
  speed={0.01}
  style={{
   top: 830,
   clipPath: "path('M0 50Q300 -40 720 90V450H0Z')",
   filter: 'grayscale(1) contrast(1.4) invert(1)',
   opacity: 0.2,
  }}
  playAudio={false}
  stellarDensity={15}
  tintColor={'#9d3df4'}
 />
 <div style={{position:'absolute',bottom:78,width:'100%',fontSize:22,color:'#395789'}}>날씨 릴스 실습용 가상 예보</div>
 <Sequence from={30} name="내레이션"><CaptionedAudio /></Sequence>
 </AbsoluteFill>
}
export const Root=()=><>
 <Composition id="WeatherVideo" component={WeatherVideo} defaultProps={{lat: null, lon: null, demo: null, weather: null, error: null}} calculateMetadata={loadWeather} durationInFrames={WEATHER_FRAMES} fps={30} width={1080} height={1920}/>
 <Composition id="ProductSketch" component={ProductSketch} defaultProps={productSketchDefaults} durationInFrames={SKETCH_FRAMES} fps={30} width={1920} height={1080}/>
 <Composition id="ProductSketchVoice" component={ProductSketchVoice} durationInFrames={600} fps={30} width={1920} height={1080} defaultProps={{brand: '수담결', name: ['데일리', '수분', '크림'], points: ['24시간 보습', '민감성 테스트 완료', '식물 유래 성분'], listPrice: 29000, discount: 30, salePrice: 20300, cta: '지금 주문하기'}} />
 <Composition id="ProductSketchCaption" component={ProductSketchCaption} durationInFrames={450} fps={30} width={1920} height={1080} defaultProps={{brand: '수담결', name: ['데일리', '수분', '크림'], points: ['24시간 보습', '민감성 테스트 완료', '식물 유래 성분'], listPrice: 29000, discount: 30, salePrice: 20300, cta: '지금 주문하기'}} />
 <Composition id="MapFlight" component={MapFlight} defaultProps={mapFlightDefaults} durationInFrames={MAP_FLIGHT_FRAMES} fps={30} width={1920} height={1080}/>
 <Composition id="BusRide3D" component={BusRide} durationInFrames={1380} fps={30} width={1920} height={1080} defaultProps={{scene: 'bus-scene.json', buildings: 'map-buildings-real.json', start: '강남역', end: '한강공원', distanceKm: 4.2, credit: '정류장 서울특별시 버스 정보 · 건물 © 국토교통부 GIS건물통합정보(브이월드) · 지도 © OpenStreetMap contributors'}} />
 <Composition id="MapStory3D" component={MapStory3D} defaultProps={{ground: 'map-ground.jpg', buildings: 'map-buildings-real.json', start: '강남역', end: '한강공원', stops: [{name: '길마중길', meters: 840}, {name: '반포대로', meters: 2760}], distanceKm: 4.2, walkMinutes: 52, credit: '건물 © 국토교통부 GIS건물통합정보(브이월드) · 지도 © OpenStreetMap contributors'}} durationInFrames={540} fps={30} width={1920} height={1080}/>
 <Composition id="MapStory" component={MapStory} defaultProps={mapStoryDefaults} durationInFrames={MAP_STORY_FRAMES} fps={30} width={1920} height={1080}/>
 <Composition id="AttiFilmVoiceSerena" component={AttiSocial} durationInFrames={1500} fps={30} width={1920} height={1080} defaultProps={{listPrice: 29000, discount: 30, salePrice: 20300, realArt: true, darkGallery: true, voice: true, voiceFile: 'serena', music: 'atti/arabesque-1.wav', likes: 0, siteUrl: ''}} />
 <Composition id="AttiFilmVoiceJiyeon" component={AttiSocial} durationInFrames={1500} fps={30} width={1920} height={1080} defaultProps={{listPrice: 29000, discount: 30, salePrice: 20300, realArt: true, darkGallery: true, voice: true, voiceFile: 'jiyeon', music: 'atti/arabesque-1.wav', likes: 0, siteUrl: ''}} />
 <Composition id="AttiFilmVoice" component={AttiSocial} durationInFrames={1500} fps={30} width={1920} height={1080} defaultProps={{listPrice: 29000, discount: 30, salePrice: 20300, realArt: true, darkGallery: true, voice: true, voiceFile: 'vivian', music: 'atti/arabesque-1.wav', likes: 0, siteUrl: ''}} />
 <Composition id="AttiFilmSocial" component={AttiSocial} durationInFrames={1500} fps={30} width={1920} height={1080} defaultProps={{listPrice: 29000, discount: 30, salePrice: 20300, realArt: true, darkGallery: true, voice: false, music: 'atti/arabesque-1.wav', likes: 0, siteUrl: ''}} />
 <Composition id="AttiFilmArt" component={AttiFilm} durationInFrames={900} fps={30} width={1920} height={1080} defaultProps={{listPrice: 29000, discount: 30, salePrice: 20300, realArt: true}} />
 <Composition id="AttiFilm" component={AttiFilm} durationInFrames={900} fps={30} width={1920} height={1080} defaultProps={{listPrice: 29000, discount: 30, salePrice: 20300, realArt: false}} />
 <Composition id="AttiPromo" component={AttiPromo} durationInFrames={450} fps={30} width={1920} height={1080} defaultProps={{listPrice: 29000, discount: 30, salePrice: 20300}} />
 <Composition id="ProductPromo" component={ProductPromo} defaultProps={productPromoDefaults} durationInFrames={PROMO_FRAMES} fps={30} width={1920} height={1080}/>
 <Composition id="CardNewsWide" component={CardNewsWide} defaultProps={cardNewsDefaults} durationInFrames={cardNewsDuration(cardNewsDefaults.cards.length)} fps={30} width={1920} height={1080}/>
 <Composition id="CardNews" component={CardNews} defaultProps={cardNewsDefaults} durationInFrames={cardNewsDuration(cardNewsDefaults.cards.length)} fps={30} width={1080} height={1080}/>
 <Composition id="ReelsCaption" component={ReelsCaption} defaultProps={reelsCaptionDefaults} durationInFrames={450} fps={30} width={1080} height={1920}/>
 <Composition id="DataChart" component={DataChart} defaultProps={dataChartDefaults} durationInFrames={480} fps={30} width={1920} height={1080}/>
 <Composition id="NewsBriefVoice" component={NewsBrief} defaultProps={{...newsBriefDefaults, voice: 'news-anchor2.wav', bgm: 'news-bgm2.wav'}} durationInFrames={809} fps={30} width={1920} height={1080}/>
 <Composition id="NewsBrief" component={NewsBrief} defaultProps={newsBriefDefaults} durationInFrames={809} fps={30} width={1920} height={1080}/>
 <Composition id="Practice" component={Forecast} defaultProps={{answer:false}} durationInFrames={240} fps={30} width={720} height={1280}/>
 <Composition id="Answer" component={Forecast} defaultProps={{answer:true}} durationInFrames={240} fps={30} width={720} height={1280}/>
 <Composition id="CaptionedAudio" component={CaptionedAudio} durationInFrames={182} fps={30} width={720} height={1280}/>
</>;

const CaptionedAudioInner = () => {
 return (
  <>
   <Audio src={staticFile('voice.mp3')} />
   <WordHighlightCaptions
    combineTokensWithinMilliseconds={800}
    width={682}
    captions={[{
     text: '신림동에',
     startMs: 380,
     endMs: 1000,
     timestampMs: 690,
     confidence: null
    }, {
     text: ' 눈이',
     startMs: 1000,
     endMs: 1280,
     timestampMs: 1140,
     confidence: null
    }, {
     text: ' 내려요.',
     startMs: 1280,
     endMs: 2420,
     timestampMs: 1850,
     confidence: null
    }, {
     text: ' 외출 전,',
     startMs: 2780,
     endMs: 3760,
     timestampMs: 3270,
     confidence: null
    }, {
     text: ' 미끄러운',
     startMs: 3760,
     endMs: 4320,
     timestampMs: 4040,
     confidence: null
    }, {
     text: ' 길을',
     startMs: 4320,
     endMs: 4680,
     timestampMs: 4500,
     confidence: null
    }, {
     text: ' 조심하세요.',
     startMs: 4680,
     endMs: 6048,
     timestampMs: 5364,
     confidence: null
    }]}
    style={{
     bottom: 120,
     left: '50%',
     transform: 'translateX(-50%)',
     position: 'absolute'
    }}
   />
  </>
 );
};

export const CaptionedAudio = Interactive.create({
 Component: CaptionedAudioInner,
 layout: 'absolute-fill',
});
