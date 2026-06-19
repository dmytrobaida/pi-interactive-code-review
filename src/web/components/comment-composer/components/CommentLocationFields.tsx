import type { FC } from "react";

type CommentLocationFieldsProps = {
  files: string[];
  line: string;
  onFilePathChange: (value: string) => void;
  onLineChange: (value: string) => void;
};

/**
 * Renders file and line selectors for a line-level review comment.
 * @returns Rendered React element.
 *
 */
export const CommentLocationFields: FC<CommentLocationFieldsProps> = ({
  files,
  line,
  onFilePathChange,
  onLineChange,
}) => (
  <>
    <select
      className="mt-3 w-full rounded-md border border-slate-300 p-2"
      onChange={(event) => {
        onFilePathChange(event.target.value);
      }}
    >
      {files.map((file) => (
        <option key={file} value={file}>
          {file}
        </option>
      ))}
    </select>
    <input
      className="mt-3 w-full rounded-md border border-slate-300 p-2"
      onChange={(event) => {
        onLineChange(event.target.value);
      }}
      placeholder="Line number"
      value={line}
    />
  </>
);
