import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {Easing, interpolate, useCurrentFrame} from 'remotion';
import type {PaintingName, Stroke} from './AttiPaintings';

// 실제 명화 사진. ratio = 가로/세로, top = 화면에 보이는 부분의 위쪽 위치(시작→끝, 0~1)
export const ART_INFO: Record<PaintingName, {ratio: number; top: [number, number]}> = {
	sunflower: {ratio: 0.7916, top: [0.117, 0.117]},
	'water-lily': {ratio: 1.0414, top: [0.36, 0.38]},
	'plum-blossom': {ratio: 0.5069, top: [0.1, 0.02]},
};
export type ArtPoints = {points: Record<PaintingName, [number, number, number, number, number][]>; blooms: [number, number, number][]};

// 그림에서 뽑은 색을 꽃잎·물감 조각으로 바꾼다
export const artStrokes = (data: ArtPoints, name: PaintingName, top: number): Stroke[] =>
	data.points[name].map(([u, v, r, g, b], i) => {
		const c = `rgb(${r},${g},${b})`, mix = (t: number) => `rgb(${[r, g, b].map((k) => Math.round(t > 0 ? k + (255 - k) * t : k * (1 + t))).join(',')})`;
		return {k: 'petal', x: u * 1920, y: v * 1080 + top, a: i * 2.4, l: 46, w: 26, c, hi: mix(0.3), lo: mix(-0.25), al: 1, g: 0, gx: 0, gy: 0, d: 1, s: (i * 0.618) % 1};
	});

const COMMON = /* glsl */ `
uniform sampler2D map; uniform float f; uniform float ratio; uniform vec4 view; varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
// p: x 0~1, y는 가로 길이를 1로 본 거리(위에서 아래로)
vec3 art(vec2 p){return texture2D(map, vec2(p.x, 1.-p.y*ratio)).rgb;}
`;
const BODY: Record<PaintingName, string> = {
	sunflower: /* glsl */ `
uniform vec3 spots[9];
vec3 look(vec2 p){
	float wake = smoothstep(4.,42.,f); vec2 q = p; float lit = 0.;
	for(int i=0;i<9;i++){
		vec2 d = p - spots[i].xy; float r = length(d)/(spots[i].z*1.35); if(r>1.) continue;
		float k = (1.-r*r); k*=k; float s = float(i)*1.7;
		float a = (sin(f/14.+s)*.13 + sin(atan(d.y,d.x)*7.+f/9.+s)*.05*smoothstep(.25,.8,r))*k*wake;
		float puff = 1. - (.06+.05*sin(f/11.+s))*k*wake;
		vec2 e = mat2(cos(a),sin(a),-sin(a),cos(a))*d*puff;
		q += e - d; lit += k*(.5+.5*sin(f/12.+s))*wake;
	}
	// 벽의 붓 자국도 천천히 흐른다
	float w = n(p*5.+f*.012)*6.28; q += vec2(cos(w),sin(w))*.0022*wake*sin(f/17.+w);
	vec3 c = art(q);
	return c*(1.05+.12*min(lit,1.)*step(c.b+.12,c.r)) + .012;
}`,
	'water-lily': /* glsl */ `
vec3 look(vec2 p){
	vec2 q = p; float shine = 0.;
	q.x += sin(p.y*70.+f/9.)*.0016 + sin(p.y*23.-f/15.)*.0028;
	q.y += sin(p.x*16.+p.y*40.+f/12.)*.0017;
	vec3 r[4]; r[0]=vec3(.40,.66,4.); r[1]=vec3(.70,.52,24.); r[2]=vec3(.56,.80,46.); r[3]=vec3(.22,.50,64.);
	for(int i=0;i<4;i++){
		float t = f - r[i].z; if(t<0.) continue;
		vec2 d = (p-r[i].xy)*vec2(1.,2.5); float l = length(d), R = t*.0062;
		float env = exp(-pow((l-R*.72)/(.03+R*.24),2.))*max(0.,1.-t/110.);
		float wv = sin((l-R)*150.)*env;
		q += normalize(d+1e-5)*vec2(1.,.5)*wv*.0075; shine += wv*env;
	}
	vec3 c = art(q);
	c = c*1.12 + max(shine,0.)*vec3(.20,.23,.30) - max(-shine,0.)*vec3(.05,.045,.02);
	float g = pow(n(vec2(p.x*24.,p.y*130.+f*.05))*n(vec2(p.x*37.-f*.03,p.y*90.)),4.)*1.2;
	return c + g*vec3(.5,.5,.6);
}`,
	'plum-blossom': /* glsl */ `
uniform vec3 spots[48];
vec3 look(vec2 p){
	vec2 q = p + vec2(sin(f/24.+p.y*5.),cos(f/28.+p.x*5.))*.0016;
	float near = 0.;
	for(int i=0;i<48;i++){
		if(spots[i].z<=0.) continue;
		vec2 d = p - spots[i].xy; float r = length(d)/(spots[i].z*1.5); if(r>1.) continue;
		float k = 1.-r*r; k*=k;
		// 아래 가지부터 위로 한 송이씩 부풀며 핀다
		float t0 = 4.+h(spots[i].xy*91.)*16.+(1.-spots[i].y/.8)*30.;
		float b = clamp((f-t0)/20.,0.,1.); float grow = 1.-pow(1.-b,3.);
		q += d*k*((1.-grow)*.22 - .10*sin(b*3.1416));
		near = max(near, k*2.);
	}
	vec3 c = art(q);
	float red = smoothstep(.03,.13,c.r-max(c.g,c.b));
	// 먹선만 있던 꽃에 붉은 물감이 번진다
	float t = 4.+(1.-p.y/.8)*32.+n(p*26.)*20.;
	float k = smoothstep(t,t+16.,f);
	vec3 sketch = vec3(mix(.95,c.r,.7))*vec3(1.,.975,.945);
	return mix(c, mix(sketch,c,k), red);
}`,
};
const SUN = [[240, 220, 130], [487, 190, 110], [612, 155, 130], [835, 205, 110], [500, 365, 150], [430, 480, 130], [712, 395, 130], [190, 520, 130], [545, 600, 140]].map(([x, y, r]) => new THREE.Vector3(x / 900, y / 900, r / 900));

