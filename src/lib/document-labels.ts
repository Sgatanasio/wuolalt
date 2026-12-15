// How a Document's details are written on the site.

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
	notes: 'Apuntes',
	'solved-exam': 'Examen resuelto',
	exercises: 'Ejercicios',
	'formula-sheet': 'Formulario'
};

/** 2025 → "2025–26". */
export function academicYearLabel(startYear: number): string {
	return `${startYear}–${String((startYear + 1) % 100).padStart(2, '0')}`;
}
