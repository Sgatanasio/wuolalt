<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Mis documentos · wuolalt</title>
</svelte:head>

<main>
	<h1>Mis documentos</h1>

	{#if data.documents.length === 0}
		<p class="empty">
			Aún no has publicado ningún documento. <a href={resolve('/publicar')}>Publica uno</a>.
		</p>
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
						<a
							href={resolve('/documentos/[id]/corregir', { id: document.id })}
							aria-label="Corregir «{document.title}»"
						>
							Corregir
						</a>
					</p>
				</li>
			{/each}
		</ul>
	{/if}

	<p><a href={resolve('/cuenta/cerrar')}>Cerrar mi cuenta</a></p>
</main>
