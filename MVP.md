# Daily Bit — MVP (versión web)

## 1. Resumen y propuesta de valor

Aplicación web para aprender inglés (reading y listening) con mini textos personalizados. El usuario lee en el navegador, marca las palabras que no entiende y un agente de IA se las explica según el contexto. El sistema recuerda esas palabras y las preferencias del usuario, y las usa para adaptar los textos siguientes.

## 2. Qué demuestra el MVP

1. **RAG bien aplicado**: la memoria de cada usuario (preferencias y palabras que no entiende) se recupera y se usa para generar y recomendar contenido.
2. **Agente con contexto**: explica una palabra según la oración donde aparece y el nivel del usuario.
3. **Arquitectura modular**: categorías, fuentes de contenido y cola de tareas se pueden cambiar o ampliar sin reescribir el resto.

## 3. Alcance funcional

### 3.1 Onboarding y preferencias
- Registro e inicio de sesión.
- Onboarding: nivel de inglés y categorías de interés.
- El usuario puede cambiar estas preferencias en cualquier momento.
- Las categorías y las fuentes viven en tablas de la base de datos: agregar una nueva es agregar una fila (y, para una fuente, su módulo).

### 3.2 Biblioteca de textos
- El usuario busca textos ya creados: los generados para él y los públicos generados para otros usuarios.
- Búsqueda semántica (por significado) con filtros por categoría y nivel.
- Cada texto puede escucharse como audio (listening).

### 3.3 Lectura y palabras marcadas
- En el texto, el usuario marca una palabra o frase.
- El agente recibe la palabra, la oración donde aparece y el nivel del usuario, y devuelve: significado en ese contexto, traducción y un ejemplo.
- La palabra queda guardada en la memoria del usuario.
- El usuario ve su lista de palabras guardadas, con la explicación y el texto de origen.

### 3.4 Textos programados
- El usuario crea sus propias programaciones (por ejemplo: "lunes a viernes a las 8:00, un texto de tecnología").
- A la hora indicada, el sistema genera el texto y lo deja en su biblioteca.

## 4. Arquitectura y stack

| Capa | Tecnología | Nota |
|---|---|---|
| Aplicación | Next.js + TypeScript | Una sola app: interfaz web y API, con un módulo por dominio |
| Base de datos | PostgreSQL en Supabase | Datos relacionales + `pgvector` para embeddings |
| Autenticación | Supabase Auth | |
| Tareas programadas | Supabase Cron (`pg_cron`) | Llama cada minuto a la API para ejecutar las programaciones |
| IA: texto | OpenAI GPT-4o-mini | Generación de textos y agente de palabras |
| IA: embeddings | OpenAI `text-embedding-3-small` | Para el RAG y la búsqueda |
| IA: audio | OpenAI TTS | Audio de cada texto |

### Módulos del servidor

Viven dentro de la app Next.js, separados de la interfaz, para poder moverlos a un backend propio más adelante.

- `auth` — usuarios y sesión.
- `preferences` — nivel y categorías del usuario.
- `texts` — biblioteca, búsqueda y generación.
- `sources` — fuentes de contenido, cada una detrás de la misma interfaz (`ContentSource`).
- `memory` — RAG: guardar y recuperar la memoria del usuario.
- `word-agent` — explicación de palabras en contexto.
- `schedules` — programaciones del usuario y su ejecución.

## 5. RAG: memoria del usuario

**Qué se guarda (con embedding):**
- Palabras marcadas: palabra, oración de contexto, explicación, fecha.
- Preferencias: nivel y categorías.
- Textos: contenido, categoría, nivel.

**Cuándo se recupera:**
1. **Al generar un texto**: se buscan las palabras que el usuario no entiende y que tienen relación con el tema, y se incluyen en el texto nuevo para reforzarlas.
2. **Al buscar en la biblioteca**: búsqueda semántica sobre los textos existentes. Si ya hay un texto adecuado, se reutiliza en vez de generar otro.
3. **Al explicar una palabra**: el agente consulta si el usuario ya la marcó antes y en qué contexto.

## 6. Flujo de aprendizaje

1. Llega un texto nuevo: por una programación del usuario o porque lo pide.
2. El sistema recupera la memoria del usuario (RAG) y genera o elige el texto.
3. El usuario lee, escucha y marca palabras.
4. El agente explica cada palabra y la guarda en la memoria.
5. El siguiente texto se arma con esa memoria actualizada.

## 7. Diseño para escalar

- **Tareas programadas sin Redis**: las programaciones se guardan en PostgreSQL. Supabase Cron llama cada minuto a un endpoint de la app, que busca cuáles tocan y las ejecuta. Todo pasa por una interfaz `JobQueue`; más adelante se cambia la implementación por una cola dedicada sin tocar el resto.
- **Fuentes de contenido como módulos**: cada fuente implementa `ContentSource`. El MVP arranca con fuentes básicas (por ejemplo, texto generado por IA).
- **Categorías en datos, no en código**.
- **Proveedor de IA detrás de una interfaz**: se puede cambiar de modelo o de proveedor en un solo lugar.

## 8. Modelo de datos (resumen)

- `users` — perfil y nivel.
- `categories`, `sources` — catálogos.
- `user_categories` — preferencias del usuario.
- `texts` — contenido, categoría, nivel, fuente, autor, público o privado, audio, embedding.
- `user_words` — palabra, contexto, explicación, texto de origen, embedding.
- `schedules` — usuario, expresión cron, categoría, próxima ejecución.

## 9. Costos estimados (por usuario / mes)

Para una suscripción base de $3 USD:

- Infraestructura (Supabase y hosting): ~$0.10 a $0.30.
- IA (GPT-4o-mini, embeddings y TTS): ~$0.05 a $0.15.
- **Total: ~$0.15 a $0.45 USD por usuario al mes.**
