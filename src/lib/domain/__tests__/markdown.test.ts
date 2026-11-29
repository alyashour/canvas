import { describe, expect, it } from "vitest";
import {
  criteriaToMarkdown,
  htmlToMarkdown,
  ideaToMarkdown,
} from "../markdown";
import type { IdeaWorkspaceData } from "../idea-loader";

describe("htmlToMarkdown", () => {
  it("converts headings, formatting, lists, and blockquotes while stripping annotation spans", () => {
    const html = [
      "<h2>Summary</h2>",
      '<p>Teams lose <strong>6 hours</strong> per week <span data-annotation-id="ann-1" class="ink-annotation">re-reading <em>raw</em> notes</span>.</p>',
      "<ul><li><p>First item</p></li><li><p>Second item</p></li></ul>",
      "<blockquote><p>Key insight</p></blockquote>",
    ].join("");

    expect(htmlToMarkdown(html)).toBe(
      [
        "## Summary",
        "",
        "Teams lose **6 hours** per week re-reading *raw* notes.",
        "",
        "- First item",
        "- Second item",
        "",
        "> Key insight",
      ].join("\n")
    );
  });
});

describe("ideaToMarkdown", () => {
  it("serializes non-empty sections and excludes annotations and empty sections", () => {
    const idea: IdeaWorkspaceData = {
      id: "idea-1",
      description: "AI Research Canvas",
      detailsContent:
        '<p><span data-annotation-id="a1" class="ink-annotation">Core thesis</span> here.</p>',
      forkedFromIdeaId: null,
      forkedFromDescription: null,
      exploredAt: null,
      isPinned: false,
      createdAt: 0,
      updatedAt: 0,
      pillars: [
        {
          pillarId: "p1",
          title: "Problem",
          guidingPrompts: [],
          content: "<p></p>",
          status: "in_progress",
          order: 1,
          progress: 0.5,
          topics: [
            {
              topicId: "t1",
              title: "User Pain",
              content: "<p>Validated pain point.</p>",
              status: "done",
              sortOrder: 1,
              progress: 1,
              children: [],
              linkedIdeaCount: 1,
            },
            {
              topicId: "t2",
              title: "Empty Topic",
              content: "<p></p>",
              status: "not_started",
              sortOrder: 2,
              progress: 0,
              children: [],
              linkedIdeaCount: 1,
            },
          ],
        },
        {
          pillarId: "p2",
          title: "Empty Pillar",
          guidingPrompts: [],
          content: "",
          status: "not_started",
          order: 2,
          progress: 0,
          topics: [],
        },
      ],
      criteria: [
        {
          criterionId: "c1",
          title: "Large market",
          description: "",
          result: "pass",
          sortOrder: 1,
        },
      ],
      annotations: [
        {
          id: "a1",
          targetType: "idea_details",
          targetId: "idea-1",
          quote: "Core thesis",
          anchorFrom: 0,
          anchorTo: 11,
          note: "Should not appear in markdown",
          authorId: "u1",
          authorName: "Alya",
          authorInitials: "A",
          resolvedAt: null,
          createdAt: 0,
        },
      ],
      progress: {
        overallPercent: 50,
        pillarSegments: [],
      },
    };

    const md = ideaToMarkdown(idea);
    expect(md).toBe(
      [
        "# AI Research Canvas",
        "",
        "## Idea Details",
        "",
        "Core thesis here.",
        "",
        "## Problem",
        "",
        "### User Pain",
        "",
        "Validated pain point.",
        "",
        "## Founder Criteria",
        "",
        "- **Large market**: pass",
      ].join("\n")
    );
    expect(md).not.toContain("Should not appear in markdown");
    expect(md).not.toContain("Empty Topic");
    expect(md).not.toContain("Empty Pillar");
  });
});

describe("criteriaToMarkdown", () => {
  it("serializes criteria titles and optional descriptions", () => {
    const md = criteriaToMarkdown([
      { title: "Large market", description: "$1B+ TAM" },
      { title: "Founder-market fit", description: "" },
    ]);
    expect(md).toBe(
      [
        "# Criteria",
        "",
        "- **Large market**: $1B+ TAM",
        "- **Founder-market fit**",
      ].join("\n")
    );
  });
});
