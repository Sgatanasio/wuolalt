<script lang="ts">
	import { untrack } from 'svelte';
	import DocumentCard from '#lib/components/DocumentCard.svelte';
	import { fieldOf, OTHER_FIELD } from '#lib/degree-fields.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// What was sent, when it was refused. After that, what is being written.
	const values = $state(
		untrack(
			() =>
				form?.values ?? {
					title: '',
					description: '',
					subjectId: data.subjectId,
					academicYear: '',
					documentType: ''
				}
		)
	);

	const color = $derived.by(() => {
		const group = data.subjectGroups.find(({ subjects }) =>
			subjects.some((subject) => subject.id === values.subjectId)
		);
		return (group ? fieldOf(group.degreeId) : OTHER_FIELD).color;
	});
	const typeLabel = $derived(
		data.documentTypes.find((type) => type.value === values.documentType)?.label ?? ''
	);
	const yearLabel = $derived(
		data.academicYears.find((year) => String(year.value) === values.academicYear)?.label ?? ''
	);
</script>

<svelte:head>
	<title>Publicar un documento · Heylenn</title>
</svelte:head>

<main>
	<h1>Publicar un documento</h1>

	{#if form?.error}
		<p class="alert" role="alert">{form.error}</p>
	{/if}

	<div class="split">
		<form method="POST" enctype="multipart/form-data">
			<label>
				Archivo PDF
				<input name="pdf" type="file" accept="application/pdf,.pdf" required />
			</label>
			<p class="hint">
				Como mucho 50 MB, sin cifrar. Antes de publicarlo quitamos el autor y el creador del PDF.
			</p>

			<label>
				Título
				<input name="title" required maxlength={data.titleMaxLength} bind:value={values.title} />
			</label>

			<label>
				Descripción (opcional)
				<textarea
					name="description"
					maxlength={data.descriptionMaxLength}
					bind:value={values.description}></textarea>
			</label>

			<label>
				Asignatura
				<select name="subjectId" required bind:value={values.subjectId}>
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
					<select name="academicYear" required bind:value={values.academicYear}>
						<option value="" disabled>Elige el curso</option>
						{#each data.academicYears as year (year.value)}
							<option value={String(year.value)}>{year.label}</option>
						{/each}
					</select>
				</label>

				<label>
					Tipo de documento
					<select name="documentType" required bind:value={values.documentType}>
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
		<aside>
			<section>
				<h2>Así se verá</h2>
				<div class="preview">
					<DocumentCard
						title={values.title.trim() || 'Sin título'}
						documentType={typeLabel}
						academicYear={yearLabel}
						{color}
					>
						{data.publicName}
					</DocumentCard>
				</div>
			</section>
			<section>
				<h2>Antes de publicar</h2>
				<ul>
					<li>Comprueba que el PDF se lee bien y no tiene páginas cortadas.</li>
					<li>Quita los datos personales que aparezcan en sus páginas, como tu nombre o tu DNI.</li>
					<li>Después podrás corregir los datos, pero no cambiar el PDF.</li>
				</ul>
			</section>
		</aside>
	</div>
</main>

<style>
	main {
		gap: 2rem;
	}

	aside,
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
	}

	aside {
		gap: 2.5rem;
	}

	h2 {
		font-size: 1.125rem;
	}

	.preview {
		padding-left: 6px;
	}

	aside ul {
		list-style: none;
		padding: 0;
		color: var(--text-soft);
		font-size: 0.875rem;
		line-height: 1.25rem;
	}

	aside li {
		border-top: 1px solid var(--line);
		padding-block: 0.75rem;
	}

	@media (min-width: 56rem) {
		aside {
			position: sticky;
			top: 1.5rem;
		}
	}
</style>
