// node capture.mjs <World Drive checkout> <out folder> [id ...]
// Put --3d first for the views in deep.json, which look at each model nearly level, for the pieces with real depth.
// Photographs World Drive's 3D models (items.json) for relief.py: <id>.colour.png, <id>.depth.png, <id>.json.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [ repo, out, ...ids ] = process.argv.slice( 2 ).filter( a => a !== '--3d' );
const deep = process.argv.includes( '--3d' ) && JSON.parse( readFileSync( new URL( 'deep.json', import.meta.url ) ) );
const require = createRequire( import.meta.url );
const { chromium } = require( 'playwright' );
const { startVite } = await import( pathToFileURL( resolve( repo, 'scripts/worker-harness.mjs' ) ) );
const all = JSON.parse( readFileSync( new URL( 'items.json', import.meta.url ) ) );
const extra = deep ? Object.keys( deep ).filter( id => deep[ id ].item ).map( id => ( { id, ...deep[ id ].item } ) ) : [];
// The same model with more round it (glow.js)
for ( const [ id, { of, up } ] of Object.entries( deep || {} ) ) if ( of && of !== 'moon' ) { deep[ id ].view ??= deep[ of ].view; extra.push( { id, capture: { ...[ ...all, ...extra ].find( i => i.id === of ).capture, more: of, up } } ); }
const items = [ ...all, ...extra ].filter( i => i.capture && ( ! ids.length || ids.includes( i.id ) ) && ( ! deep || deep[ i.id ] ) );
if ( deep ) for ( const i of items ) i.capture.view = deep[ i.id ].view;
// A library model's front, so they all face the same way.
const library = JSON.parse( readFileSync( resolve( repo, 'public/library/library.json' ) ) );
for ( const { capture } of items ) if ( capture.from.startsWith( '/library/' ) ) capture.front = library.find( l => capture.from.endsWith( '/' + l.file ) )?.front;
mkdirSync( out, { recursive: true } );
const page_ = resolve( repo, 'src/drive-app/magnet-capture.js' );
copyFileSync( new URL( 'capture-page.js', import.meta.url ), page_ );
const drawn = [ 'eiffel', 'semi', 'bright', 'glow' ].map( n => [ new URL( n + '.js', import.meta.url ), resolve( repo, `src/drive-app/magnet-${ n }.js` ) ] );      // models drawn for the magnets
for ( const [ a, b ] of drawn ) copyFileSync( a, b );
const PORT = Number( process.env.PORT ) || 5599;
const vite = await startVite( PORT, {}, 'vite.drive.config.js' );
const browser = await chromium.launch( { args: [ '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] } );
try {

	const open = async () => {

		const page = await browser.newPage();
		page.on( 'pageerror', e => console.log( 'page:', e.message ) );
		await page.route( /^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort() );
		await page.route( `http://127.0.0.1:${ PORT }/magnet`, r => r.fulfill( { contentType: 'text/html', body: '<script type="module" src="/src/drive-app/magnet-capture.js"></script>' } ) );
		await page.route( '**/library/*.glb', r => r.fulfill( { path: resolve( repo, 'public/library', new URL( r.request().url() ).pathname.split( '/' ).pop() ), contentType: 'model/gltf-binary' } ) );
		await page.goto( `http://127.0.0.1:${ PORT }/magnet` );
		await page.waitForFunction( () => window.captureReady, null, { timeout: 60000 } );
		return page;

	};
	const queue = [ ...items ];
	// Two pages first load the same modules; vite may reload once while it packs three.js.
	await ( await open() ).close();
	await Promise.all( [ 0, 1, 2 ].map( async () => {

		const page = await open();
		for ( let item; item = queue.shift(); ) try {

			const shot = await page.evaluate( what => window.capture( what ), item.capture );
			for ( const k of [ 'colour', 'depth' ] ) writeFileSync( `${ out }/${ item.id }.${ k }.png`, Buffer.from( shot[ k ].split( ',' )[ 1 ], 'base64' ) );
			writeFileSync( `${ out }/${ item.id }.json`, JSON.stringify( { w: shot.w, h: shot.h, deep: shot.deep, px: shot.px } ) );

		} catch ( e ) { console.log( 'FAILED', item.id, e.message.split( '\n' )[ 0 ] ); }

	} ) );

} finally { await browser.close(); vite.stop(); rmSync( page_, { force: true } ); for ( const [ , b ] of drawn ) rmSync( b, { force: true } ); }
