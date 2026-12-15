<script lang="ts">
	import { resolve } from '$app/paths';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<header>
	<a href={resolve('/')}>wuolalt</a>
	{#if data.publicName}
		<a href={resolve('/publicar')}>Publicar</a>
		<a href={resolve('/mis-documentos')}>Mis documentos</a>
		<span>{data.publicName}</span>
		<form method="POST" action={resolve('/salir')}>
			<button>Salir</button>
		</form>
	{:else}
		<a href={resolve('/entrar')}>Entrar</a>
	{/if}
</header>

{@render children()}

<footer>
	<a href={resolve('/privacidad')}>Privacidad</a>
</footer>
