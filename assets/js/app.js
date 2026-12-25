/**
 * Generator screen: keeps the form state, saves it in this browser,
 * renders the live preview, downloads the PNG files and fills the
 * announcement texts.
 */
( function () {
	'use strict';

	const config = window.wpbrArtes || { cities: [], landmarks: {}, formats: [], i18n: {}, locale: 'pt-BR' };
	const Renderer = window.WPBRArtesRenderer;
	const Copy = window.WPBRArtesCopy;
	const LOCALE = config.locale || 'pt-BR';
	const STORAGE_KEY = 'wpbr-artes-state-v1';
	const STATE_VERSION = 2;
	const OTHER = 'outra';
	const CUSTOM = 'custom';
	const $ = ( selector, root ) => ( root || document ).querySelector( selector );

	/**
	 * Translated string with sprintf-style placeholders (%s, %d, %1$s).
	 */
	function t( key, ...args ) {
		let index = 0;
		return String( ( config.i18n && config.i18n[ key ] ) || key ).replace( /%(?:(\d+)\$)?[sd]/g, ( match, position ) => {
			const value = position ? args[ position - 1 ] : args[ index++ ];
			return value === undefined ? '' : String( value );
		} );
	}

	// The language selector reloads the page in the chosen language.
	const languageSelect = $( '#wpbr-language' );
	if ( languageSelect ) {
		languageSelect.addEventListener( 'change', () => languageSelect.form.submit() );
	}

	const form = $( '#wpbr-artes-form' );
	if ( ! form || ! Renderer ) {
		return;
	}

	// Fields live in the form and in the preview card (artwork colors).
	const root = form.closest( '.wpbr-artes' ) || form;
	const canvas = $( '#wpbr-canvas' );
	const sizeLabel = $( '#wpbr-size' );

	/* ------------------------------------------------------------------ */
	/* State                                                               */
	/* ------------------------------------------------------------------ */

	function defaults() {
		return {
			version: STATE_VERSION,
			// No city yet: the organizer picks one, nobody has to erase a guess.
			city: OTHER,
			cityName: '',
			landmark: 'cidade',
			watermark: '',
			mode: 'presencial',
			// Whether the organizer picked the event type, so a city change keeps it.
			modeChosen: false,
			edition: '',
			header: '',
			subheader: '',
			date: '',
			time: '',
			tz: 'BRT',
			time2: '',
			tz2: '',
			title: '',
			titleWeight: '400',
			description: '',
			highlight: t( 'defaultHighlight' ),
			venue: '',
			showVenue: false,
			link: '',
			talks: [ { title: t( 'defaultTalk' ), speaker: t( 'defaultSpeaker' ), photo: '' } ],
			sponsors: [],
			theme: 'light',
			format: config.formats.length ? config.formats[ 0 ].id : '',
			auto: { header: true, subheader: true },
		};
	}

	// Allowed values for fields with a fixed set of choices.
	const CHOICES = { mode: [ 'presencial', 'online' ], theme: [ 'light', 'dark' ], titleWeight: [ '400', '700' ] };
	const ITEM_KEYS = { talks: [ 'title', 'speaker', 'photo' ], sponsors: [ 'name', 'logo' ] };

	// Set by load() and shown once the page is ready.
	let recovered = false;
	// Token of the images kept in IndexedDB for the saved draft, if any.
	let savedImagesToken = '';

	/**
	 * Builds a clean state from saved data, field by field: valid values are
	 * kept, missing ones get defaults, and anything of the wrong type or
	 * shape is dropped (and `recovered` is set so the organizer is told).
	 */
	function sanitizeState( saved ) {
		const clean = defaults();
		Object.keys( clean ).forEach( ( key ) => {
			// load() works out `auto` itself.
			if ( key === 'auto' || ! Object.prototype.hasOwnProperty.call( saved, key ) ) {
				return;
			}
			const value = saved[ key ];
			const fallback = clean[ key ];
			if ( ITEM_KEYS[ key ] ) {
				if ( ! Array.isArray( value ) ) {
					recovered = true;
					return;
				}
				clean[ key ] = value
					.filter( ( item ) => {
						const ok = item && typeof item === 'object' && ! Array.isArray( item );
						recovered = recovered || ! ok;
						return ok;
					} )
					.map( ( item ) =>
						Object.fromEntries(
							ITEM_KEYS[ key ].map( ( field ) => {
								const ok = typeof item[ field ] === 'string';
								recovered = recovered || ( ! ok && item[ field ] !== undefined );
								return [ field, ok ? item[ field ] : '' ];
							} )
						)
					);
			} else if ( CHOICES[ key ] ) {
				if ( CHOICES[ key ].includes( String( value ) ) ) {
					clean[ key ] = String( value );
				} else {
					recovered = true;
				}
			} else if ( typeof value === typeof fallback ) {
				clean[ key ] = value;
			} else if ( typeof fallback === 'string' && typeof value === 'number' ) {
				clean[ key ] = String( value );
			} else {
				recovered = true;
			}
		} );
		return clean;
	}

	function load() {
		let raw = null;
		try {
			raw = window.localStorage.getItem( STORAGE_KEY );
		} catch ( e ) {
			return defaults();
		}
		if ( ! raw ) {
			return defaults();
		}
		let saved;
		try {
			saved = JSON.parse( raw );
		} catch ( e ) {
			recovered = true;
			return defaults();
		}
		if ( ! saved || typeof saved !== 'object' || Array.isArray( saved ) ) {
			recovered = true;
			return defaults();
		}
		const auto = saved.auto && typeof saved.auto === 'object' ? saved.auto : {};
		const needsMigration = typeof saved.version !== 'number' || saved.version < STATE_VERSION;
		// Earlier versions filled the title with the community name.
		if ( needsMigration && auto.title === true ) {
			saved.title = '';
		}
		const legacyHeader = needsMigration && ! Object.prototype.hasOwnProperty.call( saved, 'subheader' );
		if ( legacyHeader && auto.header === false && typeof saved.header === 'string' ) {
			// The old header described the event type, now the second line.
			saved.subheader = saved.header;
		}
		savedImagesToken = typeof saved.imagesToken === 'string' ? saved.imagesToken : '';
		const clean = sanitizeState( saved );
		if ( typeof saved.modeChosen !== 'boolean' ) {
			// Drafts from before this flag: a type other than the city's was picked by hand.
			const city = config.cities.find( ( c ) => c.id === clean.city );
			clean.modeChosen = clean.mode !== ( city && city.online ? 'online' : 'presencial' );
		}
		return Object.assign( clean, {
			version: STATE_VERSION,
			auto: {
				header: legacyHeader ? true : auto.header !== false,
				subheader: legacyHeader ? auto.header !== false : auto.subheader !== false,
			},
		} );
	}

	/* ------------------------------------------------------------------ */
	/* Images in IndexedDB                                                 */
	/* ------------------------------------------------------------------ */

	// When localStorage is too small for the images, they go to IndexedDB
	// (much larger quota) and the texts stay in localStorage with a token
	// pointing at them.
	const imageStore = {
		open() {
			return new Promise( ( resolve, reject ) => {
				const request = window.indexedDB.open( 'wpbr-artes', 1 );
				request.onupgradeneeded = () => request.result.createObjectStore( 'drafts' );
				request.onsuccess = () => resolve( request.result );
				request.onerror = () => reject( request.error );
			} );
		},
		async run( mode, action ) {
			const db = await this.open();
			return new Promise( ( resolve, reject ) => {
				const tx = db.transaction( 'drafts', mode );
				const request = action( tx.objectStore( 'drafts' ) );
				tx.oncomplete = () => {
					db.close();
					resolve( request.result );
				};
				tx.onerror = tx.onabort = () => {
					db.close();
					reject( tx.error );
				};
			} );
		},
		get: () => imageStore.run( 'readonly', ( store ) => store.get( 'images' ) ),
		put: ( value ) => imageStore.run( 'readwrite', ( store ) => store.put( value, 'images' ) ),
		clear: () => imageStore.run( 'readwrite', ( store ) => store.delete( 'images' ) ),
	};

	const imagesOf = ( source ) => ( {
		watermark: source.watermark,
		photos: source.talks.map( ( item ) => item.photo ),
		logos: source.sponsors.map( ( item ) => item.logo ),
	} );

	/** Puts back images kept in IndexedDB by an earlier visit. */
	async function restoreImages() {
		if ( ! savedImagesToken ) {
			return;
		}
		try {
			const record = await imageStore.get();
			if ( ! record || record.token !== savedImagesToken ) {
				return;
			}
			const text = ( value ) => ( typeof value === 'string' ? value : '' );
			state.watermark = state.watermark || text( record.watermark );
			state.talks.forEach( ( item, i ) => ( item.photo = item.photo || text( ( record.photos || [] )[ i ] ) ) );
			state.sponsors.forEach( ( item, i ) => ( item.logo = item.logo || text( ( record.logos || [] )[ i ] ) ) );
			usingImageStore = true;
			showPreview( watermarkButton, state.watermark );
			renderList( 'talks' );
			renderList( 'sponsors' );
			changed( false );
		} catch ( e ) {}
	}

	/* ------------------------------------------------------------------ */
	/* Notices                                                             */
	/* ------------------------------------------------------------------ */

	/** Lists the images that would be lost, e.g. "speaker photos and the custom image". */
	function imageList() {
		const parts = [];
		if ( state.talks.some( ( item ) => item.photo ) ) {
			parts.push( t( 'lostPhotos' ) );
		}
		if ( state.sponsors.some( ( item ) => item.logo ) ) {
			parts.push( t( 'lostLogos' ) );
		}
		if ( state.watermark ) {
			parts.push( t( 'lostWatermark' ) );
		}
		try {
			return new Intl.ListFormat( LOCALE, { type: 'conjunction' } ).format( parts );
		} catch ( e ) {
			return parts.join( ', ' );
		}
	}

	/** Persistent notices: draft recovery and anything that is not saved. */
	function showNotices() {
		const box = $( '#wpbr-notice' );
		if ( ! box ) {
			return;
		}
		const messages = [];
		if ( unsaved === 'all' ) {
			messages.push( t( 'unsavedAll' ) );
		} else if ( unsaved === 'images' ) {
			messages.push( t( 'unsavedImages', imageList() ) );
		}
		if ( recovered ) {
			messages.push( t( 'draftRecovered' ) );
		}
		box.replaceChildren( ...messages.map( ( text ) => Object.assign( document.createElement( 'p' ), { textContent: text } ) ) );
		box.hidden = ! messages.length;
	}

	function setUnsaved( value ) {
		if ( unsaved !== value ) {
			unsaved = value;
			showNotices();
		}
	}

	/* ------------------------------------------------------------------ */
	/* Saving                                                              */
	/* ------------------------------------------------------------------ */

	let state = load();
	let saveTimer = null;
	let usingImageStore = false;
	// '' when everything is saved, 'images' or 'all' when something is not.
	let unsaved = '';

	function save() {
		clearTimeout( saveTimer );
		saveTimer = setTimeout( saveNow, 300 );
	}

	function saveNow() {
		clearTimeout( saveTimer );
		saveTimer = null;
		try {
			window.localStorage.setItem( STORAGE_KEY, JSON.stringify( state ) );
			setUnsaved( '' );
			if ( usingImageStore ) {
				usingImageStore = false;
				imageStore.clear().catch( () => {} );
			}
			return;
		} catch ( e ) {}

		// Too big for localStorage (or blocked): texts there, images in IndexedDB.
		const token = String( Date.now() ) + Math.random().toString( 36 ).slice( 2, 6 );
		const light = Object.assign( {}, state, {
			imagesToken: token,
			watermark: '',
			talks: state.talks.map( ( item ) => Object.assign( {}, item, { photo: '' } ) ),
			sponsors: state.sponsors.map( ( item ) => Object.assign( {}, item, { logo: '' } ) ),
		} );
		try {
			window.localStorage.setItem( STORAGE_KEY, JSON.stringify( light ) );
		} catch ( e ) {
			setUnsaved( 'all' );
			return;
		}
		const images = imagesOf( state );
		const hasImages = images.watermark || images.photos.some( Boolean ) || images.logos.some( Boolean );
		if ( ! hasImages ) {
			setUnsaved( '' );
			return;
		}
		Promise.resolve()
			.then( () => imageStore.put( Object.assign( { token }, images ) ) )
			.then( () => {
				usingImageStore = true;
				setUnsaved( '' );
			} )
			.catch( () => setUnsaved( 'images' ) );
	}

	// Write pending changes right away when the page is closed or reloaded.
	window.addEventListener( 'pagehide', () => saveTimer && saveNow() );

	// Ask before leaving when part of the draft could not be saved.
	window.addEventListener( 'beforeunload', ( event ) => {
		if ( saveTimer ) {
			saveNow();
		}
		if ( unsaved ) {
			event.preventDefault();
			event.returnValue = '';
		}
	} );

	const findCity = ( id ) => config.cities.find( ( c ) => c.id === id );
	const normalize = ( text ) => String( text || '' ).normalize( 'NFD' ).replace( /[̀-ͯ]/g, '' ).trim().toLowerCase();
	const cityLabel = ( city ) => ( city.online ? t( 'onlineCommunity', city.name ) : `${ city.name } – ${ city.uf }` );

	function cityName() {
		if ( state.city === OTHER ) {
			return state.cityName.trim();
		}
		const city = findCity( state.city );
		return city ? city.name : '';
	}

	/** Community name in the current language. */
	function communityName() {
		const city = findCity( state.city );
		if ( city ) {
			return LOCALE.startsWith( 'pt' ) ? city.group : t( 'communityOf', city.name );
		}
		return state.cityName.trim() ? t( 'communityOf', state.cityName.trim() ) : t( 'community' );
	}

	/** "#18 Presencial": edition number (optional) and event type. */
	function autoSubheader() {
		const edition = String( state.edition || '' ).replace( /^#/, '' ).trim();
		const mode = state.mode === 'online' ? t( 'modeOnline' ) : t( 'modeInPerson' );
		return edition ? `#${ edition } ${ mode }` : mode;
	}

	const AUTO = { header: communityName, subheader: autoSubheader };
	// Fields the automatic lines are built from. Only these refill them.
	const AUTO_SOURCES = [ 'cityQuery', 'edition', 'mode' ];

	function applyAuto() {
		Object.keys( AUTO ).forEach( ( field ) => {
			if ( state.auto[ field ] ) {
				state[ field ] = AUTO[ field ]();
			}
		} );
	}

	/** Picks the city typed in the search field; unknown names become "other". */
	function chooseCity( query ) {
		const wanted = normalize( query );
		const match = config.cities.find( ( c ) => normalize( cityLabel( c ) ) === wanted || normalize( c.name ) === wanted );
		const previous = state.city;
		if ( match ) {
			state.city = match.id;
			state.cityName = '';
		} else {
			state.city = OTHER;
			state.cityName = query.trim();
		}
		if ( state.city !== previous ) {
			if ( state.landmark !== CUSTOM ) {
				state.landmark = match ? match.landmark : 'cidade';
			}
			if ( ! state.modeChosen ) {
				state.mode = match && match.online ? 'online' : 'presencial';
			}
			if ( match ) {
				state.tz = match.tz;
			}
		}
	}

	/* ------------------------------------------------------------------ */
	/* What is still missing                                               */
	/* ------------------------------------------------------------------ */

	const isSample = ( key, value ) => ( ( config.sampleTalk || {} )[ key ] || [] ).includes( value.trim() );

	/**
	 * Which parts of a talk are still the sample ones. The sample title is also
	 * a plausible real title, so next to a real name it counts as real.
	 */
	function sampleParts( talk ) {
		const speaker = isSample( 'speakers', talk.speaker );
		return { speaker, title: isSample( 'titles', talk.title ) && ( speaker || ! talk.speaker.trim() ) };
	}

	/** The field to fill in first in a talk. */
	function talkField( index ) {
		const talk = state.talks[ index ];
		const row = lists.talks.root.children[ index ];
		if ( ! talk || ! row ) {
			return null;
		}
		const sample = sampleParts( talk );
		return $( `[data-key="${ ! sample.title && sample.speaker ? 'speaker' : 'title' }"]`, row );
	}

	/**
	 * Parts nobody filled in yet, for the artwork ("artwork") or for the
	 * announcement texts ("texts"): [{ id, label, field() }].
	 */
	function pendingItems( use ) {
		const inPerson = state.mode === 'presencial';
		const fields = [
			// A header typed by hand does not need the city.
			{ id: 'city', empty: ! cityName(), artwork: state.auto.header, texts: inPerson },
			{ id: 'title', empty: ! state.title.trim(), artwork: true },
			{ id: 'date', empty: ! state.date, artwork: true, texts: true },
			{ id: 'time', empty: ! state.time, artwork: true, texts: true },
			{ id: 'venue', empty: ! state.venue.trim(), artwork: inPerson && state.showVenue, texts: inPerson },
			{ id: 'link', empty: ! state.link.trim(), texts: true },
		]
			.filter( ( item ) => item.empty && item[ use ] )
			.map( ( { id } ) => ( { id, label: fieldLabel( `#wpbr-${ id }` ), field: () => $( `#wpbr-${ id }` ) } ) );
		const talks = state.talks
			.map( ( talk, index ) => ( { sample: sampleParts( talk ), id: `talk-${ index }`, label: t( 'talkLabel', index + 1 ), field: () => talkField( index ) } ) )
			.filter( ( { sample } ) => sample.title || sample.speaker );
		return [ ...fields, ...talks ];
	}

	/** The visible label of a field, already in the language of the page. */
	function fieldLabel( selector ) {
		const label = $( `label[for="${ selector.slice( 1 ) }"]` );
		return label ? label.textContent.trim() : '';
	}

	/** Takes the organizer to a field, opening the groups around it. */
	function goToField( field ) {
		if ( ! field ) {
			return;
		}
		for ( let group = field.closest( 'details' ); group; group = group.parentElement.closest( 'details' ) ) {
			group.open = true;
		}
		field.focus( { preventScroll: true } );
		field.scrollIntoView( { block: 'center', behavior: 'instant' } );
	}

	/** Fills a list with one button per pending item. */
	function showPending( list, items, before = () => {} ) {
		list.replaceChildren( ...items.map( ( item ) => {
			const row = document.createElement( 'li' );
			const button = document.createElement( 'button' );
			button.type = 'button';
			button.className = 'wpbr-chip';
			button.dataset.pending = item.id;
			button.textContent = item.label;
			button.addEventListener( 'click', () => {
				before();
				goToField( item.field() );
			} );
			row.appendChild( button );
			return row;
		} ) );
	}

	/* ------------------------------------------------------------------ */
	/* Static fields                                                       */
	/* ------------------------------------------------------------------ */

	function option( value, label ) {
		const el = document.createElement( 'option' );
		el.value = value;
		el.textContent = label;
		return el;
	}

	function buildSelects() {
		const list = $( '#wpbr-city-list' );
		config.cities.forEach( ( city ) => list.appendChild( option( cityLabel( city ), '' ) ) );

		const landmarkSelect = $( '#wpbr-landmark' );
		landmarkSelect.appendChild( option( '', t( 'none' ) ) );
		landmarkSelect.appendChild( option( CUSTOM, t( 'customImage' ) ) );
		Object.keys( config.landmarks ).forEach( ( id ) => {
			const el = option( id, config.landmarks[ id ].name );
			// Browsers without customizable selects ignore the picture.
			const picture = document.createElement( 'img' );
			picture.loading = 'lazy';
			picture.alt = '';
			picture.src = config.landmarks[ id ].url;
			el.prepend( picture );
			landmarkSelect.appendChild( el );
		} );
	}

	function fieldValue( field ) {
		if ( field === 'cityQuery' ) {
			const city = findCity( state.city );
			return city ? cityLabel( city ) : state.cityName;
		}
		return state[ field ];
	}

	function syncFields( force = false ) {
		root.querySelectorAll( '[data-field]' ).forEach( ( el ) => {
			const value = fieldValue( el.dataset.field );
			if ( el.type === 'radio' ) {
				el.checked = String( value ) === el.value;
			} else if ( el.type === 'checkbox' ) {
				el.checked = !! value;
			} else if ( ( force || el !== document.activeElement ) && el.value !== String( value ?? '' ) ) {
				el.value = value ?? '';
			}
		} );
		root.querySelectorAll( '[data-show-when]' ).forEach( ( el ) => {
			const [ key, value ] = el.dataset.showWhen.split( '=' );
			el.hidden = String( state[ key ] ) !== value;
		} );
	}

	/** Says when the date is in the past. A year still being typed does not count. */
	function checkDate() {
		const warning = $( '#wpbr-date-warning' );
		const now = new Date();
		const today = [ now.getFullYear(), now.getMonth() + 1, now.getDate() ].map( ( part ) => String( part ).padStart( 2, '0' ) ).join( '-' );
		const text = /^[1-9]\d{3}-/.test( state.date ) && state.date < today ? t( 'pastDate' ) : '';
		if ( warning && warning.textContent !== text ) {
			warning.textContent = text;
		}
	}

	root.addEventListener( 'input', ( event ) => {
		const el = event.target;
		const field = el.dataset.field;
		if ( ! field || ( el.type === 'radio' && ! el.checked ) ) {
			return;
		}
		if ( field === 'cityQuery' ) {
			chooseCity( el.value );
		} else {
			state[ field ] = el.type === 'checkbox' ? el.checked : el.value;
		}
		if ( field === 'mode' ) {
			state.modeChosen = true;
		}
		if ( AUTO[ field ] ) {
			// Typed by the organizer, even if left empty: never filled in again.
			state.auto[ field ] = false;
		} else if ( AUTO_SOURCES.includes( field ) ) {
			applyAuto();
			syncFields();
		} else if ( field === 'landmark' ) {
			syncFields();
		}
		changed();
	} );

	// On narrow layouts the artwork is pinned over the page, and browsers count a
	// control under it as visible. Move the page so keyboard focus is never hidden.
	// Focus on the picker button of a date or time field is not `:focus-visible`.
	const KEYBOARD_FOCUS = ':focus-visible, [type="date"], [type="time"]';
	root.addEventListener( 'focusin', ( event ) => {
		const el = event.target;
		if ( el.closest( 'dialog, .wpbr-bar' ) ) {
			return;
		}
		window.requestAnimationFrame( () => {
			const pinned = $( '.wpbr-canvas-wrap' );
			const style = window.getComputedStyle( pinned );
			if ( el !== document.activeElement || ! el.matches( KEYBOARD_FOCUS ) || style.position !== 'sticky' ) {
				return;
			}
			const { top, bottom } = el.getBoundingClientRect();
			// Near the end of the generator the artwork is partly pushed out
			// and comes back when scrolling up, so count its full height.
			const room = parseFloat( style.top ) + pinned.offsetHeight + 48;
			const bar = $( '#wpbr-bar' );
			const floor = bar && bar.offsetHeight ? bar.getBoundingClientRect().top : Infinity;
			if ( top < pinned.getBoundingClientRect().bottom ) {
				window.scrollBy( { top: top - room, behavior: 'instant' } );
			} else if ( bottom > floor && top > room ) {
				// The download bar covers the bottom in the same way.
				window.scrollBy( { top: Math.min( bottom - floor + 24, top - room ), behavior: 'instant' } );
			}
		} );
	} );

	// Texts nobody wrote, or a whole city to replace: typing swaps them at once.
	const isReplaceable = ( el ) => {
		const item = el.closest( '#wpbr-talks .wpbr-item' );
		const talk = item && state.talks[ [ ...item.parentElement.children ].indexOf( item ) ];
		return el.id === 'wpbr-city' || !! ( talk && el.dataset.key && sampleParts( talk )[ el.dataset.key ] );
	};
	let justSelected = null;
	form.addEventListener( 'focusin', ( event ) => {
		justSelected = null;
		if ( event.target.value && isReplaceable( event.target ) ) {
			event.target.select();
			justSelected = event.target;
		}
	} );
	// Releasing the mouse drops the selection in some browsers.
	form.addEventListener( 'mouseup', ( event ) => {
		if ( event.target === justSelected && justSelected.selectionStart === justSelected.selectionEnd ) {
			justSelected.select();
		}
		justSelected = null;
	} );

	// Show the full community label once the city field loses focus.
	$( '#wpbr-city' ).addEventListener( 'blur', () => syncFields() );

	/* ------------------------------------------------------------------ */
	/* Images                                                              */
	/* ------------------------------------------------------------------ */

	/**
	 * Reads an uploaded image and shrinks it so it fits in browser storage.
	 * Logos and watermarks keep transparency (PNG); photos become JPEG.
	 */
	function readImage( file, maxSize, keepAlpha ) {
		return new Promise( ( resolve ) => {
			const reader = new FileReader();
			reader.onload = () => {
				const img = new Image();
				img.onload = () => {
					const scale = Math.min( 1, maxSize / Math.max( img.naturalWidth, img.naturalHeight ) );
					const c = document.createElement( 'canvas' );
					c.width = Math.max( 1, Math.round( img.naturalWidth * scale ) );
					c.height = Math.max( 1, Math.round( img.naturalHeight * scale ) );
					c.getContext( '2d' ).drawImage( img, 0, 0, c.width, c.height );
					resolve( keepAlpha ? c.toDataURL( 'image/png' ) : c.toDataURL( 'image/jpeg', 0.88 ) );
				};
				img.onerror = () => {
					window.alert( t( 'imageError' ) );
					resolve( '' );
				};
				img.src = reader.result;
			};
			reader.onerror = () => resolve( '' );
			reader.readAsDataURL( file );
		} );
	}

	function showPreview( button, src ) {
		const img = $( 'img', button );
		img.hidden = ! src;
		button.classList.toggle( 'has-image', !! src );
		if ( src ) {
			img.src = src;
		} else {
			img.removeAttribute( 'src' );
		}
	}

	const watermarkButton = $( '#wpbr-watermark' );
	const watermarkFile = $( '#wpbr-watermark-file' );
	watermarkButton.addEventListener( 'click', () => watermarkFile.click() );
	watermarkFile.addEventListener( 'change', () => {
		const chosen = watermarkFile.files && watermarkFile.files[ 0 ];
		if ( chosen ) {
			readImage( chosen, 1200, true ).then( ( src ) => {
				if ( src ) {
					state.watermark = src;
					showPreview( watermarkButton, src );
					changed();
				}
			} );
		}
		watermarkFile.value = '';
	} );

	/* ------------------------------------------------------------------ */
	/* Repeatable lists (talks and sponsors)                               */
	/* ------------------------------------------------------------------ */

	const lists = {
		talks: {
			root: $( '#wpbr-talks' ),
			template: $( '#wpbr-talk-template' ),
			image: 'photo',
			label: ( i ) => t( 'talkLabel', i + 1 ),
			removedLabel: ( i ) => t( 'talkRemoved', i + 1 ),
			buttonLabel: ( i, has ) => t( has ? 'changePhoto' : 'uploadPhoto', i + 1 ),
			empty: () => ( { title: '', speaker: '', photo: '' } ),
			maxSize: 600,
		},
		sponsors: {
			root: $( '#wpbr-sponsors' ),
			template: $( '#wpbr-sponsor-template' ),
			image: 'logo',
			label: ( i ) => t( 'sponsorLabel', i + 1 ),
			removedLabel: ( i ) => t( 'sponsorRemoved', i + 1 ),
			buttonLabel: ( i, has ) => t( has ? 'changeLogo' : 'uploadLogo', i + 1 ),
			empty: () => ( { name: '', logo: '' } ),
			maxSize: 800,
		},
	};

	/** Offers to bring back the item just removed, until the list changes again. */
	function offerUndo( key, item, index ) {
		const box = $( `#wpbr-undo-${ key }` );
		if ( ! box ) {
			return;
		}
		const message = Object.assign( document.createElement( 'span' ), { id: `wpbr-undo-${ key }-text`, textContent: lists[ key ].removedLabel( index ) } );
		const button = Object.assign( document.createElement( 'button' ), { type: 'button', className: 'wpbr-link', textContent: t( 'undo' ) } );
		button.setAttribute( 'aria-describedby', message.id );
		button.addEventListener( 'click', () => {
			state[ key ].splice( index, 0, item );
			renderList( key );
			changed();
			$( 'input[type="text"]', lists[ key ].root.children[ index ] ).focus();
		} );
		box.replaceChildren( message, button );
		box.hidden = false;
		// The removed row had the focus. Its message is read with the button.
		button.focus();
	}

	function clearUndo( key ) {
		const box = $( `#wpbr-undo-${ key }` );
		if ( box ) {
			box.hidden = true;
			box.replaceChildren();
		}
	}

	function renderList( key ) {
		const list = lists[ key ];
		clearUndo( key );
		list.root.innerHTML = '';
		state[ key ].forEach( ( item, index ) => {
			const node = list.template.content.firstElementChild.cloneNode( true );
			$( '.wpbr-item__label', node ).textContent = list.label( index );
			node.querySelectorAll( '[data-key]' ).forEach( ( input ) => {
				input.value = item[ input.dataset.key ] || '';
				input.addEventListener( 'input', () => {
					item[ input.dataset.key ] = input.value;
					changed();
				} );
			} );

			const button = $( '.wpbr-photo__button', node );
			const remove = $( '.wpbr-photo__remove', node );
			const file = $( 'input[type="file"]', node );
			const showImage = () => {
				showPreview( button, item[ list.image ] );
				remove.hidden = ! item[ list.image ];
				// The visible text is hidden once an image is shown; keep a name.
				button.setAttribute( 'aria-label', list.buttonLabel( index, !! item[ list.image ] ) );
			};
			showImage();

			file.addEventListener( 'change', () => {
				const chosen = file.files && file.files[ 0 ];
				if ( ! chosen ) {
					return;
				}
				readImage( chosen, list.maxSize, key === 'sponsors' ).then( ( src ) => {
					if ( src ) {
						item[ list.image ] = src;
						showImage();
						changed();
					}
				} );
				file.value = '';
			} );

			node.addEventListener( 'click', ( event ) => {
				const action = event.target.closest( '[data-action]' );
				if ( ! action ) {
					return;
				}
				const items = state[ key ];
				let moved = index;
				switch ( action.dataset.action ) {
					case 'photo':
						file.click();
						return;
					case 'clear-photo':
						item[ list.image ] = '';
						showImage();
						changed();
						return;
					case 'remove':
						items.splice( index, 1 );
						renderList( key );
						changed();
						offerUndo( key, item, index );
						return;
					case 'up':
						moved = Math.max( 0, index - 1 );
						break;
					case 'down':
						moved = Math.min( items.length - 1, index + 1 );
						break;
				}
				items.splice( moved, 0, items.splice( index, 1 )[ 0 ] );
				renderList( key );
				changed();
				// Keep the focus on the row that moved. At the ends only one arrow is left.
				const arrows = [ ...list.root.children[ moved ].querySelectorAll( '[data-action="up"], [data-action="down"]' ) ];
				arrows.sort( ( a ) => ( a.dataset.action === action.dataset.action ? -1 : 1 ) );
				( arrows.find( ( arrow ) => window.getComputedStyle( arrow ).visibility !== 'hidden' ) || arrows[ 0 ] ).focus();
			} );

			list.root.appendChild( node );
		} );
	}

	// Fields inside the optional group.
	const OPTIONAL_FIELDS = [ 'edition', 'description', 'time2', 'tz2', 'highlight', 'titleWeight', 'header', 'subheader' ];

	/** Whether the organizer changed a field of the optional group. */
	function optionalFieldUsed( field ) {
		if ( AUTO[ field ] ) {
			return ! state.auto[ field ];
		}
		// The default highlight stays in the language the draft was started in,
		// and events created from a link start without one.
		if ( field === 'highlight' && ( ! state.highlight || ( config.defaultHighlights || [] ).includes( state.highlight ) ) ) {
			return false;
		}
		return state[ field ] !== defaults()[ field ];
	}

	function setGroupOpen( selector, isOpen ) {
		// A cached page can still have the markup from before the groups.
		const group = $( selector );
		if ( group ) {
			group.open = isOpen;
		}
	}

	/** Starting state of the groups: talks open, the others only when used. */
	function resetGroups() {
		setGroupOpen( '#wpbr-optional', OPTIONAL_FIELDS.some( optionalFieldUsed ) );
		setGroupOpen( '#wpbr-group-talks', true );
		setGroupOpen( '#wpbr-group-sponsors', state.sponsors.length > 0 );
	}

	/** Values of the optional group, leaving out texts the generator fills in. */
	function optionalValues() {
		return OPTIONAL_FIELDS.map( ( field ) => AUTO[ field ] && state.auto[ field ] ? null : state[ field ] );
	}

	/** Opens the optional group when a browser agent changed one of its fields. */
	function showOptionalChanges( before ) {
		if ( optionalValues().some( ( value, index ) => value !== before[ index ] ) ) {
			setGroupOpen( '#wpbr-optional', true );
		}
	}

	function addItem( key ) {
		state[ key ].push( lists[ key ].empty() );
		renderList( key );
		changed();
		$( '.wpbr-item:last-child input[type="text"]', lists[ key ].root ).focus();
	}

	$( '#wpbr-add-talk' ).addEventListener( 'click', () => addItem( 'talks' ) );
	$( '#wpbr-add-sponsor' ).addEventListener( 'click', () => addItem( 'sponsors' ) );

	/* ------------------------------------------------------------------ */
	/* Formats                                                             */
	/* ------------------------------------------------------------------ */

	const formatsRoot = $( '#wpbr-formats' );

	/** Slides the paving of the stage a little for each format. */
	function syncStage() {
		const index = Math.max( 0, config.formats.findIndex( ( f ) => f.id === state.format ) );
		root.style.setProperty( '--wpbr-paving', `${ ( index * 240 ) / Math.max( 1, config.formats.length ) }px` );
	}

	function currentFormat() {
		return config.formats.find( ( f ) => f.id === state.format ) || config.formats[ 0 ];
	}

	/** Networks a format is made for, in order: [{ id, label, icon }]. */
	function networksOf( format ) {
		return ( format.networks || [] ).map( ( id ) => ( ( Copy && Copy.networks ) || [] ).find( ( network ) => network.id === id ) ).filter( Boolean );
	}

	function buildFormats() {
		config.formats.forEach( ( format ) => {
			const button = document.createElement( 'button' );
			button.type = 'button';
			button.className = 'wpbr-format';
			button.setAttribute( 'role', 'radio' );
			button.dataset.format = format.id;
			button.title = format.hint;

			const ratio = format.width / format.height;
			const shape = document.createElement( 'span' );
			shape.className = 'wpbr-format__shape';
			const box = document.createElement( 'i' );
			box.style.width = `${ Math.round( ratio >= 1 ? 36 : 36 * ratio ) }px`;
			box.style.height = `${ Math.round( ratio >= 1 ? 36 / ratio : 36 ) }px`;
			shape.appendChild( box );

			const text = document.createElement( 'span' );
			text.className = 'wpbr-format__text';
			const strong = document.createElement( 'strong' );
			strong.textContent = format.label;
			const small = document.createElement( 'small' );
			small.textContent = format.hint;
			text.append( strong, small );

			button.append( shape, text );
			const networks = networksOf( format );
			if ( networks.length ) {
				// Pictures only: the hint above already names them.
				const icons = document.createElement( 'span' );
				icons.className = 'wpbr-format__networks';
				icons.setAttribute( 'aria-hidden', 'true' );
				networks.forEach( ( network ) => {
					const icon = document.createElement( 'span' );
					icon.className = `wpbr-icon ${ network.icon }`;
					icons.appendChild( icon );
				} );
				button.append( icons );
			}
			button.addEventListener( 'click', () => {
				state.format = format.id;
				syncFormats();
				changed();
			} );
			formatsRoot.appendChild( button );
		} );
		syncFormats();
	}

	function syncFormats() {
		syncStage();
		const label = $( '#wpbr-bar-format' );
		if ( label ) {
			label.textContent = currentFormat().label;
		}
		formatsRoot.querySelectorAll( '.wpbr-format' ).forEach( ( button ) => {
			const active = button.dataset.format === state.format;
			button.setAttribute( 'aria-checked', active ? 'true' : 'false' );
			button.tabIndex = active ? 0 : -1;
		} );
	}

	formatsRoot.addEventListener( 'keydown', ( event ) => {
		const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
		if ( ! keys[ event.key ] ) {
			return;
		}
		event.preventDefault();
		const ids = config.formats.map( ( f ) => f.id );
		const next = ids[ ( ids.indexOf( state.format ) + keys[ event.key ] + ids.length ) % ids.length ];
		state.format = next;
		syncFormats();
		formatsRoot.querySelector( `[data-format="${ next }"]` ).focus();
		changed();
	} );

	/* ------------------------------------------------------------------ */
	/* Rendering and download                                              */
	/* ------------------------------------------------------------------ */

	const fontsReady = Renderer.ready();

	/** "09.NOV" in the selected language. */
	function dateText( value ) {
		const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec( value || '' );
		if ( ! match ) {
			return '';
		}
		const date = new Date( +match[ 1 ], +match[ 2 ] - 1, +match[ 3 ] );
		const month = new Intl.DateTimeFormat( LOCALE, { month: 'short' } ).format( date );
		return `${ match[ 3 ] }.${ normalize( month ).replace( /[^a-z]/g, '' ).slice( 0, 3 ).toUpperCase() }`;
	}

	function timeText( value, tz ) {
		const match = /^(\d{2}):(\d{2})/.exec( value || '' );
		return match ? `${ match[ 1 ] }:${ match[ 2 ] }${ tz ? ' ' + tz : '' }` : '';
	}

	function landmarkSource() {
		if ( state.landmark === CUSTOM ) {
			return state.watermark;
		}
		const landmark = config.landmarks[ state.landmark ];
		return landmark ? landmark.url : '';
	}

	async function renderData() {
		const [ landmarkImg, photos, logos ] = await Promise.all( [
			Renderer.loadImage( landmarkSource() ),
			Promise.all( state.talks.map( ( item ) => Renderer.loadImage( item.photo ) ) ),
			Promise.all( state.sponsors.map( ( item ) => Renderer.loadImage( item.logo ) ) ),
		] );
		return {
			theme: state.theme,
			header: state.header.trim(),
			subheader: state.subheader.trim(),
			dateText: dateText( state.date ),
			timeText: timeText( state.time, state.tz.trim().toUpperCase() ),
			time2Text: state.time ? timeText( state.time2, state.tz2.trim().toUpperCase() ) : '',
			title: state.title.trim() || t( 'titlePlaceholder' ),
			titleWeight: state.titleWeight,
			description: state.description.trim(),
			venue: state.mode === 'presencial' && state.showVenue ? state.venue.trim() : '',
			highlight: state.highlight.trim(),
			talks: state.talks
				.map( ( item, i ) => ( { index: i, title: item.title.trim(), speaker: item.speaker.trim(), photo: photos[ i ] } ) )
				.filter( ( item ) => item.title || item.speaker || item.photo ),
			sponsors: state.sponsors
				.map( ( item, i ) => ( { index: i, name: item.name.trim(), logo: logos[ i ] } ) )
				.filter( ( item ) => item.name || item.logo ),
			landmark: landmarkImg,
		};
	}

	let frame = null;
	let renderToken = 0;

	let previewPromise = null;
	function refreshPreview() {
		clearTimeout( frame );
		frame = null;
		if ( previewPromise ) { return previewPromise; }
		previewPromise = ( async () => {
			let token;
			let data;
			do {
				token = renderToken;
				await fontsReady;
				data = await renderData();
			} while ( token !== renderToken );
			const format = currentFormat();
			const result = Renderer.render( canvas, data, format );
			areas = result.areas || [];
			paintSpot();
			sizeLabel.textContent = `${ format.label } · ${ format.hint } · ${ format.width }\u00a0×\u00a0${ format.height }\u00a0px` + ( result.overflow ? '. ' + t( 'tooLong' ) : '' );
		} )().finally( () => { previewPromise = null; } );
		return previewPromise;
	}

	/* ------------------------------------------------------------------ */
	/* Editing from the artwork                                            */
	/* ------------------------------------------------------------------ */

	// A shortcut for the pointer: every field is reachable from the form too.
	const spot = document.createElement( 'div' );
	spot.className = 'wpbr-spot';
	spot.setAttribute( 'aria-hidden', 'true' );
	spot.hidden = true;
	const spotLabel = document.createElement( 'span' );
	spot.appendChild( spotLabel );
	canvas.after( spot );

	// Parts of the artwork as last drawn, and the ones to outline.
	let areas = [];
	let hovered = null;
	let focused = null;

	const sameArea = ( a, b ) => !! a && !! b && a.field === b.field && a.index === b.index;

	/** The control that fills in a part of the artwork. */
	function areaTarget( { field, index } ) {
		switch ( field ) {
			case 'header':
				return $( state.auto.header ? '#wpbr-city' : '#wpbr-header' );
			case 'subheader':
				if ( ! state.auto.subheader ) {
					return $( '#wpbr-subheader' );
				}
				return $( state.edition.trim() ? '#wpbr-edition' : '[data-field="mode"]:checked' );
			case 'talk':
				return talkField( index );
			case 'photo':
				return $( '.wpbr-photo__button', lists.talks.root.children[ index ] );
			case 'sponsor':
				return $( '[data-key="name"]', lists.sponsors.root.children[ index ] );
			case 'add':
				return $( '#wpbr-add-talk' );
			default:
				return $( `#wpbr-${ field }` );
		}
	}

	function areaLabel( area ) {
		const target = areaTarget( area );
		if ( ! target ) {
			return '';
		}
		if ( area.field === 'talk' || area.field === 'sponsor' ) {
			return lists[ area.field === 'talk' ? 'talks' : 'sponsors' ].label( area.index );
		}
		if ( target.type === 'radio' ) {
			return $( 'legend', target.closest( 'fieldset' ) ).textContent.trim();
		}
		return target.getAttribute( 'aria-label' ) || fieldLabel( `#${ target.id }` ) || target.textContent.trim();
	}

	/** The part of the artwork a control fills in, if any. */
	function areaOf( el ) {
		const item = el.closest( '.wpbr-item' );
		if ( item ) {
			const index = [ ...item.parentElement.children ].indexOf( item );
			if ( item.parentElement === lists.sponsors.root ) {
				return { field: 'sponsor', index };
			}
			return { field: el.matches( '.wpbr-photo__button' ) ? 'photo' : 'talk', index };
		}
		if ( el === watermarkButton ) {
			return { field: 'landmark' };
		}
		const field = el.dataset.field;
		const parts = {
			cityQuery: state.auto.header ? 'header' : 'landmark',
			mode: state.auto.subheader ? 'subheader' : '',
			edition: state.auto.subheader ? 'subheader' : '',
			tz: 'time',
			time2: 'time',
			tz2: 'time',
			titleWeight: 'title',
			showVenue: 'venue',
			theme: '',
		};
		const part = field in parts ? parts[ field ] : field;
		return part ? { field: part } : null;
	}

	/** Outlines the hovered part, or the one of the focused field. */
	function paintSpot() {
		const wanted = hovered || focused;
		const area = wanted && areas.find( ( item ) => sameArea( item, wanted ) );
		spot.hidden = ! area;
		if ( ! area ) {
			return;
		}
		const scale = canvas.clientWidth / canvas.width;
		const pad = 5;
		const left = Math.max( 0, area.x * scale - pad );
		const top = Math.max( 0, area.y * scale - pad );
		const right = Math.min( canvas.clientWidth, ( area.x + area.w ) * scale + pad );
		const bottom = Math.min( canvas.clientHeight, ( area.y + area.h ) * scale + pad );
		Object.assign( spot.style, {
			left: `${ canvas.offsetLeft + left }px`,
			top: `${ canvas.offsetTop + top }px`,
			width: `${ right - left }px`,
			height: `${ bottom - top }px`,
		} );
		spotLabel.textContent = hovered ? areaLabel( hovered ) : '';
		spot.classList.toggle( 'is-end', left > canvas.clientWidth / 2 );
		spot.classList.toggle( 'is-below', top < 34 );
	}

	/** The part under the pointer, or the closest one within reach of a finger. */
	function areaAt( event ) {
		const box = canvas.getBoundingClientRect();
		const scale = box.width / canvas.width;
		const x = event.clientX - box.left;
		const y = event.clientY - box.top;
		const distance = ( area ) => Math.hypot(
			Math.max( area.x * scale - x, 0, x - ( area.x + area.w ) * scale ),
			Math.max( area.y * scale - y, 0, y - ( area.y + area.h ) * scale )
		);
		let best = null;
		let closest = pointer === 'mouse' ? 4 : 16;
		areas.forEach( ( area ) => {
			// The landmark is the backdrop: it only answers where nothing else is.
			const away = distance( area );
			if ( area.field !== 'landmark' && away <= closest ) {
				best = area;
				closest = away;
			}
		} );
		return best || areas.find( ( area ) => area.field === 'landmark' && distance( area ) === 0 ) || null;
	}

	let pointer = 'mouse';
	canvas.addEventListener( 'pointerdown', ( event ) => {
		pointer = event.pointerType || 'mouse';
	} );
	canvas.addEventListener( 'pointermove', ( event ) => {
		if ( event.pointerType !== 'mouse' ) {
			return;
		}
		pointer = 'mouse';
		const area = areaAt( event );
		if ( ! sameArea( area, hovered ) && area !== hovered ) {
			hovered = area;
			canvas.classList.toggle( 'is-editable', !! area );
			paintSpot();
		}
	} );
	canvas.addEventListener( 'pointerleave', () => {
		hovered = null;
		canvas.classList.remove( 'is-editable' );
		paintSpot();
	} );
	canvas.addEventListener( 'click', ( event ) => {
		const area = areaAt( event );
		if ( ! area ) {
			return;
		}
		if ( area.field === 'add' ) {
			// "+" adds a block in the editor; here it adds a talk, unless one is still waiting.
			const waiting = state.talks.findIndex( ( talk ) => sampleParts( talk ).title || ! ( talk.title.trim() || talk.speaker.trim() ) );
			if ( waiting < 0 ) {
				setGroupOpen( '#wpbr-group-talks', true );
				addItem( 'talks' );
				goToField( talkField( state.talks.length - 1 ) );
			} else {
				goToField( talkField( waiting ) );
			}
			return;
		}
		goToField( areaTarget( area ) );
	} );

	root.addEventListener( 'focusin', ( event ) => {
		focused = form.contains( event.target ) ? areaOf( event.target ) : null;
		// A pointer left resting on the artwork gives way to the field in use.
		hovered = null;
		paintSpot();
	} );
	root.addEventListener( 'focusout', () => {
		focused = null;
		paintSpot();
	} );
	if ( window.ResizeObserver ) {
		new ResizeObserver( paintSpot ).observe( canvas );
	}

	/** Re-renders after a change; `persist` false skips saving (page load). */
	function changed( persist = true ) {
		if ( persist ) {
			save();
			// The downloaded file no longer matches the form.
			clearDone();
		}
		checkDate();
		renderCopy();
		++renderToken;
		if ( frame ) {
			return;
		}
		frame = window.setTimeout( () => {
			refreshPreview().catch( () => { /* A later edit can retry rendering. */ } );
		}, 16 );
	}

	function slug( text ) {
		return normalize( text ).replace( /[^a-z0-9]+/g, '-' ).replace( /^-|-$/g, '' );
	}

	/* ------------------------------------------------------------------ */
	/* Download and share                                                  */
	/* ------------------------------------------------------------------ */

	/** The finished PNG of a format, as a file. */
	async function makeFile( format, signal ) {
		await fontsReady;
		const data = await renderData();
		const out = document.createElement( 'canvas' );
		Renderer.render( out, data, format );
		const blob = await new Promise( ( resolve ) => out.toBlob( resolve, 'image/png' ) );
		if ( ! blob ) {
			throw new Error( 'PNG generation failed.' );
		}
		if ( signal && signal.aborted ) {
			throw new Error( 'Download cancelled.' );
		}
		const name = [ 'meetup-wp', slug( cityName() ), state.date, format.id, state.theme === 'dark' ? 'dark' : '' ].filter( Boolean ).join( '-' );
		return new File( [ blob ], `${ name }.png`, { type: 'image/png' } );
	}

	function saveFile( file ) {
		const link = document.createElement( 'a' );
		link.href = URL.createObjectURL( file );
		link.download = file.name;
		document.body.appendChild( link );
		link.click();
		link.remove();
		setTimeout( () => URL.revokeObjectURL( link.href ), 4000 );
	}

	async function download( format, signal ) {
		saveFile( await makeFile( format, signal ) );
	}

	function busy( button, promise ) {
		button.disabled = true;
		button.setAttribute( 'aria-busy', 'true' );
		return promise.finally( () => {
			button.disabled = false;
			button.removeAttribute( 'aria-busy' );
		} );
	}

	// Where each action says how it went: next to the button that was used.
	const donePlaces = [ $( '#wpbr-done' ), $( '#wpbr-bar-done' ) ].filter( Boolean ).map( ( box ) => {
		const message = document.createElement( 'p' );
		message.setAttribute( 'role', 'status' );
		const lead = document.createElement( 'span' );
		lead.className = 'wpbr-done__lead';
		const next = document.createElement( 'div' );
		next.className = 'wpbr-done__next';
		box.replaceChildren( message, lead, next );
		return { box, message, lead, next };
	} );

	function clearDone() {
		donePlaces.forEach( ( { message, lead, next } ) => {
			message.textContent = '';
			lead.textContent = '';
			next.replaceChildren();
		} );
	}

	function showDone( button, text, next = [] ) {
		clearDone();
		const bar = button.closest( '.wpbr-bar' );
		const place = donePlaces.find( ( { box } ) => !! box.closest( '.wpbr-bar' ) === !! bar );
		if ( place ) {
			place.message.textContent = text;
			place.next.replaceChildren( ...next );
		}
		return place;
	}

	function nextButton( label, action ) {
		const button = Object.assign( document.createElement( 'button' ), { type: 'button', className: 'wpbr-chip', textContent: label } );
		button.addEventListener( 'click', action );
		return button;
	}

	/** After an artwork is ready: the texts of the networks it was made for. */
	function offerTexts( button, text, format ) {
		const networks = networksOf( format );
		const place = showDone( button, text, networks.map( ( network ) => nextButton( network.label, async () => {
			const item = announcements().find( ( entry ) => entry.id === network.id );
			if ( await writeClipboard( item.text ) ) {
				place.message.textContent = copiedText( item );
				return;
			}
			// Without the clipboard, show the text ready to be copied by hand.
			const node = copyNodes[ network.id ];
			node.open = true;
			$( '[data-action="copy"]', node ).click();
			goToField( $( '.wpbr-copy__text', node ) );
		} ) ) );
		if ( place && networks.length ) {
			place.lead.textContent = t( 'copyTextFor' );
		}
	}

	// Pending parts the organizer already chose to leave as they are.
	const accepted = new Set();
	const check = $( '#wpbr-check' );

	/** Runs `action`, first showing what the artwork still lacks. */
	function whenReady( action, anywayLabel ) {
		const items = pendingItems( 'artwork' );
		if ( ! check || items.every( ( item ) => accepted.has( item.id ) ) ) {
			action();
			return;
		}
		showPending( $( '.wpbr-pending__list', check ), items, () => check.close() );
		const anyway = $( '[data-anyway]', check );
		anyway.textContent = t( anywayLabel );
		anyway.onclick = () => {
			items.forEach( ( item ) => accepted.add( item.id ) );
			check.close();
			action();
		};
		$( '[data-close]', check ).onclick = () => {
			check.close();
			goToField( items[ 0 ].field() );
		};
		check.showModal();
	}

	function downloadCurrent( event ) {
		const button = event.currentTarget;
		whenReady( () => {
			const format = currentFormat();
			busy( button, download( format ) ).then(
				() => offerTexts( button, t( 'downloaded' ), format ),
				() => showDone( button, t( 'downloadFailed' ) )
			);
		}, 'downloadAnyway' );
	}

	$( '#wpbr-download' ).addEventListener( 'click', downloadCurrent );

	$( '#wpbr-download-all' ).addEventListener( 'click', ( event ) => {
		const button = event.currentTarget;
		const total = config.formats.length;
		const run = async () => {
			for ( const format of config.formats ) {
				await download( format );
				// Browsers may block several downloads fired at the same instant.
				await new Promise( ( resolve ) => setTimeout( resolve, 500 ) );
			}
		};
		whenReady( () => {
			showDone( button, t( 'downloadingAll', total ) );
			busy( button, run() ).then(
				() => showDone( button, t( 'downloadedAll', total ), [ nextButton( t( 'seeTexts' ), () => goToField( $( '.wpbr-copy__item summary', copyRoot ) ) ) ] ),
				() => showDone( button, t( 'downloadFailed' ) )
			);
		}, 'downloadAnyway' );
	} );

	if ( $( '#wpbr-bar' ) ) {
		$( '#wpbr-bar-download' ).addEventListener( 'click', downloadCurrent );
		// The bar covers part of the form, so the message leaves when editing goes on.
		form.addEventListener( 'focusin', ( event ) => {
			if ( ! event.target.closest( '.wpbr-bar' ) ) {
				clearDone();
			}
		} );
	}

	/** Whether this is a touch screen whose system can share PNG files. */
	function canShareFiles() {
		try {
			return window.matchMedia( '(pointer: coarse)' ).matches && navigator.canShare( { files: [ new File( [ '' ], 'a.png', { type: 'image/png' } ) ] } );
		} catch ( e ) {
			return false;
		}
	}

	async function share( format ) {
		const file = await makeFile( format );
		try {
			await navigator.share( { files: [ file ] } );
			return 'shared';
		} catch ( error ) {
			if ( error.name === 'AbortError' ) {
				return '';
			}
			// The browser refused to open the share sheet: the file is still useful.
			saveFile( file );
			return 'downloaded';
		}
	}

	if ( canShareFiles() ) {
		root.querySelectorAll( '[data-share]' ).forEach( ( button ) => {
			button.hidden = false;
			button.addEventListener( 'click', () => whenReady( () => {
				const format = currentFormat();
				busy( button, share( format ) ).then(
					( result ) => result && offerTexts( button, t( result ), format ),
					() => showDone( button, t( 'downloadFailed' ) )
				);
			}, 'shareAnyway' ) );
		} );
	}

	/** Forgets the saved draft and starts from `next`. */
	function startFrom( next ) {
		clearTimeout( saveTimer );
		saveTimer = null;
		accepted.clear();
		clearDone();
		state = next;
		init();
	}

	// The next event of a community repeats almost everything around the event itself.
	const KEPT_FIELDS = [ 'city', 'cityName', 'landmark', 'watermark', 'mode', 'modeChosen', 'header', 'subheader', 'auto', 'tz', 'tz2', 'titleWeight', 'highlight', 'venue', 'showVenue', 'sponsors', 'theme', 'format' ];

	const nextEvent = $( '#wpbr-next-event' );
	if ( nextEvent ) {
		nextEvent.addEventListener( 'click', () => {
			if ( ! window.confirm( t( 'nextConfirm' ) ) ) {
				return;
			}
			const next = defaults();
			KEPT_FIELDS.forEach( ( field ) => {
				next[ field ] = state[ field ];
			} );
			const edition = /^(#?)(\d+)$/.exec( state.edition.trim() );
			next.edition = edition ? edition[ 1 ] + ( Number( edition[ 2 ] ) + 1 ) : '';
			startFrom( next );
			changed();
			goToField( $( '#wpbr-title' ) );
		} );
	}

	$( '#wpbr-reset' ).addEventListener( 'click', () => {
		if ( ! window.confirm( t( 'resetConfirm' ) ) ) {
			return;
		}
		try {
			window.localStorage.removeItem( STORAGE_KEY );
		} catch ( e ) {}
		imageStore.clear().catch( () => {} );
		usingImageStore = false;
		recovered = false;
		startFrom( defaults() );
		goToField( $( '#wpbr-city' ) );
	} );

	/* ------------------------------------------------------------------ */
	/* Announcement texts                                                  */
	/* ------------------------------------------------------------------ */

	const copyRoot = $( '#wpbr-copy-list' );
	const copyTemplate = $( '#wpbr-copy-template' );
	const copyNodes = {};

	function copyInfo() {
		return {
			group: communityName(),
			city: state.city === 'brasil' ? '' : cityName(),
			online: state.mode === 'online',
			tz: state.tz.trim().toUpperCase(),
			title: state.title.trim(),
			date: state.date,
			time: state.time,
			venue: state.venue.trim(),
			link: state.link.trim(),
			description: state.description.trim(),
			highlight: state.highlight.trim(),
			talks: state.talks
				.map( ( item ) => {
					// The sample talk is a gap to fill in, never an announcement.
					const sample = sampleParts( item );
					return {
						title: sample.title ? t( 'missingTalk' ) : item.title.trim(),
						speaker: sample.speaker ? t( 'missingSpeaker' ) : item.speaker.trim(),
					};
				} )
				.filter( ( item ) => item.title || item.speaker ),
			sponsors: state.sponsors.map( ( item ) => item.name.trim() ).filter( Boolean ),
		};
	}

	const announcements = () => ( Copy ? Copy.build( copyInfo(), t, LOCALE ) : [] );
	const copiedText = ( item ) => t( 'copied' ) + ( item.missing ? ' ' + t( 'copiedMissing' ) : '' );

	/**
	 * Copies text to the clipboard. Falls back to a hidden textarea where
	 * the Clipboard API is not available (sites without HTTPS).
	 */
	async function writeClipboard( text ) {
		try {
			await navigator.clipboard.writeText( text );
			return true;
		} catch ( e ) {
			const area = document.createElement( 'textarea' );
			area.value = text;
			area.setAttribute( 'readonly', '' );
			area.style.position = 'fixed';
			area.style.opacity = '0';
			document.body.appendChild( area );
			area.select();
			let ok = false;
			try {
				ok = document.execCommand( 'copy' );
			} catch ( e2 ) {}
			area.remove();
			return ok;
		}
	}

	function copyNode( item ) {
		const node = copyTemplate.content.firstElementChild.cloneNode( true );
		$( '.wpbr-copy__icon', node ).classList.add( item.icon );
		$( '.wpbr-copy__name', node ).textContent = item.label;
		$( '.wpbr-copy__hint', node ).textContent = item.hint;
		$( '.wpbr-copy__tip', node ).textContent = item.tip;

		const area = $( '.wpbr-copy__text', node );
		area.setAttribute( 'aria-label', t( 'textFor', item.label ) );
		const status = $( '.wpbr-copy__status', node );
		let timer = null;

		$( '[data-action="copy"]', node ).addEventListener( 'click', async () => {
			const ok = await writeClipboard( area.value );
			clearTimeout( timer );
			if ( ok ) {
				const current = announcements().find( ( entry ) => entry.id === item.id );
				status.textContent = copiedText( current );
				timer = setTimeout( () => ( status.textContent = '' ), current.missing ? 6000 : 3000 );
			} else {
				status.textContent = t( 'copyFailed' );
				area.focus();
				area.select();
			}
		} );
		return node;
	}

	function renderCopy() {
		if ( ! Copy || ! copyRoot || ! copyTemplate ) {
			return;
		}
		const number = ( value ) => value.toLocaleString( LOCALE );
		renderPending();
		// Before the first edit everything is missing: one list says it better.
		const started = hasDraft();
		announcements().forEach( ( item ) => {
			if ( ! copyNodes[ item.id ] ) {
				copyNodes[ item.id ] = copyNode( item );
				copyRoot.appendChild( copyNodes[ item.id ] );
			}
			const node = copyNodes[ item.id ];
			const area = $( '.wpbr-copy__text', node );
			if ( area.value !== item.text ) {
				area.value = item.text;
				area.rows = Math.min( 26, item.text.split( '\n' ).length + 1 );
			}
			const count = $( '.wpbr-copy__count', node );
			count.textContent = item.limit ? t( 'charsOf', number( item.length ), number( item.limit ) ) : t( 'chars', number( item.length ) );
			count.classList.toggle( 'is-over', !! item.limit && item.length > item.limit );
			$( '.wpbr-copy__badge', node ).hidden = ! item.missing || ! started;
		} );
	}

	/** What the texts still lack, each item leading to its field. */
	function renderPending() {
		const box = $( '#wpbr-pending' );
		if ( ! box ) {
			return;
		}
		const items = pendingItems( 'texts' );
		const ids = items.map( ( item ) => item.id ).join();
		box.hidden = ! items.length;
		if ( box.dataset.items !== ids ) {
			box.dataset.items = ids;
			showPending( $( '.wpbr-pending__list', box ), items );
		}
	}

	/* ------------------------------------------------------------------ */
	/* Boot                                                                */
	/* ------------------------------------------------------------------ */

	function init() {
		if ( state.city !== OTHER && ! findCity( state.city ) ) {
			state.city = config.cities.length ? config.cities[ 0 ].id : OTHER;
		}
		if ( ! config.formats.some( ( f ) => f.id === state.format ) ) {
			state.format = config.formats[ 0 ].id;
		}
		if ( state.landmark && state.landmark !== CUSTOM && ! config.landmarks[ state.landmark ] ) {
			const city = findCity( state.city );
			state.landmark = city && config.landmarks[ city.landmark ] ? city.landmark : '';
			recovered = true;
		}
		showNotices();
		applyAuto();
		syncFields();
		syncFormats();
		showPreview( watermarkButton, state.watermark );
		renderList( 'talks' );
		renderList( 'sponsors' );
		resetGroups();
		// Nothing was edited yet: render without saving, so loading the page
		// never overwrites the stored draft. A repaired draft is saved once,
		// so the recovery notice does not come back on every visit.
		changed( recovered );
	}

	const EVENT_LINK = '#event?';

	/**
	 * Fills the draft from a link made by the create-event ability
	 * (includes/abilities.php). Returns whether the draft was replaced.
	 */
	function importFromLink() {
		if ( ! window.location.hash.startsWith( EVENT_LINK ) ) {
			return false;
		}
		const params = new URLSearchParams( window.location.hash.slice( EVENT_LINK.length ) );
		// Used once: a reload must not bring the original event back over later edits.
		window.history.replaceState( null, '', window.location.pathname + window.location.search );

		if ( hasDraft() && ! window.confirm( t( 'importConfirm' ) ) ) {
			return false;
		}
		applyEvent( params );
		return true;
	}

	/** Whether the organizer has already edited something. */
	function hasDraft() {
		if ( saveTimer || unsaved ) {
			return true;
		}
		try {
			return window.localStorage.getItem( STORAGE_KEY ) !== null;
		} catch ( e ) {
			return false;
		}
	}

	/** Replaces the whole draft with the event in the link parameters. */
	function applyEvent( params ) {
		state = defaults();
		recovered = false;
		savedImagesToken = '';
		imageStore.clear().catch( () => {} );

		const query = params.get( 'city' ) || '';
		const city = findCity( query );
		chooseCity( city ? city.name : query );
		// Never announce sample facts the organizer did not supply.
		const fields = { highlight: '' };
		[ 'title', 'date', 'time', 'tz', 'time2', 'tz2', 'mode', 'edition', 'description', 'highlight', 'venue', 'link', 'theme', 'landmark', 'format' ].forEach( ( key ) => {
			if ( params.has( key ) ) {
				fields[ key ] = params.get( key );
			}
		} );
		const speakers = params.getAll( 'talkSpeaker' );
		fields.showVenue = params.get( 'showVenue' ) === '1';
		fields.modeChosen = params.has( 'mode' );
		fields.talks = params.getAll( 'talkTitle' ).map( ( title, i ) => ( { title, speaker: speakers[ i ] || '', photo: '' } ) );
		fields.sponsors = params.getAll( 'sponsor' ).map( ( name ) => ( { name, logo: '' } ) );
		state = sanitizeState( Object.assign( {}, state, fields ) );
	}

	// Opening another event link in the same tab only changes the hash.
	window.addEventListener( 'hashchange', () => {
		if ( window.location.hash.startsWith( EVENT_LINK ) ) {
			window.location.reload();
		}
	} );

	buildSelects();
	buildFormats();
	const imported = importFromLink();
	init();
	if ( imported ) {
		changed();
	}
	restoreImages();

	if ( window.WPBRArtesWebMCP ) {
		const refreshAgentView = async () => {
			applyAuto();
			syncFields( true );
			syncFormats();
			changed();
			try {
				await refreshPreview();
			} catch ( cause ) {
				const error = new Error( 'Draft updated, but preview rendering failed. Review the form and reload before retrying.' );
				error.code = 'PREVIEW_FAILED';
				throw error;
			}
		};
		window.WPBRArtesWebMCP.register( {
			config,
			getState: () => state,
			cityName,
			hasDraft,
			hasSampleTalk: () => pendingItems( 'texts' ).some( ( item ) => item.id.startsWith( 'talk-' ) ),
			loadEvent: async ( url ) => {
				accepted.clear();
				applyEvent( new URLSearchParams( new URL( url ).hash.slice( EVENT_LINK.length ) ) );
				init();
				await refreshAgentView();
			},
			updateEvent: async ( fields ) => {
				if ( fields.city !== undefined ) { chooseCity( fields.city ); }
				const before = optionalValues();
				for ( const [ key, value ] of Object.entries( fields ) ) {
					if ( key === 'city' ) { continue; }
					state[ key ] = value;
					if ( AUTO[ key ] ) { state.auto[ key ] = value.trim() === ''; }
					if ( key === 'mode' ) { state.modeChosen = true; }
				}
				showOptionalChanges( before );
				await refreshAgentView();
			},
			updateItems: async ( items ) => {
				// Only the group of the list that changed opens.
				[ 'talks', 'sponsors' ].forEach( ( key ) => {
					const edited = JSON.stringify( items[ key ] ) !== JSON.stringify( state[ key ] );
					state[ key ] = items[ key ];
					renderList( key );
					if ( edited ) {
						setGroupOpen( `#wpbr-group-${ key }`, true );
					}
				} );
				await refreshAgentView();
			},
			configure: async ( fields ) => {
				const before = optionalValues();
				Object.assign( state, fields );
				showOptionalChanges( before );
				await refreshAgentView();
			},
			download: ( id, signal ) => {
				const format = config.formats.find( ( item ) => item.id === id );
				if ( ! format ) { throw new Error( 'Format unavailable.' ); }
				return download( format, signal );
			},
			announcements,
			focusImage: async ( target, index ) => {
				const button = target === 'watermark' ? watermarkButton : lists[ target === 'talk' ? 'talks' : 'sponsors' ].root.children[ index - 1 ].querySelector( '.wpbr-photo__button' );
				if ( target === 'watermark' ) {
					state.landmark = CUSTOM;
					await refreshAgentView();
				}
				const group = button.closest( 'details' );
				if ( group ) {
					group.open = true;
				}
				button.focus();
				button.scrollIntoView( { block: 'center' } );
			},
		} );
	}
} )();
