<script lang="ts">
	import { resolve } from '$app/paths';
	import DegreeName from '#lib/components/DegreeName.svelte';
	import { count } from '#lib/count.ts';
	import { groupByField } from '#lib/degree-fields.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.university.name} · Heylenn</title>
</svelte:head>

<nav class="trail" aria-label="Ruta"><a href={resolve('/')}>Inicio</a></nav>

<main>
	<h1>{data.university.name}</h1>

	{#each groupByField(data.degrees) as field (field.name)}
		<section>
			<div class="head">
				<h2>{field.name}</h2>
				<p class="number">{count(field.degrees.length, 'grado', 'grados')}</p>
			</div>
			<ul>
				{#each field.degrees as degree (degree.id)}
					<li>
						<a class="cover wire {field.color}" href={resolve('/grados/[id]', { id: degree.id })}>
							<b><DegreeName name={degree.name} /></b>
							<small class="number">{count(degree.subjects, 'asignatura', 'asignaturas')}</small>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{:else}
		<p class="empty">Esta universidad todavía no tiene grados.</p>
	{/each}
</main>

<style>
	main {
		gap: 2.5rem;
	}

	section {
		display: grid;
		gap: 1rem;
	}

	.head {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
	}

	.head p {
		color: var(--text-muted);
		font-size: 0.875rem;
	}

	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
		gap: 1.5rem;
		list-style: none;
		padding: 0 0 0 6px;
	}

	.cover {
		height: 100%;
		min-height: 9.75rem;
		gap: 1rem;
		padding: 1rem 1rem 0.75rem 2.25rem;
		text-decoration: none;
		transition: transform 180ms var(--ease);
	}

	.cover:hover {
		color: var(--ink);
		transform: translateY(-4px);
	}

	b {
		font: 500 1.125rem/1.375rem var(--heading-font);
		text-wrap: balance;
	}

	small {
		font-size: 0.8125rem;
	}

	@media (max-width: 40rem) {
		ul {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 1rem 1.25rem;
		}

		.cover {
			padding: 0.75rem 0.75rem 0.75rem 1.75rem;
		}

		b {
			font-size: 1rem;
			line-height: 1.25rem;
			/* Only the words that don't fit, such as "Agroalimentaria". */
			hyphens: auto;
			hyphenate-limit-chars: 13;
			text-wrap: wrap;
		}
	}
</style>
