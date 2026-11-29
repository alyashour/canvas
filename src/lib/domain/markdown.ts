import type { IdeaWorkspaceData } from "./idea-loader";
import type { TopicTreeNode } from "./progress";
import { hasVisibleContent } from "./content";

interface HtmlNode {
  type: "text" | "element";
  text?: string;
  tag?: string;
  attrs?: Record<string, string>;
  children?: HtmlNode[];
}

const VOID_TAGS = new Set(["br", "hr", "img"]);

function decodeEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'");
}

function parseAttributes(attrStr: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z0-9_-]+)(?:=["']([^"']*)["'])?/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(attrStr)) !== null) {
    attrs[match[1].toLowerCase()] = match[2] ?? "";
  }
  return attrs;
}

function parseHtml(html: string): HtmlNode[] {
  const root: HtmlNode = { type: "element", tag: "root", children: [] };
  const stack: HtmlNode[] = [root];
  const tokenRe = /(<\/?[a-zA-Z0-9-]+(?:\s+[^>]*)?\s*\/?>)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(html)) !== null) {
    if (match.index > lastIndex) {
      const text = decodeEntities(html.slice(lastIndex, match.index));
      stack[stack.length - 1].children!.push({ type: "text", text });
    }

    const token = match[1];
    if (token.startsWith("</")) {
      const closeTag = token.slice(2, -1).trim().toLowerCase();
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === closeTag) {
          stack.length = i;
          break;
        }
      }
    } else {
      const selfClosing = token.endsWith("/>");
      const inner = token.slice(1, selfClosing ? -2 : -1).trim();
      const spaceIdx = inner.search(/\s/);
      const tag = (spaceIdx === -1 ? inner : inner.slice(0, spaceIdx)).toLowerCase();
      const attrStr = spaceIdx === -1 ? "" : inner.slice(spaceIdx + 1);
      const node: HtmlNode = {
        type: "element",
        tag,
        attrs: parseAttributes(attrStr),
        children: [],
      };
      stack[stack.length - 1].children!.push(node);
      if (!selfClosing && !VOID_TAGS.has(tag)) {
        stack.push(node);
      }
    }

    lastIndex = tokenRe.lastIndex;
  }

  if (lastIndex < html.length) {
    const text = decodeEntities(html.slice(lastIndex));
    stack[stack.length - 1].children!.push({ type: "text", text });
  }

  return root.children!;
}

function getRawText(nodes: HtmlNode[]): string {
  return nodes
    .map((n) =>
      n.type === "text" ? n.text ?? "" : getRawText(n.children ?? [])
    )
    .join("");
}

function renderNodes(
  nodes: HtmlNode[],
  ctx: { listDepth: number; inListItem: boolean }
): string {
  return nodes.map((n) => renderNode(n, ctx)).join("");
}

function renderNode(
  node: HtmlNode,
  ctx: { listDepth: number; inListItem: boolean }
): string {
  if (node.type === "text") {
    return node.text ?? "";
  }

  const tag = node.tag ?? "";
  const children = node.children ?? [];

  switch (tag) {
    case "br":
      return "\n";
    case "hr":
      return "---\n\n";
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h5":
    case "h6": {
      const level = Number(tag[1]);
      const text = renderNodes(children, ctx).trim();
      return text ? `${"#".repeat(level)} ${text}\n\n` : "";
    }
    case "p": {
      const text = renderNodes(children, ctx).trim();
      if (!text) return "";
      return ctx.inListItem ? `${text}\n` : `${text}\n\n`;
    }
    case "strong":
    case "b": {
      const text = renderNodes(children, ctx);
      return text ? `**${text}**` : "";
    }
    case "em":
    case "i": {
      const text = renderNodes(children, ctx);
      return text ? `*${text}*` : "";
    }
    case "s":
    case "del": {
      const text = renderNodes(children, ctx);
      return text ? `~~${text}~~` : "";
    }
    case "code": {
      const text = getRawText(children);
      return text ? `\`${text}\`` : "";
    }
    case "pre": {
      const code = getRawText(children).replace(/\n+$/, "");
      return code ? `\`\`\`\n${code}\n\`\`\`\n\n` : "";
    }
    case "blockquote": {
      const inner = renderNodes(children, {
        ...ctx,
        inListItem: false,
      }).trim();
      if (!inner) return "";
      const quoted = inner
        .split("\n")
        .map((line) => (line ? `> ${line}` : ">"))
        .join("\n");
      return `${quoted}\n\n`;
    }
    case "a": {
      const text = renderNodes(children, ctx);
      const href = node.attrs?.href ?? "";
      return href ? `[${text}](${href})` : text;
    }
    case "ul":
    case "ol": {
      const isOrdered = tag === "ol";
      const indent = "  ".repeat(ctx.listDepth);
      let index = 1;
      const items = children
        .filter((c) => c.type === "element" && c.tag === "li")
        .map((li) => {
          const prefix = isOrdered ? `${index++}. ` : "- ";
          const body = renderNodes(li.children ?? [], {
            listDepth: ctx.listDepth + 1,
            inListItem: true,
          }).trimEnd();
          return `${indent}${prefix}${body}`;
        })
        .join("\n");
      return items ? `${items}${ctx.listDepth === 0 ? "\n\n" : "\n"}` : "";
    }
    default:
      // Unwrap span (including ink-annotation) and other inline/container tags
      return renderNodes(children, ctx);
  }
}

