import { redirect } from '@sveltejs/kit';
import { cerrarSesion } from '#lib/server/admin.ts';
import type { RequestHandler } from './$types';

// POST y no un enlace: así otra página no puede sacarte con un <img src="/admin/salir">.
export const POST: RequestHandler = ({ cookies }) => {
	cerrarSesion(cookies);
	redirect(303, '/admin/entrar');
};
