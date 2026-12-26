<!-- The books beside the sign-in form, drawn with three.js. It is large, so it is only fetched
     once there is room for it on the screen, after everything else. -->
<script lang="ts">
	let box: HTMLElement;

	$effect(() => {
		let remove: (() => void) | undefined;
		let left = false;

		const observer = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) return;
			observer.disconnect();
			import('../books.ts')
				.then(async ({ showBooks }) => {
					const removeBooks = await showBooks(box);
					if (left) removeBooks();
					else remove = removeBooks;
				})
				.catch(() => {
					// Only a picture: signing in works the same without it.
				});
		});
		observer.observe(box);

		return () => {
			left = true;
			observer.disconnect();
			remove?.();
		};
	});
</script>

<div
	bind:this={box}
	role="img"
	aria-label="Una pila de libros y tres libros de pie, cada uno con el color y el nombre de un grado"
></div>

<style>
	div {
		position: relative;
		aspect-ratio: 5 / 4;
		min-width: 0;
	}

	div :global(canvas) {
		position: absolute;
		inset: 0;
		display: block;
		width: 100%;
		height: 100%;
		cursor: grab;
		/* Vertical swipes still scroll the page. */
		touch-action: pan-y;
	}

	div :global(canvas:active) {
		cursor: grabbing;
	}
</style>
