<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
</script>

<svelte:head>
	<title>{page.status === 410 ? 'Documento retirado' : 'Error'} · wuolalt</title>
</svelte:head>

<main class="narrow">
	<h1>{page.status === 410 ? 'Documento retirado' : 'No podemos mostrar esta página'}</h1>
	<p class="lead">{page.route.id ? page.error?.message : 'No existe esa página.'}</p>
	<div class="actions"><a class="button secondary" href={resolve('/')}>Volver al inicio</a></div>
</main>
