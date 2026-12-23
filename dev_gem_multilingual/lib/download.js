/** Save base64-encoded files (from a REST response) through the browser. */
export function downloadFiles(files) {
	(files || []).forEach(({ name, content }) => {
		const bytes = Uint8Array.from(window.atob(content), (c) => c.charCodeAt(0));
		const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = name;
		document.body.appendChild(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	});
}
