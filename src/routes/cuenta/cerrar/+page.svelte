<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<svelte:head>
	<title>Cerrar mi cuenta · Heylenn</title>
</svelte:head>

<main class="narrow">
	<h1>Cerrar mi cuenta</h1>

	<div class="card">
		<div class="prose">
			<p>
				Cerrar tu cuenta no se puede deshacer. Se cierra al momento: borramos tu correo y tu nombre
				público, y tu nombre público queda libre para que otra persona lo elija.
			</p>
			<p>
				<strong>
					Tus documentos seguirán publicados sin contribuidor, y ya no podrás retirarlos.
				</strong>
				Nada los relacionará contigo. Si quieres retirar alguno, hazlo antes desde
				<a href={resolve('/mis-documentos')}>Mis documentos</a>.
			</p>
			<p>Podrás volver a abrir una cuenta con el mismo correo, pero será una cuenta nueva.</p>
		</div>

		<form method="POST">
			<div class="actions">
				<button type="submit" class="danger">Cerrar mi cuenta para siempre</button>
				<a class="button secondary" href={resolve('/mis-documentos')}>Cancelar</a>
			</div>
		</form>
	</div>
</main>
