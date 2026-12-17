// Remplace le module natif « argon2 » sur Supabase (Deno) : même algorithme Argon2id, en WebAssembly.
// Les empreintes produites gardent le format standard ($argon2id$v=19$…), vérifiables par l'un ou l'autre.
import { argon2id as hashId, argon2Verify } from 'hash-wasm';

const argon2id = 2;
async function hash(password: string, o: { memoryCost?: number; timeCost?: number; parallelism?: number } = {}) {
  return hashId({ password, salt: crypto.getRandomValues(new Uint8Array(16)), parallelism: o.parallelism ?? 1, iterations: o.timeCost ?? 3,
    memorySize: o.memoryCost ?? 19456, hashLength: 32, outputType: 'encoded' });
}
const verify = (encoded: string, password: string) => argon2Verify({ password, hash: encoded });
export default { argon2id, hash, verify };
export { argon2id, hash, verify };
