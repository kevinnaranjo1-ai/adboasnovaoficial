import type { PagesContext } from '../../cloudflare/config';

// CORS para todas as rotas /api/* (permite o app Android/Capacitor e testes locais)
export const onRequest = async (context: PagesContext): Promise<Response> => {
  const origin = context.request.headers.get('Origin');
  const corsHeaders: Record<string, string> = {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept',
    'Vary': 'Origin'
  };

  if (context.request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  let response: Response;
  try {
    response = await context.next();
  } catch (err: any) {
    console.error('[API] Erro não tratado:', err?.message || err);
    response = new Response(JSON.stringify({ error: 'Erro interno' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const res = new Response(response.body, response);
  for (const [k, v] of Object.entries(corsHeaders)) res.headers.set(k, v);
  res.headers.set('Cache-Control', 'no-store');
  return res;
};
