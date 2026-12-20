export function createAnswerFormatter(MarkdownIt) {
  const markdown = new MarkdownIt({ html: false, linkify: false, breaks: true });
  markdown.disable('image');
  markdown.validateLink = value => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password;
    } catch { return false; }
  };
  markdown.renderer.rules.link_open = (tokens, index, options, _env, renderer) => {
    tokens[index].attrSet('target', '_blank');
    tokens[index].attrSet('rel', 'noopener noreferrer');
    return renderer.renderToken(tokens, index, options);
  };
  for (const rule of ['heading_open', 'heading_close']) {
    markdown.renderer.rules[rule] = (tokens, index, options, _env, renderer) => {
      if (tokens[index].tag === 'h1') tokens[index].tag = 'h2';
      return renderer.renderToken(tokens, index, options);
    };
  }
  for (const rule of ['th_open', 'td_open']) {
    markdown.renderer.rules[rule] = (tokens, index, options, _env, renderer) => {
      const token = tokens[index];
      const styleIndex = token.attrIndex('style');
      if (styleIndex >= 0) {
        const alignment = token.attrGet('style').match(/^text-align:(center|right)$/)?.[1];
        token.attrs.splice(styleIndex, 1);
        if (alignment) token.attrJoin('class', 'align-' + alignment);
      }
      return renderer.renderToken(tokens, index, options);
    };
  }
  return text => markdown.render(typeof text === 'string' ? text : '');
}
