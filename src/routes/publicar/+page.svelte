<script lang="ts">
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Publicar un documento · wuolalt</title>
</svelte:head>

<main>
	<h1>Publicar un documento</h1>

	{#if form?.error}
		<p role="alert">{form.error}</p>
	{/if}

	<form method="POST" enctype="multipart/form-data">
		<label>
			Archivo PDF
			<input name="pdf" type="file" accept="application/pdf,.pdf" required />
		</label>
		<p>Como mucho 50 MB, sin cifrar. Antes de publicarlo quitamos el autor y el creador del PDF.</p>

		<label>
			Título
			<input
				name="title"
				required
				maxlength={data.titleMaxLength}
				value={form?.values.title ?? ''}
			/>
		</label>

		<label>
			Descripción (opcional)
			<textarea name="description" maxlength={data.descriptionMaxLength}
				>{form?.values.description ?? ''}</textarea
			>
		</label>

		<label>
			Asignatura
			<select name="subjectId" required value={form?.values.subjectId ?? ''}>
				<option value="" disabled>Elige una asignatura</option>
				{#each data.subjectGroups as group (group.label)}
					<optgroup label={group.label}>
						{#each group.subjects as subject (subject.id)}
							<option value={subject.id}>{subject.name}</option>
						{/each}
					</optgroup>
				{/each}
			</select>
		</label>

		<label>
			Curso académico
			<select name="academicYear" required value={form?.values.academicYear ?? ''}>
				<option value="" disabled>Elige el curso</option>
				{#each data.academicYears as year (year.value)}
					<option value={String(year.value)}>{year.label}</option>
				{/each}
			</select>
		</label>

		<label>
			Tipo de documento
			<select name="documentType" required value={form?.values.documentType ?? ''}>
				<option value="" disabled>Elige el tipo</option>
				{#each data.documentTypes as type (type.value)}
					<option value={type.value}>{type.label}</option>
				{/each}
			</select>
		</label>

		<label>
			<input name="sharingDeclared" type="checkbox" required />
			Declaro que tengo derecho a compartir este contenido y que no incluye datos personales de otras
			personas.
		</label>

		<button>Publicar</button>
	</form>
</main>
