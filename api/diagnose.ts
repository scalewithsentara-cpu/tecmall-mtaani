import { handleDiagnose } from '../server/diagnostics/handler.js';

// Vercel Function (Node.js runtime). Gemini can take a while with photos.
export const maxDuration = 60;

export function POST(request: Request): Promise<Response> {
  return handleDiagnose(request);
}
