/**
 * Cola de tareas. El resto de la app solo llama a `jobQueue.enqueue(...)`.
 *
 * Hoy la implementación ejecuta la tarea en el momento (sin Redis).
 * Para escalar, se reemplaza `InlineJobQueue` por una implementación con una cola
 * dedicada (por ejemplo BullMQ) que respete esta misma interfaz, y un proceso
 * aparte que consuma las tareas. Nada más cambia.
 */
export interface Job {
  name: string;
  payload: Record<string, unknown>;
}

export type JobHandler = (payload: Record<string, unknown>) => Promise<void>;

export interface JobQueue {
  register(name: string, handler: JobHandler): void;
  enqueue(job: Job): Promise<void>;
}

class InlineJobQueue implements JobQueue {
  private handlers = new Map<string, JobHandler>();

  register(name: string, handler: JobHandler) {
    this.handlers.set(name, handler);
  }

  async enqueue(job: Job) {
    const handler = this.handlers.get(job.name);
    if (!handler) throw new Error(`No hay un handler para la tarea "${job.name}"`);
    try {
      await handler(job.payload);
    } catch (error) {
      console.error(`Falló la tarea "${job.name}"`, error);
    }
  }
}

export const jobQueue: JobQueue = new InlineJobQueue();
