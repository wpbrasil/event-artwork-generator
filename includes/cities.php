<?php
/**
 * Communities and landmark silhouettes.
 *
 * Communities come from the WordPress chapter groups on Meetup.com and the
 * list at wpbrasil.org (October 2026). To add a city, use the
 * `wpbr_artes_cities` filter or open a pull request adding it here.
 *
 * @package event-artwork-generator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Landmark silhouettes available under assets/landmarks/{id}.svg.
 *
 * @return array
 */
function wpbr_artes_get_landmarks() {
	$landmarks = array(
		'pao-de-acucar'        => __( 'Sugarloaf Mountain', 'event-artwork-generator' ),
		'igreja-pampulha'      => __( 'Pampulha Church', 'event-artwork-generator' ),
		'masp'                 => __( 'MASP', 'event-artwork-generator' ),
		'jardim-botanico'      => __( 'Curitiba Botanical Garden', 'event-artwork-generator' ),
		'usina-gasometro'      => __( 'Usina do Gasômetro', 'event-artwork-generator' ),
		'ponte-hercilio-luz'   => __( 'Hercílio Luz Bridge', 'event-artwork-generator' ),
		'congresso-nacional'   => __( 'National Congress', 'event-artwork-generator' ),
		'torre-castelo'        => __( 'Castle Tower', 'event-artwork-generator' ),
		'catedral-fortaleza'   => __( 'Fortaleza Cathedral', 'event-artwork-generator' ),
		'convento-penha'       => __( 'Penha Convent', 'event-artwork-generator' ),
		'relogio-goiania'      => __( 'Goiás Avenue Clock', 'event-artwork-generator' ),
		'catedral-sao-carlos'  => __( 'São Carlos Cathedral', 'event-artwork-generator' ),
		'farol-sao-tome'       => __( 'São Tomé Lighthouse', 'event-artwork-generator' ),
		'cristo-luz'           => __( 'Cristo Luz and the waterfront', 'event-artwork-generator' ),
		'palacio-rio-branco'   => __( 'Rio Branco Palace', 'event-artwork-generator' ),
		'ponte-dom-luis'       => __( 'Dom Luís I Bridge', 'event-artwork-generator' ),
		'eletrico-28'          => __( 'Tram 28', 'event-artwork-generator' ),
		'arco-da-vila'         => __( 'Arco da Vila', 'event-artwork-generator' ),
		'cidade'               => __( 'City buildings (generic)', 'event-artwork-generator' ),
	);

	$output = array();
	foreach ( $landmarks as $id => $name ) {
		$output[ $id ] = array(
			'name' => $name,
			'url'  => WPBR_ARTES_URL . 'assets/landmarks/' . $id . '.svg',
		);
	}

	return apply_filters( 'wpbr_artes_landmarks', $output );
}

/**
 * Brazilian WordPress communities.
 *
 * `online` communities default to the "Meetup Online" label; `tz` is the
 * time zone abbreviation printed next to the time.
 *
 * @return array
 */
