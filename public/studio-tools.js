// Shared Creative Studio tool catalog — imported by both the browser UI (public/studio.js) and the
// server gateway (server/preview-http.js validation + server/preview-cloud.js dispatch). Keep it
// dependency-free so it loads in the browser.
//
// Each tool maps to one Vidu API call (the `api` field), all of which are create-then-poll tasks
// polled at /ent/v2/tasks/{id}/creations (see server/vidu.js):
//   video     — animate one start image (img2video) or reference images (reference2video).
//   ads       — a product commercial from product images + a brief (reference2video).
//   dramaads  — a story-driven short ad from product images + a brief (Short Drama Ads template).
//   drama     — a cinematic scene from character/location images (reference2video).
//   shortplay — a multi-shot narrated drama from a title + script + character/scene assets
//               (one-click narrated drama / explain-comic).
//   avatar    — a talking character from one portrait + a script (reference2video, audio on).
//   mv        — a music video from images + an audio track (one-click AI-MV).
//   trending  — re-create a trending video with your product/characters (trending replicate);
//               needs a source-video upload, so it is gated until that pipeline ships.
//   edit      — transform an uploaded video (S3 Editing, offline) or a live camera (S3 Editing, real
//               time; see public/studio-live.js), with up to two reference images.
//   ecom      — paste a marketplace product link; there is no public API for the link scrape, so
//               it is shown but not wired.

export const studioToolOrder = Object.freeze([
  'video', 'ads', 'dramaads', 'drama', 'shortplay', 'avatar', 'mv', 'trending', 'edit', 'ecom',
]);

export const studioTools = Object.freeze({
  video: {
    id: 'video', name: 'Video', model: 'Morphly Video', sub: 'Image to video', icon: 'video', api: 'video',
    title: 'Generate a video', description: 'Animate an image or create a scene with reference media.',
    wired: true, maxImages: 7, resolutions: ['540p', '720p', '1080p', '2K', '4K'],
  },
  ads: {
    id: 'ads', name: 'Ads', model: 'Morphly Ads', sub: 'Product commercials', icon: 'ads', api: 'reference2video',
    title: 'Create an advertisement', description: 'Turn a product image and creative brief into a short commercial.',
    wired: true, maxImages: 7, resolutions: ['540p', '720p', '1080p'],
  },
  dramaads: {
    id: 'dramaads', name: 'Short Drama Ads', model: 'Morphly Drama Ads', sub: 'Story-driven ads', icon: 'ads', api: 'dramaads',
    title: 'Turn a story into a short ad', description: 'A narrative ad from your product images and a creative brief.',
    wired: true, maxImages: 7, resolutions: ['720p', '1080p'],
  },
  drama: {
    id: 'drama', name: 'Drama', model: 'Morphly Drama', sub: 'Cinematic stories', icon: 'drama', api: 'reference2video',
    title: 'Create a drama scene', description: 'Describe characters, dialogue and actions for a cinematic shot.',
    wired: true, maxImages: 7, resolutions: ['540p', '720p', '1080p'],
  },
  shortplay: {
    id: 'shortplay', name: 'Short Play', model: 'Morphly Short Play', sub: 'Narrated drama', icon: 'drama', api: 'narrated',
    title: 'Bring your story to the screen', description: 'A multi-shot narrated drama from a title, a script and your characters.',
    wired: true, maxImages: 14, resolutions: ['720p', '1080p'],
  },
  avatar: {
    id: 'avatar', name: 'Avatar', model: 'Morphly Avatar', sub: 'Talking characters', icon: 'avatar', api: 'reference2video',
    title: 'Create a talking avatar', description: 'Give a character a voice, a script and a performance direction.',
    wired: true, maxImages: 1, resolutions: ['540p', '720p', '1080p'],
  },
  mv: {
    id: 'mv', name: 'Music Video', model: 'Morphly MV', sub: 'Music videos', icon: 'mv', api: 'mv',
    title: 'Give your music a visual story', description: 'Turn images and an audio track into a music video.',
    wired: true, maxImages: 7, resolutions: ['540p', '720p', '1080p'],
  },
  trending: {
    id: 'trending', name: 'Trending Replicate', model: 'Morphly Trending', sub: 'Your own take', icon: 'trending', api: 'trending',
    title: 'A familiar idea. Your own take', description: 'Re-create a trending video with your product or characters.',
    wired: false, maxImages: 7, resolutions: ['540p', '720p', '1080p'],
  },
  edit: {
    id: 'edit', name: 'Video Edit', model: 'Morphly Edit', sub: 'Transform footage', icon: 'edit', api: 'edit',
    title: 'Edit a video', description: 'Transform a video or your live camera with a prompt and reference images.',
    wired: true, maxImages: 2, resolutions: ['720p', '1080p', '2K'],
  },
  ecom: {
    id: 'ecom', name: 'E-commerce', model: 'Morphly E-commerce', sub: 'Product link to ad', icon: 'ads', api: 'ecom',
    title: 'Turn a product link into an ad', description: 'Paste a marketplace product link and get an ad-ready video.',
    wired: false, maxImages: 0, resolutions: ['540p', '720p', '1080p'],
  },
});

// Tools that take 1..maxImages subject images and a prompt and run on the viduq4-preview video
// endpoints (per-second video pricing). The other wired tools have their own endpoints and pricing.
export const studioImageTools = Object.freeze(['video', 'ads', 'drama', 'avatar']);

// The id of a tool, or null. Used by the gateway to recognise a Creative Studio run.
export function studioTool(mode) {
  return Object.prototype.hasOwnProperty.call(studioTools, mode) ? studioTools[mode] : null;
}

// True for the video-endpoint tools (video/ads/drama/avatar), which share viduq4-preview pricing.
export function isStudioVideoTool(mode) {
  return studioImageTools.includes(mode);
}

// Which Vidu endpoint a video-tool run should call. Video uses img2video for a single start frame
// and reference2video when the user picks "Reference to video" or supplies several images; ads,
// drama and avatar are always reference-based.
export function studioEndpoint(mode, source, imageCount = 1) {
  const tool = studioTool(mode);
  if (!tool || !tool.wired || !isStudioVideoTool(mode)) return null;
  if (mode !== 'video') return 'reference2video';
  if (source === 'reference' || imageCount > 1) return 'reference2video';
  return 'img2video';
}
