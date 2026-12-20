import type { Fuente } from '#lib/tipos.ts';

// La respuesta llega como markdown sencillo (las instrucciones del API piden párrafos, listas con
// "- " y **negritas**). Este formateador cubre solo eso, y primero escapa todo el texto: el HTML
// que sale solo trae etiquetas puestas aquí, así que se puede pintar con {@html} sin riesgo.

const escapar = (texto: string) =>
	texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const enLinea = (texto: string) => escapar(texto).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

const VINETA = /^\s*[-*•]\s+(.*)$/;
const NUMERADO = /^\s*(\d+)[.)]\s+(.*)$/;
const TITULO = /^\s*#{1,6}\s+(.*)$/;

export function formatear(markdown: string): string {
	const bloques: string[] = [];
	let parrafo: string[] = [];
	let lista: { tipo: 'ul' | 'ol'; inicio: number; items: string[] } | null = null;

	const cerrarParrafo = () => {
		if (parrafo.length) bloques.push(`<p>${parrafo.map(enLinea).join('<br>')}</p>`);
		parrafo = [];
	};
	const cerrarLista = () => {
		if (lista) {
			const items = lista.items.map((item) => `<li>${enLinea(item)}</li>`).join('');
			// `start`: si el modelo parte una lista numerada con un párrafo, la cuenta sigue.
			bloques.push(lista.tipo === 'ol' ? `<ol start="${lista.inicio}">${items}</ol>` : `<ul>${items}</ul>`);
		}
		lista = null;
	};

	for (const cruda of markdown.split('\n')) {
		const linea = cruda.trimEnd();
		if (!linea.trim()) {
			cerrarParrafo();
			cerrarLista();
			continue;
		}
		const vineta = VINETA.exec(linea);
		const numerado = NUMERADO.exec(linea);
		if (vineta || numerado) {
			cerrarParrafo();
			const tipo = vineta ? 'ul' : 'ol';
			if (lista && lista.tipo !== tipo) cerrarLista();
			lista ??= { tipo, inicio: numerado ? Number(numerado[1]) : 1, items: [] };
			lista.items.push(vineta ? vineta[1] : numerado![2]);
			continue;
		}
		// Una línea con sangría justo después de un punto de la lista es la continuación de ese punto.
		if (lista && /^\s+/.test(cruda)) {
			lista.items[lista.items.length - 1] += ` ${linea.trim()}`;
			continue;
		}
		cerrarLista();
		const titulo = TITULO.exec(linea);
		if (titulo) {
			cerrarParrafo();
			bloques.push(`<p><strong>${enLinea(titulo[1])}</strong></p>`);
			continue;
		}
		parrafo.push(linea);
	}
	cerrarParrafo();
	cerrarLista();
	return bloques.join('');
}

/** Las fuentes por documento, sin extensión y con sus páginas en orden: "pp. 12, 40–41". */
export function agruparFuentes(fuentes: Fuente[]): { documento: string; paginas: string }[] {
	const porDocumento = new Map<string, Map<number, string>>();
	for (const f of fuentes) {
		const nombre = f.documento.replace(/\.[^.]+$/, '');
		const paginas = porDocumento.get(nombre) ?? new Map<number, string>();
		porDocumento.set(nombre, paginas);
		if (f.pagina != null) paginas.set(f.pagina, f.pagina_fin ? `${f.pagina}–${f.pagina_fin}` : String(f.pagina));
	}
	return [...porDocumento].map(([documento, paginas]) => {
		const lista = [...paginas].sort((a, b) => a[0] - b[0]).map(([, texto]) => texto);
		const una = lista.length === 1 && !lista[0].includes('–');
		return { documento, paginas: lista.length ? `${una ? 'p.' : 'pp.'} ${lista.join(', ')}` : '' };
	});
}
