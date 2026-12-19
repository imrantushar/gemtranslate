<?php
namespace GemMultilingual\Frontend;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use GemMultilingual\Language\Context;
use GemMultilingual\Routing\UrlRewriter;

/**
 * Injects a floating language-switcher button on every frontend page via
 * wp_footer. Zero configuration required from the theme — works for all
 * visitors including logged-out users.
 *
 * Controlled by the `float_switcher_enabled` setting. Position is set by
 * `float_switcher_position` (bottom-right | bottom-left | top-right | top-left).
 */
class FloatingSwitcher {

	public static function init() {
		$self = new self();
		add_action( 'wp_enqueue_scripts', [ $self, 'enqueue_assets' ] );
		add_action( 'wp_footer', [ $self, 'render' ] );
	}

	/** Load the assets only on requests where render() has something to show. */
	public function enqueue_assets() {
		$enabled = ! empty( $GLOBALS['gemml_settings']->float_switcher_enabled )
			&& count( Context::active_languages() ) > 1;
		if ( ! $enabled && ! current_user_can( 'manage_options' ) ) {
			return;
		}
		FlagFont::enqueue();
		wp_enqueue_style( 'gem-multilingual-float', GEMML_ASSETS_URI . 'css/floating-switcher.css', [], GEMML_VERSION );
		wp_enqueue_script( 'gem-multilingual-float', GEMML_ASSETS_URI . 'js/floating-switcher.js', [], GEMML_VERSION, true );
	}

	public function render() {
		if ( is_admin() ) {
			return;
		}

		$g            = $GLOBALS['gemml_settings'] ?? null;
		$enabled      = isset( $g->float_switcher_enabled ) ? (bool) $g->float_switcher_enabled : false;
		$is_admin_cap = current_user_can( 'manage_options' );

		// Nothing to render if the switcher is off and the user has no admin actions.
		if ( ! $enabled && ! $is_admin_cap ) {
			return;
		}

		$languages   = Context::active_languages();
		$position    = sanitize_key( (string) ( $g->float_switcher_position ?? 'bottom-right' ) );
		$show_flag   = isset( $g->switcher_show_flag ) ? (bool) $g->switcher_show_flag : true;
		$show_name   = isset( $g->switcher_show_name ) ? (bool) $g->switcher_show_name : true;
		$show_native = isset( $g->switcher_show_native ) ? (bool) $g->switcher_show_native : false;

		$current  = Context::current();
		$rewriter = new UrlRewriter();

		// Build language list items — only when the switcher is enabled and there
		// are at least two active languages.
		$items_html    = '';
		$trigger_label = '';
		if ( $enabled && count( $languages ) > 1 ) {
			$current_lang  = $languages[ $current ] ?? reset( $languages );
			$trigger_label = $this->build_label( $current_lang, $show_flag, $show_name, $show_native );
			$show_default = ! isset( $g->show_switcher_for_default ) || (bool) $g->show_switcher_for_default;
			foreach ( $languages as $row ) {
				if ( ! $show_default && Context::default_code() === $row['code'] ) {
					continue;
				}
				$is_current  = ( $row['code'] === $current );
				$url         = $rewriter->switcher_url_for_language( $row['code'] );
				$label       = $this->build_label( $row, $show_flag, $show_name, $show_native );
				$items_html .= sprintf(
					'<li class="%s"><a href="%s" hreflang="%s" lang="%s"%s>%s</a></li>',
					$is_current ? 'gemml-float__item is-current' : 'gemml-float__item',
					esc_url( $url ),
					esc_attr( $row['code'] ),
					esc_attr( str_replace( '_', '-', $row['locale'] ) ),
					$is_current ? ' aria-current="true"' : '',
					$label
				);
			}
		}

		// Admin-only "Add new language" link — always shown to admins.
		$admin_item_html = '';
		if ( $is_admin_cap ) {
			$add_url = admin_url( 'admin.php?page=gem-multilingual' ) . '#/languages';
			if ( '' !== $items_html ) {
				$admin_item_html .= '<li class="gemml-float__divider" role="separator"></li>';
			}
			$admin_item_html .= sprintf(
				'<li class="gemml-float__item gemml-float__item--admin"><a href="%s" target="_blank" rel="noopener noreferrer">%s</a></li>',
				esc_url( $add_url ),
				'<span class="gemml-float__flag" aria-hidden="true">+</span> ' . esc_html__( 'Add new language', 'gem-multilingual' )
			);
		}

		if ( '' === $items_html && '' === $admin_item_html ) {
			return;
		}

		// Globe icon fallback for admin-only view (switcher disabled).
		if ( '' === $trigger_label ) {
			$trigger_label = '<span class="gemml-float__name" aria-hidden="true">🌐</span>';
		}

		$pos_class = 'gemml-float gemml-float--' . esc_attr( $position );

		?>
		<div id="gemml-float" class="<?php echo esc_attr( $pos_class ); ?>" dir="auto">
			<button
				class="gemml-float__trigger"
				aria-haspopup="listbox"
				aria-expanded="false"
				aria-label="<?php esc_attr_e( 'Switch language', 'gem-multilingual' ); ?>"
			><?php echo $trigger_label; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
			<ul class="gemml-float__menu" role="listbox" aria-label="<?php esc_attr_e( 'Languages', 'gem-multilingual' ); ?>">
				<?php echo $items_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				<?php echo $admin_item_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
			</ul>
		</div>
		<?php
	}

	private function build_label( $row, $show_flag, $show_name, $show_native ) {
		$parts = [];
		if ( $show_flag && ! empty( $row['flag'] ) ) {
			$emoji = esc_html( self::flag_emoji( $row['flag'] ) );
			$parts[]  = '<span class="gemml-float__flag" aria-hidden="true">' . $emoji . '</span>';
		}
		if ( $show_name ) {
			$parts[] = '<span class="gemml-float__name">' . esc_html( $row['name'] ) . '</span>';
		} elseif ( $show_native ) {
			$parts[] = '<span class="gemml-float__name">' . esc_html( $row['native_name'] ) . '</span>';
		}
		if ( ! $show_name && ! $show_native ) {
			$parts[] = '<span class="gemml-float__name">' . esc_html( strtoupper( $row['code'] ) ) . '</span>';
		}
		return implode( ' ', $parts );
	}

	private static function flag_emoji( $code ) {
		$code = strtolower( $code );
		if ( false !== strpos( $code, '-' ) ) {
			$region = strtoupper( substr( strrchr( $code, '-' ), 1 ) );
		} else {
			$map    = [
				'en' => 'GB', 'es' => 'ES', 'fr' => 'FR', 'de' => 'DE', 'it' => 'IT',
				'pt' => 'PT', 'ru' => 'RU', 'ja' => 'JP', 'zh' => 'CN', 'ar' => 'SA',
				'he' => 'IL', 'hi' => 'IN', 'bn' => 'BD', 'ko' => 'KR', 'tr' => 'TR',
				'nl' => 'NL', 'pl' => 'PL',
			];
			$region = $map[ $code ] ?? strtoupper( $code );
		}
		if ( strlen( $region ) !== 2 ) {
			return strtoupper( $code );
		}
		// Regional-indicator symbols, built from HTML entities.
		return html_entity_decode(
			'&#' . ( 0x1F1E6 + ord( $region[0] ) - ord( 'A' ) ) . ';&#' . ( 0x1F1E6 + ord( $region[1] ) - ord( 'A' ) ) . ';',
			ENT_NOQUOTES,
			'UTF-8'
		);
	}
}
