<script lang="ts">
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import { fieldOf, OTHER_FIELD } from '#lib/degree-fields.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const color = $derived((data.degree ? fieldOf(data.degree.id) : OTHER_FIELD).color);
	const publishedOn = $derived(
		new Date(data.document.publishedAt).toLocaleDateString('es-ES', {
			day: 'numeric',
			month: 'long',
			year: 'numeric',
			timeZone: 'Europe/Madrid'
		})
	);
</script>

<svelte:head>
	<title>{data.document.title} · Heylenn</title>
</svelte:head>

<nav class="trail" aria-label="Ruta">
	<a href={resolve('/')}>Inicio</a> ›
	{#if data.university && data.degree}
		<a href={resolve('/universidades/[id]', { id: data.university.id })}>{data.university.name}</a>
		›
		<a href={resolve('/grados/[id]', { id: data.degree.id })}>{data.degree.name}</a> ›
	{/if}
	<a href={resolve('/asignaturas/[id]', { id: data.subject.id })}>{data.subject.name}</a>
</nav>

<main>
	<div class="split">
		<div class="about">
			<div class="cover wide wire {color}">
				<h1>{data.document.title}</h1>
				<p class="number">{data.document.documentType} · {data.document.academicYear}</p>
			</div>

			{#if data.document.description}
				<p class="description">{data.document.description}</p>
			{/if}

			{#if data.isContributor || data.isAdministrator}
				<section class="card">
					<h2>Gestionar</h2>
					<div class="actions">
						{#if data.isContributor}
							<a
								class="button secondary"
								href={resolve('/documentos/[id]/corregir', { id: data.document.id })}
							>
								Corregir
							</a>
							<a
								class="button secondary"
								href={resolve('/documentos/[id]/retirar', { id: data.document.id })}
							>
								Retirar el documento
							</a>
						{/if}
						{#if data.isAdministrator}
							<a
								class="button secondary"
								href={resolve('/documentos/[id]/administrar', { id: data.document.id })}
							>
								Administrar el documento
							</a>
						{/if}
					</div>
				</section>
			{/if}
		</div>

		<div class="facts">
			<div class="actions">
				<a
					class="button"
					href={resolve('/documentos/[id]/pdf', { id: data.document.id })}
					target="_blank"
				>
					<Icon name="view" /> Ver el PDF
				</a>
				<a
					class="button secondary"
					href={resolve('/documentos/[id]/descargar', { id: data.document.id })}
				>
					<Icon name="download" /> Descargar
				</a>
			</div>

			<dl class="number">
				<div>
					<dt>Asignatura</dt>
					<dd>
						<a href={resolve('/asignaturas/[id]', { id: data.subject.id })}>{data.subject.name}</a>
					</dd>
				</div>
				{#if data.degree}
					<div>
						<dt>Grado</dt>
						<dd>{data.degree.name}</dd>
					</div>
				{/if}
				<div>
					<dt>Curso académico</dt>
					<dd>{data.document.academicYear}</dd>
				</div>
				<div>
					<dt>Tipo</dt>
					<dd>{data.document.documentType}</dd>
				</div>
				<div>
					<dt>Compartido por</dt>
					<dd>{data.contributor ?? 'Nadie: quien lo compartió ya no tiene cuenta'}</dd>
				</div>
				<div>
					<dt>Publicado</dt>
					<dd>{publishedOn}</dd>
				</div>
			</dl>
		</div>
	</div>
</main>

<style>
	.about {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 2rem;
	}

	.cover.wide {
		min-height: 20rem;
		gap: 2rem;
	}

	h1 {
		overflow-wrap: anywhere;
	}

	/* Keeps the line breaks the Contributor wrote. */
	.description {
		max-width: 42rem;
		font-size: 1.0625rem;
		white-space: pre-line;
	}

	.facts {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.5rem;
	}

	.facts > .actions {
		display: grid;
		gap: 0.5rem;
	}

	dl {
		border-top: 1px solid var(--line);
		font-size: 0.875rem;
		line-height: 1.25rem;
	}

	dl > div {
		display: grid;
		grid-template-columns: 7.5rem minmax(0, 1fr);
		gap: 1rem;
		border-bottom: 1px solid var(--line);
		padding-block: 0.75rem;
	}

	dt {
		color: var(--text-muted);
	}

	@media (max-width: 40rem) {
		.cover.wide {
			min-height: 14rem;
		}
	}
</style>
