<script lang="ts">
	import { resolve } from '$app/paths';
	import BookIllustration from '#lib/components/BookIllustration.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const step = $derived(form?.step ?? 'email');
</script>

<svelte:head>
	<title>Entrar · Heylenn</title>
	{#if data.turnstileSiteKey && step === 'email'}
		<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
	{/if}
</svelte:head>

<main>
	<div class="enter">
		<div class="step">
			<h1>Entrar</h1>

			{#if form?.error}
				<p class="alert" role="alert">{form.error}</p>
			{/if}

			{#if step === 'email'}
				<p>
					Te enviaremos un código por correo. No hace falta contraseña: si es la primera vez,
					abrirás tu cuenta.
				</p>
				<form method="POST" action="?/codigo">
					<label>
						Correo @uco.es
						<input
							name="email"
							type="email"
							autocomplete="email"
							required
							value={form?.email ?? ''}
						/>
					</label>
					{#if data.turnstileSiteKey}
						<div class="cf-turnstile" data-sitekey={data.turnstileSiteKey}></div>
					{/if}
					<button>Enviarme un código</button>
				</form>
			{:else if step === 'code'}
				<p>
					Te hemos enviado un código a {form?.email}. Caduca en 10 minutos y solo sirve una vez.
				</p>
				<form method="POST" action="?/entrar">
					<input type="hidden" name="email" value={form?.email} />
					<label>
						Código
						<input
							name="code"
							inputmode="numeric"
							autocomplete="one-time-code"
							pattern={'[0-9]{6}'}
							required
						/>
					</label>
					<button>Entrar</button>
				</form>
				<p><a href={resolve('/entrar')}>Pedir otro código</a></p>
			{:else}
				<div class="prose">
					<h2>Abre tu cuenta</h2>
					<p>Elige el nombre público con el que te verán quienes lean tus documentos.</p>
					<ul>
						<li>
							<strong>Tu nombre público no se podrá cambiar nunca.</strong> Elígelo con cuidado.
						</li>
						<li>
							Si pierdes el acceso a tu correo @uco.es, por ejemplo al terminar tus estudios,
							perderás la cuenta.
						</li>
					</ul>
					<p>
						Antes de abrirla, lee el <a href={resolve('/privacidad')}>aviso de privacidad</a>: qué
						guardamos y quién más lo trata.
					</p>
				</div>
				<form method="POST" action="?/entrar">
					<input type="hidden" name="email" value={form?.email} />
					<input type="hidden" name="code" value={form?.code} />
					<label>
						Nombre público
						<input
							name="publicName"
							required
							maxlength={data.publicNameMaxLength}
							value={form && 'publicName' in form ? (form.publicName ?? '') : ''}
						/>
					</label>
					<button>Abrir mi cuenta</button>
				</form>
			{/if}
		</div>
		<BookIllustration />
	</div>
</main>

<style>
	.enter {
		display: grid;
		grid-template-columns: 25rem minmax(0, 1fr);
		gap: 3rem 6rem;
		align-items: center;
	}

	.step {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.5rem;
	}

	.step > p:not(.alert) {
		color: var(--text-soft);
	}

	@media (max-width: 70rem) {
		.enter {
			column-gap: 3rem;
		}
	}

	@media (max-width: 56rem) {
		.enter {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
