// Sur Supabase, ni Redis ni BullMQ : files de tâches et valeurs temporaires sont en base (QUEUE_DRIVER=postgres).
export class Redis { constructor() { throw new Error('Redis non disponible sur cet hébergement'); } }
export class Queue { constructor() { throw new Error('BullMQ non disponible sur cet hébergement'); } }
export class Worker { constructor() { throw new Error('BullMQ non disponible sur cet hébergement'); } }
export default Redis;
