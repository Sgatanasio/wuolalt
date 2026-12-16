<script lang="ts">
	import { resolve } from '$app/paths';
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
	<h1>wuolalt</h1>
	<p>
		Apuntes y material de clase hechos por estudiantes, abiertos y sin anuncios. Cualquiera puede
		buscarlos, verlos y descargarlos.
	</p>

	<h2>Universidades</h2>
	{#if data.universities.length === 0}
		<p>Todavía no hay ninguna universidad.</p>
	{:else}
		<ul>
			{#each data.universities as university (university.id)}
				<li>
					<a href={resolve('/universidades/[id]', { id: university.id })}>{university.name}</a>
				</li>
			{/each}
		</ul>
	{/if}
</main>
