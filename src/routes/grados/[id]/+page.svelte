<script lang="ts">
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import { count } from '#lib/count.ts';
	import { fieldOf } from '#lib/degree-fields.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const color = $derived(fieldOf(data.degree.id).color);
	const total = $derived(data.years.reduce((sum, year) => sum + year.subjects.length, 0));
	const yearName = (year: number | null) =>
		year === null ? 'Sin curso asignado' : `${year}.º curso`;
	const anchor = (year: number | null) => (year === null ? 'sin-curso' : `curso-${year}`);
</script>

<svelte:head>
	<title>{data.degree.name} · Heylenn</title>
</svelte:head>

<nav class="trail" aria-label="Ruta">
	<a href={resolve('/')}>Inicio</a> ›
	<a href={resolve('/universidades/[id]', { id: data.university.id })}>{data.university.name}</a>
</nav>

<main>
	<div class="cover wide wire {color}">
		<h1>{data.degree.name}</h1>
		<div>
			<p class="number">
				Código {data.degree.code} · {count(total, 'asignatura', 'asignaturas')}
			</p>
			{#if data.years.length > 1}
				<nav aria-label="Cursos">
					{#each data.years as year (year.yearOfStudy)}
						<a href="#{anchor(year.yearOfStudy)}">{yearName(year.yearOfStudy)}</a>
					{/each}
				</nav>
			{/if}
		</div>
	</div>

	{#each data.years as year (year.yearOfStudy)}
		<section class={color} id={anchor(year.yearOfStudy)}>
			<div class="year">
				<h2>{yearName(year.yearOfStudy)}</h2>
				<p class="number">{count(year.subjects.length, 'asignatura', 'asignaturas')}</p>
			</div>
			<ul>
				{#each year.subjects as subject (subject.id)}
					<li>
						<a href={resolve('/asignaturas/[id]', { id: subject.id })}>
							{subject.name}
							<Icon name="next" />
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{:else}
		<p class="empty">Este grado todavía no tiene asignaturas.</p>
	{/each}
</main>

<style>
	main {
		gap: 3.5rem;
	}

	.cover.wide {
		min-height: 16rem;
		gap: 2rem;
	}

	h1 {
		max-width: 20ch;
		font-size: 3.25rem;
		line-height: 1.04;
		letter-spacing: -0.025em;
	}

	nav[aria-label='Cursos'] {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 1rem;
	}

	nav[aria-label='Cursos'] a {
		border: 1px solid currentColor;
		border-radius: 6px;
		padding: 0.25rem 0.75rem;
		font-size: 0.875rem;
		font-weight: 500;
		text-decoration: none;
		transition:
			background-color 150ms var(--ease),
			color 150ms var(--ease);
	}

	nav[aria-label='Cursos'] a:hover {
		background: var(--ink);
		color: var(--cover);
	}

	section {
		display: grid;
		grid-template-columns: 13rem minmax(0, 1fr);
		gap: 1rem 2rem;
		scroll-margin-top: 1.5rem;
	}

	.year {
		position: sticky;
		top: 1.5rem;
		align-self: start;
	}

	.year p {
		color: var(--text-muted);
		font-size: 0.875rem;
	}

	h2 {
		font-size: 1.75rem;
	}

	ul {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0 2rem;
		border-top: 1px solid var(--line);
		list-style: none;
		padding: 0;
	}

	li a {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		height: 100%;
		min-height: 3rem;
		border-bottom: 1px solid var(--line);
		padding: 0.75rem;
		color: var(--text);
		font-weight: 500;
		line-height: 1.25rem;
		text-decoration: none;
		transition: background-color 150ms var(--ease);
	}

	li a:hover {
		background: var(--tint);
		color: var(--text);
	}

	li a :global(svg) {
		color: var(--text-muted);
	}

	@media (max-width: 56rem) {
		section {
			grid-template-columns: minmax(0, 1fr);
		}

		.year {
			position: static;
			display: flex;
			align-items: baseline;
			gap: 0.5rem;
		}
	}

	@media (max-width: 40rem) {
		main {
			gap: 2.5rem;
		}

		h1 {
			font-size: 2.125rem;
		}

		ul {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
