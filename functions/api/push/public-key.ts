import { getVapid, json, type PagesContext } from '../../../cloudflare/config';

export const onRequestGet = async (context: PagesContext): Promise<Response> =>
  json({ publicKey: getVapid(context.env).publicKey });
