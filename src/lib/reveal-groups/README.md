# Group entrance animations

This module uses GSAP and SplitText (3.13 or newer). The animation engine and stylesheet use browser APIs and do not depend on Astro or site tokens.

In Astro, add `<RevealGroups enabled={true} />` to the shared layout's `<head>`. Pass the site's feature flag to `enabled`. The adapter imports the stylesheet and loads the engine only on enabled pages with a marked group.

```html
<section data-reveal-group>
	<p data-reveal-item>About us</p>
	<div data-reveal-item="lines">
		<h2>Build together<br>from anywhere</h2>
	</div>
	<p data-reveal-item>Meet the people behind the work.</p>
</section>
```

The group plays once on entering the viewport. Marked items run in document order. Use `data-reveal-item="lines"` on the wrapper around a single heading to reveal its rendered lines. Use `data-reveal-excluded` on an ancestor to exclude a section.

Set `data-reveal-wait` while a group is being positioned asynchronously. Its entrance can start after the attribute is removed and the group is in the viewport.

Use `data-reveal-prime` to keep a group visually hidden while it waits to enter. A focused group stays visible.

Use `data-reveal-group="logos"` for a 20 px rise and 450 ms fade, staggered by 80 ms. Use `data-reveal-group="marquee"` to animate only the visible items in their actual left-to-right order, including repeated logos. Pause horizontal movement while the group has `data-reveal-pending` and resume after the entrance finishes.

Use `data-reveal-group="carousel"` on a horizontally clipped carousel viewport for the same visible-item stagger. If the track moves during the entrance, the stagger finishes immediately so all photos are visible during scrolling.

In other stacks, load `reveal-groups.scss` and call `initRevealGroups()` from `index.ts` after the markup is mounted. Call its returned cleanup function, when present, before replacing that markup. To disable entrances, skip initialization. The Astro adapter contains the optional startup script that prevents an already visible group from flashing before the engine loads.
