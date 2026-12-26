<script lang="ts">
	import '../app.css';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
	import CatalogueSearch from '#lib/components/CatalogueSearch.svelte';
	import { FIELD_COLORS } from '#lib/degree-fields.ts';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	const EXPLORING = [
		'/',
		'/buscar',
		'/universidades/[id]',
		'/grados/[id]',
		'/asignaturas/[id]',
		'/documentos/[id]'
	];
	const current = (...routes: string[]) =>
		routes.includes(page.route.id ?? '') ? 'page' : undefined;
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="shell">
	<header>
		<div class="bar">
			<a class="brand" href={resolve('/')}>
				<img src={favicon} alt="" width="32" height="32" />
				Heylenn
			</a>
			<!-- The home page has a large one of its own. -->
			{#if page.route.id !== '/'}
				<div class="search">
					<CatalogueSearch
						value={page.route.id === '/buscar' ? (page.url.searchParams.get('q') ?? '') : ''}
					/>
				</div>
			{/if}
			<nav aria-label="Principal">
				<a href={resolve('/')} aria-current={current(...EXPLORING)}>Explorar</a>
				{#if data.publicName}
					<a href={resolve('/publicar')} aria-current={current('/publicar')}>Publicar</a>
					<a href={resolve('/mis-documentos')} aria-current={current('/mis-documentos')}>
						Mis documentos
					</a>
				{:else}
					<a href={resolve('/entrar')} aria-current={current('/entrar')}>Entrar</a>
				{/if}
			</nav>
			{#if data.publicName}
				<div class="member">
					<span title={data.publicName}>{data.publicName}</span>
					<form method="POST" action={resolve('/salir')}>
						<button>Salir</button>
					</form>
				</div>
			{/if}
		</div>
	</header>

	{@render children()}

	<footer>
		<div class="bar"><a href={resolve('/privacidad')}>Privacidad</a></div>
		<div class="strip" aria-hidden="true">
			{#each FIELD_COLORS as color (color)}<i class={color}></i>{/each}
		</div>
	</footer>
</div>

<style>
	.shell {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
	}

	.bar {
		display: flex;
		align-items: center;
		width: 100%;
		max-width: 78rem;
		min-height: 4rem;
		margin-inline: auto;
		padding-inline: 2rem;
	}

	header {
		border-bottom: 1px solid var(--line);
		background: var(--card);
	}

	header .bar {
		gap: 1.5rem;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		color: var(--text);
		font: 600 1.125rem/1 var(--heading-font);
		text-decoration: none;
	}

	.brand:hover {
		color: var(--text);
	}

	.search {
		flex: 0 1 22.5rem;
		min-width: 0;
	}

	nav {
		display: flex;
		gap: 0.25rem;
		margin-left: auto;
	}

	nav a,
	.member button {
		display: flex;
		align-items: center;
		min-height: 2.25rem;
		border: 0;
		border-radius: 8px;
		background: none;
		padding: 0 0.75rem;
		color: var(--text-soft);
		font-size: 0.875rem;
		font-weight: 500;
		text-decoration: none;
		white-space: nowrap;
		transition:
			background-color 150ms var(--ease),
			color 150ms var(--ease);
	}

	nav a:hover,
	.member button:hover {
		background: var(--raised);
		color: var(--text);
	}

	nav a[aria-current] {
		color: var(--accent);
	}

	.member {
		display: flex;
		align-items: baseline;
		gap: 0.25rem;
		min-width: 0;
		margin-left: -0.75rem;
		border-left: 1px solid var(--line);
		padding-left: 1rem;
		font-size: 0.875rem;
	}

	/* A Public Name can be 40 characters long. */
	.member span {
		max-width: 10rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	footer {
		margin-top: auto;
	}

	footer a {
		color: var(--text-soft);
		font-size: 0.875rem;
		text-decoration: none;
	}

	.strip {
		display: flex;
		height: 8px;
	}

	.strip i {
		flex: 1;
		background: var(--cover);
	}

	/* The name of the site and the account, then the links, then the search. */
	@media (max-width: 56rem) {
		header .bar {
			flex-wrap: wrap;
			gap: 0 1rem;
			padding-block: 0.5rem;
		}

		.brand {
			min-height: 2.75rem;
		}

		.search {
			order: 3;
			flex: 1 0 100%;
			padding-block: 0.25rem;
		}

		nav a,
		.member button {
			min-height: 2.75rem;
		}

		nav:has(~ .member) {
			order: 2;
			width: 100%;
			margin-left: -0.75rem;
		}

		.member {
			margin-left: auto;
			border-left: 0;
			padding-left: 0;
		}
	}

	@media (max-width: 40rem) {
		.bar {
			padding-inline: 1.25rem;
		}
	}
</style>
