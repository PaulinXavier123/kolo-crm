declare module '*.sql' { const sql: string; export default sql; }
// Fourni à l'exécution par Supabase (npm:hash-wasm) ; non installé localement.
declare module 'hash-wasm' {
  export function argon2id(o: { password: string; salt: Uint8Array; parallelism: number; iterations: number; memorySize: number; hashLength: number; outputType: 'encoded' }): Promise<string>;
  export function argon2Verify(o: { password: string; hash: string }): Promise<boolean>;
}
