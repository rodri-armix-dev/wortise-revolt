const initializedHeaders = new WeakSet<HTMLElement>();
let scrollFrame: number | undefined;

function updateScrollState() {
	scrollFrame = undefined;
	const header = document.querySelector<HTMLElement>('[data-header].header--fixed');
	if (!header) return;

	const hideForSection = Array.from(document.querySelectorAll('.hide-fixed-header')).some((section) => {
		const { top, bottom } = section.getBoundingClientRect();
		return top <= 0 && bottom > 0;
	});
	if (hideForSection && !header.hasAttribute('data-hide-for-section')) {
		for (const disclosure of header.querySelectorAll('[data-navigation-disclosure]')) {
			disclosure.dispatchEvent(new Event('wortise:navigation-close'));
		}
	}
	header.toggleAttribute('data-scrolled', window.scrollY > 0);
	header.toggleAttribute('data-hide-for-section', hideForSection);
}

function scheduleScrollUpdate() {
	scrollFrame ??= requestAnimationFrame(updateScrollState);
}

function settleRestoredHeader() {
	// Scroll restoration can run after pageshow.
	requestAnimationFrame(() => requestAnimationFrame(() => {
		if (scrollFrame !== undefined) cancelAnimationFrame(scrollFrame);
		updateScrollState();
		document.documentElement.removeAttribute('data-header-preparing');
	}));
}

function initializeHeaders() {
	scheduleScrollUpdate();
	for (const header of document.querySelectorAll<HTMLElement>('[data-header]')) {
		if (initializedHeaders.has(header)) continue;
		initializedHeaders.add(header);
		header.addEventListener('wortise:navigation-open', (event) => {
			const source = event.target;
			if (!(source instanceof HTMLElement) || source.closest('[data-header]') !== header) return;
			for (const disclosure of header.querySelectorAll<HTMLElement>('[data-navigation-disclosure]')) {
				if (disclosure !== source && disclosure.closest('[data-header]') === header) {
					disclosure.dispatchEvent(new Event('wortise:navigation-close'));
				}
			}
		});
	}
}

initializeHeaders();
document.addEventListener('astro:page-load', initializeHeaders);
if (document.readyState === 'complete') settleRestoredHeader();
window.addEventListener('pageshow', settleRestoredHeader);
window.addEventListener('pagehide', (event) => {
	if (event.persisted && document.querySelector('[data-header].header--fixed')) {
		document.documentElement.setAttribute('data-header-preparing', '');
	}
});
window.addEventListener('resize', scheduleScrollUpdate);
window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
