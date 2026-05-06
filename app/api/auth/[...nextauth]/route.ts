// app/api/auth/[...nextauth]/route.ts
//
// Auth.js handler — wires the GET/POST routes to NextAuth.

import { handlers } from '@/auth';

export const { GET, POST } = handlers;

export const runtime = 'nodejs';
