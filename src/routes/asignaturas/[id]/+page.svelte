<script lang="ts">
	import { resolve } from '$app/paths';
	import DocumentCard from '#lib/components/DocumentCard.svelte';
	import { fieldOf } from '#lib/degree-fields.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const color = $derived(fieldOf(data.degree.id).color);
</script>

<svelte:head>
	<title>{data.subject.name} · Heylenn</title>
</svelte:head>

<nav class="trail" aria-label="Ruta">
	<a href={resolve('/')}>Inicio</a> ›
	<a href={resolve('/universidades/[id]', { id: data.university.id })}>{data.university.name}</a> ›
	<a href={resolve('/grados/[id]', { id: data.degree.id })}>{data.degree.name}</a>
</nav>

<main>
	<div class="cover wide wire {color}">
		<h1>{data.subject.name}</h1>
		<p class="number">
			Código {data.subject.code} ·
			{data.subject.yearOfStudy === null
				? 'Sin curso asignado'
				: `${data.subject.yearOfStudy}.º curso`}
		</p>
	</div>

	<section>
		<h2>Documentos</h2>
		{#if data.documents.length === 0}
			<div class="none wire {color}">
				<p class="title">Todavía nadie ha compartido documentos de esta asignatura</p>
				<p>Si tienes apuntes, ejercicios o exámenes resueltos, puedes ser quien empiece.</p>
				<a
					class="button"
					href="{resolve('/publicar')}?asignatura={encodeURIComponent(data.subject.id)}"
				>
					Publicar un documento
				</a>
			</div>
		{:else}
			<ul class="cards">
				{#each data.documents as document (document.id)}
					<li>
						<DocumentCard {...document} {color}>
							{document.contributor ?? 'Sin contribuidor: quien lo compartió ya no tiene cuenta'}
						</DocumentCard>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</main>

<style>
	main {
		gap: 3rem;
	}

	section {
		display: grid;
		gap: 1.25rem;
	}

	.none {
		position: relative;
		display: grid;
		justify-items: start;
		gap: 0.5rem;
		max-width: 35rem;
		margin-left: 6px;
		border: 1px solid var(--line);
		border-left: 0;
		border-radius: 4px 12px 12px 4px;
		background: linear-gradient(90deg, var(--cover) 32px, var(--card) 32px) border-box;
		padding: 1.25rem 1.25rem 1.25rem 3.25rem;
		color: var(--text-soft);
	}

	.title {
		color: var(--text);
		font: 500 1.25rem/1.3 var(--heading-font);
		text-wrap: balance;
	}

	.none .button {
		margin-top: 1rem;
	}
</style>
