"use client";
import React, { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// discord-style subset: **b** *i* _i_ __u__ ~~s~~ `code` ```block``` ||spoiler|| > quote, bare urls

type Ctx = { preview: boolean; key: { n: number } };

const Spoiler = ({ children }: { children: ReactNode }) => {
  const [shown, setShown] = useState(false);
  return (
    <span
      role="button"
      tabIndex={shown ? -1 : 0}
      aria-label={shown ? undefined : "Spoiler, click to reveal"}
      onClick={(e) => { if (!shown) { e.stopPropagation(); setShown(true); } }}
      onKeyDown={(e) => { if (!shown && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setShown(true); } }}
      className={cn(
        "rounded px-0.5 transition-colors",
        shown ? "bg-black/10 dark:bg-white/10" : "cursor-pointer bg-[#1e1f22] text-transparent select-none [&_*]:invisible"
      )}
    >
      {children}
    </span>
  );
};

const PreviewSpoiler = ({ children }: { children: ReactNode }) => (
  <span className="rounded px-0.5 bg-[#1e1f22] text-transparent select-none [&_*]:invisible">{children}</span>
);

const RULES: { re: RegExp; render: (m: RegExpExecArray, ctx: Ctx) => ReactNode }[] = [
  { re: /\\([*_~`|\\>])/y, render: (m) => m[1] },
  { re: /`([^`\n]+)`/y, render: (m, c) => <code key={c.key.n++} className="rounded px-1 py-px text-[0.85em] font-mono bg-black/[0.06] dark:bg-[#1e1f22]">{m[1]}</code> },
  {
    re: /\|\|([\s\S]+?)\|\|/y,
    render: (m, c) => {
      const Comp = c.preview ? PreviewSpoiler : Spoiler;
      return <Comp key={c.key.n++}>{parseInline(m[1], c)}</Comp>;
    },
  },
  // (?!\*) on close so ***x*** -> bold(italic(x))
  { re: /\*\*(?=\S)([\s\S]+?)\*\*(?!\*)/y, render: (m, c) => <strong key={c.key.n++} className="font-bold">{parseInline(m[1], c)}</strong> },
  { re: /__(?=\S)([\s\S]+?)__(?!_)/y, render: (m, c) => <u key={c.key.n++}>{parseInline(m[1], c)}</u> },
  { re: /~~(?=\S)([\s\S]+?)~~/y, render: (m, c) => <s key={c.key.n++}>{parseInline(m[1], c)}</s> },
  { re: /\*(?![\s*])([\s\S]*?\S)\*(?!\*)/y, render: (m, c) => <em key={c.key.n++}>{parseInline(m[1], c)}</em> },
  // word boundaries so snake_case stays literal
  { re: /(?<![\p{L}\p{N}])_(?![\s_])([\s\S]*?\S)_(?![_\p{L}\p{N}])/uy, render: (m, c) => <em key={c.key.n++}>{parseInline(m[1], c)}</em> },
  {
    // trailing punctuation stays outside the link
    re: /https?:\/\/[^\s<]*[^\s<.,:;"')\]!?*_~|]/y,
    render: (m, c) =>
      c.preview ? m[0] : (
        <a
          key={c.key.n++}
          href={m[0]}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="text-[#006ce7] dark:text-[#00a8fc] hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {m[0]}
        </a>
      ),
  },
];

function parseInline(text: string, ctx: Ctx): ReactNode[] {
  const out: ReactNode[] = [];
  let buf = "";
  let i = 0;
  outer: while (i < text.length) {
    for (const rule of RULES) {
      rule.re.lastIndex = i;
      const m = rule.re.exec(text);
      if (!m) continue;
      if (buf) { out.push(buf); buf = ""; }
      out.push(rule.render(m, ctx));
      i += m[0].length;
      continue outer;
    }
    buf += text[i++];
  }
  if (buf) out.push(buf);
  return out;
}

type Block = { kind: "text" | "quote" | "code"; text: string };

function splitBlocks(src: string): Block[] {
  const blocks: Block[] = [];
  const fence = /```(?:[\w+-]+\n)?\n?([\s\S]*?)\n?```/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const pushProse = (s: string) => {
    // group consecutive "> " lines into one quote
    let cur: Block | null = null;
    for (const line of s.split("\n")) {
      const q = /^>\s(.*)$/.exec(line) ?? (line === ">" ? [line, ""] : null);
      const kind = q ? "quote" : "text";
      const val = q ? q[1] : line;
      if (cur && cur.kind === kind) cur.text += "\n" + val;
      else { cur = { kind, text: val }; blocks.push(cur); }
    }
  };
  while ((m = fence.exec(src))) {
    pushProse(src.slice(last, m.index).replace(/\n$/, ""));
    blocks.push({ kind: "code", text: m[1] });
    last = fence.lastIndex;
    if (src[last] === "\n") last++;
  }
  pushProse(src.slice(last));
  return blocks;
}

export const ChatMarkdown = ({ content }: { content: string }) => {
  const ctx: Ctx = { preview: false, key: { n: 0 } };
  return (
    <>
      {splitBlocks(content).map((b, i) => {
        if (b.kind === "code") {
          return (
            <pre key={i} className="my-1 rounded border border-black/10 dark:border-[#1e1f22] bg-black/[0.04] dark:bg-[#2b2d31] p-2 text-xs font-mono whitespace-pre-wrap break-words">
              <code>{b.text}</code>
            </pre>
          );
        }
        if (b.kind === "quote") {
          return (
            <blockquote key={i} className="my-0.5 border-l-4 border-black/20 dark:border-[#4e5058] pl-3">
              {parseInline(b.text, ctx)}
            </blockquote>
          );
        }
        return <React.Fragment key={i}>{parseInline(b.text, ctx)}</React.Fragment>;
      })}
    </>
  );
};

// single-line, non-interactive render for reply previews (inside a <button>)
export const InlineMarkdown = ({ content }: { content: string }) => (
  <>{parseInline(content.replace(/```/g, "").replace(/\s*\n\s*/g, " "), { preview: true, key: { n: 0 } })}</>
);
