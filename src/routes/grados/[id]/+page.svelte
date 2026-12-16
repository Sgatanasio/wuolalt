<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.degree.name} · wuolalt</title>
</svelte:head>

<nav aria-label="Ruta">
	<a href={resolve('/')}>Inicio</a> ›
	<a href={resolve('/universidades/[id]', { id: data.university.id })}>{data.university.name}</a>
</nav>

<main>
	<h1>{data.degree.name}</h1>
	<p>Código {data.degree.code}</p>

	{#if data.years.length === 0}
		<p>Este grado todavía no tiene asignaturas.</p>
	{/if}
	{#each data.years as year (year.yearOfStudy)}
		<section>
			<h2>{year.yearOfStudy === null ? 'Sin curso asignado' : `${year.yearOfStudy}.º curso`}</h2>
			<ul>
				{#each year.subjects as subject (subject.id)}
					<li><a href={resolve('/asignaturas/[id]', { id: subject.id })}>{subject.name}</a></li>
				{/each}
			</ul>
		</section>
	{/each}
</main>
