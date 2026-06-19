import { readFile } from "node:fs/promises";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { serve } from "@hono/node-server";
import { Hono } from "hono";

import type { ReviewRecord, ReviewSettings } from "../review/types.js";

export type SubmittedCommentInput = {
  body: string;
  filePath?: string;
  line?: number;
  side?: "old" | "new";
};

export type CommentSubmissionMode = "ask" | "review";

export type ReviewServerHandlers = {
  getReview: () => ReviewRecord | undefined;
  getReviewById: (id: string) => Promise<ReviewRecord | undefined>;
  getReviews: () => Promise<ReviewRecord[]>;
  getSettings: () => Promise<ReviewSettings>;
  submitComments: (comments: SubmittedCommentInput[], mode: CommentSubmissionMode) => Promise<void>;
  approve: () => Promise<void>;
  updateSettings: (settings: Partial<ReviewSettings>) => Promise<void>;
};

/** Hosts the local browser review UI, JSON APIs, and server-sent updates. */
export class ReviewServer {
  private server?: Server;
  private readonly clients = new Set<ReadableStreamDefaultController<string>>();

  /**
   * Creates a server with callbacks into the active review coordinator.
   *
   * @param handlers Functions used by HTTP routes to read or mutate review state.
   */
  public constructor(private readonly handlers: ReviewServerHandlers) {}

  /**
   * Starts the localhost server if needed and returns its base URL.
   *
   * @returns Base URL for the local browser review server.
   */
  public async start(): Promise<string> {
    if (this.server !== undefined) {
      const address = this.server.address() as AddressInfo;

      return `http://127.0.0.1:${address.port.toString()}`;
    }

    const app = this.createApp();

    this.server = serve({ fetch: app.fetch, hostname: "127.0.0.1", port: 0 }) as Server;

    await new Promise<void>((resolve) => {
      this.server?.once("listening", resolve);
    });

    const address = this.server.address() as AddressInfo;

    return `http://127.0.0.1:${address.port.toString()}`;
  }

  /** Stops the local server and drops any connected browser event streams. */
  public stop(): void {
    this.server?.close();
    this.server = undefined;
    this.clients.clear();
  }

  /**
   * Broadcasts a server-sent event to connected review browser tabs.
   *
   * @param type Event name consumed by the browser UI.
   */
  public publish(type: string): void {
    for (const client of this.clients) {
      try {
        client.enqueue(`event: ${type}\ndata: {}\n\n`);
      } catch {
        this.clients.delete(client);
      }
    }
  }

  // eslint-disable-next-line max-lines-per-function -- Route registration is easier to audit when kept in one local server setup method.
  private createApp(): Hono {
    const app = new Hono();

    app.get("/api/reviews", async (context) =>
      context.json({
        activeReviewId: this.handlers.getReview()?.id,
        reviews: await this.handlers.getReviews(),
      }),
    );

    app.get("/api/reviews/:id", async (context) => {
      const review = await this.handlers.getReviewById(context.req.param("id"));

      if (review === undefined) {
        return context.json({ error: "Review not found" }, 404);
      }

      return context.json({
        isActive: this.handlers.getReview()?.id === review.id,
        review,
        settings: await this.handlers.getSettings(),
      });
    });

    app.get("/api/review", async (context) => {
      const review = this.handlers.getReview();

      if (review === undefined) {
        return context.json({ error: "No active review" }, 404);
      }

      const settings = await this.handlers.getSettings();

      return context.json({
        isActive: true,
        review,
        settings,
      });
    });

    app.post("/api/comments", async (context) => {
      const body: unknown = await context.req.json();
      const comments = parseSubmittedComments(body);

      await this.handlers.submitComments(comments, "review");
      this.publish("review-updated");

      return context.json({ ok: true });
    });

    app.post("/api/ask", async (context) => {
      const body: unknown = await context.req.json();
      const comments = parseSubmittedComments(body);

      await this.handlers.submitComments(comments, "ask");
      this.publish("review-updated");

      return context.json({ ok: true });
    });

    app.post("/api/approve", async (context) => {
      await this.handlers.approve();
      this.publish("review-updated");

      return context.json({ ok: true });
    });

    app.patch("/api/settings", async (context) => {
      const body: unknown = await context.req.json();

      await this.handlers.updateSettings(parseSettingsUpdate(body));
      this.publish("review-updated");

      return context.json({ ok: true });
    });

    app.get("/api/events", () => this.createEventsResponse());

    app.get("/*", async (context) => {
      const response = await readStaticAsset(context.req.path);

      return response;
    });

    return app;
  }

