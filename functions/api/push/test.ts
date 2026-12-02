import { getVapid, json, type PagesContext } from '../../../cloudflare/config';
import { sendWebPush } from '../../../cloudflare/webpush';

// O Cloudflare mantém a função viva por até ~30s depois da resposta (waitUntil).
const MAX_DELAY_SECONDS = 20;

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  let data: any;
  try {
    data = await context.request.json();
  } catch {
    return json({ error: 'JSON inválido' }, 400);
  }

  const {
    subscription,
    title = '🔔 Teste de Notificação - AD Boas Novas',
    body = 'As notificações push estão funcionando perfeitamente mesmo com o aplicativo fechado!',
    url = '/',
    delaySeconds = 0
  } = data || {};

  if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    return json({ error: 'Assinatura do dispositivo inválida' }, 400);
  }

  const payload = JSON.stringify({
    title,
    body,
    icon: '/logo.png',
    badge: '/logo.png',
    tag: `test-push-${Date.now()}`,
    url,
    timestamp: Date.now()
  });
  const vapid = getVapid(context.env);

  const sendPush = async () => {
    try {
      await sendWebPush(subscription, payload, vapid, { ttl: 300, urgency: 'high' });
      console.log('[WebPush] Push de teste enviado com sucesso!');
    } catch (err: any) {
      console.error('[WebPush] Falha ao enviar push de teste:', err?.statusCode || '', err?.message || err, err?.body || '');
      throw err;
    }
  };

  const delay = Math.min(Math.max(Number(delaySeconds) || 0, 0), MAX_DELAY_SECONDS);

  if (delay > 0) {
    context.waitUntil(
      new Promise((resolve) => setTimeout(resolve, delay * 1000)).then(sendPush).catch(() => {})
    );
    return json({
      success: true,
      message: `Notificação programada para daqui a ${delay} segundos! Feche o aplicativo agora no seu celular para testar.`
    });
  }

  try {
    await sendPush();
    return json({ success: true, message: 'Notificação de teste disparada com sucesso!' });
  } catch (err: any) {
    return json({ success: false, message: 'Falha ao enviar a notificação de teste.' }, 502);
  }
};
