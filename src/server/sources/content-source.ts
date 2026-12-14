/**
 * Contrato de una fuente de contenido. Para sumar una fuente nueva:
 * 1. Crear un archivo que implemente esta interfaz.
 * 2. Registrarla en `index.ts`.
 * 3. Agregar su fila en la tabla `sources` (el `slug` tiene que coincidir).
 */
export interface ContentSource {
  slug: string;
  fetch(input: SourceRequest): Promise<SourceMaterial>;
}

export interface SourceRequest {
  /** Categoría elegida, en inglés (slug). */
  category: string;
  /** Tema puntual pedido por el usuario, si lo hay. */
  topic?: string;
}

export interface SourceMaterial {
  /** De qué tiene que tratar el texto. */
  topic: string;
  /** Material real en el que basarse. Si no hay, el texto se escribe desde cero. */
  material?: string;
  /** Enlace al material original. */
  url?: string;
}
