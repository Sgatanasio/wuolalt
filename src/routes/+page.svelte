<script lang="ts">
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>wuolalt</title>
	<meta
		name="description"
		content="Apuntes y material de clase hechos por estudiantes, abiertos y sin anuncios."
	/>
</svelte:head>

<main>
	<div class="heading">
		<h1>wuolalt</h1>
		<p class="lead">
			Apuntes y material de clase hechos por estudiantes, abiertos y sin anuncios. Cualquiera puede
			buscarlos, verlos y descargarlos.
		</p>
	</div>

	<section class="group">
		<h2>Universidades</h2>
		{#if data.universities.length === 0}
			<p class="empty">Todavía no hay ninguna universidad.</p>
		{:else}
			<ul class="rows">
				{#each data.universities as university (university.id)}
					<li>
						<a href={resolve('/universidades/[id]', { id: university.id })}>
							{university.name}
							<Icon name="next" size={18} />
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</main>
