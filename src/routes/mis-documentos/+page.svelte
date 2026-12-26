<script lang="ts">
	import { resolve } from '$app/paths';
	import DocumentCard from '#lib/components/DocumentCard.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Mis documentos · Heylenn</title>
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
					<DocumentCard {...document}>
						<a
							href={resolve('/documentos/[id]/corregir', { id: document.id })}
							aria-label="Corregir «{document.title}»"
						>
							Corregir
						</a>
					</DocumentCard>
				</li>
			{/each}
		</ul>
	{/if}

	<p><a href={resolve('/cuenta/cerrar')}>Cerrar mi cuenta</a></p>
</main>
