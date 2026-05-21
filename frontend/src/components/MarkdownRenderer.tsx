import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Copy, Check } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  return (
    <div className="prose dark:prose-invert max-w-none text-sm md:text-base leading-relaxed text-gray-800 dark:text-gray-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Render tables beautifully
          table: ({ children }) => (
            <div className="overflow-x-auto my-4 rounded-lg border border-gray-200 dark:border-manoj-darkBorder">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-manoj-darkBorder">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-gray-100 dark:bg-manoj-darkCard text-gray-700 dark:text-gray-300">
              {children}
            </thead>
          ),
          tbody: ({ children }) => (
            <tbody className="divide-y divide-gray-200 dark:divide-manoj-darkBorder">
              {children}
            </tbody>
          ),
          tr: ({ children }) => (
            <tr className="hover:bg-gray-50 dark:hover:bg-manoj-darkCard/50 transition-colors">
              {children}
            </tr>
          ),
          th: ({ children }) => (
            <th className="px-4 py-2 text-left font-semibold text-xs tracking-wider uppercase border-b border-gray-200 dark:border-manoj-darkBorder">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-4 py-2 text-sm border-b border-gray-200 dark:border-manoj-darkBorder">
              {children}
            </td>
          ),
          // Custom code block rendering (editor look-and-feel)
          code: ({ className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || '');
            const language = match ? match[1] : '';
            const codeString = String(children).replace(/\n$/, '');
            const isInline = !match;

            if (isInline) {
              return (
                <code className="px-1.5 py-0.5 rounded bg-gray-150 dark:bg-manoj-darkBorder text-emerald-600 dark:text-emerald-400 font-mono text-sm font-medium" {...props}>
                  {children}
                </code>
              );
            }

            return <CodeBlock language={language} code={codeString} />;
          },
          // Custom heading styling
          h1: ({ children }) => <h1 className="text-xl md:text-2xl font-bold mt-6 mb-2 text-emerald-600 dark:text-emerald-400 border-b border-gray-100 dark:border-manoj-darkBorder pb-2">{children}</h1>,
          h2: ({ children }) => <h2 className="text-lg md:text-xl font-bold mt-5 mb-2 text-gray-950 dark:text-white">{children}</h2>,
          h3: ({ children }) => <h3 className="text-md md:text-lg font-semibold mt-4 mb-1 text-gray-900 dark:text-gray-100">{children}</h3>,
          // List styles
          ul: ({ children }) => <ul className="list-disc list-inside my-3 space-y-1 pl-2">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal list-inside my-3 space-y-1 pl-2">{children}</ol>,
          li: ({ children }) => <li className="text-sm md:text-base">{children}</li>,
          // Blockquote styles
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-emerald-500 pl-4 py-1 my-3 bg-emerald-50/50 dark:bg-emerald-950/20 text-gray-700 dark:text-gray-300 italic rounded-r">
              {children}
            </blockquote>
          ),
          // Paragraph margins
          p: ({ children }) => <p className="mb-3 whitespace-pre-wrap">{children}</p>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};

// Sub-component for rendering custom code blocks with Copy trigger
interface CodeBlockProps {
  language: string;
  code: string;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy code: ', err);
    }
  };

  return (
    <div className="my-5 overflow-hidden rounded-lg shadow-lg border border-gray-200 dark:border-neutral-800 bg-[#0d0d0d] font-mono text-xs md:text-sm">
      {/* Code Editor Header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-neutral-900 border-b border-neutral-800 text-neutral-400">
        <span className="font-semibold text-neutral-300 uppercase tracking-wider">{language || 'code'}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-emerald-400 transition-colors focus:outline-none"
          title="Copy Code"
        >
          {copied ? (
            <>
              <Check size={14} className="text-emerald-400 animate-pulse" />
              <span className="text-emerald-400">Copied!</span>
            </>
          ) : (
            <>
              <Copy size={14} />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      
      {/* Code Body */}
      <div className="p-4 overflow-x-auto text-[#e3e3e3] leading-relaxed select-text">
        <pre className="m-0 p-0 bg-transparent overflow-visible leading-5">
          <code className="bg-transparent p-0 m-0 text-inherit font-mono">{code}</code>
        </pre>
      </div>
    </div>
  );
};
