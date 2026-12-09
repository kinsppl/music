/**
 * Width of one card in a CardRow. Give it to every child so they all have the
 * same width, line up and snap. It lives in its own plain file (not in
 * card-row.tsx, which is a client file) so server pages can use the text.
 */
export const CARD_ROW_ITEM = "w-[84%] shrink-0 snap-start sm:w-[320px]";
