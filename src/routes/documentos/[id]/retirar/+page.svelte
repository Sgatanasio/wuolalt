<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Retirar un documento · wuolalt</title>
</svelte:head>

<main class="narrow">
	<h1>Retirar «{data.document.title}»</h1>

	{#if form?.error}
		<p class="alert" role="alert">{form.error}</p>
	{/if}

	<div class="card">
		<p>
			Retirar un documento no se puede deshacer. Borramos su PDF y sus datos, y no se puede
			recuperar. Si quieres volver a compartirlo, tendrás que publicarlo de nuevo como un documento
			nuevo.
		</p>

		<form method="POST">
			<div class="actions">
				<button type="submit" class="danger">Retirar para siempre</button>
				<a class="button secondary" href={resolve('/documentos/[id]', { id: data.document.id })}>
					Cancelar
				</a>
			</div>
		</form>
	</div>
</main>
