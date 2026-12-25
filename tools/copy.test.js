const assert = require( 'node:assert/strict' );
const fs = require( 'node:fs' );
const path = require( 'node:path' );
const test = require( 'node:test' );
const vm = require( 'node:vm' );

const context = { window: {}, Intl };
vm.runInNewContext( fs.readFileSync( path.join( __dirname, '../assets/js/copy.js' ), 'utf8' ), context );

const translations = {
	missingDate: '[date]', missingTime: '[time]', missingVenue: '[venue]',
	missingLink: '[link]', missingCity: '[city]', missingTalk: '[talk]', missingSpeaker: '[speaker]', xOnline: 'online',
	xHookOnline: 'Online meetup', xIn: 'in %s', xHookCity: 'Meetup in %s',
	talkWith: '%s with %s', xTalks: '%s talks', atTime: 'at %s',
	tzBRT: 'Brasília time', tagCommunity: 'Community',
};
const t = ( key, ...args ) => ( translations[ key ] || key ).replace( /%s/g, () => args.shift() );
const event = {
	group: 'WordPress', city: 'Belo Horizonte', online: true, tz: 'UTC',
	title: 'Meetup online', date: '2026-11-09', time: '19:00', venue: '',
	link: 'https://example.com/meetup', description: '', highlight: '', talks: [], sponsors: [],
};
const x = ( overrides, locale ) => context.window.WPBRArtesCopy.build( { ...event, ...overrides }, t, locale ).find( ( item ) => item.id === 'x' );

for ( const [ locale, date, time ] of [ [ 'pt-BR', '09/11', '19h' ], [ 'en-US', '11/09', '7 PM' ], [ 'es-ES', '9/11', '19:00' ] ] ) {
	test( `${ locale }: online time zones and reduction retain the essentials`, () => {
		for ( const zone of [ 'UTC', 'XYZ', 'BRT' ] ) {
			const basic = x( { tz: zone }, locale );
			assert.match( basic.text, new RegExp( `\\(${ zone }\\)` ) );
			assert.ok( basic.text.includes( date ) );
			assert.ok( basic.text.replace( /\s/g, ' ' ).includes( time ) );

			// A long city tag and title force the optional lines out and the title to shorten.
			const reduced = x( {
				tz: zone, city: 'A'.repeat( 120 ), title: 'T'.repeat( 90 ),
				highlight: 'H'.repeat( 60 ), talks: [ { title: 'Talk', speaker: 'Speaker' } ],
			}, locale );
			assert.ok( reduced.length <= 280, `weighted length: ${ reduced.length }` );
			assert.ok( reduced.text.includes( date ) );
			assert.ok( reduced.text.replace( /\s/g, ' ' ).includes( time ) );
			assert.ok( reduced.text.includes( `(${ zone })` ) );
			assert.ok( reduced.text.includes( event.link ) );
			assert.ok( reduced.text.includes( '…' ) );
			assert.ok( ! reduced.text.includes( 'H'.repeat( 60 ) ) );
		}
	} );
}

test( 'in-person events and empty time zones do not add a zone', () => {
	assert.ok( ! x( { online: false, tz: 'UTC' }, 'pt-BR' ).text.includes( '(UTC)' ) );
	assert.ok( ! x( { tz: '' }, 'pt-BR' ).text.includes( '()' ) );
	assert.ok( x( { title: '', tz: 'XYZ' }, 'pt-BR' ).text.includes( '(XYZ)' ) );
} );

test( 'builds all 6 networks with complete in-person event details and no missing flags', () => {
	const full = context.window.WPBRArtesCopy.build( {
		...event,
		online: false,
		venue: 'Community Hall',
		description: 'An open WordPress meetup.',
		highlight: 'Free entry',
		talks: [ { title: 'Block Themes', speaker: 'Ana Souza' } ],
		sponsors: [ 'Agency A', 'Agency B' ],
	}, t, 'en-US' );

	assert.deepEqual( Array.from( full, ( item ) => item.id ), [ 'meetup', 'facebook', 'instagram', 'linkedin', 'x', 'whatsapp' ] );
	for ( const item of full ) {
		assert.equal( item.missing, false, `${ item.id } should not report missing fields` );
		assert.ok( item.text.includes( 'Block Themes' ) || item.id === 'x', `${ item.id } should include talk` );
	}
	assert.ok( full.find( ( item ) => item.id === 'meetup' ).text.includes( 'Community Hall' ) );
	assert.ok( full.find( ( item ) => item.id === 'instagram' ).text.includes( '#WordPressBeloHorizonte' ) );
	assert.ok( full.find( ( item ) => item.id === 'whatsapp' ).text.includes( '*Meetup online*' ) );
} );

test( 'marks missing placeholders when required event details are empty', () => {
	const incomplete = context.window.WPBRArtesCopy.build( {
		...event,
		online: false,
		date: '',
		time: '',
		venue: '',
		link: '',
	}, t, 'en-US' );

	for ( const item of incomplete ) {
		assert.equal( item.missing, true, `${ item.id } should flag missing placeholders` );
	}
} );

test( 'a talk nobody filled in yet counts as missing', () => {
	const complete = context.window.WPBRArtesCopy.build( { ...event, talks: [ { title: 'Blocks', speaker: 'Ana' } ] }, t, 'en-US' );
	assert.ok( complete.every( ( item ) => ! item.missing ) );
	const pending = context.window.WPBRArtesCopy.build( { ...event, talks: [ { title: 'Blocks', speaker: '[speaker]' } ] }, t, 'en-US' );
	assert.ok( pending.every( ( item ) => item.missing ) );
} );
