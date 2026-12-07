import { usePathname } from 'expo-router';
import PdfWorkspace from './pdf-workspace.web';
import PdfAdvanced from './pdf-advanced.web';
import PdfConverter from './pdf-converter.web';
import { isAdvancedPdfAction } from '@/lib/pdf-tool-content';
import { PDF_TOOL_ROUTES, pdfToolPath } from '@/lib/pdf-tool-routes';
import type { ConversionMode } from '@/lib/file-converter.web';
export default function PdfToolPage({ id }: { id: string }) {
  const pathname = usePathname();
  // Native Stack can retain inactive web screens. Unmount their document
  // controls so files, global handlers and guide anchor IDs belong to one page.
  if (pathname !== pdfToolPath(id)) return null;
  const route = PDF_TOOL_ROUTES.find(item => item.id === id);
  if (!route) throw new Error('Unknown PDF tool.');
  if (route.kind === 'converter') return <PdfConverter initialMode={id as ConversionMode} />;
  if (id === 'split' || isAdvancedPdfAction(id)) return <PdfAdvanced initialTool={id} />;
  return <PdfWorkspace initialTool={id} />;
}
