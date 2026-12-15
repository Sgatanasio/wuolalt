<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.subject.name} · wuolalt</title>
</svelte:head>

<nav aria-label="Ruta">
	<a href={resolve('/')}>Inicio</a> ›
	<a href={resolve('/universidades/[id]', { id: data.university.id })}>{data.university.name}</a> ›
	<a href={resolve('/grados/[id]', { id: data.degree.id })}>{data.degree.name}</a>
</nav>

<main>
	<h1>{data.subject.name}</h1>
	<p>
		Código {data.subject.code} ·
		{data.subject.yearOfStudy === null
			? 'Sin curso asignado'
			: `${data.subject.yearOfStudy}.º curso`}
	</p>

	<h2>Documentos</h2>
	{#if data.documents.length === 0}
		<p>Todavía nadie ha compartido documentos de esta asignatura.</p>
	{:else}
		<ul>
			{#each data.documents as document (document.id)}
				<li>
					<a href={resolve('/documentos/[id]', { id: document.id })}>{document.title}</a>
					<br />
					{document.documentType} · {document.academicYear} ·
					{document.contributor ?? 'Sin contribuidor: quien lo compartió ya no tiene cuenta'}
				</li>
			{/each}
		</ul>
	{/if}
</main>
