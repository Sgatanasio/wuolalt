<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Retirar un documento · wuolalt</title>
</svelte:head>

<main>
	<h1>Retirar «{data.document.title}»</h1>

	{#if form?.error}
		<p role="alert">{form.error}</p>
	{/if}

	<p>
		Retirar un documento no se puede deshacer. Borramos su PDF y sus datos, y no se puede recuperar.
		Si quieres volver a compartirlo, tendrás que publicarlo de nuevo como un documento nuevo.
	</p>

	<form method="POST">
		<button type="submit">Retirar para siempre</button>
		<a href={resolve('/documentos/[id]', { id: data.document.id })}>Cancelar</a>
	</form>
</main>
