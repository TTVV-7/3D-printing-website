// Runs inside World Drive's own page (capture.mjs copies it into a checkout's src/drive-app/): loads one
// of its models and hands back its shape seen from one direction: how far each point is, and its flat colour.
import { AnimationMixer, Box3, DoubleSide, Group, MeshBasicMaterial, NoToneMapping, OrthographicCamera, Scene, ShaderMaterial, SRGBColorSpace, Color, Vector3, WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { PRO_RIDES } from './rides/index.js';
import { CARS, loadCar } from './cars.js';
import { eiffel } from './magnet-eiffel.js';
import { semi } from './magnet-semi.js';
import { bright, kit } from './magnet-bright.js';
import { glow } from './magnet-glow.js';
import * as moon from './hardware.js';
import * as mars from './hardware-mars.js';

const loader = new GLTFLoader().setMeshoptDecoder( MeshoptDecoder );
const load = url => loader.loadAsync( url );

async function model( { from, id, node, clip, time = 0, hide = [], front } ) {

	let root;
	if ( from === 'pro' ) root = await PRO_RIDES.find( r => r.id === id ).build();
	else if ( from === 'car' ) {

		const entry = ( await ( await fetch( '/cars/cars.json' ) ).json() ).find( c => c.id === id );
		root = await loadCar( { loadAsync: load }, CARS.find( c => c.id === id ) ?? { id, name: id }, entry );

	} else if ( from === 'moon' || from === 'mars' ) root = await ( from === 'moon' ? moon : mars )[ id ]();
	else if ( from === 'eiffel' ) root = eiffel();
	else if ( from === 'semi' ) root = semi();
	else if ( from === 'bright' ) root = bright( id );
	else if ( from === 'astronaut' ) {

		// World Drive keeps one arm and one leg, and puts the figure together as it draws: so does this, one hand up.
		const { scene } = await load( '/rides/base-life.glb' );
		scene.updateMatrixWorld( true );
		root = new Group();
		for ( const [ name, x, y, side, lean, swing ] of [ [ 'astro_body', 0, 0, 1, 0, 0 ], [ 'astro_arm', 0.34, 1.44, 1, 0.3, 0 ], [ 'astro_arm', - 0.34, 1.44, - 1, - 2.5, 0 ], [ 'astro_leg', 0.17, 0.92, 1, 0.08, 0.12 ], [ 'astro_leg', - 0.17, 0.92, - 1, - 0.08, - 0.12 ] ] ) {

			const part = scene.getObjectByName( name ).clone();
			part.position.set( x, y, 0 ); part.scale.x *= side; part.rotation.set( swing, 0, lean );
			root.add( part );

		}

	} else {

		const gltf = await load( from );
		root = gltf.scene;
		if ( node ) {

			root.updateMatrixWorld( true );
			const kept = new Group();
			for ( const name of [ node ].flat() ) { const o = root.getObjectByName( name ); if ( ! o ) throw new Error( 'no node ' + name + ' in ' + root.children.map( c => c.name ) ); kept.attach( o ); }
			root = kept;

		}
		if ( clip !== undefined && gltf.animations.length ) {

			const mixer = new AnimationMixer( gltf.scene );
			mixer.clipAction( gltf.animations.find( a => a.name === clip ) ?? gltf.animations[ clip ] ?? gltf.animations[ 0 ] ).play();
			mixer.setTime( time );

		}

	}
	if ( front ) {

		const { frontToYaw } = await import( '../library.js' );
		const turned = new Group();
		root.rotation.y = frontToYaw( front );
		turned.add( root );
		root = turned;

	}
	for ( const name of hide ) root.traverse( o => { if ( o.name.startsWith( name ) ) o.visible = false; } );
	return root;

}

const DEPTH = {
	vertexShader: `#include <common>
		#include <skinning_pars_vertex>
		varying float d; void main() {
		#include <begin_vertex>
		#include <beginnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <skinning_vertex>
		vec4 p = vec4( transformed, 1.0 );
		#ifdef USE_INSTANCING
			p = instanceMatrix * p;
		#endif
		p = projectionMatrix * modelViewMatrix * p; d = p.z * 0.5 + 0.5; gl_Position = p; }`,
	fragmentShader: `varying float d; void main() { float v = clamp( d, 0.0, 0.999999 ) * 255.0; float r = floor( v ); v = fract( v ) * 255.0; float g = floor( v ); gl_FragColor = vec4( r / 255.0, g / 255.0, fract( v ), 1.0 ); }`,
};

let renderer;
window.capture = async ( { view, size = 1200, up = [ 0, 1, 0 ], more, ...what } ) => {

	const root = await model( what );
	const scene = new Scene();
	scene.add( root );
	scene.updateMatrixWorld( true );
	const camera = new OrthographicCamera( - 1, 1, 1, - 1, 0, 1 );
	camera.position.copy( new Vector3( ...view ).normalize() );
	camera.up.set( ...up );
	camera.lookAt( 0, 0, 0 );
	camera.updateMatrixWorld( true );
	const look = camera.matrixWorldInverse.copy( camera.matrixWorld ).invert();
	const box = new Box3(), p = new Vector3();
	const measure = part => part.traverse( o => {

		if ( ! o.isMesh || ! o.visible || o.isSprite ) return;
		for ( let q = o; q; q = q.parent ) if ( ! q.visible ) return;
		if ( [ o.material ].flat().every( m => m.opacity < 0.12 || m.blending === 2 || ( m.isMeshBasicMaterial && m.transparent && ! m.vertexColors && m.color.getHex() === 0 ) ) ) { o.visible = false; return; }
		const n = o.geometry.attributes.position.count, copies = o.isInstancedMesh ? o.count : 1;
		for ( let k = 0; k < copies; k ++ ) for ( let i = 0; i < n; i ++ ) {

			o.getVertexPosition( i, p );
			if ( o.isInstancedMesh ) { const m = o.matrixWorld.clone(); o.getMatrixAt( k, m ); p.applyMatrix4( m ); }
			box.expandByPoint( p.applyMatrix4( o.matrixWorld ).applyMatrix4( look ) );

		}

	} );
	measure( root );
	if ( more ) {                    // what glow.js adds, laid out as the camera sees the model

		const extra = glow( more, kit ), mid = box.getCenter( new Vector3() ), k = Math.max( box.max.x - box.min.x, box.max.y - box.min.y ) / 10;
		extra.position.copy( mid ).applyMatrix4( camera.matrixWorld ); extra.quaternion.copy( camera.quaternion ); extra.scale.setScalar( k );
		root.add( extra ); scene.updateMatrixWorld( true ); measure( extra );

	}
	const w = box.max.x - box.min.x, h = box.max.y - box.min.y, deep = box.max.z - box.min.z, s = size / Math.max( w, h );
	const W = Math.ceil( w * s ) + 8, H = Math.ceil( h * s ) + 8, e = 4 / s;
	Object.assign( camera, { left: box.min.x - e, right: box.max.x + e, bottom: box.min.y - e, top: box.max.y + e, near: - box.max.z - deep * 0.01, far: - box.min.z + deep * 0.01 } );
	camera.updateProjectionMatrix();
	renderer ??= new WebGLRenderer( { antialias: false, alpha: true, preserveDrawingBuffer: true } );
	renderer.toneMapping = NoToneMapping;
	renderer.outputColorSpace = SRGBColorSpace;
	renderer.setPixelRatio( 1 );
	renderer.setSize( W, H );
	renderer.setClearColor( 0, 0 );
	const shots = {};
	const originals = new Map();
	root.traverse( o => { if ( o.isMesh ) originals.set( o, o.material ); if ( o.isSprite || o.isLine || o.isPoints || o.isLight ) o.visible = false; } );
	const flat = m => {

		// Windows read as dark glass, as they do on a real one.
		if ( m.transparent && m.opacity < 0.95 && ! m.map ) return new MeshBasicMaterial( { color: 0x1a2430, side: DoubleSide, toneMapped: false } );
		const c = m.color ? m.color.clone() : new Color( 1, 1, 1 );
		if ( m.emissive && m.emissiveIntensity > 0 && ! m.emissiveMap ) c.add( m.emissive.clone().multiplyScalar( Math.min( 1, m.emissiveIntensity ) * 0.6 ) );
		return new MeshBasicMaterial( { color: c, map: m.map ?? null, vertexColors: m.vertexColors, side: DoubleSide, alphaTest: m.alphaTest || ( m.map && m.transparent ? 0.4 : 0 ), fog: false, toneMapped: false } );

	};
	for ( const [ o, m ] of originals ) o.material = Array.isArray( m ) ? m.map( flat ) : flat( m );
	renderer.render( scene, camera );
	shots.colour = renderer.domElement.toDataURL( 'image/png' );
	const depth = new ShaderMaterial( { ...DEPTH, side: DoubleSide } );
	for ( const [ o ] of originals ) o.material = Array.isArray( originals.get( o ) ) ? originals.get( o ).map( () => depth ) : depth;
	renderer.outputColorSpace = 'srgb-linear';
	renderer.render( scene, camera );
	shots.depth = renderer.domElement.toDataURL( 'image/png' );
	return { ...shots, w, h, deep: deep * 1.02, px: s, names: root.children.map( c => c.name ) };

};
window.captureReady = true;
