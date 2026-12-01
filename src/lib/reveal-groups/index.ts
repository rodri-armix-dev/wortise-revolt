import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

const groupSelector = '[data-reveal-group]';
const itemSelector = '[data-reveal-item]';
const duration = 0.8;
const stagger = 0.15;
const ease = 'back.out(0.9)';

function getRenderedLines(heading: HTMLElement) {
	const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
	const character = document.createRange();
	const lines: Range[] = [];
	let previousTop: number | undefined;

	while (walker.nextNode()) {
		const node = walker.currentNode as Text;
		let offset = 0;
		for (const value of node.data) {
			const end = offset + value.length;
			character.setStart(node, offset);
			character.setEnd(node, end);
			const { top, width } = character.getBoundingClientRect();
			if (width > 0) {
				if (top !== previousTop) lines.push(character.cloneRange());
				else lines.at(-1)?.setEnd(node, end);
				previousTop = top;
			}
			offset = end;
		}
	}

	return lines.map((line) => {
		const fragment = line.cloneContents();
		// A range inside an inline span does not clone the span itself.
		const ancestor = line.commonAncestorContainer;
		let parent = ancestor instanceof Element ? ancestor : ancestor.parentElement;
		for (; parent && parent !== heading; parent = parent.parentElement) {
			const wrapper = parent.cloneNode(false);
			wrapper.appendChild(fragment);
			fragment.append(wrapper);
		}
		return fragment;
	});
}

function getHorizontalOrder(group: HTMLElement, items: HTMLElement[]) {
	const bounds = group.getBoundingClientRect();
	const leftEdge = Math.max(0, bounds.left);
	const rightEdge = Math.min(document.documentElement.clientWidth, bounds.right);
	const visible = items.map((item) => ({ item, bounds: item.getBoundingClientRect() }))
		.filter(({ bounds }) => bounds.right > leftEdge && bounds.left < rightEdge)
		.sort((a, b) => a.bounds.left - b.bounds.left);
	return new Map(visible.map(({ item }, index) => [item, index]));
}

function playGroup(group: HTMLElement, onFinish: () => void) {
	const items = [...group.querySelectorAll<HTMLElement>(itemSelector)]
		.filter((item) => item.closest(groupSelector) === group);
	const carousel = group.dataset.revealGroup === 'carousel';
	const horizontal = group.dataset.revealGroup === 'marquee' || carousel;
	const shortFade = horizontal || group.dataset.revealGroup === 'logos';
	const horizontalOrder = horizontal ? getHorizontalOrder(group, items) : undefined;
	const firstCard = carousel ? items[0] : undefined;
	const getCardOffset = (card: HTMLElement) => card.getBoundingClientRect().left - group.getBoundingClientRect().left;
	const initialCardOffset = firstCard ? getCardOffset(firstCard) : 0;
	const lineItem = items.find((item) => item.dataset.revealItem === 'lines');
	const heading = lineItem?.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6');
	let timeline: gsap.core.Timeline;
	let split: SplitText | undefined;
	let overlay: HTMLElement | undefined;
	let finished = false;

	function finish() {
		if (finished) return;
		finished = true;
		group.removeEventListener('focusin', finish);
		if (split) split.revert();
		else timeline.revert();
		overlay?.remove();
		lineItem?.removeAttribute('data-reveal-heading-active');
		onFinish();
	}

	function createTimeline(lines: Element[] = []) {
		timeline = gsap.timeline({
			defaults: { duration, ease },
			onComplete: () => queueMicrotask(finish),
		});
		if (firstCard) {
			timeline.eventCallback('onUpdate', () => {
				if (Math.abs(getCardOffset(firstCard) - initialCardOffset) < 2) return;
				timeline.eventCallback('onUpdate', null);
				queueMicrotask(finish);
			});
		}
		let start = 0;
		for (const [index, item] of items.entries()) {
			if (item === lineItem && lines.length) {
				timeline.fromTo(lines, { yPercent: 100 }, { yPercent: 0, stagger }, start);
				start += lines.length * stagger;
			} else if (shortFade) {
				const order = horizontalOrder ? horizontalOrder.get(item) : Number(item.dataset.revealItem || index);
				if (order === undefined) continue;
				timeline.from(item, { y: 20, opacity: 0, duration: 0.45, ease: 'power1.out' }, order * 0.08);
			} else {
				timeline.fromTo(item, { y: 32, opacity: 0 }, { y: 0, opacity: 1 }, start);
				start += stagger;
			}
		}
		return timeline;
	}

	if (horizontalOrder?.size === 0) {
		createTimeline();
		queueMicrotask(finish);
	} else if (heading && lineItem) {
		const copy = document.createElement('span');
		for (const { name, value } of heading.attributes) {
			if (name !== 'id') copy.setAttribute(name, value);
		}
		copy.classList.add('reveal-heading-copy');
		copy.setAttribute('aria-hidden', 'true');
		overlay = copy;
		lineItem.setAttribute('data-reveal-heading-active', '');
		heading.after(copy);

		const prepareCopy = () => {
			copy.replaceChildren();
			getRenderedLines(heading).forEach((line, index) => {
				if (index) copy.append(document.createElement('br'));
				copy.append(line);
			});
		};

		prepareCopy();
		split = SplitText.create(copy, {
			type: 'lines',
			tag: 'span',
			linesClass: 'reveal-line',
			mask: 'lines',
			aria: 'none',
			deepSlice: false,
			reduceWhiteSpace: false,
			autoSplit: true,
			onRevert: () => {
				if (!finished) prepareCopy();
			},
			onSplit: ({ lines }) => createTimeline(lines),
		});
	} else {
		createTimeline();
	}
	group.addEventListener('focusin', finish);
	return finish;
}

