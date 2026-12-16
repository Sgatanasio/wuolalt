<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head>
	<title>{page.status === 410 ? 'Documento retirado' : 'Error'} · wuolalt</title>
</svelte:head>

<main>
	<p>{page.error?.message}</p>
</main>
