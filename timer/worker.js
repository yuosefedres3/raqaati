// مؤقّت الإشعارات (Cloudflare Worker اسمه raqaati-timer). كل ربع ساعة بيقول للموقع: شوف لمين حان الوقت.
// ما في أي سر، وما بيرد ع حدا من برّا. المواعيد نفسها بـ accounts/push.mjs
export default {
  async scheduled(event, env, ctx) {
    for (let i = 0; i < 40; i++) {
      const res = await fetch('https://raqaati.pages.dev/api/push/run', { method: 'POST' });
      const out = res.ok ? await res.json() : null;
      console.log(JSON.stringify({ at: 'timer', status: res.status, ...out }));
      if (!out?.more) break;
    }
  },
};
