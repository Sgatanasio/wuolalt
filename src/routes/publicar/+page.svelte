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
		<p class="alert" role="alert">{form.error}</p>
	{/if}

	<div class="with-aside">
		<form class="card" method="POST" enctype="multipart/form-data">
			<label>
				Archivo PDF
				<input name="pdf" type="file" accept="application/pdf,.pdf" required />
			</label>
			<p class="hint">
				Como mucho 50 MB, sin cifrar. Antes de publicarlo quitamos el autor y el creador del PDF.
			</p>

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

			<div class="pair">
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
			</div>

			<label class="check">
				<input name="sharingDeclared" type="checkbox" required />
				<span>
					Declaro que tengo derecho a compartir este contenido y que no incluye datos personales de
					otras personas.
				</span>
			</label>

			<button>Publicar</button>
		</form>
		<aside class="card prose">
			<h2>Antes de publicar</h2>
			<ul>
				<li>Comprueba que el PDF se lee bien y no tiene páginas cortadas.</li>
				<li>Quita los datos personales que aparezcan en sus páginas, como tu nombre o tu DNI.</li>
				<li>Después podrás corregir los datos, pero no cambiar el PDF.</li>
			</ul>
		</aside>
	</div>
</main>
