import routes from '@/data/pdf-routes.json';
export const PDF_TOOL_ROUTES = routes;
export function pdfToolPath(id: string) {
  const route = routes.find(item => item.id === id);
  if (!route) throw new Error(`Unknown PDF tool: ${id}`);
  return `/tools/${route.slug}`;
}
