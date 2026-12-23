<?php
namespace GemMultilingual\Admin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use GemMultilingual\Language\Context;
use GemMultilingual\Language\LanguageRegistry;

/**
 * Renders and saves a "GemMultilingual language" picker in the WP user-profile
 * screen. Stored in user meta key `gemml_preferred_language`.
 *
 * When set, the user sees the WP admin UI in their preferred language —
 * any plugin/theme string that flows through gettext gets swapped, and
 * GemMultilingual's own React admin reads the same value to localize itself.
 */
class ProfileField {

	const META_KEY = 'gemml_preferred_language';

	public static function init() {
		$self = new self();
		add_action( 'show_user_profile', [ $self, 'render' ] );
		add_action( 'edit_user_profile', [ $self, 'render' ] );
		add_action( 'personal_options_update', [ $self, 'save' ] );
		add_action( 'edit_user_profile_update', [ $self, 'save' ] );
	}

	public function render( $user ) {
		$registry  = new LanguageRegistry();
		$languages = $registry->all( true );
		if ( count( $languages ) <= 1 ) {
			return;
		}
		$current = (string) get_user_meta( $user->ID, self::META_KEY, true );
		$default = Context::default_code();
		?>
		<h2><?php esc_html_e( 'GemMultilingual', 'gem-multilingual' ); ?></h2>
		<table class="form-table" role="presentation">
			<tr>
				<th><label for="gemml_preferred_language"><?php esc_html_e( 'Admin language', 'gem-multilingual' ); ?></label></th>
				<td>
					<select name="gemml_preferred_language" id="gemml_preferred_language">
						<option value=""><?php esc_html_e( 'Site default', 'gem-multilingual' ); ?> (<?php echo esc_html( $default ); ?>)</option>
						<?php foreach ( $languages as $lang ) : ?>
							<?php if ( $lang['code'] === $default ) { continue; } ?>
							<option value="<?php echo esc_attr( $lang['code'] ); ?>" <?php selected( $current, $lang['code'] ); ?>>
								<?php echo esc_html( $lang['name'] ); ?> (<?php echo esc_html( $lang['code'] ); ?>)
							</option>
						<?php endforeach; ?>
					</select>
					<p class="description"><?php esc_html_e( 'Translates the WordPress admin UI for this user using GemMultilingual string translations.', 'gem-multilingual' ); ?></p>
				</td>
			</tr>
		</table>
		<?php
	}

	public function save( $user_id ) {
		if ( ! current_user_can( 'edit_user', $user_id ) ) {
			return;
		}
		$nonce = isset( $_POST['_wpnonce'] ) ? sanitize_text_field( wp_unslash( $_POST['_wpnonce'] ) ) : '';
		if ( ! wp_verify_nonce( $nonce, 'update-user_' . (int) $user_id ) ) {
			return;
		}
		$value = isset( $_POST['gemml_preferred_language'] ) ? sanitize_key( wp_unslash( $_POST['gemml_preferred_language'] ) ) : '';
		if ( '' === $value ) {
			delete_user_meta( $user_id, self::META_KEY );
			return;
		}
		if ( Context::is_active( $value ) ) {
			update_user_meta( $user_id, self::META_KEY, $value );
		}
	}
}
