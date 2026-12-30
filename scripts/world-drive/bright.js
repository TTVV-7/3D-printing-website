// Eight pieces of our own in blue, yellow, black and white, for magnets that are sold. Seen from the front (+z), about 10 across.
import { BoxGeometry, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Shape, SphereGeometry, TorusGeometry, Vector3 } from 'three';

const INK = { b: new Color( 0x1f6fd6 ), y: new Color( 0xf5c518 ), k: new Color( 0x1c1c1e ), w: new Color( 0xf4f4f2 ), g: new Color( 0x00ff66 ) };
const { sin, cos, PI, hypot, abs, atan2, floor, max, min, sqrt } = Math;

export function kit() {

	const root = new Group(), mat = new MeshBasicMaterial( { vertexColors: true } );
	// Every triangle gets one filament: paint is a letter, or a function of where it is.
	const add = ( g, paint, info ) => {

		if ( g.index ) g = g.toNonIndexed();
		const p = g.attributes.position, n = p.count, c = new Float32Array( n * 3 ), v = new Vector3(), q = new Vector3();
		for ( let i = 0; i < n; i += 3 ) {

			v.set( 0, 0, 0 ); for ( let k = 0; k < 3; k ++ ) v.add( q.fromBufferAttribute( p, i + k ) ); v.divideScalar( 3 );
			const ink = INK[ typeof paint === 'string' ? paint : paint( v.x, v.y, v.z, ...( info ? info( i / 3 ) : [] ) ) ];
			for ( let k = 0; k < 3; k ++ ) ink.toArray( c, ( i + k ) * 3 );

		}
		const out = new BufferGeometry(); out.setAttribute( 'position', p ); out.setAttribute( 'color', new Float32BufferAttribute( c, 3 ) );
		const m = new Mesh( out, mat ); root.add( m ); return m;

	};
	// A rounded body along a curve through [x, y, z, radius]. flat squashes it front to back.
	const tube = ( paint, pts, { flat = 1, n = 90, seg = 72 } = {} ) => {

		const curve = pts.length > 2 ? new CatmullRomCurve3( pts.map( p => new Vector3( ...p ) ), false, 'centripetal' ) : null, a = new Vector3( ...pts[ 0 ] ), b = new Vector3( ...pts.at( - 1 ) );
		const R = u => { const f = u * ( pts.length - 1 ), i = min( floor( f ), pts.length - 2 ), t = f - i, s = t * t * ( 3 - 2 * t ); return pts[ i ][ 3 ] * ( 1 - s ) + pts[ i + 1 ][ 3 ] * s; };
		const rings = [], C = 9;
		const ring = ( u, r, push ) => {

			const at = curve ? curve.getPoint( u ) : a.clone().lerp( b, u ), T = curve ? curve.getTangent( u ) : b.clone().sub( a ).normalize();
			const N = abs( T.z ) > .97 ? new Vector3( 1, 0, 0 ) : new Vector3().crossVectors( T, new Vector3( 0, 0, 1 ) ).normalize(), Z = new Vector3().crossVectors( N, T ).normalize();
			at.addScaledVector( T, push ); rings.push( { u, p: Array.from( { length: seg + 1 }, ( _, k ) => { const w = k / seg * 2 * PI; return at.clone().addScaledVector( N, r * cos( w ) ).addScaledVector( Z, r * sin( w ) * flat ); } ) } );

		};
		for ( let k = 0; k < C; k ++ ) { const w = k / C * PI / 2; ring( 0, R( 0 ) * sin( w ) + 1e-4, - R( 0 ) * cos( w ) ); }
		for ( let k = 0; k <= n; k ++ ) ring( k / n, R( k / n ), 0 );
		for ( let k = C - 1; k >= 0; k -- ) { const w = k / C * PI / 2; ring( 1, R( 1 ) * sin( w ) + 1e-4, R( 1 ) * cos( w ) ); }
		const pos = [], tag = [];
		for ( let i = 0; i < rings.length - 1; i ++ ) for ( let k = 0; k < seg; k ++ ) {

			const A = rings[ i ].p[ k ], B = rings[ i ].p[ k + 1 ], D = rings[ i + 1 ].p[ k ], E = rings[ i + 1 ].p[ k + 1 ], w = ( k + .5 ) / seg * 2 * PI;
			for ( const t of [ [ A, B, D ], [ B, E, D ] ] ) { for ( const q of t ) pos.push( q.x, q.y, q.z ); tag.push( [ ( rings[ i ].u + rings[ i + 1 ].u ) / 2, w > PI * 1.5 ? w - 2 * PI : w ] ); }

		}
		const g = new BufferGeometry(); g.setAttribute( 'position', new Float32BufferAttribute( pos, 3 ) );
		return add( g, paint, i => tag[ i ] );

	};
	const ball = ( paint, x, y, z, a, b = a, c = a, turn = 0, tip = 0 ) => add( new SphereGeometry( 1, 120, 90 ).scale( a, b, c ).rotateY( tip ).rotateZ( turn ).translate( x, y, z ), paint );
	const box = ( paint, x0, x1, y0, y1, z0, z1 ) => add( new BoxGeometry( x1 - x0, y1 - y0, z1 - z0 ).translate( ( x0 + x1 ) / 2, ( y0 + y1 ) / 2, ( z0 + z1 ) / 2 ), paint );
	const rod = ( paint, x, y, z, r, d, r2 = r ) => add( new CylinderGeometry( r2, r, d, 64 ).rotateX( PI / 2 ).translate( x, y, z ), paint );      // a disc facing us
	const hoop = ( paint, x, y, z, R, r ) => add( new TorusGeometry( R, r, 20, 90 ).translate( x, y, z ), paint );
	const slab = ( paint, pts, z0, z1, bevel = .12, r = 0 ) => {

		const s = new Shape(), n = pts.length;
		pts.forEach( ( p, i ) => {

			const a = pts[ ( i + n - 1 ) % n ], b = pts[ ( i + 1 ) % n ], R = p[ 2 ] ?? r, to = q => { const d = hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), t = min( R, d / 2.1 ) / d; return [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ]; };
			s[ i ? 'lineTo' : 'moveTo' ]( ...to( a ) ); s.quadraticCurveTo( p[ 0 ], p[ 1 ], ...to( b ) );

		} );
		s.closePath();
		return add( new ExtrudeGeometry( s, { depth: z1 - z0 - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: - bevel, bevelSegments: 5, curveSegments: 14 } ).translate( 0, 0, z0 + bevel ), paint );

	};
	return { root, add, tube, ball, box, rod, hoop, slab };

}

