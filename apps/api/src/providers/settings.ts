import { one } from '../lib/db.js';
import { decrypt } from '../lib/crypto.js';
import { cached } from '../lib/redis.js';

// Configuration d'un connecteur : d'abord la configuration chiffrée en base (Intégrations), sinon les variables d'environnement.
export async function providerConfig(workspaceId: string, provider: string): Promise<Record<string, string> | null> {
  return cached(`intg:${workspaceId}:${provider}`, 60, async () => {
    const row = await one<{ config_encrypted: string | null; status: string }>(
      'select config_encrypted, status from integrations where workspace_id=$1 and provider=$2', [workspaceId, provider]);
    if (row?.config_encrypted && row.status !== 'disabled') return JSON.parse(decrypt(row.config_encrypted));
    return null;
  });
}
