import type { FC } from "react";

type GeneralCommentBoxProps = {
  onChange: (value: string) => void;
  value: string;
};

/**
 * Renders the free-form whole-review comment textarea.
 * @returns Rendered React element.
 *
 */
export const GeneralCommentBox: FC<GeneralCommentBoxProps> = ({ onChange, value }) => (
  <section className="rounded-lg bg-white p-4 shadow">
    <h2 className="font-semibold">General review comment</h2>
    <textarea
      className="mt-3 h-28 w-full rounded-md border border-slate-300 p-2"
      onChange={(event) => {
        onChange(event.target.value);
      }}
      value={value}
    />
  </section>
);