const MAKE = {

	macaw( { tube, ball, rod } ) {

		// Perch
		tube( 'k', [ [ - 3, - 2.55, .1, .42 ], [ - 1, - 2.75, .2, .46 ], [ 1.2, - 2.6, .1, .42 ], [ 3.1, - 2.75, 0, .36 ] ] );
		tube( 'k', [ [ 2.2, - 2.7, 0, .26 ], [ 2.9, - 2.1, 0, .2 ], [ 3.2, - 1.6, 0, .16 ] ] );
		// Tail: long feathers behind the perch
		for ( const [ x, y, z, c ] of [ [ 3.1, - 6.2, - .5, 'y' ], [ 2.75, - 6.9, - .3, 'b' ], [ 2.2, - 7.4, - .1, 'b' ] ] ) tube( c, [ [ .9, - 1.4, z, .55 ], [ 1.6, - 3.6, z, .42 ], [ x, y, z, .16 ] ], { flat: .6 } );
		// Body: yellow in front, blue behind; the head blue on top with a black chin
		tube( ( x, y, z, u, w ) => { const front = cos( w ); return front > - .1 + .25 * u ? 'y' : 'b'; },
			[ [ - .5, 3.0, 0, 1.02 ], [ - .35, 2.0, 0, 1.12 ], [ - .1, .7, 0, 1.52 ], [ .3, - .8, 0, 1.42 ], [ .95, - 2.0, - .1, .75 ] ] );
		ball( ( x, y ) => y > 3.25 + ( x + .8 ) * - .55 || x > .15 ? 'b' : 'y', - .72, 3.35, 0, 1.28, 1.2, 1.12 );
		ball( 'k', - 1.2, 2.55, .35, .6, .42, .8, - .5 );
		ball( 'w', - 1.32, 3.28, .5, .74, .78, .72, .15 );
		for ( const d of [ - .34, - .02, .3 ] ) tube( 'k', [ [ - 1.55 + d * .4, 2.95 + d, 1.16, .05 ], [ - 1.1 + d * .3, 2.86 + d, 1.2, .05 ] ] );
		rod( 'k', - 1.2, 3.62, 1.0, .26, .8 ); rod( 'y', - 1.2, 3.62, 1.02, .17, .86 ); rod( 'k', - 1.2, 3.62, 1.05, .09, .9 );
		// Beak
		tube( 'k', [ [ - 1.75, 3.42, .1, .62 ], [ - 2.35, 3.4, .1, .56 ], [ - 2.85, 2.95, .1, .4 ], [ - 2.95, 2.3, .1, .12 ] ] );
		tube( 'k', [ [ - 1.75, 2.75, .1, .42 ], [ - 2.3, 2.6, .1, .28 ] ] );
		// Wing: a shoulder and three rows of feathers
		ball( 'b', .5, 1.35, 1.2, .85, 1.25, .75, .25 );
		for ( let r = 2; r >= 0; r -- ) for ( let k = 0; k < 4; k ++ ) {

			const x = - .02 + k * .42 + r * .16, y = [ .35, - .65, - 1.6 ][ r ] + k * .14, z = 1.95 - r * .28 - abs( k - 1 ) * .12;
			tube( ( X, Y, Z, u, w ) => sin( w ) > .5 ? 'b' : 'k', [ [ x, y + .9, z - .25, .22 ], [ x + .1, y, z, .25 ], [ x + .32, y - .85, z - .15, .13 ] ], { n: 30, seg: 40 } );

		}
		// Feet
		for ( const x of [ - .5, .25 ] ) for ( const d of [ - .24, 0, .24 ] ) tube( 'w', [ [ x + d, - 2.05, .55, .15 ], [ x + d * 1.2, - 2.4, .72, .15 ], [ x + d * 1.3, - 2.85, .6, .1 ] ], { n: 20, seg: 24 } );

	},

	penguin( { tube, ball, rod } ) {

		// Tail and feet
		for ( const s of [ - 1, 1 ] ) { for ( const d of [ - .42, 0, .42 ] ) tube( 'k', [ [ s * .85, - 4.55, .5, .36 ], [ s * 1.0 + d, - 4.75, 1.35, .24 ] ], { n: 20, seg: 28 } ); }
		// Body: white in front, a black seam, blue sides
		const spine = [ [ 0, 3.2, - .1, .85 ], [ 0, 2.3, 0, 1.05 ], [ 0, .8, .1, 1.75 ], [ 0, - 1.4, .2, 2.1 ], [ 0, - 3.2, .15, 1.85 ], [ 0, - 4.1, 0, 1.2 ] ];
		tube( ( x, y, z, u, w ) => {

			const side = abs( cos( w ) ), edge = .74 - .1 * max( 0, y - .8 );
			if ( z < 0 || side > edge + .1 ) return 'b';
			if ( side > edge ) return 'k';
			return y > 1.35 - .5 * ( 1 - side ) ? 'y' : 'w';

		}, spine );
		// Flippers
		for ( const s of [ - 1, 1 ] ) tube( ( x, y, z, u, w ) => 'b', [ [ s * 1.35, 1.2, .1, .42 ], [ s * 2.25, - .2, .35, .5 ], [ s * 2.65, - 1.9, .3, .36 ], [ s * 2.75, - 2.7, .2, .16 ] ], { flat: .7 } );
		// Head, turned to the left
		ball( 'k', - .1, 3.75, .1, 1.08, 1.02, 1.05 );
		tube( 'y', [ [ .42, 3.95, .85, .24 ], [ .62, 3.35, .8, .36 ], [ .42, 2.72, .85, .32 ], [ .1, 2.2, .85, .26 ] ], { flat: .7 } );
		tube( 'k', [ [ - .8, 3.85, .35, .42 ], [ - 1.6, 3.82, .45, .22 ], [ - 2.35, 3.6, .5, .1 ] ] );
		tube( 'y', [ [ - 1.0, 3.6, .55, .2 ], [ - 1.6, 3.58, .56, .15 ], [ - 2.1, 3.48, .56, .08 ] ] );
		rod( 'w', - .38, 4.02, .95, .2, .5 ); rod( 'k', - .4, 4.02, .98, .11, .52 );

	},

	bee( { tube, ball, rod, slab } ) {

		// Legs
		for ( const s of [ - 1, 1 ] ) for ( const [ y, dx, dy ] of [ [ 1.7, 1.9, 1.1 ], [ .8, 2.5, - .5 ], [ .1, 2.1, - 2.3 ] ] ) tube( 'k', [ [ s * .6, y, - .3, .2 ], [ s * ( .6 + dx * .55 ), y + dy * .35 + .25, 0, .19 ], [ s * ( .6 + dx * .85 ), y + dy, - .3, .15 ] ], { n: 30, seg: 28 } );
		// Wings with veins
		for ( const s of [ - 1, 1 ] ) {

			const at = ( a, L, W, r, z ) => ( u, v ) => { const x = u * L, y = v * W; return [ s * ( .55 + x * cos( a ) - y * sin( a ) ), 1.1 + x * sin( a ) + y * cos( a ), z, r ]; };
			for ( const [ a, L, W, z ] of [ [ - .42, 3.6, .8, .15 ], [ .36, 4.9, 1.12, .55 ] ] ) {

				const q = at( a, L, W, .13, z + .34 );
				tube( 'w', [ [ ...q( .02, 0 ).slice( 0, 2 ), z, .25 ], [ ...q( .4, 0 ).slice( 0, 2 ), z, W * .8 ], [ ...q( .75, 0 ).slice( 0, 2 ), z, W ], [ ...q( .86, 0 ).slice( 0, 2 ), z, W * .8 ] ], { flat: .34 } );
				tube( 'b', [ q( .05, .1 ), q( .4, .42 ), q( .85, .5 ) ], { n: 30, seg: 20 } ); tube( 'b', [ q( .05, 0 ), q( .5, - .05 ), q( .97, - .05 ) ], { n: 30, seg: 20 } ); tube( 'b', [ q( .3, - .02 ), q( .55, - .4 ), q( .8, - .58 ) ], { n: 30, seg: 20 } );
				tube( 'b', [ q( .62, .46 ), q( .66, - .05 ) ], { n: 20, seg: 20 } );

			}

		}
		// Abdomen in bands, each a little fuller at its back edge; thorax; head
		const N = 6;
		for ( let i = N - 1; i >= 0; i -- ) { const t = i / ( N - 1 ), r = [ 1.15, 1.5, 1.55, 1.36, 1.0, .55 ][ i ], y = - .15 - i * .72; tube( i % 2 ? 'k' : 'y', [ [ 0, y + .3, .3, r * .93 ], [ 0, y - .2, .3, r ] ], { flat: .85, n: 14 } ); }
		tube( 'k', [ [ 0, - 4.15, .25, .28 ], [ 0, - 4.75, .2, .07 ] ], { n: 20 } );
		ball( 'y', 0, 1.25, .5, 1.3, 1.22, 1.15 );
		for ( let k = 0; k < 26; k ++ ) { const w = k / 26 * 2 * PI; tube( 'y', [ [ cos( w ) * 1.05, 1.25 + sin( w ) * .98, .95, .17 ], [ cos( w ) * 1.38, 1.25 + sin( w ) * 1.28, .6, .11 ] ], { n: 8, seg: 16 } ); }
		ball( 'k', 0, 2.75, .45, .98, .78, .8 );
		for ( const s of [ - 1, 1 ] ) { ball( 'b', s * .72, 2.86, .75, .36, .52, .5, s * .3 ); tube( 'k', [ [ s * .3, 3.3, .6, .14 ], [ s * .55, 4.1, .6, .13 ], [ s * 1.15, 4.6, .5, .17 ] ], { n: 30, seg: 24 } ); }

	},

	excavator( { tube, ball, box, rod, hoop, slab, add } ) {

		// Tracks
		for ( const [ z0, z1 ] of [ [ - 1.9, - .9 ], [ .9, 1.9 ] ] ) {

			slab( 'k', [ [ - 2.6, - 3.9 ], [ - 3.1, - 3.1 ], [ - 2.6, - 2.3 ], [ 2.8, - 2.3 ], [ 3.3, - 3.1 ], [ 2.8, - 3.9 ] ], z0, z1, .08, .55 );
			for ( let x = - 2.35; x < 2.7; x += .56 ) { box( 'k', x - .17, x + .17, - 4.05, - 3.8, z0, z1 + .12 ); box( 'k', x - .17, x + .17, - 2.4, - 2.16, z0, z1 + .12 ); }

		}
		for ( const [ x, r ] of [ [ - 2.35, .56 ], [ 2.55, .56 ] ] ) { rod( 'y', x, - 3.1, 1.95, r, .5 ); rod( 'k', x, - 3.1, 2.05, .2, .5 ); }
		for ( const x of [ - 1.25, - .4, .45, 1.3 ] ) rod( 'w', x, - 3.42, 1.9, .27, .45 );
		box( 'k', - 1.1, 1.2, - 2.35, - 1.85, - 1, 1.2 );
		// House, counterweight, engine cover
		slab( 'y', [ [ - 1.7, - 1.95 ], [ - 1.7, - .9 ], [ 3.0, - .75 ], [ 3.0, - 1.95 ] ], - 1.8, 1.8, .14, .12 );
		slab( 'y', [ [ .55, - .95 ], [ .55, .45 ], [ 2.4, .35, .4 ], [ 2.5, - .95 ] ], - 1.7, 1.6, .14, .15 );
		slab( 'k', [ [ 2.4, - 1.95 ], [ 2.4, .1, .3 ], [ 3.45, - .15, .7 ], [ 3.55, - 1.7, .4 ], [ 3.2, - 1.95 ] ], - 1.75, 1.72, .2, .2 );
		for ( const y of [ - .1, - .38, - .66 ] ) box( 'k', .95, 2.0, y - .075, y + .075, 1.5, 1.7 );
		tube( 'k', [ [ 1.6, .3, .6, .17 ], [ 1.6, 1.0, .6, .17 ] ], { n: 10 } );
		slab( 'b', [ [ - 1.5, - 1.35 ], [ - 1.5, - 1.12 ], [ 2.3, - 1.12 ], [ 2.3, - 1.35 ] ], 1.6, 1.88, .02 );
		// Cab
		slab( 'y', [ [ - 1.75, - 1.0 ], [ - 1.55, 1.25, .25 ], [ .4, 1.45, .25 ], [ .5, - 1.0 ] ], .2, 1.95, .12, .1 );
		slab( 'b', [ [ - 1.5, - .3 ], [ - 1.36, 1.0 ], [ - .62, 1.07 ], [ - .62, - .3 ] ], 1.7, 2.02, .02, .1 );
		slab( 'b', [ [ - .36, - .3 ], [ - .36, 1.1 ], [ .16, 1.14 ], [ .22, - .3 ] ], 1.7, 2.02, .02, .1 );
		slab( 'k', [ [ - 1.72, 1.2 ], [ - 1.7, 1.5 ], [ .55, 1.72 ], [ .55, 1.42 ] ], .1, 2.08, .06, .08 );
		// Boom, stick, bucket, rams
		slab( 'y', [ [ - 1.0, - 1.2 ], [ - 1.35, - .2, .4 ], [ - 2.3, 2.9, 1.2 ], [ - 4.1, 4.15, .35 ], [ - 4.5, 3.75, .3 ], [ - 3.2, 2.55, 1.2 ], [ - 2.5, .1, 1 ], [ - 2.2, - 1.2 ] ], - .75, .35, .12, .2 );
		slab( 'y', [ [ - 3.75, 4.55 ], [ - 4.4, 4.5 ], [ - 5.55, - .1 ], [ - 5.15, - .3 ], [ - 4.0, 3.2 ] ], - .5, .75, .12, .2 );
		slab( 'k', [ [ - 5.6, .2 ], [ - 4.75, .05 ], [ - 4.05, - .85 ], [ - 4.0, - 1.6 ], [ - 4.6, - 1.35 ], [ - 5.5, - 1.75, .7 ], [ - 6.3, - 1.1, .8 ], [ - 6.2, - .3, .4 ] ], - .8, 1.0, .12, .15 );
		for ( const z of [ .95, .35 ] ) slab( 'w', [ [ - 4.1, - 1.35 ], [ - 3.75, - 1.75 ], [ - 4.45, - 1.55 ] ], z - .25, z + .15, .03 );
		tube( 'w', [ [ - 1.75, .1, .7, .16 ], [ - 2.55, 1.7, .7, .16 ] ], { n: 10 } ); tube( 'k', [ [ - 1.35, - .9, .7, .27 ], [ - 1.95, .5, .7, .27 ] ], { n: 10 } );
		tube( 'k', [ [ - 2.4, 3.55, .1, .25 ], [ - 3.05, 4.15, .1, .25 ] ], { n: 10 } ); tube( 'w', [ [ - 3.0, 4.1, .1, .15 ], [ - 3.95, 4.5, .1, .15 ] ], { n: 10 } );
		for ( const [ x, y ] of [ [ - 4.15, 3.85 ], [ - 5.3, .05 ] ] ) rod( 'k', x, y, .8, .24, .3 );

	},

	sailboat( { tube, ball, slab, box, add } ) {

		// Sea
		for ( const [ y, z, c, s ] of [ [ - 3.75, .5, 'b', 0 ], [ - 4.35, 1.0, 'b', 1.1 ] ] ) tube( c, Array.from( { length: 15 }, ( _, i ) => [ - 4.6 + i * .657, y + .2 * sin( i * 1.55 + s ), z, .46 ] ), { n: 200 } );
		for ( const [ y, z, s, x0, x1 ] of [ [ - 3.42, .95, 0, 1, 13 ], [ - 4.05, 1.45, 1.1, 0, 14 ] ] ) tube( 'w', Array.from( { length: x1 - x0 + 1 }, ( _, i ) => [ - 4.6 + ( i + x0 ) * .657, y + .2 * sin( ( i + x0 ) * 1.55 + s ), z, .15 ] ), { n: 160, seg: 24 } );
		// Hull with a white sheer stripe, and a cabin
		add( ( () => {

			const pos = [], P = ( u, v ) => { const t = u * 2 - 1, half = 1.25 * ( 1 - abs( t ) ** 2.6 * ( t < 0 ? 1 : .55 ) ), y = - 1.75 + .5 * t * t * ( t < 0 ? 1.1 : .5 ), low = - 3.75 + .9 * abs( t ) ** 4; return [ - .05 + t * ( 4.15 - .85 * v ) - .25 * v, y + ( low - y ) * v, .1 + half * sqrt( 1 - .75 * v * v ) ]; };
			for ( let i = 0; i < 120; i ++ ) for ( let k = 0; k < 60; k ++ ) { const [ A, B, C, D ] = [ [ 0, 0 ], [ 1, 0 ], [ 0, 1 ], [ 1, 1 ] ].map( ( [ a, b ] ) => P( ( i + a ) / 120, ( k + b ) / 60 ) ); pos.push( ...A, ...B, ...C, ...B, ...D, ...C ); }
			const g = new BufferGeometry(); g.setAttribute( 'position', new Float32BufferAttribute( pos, 3 ) ); return g;

		} )(), ( x, y, z ) => { const t = ( x + .05 ) / 4.1, top = - 1.75 + .5 * t * t * ( t < 0 ? 1.1 : .5 ), d = top - y; return d < .28 ? 'k' : d < .62 ? 'w' : 'b'; } );
		slab( 'w', [ [ - 1.4, - 1.9 ], [ - 1.1, - 1.05 ], [ 1.4, - 1.05 ], [ 1.7, - 1.9 ] ], - .5, .85, .15, .2 );
		for ( const x of [ - .55, .15, .85 ] ) ball( 'k', x, - 1.42, .82, .2, .2, .2 );
		// Mast and boom
		tube( 'k', [ [ - .35, - 1.8, .1, .16 ], [ - .35, 4.9, .1, .12 ] ], { n: 20 } ); tube( 'k', [ [ - .35, - .68, .25, .13 ], [ 3.35, - .55, .4, .12 ] ], { n: 20 } );
		// Sails, full of wind; rows of panels
		const sail = ( A, B, C, puff, z, paint, bow ) => {      // A top, B foot at the mast, C foot at the far end

			const pos = [], N = 90, P = ( u, v ) => { const w = v * ( 1 - u ) , x = A[ 0 ] * u + ( B[ 0 ] * ( 1 - v ) + C[ 0 ] * v ) * ( 1 - u ), y = A[ 1 ] * u + ( B[ 1 ] * ( 1 - v ) + C[ 1 ] * v ) * ( 1 - u ), e = bow * v * sin( PI * u ) * ( C[ 0 ] > B[ 0 ] ? 1 : - 1 ); return [ x + e, y + .3 * e * ( e < 0 ? - 1 : 1 ), z + puff * sin( PI * min( 1, v * .9 + .06 ) ) * sin( PI * ( u * .8 + .12 ) ) ]; };
			for ( let i = 0; i < N; i ++ ) for ( let k = 0; k < N; k ++ ) { const [ a, b, c, d ] = [ [ 0, 0 ], [ 1, 0 ], [ 0, 1 ], [ 1, 1 ] ].map( ( [ p, q ] ) => P( ( i + p ) / N, ( k + q ) / N ) ); pos.push( ...a, ...b, ...c, ...b, ...d, ...c ); }
			const g = new BufferGeometry(); g.setAttribute( 'position', new Float32BufferAttribute( pos, 3 ) ); add( g, paint );

		};
		sail( [ - .18, 4.75 ], [ - .18, - .42 ], [ 3.3, - .3 ], 1.3, .3, ( x, y ) => { const v = y - x * .12; return v > 2.55 ? 'b' : v > .95 && v < 1.55 ? 'y' : [ .15, 2.0 ].some( s => abs( v - s ) < .06 ) ? 'k' : 'w'; }, .55 );
		sail( [ - .55, 4.2 ], [ - .75, - .75 ], [ - 3.95, - 1.0 ], 1.1, .25, ( x, y ) => { const v = y + x * .1; return v > .1 && v < .24 || v > 1.6 && v < 1.74 ? 'k' : 'y'; }, - .25 );
		slab( 'b', [ [ - .3, 5.35 ], [ - .3, 4.85 ], [ - 1.4, 5.1 ] ], 0, .4, .05 );

	},

	submarine( { tube, ball, box, rod, hoop, slab } ) {

		// A small research submarine: glass nose, floats, thrusters, lamps, a sample arm
		for ( const z of [ - 1.1, 1.25 ] ) { tube( 'k', [ [ - 2.7, - 2.75, z, .24 ], [ 2.6, - 2.75, z, .24 ] ], { n: 20 } ); for ( const x of [ - 1.7, 0, 1.7 ] ) tube( 'k', [ [ x, - 1.4, z * .8, .17 ], [ x, - 2.7, z, .17 ] ], { n: 10 } ); }
		// Hull
		tube( ( x ) => x > 1.0 && x < 1.5 ? 'w' : x > 1.5 && x < 1.72 ? 'k' : 'y', [ [ - 1.7, 0, 0, 1.92 ], [ 0, 0, 0, 2.05 ], [ 1.6, 0, 0, 1.8 ], [ 3.2, .1, 0, 1.0 ], [ 4.0, .15, 0, .5 ] ], { n: 160, seg: 120 } );
		// Glass nose in a black ring
		ball( 'b', - 2.3, 0, .15, 1.95, 1.82, 1.85 );
		tube( 'k', [ [ - 1.55, - 1.95, .25, .2 ], [ - 1.5, - 1.3, 1.45, .2 ], [ - 1.45, 0, 2.05, .2 ], [ - 1.5, 1.3, 1.45, .2 ], [ - 1.55, 1.95, .25, .2 ] ] );
		tube( 'w', [ [ - 3.35, .75, 1.35, .15 ], [ - 2.95, 1.2, 1.35, .15 ], [ - 2.4, 1.42, 1.35, .13 ] ], { n: 30 } ); ball( 'w', - 3.55, .3, 1.35, .16 );
		// Portholes
		for ( const x of [ - .35, .55 ] ) { rod( 'k', x, .2, 1.95, .44, .5 ); rod( 'b', x, .2, 2.02, .27, .55 ); }
		// Float on top with a hatch, rail and mast
		tube( ( x ) => x < - 1 ? 'w' : 'y', [ [ - 1.2, 1.95, .2, .55 ], [ .4, 2.1, .2, .62 ], [ 1.9, 1.9, .2, .48 ] ] );
		slab( 'k', [ [ - .5, 2.4 ], [ - .4, 3.1 ], [ .75, 3.1 ], [ .85, 2.4 ] ], - .5, .85, .12, .1 ); slab( 'b', [ [ - .7, 3.05 ], [ - .7, 3.35 ], [ 1.05, 3.35 ], [ 1.05, 3.05 ] ], - .6, 1.0, .1, .1 );
		tube( 'k', [ [ 1.7, 2.1, .1, .15 ], [ 1.7, 4.0, .1, .13 ] ], { n: 10 } ); ball( 'y', 1.7, 4.15, .1, .27 );
		// Tail: fins, propeller in a shroud
		slab( 'b', [ [ 2.5, .8 ], [ 3.1, 2.3 ], [ 4.0, 2.3 ], [ 3.9, .5 ] ], - .2, .25, .1, .15 ); slab( 'b', [ [ 2.6, - .7 ], [ 3.2, - 2.0 ], [ 4.0, - 2.0 ], [ 3.9, - .3 ] ], - .2, .25, .1, .15 );
		slab( 'k', [ [ 4.35, - 1.25 ], [ 4.35, 1.55 ], [ 5.05, 1.45 ], [ 5.05, - 1.15 ] ], - .6, .75, .2, .15 ); slab( 'w', [ [ 4.42, .0 ], [ 4.42, .3 ], [ 5.3, .3 ], [ 5.3, .0 ] ], .3, .95, .1, .1 );
		// Thruster on its side, lamps, arm
		tube( 'k', [ [ 1.3, - .95, 1.75, .46 ], [ 2.5, - .95, 1.6, .46 ] ], { n: 20 } ); tube( 'w', [ [ 1.75, - .95, 1.72, .5 ], [ 1.95, - .95, 1.7, .5 ] ], { n: 10 } );
		tube( 'k', [ [ - 2.1, - 1.75, .9, .2 ], [ - 3.0, - 2.2, 1.0, .2 ], [ - 4.0, - 1.95, 1.0, .18 ] ] ); tube( 'k', [ [ - 4.0, - 1.95, 1, .16 ], [ - 4.65, - 1.6, 1, .13 ] ], { n: 10 } ); tube( 'k', [ [ - 4.0, - 1.95, 1, .16 ], [ - 4.65, - 2.35, 1, .13 ] ], { n: 10 } );
		tube( 'k', [ [ - 2.0, 1.8, .6, .2 ], [ - 2.6, 2.2, .7, .28 ] ], { n: 10 } ); ball( 'y', - 2.85, 2.25, .75, .34 );

	},

	balloon( { add, tube, ball, box, slab } ) {

		// Envelope: gores, each a little proud of its seams, blue and yellow with a zigzag belt
		const R = t => { const w = t * PI; return t < .52 ? 3.75 * sin( min( w / .52 / 2, PI / 2 ) ) : .8 + 2.95 * cos( ( t - .52 ) / .48 * PI / 2 ) ** .8; }, Y = t => t < .52 ? 1.5 + 3.5 * cos( t / .52 * PI / 2 ) : 1.5 - 4.3 * ( t - .52 ) / .48;
		const pos = [], tag = [], G = 16, N = 150, K = 384;
		const P = ( i, k ) => { const t = i / N, a = k / K * 2 * PI, r = R( t ) * ( 1 - .045 * abs( cos( a * G / 2 ) ) ** 8 ); return [ r * cos( a ), Y( t ), r * sin( a ) ]; };
		for ( let i = 0; i < N; i ++ ) for ( let k = 0; k < K; k ++ ) { const A = P( i, k ), B = P( i, k + 1 ), C = P( i + 1, k ), D = P( i + 1, k + 1 ); pos.push( ...A, ...B, ...C, ...B, ...D, ...C ); const q = [ ( i + .5 ) / N, ( k + .5 ) / K * G + .5 ]; tag.push( q, q ); }
		const g = new BufferGeometry(); g.setAttribute( 'position', new Float32BufferAttribute( pos, 3 ) );
		add( g, ( x, y, z, t, s ) => {

			const n = floor( s ), f = s - n, zig = abs( f - .5 ) * 2, v = y - 1.35 - ( zig - .5 ) * .9;
			if ( t < .07 ) return 'w';
			if ( t > .97 ) return 'k';
			if ( abs( v ) < .5 ) return 'w';
			if ( abs( v ) < .82 ) return 'k';
			return n % 2 ? 'b' : 'y';

		}, i => tag[ i ] );
		// Ropes and basket
		for ( const [ x, z ] of [ [ - .72, .5 ], [ .72, .5 ], [ - .3, .8 ], [ .3, .8 ] ] ) tube( 'k', [ [ x * 1.0, - 2.75, z, .11 ], [ x * .95, - 3.95, z, .11 ] ], { n: 10, seg: 20 } );
		slab( 'y', [ [ - .85, - 3.95 ], [ .85, - 3.95 ], [ .7, - 5.2 ], [ - .7, - 5.2 ] ], - .7, .95, .15, .15 );
		tube( 'k', [ [ - .85, - 3.95, .8, .17 ], [ .85, - 3.95, .8, .17 ] ], { n: 10 } );
		for ( const y of [ - 4.4, - 4.8 ] ) box( 'k', - .74, .74, y - .07, y + .07, .7, 1.03 );

	},

	starry( { tube, ball, rod, slab, box, hoop } ) {

		// After van Gogh's Starry Night (1889): the sky as strokes that follow the wind, round the stars and two great swirls
		const W = 5.4, H = 4.2, seed = ( s => () => ( s = ( s * 16807 ) % 2147483647 ) / 2147483647 )( 11 );
		slab( 'b', [ [ - W, - H ], [ - W, H ], [ W, H ], [ W, - H ] ], - .7, 0, .1, .35 );
		const eyes = [ [ - .2, .95, 1.35, 1 ], [ 1.75, .25, .95, - 1 ] ], stars = [ [ - 4.35, 3.15, .3 ], [ - 2.6, 3.35, .34 ], [ - .7, 3.4, .28 ], [ 1.6, 2.9, .34 ], [ - 1.9, .3, .4 ], [ - 4.5, 1.2, .26 ] ], moon = [ 3.95, 2.75, .8 ];
		const inside = ( x, y, m = .2 ) => abs( x ) < W - m && y < H - m && y > ground( x ) + .1;
		const ground = x => - 1.05 + .28 * sin( x * .9 + .6 ) + .22 * max( 0, x - 1 ) * .55;
		const field = ( x, y ) => {

			let vx = 1, vy = .32 * cos( x * .85 + .4 );
			for ( const [ a, b, r, s ] of eyes ) { const dx = x - a, dy = y - b, d = hypot( dx, dy ), k = 3.2 * Math.exp( - ( ( d / r ) ** 2 ) ); vx += k * s * ( dy ) / ( d + .1 ) - k * .25 * dx / ( d + .1 ); vy += - k * s * ( dx ) / ( d + .1 ) - k * .25 * dy / ( d + .1 ); }
			const d = hypot( vx, vy ); return [ vx / d, vy / d ];

		};
		const lamps = [ ...stars, moon ], taken = [];
		const free = ( x, y, r ) => inside( x, y ) && lamps.every( ( [ a, b, q ] ) => hypot( x - a, y - b ) > q * 2.35 ) && taken.every( t => hypot( t[ 0 ] - x, t[ 1 ] - y ) > r );
		// The swirls: arms that wind in, white and yellow by turns
		for ( const [ a, b, r, s ] of eyes ) for ( let k = 0; k < 4; k ++ ) {

			const p = Array.from( { length: 26 }, ( _, i ) => { const t = i / 25, w = s * ( t * 4.2 + k * PI / 2 ), q = r * ( .1 + 1.0 * t ); return [ a + q * cos( w ) * 1.12, b + q * sin( w ), .3 + .3 * ( 1 - t ), .15 ]; } ).filter( q => inside( q[ 0 ], q[ 1 ], .1 ) );
			taken.push( ...p ); tube( k % 2 ? 'y' : 'w', p, { n: 90, seg: 20 } );

		}
		for ( let n = 0; n < 6000; n ++ ) {

			let x = ( seed() * 2 - 1 ) * W, y = seed() * ( H + 1.4 ) - 1.2; if ( ! free( x, y, .33 ) ) continue;
			const line = [ [ x, y ] ];
			for ( const dir of [ 1, - 1 ] ) { let a = x, b = y; for ( let k = 0; k < 16; k ++ ) { const [ u, v ] = field( a, b ); a += u * .13 * dir; b += v * .13 * dir; if ( ! free( a, b, .33 ) ) break; dir > 0 ? line.push( [ a, b ] ) : line.unshift( [ a, b ] ); } }
			if ( line.length < 5 ) continue;
			taken.push( ...line );
			const near = min( ...eyes.map( ( [ a, b, r ] ) => hypot( x - a, y - b ) / r ) ), q = seed(), c = q < .3 ? 'y' : q < .78 ? 'w' : 'b', z = .2;
			tube( c, line.map( ( [ a, b ], i ) => [ a, b, z + .1 * seed() * 0, i % ( line.length - 1 ) ? .13 : .09 ] ), { n: 30, seg: 16 } );

		}
		// Stars and the moon in their rings
		for ( const [ x, y, r ] of lamps ) { const m = r > .5; if ( ! m ) ball( 'y', x, y, .1, r, r, r * .9 ); hoop( 'w', x, y, .12, r * 1.36, .125 ); for ( let k = 0, n = m ? 14 : 9; k < n; k ++ ) { const a = k / n * 2 * PI, a2 = a + PI / n * 1.15, R = r * ( m ? 1.8 : 1.95 ); tube( k % 2 ? 'y' : m ? 'y' : 'w', [ [ x + R * cos( a ), y + R * sin( a ), .12, .11 ], [ x + R * cos( ( a + a2 ) / 2 ), y + R * sin( ( a + a2 ) / 2 ), .12, .125 ], [ x + R * cos( a2 ), y + R * sin( a2 ), .12, .11 ] ], { n: 10, seg: 14 } ); } }
		tube( 'y', [ - 1.9, - 1.2, - .5, 0, .5, 1.2, 1.9 ].map( w => [ moon[ 0 ] - .1 + .55 * cos( w ), moon[ 1 ] + .55 * sin( w ), .3, .06 + .24 * cos( w / 1.35 ) ** 2 ] ), { n: 50, seg: 30 } );
		// Hills, village, church
		const land = ( c, f, z, r ) => { const p = []; for ( let x = - W + .1; x <= W - .1; x += .3 ) p.push( [ x, f( x ) ] ); slab( c, [ [ - W + .08, - H + .08 ], ...p, [ W - .08, - H + .08 ] ], - .2, z, .1, r ); };
		land( 'b', ground, .3, .1 ); for ( const d of [ .32, .72 ] ) tube( 'w', Array.from( { length: 14 }, ( _, i ) => { const x = - 1.2 + i * .47; return [ x, ground( x ) - d + .06 * sin( i ), .3, .1 ]; } ), { n: 80, seg: 16 } );
		land( 'k', x => - 2.35 + .18 * sin( x * 1.3 ), .55, .1 );
		for ( const [ x, y, w, h, c ] of [ [ - 1.0, - 3.3, .8, .75, 'b' ], [ .1, - 3.0, .7, .7, 'w' ], [ 2.55, - 3.05, .75, .7, 'b' ], [ 3.65, - 3.25, .85, .7, 'w' ], [ 4.6, - 2.9, .6, .65, 'b' ], [ 1.0, - 3.55, .8, .6, 'b' ], [ 2.4, - 3.85, .8, .5, 'w' ] ] ) {

			slab( c, [ [ x - w / 2, y - h / 2 ], [ x - w / 2, y + h / 2 ], [ x + w / 2, y + h / 2 ], [ x + w / 2, y - h / 2 ] ], .3, .95, .05 );
			slab( 'k', [ [ x - w * .66, y + h / 2 ], [ x, y + h / 2 + .42 ], [ x + w * .66, y + h / 2 ] ], .3, 1.05, .05 ); box( 'y', x - .14, x + .14, y - .16, y + .17, .5, 1.02 );

		}
		slab( 'w', [ [ 1.3, - 3.0 ], [ 1.3, - 1.9 ], [ 1.8, - 1.9 ], [ 1.8, - 3.0 ] ], .3, 1.15, .06 ); slab( 'k', [ [ 1.14, - 1.95 ], [ 1.55, - .3 ], [ 1.96, - 1.95 ] ], .3, 1.2, .06 ); box( 'y', 1.43, 1.67, - 2.55, - 2.15, .8, 1.22 );
		// Cypress
		for ( const [ x0, x1, x2, top, r, z ] of [ [ - 3.3, - 3.55, - 3.3, 2.75, .55, .75 ], [ - 3.85, - 4.15, - 3.8, .9, .45, .6 ], [ - 2.75, - 2.65, - 2.95, .6, .42, .65 ], [ - 3.05, - 3.0, - 3.15, 1.7, .4, .95 ], [ - 3.6, - 3.7, - 3.45, 1.6, .38, 1.0 ] ] ) tube( 'k', [ [ x0, - 3.75, z - .15, r ], [ x1, - 1.6, z, r * 1.1 ], [ ( x1 + x2 ) / 2 + .12, ( top - 1.6 ) / 2, z, r * .7 ], [ x2, top, z - .1, .09 ] ], { n: 60 } );

	},

};

export function bright( id ) {

	const k = kit(); MAKE[ id ]( k ); return k.root;

}
