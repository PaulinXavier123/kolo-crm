import { pool } from '../lib/db.js';
import { seed } from './seed-core.js';

// Initialisation : organisation Kolo Brand Studio, 12 rôles système, administrateur principal.
// Avec --demo : jeu de données fictif pour la démonstration (aucune donnée réelle).
await seed({ demo: process.argv.includes('--demo') });
await pool.end();
