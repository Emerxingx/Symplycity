/** CMS plain text may carry **bold** and *italic* runs (HOME-TRUST-1544); they render as <strong> and <em>, never as literal asterisks. */
export type TextRun = { kind: 'b' | 'i' | 't'; t: string };
export const textRuns = (text: string): TextRun[] =>
  text
    .split(/(\*\*[^*]+\*\*|\*[^*]+\*)/)
    .filter(Boolean)
    .map((t) =>
      t.startsWith('**')
        ? { kind: 'b', t: t.slice(2, -2) }
        : t.startsWith('*')
          ? { kind: 'i', t: t.slice(1, -1) }
          : { kind: 't', t },
    );
