/**
 * Lit une variable d'environnement obligatoire.
 * Le démarrage échoue si elle manque : aucun secret par défaut dans le code (CCT §6.2).
 */
export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(`Variable d'environnement manquante : ${name}`);
  }
  return value;
}
