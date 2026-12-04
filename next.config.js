/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  
  // Standalone output for Hetzner/VPS deployment
  // Creates minimal server bundle in .next/standalone
  output: 'standalone',
  outputFileTracingRoot: __dirname,
  
  // Optimize for production
  poweredByHeader: false,
  compress: true,

  images: {
    unoptimized: true,
  },

  // Timestamped build id for standalone releases.
  generateBuildId: async () => {
    return 'build-' + Date.now()
  },

  experimental: {
    // Coding agents should nudge us about security upgrades rather than
    // feature releases: this app sits on a fixed submission deadline, so a
    // patch for an advisory is worth taking and a new feature line is not.
    agentUpgrade: 'security',
  },

  // Headers for security. CORS for /api/* is handled centrally in
  // proxy.ts (dynamic origin reflection + preflight handling), so we
  // deliberately do NOT set static Access-Control-* headers here — duplicate
  // or contradictory CORS headers make browsers reject the response.
  async headers() {
    const isDev = process.env.NODE_ENV !== 'production';
    const csp = [
      "default-src 'self'",
      // unsafe-inline for styles (CSS-in-JS/runtime styles); unsafe-eval only in dev for HMR.
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} blob: data: https://*.elevenlabs.io https://*.walletconnect.com`,
      "style-src 'self' 'unsafe-inline'",
      // ElevenLabs and AssemblyAI Voice Agent sessions (wss + https), the
      // house LiveKit room (wss://*.livekit.cloud; a self-hosted room adds its
      // own wss origin here), and same-origin API. Dev adds same-origin ws for
      // HMR — 'self' already covers wss on modern engines.
      `connect-src 'self' wss://*.elevenlabs.io https://*.elevenlabs.io wss://agents.assemblyai.com wss://*.livekit.cloud https://*.livekit.cloud https://*.privy.io wss://*.privy.io https://*.walletconnect.com wss://*.walletconnect.com https://*.base.org wss://*.base.org${isDev ? ' ws://localhost:*' : ''}`,
      "media-src 'self' blob:", // ConvAI audio + worklet buffers
      "worker-src 'self' blob:", // AudioWorklet / Three.js workers
      "img-src 'self' data: blob: https://*.walletconnect.com",
      "font-src 'self' data:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "frame-src https://auth.privy.io https://*.privy.io https://*.walletconnect.com", // Privy login modal iframe
    ].join('; ');
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
        ],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'microphone=(self), camera=(), geolocation=(), payment=()' },
        ],
      },
    ];
  },

  // Same-origin API proxy — the architectural fix for the CORS failures.
  //
  // Topology: the Vercel deployment is a pure frontend; the Hetzner VPS runs
  // the real API. Previously the browser called the VPS directly
  // (cross-origin), so any backend restart/proxy error surfaced as a CORS
  // failure with no response body for the UI to work with.
  //
  // When API_PROXY_TARGET is set (Vercel production only), the browser calls
  // its OWN origin at /api/* and the Next.js server forwards the request
  // server-to-server — no browser CORS at all, no preflight round-trips,
  // first-party cookies, and ad-blockers stop flagging the calls.
  //
  // beforeFiles makes the proxy take precedence over the local route handlers
  // (which only have real backing services on the VPS anyway). Leave
  // API_PROXY_TARGET unset on the VPS itself and in local dev.
  async rewrites() {
    const target = (process.env.API_PROXY_TARGET || '').replace(/\/+$/, '');
    return {
      beforeFiles: [
        ...(target ? [{ source: '/api/:path*', destination: `${target}/api/:path*` }] : []),
      ],
      afterFiles: [{ source: '/apple-after-hours', destination: '/apple-wire/letter.html' }],
    };
  },

  // Retired marketplace/directory/voice pages all fold back to Hetty's desk.
  // (Pages are deleted; this keeps any old bookmarks/external links from 404ing.)
  async redirects() {
    return [
      { source: '/admin/:path*', destination: '/', permanent: true },
      { source: '/broker/:id', destination: '/', permanent: true },
      { source: '/dashboard', destination: '/', permanent: true },
      { source: '/demo', destination: '/', permanent: true },
      { source: '/list-your-broker', destination: '/', permanent: true },
      { source: '/marketplace', destination: '/', permanent: true },
      { source: '/profile', destination: '/', permanent: true },
      { source: '/widget-probe', destination: '/', permanent: true },
    ];
  },

  // Privy ships optional Farcaster mini-app imports that are not installed;
  // resolve them to an empty module (the Turbopack equivalent of webpack's
  // IgnorePlugin — the imports are dynamic and wrapped in try/catch upstream).
  turbopack: {
    resolveAlias: {
      '@farcaster/mini-app-solana': './lib/empty-module.ts',
      '@farcaster/mini-app-wagmi-connector': './lib/empty-module.ts',
    },
  },
};

module.exports = nextConfig;
