import { Button } from "@web/components/ui/index.js";
import type { DraftComment } from "@web/types.js";
import type { FC } from "react";
import { useState } from "react";

type InlineCommentFormProps = {
  autoFocus?: boolean;
  filePath: string;
  line: number;
  onCancel?: () => void;
  onSubmit: (comment: DraftComment) => void;
  side: "old" | "new";
};

/**
 * Renders an inline GitHub-style comment form under the selected diff line.
 *
 * @returns Rendered React element.
 */
export const InlineCommentForm: FC<InlineCommentFormProps> = ({
  autoFocus = true,
  filePath,
  line,
  onCancel,
  onSubmit,
  side,
}) => {
  const [body, setBody] = useState("");

  const submit = (): void => {
    const trimmedBody = body.trim();

    if (trimmedBody.length === 0) {
      return;
    }

    onSubmit({
      id: crypto.randomUUID(),
      body: trimmedBody,
      filePath,
      line,
      side,
    });
    setBody("");
  };

  return (
    <div className="rounded-md border border-blue-200 bg-blue-50 p-3 shadow-sm">
      <div className="mb-2 text-xs font-medium text-slate-600">
        Comment on {filePath}:{line.toString()} ({side})
      </div>
      <textarea
        autoFocus={autoFocus}
        className="h-24 w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
        onChange={(event) => {
          setBody(event.target.value);
        }}
        placeholder="Leave a comment"
        value={body}
      />
      <div className="mt-2 flex justify-end gap-2">
        {onCancel === undefined ? undefined : (
          <Button className="px-3 py-1 text-sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button className="px-3 py-1 text-sm" onClick={submit} variant="primary">
          Add comment
        </Button>
      </div>
    </div>
  );
};
