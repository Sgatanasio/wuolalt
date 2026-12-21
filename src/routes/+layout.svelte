<script lang="ts">
	import '../app.css';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
	import Icon from '#lib/components/Icon.svelte';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	const BROWSING = ['/', '/universidades/[id]', '/grados/[id]', '/asignaturas/[id]'];
	const current = (...routes: string[]) =>
		routes.includes(page.route.id ?? '') ? 'page' : undefined;
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="shell">
	<header>
		<a class="brand" href={resolve('/')}>
			<span class="mark"><Icon name="book" /></span>
			wuolalt
		</a>
		<nav aria-label="Principal">
			<a href={resolve('/')} aria-current={current(...BROWSING)}>
				<Icon name="explore" /> Explorar
			</a>
			{#if data.publicName}
				<a href={resolve('/publicar')} aria-current={current('/publicar')}>
					<Icon name="publish" /> Publicar
				</a>
				<a href={resolve('/mis-documentos')} aria-current={current('/mis-documentos')}>
					<Icon name="documents" /> Mis documentos
				</a>
			{:else}
				<a href={resolve('/entrar')} aria-current={current('/entrar')}>
					<Icon name="enter" /> Entrar
				</a>
			{/if}
		</nav>
		{#if data.publicName}
			<div class="member">
				<span>{data.publicName}</span>
				<form method="POST" action={resolve('/salir')}>
					<button>Salir</button>
				</form>
			</div>
		{/if}
	</header>

	<div class="content">
		{@render children()}

		<footer>
			<a href={resolve('/privacidad')}>Privacidad</a>
		</footer>
	</div>
</div>

<style>
	.shell {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
		border-bottom: 1px solid var(--line);
		background: var(--surface-low);
		padding: 0.75rem 1rem;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		color: var(--text);
		font: 700 1.125rem var(--heading-font);
		text-decoration: none;
	}

	.mark {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: var(--radius);
		background: var(--primary);
		color: var(--on-primary);
	}

	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}

	nav a {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		border: 1px solid transparent;
		border-radius: var(--radius);
		padding: 0.5rem 0.75rem;
		color: var(--text-soft);
		font-size: 0.875rem;
		font-weight: 600;
		text-decoration: none;
	}

	nav a:hover {
		background: var(--surface-high);
		color: var(--text);
	}

	nav a[aria-current] {
		border-color: var(--line);
		background: var(--card);
		color: var(--primary);
	}

	.member {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-width: 0;
		font-size: 0.875rem;
		font-weight: 600;
	}

	.member span {
		min-width: 0;
	}

	.member form {
		flex: none;
	}

	.member button {
		border-color: var(--line-strong);
		background: var(--card);
		color: var(--text);
		padding-inline: 1rem;
	}

	.member button:hover {
		background: var(--surface-high);
	}

	.content {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-width: 0;
	}

	footer {
		margin-top: auto;
		border-top: 1px solid var(--line);
		padding: 1rem 2rem;
		font-size: 0.875rem;
	}

	/* Phones: the Member beside the name of the site, and the links in one row below. */
	@media (max-width: 40rem) {
		.member {
			justify-content: end;
		}

		nav:has(~ .member) {
			order: 1;
			width: 100%;
		}

		nav:has(~ .member) :global(svg) {
			display: none;
		}

		footer {
			padding-inline: 1rem;
		}
	}

	@media (min-width: 64rem) {
		.shell {
			flex-direction: row;
		}

		header {
			position: sticky;
			top: 0;
			flex: none;
			flex-direction: column;
			flex-wrap: nowrap;
			align-items: stretch;
			gap: 2rem;
			width: 15rem;
			height: 100vh;
			overflow-y: auto;
			border-right: 1px solid var(--line);
			border-bottom: 0;
			padding: 1.5rem;
		}

		nav {
			flex-direction: column;
		}

		.member {
			flex: none;
			margin-top: auto;
			border-top: 1px solid var(--line);
			padding-top: 1rem;
		}
	}
</style>
