import type { ActionResult, SubmitFunction } from '$app/forms';

// La sesión de /admin vista desde el navegador. Cuando el candado (hooks.server.ts) rechaza algo
// porque la sesión venció, el panel no manda a la entrada: abre el modal de SesionVencida.svelte
// (en el layout de /admin), ahí se vuelve a escribir la contraseña y lo que estaba en pantalla
// sigue donde estaba: los archivos por subir, el texto escrito en un modal, etc.
// Solo se modifica en el navegador; en el servidor `vencida` siempre es false.

export const sesion = $state({ vencida: false });

// Lo que quedó en pausa por la sesión (subir archivos, seguir su avance) y se retoma al entrar.
const enPausa = new Set<() => void>();

/** La sesión venció: abre el modal. `alVolver` corre cuando se vuelva a entrar. */
export function sesionVencida(alVolver?: () => void) {
	if (alVolver) enPausa.add(alVolver);
	sesion.vencida = true;
}

/** Se volvió a entrar desde el modal: se cierra y se retoma lo que estaba en pausa. */
export function sesionRenovada() {
	sesion.vencida = false;
	const tareas = [...enPausa];
	enPausa.clear();
	for (const tarea of tareas) tarea();
}

/** ¿Sigue viva la sesión? Para preguntar antes de algo caro, como subir un archivo: con la sesión
 * vencida el servidor lo rechazaría, pero hasta después de recibirlo completo. Sin red contesta
 * que sí: el error se verá en lo que se intente después. */
export async function sesionViva(): Promise<boolean> {
	try {
		return (await fetch('/admin/sesion', { cache: 'no-store' })).status !== 401;
	} catch {
		return true;
	}
}

/** Para los use:enhance: si el resultado es el candado mandando a la entrada, abre el modal y
 * devuelve true. Entonces no hay que llamar a update(): navegaría a la entrada. */
export function vencioEn(result: ActionResult): boolean {
	if (result.type !== 'redirect' || new URL(result.location, location.href).pathname !== '/admin/entrar') return false;
	sesionVencida();
	return true;
}

/** El use:enhance de siempre, salvo que con la sesión vencida abre el modal en vez de navegar. */
export const conSesion: SubmitFunction = () => async ({ result, update }) => {
	if (!vencioEn(result)) await update();
};