/**
 * Converts TipTap HTML into clean Markdown, stripping annotation spans.
 */
export function htmlToMarkdown(html: string): string {
  if (!html) return "";
  const nodes = parseHtml(html);
  return renderNodes(nodes, { listDepth: 0, inListItem: false })
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function hasTopicContent(topic: TopicTreeNode): boolean {
  return (
    hasVisibleContent(topic.content) || topic.children.some(hasTopicContent)
  );
}

function renderTopicMarkdown(topic: TopicTreeNode, depth: number): string[] {
  if (!hasTopicContent(topic)) return [];
  const heading = "#".repeat(Math.min(6, 3 + depth));
  const lines: string[] = [`${heading} ${topic.title}`];
  if (hasVisibleContent(topic.content)) {
    const md = htmlToMarkdown(topic.content);
    if (md) lines.push(md);
  }
  for (const child of topic.children) {
    lines.push(...renderTopicMarkdown(child, depth + 1));
  }
  return lines;
}

/**
 * Serializes an idea's read view content to Markdown without annotations.
 */
export function ideaToMarkdown(idea: IdeaWorkspaceData): string {
  const sections: string[] = [`# ${idea.description}`];

  if (idea.forkedFromDescription) {
    sections.push(`*Forked from: ${idea.forkedFromDescription}*`);
  }

  if (hasVisibleContent(idea.detailsContent)) {
    const md = htmlToMarkdown(idea.detailsContent);
    if (md) {
      sections.push(`## Idea Details\n\n${md}`);
    }
  }

  for (const pillar of idea.pillars) {
    const pillarHasTopics = pillar.topics.some(hasTopicContent);
    const pillarHasBody = hasVisibleContent(pillar.content);
    if (!pillarHasBody && !pillarHasTopics) continue;

    const parts: string[] = [`## ${pillar.title}`];
    if (pillarHasBody) {
      const md = htmlToMarkdown(pillar.content);
      if (md) parts.push(md);
    }
    for (const topic of pillar.topics) {
      parts.push(...renderTopicMarkdown(topic, 0));
    }
    sections.push(parts.join("\n\n"));
  }

  if (idea.criteria.length > 0) {
    const criteriaLines = idea.criteria.map(
      (c) => `- **${c.title}**: ${c.result}`
    );
    sections.push(`## Founder Criteria\n\n${criteriaLines.join("\n")}`);
  }

  return sections.join("\n\n").trim();
}

/**
 * Serializes founder criteria items to Markdown.
 */
export function criteriaToMarkdown(
  items: { title: string; description: string }[]
): string {
  const lines = ["# Criteria"];
  if (items.length > 0) {
    lines.push(
      items
        .map((item) =>
          item.description
            ? `- **${item.title}**: ${item.description}`
            : `- **${item.title}**`
        )
        .join("\n")
    );
  }
  return lines.join("\n\n").trim();
}
