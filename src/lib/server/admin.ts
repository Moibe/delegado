import { dev } from '$app/env';
import { ADMIN_PASSWORD } from '$app/env/private';
import type { Cookies } from '@sveltejs/kit';

// Candado de /admin, simple como el de buzito: una sola contraseña (ADMIN_PASSWORD en el .env)
// y una cookie httpOnly al entrar. Sin base de datos ni usuarios.
//
// Diferencia con buzito: la cookie no lleva la contraseña sino `<vence>.<firma>`, una firma HMAC
// hecha con la contraseña. Quien vea la cookie no se lleva la contraseña, la sesión vence también
// del lado del servidor (no solo cuando el navegador la tira) y cambiar ADMIN_PASSWORD cierra
// todas las sesiones abiertas.
//
// Usa Web Crypto (`crypto.subtle`, global en Node) en vez de node:crypto: el proyecto no trae los
// tipos de Node y así no hace falta otra dependencia.

export const COOKIE_ADMIN = 'delegado_admin';
const DURACION_S = 60 * 60 * 8; // 8 horas
const OPCIONES_COOKIE = { path: '/admin', httpOnly: true, sameSite: 'lax', secure: !dev } as const;

const codificador = new TextEncoder();
let avisado = false;

// Falla cerrado: sin ADMIN_PASSWORD en producción nadie entra. 'delegado' es solo para `vite dev`.
function contrasena(): string | null {
	if (ADMIN_PASSWORD) return ADMIN_PASSWORD;
	if (dev) return 'delegado';
	if (!avisado) {
		console.warn('[delegado] ADMIN_PASSWORD no está configurada: /admin queda cerrado.');
		avisado = true;
	}
	return null;
}

const hex = (bytes: ArrayBuffer) =>
	Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');

async function firmar(clave: string, vence: number) {
	const llave = await crypto.subtle.importKey(
		'raw',
		codificador.encode(clave),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	return hex(await crypto.subtle.sign('HMAC', llave, codificador.encode(`delegado-admin:${vence}`)));
}

const resumen = async (texto: string) =>
	hex(await crypto.subtle.digest('SHA-256', codificador.encode(texto)));

// Comparación en tiempo constante: recorre todo aunque la diferencia esté al principio.
function iguales(a: string, b: string) {
	if (a.length !== b.length) return false;
	let diferencia = 0;
	for (let i = 0; i < a.length; i++) diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diferencia === 0;
}

export async function contrasenaCorrecta(intento: string): Promise<boolean> {
	const clave = contrasena();
	// Se comparan los resúmenes y no los textos: miden lo mismo sea cual sea la contraseña.
	return clave !== null && iguales(await resumen(intento), await resumen(clave));
}

export async function esAdmin(cookies: Cookies): Promise<boolean> {
	const clave = contrasena();
	const valor = cookies.get(COOKIE_ADMIN);
	if (clave === null || !valor) return false;

	const [textoVence, firma = ''] = valor.split('.');
	const vence = Number(textoVence);
	if (!Number.isInteger(vence) || vence <= Date.now() / 1000) return false;
	return iguales(firma, await firmar(clave, vence));
}

export async function abrirSesion(cookies: Cookies) {
	const clave = contrasena();
	if (clave === null) return;
	const vence = Math.floor(Date.now() / 1000) + DURACION_S;
	cookies.set(COOKIE_ADMIN, `${vence}.${await firmar(clave, vence)}`, {
		...OPCIONES_COOKIE,
		maxAge: DURACION_S
	});
}

// Mismas opciones que al ponerla: con otro `path` o `secure` el navegador ignora el borrado.
export function cerrarSesion(cookies: Cookies) {
	cookies.delete(COOKIE_ADMIN, OPCIONES_COOKIE);
}
