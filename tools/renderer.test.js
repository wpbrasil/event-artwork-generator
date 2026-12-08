const assert = require( 'node:assert/strict' );
const fs = require( 'node:fs' );
const path = require( 'node:path' );
const test = require( 'node:test' );
const vm = require( 'node:vm' );

const root = path.resolve( __dirname, '..' );

function createMockCtx( calls ) {
	const checkNums = ( ...nums ) => {
		for ( const n of nums ) {
			assert.equal( Number.isFinite( n ), true, `Non-finite draw coordinate: ${ n }` );
		}
	};
	return {
		font: '16px sans-serif',
		fillStyle: '#000',
		strokeStyle: '#000',
		lineWidth: 1,
		lineJoin: 'miter',
		lineCap: 'butt',
		globalAlpha: 1,
		textAlign: 'left',
		textBaseline: 'alphabetic',
		save: () => calls.push( 'save' ),
		restore: () => calls.push( 'restore' ),
		beginPath: () => {},
		closePath: () => {},
		clip: () => {},
		rect: ( x, y, w, h ) => checkNums( x, y, w, h ),
		moveTo: ( x, y ) => checkNums( x, y ),
		lineTo: ( x, y ) => checkNums( x, y ),
		quadraticCurveTo: ( cx, cy, x, y ) => checkNums( cx, cy, x, y ),
		arcTo: ( x1, y1, x2, y2, r ) => checkNums( x1, y1, x2, y2, r ),
		arc: ( x, y, r, s, e ) => checkNums( x, y, r, s, e ),
		fill: () => calls.push( 'fill' ),
		stroke: () => calls.push( 'stroke' ),
		clearRect: ( x, y, w, h ) => checkNums( x, y, w, h ),
		fillRect: ( x, y, w, h ) => checkNums( x, y, w, h ),
		strokeRect: ( x, y, w, h ) => checkNums( x, y, w, h ),
		fillText: ( text, x, y ) => { checkNums( x, y ); calls.push( [ 'text', String( text ) ] ); },
		strokeText: ( text, x, y ) => checkNums( x, y ),
		translate: ( x, y ) => checkNums( x, y ),
		scale: ( x, y ) => checkNums( x, y ),
		measureText: ( text ) => ( {
			width: String( text || '' ).length * 10,
			actualBoundingBoxLeft: 0,
			actualBoundingBoxRight: 50,
			actualBoundingBoxAscent: 40,
			actualBoundingBoxDescent: 10,
		} ),
		drawImage: () => {},
	};
}

function loadRenderer() {
	const calls = [];
	const context = {
		window: {},
		document: {
			fonts: { check: () => false, load: () => Promise.resolve() },
			createElement: () => ( { width: 0, height: 0, getContext: () => createMockCtx( calls ) } ),
		},
		Intl,
		Math,
		Map,
		WeakMap,
	};
	vm.runInNewContext( fs.readFileSync( path.join( root, 'assets/js/renderer.js' ), 'utf8' ), context );
	return { renderer: context.window.WPBRArtesRenderer, calls };
}

test( 'all landmark SVGs are valid, static, self-contained and include required attributes', () => {
	const dir = path.join( root, 'assets/landmarks' );
	const files = fs.readdirSync( dir ).filter( ( f ) => f.endsWith( '.svg' ) );
	for ( const expected of [ 'ponte-dom-luis.svg', 'eletrico-28.svg', 'arco-da-vila.svg' ] ) {
		assert.ok( files.includes( expected ), `Missing SVG: ${ expected }` );
	}
	for ( const file of files ) {
		const svg = fs.readFileSync( path.join( dir, file ), 'utf8' );
		assert.match( svg, /<svg\b[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${ file } missing xmlns` );
		assert.match( svg, /\bwidth="\d+"/, `${ file } missing width` );
		assert.match( svg, /\bheight="\d+"/, `${ file } missing height` );
		assert.match( svg, /\bviewBox="0 0 \d+ \d+"/, `${ file } missing viewBox` );
		const withoutXmlns = svg.replace( /\bxmlns="http:\/\/www\.w3\.org\/2000\/svg"/, '' );
		assert.doesNotMatch( withoutXmlns, /<script\b|https?:\/\/|\bon[a-z]+\s*=|(?:xlink:)?href\s*=/i, `${ file } contains unsafe content` );
	}
} );

test( 'renders both Brasil and Portugal templates across all formats, themes and avatar shapes', () => {
	const { renderer, calls } = loadRenderer();
	const formats = [
		{ id: 'meetup', width: 1920, height: 1080 },
		{ id: 'facebook-evento', width: 1920, height: 1005 },
		{ id: 'link', width: 1200, height: 630 },
		{ id: 'x', width: 1600, height: 900 },
		{ id: 'quadrado', width: 1080, height: 1080 },
		{ id: 'retrato', width: 1080, height: 1350 },
		{ id: 'status', width: 1080, height: 1920, safe_top: 250, safe_bottom: 250 },
	];
	const cities = [
		{ template: 'brasil', accent: '', accentDark: '', accentSecondary: '', avatarShape: 'circle' },
		{ template: 'portugal', accent: '#008bd2', accentDark: '#5cc3f7', accentSecondary: '#e0533c', avatarShape: 'hexagon' },
		{ template: 'portugal', accent: '#2f8f92', accentDark: '#67c5c8', accentSecondary: '#1f6b6e', avatarShape: 'circle' },
		{ template: 'portugal', accent: '#1d2fd9', accentDark: '#7c8dff', accentSecondary: '#0f1f9e', avatarShape: 'rounded' },
	];

	for ( const format of formats ) {
		for ( const theme of [ 'light', 'dark' ] ) {
			for ( const city of cities ) {
				for ( const speakerCount of [ 0, 1, 6 ] ) {
					calls.length = 0;
					const canvas = { width: 0, height: 0, getContext: () => createMockCtx( calls ) };
					const talks = Array.from( { length: speakerCount }, ( _, i ) => ( {
						title: `Palestra ${ i + 1 }`,
						speaker: `Orador ${ i + 1 }`,
						photo: null,
					} ) );
					const result = renderer.render( canvas, {
						...city,
						theme,
						header: 'WordPress Lisboa',
						subheader: '#42 Presencial',
						dateText: '19.OUT',
						timeText: '19:00 WET',
						time2Text: '20:00 CEST',
						title: 'WebMCP e o futuro dos blocos',
						titleWeight: '700',
						description: 'Encontro mensal da comunidade.',
						venue: 'Palácio Sotto Mayor',
						highlight: 'Entrada livre',
						talks,
						sponsors: [ { name: 'PTisp', logo: null } ],
						landmark: null,
					}, format );
					assert.equal( canvas.width, format.width );
					assert.equal( canvas.height, format.height );
					assert.equal( typeof result.overflow, 'boolean' );
					assert.equal( typeof result.overflowX, 'boolean' );
					assert.ok( calls.length > 0 );
				}
			}
		}
	}
} );
