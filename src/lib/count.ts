/** `count(1200, 'asignatura', 'asignaturas')` → "1.200 asignaturas". */
export function count(n: number, one: string, many: string): string {
	return `${n.toLocaleString('es-ES', { useGrouping: 'always' })} ${n === 1 ? one : many}`;
}
