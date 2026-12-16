import { pdfResponse } from '#lib/server/pdf-response.ts';
import type { RequestHandler } from './$types';

/** The PDF, to save. */
export const GET: RequestHandler = ({ params }) => pdfResponse(params.id, 'attachment');
