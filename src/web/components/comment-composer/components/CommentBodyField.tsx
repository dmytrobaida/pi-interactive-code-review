import type { FC } from "react";

type CommentBodyFieldProps = {
  onChange: (value: string) => void;
  value: string;
};

/**
 * Renders the text input for one line-level review comment.
 * @returns Rendered React element.
 *
 */
export const CommentBodyField: FC<CommentBodyFieldProps> = ({ onChange, value }) => (
  <textarea
    className="mt-3 h-28 w-full rounded-md border border-slate-300 p-2"
    onChange={(event) => {
      onChange(event.target.value);
    }}
    placeholder="Leave a review comment"
    value={value}
  />
);
