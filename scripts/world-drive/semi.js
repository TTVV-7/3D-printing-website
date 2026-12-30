// A semi truck of our own design, for pieces that are sold: no maker's truck, name or badge. Front to the left (-x), metres.
import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, Path, Shape, SphereGeometry } from 'three';

export function semi() {

	const root = new Group(), mat = c => new MeshBasicMaterial( { color: c } );
	const CAB = mat( 0x00c040 ), BAND = mat( 0xe0a020 ), CHROME = mat( 0x8f959c ), DARK = mat( 0x151517 ), LAMP = mat( 0xfff0a0 );
	const add = ( m, g ) => { root.add( new Mesh( g, m ) ); };
	const box = ( m, x0, x1, y0, y1, z0, z1 ) => add( m, new BoxGeometry( x1 - x0, y1 - y0, z1 - z0 ).translate( ( x0 + x1 ) / 2, ( y0 + y1 ) / 2, ( z0 + z1 ) / 2 ) );
	// A side view, rounded at its corners, given a width from z0 to z1. bevel rounds its edges.
	const outline = ( pts, r, S = Shape ) => {

		const s = new S(), n = pts.length;
		pts.forEach( ( p, i ) => {

			const a = pts[ ( i + n - 1 ) % n ], b = pts[ ( i + 1 ) % n ], R = p[ 2 ] ?? r;
			const to = q => { const d = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), t = Math.min( R, d / 2.1 ) / d; return [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ]; };
			s[ i ? 'lineTo' : 'moveTo' ]( ...to( a ) ); s.quadraticCurveTo( p[ 0 ], p[ 1 ], ...to( b ) );

		} );
		s.closePath(); return s;

	};
	const slab = ( m, shape, z0, z1, bevel = 0 ) => add( m, new ExtrudeGeometry( shape, { depth: z1 - z0 - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: - bevel, bevelSegments: 5, curveSegments: 12 } ).translate( 0, 0, z0 + bevel ) );
	const both = f => { f( 1 ); f( - 1 ); };
	const across = ( m, z0, z1, s, shape, bevel = 0 ) => s > 0 ? slab( m, shape, z0, z1, bevel ) : slab( m, shape, - z1, - z0, bevel );
	const round = ( m, x, y, z0, z1, r, r2 = r ) => add( m, new CylinderGeometry( r2, r, z1 - z0, 40 ).rotateX( Math.PI / 2 ).translate( x, y, ( z0 + z1 ) / 2 ) );
	const arch = ( x, y, r, R, a0, a1 ) => { const s = new Shape(); s.absarc( x, y, R, a0, a1 ); s.absarc( x, y, r, a1, a0, true ); s.closePath(); return s; };

	// The frame, the plate a trailer rests on, and the wheels
	box( DARK, - 3.1, 4.25, .72, 1.02, - .5, .5 ); box( DARK, 1.0, 1.75, .55, 1.5, - 1.0, 1.0 );
	slab( CHROME, outline( [ [ 2.05, 1.18 ], [ 3.55, 1.18 ], [ 3.75, 1.05 ], [ 1.85, 1.05 ] ], .05 ), - .55, .55 ); add( DARK, new CylinderGeometry( .3, .3, .1, 32 ).translate( 2.8, 1.24, 0 ) );
	for ( const [ x, w ] of [ [ - 2.25, .34 ], [ 2.15, .6 ], [ 3.45, .6 ] ] ) both( s => {

		const z = [ 1.24 - w, 1.24 ], at = ( a, b ) => s > 0 ? [ a, b ] : [ - b, - a ];
		round( DARK, x, .55, ...at( ...z ), .55 ); round( CHROME, x, .55, ...at( 1.2, 1.27 ), .33 ); round( DARK, x, .55, ...at( 1.2, 1.285 ), .2 ); round( CHROME, x, .55, ...at( 1.2, 1.36 ), .13, .1 );

	} );
	// Mudguards: body colour in front, one long pair over the rear wheels
	both( s => {

		across( CAB, .72, 1.27, s, arch( - 2.25, .55, .64, .86, - .1, Math.PI * .97 ), .06 );
		across( CHROME, .66, 1.24, s, arch( 2.15, .55, .64, .74, Math.PI * .42, Math.PI * 1.0 ) ); across( CHROME, .66, 1.24, s, arch( 3.45, .55, .64, .74, 0, Math.PI * .58 ) );
		across( CHROME, .66, 1.24, s, outline( [ [ 2.0, 1.19 ], [ 3.6, 1.19 ], [ 3.6, 1.29 ], [ 2.0, 1.29 ] ], .02 ) );

	} );
	// Bonnet, sloping to a rounded nose, and the cab with a tall sleeper that rises in one sweep
	slab( CAB, outline( [ [ - 3.05, .82 ], [ - 3.12, 1.62, .35 ], [ - 1.35, 2.02 ], [ - 1.2, .82 ] ], .1 ), - .86, .86, .16 );
	slab( CAB, outline( [ [ - 1.5, .84 ], [ - 1.5, 1.98 ], [ - .98, 2.86, .12 ], [ - .3, 3.5, .7 ], [ 1.18, 3.66, .28 ], [ 1.22, .84 ] ], .06 ), - 1.2, 1.2, .1 );
	// Nose: grille with bars, bumper, lamps
	box( CHROME, - 3.2, - 2.98, .86, 1.52, - .55, .55 ); for ( let z = - .4; z < .45; z += .2 ) box( DARK, - 3.24, - 3.1, .93, 1.45, z - .06, z + .06 );
	slab( CHROME, outline( [ [ - 3.42, .4 ], [ - 3.42, .8 ], [ - 2.86, .8 ], [ - 2.95, .4 ] ], .08 ), - 1.24, 1.24, .05 );
	both( s => { across( LAMP, .66, 1.0, s, outline( [ [ - 3.12, 1.0 ], [ - 3.08, 1.36 ], [ - 2.72, 1.42 ], [ - 2.86, 1.02 ] ], .08 ), .04 ); } );
	// Glass
	slab( DARK, outline( [ [ - 1.55, 2.06 ], [ - 1.09, 2.82 ], [ - .9, 2.82 ], [ - 1.3, 2.06 ] ], .05 ), - 1.04, 1.04 );
	both( s => {

		across( DARK, 1.15, 1.23, s, outline( [ [ - 1.18, 2.02 ], [ - .76, 2.74 ], [ - .3, 2.74 ], [ - .3, 2.02 ] ], .1 ) );
		across( DARK, 1.15, 1.23, s, outline( [ [ .14, 2.1 ], [ .14, 2.74 ], [ .82, 2.74 ], [ .82, 2.1 ] ], .14 ) );
		// The band: a sweep that climbs toward the back
		across( BAND, 1.15, 1.225, s, outline( [ [ - 1.42, 1.42 ], [ - .2, 1.42, .5 ], [ 1.16, 1.72 ], [ 1.16, 1.98 ], [ - .2, 1.68, .5 ], [ - 1.42, 1.62 ] ], .02 ) );
		// Door line and handle, step and fuel tank
		across( DARK, 1.15, 1.215, s, outline( [ [ - .2, .98 ], [ - .2, 2.8 ], [ - .15, 2.8 ], [ - .15, .98 ] ], .005 ) );
		const at = ( a, b ) => s > 0 ? [ a, b ] : [ - b, - a ];
		add( CHROME, new CylinderGeometry( .36, .36, 1.3, 36 ).rotateZ( Math.PI / 2 ).translate( .36, .66, s * .86 ) );
		for ( const x of [ .02, .7 ] ) add( DARK, new CylinderGeometry( .375, .375, .08, 36 ).rotateZ( Math.PI / 2 ).translate( x, .66, s * .86 ) );
		box( CHROME, - 1.3, - .45, .36, .5, ...at( .7, 1.24 ) ); box( DARK, - 1.24, - .5, .5, .68, ...at( .7, 1.1 ) ); box( CHROME, - 1.3, - .45, .68, .8, ...at( .7, 1.2 ) );
		// Mirror, and the exhaust with its shield
		box( CHROME, - 1.62, - 1.42, 2.1, 2.72, ...at( 1.2, 1.44 ) );
		add( CHROME, new CylinderGeometry( .115, .115, 3.2, 28 ).translate( 1.42, 2.6, s * 1.02 ) ); add( CHROME, new CylinderGeometry( .185, .185, 1.7, 28 ).translate( 1.42, 2.15, s * 1.02 ) ); add( DARK, new CylinderGeometry( .125, .115, .14, 28 ).translate( 1.42, 4.24, s * 1.02 ) );

	} );
	for ( let z = - .8; z < .9; z += .4 ) add( LAMP, new SphereGeometry( .085, 16, 12 ).translate( - .74, 3.12, z ) );
	return root;

}
