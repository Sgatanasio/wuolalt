<script lang="ts">
	import { resolve } from '$app/paths';
	import CatalogueSearch from '#lib/components/CatalogueSearch.svelte';
	import DegreeName from '#lib/components/DegreeName.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { count } from '#lib/count.ts';
	import { groupByField } from '#lib/degree-fields.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** As tall as the name needs, within the shelf. */
	const height = (name: string) =>
		Math.min(336, Math.max(184, 88 + name.replace(/^Grado en /, '').length * 6));
	const subjects = (degrees: { subjects: number }[]) =>
		degrees.reduce((total, degree) => total + degree.subjects, 0);
</script>

<svelte:head>
	<title>Heylenn</title>
	<meta
		name="description"
		content="Apuntes y material de clase hechos por estudiantes, abiertos y sin anuncios."
	/>
</svelte:head>

<main>
	<div class="hero">
		<h1>Los apuntes de la UCO, abiertos a cualquiera</h1>
		<div class="start">
			<p>
				Apuntes y material de clase hechos por estudiantes, sin anuncios. Puedes buscarlos, verlos y
				descargarlos sin cuenta.
			</p>
			<CatalogueSearch large />
		</div>
	</div>

	{#each data.universities as { university, degrees } (university.id)}
		<section>
			<div class="head">
				<h2>
					<a href={resolve('/universidades/[id]', { id: university.id })}>{university.name}</a>
				</h2>
				<p class="number">
					{count(degrees.length, 'grado', 'grados')} · {count(
						subjects(degrees),
						'asignatura',
						'asignaturas'
					)}
				</p>
				<a class="all" href={resolve('/universidades/[id]', { id: university.id })}>
					Ver los grados <Icon name="next" />
				</a>
			</div>
			<!-- One spine per Degree, as thick as the number of its Subjects. -->
			{#if degrees.length}
				<div class="scroll">
					<div class="shelf">
						{#each groupByField(degrees) as field (field.name)}
							<div
								class="field"
								style:flex-grow={field.degrees.length * 20 + subjects(field.degrees) / 7}
							>
								<ul>
									{#each field.degrees as degree (degree.id)}
										<li style:flex-grow={Math.max(degree.subjects, 1)}>
											<a
												class="spine {field.color}"
												href={resolve('/grados/[id]', { id: degree.id })}
												title={degree.name}
												style:height="{height(degree.name)}px"
											>
												<span><DegreeName name={degree.name} /></span>
											</a>
										</li>
									{/each}
								</ul>
								<p>{field.name}</p>
							</div>
						{/each}
					</div>
				</div>
			{/if}
		</section>
	{:else}
		<p class="empty">Todavía no hay ninguna universidad.</p>
	{/each}
</main>

<style>
	main {
		gap: 3.5rem;
		padding-block: 4.5rem 4rem;
	}

	.hero {
		display: grid;
		grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
		gap: 2rem 4rem;
		align-items: end;
	}

	h1 {
		font-size: 4rem;
		line-height: 1.02;
		letter-spacing: -0.03em;
	}

	.start {
		display: grid;
		gap: 1.25rem;
	}

	.start p {
		color: var(--text-soft);
		font-size: 1.125rem;
		line-height: 1.75rem;
		text-wrap: pretty;
	}

	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 1rem;
		border-top: 1px solid var(--line);
		padding-top: 1.5rem;
	}

	h2 a,
	.all {
		text-decoration: none;
	}

	.head p {
		color: var(--text-muted);
		font-size: 0.875rem;
	}

	.all {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-left: auto;
		color: var(--accent);
		font-weight: 500;
	}

	h2 a:hover,
	.all:hover {
		text-decoration: underline;
	}

	/* Narrow screens scroll the shelf sideways. */
	.scroll {
		overflow-x: auto;
		padding-top: 1rem;
		scrollbar-width: thin;
	}

	.shelf {
		display: flex;
		gap: 1rem;
	}

	.field {
		flex: 0 0 auto;
	}

	.field p {
		padding-top: 0.75rem;
		color: var(--text-soft);
		font-size: 0.875rem;
		line-height: 1.25rem;
	}

	ul {
		display: flex;
		align-items: flex-end;
		gap: 2px;
		height: 22rem;
		border-bottom: 4px solid var(--text);
		list-style: none;
		padding: 0;
	}

	li {
		flex: 1 0 1.75rem;
	}

	.spine {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		overflow: hidden;
		border-radius: 4px 4px 0 0;
		background: var(--cover);
		color: var(--ink);
		padding-block: 0.75rem;
		text-decoration: none;
		box-shadow:
			inset 1px 0 0 rgb(255 255 255 / 0.22),
			inset -1px 0 0 rgb(0 0 0 / 0.14);
		transition: transform 180ms var(--ease);
	}

	.spine:hover,
	.spine:focus-visible {
		transform: translateY(-8px);
	}

	.spine:hover {
		color: var(--ink);
	}

	.spine:focus-visible {
		outline-color: currentColor;
		outline-offset: -4px;
	}

	/* Read upwards, as on Spanish spines. */
	.spine span {
		rotate: 180deg;
		font-size: 0.8125rem;
		font-weight: 500;
		line-height: 1rem;
		white-space: nowrap;
		writing-mode: vertical-rl;
	}

	.spine::after {
		content: '';
		flex: none;
		width: 100%;
		height: 12px;
		border-block: 1px solid currentColor;
		opacity: 0.5;
	}

	@media (min-width: 72rem) {
		.field {
			flex: 1 1 0;
			min-width: 0;
		}

		li {
			flex: 1 1 1.25rem;
			min-width: 0;
		}
	}

	@media (max-width: 56rem) {
		main {
			gap: 2.5rem;
			padding-top: 3rem;
		}

		.hero {
			grid-template-columns: minmax(0, 1fr);
			gap: 1.25rem;
		}

		h1 {
			font-size: 2.625rem;
			line-height: 1.05;
		}
	}

	@media (max-width: 40rem) {
		.all {
			width: 100%;
		}

		.scroll {
			margin-inline: -1.25rem;
			padding-inline: 1.25rem;
		}
	}
</style>
