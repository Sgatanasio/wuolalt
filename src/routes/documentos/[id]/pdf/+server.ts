import { pdfResponse } from '#lib/server/pdf-response.ts';
import type { RequestHandler } from './$types';

/** The PDF, to open in the browser. Previews are not downloads. */
export const GET: RequestHandler = ({ params }) => pdfResponse(params.id, 'inline');
