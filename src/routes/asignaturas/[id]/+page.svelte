<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.subject.name} · wuolalt</title>
</svelte:head>

<nav class="trail" aria-label="Ruta">
	<a href={resolve('/')}>Inicio</a> ›
	<a href={resolve('/universidades/[id]', { id: data.university.id })}>{data.university.name}</a> ›
	<a href={resolve('/grados/[id]', { id: data.degree.id })}>{data.degree.name}</a>
</nav>

<main>
	<div class="heading">
		<h1>{data.subject.name}</h1>
		<p class="lead">
			Código {data.subject.code} ·
			{data.subject.yearOfStudy === null
				? 'Sin curso asignado'
				: `${data.subject.yearOfStudy}.º curso`}
		</p>
	</div>

	<section class="group">
		<h2>Documentos</h2>
		{#if data.documents.length === 0}
			<p class="empty">Todavía nadie ha compartido documentos de esta asignatura.</p>
		{:else}
			<ul class="cards">
				{#each data.documents as document (document.id)}
					<li>
						<div class="tags">
							<span class="tag year">{document.academicYear}</span>
							<span class="tag">{document.documentType}</span>
						</div>
						<a class="title" href={resolve('/documentos/[id]', { id: document.id })}>
							{document.title}
						</a>
						<p class="foot">
							{document.contributor ?? 'Sin contribuidor: quien lo compartió ya no tiene cuenta'}
						</p>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</main>