function wpbr_artes_get_cities() {
	$cities = array(
		array( 'id' => 'brasil', 'name' => __( 'Brazil', 'event-artwork-generator' ), 'uf' => '', 'group' => 'Comunidade WordPress Brasil', 'landmark' => '', 'online' => true ),
		array( 'id' => 'balneario-camboriu', 'name' => 'Balneário Camboriú', 'uf' => 'SC', 'group' => 'Comunidade WordPress Balneário Camboriú', 'landmark' => 'cristo-luz' ),
		array( 'id' => 'barueri', 'name' => 'Barueri', 'uf' => 'SP', 'group' => 'Comunidade WordPress Barueri e arredores', 'landmark' => 'cidade' ),
		array( 'id' => 'belo-horizonte', 'name' => 'Belo Horizonte', 'uf' => 'MG', 'group' => 'Comunidade WordPress Belo Horizonte', 'landmark' => 'igreja-pampulha' ),
		array( 'id' => 'brasilia', 'name' => 'Brasília', 'uf' => 'DF', 'group' => 'Comunidade WordPress Brasília', 'landmark' => 'congresso-nacional' ),
		array( 'id' => 'campinas', 'name' => 'Campinas', 'uf' => 'SP', 'group' => 'Comunidade WordPress Campinas', 'landmark' => 'torre-castelo' ),
		array( 'id' => 'campos', 'name' => 'Campos dos Goytacazes', 'uf' => 'RJ', 'group' => 'Comunidade WordPress Campos', 'landmark' => 'farol-sao-tome' ),
		array( 'id' => 'curitiba', 'name' => 'Curitiba', 'uf' => 'PR', 'group' => 'Comunidade WordPress Curitiba', 'landmark' => 'jardim-botanico' ),
		array( 'id' => 'florianopolis', 'name' => 'Florianópolis', 'uf' => 'SC', 'group' => 'Comunidade WordPress Florianópolis', 'landmark' => 'ponte-hercilio-luz' ),
		array( 'id' => 'fortaleza', 'name' => 'Fortaleza', 'uf' => 'CE', 'group' => 'Comunidade WordPress Fortaleza', 'landmark' => 'catedral-fortaleza' ),
		array( 'id' => 'goiania', 'name' => 'Goiânia', 'uf' => 'GO', 'group' => 'Comunidade WordPress Goiânia', 'landmark' => 'relogio-goiania' ),
		array( 'id' => 'porto-alegre', 'name' => 'Porto Alegre', 'uf' => 'RS', 'group' => 'Comunidade WordPress Porto Alegre', 'landmark' => 'usina-gasometro' ),
		array( 'id' => 'rio-branco', 'name' => 'Rio Branco', 'uf' => 'AC', 'group' => 'Comunidade WordPress Rio Branco', 'landmark' => 'palacio-rio-branco', 'tz' => 'ACT' ),
		array( 'id' => 'rio-de-janeiro', 'name' => 'Rio de Janeiro', 'uf' => 'RJ', 'group' => 'Comunidade WordPress Rio de Janeiro', 'landmark' => 'pao-de-acucar' ),
		array( 'id' => 'sao-carlos', 'name' => 'São Carlos', 'uf' => 'SP', 'group' => 'Comunidade WordPress São Carlos', 'landmark' => 'catedral-sao-carlos' ),
		array( 'id' => 'sao-paulo', 'name' => 'São Paulo', 'uf' => 'SP', 'group' => 'Comunidade WordPress São Paulo', 'landmark' => 'masp' ),
		array( 'id' => 'vitoria', 'name' => 'Vitória', 'uf' => 'ES', 'group' => 'Comunidade WordPress Vitória', 'landmark' => 'convento-penha' ),
		array(
			'id'              => 'portugal',
			'name'            => __( 'Portugal', 'event-artwork-generator' ),
			'uf'              => '',
			'group'           => 'Comunidade WordPress Portugal',
			'landmark'        => '',
			'tz'              => 'WET',
			'online'          => true,
			'country'         => 'PT',
			'template'        => 'portugal',
			'accent'          => '#3863c1',
			'accentDark'      => '#7fa3ff',
			'accentSecondary' => '#2b4fa0',
			'avatarShape'     => 'circle',
		),
		array(
			'id'              => 'faro',
			'name'            => 'Faro',
			'uf'              => 'PT',
			'group'           => 'WordPress Faro',
			'landmark'        => 'arco-da-vila',
			'tz'              => 'WET',
			'country'         => 'PT',
			'template'        => 'portugal',
			'accent'          => '#1d2fd9',
			'accentDark'      => '#7c8dff',
			'accentSecondary' => '#0f1f9e',
			'avatarShape'     => 'rounded',
		),
		array(
			'id'              => 'lisboa',
			'name'            => 'Lisboa',
			'uf'              => 'PT',
			'group'           => 'WordPress Lisboa',
			'landmark'        => 'eletrico-28',
			'tz'              => 'WET',
			'country'         => 'PT',
			'template'        => 'portugal',
			'accent'          => '#2f8f92',
			'accentDark'      => '#67c5c8',
			'accentSecondary' => '#1f6b6e',
			'avatarShape'     => 'circle',
		),
		array(
			'id'              => 'porto',
			'name'            => 'Porto',
			'uf'              => 'PT',
			'group'           => 'Porto WordPress Meetup',
			'landmark'        => 'ponte-dom-luis',
			'tz'              => 'WET',
			'country'         => 'PT',
			'template'        => 'portugal',
			'accent'          => '#008bd2',
			'accentDark'      => '#5cc3f7',
			'accentSecondary' => '#e0533c',
			'avatarShape'     => 'hexagon',
		),
	);

	foreach ( $cities as &$city ) {
		$city = wp_parse_args(
			$city,
			array(
				'tz'              => 'BRT',
				'online'          => false,
				'country'         => 'BR',
				'template'        => 'brasil',
				'accent'          => '',
				'accentDark'      => '',
				'accentSecondary' => '',
				'avatarShape'     => 'circle',
			)
		);
	}
	unset( $city );

	return apply_filters( 'wpbr_artes_cities', $cities );
}
