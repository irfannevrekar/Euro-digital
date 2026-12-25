import { createContext, useContext } from "react";

/** The long lists of all cards in a row open and close together, so the cards always stay the same size. */
export const FoldContext = createContext({ open: false, toggle: () => {} });

export const useFold = () => useContext(FoldContext);
