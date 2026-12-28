// Never cache applications, admin sessions or member cards.
self.addEventListener('fetch',event=>{
  if(event.request.mode !== 'navigate' || new URL(event.request.url).origin !== self.location.origin) return
  event.respondWith(fetch(event.request).catch(()=>new Response(
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>CardMaker</title><body style="background:#050507;color:white;font:18px system-ui;margin:12%"><h1>CardMaker</h1><p>Connect to the internet to load your latest applications.</p><a style="color:#90a9ff" href="">Try again</a></body>',
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'},status:503}
  )))
})