export const LivingArt: React.FC<{name: PaintingName; image: HTMLImageElement; blooms: ArtPoints['blooms']}> = ({name, image, blooms}) => {
	const frame = useCurrentFrame();
	const {ratio, top} = ART_INFO[name];
	// 재질을 직접 만들어 써야 프레임마다 바꾼 값이 그대로 반영된다
	const material = useMemo(() => {
		const t = new THREE.Texture(image);
		t.anisotropy = 8;
		t.needsUpdate = true;
		const b = Array.from({length: 48}, (_, i) => (blooms[i] ? new THREE.Vector3(blooms[i][0], blooms[i][1] / ratio, blooms[i][2]) : new THREE.Vector3(0, 0, 0)));
		return new THREE.ShaderMaterial({
			uniforms: {map: {value: t}, f: {value: 0}, ratio: {value: ratio}, view: {value: new THREE.Vector4()}, spots: {value: name === 'sunflower' ? SUN : b}},
			vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}',
			fragmentShader: `${COMMON}${BODY[name]}
void main(){ vec2 s = (vec2(vUv.x,1.-vUv.y)-.5)/view.z+.5; gl_FragColor = vec4(look(vec2(s.x, view.y + s.y*.5625)),1.); }`,
		});
	}, [image, blooms, name, ratio]);
	const y = interpolate(frame, [0, 130], top, {easing: Easing.inOut(Easing.sin), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const zoom = interpolate(frame, [0, 200], [1, 1.08]);
	material.uniforms.f.value = frame;
	material.uniforms.view.value.set(0, y / ratio, zoom, 0);
	return (
		<ThreeCanvas width={1920} height={1080} flat>
			<mesh frustumCulled={false} material={material}>
				<planeGeometry args={[2, 2]} />
			</mesh>
		</ThreeCanvas>
	);
};
