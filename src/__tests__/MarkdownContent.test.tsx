import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MarkdownContent } from '../components/MarkdownContent';

describe('MarkdownContent', () => {
  it('preserves C header angle brackets inside fenced code blocks with syntax highlighting', () => {
    const md = '```c\n#include <stdio.h>\nint main(void) { return 0; }\n```';
    const { container } = render(<MarkdownContent content={md} />);
    const codeEl = container.querySelector('pre code');
    expect(codeEl).not.toBeNull();
    expect(codeEl?.textContent).toContain('#include <stdio.h>');
    expect(codeEl?.innerHTML).toContain('hljs-');
  });

  it('strips XSS script tags and inline event handlers via DOMPurify (Review Focus #5)', () => {
    const md = '安全文本 <script>window.__xss=1</script><img src="x" onerror="alert(1)" />';
    const { container } = render(<MarkdownContent content={md} />);
    expect(screen.getByText(/安全文本/)).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
    const img = container.querySelector('img');
    expect(img?.getAttribute('onerror')).toBeNull();
  });

  it('renders inline KaTeX math expressions cleanly without raw dollar signs', () => {
    const md = '计算得 $V_1 = 6.53\\text{ V}$，截止频率 $f_c = \\frac{1}{2\\pi RC}$。';
    const { container } = render(<MarkdownContent content={md} />);
    expect(container.querySelector('.katex')).not.toBeNull();
    expect(container.textContent).not.toContain('$V_1');
  });
});
