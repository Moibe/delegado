import { fail, redirect } from '@sveltejs/kit';
import { abrirSesion, contrasenaCorrecta, esAdmin } from '#lib/server/admin.ts';
import type { Actions, PageServerLoad } from './$types';

// Si ya tienes sesión, la entrada no tiene nada que hacer: directo a /admin.
export const load: PageServerLoad = async ({ cookies }) => {
	if (await esAdmin(cookies)) redirect(303, '/admin');
};

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const datos = await request.formData();
		const intento = String(datos.get('contrasena') ?? '');

		if (!(await contrasenaCorrecta(intento))) {
			return fail(401, { error: 'Contraseña incorrecta.' });
		}

		await abrirSesion(cookies);
		redirect(303, '/admin');
	}
};
