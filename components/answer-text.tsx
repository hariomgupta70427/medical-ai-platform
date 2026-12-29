"use client";

import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Source } from "@/lib/types";

function inline(text: string, sources?: Source[]): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[\d+\])/g).filter(Boolean);
  return parts.map((part, i) => {
    const bold = /^\*\*[^*]+\*\*$/.test(part);
    if (bold) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (/^\*[^*\s][^*]*\*$/.test(part)) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }

    const cite = /^\[(\d+)\]$/.exec(part);
    if (cite) {
      const id = Number(cite[1]);
      const source = sources?.find((s) => s.id === id);
      if (source) {
        return (
          <a
            key={i}
            href={source.url}
            target="_blank"
            rel="noreferrer noopener"
            title={source.title}
            className="mx-0.5 inline-flex -translate-y-0.5 items-center rounded-[4px] bg-primary/10 px-1 text-[10.5px] font-semibold leading-4 text-primary no-underline transition-colors hover:bg-primary/20"
          >
            {id}
          </a>
        );
      }
      return (
        <sup key={i} className="mx-0.5 text-[10px] font-semibold text-primary">
          {id}
        </sup>
      );
    }

    return <Fragment key={i}>{part}</Fragment>;
  });
}

type Block =
  | { kind: "p"; lines: string[] }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[] }
  | { kind: "h"; text: string };

function parseBlocks(text: string): Block[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: { kind: "ul" | "ol"; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ kind: "p", lines: paragraph });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push(list);
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = /^#{1,3}\s+(.*)$/.exec(trimmed);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ kind: "h", text: heading[1] ?? "" });
      continue;
    }

    const bullet = /^[•·\-*]\s+(.*)$/.exec(trimmed);
    if (bullet) {
      flushParagraph();
      if (!list || list.kind !== "ul") {
        flushList();
        list = { kind: "ul", items: [] };
      }
      list.items.push(bullet[1] ?? "");
      continue;
    }

    const numbered = /^\d+[.)]\s+(.*)$/.exec(trimmed);
    if (numbered) {
      flushParagraph();
      if (!list || list.kind !== "ol") {
        flushList();
        list = { kind: "ol", items: [] };
      }
      list.items.push(numbered[1] ?? "");
      continue;
    }

    flushList();
    paragraph.push(trimmed);
  }

  flushParagraph();
  flushList();
  return blocks;
}

export function AnswerText({
  text,
  sources,
  className,
}: {
  text: string;
  sources?: Source[];
  className?: string;
}) {
  const blocks = parseBlocks(text);

  return (
    <div className={cn("prose-medical max-w-none", className)}>
      {blocks.map((block, i) => {
        if (block.kind === "h") {
          return (
            <h3 key={i} className="mb-2 mt-5 text-[15px] font-semibold tracking-tight first:mt-0">
              {inline(block.text, sources)}
            </h3>
          );
        }

        if (block.kind === "ul") {
          return (
            <ul key={i} className="my-3 space-y-1.5 pl-0">
              {block.items.map((item, j) => (
                <li key={j} className="flex gap-2.5">
                  <span aria-hidden className="mt-[0.62em] h-1 w-1 shrink-0 rounded-full bg-primary/60" />
                  <span>{inline(item, sources)}</span>
                </li>
              ))}
            </ul>
          );
        }

        if (block.kind === "ol") {
          return (
            <ol key={i} className="my-3 list-decimal space-y-1.5 pl-5">
              {block.items.map((item, j) => (
                <li key={j}>{inline(item, sources)}</li>
              ))}
            </ol>
          );
        }

        return (
          <p key={i} className="my-3 first:mt-0 last:mb-0">
            {block.lines.map((line, j) => (
              <Fragment key={j}>
                {j > 0 ? <br /> : null}
                {inline(line, sources)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
