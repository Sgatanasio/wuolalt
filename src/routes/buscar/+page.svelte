<script lang="ts">
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import { count } from '#lib/count.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.text ? `«${data.text}»` : 'Buscar'} · Heylenn</title>
</svelte:head>

<main>
	<div class="heading">
		<h1>{data.text ? `Resultados de «${data.text}»` : 'Buscar'}</h1>
		<p class="lead number">
			{#if !data.text}
				Escribe el nombre de un grado o de una asignatura.
			{:else if data.more}
				Se muestran los {data.matches.length} primeros. Añade otra palabra para afinar.
			{:else if data.matches.length}
				{count(data.matches.length, 'grado o asignatura', 'grados y asignaturas')}
			{:else}
				Ningún grado ni asignatura coincide. Prueba con menos palabras.
			{/if}
		</p>
	</div>

	{#if data.matches.length}
		<ul>
			{#each data.matches as match (match.kind + match.id)}
				<li>
					<a
						class={match.color}
						href={match.kind === 'degree'
							? resolve('/grados/[id]', { id: match.id })
							: resolve('/asignaturas/[id]', { id: match.id })}
					>
						<span>
							<b>{match.name}</b>
							{#if match.kind === 'subject'}<small>{match.degree}</small>{/if}
						</span>
						<Icon name="next" size={18} />
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</main>

<style>
	ul {
		max-width: 48rem;
		border-top: 1px solid var(--line);
		list-style: none;
		padding: 0;
	}

	li {
		border-bottom: 1px solid var(--line);
	}

	a {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		border-left: 8px solid var(--cover);
		padding: 0.75rem 0.75rem 0.75rem 1rem;
		color: var(--text);
		line-height: 1.25rem;
		text-decoration: none;
		transition: background-color 150ms var(--ease);
	}

	a:hover {
		background: var(--tint);
		color: var(--text);
	}

	span {
		display: grid;
	}

	b {
		font-weight: 500;
	}

	small,
	a :global(svg) {
		color: var(--text-muted);
	}

	small {
		font-size: 0.8125rem;
	}
</style>
