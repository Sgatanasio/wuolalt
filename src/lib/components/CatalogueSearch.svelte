<!-- Finds a Degree or a Subject by name. Without JavaScript it is a form that opens /buscar. -->
<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { CatalogueSuggestion } from '../catalogue-suggestion.ts';
	import Icon from './Icon.svelte';

	let { large = false, value = '' }: { large?: boolean; value?: string } = $props();

	const WAIT_MS = 150;

	let box: HTMLElement;
	let suggestions = $state<CatalogueSuggestion[]>([]);
	let answered = $state('');
	let open = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let request: AbortController | undefined;

	function forget() {
		clearTimeout(timer);
		request?.abort();
	}

	function close() {
		forget();
		open = false;
	}

	function suggest(text: string) {
		forget();
		if (!text.trim()) {
			open = false;
			return;
		}
		timer = setTimeout(() => void ask(text), WAIT_MS);
	}

	async function ask(text: string) {
		const { signal } = (request = new AbortController());
		try {
			const response = await fetch(
				`${resolve('/buscar/sugerencias')}?${new URLSearchParams({ q: text }).toString()}`,
				{ signal }
			);
			if (!response.ok) return;
			suggestions = (await response.json()) as CatalogueSuggestion[];
			answered = text.trim();
			open = true;
		} catch {
			// A newer text replaced this one, or the network failed: the form still works.
		}
	}

	afterNavigate(close);
	$effect(() => forget);
</script>

<svelte:window
	onclick={(event: MouseEvent) => {
		if (!box.contains(event.target as Node)) close();
	}}
/>

<div
	class="search"
	class:large
	role="search"
	bind:this={box}
	onfocusout={(event) => {
		if (event.relatedTarget && !box.contains(event.relatedTarget as Node)) close();
	}}
>
	<form action={resolve('/buscar')}>
		<Icon name="explore" size={18} />
		<input
			name="q"
			type="search"
			aria-label="Buscar en el catálogo"
			placeholder="Grado o asignatura"
			autocomplete="off"
			maxlength="200"
			{value}
			oninput={(event) => suggest(event.currentTarget.value)}
			onkeydown={(event) => {
				if (event.key === 'Escape') close();
			}}
		/>
	</form>
	{#if open}
		<div class="found">
			{#each suggestions as match (match.kind + match.id)}
				<a
					class={match.color}
					href={match.kind === 'degree'
						? resolve('/grados/[id]', { id: match.id })
						: resolve('/asignaturas/[id]', { id: match.id })}
				>
					<b>{match.name}</b>
					{#if match.kind === 'subject'}<small>{match.degree}</small>{/if}
				</a>
			{:else}
				<p>Ningún grado ni asignatura coincide con «{answered}»</p>
			{/each}
		</div>
	{/if}
</div>

<style>
	.search {
		position: relative;
	}

	form {
		display: block;
	}

	form :global(svg) {
		position: absolute;
		top: 50%;
		left: 0.75rem;
		translate: 0 -50%;
		color: var(--text-muted);
		pointer-events: none;
	}

	input {
		min-height: 2.5rem;
		padding-left: 2.5rem;
	}

	input::placeholder {
		color: var(--text-muted);
	}

	.large input {
		min-height: 3.5rem;
		border-radius: 10px;
		padding-left: 3rem;
		font-size: 1.0625rem;
	}

	.large form :global(svg) {
		left: 1rem;
	}

	.found {
		position: absolute;
		z-index: 20;
		top: calc(100% + 0.5rem);
		right: 0;
		left: 0;
		border: 1px solid var(--line);
		border-radius: 12px;
		background: var(--card);
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.1);
		padding: 0.5rem;
	}

	.found a {
		position: relative;
		display: grid;
		border-radius: 4px;
		padding: 0.5rem 0.5rem 0.5rem 1.75rem;
		color: var(--text);
		line-height: 1.25rem;
		text-decoration: none;
	}

	.found a::before {
		content: '';
		position: absolute;
		inset: 0.5rem auto 0.5rem 0.5rem;
		width: 0.5rem;
		border-radius: 2px;
		background: var(--cover);
	}

	.found a:hover,
	.found a:focus-visible {
		background: var(--tint);
	}

	.found b {
		font-weight: 500;
	}

	.found small {
		color: var(--text-muted);
		font-size: 0.8125rem;
	}

	.found p {
		padding: 0.5rem;
		color: var(--text-soft);
	}
</style>
