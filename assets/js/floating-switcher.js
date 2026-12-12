( function () {
	var root = document.getElementById( 'gtrans-float' );
	var btn = root && root.querySelector( '.gtrans-float__trigger' );
	var menu = root && root.querySelector( '.gtrans-float__menu' );
	if ( ! btn || ! menu ) {
		return;
	}
	function close() {
		menu.classList.remove( 'is-open' );
		btn.setAttribute( 'aria-expanded', 'false' );
	}
	btn.addEventListener( 'click', function ( e ) {
		e.stopPropagation();
		var open = menu.classList.toggle( 'is-open' );
		btn.setAttribute( 'aria-expanded', open ? 'true' : 'false' );
	} );
	document.addEventListener( 'click', close );
	document.addEventListener( 'keydown', function ( e ) {
		if ( e.key === 'Escape' ) {
			close();
		}
	} );
} )();
