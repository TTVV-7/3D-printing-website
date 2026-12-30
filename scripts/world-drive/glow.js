// What the pieces with glow-in-the-dark green have besides the model: water, a beam of light, a star. Drawn with bright.js's kit round the
// photographed model, as seen: it is 10 across its longer side with its middle at 0, x to the right, y up, z toward us. 'g' glows.
const { sin, cos, PI, hypot, max } = Math;

// Water: a crest from x0 to x1, y = f(x), down to `low`, rounded off at both ends
const sea = ( { slab }, c, x0, x1, f, low, z0, z1, r = .1 ) => {

	const p = []; for ( let i = 0, n = Math.round( ( x1 - x0 ) / .16 ); i <= n; i ++ ) { const x = x0 + ( x1 - x0 ) * i / n; p.push( [ x, f( x ) - .8 * max( 0, 1 - ( x - x0 ) / .9 ) ** 2 - .8 * max( 0, 1 - ( x1 - x ) / .9 ) ** 2 ] ); }
	slab( c, [ [ x0 + .3, low, .5 ], ...p, [ x1 - .3, low, .5 ] ], z0, z1, .16, r );

};
// Round swells
const roll = ( base, size, long, at = 0 ) => x => { const w = ( x - at ) / long * 2 * PI; return base + size * ( sin( w ) + .22 * cos( 2 * w ) ); };
const star = ( x, y, R, r, turn = 0 ) => Array.from( { length: 10 }, ( _, i ) => { const a = PI / 2 + turn + i * PI / 5, q = i % 2 ? r : R; return [ x + q * cos( a ), y + q * sin( a ), .22 ]; } );