  private createEventsResponse(): Response {
    let client: ReadableStreamDefaultController<string> | undefined;
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    const stream = new ReadableStream<string>({
      start: (controller): void => {
        client = controller;
        this.clients.add(controller);
        controller.enqueue("event: connected\ndata: {}\n\n");
        heartbeat = setInterval(() => {
          try {
            controller.enqueue(": heartbeat\n\n");
          } catch {
            this.clients.delete(controller);

            if (heartbeat !== undefined) {
              clearInterval(heartbeat);
            }
          }
        }, 15000);
      },
      cancel: (): void => {
        if (client !== undefined) {
          this.clients.delete(client);
        }

        if (heartbeat !== undefined) {
          clearInterval(heartbeat);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "Content-Type": "text/event-stream",
        "X-Accel-Buffering": "no",
      },
    });
  }
}

async function readStaticAsset(requestPath: string): Promise<Response> {
  const webRoot = getWebRoot();
  const relativePath = requestPath === "/" ? "index.html" : requestPath.slice(1);
  const filePath = path.join(webRoot, relativePath);

  if (isOutsideDirectory(filePath, webRoot)) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const content = await readFile(filePath);

    return new Response(content, { headers: getStaticAssetHeaders(filePath) });
  } catch {
    const fallback = await readFile(path.join(webRoot, "index.html"));

    return new Response(fallback, { headers: getStaticAssetHeaders("index.html") });
  }
}

function getWebRoot(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const packageRoot = path.resolve(currentDir, "../..");

  return path.join(packageRoot, "dist-web");
}

function parseSettingsUpdate(body: unknown): Partial<ReviewSettings> {
  if (!isRecord(body)) {
    return {};
  }

  const settings: Partial<ReviewSettings> = {};

  if (typeof body.autoAskReview === "boolean") {
    settings.autoAskReview = body.autoAskReview;
  }

  if (typeof body.autoOpenBrowser === "boolean") {
    settings.autoOpenBrowser = body.autoOpenBrowser;
  }

  if (body.diffView === "split" || body.diffView === "unified") {
    settings.diffView = body.diffView;
  }

  return settings;
}

function isOutsideDirectory(filePath: string, directory: string): boolean {
  const relativePath = path.relative(directory, filePath);

  return relativePath.startsWith("..") || path.isAbsolute(relativePath);
}

function parseSubmittedComments(body: unknown): SubmittedCommentInput[] {
  if (!isRecord(body) || !Array.isArray(body.comments)) {
    return [];
  }

  return body.comments.flatMap(parseSubmittedComment);
}

function parseSubmittedComment(value: unknown): SubmittedCommentInput[] {
  if (!isRecord(value) || typeof value.body !== "string") {
    return [];
  }

  const body = value.body.trim();

  if (body.length === 0) {
    return [];
  }

  const comment: SubmittedCommentInput = { body };

  if (typeof value.filePath === "string" && value.filePath.length > 0) {
    comment.filePath = value.filePath;
  }

  if (typeof value.line === "number" && Number.isFinite(value.line)) {
    comment.line = value.line;
  }

  if (value.side === "old" || value.side === "new") {
    comment.side = value.side;
  }

  return [comment];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getStaticAssetHeaders(filePath: string): Record<string, string> {
  return {
    "Cache-Control": "no-store",
    "Content-Type": getContentType(filePath),
  };
}

function getContentType(filePath: string): string {
  if (filePath.endsWith(".js")) {
    return "text/javascript; charset=utf-8";
  }

  if (filePath.endsWith(".css")) {
    return "text/css; charset=utf-8";
  }

  if (filePath.endsWith(".html")) {
    return "text/html; charset=utf-8";
  }

  return "application/octet-stream";
}
