import { getVapid, json, type PagesContext } from '../../../cloudflare/config';
import { sendWebPush, PushError, type PushSubscriptionJSON } from '../../../cloudflare/webpush';

// O plano gratuito do Cloudflare permite ~50 requisições externas por chamada.
// O app envia em lotes menores que isso (ver src/lib/pushSubscription.ts).
const MAX_PER_REQUEST = 45;

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  let data: any;
  try {
    data = await context.request.json();
  } catch {
    return json({ error: 'JSON inválido' }, 400);
  }

  const {
    title,
    body,
    url = '/',
    icon = '/logo.png',
    badge = '/logo.png',
    tag = `push-${Date.now()}`,
    category = 'geral',
    subscriptions = []
  } = data || {};

  if (!title || !body) {
    return json({ error: 'Título e mensagem são obrigatórios' }, 400);
  }

  if (!Array.isArray(subscriptions) || subscriptions.length === 0) {
    return json({
      success: true,
      message: 'Nenhuma assinatura de dispositivo informada.',
      sentCount: 0,
      failedCount: 0,
      expiredEndpoints: []
    });
  }

  if (subscriptions.length > MAX_PER_REQUEST) {
    return json({ error: `Máximo de ${MAX_PER_REQUEST} aparelhos por requisição` }, 413);
  }

  const payload = JSON.stringify({ title, body, icon, badge, tag, category, url, timestamp: Date.now() });
  const vapid = getVapid(context.env);

  const expiredEndpoints: string[] = [];
  let sentCount = 0;
  let failedCount = 0;

  await Promise.allSettled(
    subscriptions.map(async (sub: PushSubscriptionJSON) => {
      if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
        failedCount++;
        return;
      }
      try {
        await sendWebPush(
          { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
          payload,
          vapid,
          { ttl: 86400, urgency: 'high' }
        );
        sentCount++;
      } catch (err: any) {
        failedCount++;
        // 404/410 = aparelho desinstalou ou a inscrição expirou
        if (err instanceof PushError && (err.statusCode === 404 || err.statusCode === 410)) {
          expiredEndpoints.push(sub.endpoint);
        } else {
          console.warn('[WebPush] Falha ao enviar:', err?.statusCode || '', err?.message || err, err?.body || '');
        }
      }
    })
  );

  console.log(`[WebPush] Sucesso: ${sentCount}, Falhas: ${failedCount}, Expirados: ${expiredEndpoints.length}`);

  return json({
    success: true,
    total: subscriptions.length,
    sentCount,
    failedCount,
    expiredEndpoints
  });
};