const MORE = {

	// Leaping out of glowing water
	orca( k ) {

		const { tube, ball } = k;
		sea( k, 'g', - 2.6, 5.6, roll( - 2.75, .3, 2.05, 1.0 ), - 4.75, - .8, .35 );
		sea( k, 'w', - 2.45, 5.45, roll( - 3.3, .24, 1.75, .3 ), - 4.8, .2, 1.05 );
		sea( k, 'g', - 2.4, 5.4, roll( - 3.62, .26, 1.75, .4 ), - 4.9, .9, 1.7 );
		// Spray thrown up where the tail leaves the water
		for ( const [ x, a, b, r ] of [ [ 2.1, 1.35, - 1.45, .3 ], [ 1.3, .3, - 1.95, .28 ], [ 4.35, 4.75, - .95, .32 ], [ 4.75, 5.55, - 1.75, .28 ] ] ) { tube( 'g', [ [ x, - 3.1, - .7, r * 1.7 ], [ x * .6 + a * .4, - 3.1 + ( b + 3.1 ) * .6, - .6, r ], [ a, b, - .6, r * .55 ] ], { n: 30, seg: 28 } ); ball( 'g', a + ( a - x ) * .22, b + .3, - .6, r * .8 ); }

	},

	// A beam under the saucer with a cow in it, and someone at the controls
	'flying-saucer'( k ) {

		const { tube, ball, slab } = k;
		slab( 'g', [ [ - 1.35, - 1.3 ], [ - 2.75, - 6.3, .3 ], [ 2.75, - 6.3, .3 ], [ 1.35, - 1.3 ] ], - 1.6, .4, .15, .05 );
		for ( const x of [ - .62, 0, .62 ] ) slab( 'g', [ [ x * 1.2 - .14, - 1.5 ], [ x * 2.6 - .3, - 6.1 ], [ x * 2.6 + .3, - 6.1 ], [ x * 1.2 + .14, - 1.5 ] ], 0, .75, .12, .05 );
		ball( 'g', 0, - 6.3, - .2, 3.0, .62, 1.0 );
		// The cow, feet in the air
		const t = .2, X = ( x, y ) => .1 + x * cos( t ) - y * sin( t ), Y = ( x, y ) => - 4.1 + x * sin( t ) + y * cos( t ), at = pts => pts.map( ( [ x, y, z, r ] ) => [ X( x, y ), Y( x, y ), z + 1.0, r ] );
		const hide = ( x, y ) => [ [ - .55, .25, .42 ], [ .45, - .1, .4 ], [ 1.05, .42, .34 ] ].some( ( [ a, b, r ] ) => hypot( x - X( a, b ), ( y - Y( a, b ) ) * 1.15 ) < r ) ? 'k' : 'w';
		for ( const [ x, a, z ] of [ [ - .62, - .95, - .2 ], [ .82, 1.2, - .2 ], [ - .3, - .35, .55 ], [ 1.05, 1.62, .55 ] ] ) { tube( 'w', at( [ [ x, - .3, z, .22 ], [ ( x + a ) / 2, - .85, z, .17 ], [ a, - 1.12, z, .16 ] ] ), { n: 24, seg: 24 } ); tube( 'k', at( [ [ a, - 1.12, z, .19 ], [ a + ( a - x ) * .15, - 1.3, z, .18 ] ] ), { n: 8, seg: 24 } ); }
		tube( hide, at( [ [ - .75, .12, .3, .6 ], [ .1, .06, .3, .66 ], [ .95, .1, .3, .6 ] ] ), { seg: 90, n: 120 } );
		tube( 'k', at( [ [ 1.45, .3, .3, .09 ], [ 1.8, .55, .3, .09 ], [ 1.78, .95, .3, .16 ] ] ), { n: 24, seg: 20 } );
		tube( 'w', at( [ [ - 1.1, .3, .4, .4 ], [ - 1.45, .55, .5, .38 ] ] ), { n: 20 } );
		tube( ( x, y, z, u ) => u > .62 ? 'k' : 'w', at( [ [ - 1.5, .72, .7, .38 ], [ - 2.0, .4, .8, .27 ] ] ), { n: 40 } );
		for ( const s of [ [ - 1.32, .98, - 1.0, 1.12 ], [ - 1.75, 1.0, - 2.0, 1.25 ] ] ) tube( 'k', at( [ [ s[ 0 ], s[ 1 ], .7, .13 ], [ s[ 2 ], s[ 3 ], .7, .1 ] ] ), { n: 8, seg: 20 } );
		// The driver, dark against the lit dome
		ball( 'k', 0, .95, 1.75, .66, .56, .66 ); ball( 'k', 0, .4, 2.0, .3, .5, .4 ); ball( 'k', 0, .0, 2.2, .62, .32, .5 ); for ( const s of [ - 1, 1 ] ) ball( 'g', s * .28, .92, 2.3, .22, .15, .35, s * .45 );

	},

	// A star in reach
	astronaut( { slab } ) {

		slab( 'g', star( 2.85, 5.75, 1.3, .68, - .15 ), - .9, .7, .16 );

	},

	// A flame that can be seen
	'statue-of-liberty'( { tube } ) {

		tube( 'g', Array.from( { length: 13 }, ( _, i ) => { const t = i / 12; return [ - .46 + .1 * t * t, 4.72 + 1.25 * t, 1.1, .035 + .34 * sin( PI * ( .12 + .88 * t ) ** .62 ) ]; } ), { n: 80, seg: 40 } );

	},

	'ship-tug'( k ) {

		sea( k, 'g', - 5.5, 5.4, roll( - 2.3, .2, 1.8 ), - 3.75, 1.6, 2.6 );
		sea( k, 'w', - 5.35, 5.25, roll( - 2.72, .17, 1.55, .4 ), - 3.8, 2.4, 3.0 );
		sea( k, 'g', - 5.3, 5.2, roll( - 3.0, .18, 1.55, .5 ), - 3.9, 2.85, 3.5 );

	},

	// Lights under the truck
	'own-semi'( { ball } ) {

		ball( 'g', - .05, - 2.75, 0, 5.0, .62, .9 );

	},

};

export const glow = ( id, kit ) => { const k = kit(); MORE[ id ]?.( k ); return k.root; };
