// Cloudflare Pages: «ابعتلنا لعبتك» (/api/send/*)
import { handle } from '../../../accounts/send.mjs';

export const onRequest = ({ request, env }) => handle(request, env);
