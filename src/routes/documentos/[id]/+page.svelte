<script lang="ts">
	import { resolve } from '$app/paths';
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

<main>
	<h1>{data.document.title}</h1>

	{#if data.document.description}
		<p>{data.document.description}</p>
	{/if}

	<dl>
		<dt>Asignatura</dt>
		<dd>
			<a href={resolve('/asignaturas/[id]', { id: data.subject.id })}>{data.subject.name}</a>
		</dd>
		{#if data.degree}
			<dt>Grado</dt>
			<dd>{data.degree.name}</dd>
		{/if}
		<dt>Curso académico</dt>
		<dd>{data.document.academicYear}</dd>
		<dt>Tipo</dt>
		<dd>{data.document.documentType}</dd>
		<dt>Compartido por</dt>
		<dd>{data.contributor ?? 'Nadie: quien lo compartió ya no tiene cuenta'}</dd>
		<dt>Publicado</dt>
		<dd>{publishedOn}</dd>
	</dl>

	<p>
		<a href={resolve('/documentos/[id]/pdf', { id: data.document.id })} target="_blank">
			Ver el PDF
		</a>
		·
		<a href={resolve('/documentos/[id]/descargar', { id: data.document.id })}>Descargar</a>
	</p>

	{#if data.isContributor}
		<p><a href={resolve('/documentos/[id]/corregir', { id: data.document.id })}>Corregir</a></p>
		<p>
			<a href={resolve('/documentos/[id]/retirar', { id: data.document.id })}>
				Retirar el documento
			</a>
		</p>
	{/if}
	{#if data.isAdministrator}
		<p>
			<a href={resolve('/documentos/[id]/administrar', { id: data.document.id })}>
				Administrar el documento
			</a>
		</p>
	{/if}
</main>
