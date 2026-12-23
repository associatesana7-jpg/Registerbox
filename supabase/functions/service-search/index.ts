import directory from '../_shared/directory.json' with { type: 'json' };
import { createFinder } from '../_shared/match-services.ts';

const search = createFinder(directory);
Deno.serve(request => {
  const query = new URL(request.url).searchParams.get('q')?.trim();
  return Response.json(query ? search(query) : [], { headers: {
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'public, max-age=300',
  } });
});
