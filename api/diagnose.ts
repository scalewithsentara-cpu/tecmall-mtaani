import { handleDiagnose } from '../server/diagnostics/handler.js';
import { handleShare } from '../server/diagnostics/share.js';

// Vercel Function (Node.js runtime). The AI can take a while with photos.
export const maxDuration = 60;

export function POST(request: Request): Promise<Response> {
  return handleDiagnose(request);
}

// Sharing an answer lives here too, to stay within Vercel's limit on functions.
export function PUT(request: Request): Promise<Response> {
  return handleShare(request);
}

export function DELETE(request: Request): Promise<Response> {
  return handleShare(request);
}
