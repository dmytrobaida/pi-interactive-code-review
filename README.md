# @dbaida/pi-interactive-code-review

Pi extension package that starts an interactive code review after the agent generates file changes.

## Install locally

```bash
pi install ./path/to/pi-interactive-review
```

Or test without installing:

```bash
pi -e ./path/to/pi-interactive-review
```

## Usage

After the agent writes or edits files, the extension prompts you to start a review. You can also start one manually:

```text
/review-generated-code
```

The package also exposes a `start_interactive_code_review` tool so the agent can queue the review command when appropriate.

## Development

```bash
yarn install
yarn validate
```
