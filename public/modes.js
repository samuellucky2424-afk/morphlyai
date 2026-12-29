export const modes = {
  chat: { label: 'Chat', icon: 'chat', placeholder: 'Ask anything', reserve: 20, charge: 8, model: 'Morphly Chat' },
  reason: { label: 'Deep Reasoning', short: 'Reason', icon: 'reason', placeholder: 'Give me a problem to work through', reserve: 40, charge: 22, model: 'Morphly Reason' },
  build: { label: 'Build', icon: 'build', placeholder: 'Describe the site you want', reserve: 52, charge: 40, model: 'Morphly Build' },
  code: { label: 'Code', icon: 'code', placeholder: 'Describe what to write, run or fix', reserve: 78, charge: 60, model: 'Morphly Code', limited: true },
  research: { label: 'Web Research', short: 'Research', icon: 'globe', placeholder: 'What would you like to research?', reserve: 30, charge: 18, model: 'Morphly Research' },
  video: { label: 'Creative Studio', short: 'Studio', icon: 'video', placeholder: 'Describe how your image should move', reserve: 476, charge: 67, model: 'Morphly Video', studio: true },
  templates: { label: 'Templates', icon: 'templates' },
};

export const samplePrompt = 'Build a one-page website for a coastal cafe called Northwind';

export const researchModes = Object.freeze({
  web: 'Web Search',
  deep: 'Deep Research',
  tor: 'Dark Web Research',
});

export const researchStages = Object.freeze({
  preparing: 'Preparing research…',
  connecting: 'Connecting to search provider…',
  searching: 'Searching sources…',
  reading: 'Reading results…',
  verifying: 'Verifying information…',
  generating: 'Generating response…',
  completed: 'Research completed',
  failed: 'Research failed',
});

export const suggestions = [
  { mode: 'chat', label: 'How credits are counted', prompt: 'How are credits counted?' },
  { mode: 'reason', label: 'Host a model or call an API?', prompt: 'Help me decide whether to host a model or call an API.' },
  { mode: 'build', label: 'A site for a coastal cafe', prompt: samplePrompt },
  { mode: 'research', label: 'Serving a GGUF on a GPU', prompt: 'Research how to serve a GGUF model on a GPU.' },
];

export const templates = [
  { mode: 'build', title: 'Coastal café', detail: 'A one-page site with a short menu.', prompt: samplePrompt },
  { mode: 'build', title: 'Studio portfolio', detail: 'Introduce a studio and its selected work.', prompt: 'Build a one-page portfolio for a design studio called Fieldwork' },
  { mode: 'reason', title: 'Make a decision', detail: 'Compare options and their trade-offs.', prompt: 'Help me decide whether to host a model or call an API.' },
  { mode: 'research', title: 'Research brief', detail: 'Outline what to look up and where to start.', prompt: 'Research how to serve a GGUF model on a GPU.' },
  { mode: 'chat', title: 'Get unstuck', detail: 'Find a practical first step for an idea.', prompt: 'Help me turn my idea into three practical first steps.' },
];
