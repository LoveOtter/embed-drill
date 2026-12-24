import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import plaintext from 'highlight.js/lib/languages/plaintext';
import katex from 'katex';
import { Marked } from 'marked';
import { useMemo } from 'react';

hljs.registerLanguage('c', c);
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('c++', cpp);
hljs.registerLanguage('text', plaintext);
hljs.registerLanguage('plaintext', plaintext);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sh', bash);

const markedInstance = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    code({ text, lang }) {
      const language = (lang || '').trim().toLowerCase();
      let highlighted: string;
      if (language && hljs.getLanguage(language)) {
        highlighted = hljs.highlight(text, { language }).value;
      } else {
        highlighted = hljs.highlight(text, { language: 'c' }).value;
      }
      const badge = language ? `<span class="sr-only">${language}</span>` : '';
      return `<pre>${badge}<code class="hljs language-${language || 'c'}">${highlighted}</code></pre>`;
    },
  },
});

function renderMathPlaceholders(input: string): { text: string; blocks: string[] } {
  const blocks: string[] = [];
  // Protect fenced and inline code from math substitution
  const codeSpans: string[] = [];
  let protectedText = input.replace(/```[\s\S]*?```|`[^`\n]+`/g, (m) => {
    const idx = codeSpans.push(m) - 1;
    return `@@CODE_SPAN_${idx}@@`;
  });

  // Display math $$...$$
  protectedText = protectedText.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr: string) => {
    try {
      const html = katex.renderToString(expr.trim(), { displayMode: true, throwOnError: false });
      const idx = blocks.push(html) - 1;
      return `@@MATH_BLK_${idx}@@`;
    } catch {
      return expr;
    }
  });

  // Inline math $...$
  protectedText = protectedText.replace(/(?<!\\)\$([^$\n]+?)\$/g, (_, expr: string) => {
    try {
      const html = katex.renderToString(expr.trim(), { displayMode: false, throwOnError: false });
      const idx = blocks.push(html) - 1;
      return `@@MATH_BLK_${idx}@@`;
    } catch {
      return expr;
    }
  });

  // Restore code spans
  protectedText = protectedText.replace(/@@CODE_SPAN_(\d+)@@/g, (_, i: string) => codeSpans[Number(i)]);
  return { text: protectedText, blocks };
}

export function renderSafeMarkdown(content: string): string {
  if (!content) return '';
  const { text, blocks } = renderMathPlaceholders(content);
  const rawHtml = markedInstance.parse(text) as string;
  const withMath = rawHtml.replace(/@@MATH_BLK_(\d+)@@/g, (_, i: string) => blocks[Number(i)] ?? '');
  return DOMPurify.sanitize(withMath, {
    USE_PROFILES: { html: true, mathMl: true, svg: true },
    ADD_ATTR: ['target', 'rel', 'aria-hidden', 'style'],
  });
}

export function MarkdownContent({
  content,
  className = '',
  inline = false,
}: {
  content: string;
  className?: string;
  inline?: boolean;
}) {
  const html = useMemo(() => renderSafeMarkdown(content), [content]);

  if (inline) {
    return (
      <span
        className={`ed-prose inline [&>p]:inline ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return <div className={`ed-prose ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
