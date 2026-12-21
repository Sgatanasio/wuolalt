<script lang="ts">
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.university.name} · wuolalt</title>
</svelte:head>

<nav class="trail" aria-label="Ruta"><a href={resolve('/')}>Inicio</a></nav>

<main>
	<h1>{data.university.name}</h1>

	<section class="group">
		<h2>Grados</h2>
		{#if data.degrees.length === 0}
			<p class="empty">Esta universidad todavía no tiene grados.</p>
		{:else}
			<ul class="rows">
				{#each data.degrees as degree (degree.id)}
					<li>
						<a href={resolve('/grados/[id]', { id: degree.id })}>
							{degree.name}
							<Icon name="next" size={18} />
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</main>
