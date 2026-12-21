<script lang="ts">
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.degree.name} · wuolalt</title>
</svelte:head>

<nav class="trail" aria-label="Ruta">
	<a href={resolve('/')}>Inicio</a> ›
	<a href={resolve('/universidades/[id]', { id: data.university.id })}>{data.university.name}</a>
</nav>

<main>
	<div class="heading">
		<h1>{data.degree.name}</h1>
		<p class="lead">Código {data.degree.code}</p>
	</div>

	{#if data.years.length === 0}
		<p class="empty">Este grado todavía no tiene asignaturas.</p>
	{/if}
	{#each data.years as year (year.yearOfStudy)}
		<section class="group">
			<h2>{year.yearOfStudy === null ? 'Sin curso asignado' : `${year.yearOfStudy}.º curso`}</h2>
			<ul class="rows">
				{#each year.subjects as subject (subject.id)}
					<li>
						<a href={resolve('/asignaturas/[id]', { id: subject.id })}>
							{subject.name}
							<Icon name="next" size={18} />
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</main>
