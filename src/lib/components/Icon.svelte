<script lang="ts" module>
	// Line drawings on a 24 by 24 grid.
	const PATHS = {
		book: 'M12 6.5C10 5 7 4.5 3 4.5v13c4 0 7 .5 9 2 2-1.5 5-2 9-2v-13c-4 0-7 .5-9 2Zm0 0v13',
		explore: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Zm4.7-1.8L20.5 20.5',
		publish: 'M12 16V4.5M7 9.5l5-5 5 5M4.5 15v4.5h15V15',
		documents: 'M6 3.5h8l4.5 4.5v12.5H6v-17ZM14 3.5V8h4.5M9 12.5h6.5M9 16h6.5',
		enter: 'M10 7.5l4.5 4.5-4.5 4.5M14.5 12h-11M13 4h7.5v16H13',
		view: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
		download: 'M12 4v11.5M7 10.5l5 5 5-5M4.5 19.5h15',
		next: 'M9 5.5l6.5 6.5L9 18.5'
	};
	export type IconName = keyof typeof PATHS;
</script>

<script lang="ts">
	let { name, size = 20 }: { name: IconName; size?: number } = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.8"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	<path d={PATHS[name]} />
</svg>

<style>
	svg {
		flex: none;
	}
</style>
