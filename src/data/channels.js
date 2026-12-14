// Canales extraídos del frontend (dist) — mismos objetos que devuelve /channels del backend.
// Ordenados alfabéticamente por nombre.
//
// CDN LIVE TV (dinámicos): los canales de cdnlivetv.tv NO llevan token fijo en el
// stream — el backend resuelve el token fresco en cada sintonizada vía
// /tv/cdnlivetv/{canal}/{codigo} y entrega el stream por el /hls-proxy existente.
// CDN_API_BASE: déjalo vacío si el frontend se sirve desde el MISMO dominio que el
// backend (Northflank). Si el frontend vive en otro dominio (ej. Vercel), pon aquí
// la URL pública del backend, ej: "https://tu-servicio.northflank.app"
const CDN_API_BASE = "";

export const channels = [
  { id: 1, name: "ANALISTAS TV (EN INGLES)", status: "ACTIVO", ads: false, stream: "https://sportsgrid-plex.amagi.tv/playlist720p.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: false },
  { id: 2, name: "BEIN 1", status: "ACTIVO", ads: false, stream: "https://1nyaler.streamhostingcdn.top/stream/23/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: false },
  { id: 3, name: "BEIN SPORTS EXTRA Ñ (español)", status: "ACTIVO", ads: false, stream: "https://aegis-cloudfront-1.tubi.video/01f6c149-449b-4248-8bda-2278799205ec/playlist.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: false },
  { id: 4, name: "BEIN SPORTS XTRA (ingles)", status: "ACTIVO", ads: false, stream: "https://bein-beinxtrasports-firetv.amagi.tv/playlist.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 7, name: "CBS UEFA CHAMPIONS LEAGUE", status: "ACTIVO", ads: false, stream: "https://jmp2.uk/plu-65ea8b928145cb0008509426.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 8, name: "CLARO SPORTS", status: "ACTIVO", ads: false, stream: "https://d1seb4wyirpp71.cloudfront.net/live/75898381-5c0a-4506-8ce0-98959aed7356/live.isml/live-audio_0=96000-video=2000000.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: false },
  { id: 40, name: "CLARO SPORTS 2", status: "ACTIVO", ads: false, stream: "http://168.196.127.137:6001/play/a09d/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 9, name: "ESPN 1", status: "ACTIVO", ads: false, stream: "http://45.228.234.9:8000/play/a05c/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true, alternatives: ["http://138.59.177.78:9999/play/a003/index.m3u8", "http://190.61.47.54:8000/play/a004/index.m3u8"] },
  { id: 10, name: "ESPN 2", status: "ACTIVO", ads: false, stream: "http://45.228.234.9:8000/play/a05g/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true, alternatives: [{ url: "http://85.237.89.160:9590/usa-s/ESPN-2-HD/index.m3u8", label: "(INGLES)" }, "http://190.61.47.54:8000/play/a005/index.m3u8", "http://138.59.177.78:9999/play/a0lk/index.m3u8"] },
  { id: 12, name: "ESPN 4", status: "ACTIVO", ads: false, stream: "http://45.228.234.9:8000/play/a05j/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true, alternatives: ["http://138.59.177.78:9999/play/a0lw/index.m3u8", "http://190.61.47.54:8000/play/a02v/index.m3u8"] },
  { id: 36, name: "ESPN 5", status: "ACTIVO", ads: false, stream: "http://45.228.234.9:8000/play/a05m/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true, alternatives: ["http://168.228.44.241:9997/play/a091/index.m3u8", "http://138.59.177.78:9999/play/a0ko/index.m3u8", "http://190.61.47.54:8000/play/a00a/index.m3u8"] },
  { id: 37, name: "ESPN 6", status: "ACTIVO", ads: false, stream: "http://45.228.234.9:8000/play/a05i/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true, alternatives: ["http://168.228.44.241:9997/play/a01f/index.m3u8", "http://138.59.177.78:9999/play/a07y/index.m3u8", "http://190.61.47.54:8000/play/a00b/index.m3u8"] },
  { id: 13, name: "ESPN USA", status: "ACTIVO", ads: false, stream: "http://stream.bottledesk.net/6500/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: false, alternatives: [] },
  { id: 39, name: "EUROSPORT 2", status: "ACTIVO", ads: false, stream: "http://200.115.120.1:8000/play/ca119/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 14, name: "FOX DEPORTES (ESPAÑOL)", status: "ACTIVO", ads: false, stream: "http://23.237.104.106:8080/USA_FOX_DEPORTES/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: false },
  { id: 15, name: "FOX SPORTS", status: "ACTIVO", ads: false, stream: "https://jmp2.uk/plu-5a74b8e1e22a61737979c6bf.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 41, name: "FOX SPORTS 2", status: "ACTIVO", ads: false, stream: "http://200.115.120.1:8000/play/ca126/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 19, name: "GOLAZO NETWORK", status: "ACTIVO", ads: false, stream: "https://jmp2.uk/plu-63a0e33a45264d000850ed7e.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 21, name: "MOVISTAR DEPORTES", status: "ACTIVO", ads: false, stream: "https://7nyaler.streamhostingcdn.top/stream/18/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 22, name: "MOVISTAR LIGA DE DEPORTES", status: "ACTIVO", ads: false, stream: "https://7nyaler.streamhostingcdn.top/stream/36/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: false },
  { id: 24, name: "NBC SPORTS", status: "ACTIVO", ads: false, stream: "https://d4whmvwm0rdvi.cloudfront.net/10007/99993008/hls/master.m3u8?ads.xumo_channelId=99993008", type: "m3u8", geoRestriction: "USA", useProxy: true },
  { id: 25, name: "NFL CHANNEL", status: "ACTIVO", ads: false, stream: "https://jmp2.uk/plu-5ced7d5df64be98e07ed47b6.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 26, name: "NHL NETWORK", status: "ACTIVO", ads: false, stream: "https://nhl-firetv.amagi.tv/playlist.m3u8", type: "m3u8", geoRestriction: "USA", useProxy: true },
  { id: 51, name: "NYMSPORTS", status: "ACTIVO", ads: false, stream: "https://thm-it-roku.otteravision.com/thm/it/it.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 52, name: "SKY SPORTS NFL", status: "ACTIVO", ads: false, stream: "http://stream.bottledesk.net/p/AQNASgYGemc/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: false },
  { id: 28, name: "SKY SPORTS PREMIER LEAGUE", status: "ACTIVO", ads: false, stream: "http://stream.bottledesk.net/p/AAxBRQEBc2c/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: false },
  { id: 50, name: "STAR SPORTS 1", status: "ACTIVO", ads: false, stream: "http://41.205.93.154/STARSPORTS1/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: false },
  { id: 32, name: "TELEMUNDO DEPORTES", status: "ACTIVO", ads: false, stream: "https://d1rqgw5gocwo9i.cloudfront.net/manifest/3fec3e5cac39a52b2132f9c66c83dae043dc17d4/prod_default_xumo-nbcu-stitched/6a4c908e-7980-4fcb-93e3-584472a5f9a3/4.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: false },
  { id: 53, name: "TENNIS CHANNEL", status: "ACTIVO", ads: false, stream: "https://cdn-ue1-prod.tsv2.amagi.tv/linear/amg01444-tennischannelth-tennischannelnl-samsungnl/playlist.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 33, name: "TUDN", status: "ACTIVO", ads: false, stream: "http://200.115.120.1:8000/play/ca039/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: false },
  { id: 54, name: "ESPN 3", status: "ACTIVO", ads: false, stream: "http://45.228.234.9:8000/play/a05h/index.m3u8", alternatives: ["http://138.59.177.78:9999/play/a0n5/index.m3u8", "http://190.61.47.54:8000/play/a02u/index.m3u8"], type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 55, name: "TUDN MX", status: "ACTIVO", ads: false, stream: "http://45.228.234.9:8000/play/a040/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 56, name: "SKY SPORTS", status: "ACTIVO", ads: false, stream: "http://45.228.234.9:8000/play/a06b/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 57, name: "CANAL 4 (JUEGOS MLB)", status: "ACTIVO", ads: false, stream: "http://45.228.234.9:8000/play/a07r/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 58, name: "ESPN COLOMBIA", status: "ACTIVO", ads: false, stream: "http://38.252.215.33:8000/play/a024/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true, alternatives: [] },
  { id: 59, name: "ESPN HD", status: "ACTIVO", ads: false, stream: "http://45.228.234.9:8000/play/a05c/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true, alternatives: [] },
  { id: 60, name: "ESPN7", status: "ACTIVO", ads: false, stream: "http://190.61.47.54:8000/play/a033/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true, alternatives: ["http://181.224.255.210:8001/play/a0m5/index.m3u8"] },
  { id: 61, name: "DSPORTS 1", status: "ACTIVO", ads: false, stream: "https://xn--sixtyserver--b61q52a.up.railway.app/dash-proxy?url=https%3A%2F%2Fotte.cache.aiv-cdn.net%2Fiad-nitro%2Flive%2Fclients%2Fdash%2Fenc%2Fz5oyxzsxdk%2Fout%2Fv1%2F7695a0f64a0e424b973d5b09a2a3eb91%2Fcenc.mpd", type: "dash", geoRestriction: "NONE", useProxy: true, drm: { kid: "f836853d8eac19446ed9535f5fc568b1", key: "b3bc5ef00602b29abac7e482d3d9fbf3" }, alternatives: [] },
  { id: 10001, name: "BEIN SPORTS - AQ", status: "ACTIVO", ads: false, stream: "https://xn--sixtyserver--b61q52a.up.railway.app/dash-proxy?url=https%3A%2F%2Fotte.cache.aiv-cdn.net%2Fbom-nitro%2Flive%2Fclients%2Fdash%2Fenc%2Fghwcl6hv68%2Fout%2Fv1%2F83536910d8034e9b9895a20fbe1c1687%2Fcenc.mpd", type: "dash", geoRestriction: "NONE", useProxy: true, drm: { kid: "335dad778109954503dcbb21dc92015f", key: "24bfd75d436cbf73168a2a2dccd40281" }, alternatives: [] },
  { id: 10002, name: "TSN SPORTS - AQ", status: "ACTIVO", ads: false, stream: "https://xn--sixtyserver--b61q52a.up.railway.app/dash-proxy?url=https%3A%2F%2Fotte.cache.aiv-cdn.net%2Fbom-nitro%2Flive%2Fclients%2Fdash%2Fenc%2Fihys8nw4wv%2Fout%2Fv1%2Ffde190f369484bc6b6117cc16cd82a9f%2Fcenc.mpd", type: "dash", geoRestriction: "NONE", useProxy: true, drm: { kid: "abc5b2883121012850ebda05b528c5ec", key: "e5250924f4b738905f7163a0134587a7" }, alternatives: [] },
  { id: 10003, name: "ESPN DEPORTES - AQ", status: "ACTIVO", ads: false, stream: "https://xn--sixtyserver--b61q52a.up.railway.app/dash-proxy?url=https%3A%2F%2Fvi-cache02.atnicdn.com%2Flive%2Fedsche%2Fviya_espn_deportes_hd%2Fdash%2Fviya_espn_deportes_hd.mpd", type: "dash", geoRestriction: "NONE", useProxy: true, drm: { kid: "65cb9621899ef1b3815e01f9d441aa9f", key: "a4fa4d7cb0525057990cd5a34802b0e7" }, alternatives: [] },
  { id: 10004, name: "TNT SPORTS - AQ", status: "ACTIVO", ads: false, stream: "https://xn--sixtyserver--b61q52a.up.railway.app/dash-proxy?url=https%3A%2F%2Fotte.cache.aiv-cdn.net%2Fiad-nitro%2Flive%2Fclients%2Fdash%2Fenc%2Frhf2dwosdt%2Fout%2Fv1%2Fee550d2a68d846c797e6ce4de2e8b76d%2Fcenc.mpd", type: "dash", geoRestriction: "NONE", useProxy: true, drm: { kid: "69a5aa835a061ce64a630d1046727e40", key: "d02feac8a999bd06bf4059bf33411749" }, alternatives: [] },
  { id: 10005, name: "SKY SPORT PL - AQ", status: "ACTIVO", ads: false, stream: "https://xn--sixtyserver--b61q52a.up.railway.app/dash-proxy?url=https%3A%2F%2Fotte.live.fly.ww.aiv-cdn.net%2Fiad-nitro%2Flive%2Fclients%2Fdash%2Fenc%2Fqdbhkwig26%2Fout%2Fv1%2Fc3a69dfec0434abea00756cd73e749ff%2Fcenc.mpd", type: "dash", geoRestriction: "NONE", useProxy: true, drm: { kid: "1106fb025da5b31657618344099c6c14", key: "788284538616a73b56214e90196a6e0f" }, alternatives: [] },
  { id: 10006, name: "SKY TOP EVENT DE", status: "ACTIVO", ads: false, stream: "https://xn--sixtyserver--b61q52a.up.railway.app/dash-proxy?url=https%3A%2F%2Fotte.cache.aiv-cdn.net%2Fiad-nitro%2Flive%2Fclients%2Fdash%2Fenc%2Fttguqv2dus%2Fout%2Fv1%2F10e708fa029549e8807c7a35f4740adf%2Fcenc.mpd", type: "dash", geoRestriction: "NONE", useProxy: true, drm: { kid: "fa23a7c0d9c82f0c7b113506e202af8c", key: "a883237ef30932b731f71aa59a0805c0" }, alternatives: [] },
  { id: 62, name: "DSPORTS 2", status: "ACTIVO", ads: false, stream: "http://38.252.215.33:8000/play/a00r/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 63, name: "WIN+", status: "ACTIVO", ads: false, stream: "http://186.148.184.22:8000/play/a0ih/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true },
  { id: 64, name: "LALIGA TV", status: "ACTIVO", ads: false, stream: "http://190.61.101.11:7050/play/a04g/index.m3u8", type: "m3u8", geoRestriction: "NONE", useProxy: true, alternatives: ["http://186.33.61.182:8000/play/a05q/index.m3u8"] },
];


export default channels;
