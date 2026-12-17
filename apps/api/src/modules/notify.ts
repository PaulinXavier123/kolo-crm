import { q } from '../lib/db.js';
export async function notify(workspaceId: string, userId: string, title: string, body = '', link?: string) {
  await q('insert into notifications (workspace_id, user_id, title, body, link) values ($1,$2,$3,$4,$5)', [workspaceId, userId, title, body, link ?? null]);
}