export function initRevealGroups() {
	if (!('IntersectionObserver' in window)) return;

	gsap.registerPlugin(SplitText);
	const completed = new WeakSet<HTMLElement>();
	const media = gsap.matchMedia();

	media.add('(prefers-reduced-motion: no-preference)', () => {
		const running = new Map<HTMLElement, () => void>();
		const pending = new Set<HTMLElement>();
		const observer = new IntersectionObserver((entries) => {
			for (const { target, intersectionRatio } of entries) {
				const group = target as HTMLElement;
				if (intersectionRatio <= 0 || group.hasAttribute('data-reveal-wait')) continue;
				observer.unobserve(group);
				completed.add(group);
				const release = () => {
					group.removeAttribute('data-reveal-pending');
					pending.delete(group);
				};
				if (!group.contains(document.activeElement)) {
					running.set(group, playGroup(group, () => {
						running.delete(group);
						release();
					}));
					if (group.dataset.revealGroup !== 'marquee') release();
				} else {
					release();
				}
			}
			document.documentElement.removeAttribute('data-reveal-preparing');
		}, { threshold: [0, 0.01] });

		const readiness = new MutationObserver((entries) => {
			for (const { target } of entries) {
				const group = target as HTMLElement;
				if (completed.has(group) || group.hasAttribute('data-reveal-wait')) continue;
				observer.unobserve(group);
				observer.observe(group);
			}
		});
		for (const group of document.querySelectorAll<HTMLElement>(groupSelector)) {
			if (completed.has(group) || group.closest('[data-reveal-excluded]')) continue;
			if (group.dataset.revealGroup === 'marquee' || group.hasAttribute('data-reveal-prime')) {
				group.setAttribute('data-reveal-pending', '');
				pending.add(group);
			}
			readiness.observe(group, { attributeFilter: ['data-reveal-wait'] });
			observer.observe(group);
		}

		return () => {
			observer.disconnect();
			readiness.disconnect();
			for (const group of pending) group.removeAttribute('data-reveal-pending');
			for (const finish of running.values()) finish();
		};
	});

	return () => media.revert();
}
