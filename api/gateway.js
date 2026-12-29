import { waitUntil } from '@vercel/functions';
import { demoProvider } from '../server/providers.js';
import { createPreviewCloud } from '../server/preview-cloud.js';
import { createPreviewHandler } from '../server/preview-http.js';

const cloud = createPreviewCloud({ demoProvider, background: waitUntil });
export default { fetch: createPreviewHandler({ demoProvider, cloud }) };
