import type { FC } from "react";
import { useState } from "react";

import type { DraftComment, ReviewSettings } from "../../types.js";
import { CommentBodyField } from "./components/CommentBodyField.js";
import { CommentLocationFields } from "./components/CommentLocationFields.js";
import { CommentModeDescription } from "./components/CommentModeDescription.js";

type CommentComposerProps = {
  files: string[];
  mode: ReviewSettings["commentMode"];
  onAdd: (comment: DraftComment) => void;
};

/**
 * Renders a line-level review comment composer.
 * @returns Rendered React element.
 *
 */
export const CommentComposer: FC<CommentComposerProps> = ({ files, mode, onAdd }) => {
  const [body, setBody] = useState("");
  const [filePath, setFilePath] = useState(files[0] ?? "");
  const [line, setLine] = useState("");

  const submit = (): void => {
    if (body.trim().length === 0) {
      return;
    }

    onAdd({
      id: crypto.randomUUID(),
      body: body.trim(),
      filePath,
      line: line.trim().length === 0 ? undefined : Number(line),
      side: "new",
    });
    setBody("");
    setLine("");
  };

  return (
    <section className="rounded-lg bg-white p-4 shadow">
      <h2 className="font-semibold">Line comment</h2>
      <CommentModeDescription mode={mode} />
      <CommentLocationFields
        files={files}
        line={line}
        onFilePathChange={setFilePath}
        onLineChange={setLine}
      />
      <CommentBodyField onChange={setBody} value={body} />
      <button
        className="mt-3 w-full rounded-md border border-slate-300 px-4 py-2 font-medium"
        onClick={submit}
      >
        Add draft comment
      </button>
    </section>
  );
};
