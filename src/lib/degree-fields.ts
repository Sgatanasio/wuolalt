// The field of study each Degree is shown under, and the color its covers have on the site.
// This is presentation, not part of the Academic Catalogue: a Degree that isn't listed here is
// shown under "Otros grados" in grey until it is added.
//
// The colors follow the Spanish academic ones. Each is a class in src/app.css.

export interface Field {
	name: string;
	color: string;
}

const FIELDS: (Field & { degrees: string[] })[] = [
	{
		name: 'Ciencias',
		color: 'turqui',
		degrees: [
			'biologia',
			'bioquimica',
			'biotecnologia',
			'ciencias-ambientales',
			'cyta',
			'enologia',
			'fisica',
			'matematicas-y-filosofia',
			'quimica'
		]
	},
	{
		name: 'Salud',
		color: 'perla',
		degrees: ['enfermeria', 'fisioterapia', 'medicina', 'nutricion', 'psicologia', 'veterinaria']
	},
	{
		name: 'Letras y educación',
		color: 'celeste',
		degrees: [
			'cine-y-cultura',
			'educacion-infantil',
			'educacion-primaria',
			'educacion-social',
			'estudios-ingleses',
			'filologia-hispanica',
			'gestion-cultural',
			'historia',
			'historia-del-arte',
			'traduccion'
		]
	},
	{
		name: 'Derecho y sociedad',
		color: 'naranja',
		degrees: ['ade', 'derecho', 'relaciones-laborales', 'trabajo-social', 'turismo']
	},
	{
		name: 'Ingeniería',
		color: 'marron',
		degrees: [
			'agroalimentaria',
			'forestal',
			'gii',
			'ingenieria-civil',
			'ingenieria-electrica',
			'ingenieria-electronica',
			'ingenieria-energia',
			'ingenieria-mecanica'
		]
	}
];

export const OTHER_FIELD: Field = { name: 'Otros grados', color: 'neutro' };

/** Every field's color, in the order the fields are shown. */
export const FIELD_COLORS = FIELDS.map((field) => field.color);

export function fieldOf(degreeId: string): Field {
	return FIELDS.find((field) => field.degrees.includes(degreeId)) ?? OTHER_FIELD;
}

/** The Degrees grouped by field, in the order given, without the fields that have none. */
export function groupByField<Degree extends { id: string }>(
	degrees: Degree[]
): (Field & { degrees: Degree[] })[] {
	return [...FIELDS, OTHER_FIELD]
		.map(({ name, color }) => ({
			name,
			color,
			degrees: degrees.filter((degree) => fieldOf(degree.id).name === name)
		}))
		.filter((field) => field.degrees.length > 0);
}
