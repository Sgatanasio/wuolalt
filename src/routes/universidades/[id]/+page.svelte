<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.university.name} · wuolalt</title>
</svelte:head>

<nav aria-label="Ruta"><a href={resolve('/')}>Inicio</a></nav>

<main>
	<h1>{data.university.name}</h1>

	<h2>Grados</h2>
	{#if data.degrees.length === 0}
		<p>Esta universidad todavía no tiene grados.</p>
	{:else}
		<ul>
			{#each data.degrees as degree (degree.id)}
				<li><a href={resolve('/grados/[id]', { id: degree.id })}>{degree.name}</a></li>
			{/each}
		</ul>
	{/if}
</main>
