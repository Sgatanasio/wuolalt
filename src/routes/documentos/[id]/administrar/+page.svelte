<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Administrar un documento · wuolalt</title>
</svelte:head>

<main class="narrow">
	{#if data.withdrawn}
		<h1>Documento retirado</h1>
		<p>Este documento se ha retirado.</p>
		{#if data.withdrawn.reason}
			<p>Motivo (solo lo ven los administradores): {data.withdrawn.reason}</p>
		{/if}
	{:else}
		<h1>Administrar «{data.document.title}»</h1>
		<p class="lead">
			Quien lo compartió recibirá un correo con el título y el motivo de la retirada, o con lo que
			ha cambiado.
		</p>

		{#if form?.error}
			<p class="alert" role="alert">{form.error}</p>
		{/if}

		<section class="card">
			<h2>Corregir la clasificación</h2>
			<form method="POST" action="?/correct">
				<input type="hidden" name="shown-subjectId" value={data.document.subjectId} />
				<input type="hidden" name="shown-academicYear" value={data.document.academicYear} />
				<input type="hidden" name="shown-documentType" value={data.document.documentType} />
				<label>
					Asignatura
					<select name="subjectId" required value={data.document.subjectId}>
						{#each data.subjectGroups as group (group.label)}
							<optgroup label={group.label}>
								{#each group.subjects as subject (subject.id)}
									<option value={subject.id}>{subject.name}</option>
								{/each}
							</optgroup>
						{/each}
					</select>
				</label>
				<div class="pair">
					<label>
						Curso académico
						<select name="academicYear" required value={data.document.academicYear}>
							{#each data.academicYears as year (year.value)}
								<option value={String(year.value)}>{year.label}</option>
							{/each}
						</select>
					</label>
					<label>
						Tipo de documento
						<select name="documentType" required value={data.document.documentType}>
							{#each data.documentTypes as type (type.value)}
								<option value={type.value}>{type.label}</option>
							{/each}
						</select>
					</label>
				</div>
				<button>Guardar la clasificación</button>
			</form>
		</section>

		<section class="card">
			<h2>Retirar</h2>
			<p>Retirar un documento no se puede deshacer. Se borran su PDF y sus datos.</p>
			<form method="POST" action="?/withdraw">
				<label>
					Motivo (solo lo ven los administradores y quien lo compartió)
					<textarea name="reason" required value={form && 'reason' in form ? form.reason : ''}
					></textarea>
				</label>
				<div class="actions">
					<button class="danger">Retirar para siempre</button>
					<a class="button secondary" href={resolve('/documentos/[id]', { id: data.document.id })}>
						Cancelar
					</a>
				</div>
			</form>
		</section>
	{/if}
</main>
