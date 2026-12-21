// Keep publisher identifiers and installer filenames exact. Hide untranslated
// lines of externally supplied display copy when no English version exists.
export function englishCopy(text, fallback = "") {
  if (typeof text !== "string") return fallback;
  return (
    text
      .split(/\r?\n/)
      .filter(
        (line) =>
          !/[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/u.test(line),
      )
      .join("\n")
      .trim() || fallback
  );
}
