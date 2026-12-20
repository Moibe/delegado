// Lo que devuelve delegado-api (ver delegado-api/main.py y rag.py).

export type Base = {
	id: string;
	nombre: string;
	modelo_embedding: string;
	chunk_size: number;
	creada: string | null;
	documentos: number;
	fragmentos: number;
	principal: boolean; // la que contesta en la página principal
};

export type Documento = {
	nombre: string;
	fragmentos: number;
	paginas: number | null;
	paginas_ocr: number;
	origen: 'archivo' | 'texto' | null;
	tamano_bytes: number | null;
	subido: string | null;
};

export type EstadoTrabajo = 'en_cola' | 'procesando' | 'listo' | 'duplicado' | 'error';

export type Trabajo = {
	id: string;
	base: string;
	documento: string;
	estado: EstadoTrabajo;
	mensaje: string;
	resultado: Record<string, unknown> | null;
	creado: number;
	terminado: number | null;
};

export type EstadoApi = {
	openai: boolean;
	openai_keys: { principal: boolean; respaldo: boolean }; // configuradas o no; nunca el valor
	ocr: { tesseract: string | null; idiomas: string[]; poppler: boolean; disponible: boolean };
	modelos_embedding: string[];
	modelo_embedding_default: string;
	chunk: { min: number; max: number; default: number };
	extensiones: string[];
	tamano_max_bytes: number;
};

export type Resultado = {
	documento: string;
	pagina: number | null;
	pagina_fin: number | null; // si el fragmento cruza de página
	ocr: boolean;
	similitud: number;
	texto: string;
};

export type ElementoHistorial = {
	base: string;
	base_nombre: string;
	base_activa: boolean;
	documento: string;
	activo: boolean;
	tamano_bytes: number;
	modificado: string;
};

// La respuesta de la portada llega en streaming, una línea JSON por evento (ver /preguntar).
export type Fuente = { documento: string; pagina: number | null; pagina_fin: number | null };

/** Un turno ya contestado: lo que se manda como historial para las preguntas de seguimiento. */
export type TurnoPrevio = { pregunta: string; respuesta: string };

// Cuánto historial viaja con cada pregunta: la página lo recorta así antes de mandarlo y
// /preguntar lo vuelve a recortar igual. El API usa los mismos 4 turnos y solo 3,000 caracteres
// de cada respuesta (con más le marca al modelo que va recortada).
export const HISTORIAL_TURNOS = 4;
export const HISTORIAL_RESPUESTA_MAX = 6000;

export type EventoRespuesta =
	| { tipo: 'fuentes'; fuentes: Fuente[]; consulta?: string } // consulta: con qué se buscó
	| { tipo: 'texto'; texto: string }
	| { tipo: 'aviso'; mensaje: string }
	| { tipo: 'error'; mensaje: string }
	| { tipo: 'fin' };
