// Cloudflare Pages: كل /api/account/* بيوصل لهون. باقي الموقع ملفات ثابتة (public/_routes.json)
import { handle } from '../../../accounts/api.mjs';

export const onRequest = ({ request, env }) => handle(request, env);
