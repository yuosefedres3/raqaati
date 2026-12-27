// Cloudflare Pages: التذكير اليومي (/api/push/*)
import { handle } from '../../../accounts/push.mjs';

export const onRequest = ({ request, env }) => handle(request, env);
