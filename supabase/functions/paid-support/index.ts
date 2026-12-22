import { supportHandler } from '../_shared/paid-support.ts';

Deno.serve(supportHandler(Deno.env.toObject()));
