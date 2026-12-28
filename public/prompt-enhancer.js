const promptLimit = 6000;

const guidanceByMode = {
  chat: 'Answer the request directly. Match any audience, tone, and format specified above. Use a concrete example if it helps.',
  reason: 'Identify the goal and constraints. Compare the relevant options and their trade-offs, then give a clear conclusion and note any important uncertainty.',
  code: 'State the expected result. Write the code, run it, test it with a realistic example, and report what was checked.',
  research: 'Prioritize recent, authoritative sources. Link the sources behind major claims, include relevant dates, and distinguish confirmed facts from uncertainty.',
};

export function enhancePrompt(draft, mode, previewTitle = '') {
  const request = draft.trim();
  if (!request) return draft;

  let heading = 'Request';
  let guidance = Object.hasOwn(guidanceByMode, mode) ? guidanceByMode[mode] : '';
  if (mode === 'build') {
    const title = previewTitle.replace(/\s+/g, ' ').trim().slice(0, 80);
    heading = title ? 'Requested revision for “' + title + '”' : 'Website brief';
    const professional = /\b(?:professional|corporate|commercial banking)\b/i.test(request) &&
      !/\b(?:less|avoid|not)\s+(?:a\s+)?(?:professional|corporate)\b/i.test(request);
    const design = professional
      ? 'Use the professional theme with restrained colors, readable typography, and consistent spacing.'
      : 'Follow the requested visual direction with readable typography, clear hierarchy, and consistent spacing.';
    guidance = [
      title ? 'Apply the change to the current page. Preserve the brand, audience, and content outside the requested changes.'
        : 'Build a focused single page for the requested audience. Organize the content into clear sections and include a relevant next step.',
      design,
      'Use concise, specific copy. Include charts only when the user asked for them and supplied figures. Leave out invented metrics and claims.',
    ].join('\n');
  }
  if (!guidance) return draft;
  const enhanced = heading + '\n' + request + '\n\nGuidance\n' + guidance;
  return enhanced.length <= promptLimit ? enhanced : draft;
}
