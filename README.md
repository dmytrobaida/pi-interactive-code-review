# @dbaida/pi-interactive-code-review

Pi extension package that opens a browser-based, GitHub PR-like review flow after the agent generates code changes.

## What it does

- Detects agent `write`/`edit` tool calls.
- Asks whether to review generated code after the agent finishes.
- Opens a local browser review page automatically.
- Shows a split diff for the selected file scope.
- Lets you draft line comments and a general review comment, then submit them as one review.
- Lets you use Ask on a comment to call the agent immediately without submitting the whole review.
- Sends review comments back to the agent.
- Provides `record_interactive_review_resolution` so the agent records fixes/answers into `.review`.
- Reopens the review loop after the agent addresses comments.
- Ends the loop only when you approve.

## Requirements

The project must be inside a git repository. Diffs are generated against `git HEAD`; untracked files are shown as added files.

## Install locally

```bash
pi install ./path/to/pi-interactive-review
```

Or test without installing:

```bash
pi -e ./path/to/pi-interactive-review
```

## Commands

```text
/code-review [--all|--staged|--unstaged|--touched]
/code-review settings
```

`--all` is the default and reviews staged, unstaged, and untracked files. `--staged` reviews only staged changes. `--unstaged` reviews unstaged tracked changes plus untracked files. `--touched` reviews files edited by the agent during the last request.

Settings are stored project-locally in `.review/config.json`. Review records are stored as one JSON file per review in `.review/reviews/`.

Settings behavior:

- `autoAskReview`: when `true`, Pi starts a review automatically after agent changes; when `false`, Pi asks first.
- `autoOpenBrowser`: when `true`, the browser opens as soon as review starts; when `false`, Pi shows the URL and asks before opening.
- `diffView`: browser diff layout, either split or unified.
- `showHistoricalDiscussions`: when `true`, previous review discussions are shown as historical context.

## Development

```bash
yarn install
yarn validate
```

Build only the browser UI:

```bash
yarn build:web
```

`dist-web/` is generated and ignored by git. `npm pack` / `npm publish` run `prepack`, which builds the browser assets before packaging.
