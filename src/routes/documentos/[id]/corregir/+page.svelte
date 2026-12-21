<script lang="ts">
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const values = $derived(form?.values ?? data.document);
</script>

<svelte:head>
	<title>Corregir «{data.document.title}» · wuolalt</title>
</svelte:head>

<main class="narrow">
	<div class="heading">
		<h1>Corregir un documento</h1>
		<p class="lead">
			Puedes corregir los datos, pero no cambiar el PDF. Para otra versión, publica otro documento.
		</p>
	</div>

	{#if form?.error}
		<p class="alert" role="alert">{form.error}</p>
	{/if}

	<form class="card" method="POST">
		{#each Object.entries(data.document) as [name, value] (name)}
			{#if name !== 'id'}
				<input type="hidden" name="shown-{name}" {value} />
			{/if}
		{/each}

		<label>
			Título
			<input name="title" required maxlength={data.titleMaxLength} value={values.title} />
		</label>

		<label>
			Descripción (opcional)
			<textarea name="description" maxlength={data.descriptionMaxLength}
				>{values.description}</textarea
			>
		</label>

		<label>
			Asignatura
			<select name="subjectId" required value={values.subjectId}>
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
				<select name="academicYear" required value={values.academicYear}>
					{#each data.academicYears as year (year.value)}
						<option value={String(year.value)}>{year.label}</option>
					{/each}
				</select>
			</label>

			<label>
				Tipo de documento
				<select name="documentType" required value={values.documentType}>
					{#each data.documentTypes as type (type.value)}
						<option value={type.value}>{type.label}</option>
					{/each}
				</select>
			</label>
		</div>

		<button>Guardar</button>
	</form>
</main>
