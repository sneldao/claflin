import { createHmac } from 'node:crypto';

export type LivekitRole = 'host' | 'observer';

function base64url(input: Buffer): string {
  return input.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function mintLivekitToken(args: {
  apiKey: string;
  apiSecret: string;
  identity: string;
  room: string;
  role: LivekitRole;
  ttlSeconds?: number;
  nowSeconds?: number;
}): string {
  const ttl = args.ttlSeconds ?? 600;
  const now = args.nowSeconds ?? Math.floor(Date.now() / 1000);
  const canPublish = args.role === 'host';
  const header = base64url(Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payload = base64url(
    Buffer.from(
      JSON.stringify({
        iss: args.apiKey,
        sub: args.identity,
        iat: now,
        nbf: now,
        exp: now + ttl,
        video: {
          roomJoin: true,
          room: args.room,
          canPublish,
          canSubscribe: true,
          canPublishData: canPublish,
        },
      }),
    ),
  );
  const signature = base64url(createHmac('sha256', args.apiSecret).update(`${header}.${payload}`).digest());
  return `${header}.${payload}.${signature}`;
}
