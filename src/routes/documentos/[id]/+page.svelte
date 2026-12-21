<script lang="ts">
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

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
	<title>{data.document.title} · wuolalt</title>
</svelte:head>

<main class="narrow">
	<div class="heading">
		<h1>{data.document.title}</h1>

		{#if data.document.description}
			<p class="lead description">{data.document.description}</p>
		{/if}
	</div>

	<dl class="details">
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
</main>

<style>
	/* Keeps the line breaks the Contributor wrote. */
	.description {
		white-space: pre-line;
	}
</style>
