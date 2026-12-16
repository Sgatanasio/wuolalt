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
		<p>Aún no has publicado ningún documento. <a href={resolve('/publicar')}>Publica uno</a>.</p>
	{:else}
		<ul>
			{#each data.documents as document (document.id)}
				<li>
					<a href={resolve('/documentos/[id]', { id: document.id })}>{document.title}</a>
					{document.documentType} · {document.academicYear} ·
					<a
						href={resolve('/documentos/[id]/corregir', { id: document.id })}
						aria-label="Corregir «{document.title}»"
					>
						Corregir
					</a>
				</li>
			{/each}
		</ul>
	{/if}

	<p><a href={resolve('/cuenta/cerrar')}>Cerrar mi cuenta</a></p>
</main>
