import { json } from '../../cloudflare/config';

export const onRequestGet = async (): Promise<Response> =>
  json({ status: 'ok', runtime: 'cloudflare', time: new Date().toISOString() });
