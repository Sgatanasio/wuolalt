<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<svelte:head>
	<title>Cuenta cerrada · wuolalt</title>
</svelte:head>

<main class="narrow">
	<h1>Cuenta cerrada</h1>
	<p class="lead">Tu cuenta se ha cerrado.</p>
	<div class="actions"><a class="button secondary" href={resolve('/')}>Volver al inicio</a></div>
</main>
