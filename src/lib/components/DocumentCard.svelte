<!-- A Document as a bound copy, with the binding in the color of its Degree's field. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';

	interface Props {
		title: string;
		documentType: string;
		academicYear: string;
		/** The class of the field's color (degree-fields.ts). */
		color: string;
		/** The Document it links to; none for the one being published. */
		id?: string;
		children: Snippet;
	}
	let { title, documentType, academicYear, color, id, children }: Props = $props();
</script>

<div class="copy wire {color}" class:linked={id}>
	<p class="kind number"><span>{documentType}</span><span>{academicYear}</span></p>
	{#if id}
		<h3><a href={resolve('/documentos/[id]', { id })}>{title}</a></h3>
	{:else}
		<p class="title">{title}</p>
	{/if}
	<div class="foot">{@render children()}</div>
</div>

<style>
	.copy {
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 13.5rem;
		border: 1px solid var(--line);
		border-left: 0;
		border-radius: 4px 12px 12px 4px;
		background: linear-gradient(90deg, var(--cover) 32px, var(--card) 32px) border-box;
		padding: 1.25rem 1.25rem 1rem 3.25rem;
		transition: transform 180ms var(--ease);
	}

	.linked:hover {
		transform: translateY(-4px);
	}

	.kind {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 0.75rem;
		min-height: 1.25rem;
		color: var(--text-soft);
		font-size: 0.875rem;
		line-height: 1.25rem;
	}

	h3,
	.title {
		margin-block: 0.75rem 1.5rem;
		font: 500 1.25rem/1.3 var(--heading-font);
		overflow-wrap: anywhere;
		text-wrap: balance;
	}

	h3 a {
		text-decoration: none;
	}

	h3 a:hover {
		color: inherit;
	}

	/* The whole card opens the Document. */
	h3 a::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
	}

	.foot {
		margin-top: auto;
		border-top: 1px solid var(--line);
		padding-top: 0.75rem;
		color: var(--text-soft);
		font-size: 0.875rem;
		line-height: 1.25rem;
	}

	/* Links of its own stay above the card's. */
	.foot :global(a) {
		position: relative;
		z-index: 1;
	}
</style>
