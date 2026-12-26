// The Eiffel Tower to World Drive's own outline (src/drive-app/city/icons.js), with fewer, thicker girders
// and a dark filling behind them: the real lattice is far too fine to print at magnet size.
import { BoxGeometry, BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, TubeGeometry, Vector3 } from 'three';

const OUTER = [ [ 0, 62.5 ], [ 28, 48 ], [ 57, 37 ], [ 85, 28 ], [ 115, 20.5 ], [ 145, 15.5 ], [ 180, 11.5 ], [ 230, 8 ], [ 276, 6 ], [ 290, 4.5 ] ];
const INNER = [ [ 0, 38 ], [ 57, 19 ] ];
const table = ( rows, y ) => {

	const i = Math.max( 1, rows.findIndex( r => y <= r[ 0 ] ) ), [ a, p ] = rows[ i - 1 ], [ b, q ] = rows[ i ];
	return p + ( q - p ) * ( y - a ) / ( b - a );

};

export function eiffel() {

	const root = new Group(), IRON = new MeshBasicMaterial( { color: 0x8f959c } ), DARK = new MeshBasicMaterial( { color: 0x151517 } ), WHITE = new MeshBasicMaterial( { color: 0xffffff } );
	const v = ( x, y, z ) => new Vector3( x, y, z );
	const add = ( mat, g ) => root.add( new Mesh( g, mat ) );
	const box = ( mat, w, h, x, y, z = x, d = w ) => add( mat, new BoxGeometry( w, h, d ).translate( x, y + h / 2, z ) );
	const rod = ( a, b, r, mat = IRON ) => { const g = new BoxGeometry( 2 * r, 2 * r, a.distanceTo( b ) + r ); const m = new Mesh( g, mat ); m.position.lerpVectors( a, b, .5 ); m.lookAt( b ); root.add( m ); };
	// A tapering box between two heights: x from x0 to x1, z the same way, set `inside` its girders.
	const fill = ( y0, y1, at, inside ) => {

		const ring = y => { const [ x0, x1, z0, z1 ] = at( y ); return [ [ x0 + inside, z0 + inside ], [ x1 - inside, z0 + inside ], [ x1 - inside, z1 - inside ], [ x0 + inside, z1 - inside ] ].map( ( [ x, z ] ) => [ x, y, z ] ); };
		const a = ring( y0 ), b = ring( y1 ), pos = [];
		for ( let k = 0; k < 4; k ++ ) { const n = ( k + 1 ) % 4; pos.push( ...a[ k ], ...b[ k ], ...b[ n ], ...a[ k ], ...b[ n ], ...a[ n ] ); }
		pos.push( ...b[ 0 ], ...b[ 1 ], ...b[ 2 ], ...b[ 0 ], ...b[ 2 ], ...b[ 3 ] );
		add( DARK, new BufferGeometry().setAttribute( 'position', new Float32BufferAttribute( pos, 3 ) ) );

	};
	const braced = ( levels, at, edge, brace ) => {

		for ( let i = 1; i < levels.length; i ++ ) {

			const c = y => { const [ x0, x1, z0, z1 ] = at( y ); return [ v( x0, y, z0 ), v( x1, y, z0 ), v( x1, y, z1 ), v( x0, y, z1 ) ]; }, a = c( levels[ i - 1 ] ), b = c( levels[ i ] );
			for ( let k = 0; k < 4; k ++ ) { const n = ( k + 1 ) % 4; rod( a[ k ], b[ k ], edge ); rod( b[ k ], b[ n ], brace ); if ( brace ) { rod( a[ k ], b[ n ], brace ); rod( a[ n ], b[ k ], brace ); } }

		}

	};
	for ( const sx of [ 1, - 1 ] ) for ( const sz of [ 1, - 1 ] ) {

		const at = y => { const o = table( OUTER, y ), i = table( INNER, y ), s = k => k > 0 ? [ i, o ] : [ - o, - i ]; return [ ...s( sx ), ...s( sz ) ]; };
		fill( 0, 57, at, 1.2 ); braced( [ 4, 28, 54 ], at, 1.7, 1.15 );
		box( WHITE, 30, 5, sx * 50, - 2, sz * 50 );

	}
	for ( let side = 0; side < 4; side ++ ) {

		const points = [];
		for ( let t = - 1; t <= 1.001; t += .1 ) points.push( v( t * 36, 44 - t * t * 30, 42 ).applyAxisAngle( v( 0, 1, 0 ), side * Math.PI / 2 ) );
		add( IRON, new TubeGeometry( new CatmullRomCurve3( points ), 30, 1.7, 6 ) );

	}
	const at = y => { const h = table( OUTER, y ); return [ - h, h, - h, h ]; };
	fill( 57, 85, at, 1.2 ); fill( 85, 115, at, 1.2 ); braced( [ 62, 87, 113 ], at, 1.8, 1.15 );
	for ( const [ a, b ] of [ [ 115, 145 ], [ 145, 180 ], [ 180, 230 ], [ 230, 276 ] ] ) fill( a, b, at, 1 ); braced( [ 119, 143, 163, 180 ], at, 1.7, 1.1 ); braced( [ 180, 205, 230, 276 ], at, 1.6, 1.1 );
	box( WHITE, 80, 6.5, 0, 53.5 ); box( WHITE, 48, 5.5, 0, 112.5 ); box( WHITE, 19, 9, 0, 272 ); box( IRON, 11, 9, 0, 281 );
	rod( v( 0, 288, 0 ), v( 0, 326, 0 ), 1.7 );
	return root;

}
