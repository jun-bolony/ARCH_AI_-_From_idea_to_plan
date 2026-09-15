// Renders assistant messages as formatted Markdown (headings, lists,
// code blocks, tables, blockquotes, links). Styled to match the dark MUI theme.
import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Box } from '@mui/material';

interface MarkdownContentProps {
  content: string;
}

function MarkdownContentComponent({ content }: MarkdownContentProps) {
  return (
    <Box
      sx={{
        wordBreak: 'break-word',
        // Paragraphs
        '& p': {
          margin: 0,
          marginBottom: 1,
          '&:last-child': { marginBottom: 0 },
        },
        // Headings
        '& h1, & h2, & h3, & h4, & h5, & h6': {
          marginTop: 2,
          marginBottom: 1,
          fontWeight: 600,
          lineHeight: 1.3,
          '&:first-of-type': { marginTop: 0 },
        },
        '& h1': { fontSize: '1.5rem' },
        '& h2': { fontSize: '1.3rem' },
        '& h3': { fontSize: '1.15rem' },
        '& h4, & h5, & h6': { fontSize: '1rem' },
        // Lists
        '& ul, & ol': {
          margin: 0,
          marginBottom: 1,
          paddingLeft: '1.5rem',
          '&:last-child': { marginBottom: 0 },
        },
        '& li': {
          marginBottom: 0.5,
          '&:last-child': { marginBottom: 0 },
        },
        '& li > p': {
          margin: 0,
        },
        // Inline code
        '& code': {
          fontFamily:
            'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
          fontSize: '0.875em',
          backgroundColor: 'rgba(255, 255, 255, 0.08)',
          padding: '2px 6px',
          borderRadius: '4px',
        },
        // Code blocks
        '& pre': {
          margin: 0,
          marginBottom: 1,
          padding: 1.5,
          backgroundColor: 'rgba(0, 0, 0, 0.35)',
          borderRadius: 1,
          overflowX: 'auto',
          '&:last-child': { marginBottom: 0 },
          '& code': {
            backgroundColor: 'transparent',
            padding: 0,
            borderRadius: 0,
            fontSize: '0.85em',
            lineHeight: 1.5,
          },
        },
        // Blockquotes
        '& blockquote': {
          margin: 0,
          marginBottom: 1,
          paddingLeft: 2,
          borderLeft: '4px solid',
          borderColor: 'divider',
          color: 'text.secondary',
          '&:last-child': { marginBottom: 0 },
          '& p': { marginBottom: 0.5 },
        },
        // Tables
        '& table': {
          borderCollapse: 'collapse',
          marginBottom: 1,
          width: '100%',
          fontSize: '0.9em',
          display: 'block',
          overflowX: 'auto',
          '&:last-child': { marginBottom: 0 },
        },
        '& th, & td': {
          border: '1px solid',
          borderColor: 'divider',
          padding: '6px 12px',
          textAlign: 'left',
          verticalAlign: 'top',
        },
        '& th': {
          backgroundColor: 'rgba(255, 255, 255, 0.05)',
          fontWeight: 600,
        },
        // Links
        '& a': {
          color: 'primary.light',
          textDecoration: 'underline',
          '&:hover': {
            textDecoration: 'none',
          },
        },
        // Horizontal rule
        '& hr': {
          border: 'none',
          borderTop: '1px solid',
          borderColor: 'divider',
          marginY: 2,
        },
        // Images
        '& img': {
          maxWidth: '100%',
          height: 'auto',
          borderRadius: 1,
        },
        // Strong / emphasis
        '& strong': { fontWeight: 700 },
        '& em': { fontStyle: 'italic' },
      }}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </Box>
  );
}

const MarkdownContent = memo(MarkdownContentComponent);

export default MarkdownContent;