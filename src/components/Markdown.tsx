import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { mentionify, targetFromHref } from '../utils/mentions'
import { MentionChip } from './MentionChip'

export function Markdown({ children }: { children: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children: linkChildren }) => {
            const target = href ? targetFromHref(href) : null
            if (target) return <MentionChip target={target} />
            return (
              <a href={href} target="_blank" rel="noreferrer">
                {linkChildren}
              </a>
            )
          },
        }}
      >
        {mentionify(children)}
      </ReactMarkdown>
    </div>
  )
}
