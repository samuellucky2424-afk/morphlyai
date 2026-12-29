// Shared Creative Studio tool catalog — imported by both the browser UI (public/studio.js) and the
// server gateway (server/preview-http.js validation + server/preview-cloud.js dispatch). Keep it
// dependency-free so it loads in the browser.
//
// Every tool runs on Vidu's viduq4-preview model (see server/vidu.js). They differ in which Vidu
// endpoint they call and how the prompt is framed:
//   video  — animate one start image (img2video) or reference images (reference2video).
//   ads    — a product commercial from product images + a brief (reference2video).
//   drama  — a cinematic scene from character/location images (reference2video).
//   avatar — a talking character from one portrait + a script (reference2video, audio on). True
//            lip-sync / uploaded-voice needs Vidu S3 real-time streaming, which the async job model
//            can't drive, so the "upload audio" speech source is gated in the UI.
//   edit   — transform existing footage. Vidu only offers this via S3 real-time streaming (no async
//            endpoint), so it is shown in the UI but not wired: wired=false.

export const studioToolOrder = Object.freeze(['video', 'ads', 'drama', 'avatar', 'edit']);

export const studioTools = Object.freeze({
  video: {
    id: 'video', name: 'Video', model: 'Morphly Video', sub: 'Image to video', icon: 'video',
    title: 'Generate a video', description: 'Animate an image or create a scene with reference media.',
    wired: true, maxImages: 7, resolutions: ['540p', '720p', '1080p', '2K', '4K'],
  },
  ads: {
    id: 'ads', name: 'Ads', model: 'Morphly Ads', sub: 'Product commercials', icon: 'ads',
    title: 'Create an advertisement', description: 'Turn a product image and creative brief into a short commercial.',
    wired: true, endpoint: 'reference2video', maxImages: 7, resolutions: ['540p', '720p', '1080p'],
  },
  drama: {
    id: 'drama', name: 'Drama', model: 'Morphly Drama', sub: 'Cinematic stories', icon: 'drama',
    title: 'Create a drama scene', description: 'Describe characters, dialogue and actions for a cinematic shot.',
    wired: true, endpoint: 'reference2video', maxImages: 7, resolutions: ['540p', '720p', '1080p'],
  },
  avatar: {
    id: 'avatar', name: 'Avatar', model: 'Morphly Avatar', sub: 'Talking characters', icon: 'avatar',
    title: 'Create a talking avatar', description: 'Give a character a voice, a script and a performance direction.',
    wired: true, endpoint: 'reference2video', maxImages: 1, resolutions: ['540p', '720p', '1080p'],
  },
  edit: {
    id: 'edit', name: 'Video Edit', model: 'Morphly Edit', sub: 'Transform footage', icon: 'edit',
    title: 'Edit a video', description: 'Transform an existing video with a prompt and reference image.',
    wired: false, maxImages: 2, resolutions: ['540p', '720p', '1080p'],
  },
});

// The id of a tool, or null. Used by the gateway to recognise a Creative Studio run.
export function studioTool(mode) {
  return Object.prototype.hasOwnProperty.call(studioTools, mode) ? studioTools[mode] : null;
}

// Which Vidu endpoint a run should call. Video uses img2video for a single start frame and
// reference2video when the user picks "Reference to video" or supplies several images; the other
// tools are reference-based.
export function studioEndpoint(mode, source, imageCount = 1) {
  const tool = studioTool(mode);
  if (!tool || !tool.wired) return null;
  if (tool.endpoint) return tool.endpoint;
  // video
  if (source === 'reference' || imageCount > 1) return 'reference2video';
  return 'img2video';
}
