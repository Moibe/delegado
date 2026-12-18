// Formatos para el panel. La zona horaria va fija: el servidor (UTC en el droplet) y el
// navegador pintarían horas distintas y la hidratación no cuadraría.

const fechaHora = new Intl.DateTimeFormat('es-MX', {
	dateStyle: 'medium',
	timeStyle: 'short',
	timeZone: 'America/Mexico_City'
});

export function fecha(iso: string | null | undefined): string {
	if (!iso) return '—';
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? '—' : fechaHora.format(d);
}

export function bytes(n: number | null | undefined): string {
	if (n == null) return '—';
	if (n < 1024) return `${n} B`;
	if (n < 1024 * 1024) return `${redondo(n / 1024)} KB`;
	return `${redondo(n / (1024 * 1024))} MB`;
}

// Un decimal solo debajo de 10 y sin ".0" de sobra: 2.5 KB, 84 KB, 50 MB.
const redondo = (x: number) => (x < 10 ? x.toFixed(1).replace(/\.0$/, '') : Math.round(x).toString());

export const plural = (n: number, singular: string, pluralForma = `${singular}s`) =>
	`${n.toLocaleString('es-MX')} ${n === 1 ? singular : pluralForma}`;
