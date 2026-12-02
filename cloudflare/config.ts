import type { VapidConfig } from './webpush';

/**
 * Variáveis de ambiente do Cloudflare Pages
 * (Painel Cloudflare → Workers & Pages → projeto → Settings → Variables and Secrets).
 */
export interface Env {
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
}

/** Tipo mínimo do contexto de uma Pages Function (evita depender de @cloudflare/workers-types). */
export interface PagesContext {
  request: Request;
  env: Env;
  waitUntil: (promise: Promise<unknown>) => void;
  next: () => Promise<Response>;
}

// Mesmas chaves que o servidor antigo (server.ts / Render) usava, para que os aparelhos
// já inscritos continuem recebendo. Recomenda-se configurar VAPID_PRIVATE_KEY como secret
// no Cloudflare e trocar as chaves no futuro, pois estas estão públicas no repositório.
const DEFAULT_PUBLIC = 'BECPa8laam2Gd7V0BCBuSLS1llLKl5BdFuV5VftiQMQ8bBroU3yior4pFOdXdku5mpv6uG44oqqkt6DOzwAkx18';
const DEFAULT_PRIVATE = 'pIYv38fqE1Etc-kRs0C2naBj-HIJgFysuSC94Zu_0t8';
const DEFAULT_SUBJECT = 'mailto:ieadtc.boasnovas@gmail.com';

export function getVapid(env: Env): VapidConfig {
  return {
    publicKey: env.VAPID_PUBLIC_KEY || DEFAULT_PUBLIC,
    privateKey: env.VAPID_PRIVATE_KEY || DEFAULT_PRIVATE,
    subject: env.VAPID_SUBJECT || DEFAULT_SUBJECT
  };
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}
