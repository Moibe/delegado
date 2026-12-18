import { json } from '@sveltejs/kit';
import { estadoDe, llamarApi, mensajeDe, seg } from '#lib/server/api.ts';
import type { RequestHandler } from './$types';

// Recibe un archivo del panel y lo pasa a delegado-api, que lo deja en su cola de ingesta.
// Contesta con el trabajo; el avance se consulta en ../trabajos/[trabajo].
export const POST: RequestHandler = async ({ params, request }) => {
	const datos = await request.formData();
	const archivo = datos.get('archivo');
	if (!(archivo instanceof File)) return json({ mensaje: 'No llegó ningún archivo.' }, { status: 400 });

	// El nombre viaja también como campo de texto: en el encabezado del archivo, un nombre
	// con acentos puede llegar mal decodificado al API; un campo de texto llega en UTF-8.
	const nombre = String(datos.get('nombre') ?? '') || archivo.name;
	const reenvio = new FormData();
	reenvio.append('archivo', archivo, archivo.name);
	reenvio.append('nombre', nombre);

	try {
		const respuesta = await llamarApi(`/bases/${seg(params.base)}/documentos`, { method: 'POST', body: reenvio });
		return json(await respuesta.json(), { status: 202 });
	} catch (e) {
		return json({ mensaje: mensajeDe(e) }, { status: estadoDe(e) });
	}
};
